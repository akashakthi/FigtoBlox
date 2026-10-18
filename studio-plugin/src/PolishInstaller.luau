local Installer = {}
local active=setmetatable({},{__mode="k"})
function Installer.Install(screen,root,bp)
	if active[screen] then active[screen]();active[screen]=nil end
	local old=screen:FindFirstChild("FigtoBloxLayout")
	if old and old:GetAttribute("FTB_Owned") then old:Destroy() end
	screen:SetAttribute("FTB_SizingMode",bp.sizingMode or "scale")
	local needed=root:GetAttribute("FTB_DynamicCanvas") or root:GetAttribute("FTB_RichTextSource")
	for _,n in ipairs(root:GetDescendants())do
		if n:GetAttribute("FTB_DynamicCanvas") or n:GetAttribute("FTB_DynamicLayout") or n:GetAttribute("FTB_RichTextSource") then needed=true;break end
	end
	if not needed then return end
	local runtime=Instance.new("LocalScript");runtime.Name="FigtoBloxLayout";runtime:SetAttribute("FTB_Owned",true);runtime:SetAttribute("FW_Owned",true)
	local ref=Instance.new("ObjectValue");ref.Name="Root";ref.Value=root;ref.Parent=runtime
	local module=script.Parent.PolishRuntime:Clone();module.Name="Runtime";module.Parent=runtime
	runtime.Source="local root=script:WaitForChild('Root').Value\nif root then require(script.Runtime).Start(script.Parent,root) end"
	runtime.Parent=screen
	active[screen]=require(script.Parent.PolishRuntime).Start(screen,root)
end
return Installer
