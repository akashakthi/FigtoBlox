local Http=game:GetService("HttpService")
local Selection=game:GetService("Selection")
local Panel={}
local state={blueprint=nil,rows={},undo={},gallery={},history={},owner=nil,render=nil}
local function uri(value)
	local id=tostring(value or ""):match("^%s*(%d+)%s*$") or tostring(value or ""):match("^rbxassetid://(%d+)$")
	return id and "rbxassetid://"..id or nil
end
local function nodes(n,fn)fn(n);for _,c in ipairs(n.children or {})do nodes(c,fn)end end
function Panel.Record(bp)
	if not state.owner then return end
	local text=Http:JSONEncode(bp)
	if #text>800000 then return end
	local entry={name=bp.root.name,documentKey=bp.documentKey,text=text,time=os.date("%H:%M")}
	table.insert(state.history,1,entry)
	while #state.history>8 do table.remove(state.history)end
	while #state.history>1 and #Http:JSONEncode(state.history)>1600000 do table.remove(state.history)end
	pcall(function()state.owner:SetSetting("FTB_ImportHistory",state.history)end)
end
function Panel.Load(bp)
	state.blueprint=Http:JSONDecode(Http:JSONEncode(bp));state.undo={};state.rows={}
	local manifest={};for _,image in ipairs(bp.imageManifest or {})do manifest[image.key]=image end
	local seen={}
	nodes(state.blueprint.root,function(n)
		local image=n.properties and n.properties.Image
		if type(image)=="string" and image~="" then
			local key=image
			if not seen[key]then
				local item=manifest[key] or {};local row={key=key,name=item.name or n.name,nodeId=item.nodeId or n.attributes and n.attributes.FigmaNodeId,file=item.file,value=uri(image) or ""}
				seen[key]=row;table.insert(state.rows,row)
			end
		end
	end)
	if state.render then state.render()end
end
local function assign(row,value)
	local valid=value=="" and "" or uri(value);if valid==nil then return false end
	table.insert(state.undo,{row=row,value=row.value});row.value=valid
	if #state.undo>100 then table.remove(state.undo,1)end
	return true
end
local function mapped()
	local bp,map=Http:JSONDecode(Http:JSONEncode(state.blueprint)),{}
	for _,r in ipairs(state.rows)do map[r.key]=r.value end
	nodes(bp.root,function(n)if n.properties and map[n.properties.Image]~=nil then n.properties.Image=map[n.properties.Image]end end)
	return bp
