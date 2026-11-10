local HttpService = game:GetService("HttpService")
local Installer = {}
local legacyEffects = {"FigmaSmooth", "FigmaSpin", "FigmaFloat", "FigmaShiny", "FigmaGlint", "FigmaFlow", "FigmaDrift", "FigmaBeam", "FigmaPulse", "FigmaPop", "FigmaGleam"}
local parameterKeys = {
	buttonScale = {scaleTo=true, pressScale=true}, modal = {scaleFrom=true}, slide = {x=true,y=true,unit=true},
	buttonTilt = {degrees=true,pressDegrees=true}, pop = {scaleFrom=true}, pulse = {amplitude=true},
	float = {x=true,y=true,unit=true}, spin = {degrees=true}, shine = {opacity=true,width=true},
	drift = {x=true,y=true,unit=true}, flow = {degrees=true}, beam = {opacity=true,width=true,count=true},
}
local ranges = {scaleTo={0.5,2},pressScale={0.5,1.5},scaleFrom={0.05,2},x={-4096,4096},y={-4096,4096},degrees={-3600,3600},pressDegrees={-30,30},amplitude={0,.15},opacity={0,1},width={0.01,1},count={1,8}}
local channels = {buttonScale="interactionScale",buttonTilt="rotation",pulse="idleScale",pop="visibility",modal="visibility",slide="visibility",float="position",spin="rotation",shine="overlay",drift="position",flow="gradient",beam="overlay"}
local function numberIn(value, low, high) return type(value)=="number" and value==value and value>=low and value<=high end

function Installer.Validate(bp)
	if bp.motionVersion ~= nil and bp.motionVersion ~= 1 then return false, "Unsupported FigtoBlox motion version" end
	if bp.motions == nil then return true end
	if type(bp.motions) ~= "table" or #bp.motions > 128 then return false, "Motion budget exceeded (128 per UI)" end
	local ids = {}
	local function walk(n)
		if n.attributes and n.attributes.FigmaNodeId then ids[n.attributes.FigmaNodeId] = n end
		for _, child in ipairs(n.children or {}) do walk(child) end
	end
	walk(bp.root)
	local presets = {buttonScale = true, buttonTilt = true, pop = true, pulse = true, modal = true, slide = true, float = true, spin = true, shine = true, drift = true, flow = true, beam = true}
	local seen, counts = {}, {}
	for _, m in ipairs(bp.motions) do
		if type(m) ~= "table" or type(m.targetNodeId) ~= "string" then return false, "Invalid motion entry" end
		if not ids[m.targetNodeId] or not presets[m.preset] then return false, "Motion target/preset is invalid" end
		if type(m.id) ~= "string" or #m.id == 0 or #m.id > 100 or type(m.reverses) ~= "boolean" then return false, "Invalid motion identity/reverse" end
		if not numberIn(m.durationMs,20,60000) then return false, "Invalid motion duration" end
		if not numberIn(m.delayMs,0,60000) then return false, "Invalid motion delay" end
		if not numberIn(m.repeatCount,-1,100) or m.repeatCount%1 ~= 0 then return false, "Invalid motion repeat" end
		if type(m.parameters) ~= "table" or type(m.easing) ~= "table" then return false, "Invalid motion configuration" end
		if not ({Linear = true, Quad = true, Sine = true, Cubic = true, Back = true, Spring = true})[m.easing.style] or not ({In = true, Out = true, InOut = true})[m.easing.direction] then return false, "Invalid motion easing" end
		local state = m.preset == "buttonScale" or m.preset == "buttonTilt" or m.preset == "pop" or m.preset == "modal" or m.preset == "slide"
		if m.preset == "buttonScale" or m.preset == "buttonTilt" then
			if m.trigger ~= "hover" and m.trigger ~= "press" then return false,"Invalid button trigger" end
			local class = ids[m.targetNodeId].className
			if class ~= "TextButton" and class ~= "ImageButton" then return false,"Button motion target must be a button" end
		elseif state then if m.trigger ~= "show" and m.trigger ~= "hide" then return false,"Invalid visibility trigger" end
		elseif m.trigger ~= "idle" then return false,"Invalid idle trigger" end
		if state and (m.repeatCount ~= 0 or m.reverses) then return false,"State transitions cannot repeat/reverse" end
		for key in pairs(parameterKeys[m.preset]) do if m.parameters[key] == nil then return false,"Missing motion parameter "..key end end
		for key, value in pairs(m.parameters) do
			if not parameterKeys[m.preset][key] then return false,"Unknown motion parameter "..tostring(key) end
			if key == "unit" then if value ~= "designPx" and value ~= "parentFraction" then return false,"Invalid translation unit" end
			elseif not numberIn(value,ranges[key][1],ranges[key][2]) then return false,"Invalid motion parameter "..key end
		end
		if m.parameters.count and m.parameters.count%1 ~= 0 then return false,"Beam count must be integer" end
		if m.preset == "buttonTilt" and not numberIn(m.parameters.degrees,-30,30) then return false,"Button tilt exceeds 30 degrees" end
		if m.parameters.unit == "parentFraction" and (math.abs(m.parameters.x)>4 or math.abs(m.parameters.y)>4) then return false,"Parent fractions exceed budget" end
		local key = m.targetNodeId..":"..channels[m.preset]
		if seen[key] then return false,"Conflicting motion channel" end
		seen[key] = true; counts[m.targetNodeId] = (counts[m.targetNodeId] or 0)+1
		if counts[m.targetNodeId]>8 then return false,"Motion node budget exceeded" end
	end
	return true
end

function Installer.Install(screen, root, bp)
	local old = screen:FindFirstChild("FigtoBloxMotion")
	if old and old:GetAttribute("FTB_Owned") then old:Destroy() end
	local motions = bp.motions or {}
	local byId = {}
	for _, n in ipairs(root:GetDescendants()) do if n:GetAttribute("FigmaNodeId") then byId[n:GetAttribute("FigmaNodeId")] = n end end
	byId[root:GetAttribute("FigmaNodeId") or ""] = root
	for _, n in pairs(byId) do n:SetAttribute("FTB_MotionOwned", nil); n:SetAttribute("FTB_MotionFlow", nil) end
	for _, m in ipairs(motions) do
		local n = byId[m.targetNodeId]
		if n then
			n:SetAttribute("FTB_MotionOwned", true)
			if m.preset == "flow" then n:SetAttribute("FTB_MotionFlow", true) end
			for _, key in ipairs(legacyEffects) do n:SetAttribute(key, nil) end
		end
	end
	screen:SetAttribute("FTB_MotionSpec", #motions > 0 and HttpService:JSONEncode({version = 1, motions = motions}) or nil)
	if #motions == 0 then return end
	local runtime = Instance.new("LocalScript")
	runtime.Name = "FigtoBloxMotion"
	runtime:SetAttribute("FTB_Owned", true)
	runtime:SetAttribute("FW_Owned", true)
	runtime.Source = "local Runtime = require(script:WaitForChild('Runtime'))\nRuntime.Start(script.Parent, script)\n"
	for name, source in pairs({Runtime = script.Parent.MotionRuntime, Math = script.Parent.MotionMath, Trove = script.Parent.MotionTrove}) do
		local module = source:Clone(); module.Name = name; module.Parent = runtime
	end
	runtime.Parent = screen
end
return Installer
