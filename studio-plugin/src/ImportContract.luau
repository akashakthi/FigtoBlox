local Contract={}
local classes={Frame=true,ScrollingFrame=true,CanvasGroup=true,TextLabel=true,TextButton=true,TextBox=true,ImageLabel=true,ImageButton=true,ViewportFrame=true}
local modifiers={UICorner=true,UIStroke=true,UIGradient=true,UIAspectRatioConstraint=true,UIListLayout=true,UIGridLayout=true,UIPadding=true,UIFlexItem=true,UIShadow=true}
local function finite(n)return type(n)=="number" and n==n and math.abs(n)<1e8 end
function Contract.Validate(bp)
	if type(bp) ~= "table" then return false,"Expected a blueprint table" end
	for _, field in ipairs({"schemaVersion","motionVersion"}) do
		if bp[field] ~= nil and bp[field] ~= 1 then
			return false,"Unsupported "..field..". Update FigtoBlox or re-export version 1."
		end
	end
	if bp.importPolicy and not ({merge=true,replace=true,keepBoth=true,cancel=true})[bp.importPolicy]then return false,"Unknown import policy" end
	local ids,count={},0
	local function walk(n)
		count+=1;assert(count<=10000,"UI exceeds 10000 node budget")
		assert(type(n)=="table" and classes[n.className],"Unsupported GUI class")
		local id=n.attributes and n.attributes.FigmaNodeId
		if id then assert(not ids[id],"Duplicate FigmaNodeId: "..tostring(id));ids[id]=true end
		local p=n.properties or {}
		if p.Size then assert(finite(p.Size.w) and finite(p.Size.h) and p.Size.w>=0 and p.Size.h>=0,"Invalid node size") end
		if p.Position then assert(finite(p.Position.x) and finite(p.Position.y),"Invalid node position")end
		for _,m in ipairs(n.modifiers or {})do assert(modifiers[m.className],"Unsupported modifier: "..tostring(m.className))end
		for _,child in ipairs(n.children or {})do walk(child)end
	end
	local ok,err=pcall(walk,bp.root);return ok,err
end
return Contract