end
function Panel.Setup(plugin,importer)
	state.owner=plugin;state.history=plugin:GetSetting("FTB_ImportHistory") or {}
	local widget=plugin:CreateDockWidgetPluginGui("FigtoBloxAssets",DockWidgetPluginGuiInfo.new(Enum.InitialDockState.Float,false,false,480,600,340,300));widget.Title="FigtoBlox · Assets & History"
	local toggle=plugin:CreateToolbar("FigtoBlox Assets"):CreateButton("Assets","Image mapping, handoff and history","")
	toggle.Click:Connect(function()widget.Enabled=not widget.Enabled end)
	local bg,ink,accent=Color3.fromRGB(30,31,39),Color3.fromRGB(235,235,242),Color3.fromRGB(109,90,205)
	local scroll=Instance.new("ScrollingFrame");scroll.BackgroundColor3=bg;scroll.BorderSizePixel=0;scroll.Size=UDim2.fromScale(1,1);scroll.AutomaticCanvasSize=Enum.AutomaticSize.Y;scroll.CanvasSize=UDim2.new();scroll.ScrollBarThickness=5;scroll.Parent=widget
	local layout=Instance.new("UIListLayout");layout.Padding=UDim.new(0,6);layout.SortOrder=Enum.SortOrder.LayoutOrder;layout.Parent=scroll
	local function label(text,height,parent)
		local l=Instance.new("TextLabel");l.BackgroundTransparency=1;l.Size=UDim2.new(1,-10,0,height or 30);l.Text=text;l.TextColor3=ink;l.TextSize=13;l.TextWrapped=true;l.Font=Enum.Font.BuilderSans;l.Parent=parent or scroll;return l
	end
	label("Paste blueprint.json from a handoff ZIP, then load and map images.",38)
	local input=Instance.new("TextBox");input.Size=UDim2.new(1,-10,0,80);input.BackgroundColor3=Color3.fromRGB(42,43,53);input.TextColor3=ink;input.TextSize=12;input.MultiLine=true;input.ClearTextOnFocus=false;input.Text="";input.PlaceholderText="Blueprint JSON";input.TextXAlignment=Enum.TextXAlignment.Left;input.TextYAlignment=Enum.TextYAlignment.Top;input.Parent=scroll
	local status=label("Ready",40)
	local function button(text,parent,fn)
		local b=Instance.new("TextButton");b.Size=UDim2.new(1,-10,0,30);b.Text=text;b.TextColor3=ink;b.TextSize=13;b.BackgroundColor3=accent;b.Parent=parent or scroll;b.MouseButton1Click:Connect(fn);return b
	end
	local rows=Instance.new("Frame");rows.BackgroundTransparency=1;rows.Size=UDim2.new(1,-10,0,0);rows.AutomaticSize=Enum.AutomaticSize.Y
	local dragItem,dropTarget,selectedAsset
	local gallery=Instance.new("ScrollingFrame");gallery.Size=UDim2.new(1,-10,0,150);gallery.BackgroundColor3=bg;gallery.CanvasSize=UDim2.new();gallery.AutomaticCanvasSize=Enum.AutomaticSize.Y;gallery.Visible=false;gallery.Parent=scroll
	local release=game:GetService("UserInputService").InputEnded:Connect(function(inputEvent)
		if inputEvent.UserInputType==Enum.UserInputType.MouseButton1 and dragItem then
			if dropTarget then assign(dropTarget,dragItem.value);state.render();status.Text="Image assigned. Undo restores the previous value." end
			dragItem=nil;dropTarget=nil
		end
	end)
	plugin.Unloading:Connect(function()release:Disconnect()end)
	local function matches(row)
		local result={};for _,n in ipairs(game:GetService("StarterGui"):GetDescendants())do
			if n:IsA("ImageLabel") or n:IsA("ImageButton")then
				if n:GetAttribute("FigmaNodeId")==row.nodeId or row.value~="" and n.Image==row.value then table.insert(result,n)end
			end
		end;return result
	end
	state.render=function()
		rows:ClearAllChildren();local flow=Instance.new("UIListLayout");flow.Padding=UDim.new(0,5);flow.Parent=rows
		for i,row in ipairs(state.rows)do
			local frame=Instance.new("Frame");frame.Name="Image "..i;frame.Size=UDim2.new(1,0,0,80);frame.BackgroundColor3=Color3.fromRGB(43,44,55);frame.Parent=rows
			frame.MouseEnter:Connect(function()dropTarget=row end);frame.MouseLeave:Connect(function()if dropTarget==row then dropTarget=nil end end)
			local image=Instance.new("ImageLabel");image.Size=UDim2.fromOffset(56,56);image.Position=UDim2.fromOffset(5,5);image.BackgroundTransparency=1;image.Image=row.value;image.Parent=frame
			local name=label(row.name,22,frame);name.Position=UDim2.fromOffset(68,0);name.Size=UDim2.new(1,-75,0,22);name.TextXAlignment=Enum.TextXAlignment.Left
			local field=Instance.new("TextBox");field.Position=UDim2.fromOffset(68,26);field.Size=UDim2.new(1,-140,0,25);field.Text=row.value;field.PlaceholderText="Asset ID";field.ClearTextOnFocus=false;field.TextColor3=ink;field.BackgroundColor3=bg;field.TextSize=12;field.Parent=frame
			field.FocusLost:Connect(function()if assign(row,field.Text)then image.Image=row.value else field.Text=row.value;status.Text="Enter a numeric image asset ID."end end)
			local before
			local pin=button("Pin",frame,function()before=nil;Selection:Set(matches(row))end);pin.Position=UDim2.new(1,-65,0,26);pin.Size=UDim2.fromOffset(60,25)
			image.MouseEnter:Connect(function()before=Selection:Get();local list=matches(row);if #list>0 then Selection:Set(list)end end)
			image.MouseLeave:Connect(function()if before then local safe={};for _,n in ipairs(before)do if n.Parent then table.insert(safe,n)end end;Selection:Set(safe);before=nil end end)
			local clear=button("Clear",frame,function()assign(row,"");state.render()end);clear.Position=UDim2.fromOffset(68,54);clear.Size=UDim2.fromOffset(60,22)
			local apply=button("Use selected",frame,function()if selectedAsset then assign(row,selectedAsset.value);state.render()else status.Text="Select an image in the gallery first."end end);apply.Position=UDim2.fromOffset(135,54);apply.Size=UDim2.fromOffset(100,22)
		end
	end
	button("Load blueprint",nil,function()
		local ok,bp=pcall(function()return Http:JSONDecode(input.Text)end)
		if ok and type(bp)=="table" and bp.root then Panel.Load(bp);status.Text=tostring(#state.rows).." image assignments loaded"else status.Text="Invalid blueprint JSON"end
	end)
	button("Scan inserted images",nil,function()
		state.gallery={};local found={}
		for _,service in ipairs({game:GetService("ServerStorage"),game:GetService("ReplicatedStorage"),workspace})do
			local root=service:FindFirstChild("Loaded") or service
			for _,n in ipairs(root:GetDescendants())do
				local value=n:IsA("Decal") and n.Texture or (n:IsA("ImageLabel") or n:IsA("ImageButton"))and n.Image or nil
				local id=uri(value)
				if id and not found[id]then found[id]=true;table.insert(state.gallery,{name=n.Name,value=id,nodeId=n:GetAttribute("FigmaNodeId")})end
			end
		end
		local filled=0
		for _,row in ipairs(state.rows)do if row.value=="" then
			for _,item in ipairs(state.gallery)do
				local hash=row.file and row.file:match("([^/]+)%.png$")
				if item.nodeId and item.nodeId==row.nodeId or item.name==row.name or hash and item.name==hash then assign(row,item.value);filled+=1;break end
			end
		end end
		state.render();status.Text="Mapped "..filled.." images; gallery contains "..#state.gallery.." assets."
	end)
	button("Undo last image assignment",nil,function()local action=table.remove(state.undo);if action then action.row.value=action.value;state.render()end end)
	button("Show gallery",nil,function()
		gallery.Visible=true;gallery:ClearAllChildren();local grid=Instance.new("UIGridLayout");grid.CellSize=UDim2.fromOffset(90,95);grid.Parent=gallery
		for _,item in ipairs(state.gallery)do
			local thumb=Instance.new("ImageButton");thumb.Image=item.value;thumb.BackgroundColor3=bg;thumb.Parent=gallery
			local title=label(item.name,24,thumb);title.Position=UDim2.new(0,0,1,-24)
			thumb.MouseButton1Down:Connect(function()dragItem=item;selectedAsset=item;status.Text="Drag onto an image row, or click Use selected."end)
		end
	end)
	button("Show mappings",nil,function()state.render()end)
	button("Show import history",nil,function()
		rows:ClearAllChildren();local flow=Instance.new("UIListLayout");flow.Padding=UDim.new(0,5);flow.Parent=rows
		for _,entry in ipairs(state.history)do button(entry.time.." · "..entry.name,rows,function()input.Text=entry.text;Panel.Load(Http:JSONDecode(entry.text));status.Text="History loaded; choose an import policy."end)end
	end)
	for _,mode in ipairs({"merge","keepBoth","replace","cancel"})do
		button("Import · "..mode,nil,function()
			if not state.blueprint then status.Text="Load a blueprint first.";return end
			for _,row in ipairs(state.rows)do if row.value=="" then status.Text="Map every image before importing (or remove the image from the source).";return end end
			local bp=mapped();bp.importPolicy=mode;local ok,message=importer(Http:JSONEncode(bp));status.Text=message or (ok and "Imported" or "Failed")
		end)
	end
	button("Mapped JSON → text box",nil,function()if state.blueprint then input.Text=Http:JSONEncode(mapped());input:CaptureFocus();status.Text="Mapped JSON is in the text box. Select all and copy."end end)
	rows.Parent=scroll
	return Panel
end
return Panel
