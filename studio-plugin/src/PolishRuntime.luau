-- Event-driven layout maintenance. Only explicitly marked export properties are owned.
local Runtime = {}
function Runtime.Start(screen, root)
	local connections, bound, stopped, pending = {}, {}, false, false
	local function connect(signal, fn) connections[#connections+1]=signal:Connect(fn) end
	local function factor()
		if root:GetAttribute("FTB_LayoutPolicy")=="constraints" or screen:GetAttribute("FTB_SizingMode")=="offset" then return 1 end
		local width=root:GetAttribute("FTB_DesignW") or root.AbsoluteSize.X
		return width>0 and root.AbsoluteSize.X/width or 1
	end
	local update, schedule
	local function bind(n)
		if bound[n] then return end;bound[n]=true
		if n:IsA("UIGridStyleLayout") then connect(n:GetPropertyChangedSignal("AbsoluteContentSize"),function() schedule() end) end
		if n:IsA("TextLabel") or n:IsA("TextButton") then
			if n:GetAttribute("FTB_RichTextSource") then connect(n:GetPropertyChangedSignal("Text"),function() schedule() end) end
		end
	end
	update=function()
		if stopped or not root.Parent then return end
		local k=factor()
		local nodes=root:GetDescendants();table.insert(nodes,1,root)
		for _,n in ipairs(nodes) do
			if n:IsA("GuiObject") and n.Parent and n.Parent:GetAttribute("FTB_DynamicCanvas") and n:GetAttribute("FW_Owned") then
				local w,h=n:GetAttribute("FTB_DesignW"),n:GetAttribute("FTB_DesignH")
				local list=n.Parent:FindFirstChildOfClass("UIListLayout")
				if w and h and list then
					local vertical=list.FillDirection==Enum.FillDirection.Vertical
					local auto=n.AutomaticSize
					if auto~=Enum.AutomaticSize.XY and auto~=(vertical and Enum.AutomaticSize.Y or Enum.AutomaticSize.X) then
						local desired=vertical and UDim2.new(n.Size.X,UDim.new(0,h*k)) or UDim2.new(UDim.new(0,w*k),n.Size.Y)
						if n.Size~=desired then n.Size=desired end
					end
				end
			elseif n:IsA("UIListLayout") and n.Parent:GetAttribute("FTB_DynamicCanvas") then
				n.Padding=UDim.new(0,(n:GetAttribute("FigmaGap") or 0)*k)
			elseif n:IsA("UIGridLayout") and n:GetAttribute("FTB_DynamicLayout") then
				n.CellSize=UDim2.fromOffset((n:GetAttribute("FigmaCellW") or 0)*k,(n:GetAttribute("FigmaCellH") or 0)*k)
				n.CellPadding=UDim2.fromOffset((n:GetAttribute("FigmaGapX") or 0)*k,(n:GetAttribute("FigmaGapY") or 0)*k)
			end
			if n:IsA("ScrollingFrame") and n:GetAttribute("FTB_DynamicCanvas") then
				local layout=n:FindFirstChildOfClass("UIGridLayout") or n:FindFirstChildOfClass("UIListLayout")
				if layout then
					local padding=n:FindFirstChildOfClass("UIPadding")
					local px,py=0,0
					if padding then px=padding.PaddingLeft.Offset+padding.PaddingRight.Offset;py=padding.PaddingTop.Offset+padding.PaddingBottom.Offset end
					local content=layout.AbsoluteContentSize
					-- Explicit canvas avoids the engine omitting trailing UIPadding.
					local x=n.ScrollingDirection~=Enum.ScrollingDirection.Y
					local y=n.ScrollingDirection~=Enum.ScrollingDirection.X
					n.AutomaticCanvasSize=Enum.AutomaticSize.None
					local desired=UDim2.fromOffset(x and math.max(0,content.X+px) or 0,y and math.max(0,content.Y+py) or 0)
					if n.CanvasSize~=desired then n.CanvasSize=desired end
				end
			end
			if (n:IsA("TextLabel") or n:IsA("TextButton")) and n.RichText then
				local source=n:GetAttribute("FTB_RichTextSource")
				if source then
					local last=n:GetAttribute("FTB_RichTextRendered")
					if last and n.Text~=last then source=n.Text;n:SetAttribute("FTB_RichTextSource",source) end
					local text=source:gsub('size="(%d+)"',function(size)return 'size="'..math.max(1,math.floor(tonumber(size)*k+.5))..'"' end)
					n:SetAttribute("FTB_RichTextRendered",text);if n.Text~=text then n.Text=text end
				end
			end
		end
	end
	schedule=function()
		if stopped or pending then return end;pending=true
		task.defer(function() pending=false;if not stopped then update() end end)
	end
	for _,n in ipairs(root:GetDescendants()) do bind(n) end
	connect(root:GetPropertyChangedSignal("AbsoluteSize"),schedule)
	connect(root.DescendantAdded,function(n)bind(n);schedule()end)
	connect(root.DescendantRemoving,schedule)
	local function stop()
		if stopped then return end;stopped=true
		for _,c in ipairs(connections)do c:Disconnect() end
		table.clear(connections);table.clear(bound)
	end
	connect(root.Destroying,stop);connect(screen.Destroying,stop)
	schedule()
	return stop
end
return Runtime
