--[[
	Framewisp — thin Studio importer (v2).
	Fetches a finished blueprint from the backend by import code and builds it
	VERBATIM. All conversion decisions (class, fonts, colours, layout) were made
	server-side; this plugin just constructs instances. Requires HttpService
	("Allow HTTP Requests" in Game Settings › Security).
]]

-- This file is a PLUGIN. Pasted into a game Script it would still run: the
-- self-heal pass would re-scale every imported GUI against a server with no
-- camera (viewport 1x1) and squash the layout, and the toolbar call would throw.
-- One line stops all of that.
if not plugin then
	warn("[Framewisp] This is the Framewisp plugin source. Install it as a Studio plugin (Plugins folder / Marketplace) — running it as a game script does nothing and can rescale imported UI. Ignoring.")
	return
end

local HttpService = game:GetService("HttpService")
local StarterGui = game:GetService("StarterGui")
local Selection = game:GetService("Selection")

local BACKEND_URL = "http://localhost:8790" -- FigtoBlox Local Bridge
FTBMotionInstaller = require(script:WaitForChild("MotionInstaller"))
FTBLayoutMath = require(script:WaitForChild("LayoutMath"))
FTBPolishInstaller = require(script:WaitForChild("PolishInstaller"))
FTBImportContract = require(script:WaitForChild("ImportContract"))
FTBAssets = require(script:WaitForChild("AssetPanel"))
FTB_LayoutPolicy = "fit"
local FW_BUILD = "FigtoBlox 1.2 · Reliability & Motion"
local TEXT_SIZE_FACTOR = 1.16 -- matches the old plugin exactly
-- Where the exporter's baseline reference sits inside Roblox's line box. The
-- exporter measures the bottom of H's ink; usually that is the typographic
-- baseline, so the bundled hhea ascent / (ascent - descent) applies. Roblox's
-- PressStart2P H ends 22 font units ABOVE that baseline: its matching reference
-- is (859 - 22) / (859 + 190) = 0.7979. Using 0.8189 lifted native text above
-- a baked texture of the same lettering (R9U9DB). Montserrat keeps its 0.7941.
-- A family not listed falls back to the design font's own metric.
-- TextSize per design em for each bundled face: (hhea.ascent - hhea.descent) /
-- unitsPerEm, read from the TTFs Studio ships — TextSize is the height of that box.
-- A label that cannot be sized by its width (rich, wrapped, bound, rewritten) is
-- sized by its em through this: the flat 1.16 it replaces drew Titillium 31% and
-- Oswald 28% smaller than the design and Press Start 2P 37% smaller.
-- One face is NOT the file Figma draws with: Roblox's Press Start 2P advances
-- 572/1024 em per glyph, Google's (Figma's) a full em — 1.790x wider, the same
-- ratio in all 266 labels of 485 live imports (26.09.2026; every other face
-- matched within 1-2%). So its entry is 1.0244 x 1.790, not the bare hhea box.
FW_EM_RATIO = {
	["rbxasset://fonts/families/AccanthisADFStd.json"] = 1.168,
	["rbxasset://fonts/families/AmaticSC.json"] = 1.261,
	["rbxasset://fonts/families/Arimo.json"] = 1.1172,
	["rbxasset://fonts/families/Balthazar.json"] = 1.018,
	["rbxasset://fonts/families/Bangers.json"] = 1.064,
	["rbxasset://fonts/families/BuilderExtended.json"] = 1.26,
	["rbxasset://fonts/families/BuilderMono.json"] = 1.26,
	["rbxasset://fonts/families/BuilderSans.json"] = 1.26,
	["rbxasset://fonts/families/ComicNeueAngular.json"] = 1.209,
	["rbxasset://fonts/families/Creepster.json"] = 1.1689,
	["rbxasset://fonts/families/DenkOne.json"] = 1.25,
	["rbxasset://fonts/families/Fondamento.json"] = 1.3838,
	["rbxasset://fonts/families/FredokaOne.json"] = 1.21,
	["rbxasset://fonts/families/GrenzeGotisch.json"] = 1.48,
	["rbxasset://fonts/families/Guru.json"] = 1.1846,
	["rbxasset://fonts/families/HighwayGothic.json"] = 1.107,
	["rbxasset://fonts/families/Inconsolata.json"] = 1.049,
	["rbxasset://fonts/families/IndieFlower.json"] = 1.459,
	["rbxasset://fonts/families/JosefinSans.json"] = 1.0,
	["rbxasset://fonts/families/Jura.json"] = 1.183,
	["rbxasset://fonts/families/Kalam.json"] = 1.594,
	["rbxasset://fonts/families/LegacyArial.json"] = 1.1172,
	["rbxasset://fonts/families/LegacyArimo.json"] = 1.1172,
	["rbxasset://fonts/families/LuckiestGuy.json"] = 1.0,
	["rbxasset://fonts/families/Merriweather.json"] = 1.257,
	["rbxasset://fonts/families/Michroma.json"] = 1.4219,
	["rbxasset://fonts/families/Montserrat.json"] = 1.219,
	["rbxasset://fonts/families/Nunito.json"] = 1.364,
	["rbxasset://fonts/families/Oswald.json"] = 1.482,
	["rbxasset://fonts/families/PatrickHand.json"] = 1.354,
	["rbxasset://fonts/families/PermanentMarker.json"] = 1.4268,
	["rbxasset://fonts/families/PressStart2P.json"] = 1.834, -- Figma's face is 1.790x wider than this file: 1.0244 x 1.790
	["rbxasset://fonts/families/Roboto.json"] = 1.1719,
	["rbxasset://fonts/families/RobotoCondensed.json"] = 1.1719,
	["rbxasset://fonts/families/RobotoMono.json"] = 1.3188,
	["rbxasset://fonts/families/RomanAntique.json"] = 1.049,
	["rbxasset://fonts/families/Sarpanch.json"] = 1.4,
	["rbxasset://fonts/families/SourceSansPro.json"] = 1.257,
	["rbxasset://fonts/families/SpecialElite.json"] = 1.0,
	["rbxasset://fonts/families/TitilliumWeb.json"] = 1.521,
	["rbxasset://fonts/families/Ubuntu.json"] = 1.121,
	["rbxasset://fonts/families/Zekton.json"] = 1.2,
}
FW_BASE_FRAC = {
	["rbxasset://fonts/families/AccanthisADFStd.json"] = 0.7860,
	["rbxasset://fonts/families/AmaticSC.json"] = 0.8057,
	["rbxasset://fonts/families/Arimo.json"] = 0.8103,
	["rbxasset://fonts/families/Balthazar.json"] = 0.7819,
	["rbxasset://fonts/families/Bangers.json"] = 0.8299,
	["rbxasset://fonts/families/BuilderExtended.json"] = 0.7778,
	["rbxasset://fonts/families/BuilderMono.json"] = 0.7778,
	["rbxasset://fonts/families/BuilderSans.json"] = 0.7778,
	["rbxasset://fonts/families/ComicNeueAngular.json"] = 0.7792,
	["rbxasset://fonts/families/Creepster.json"] = 0.8137,
	["rbxasset://fonts/families/DenkOne.json"] = 0.8273,
	["rbxasset://fonts/families/Fondamento.json"] = 0.7269,
	["rbxasset://fonts/families/FredokaOne.json"] = 0.8050,
	["rbxasset://fonts/families/GrenzeGotisch.json"] = 0.7432,
	["rbxasset://fonts/families/Guru.json"] = 0.7745,
	["rbxasset://fonts/families/HighwayGothic.json"] = 0.7814,
	["rbxasset://fonts/families/Inconsolata.json"] = 0.8189,
	["rbxasset://fonts/families/IndieFlower.json"] = 0.6653,
	["rbxasset://fonts/families/JosefinSans.json"] = 0.7500,
	["rbxasset://fonts/families/Jura.json"] = 0.8157,
	["rbxasset://fonts/families/Kalam.json"] = 0.6669,
	["rbxasset://fonts/families/LegacyArial.json"] = 0.8103,
	["rbxasset://fonts/families/LegacyArimo.json"] = 0.8103,
	["rbxasset://fonts/families/LuckiestGuy.json"] = 0.7031,
	["rbxasset://fonts/families/Merriweather.json"] = 0.7828,
	["rbxasset://fonts/families/Michroma.json"] = 0.8132,
	["rbxasset://fonts/families/Montserrat.json"] = 0.7941,
	["rbxasset://fonts/families/Nunito.json"] = 0.7412,
	["rbxasset://fonts/families/Oswald.json"] = 0.8050,
	["rbxasset://fonts/families/PatrickHand.json"] = 0.7696,
	["rbxasset://fonts/families/PermanentMarker.json"] = 0.7775,
	["rbxasset://fonts/families/PressStart2P.json"] = 0.7979,
	["rbxasset://fonts/families/Roboto.json"] = 0.7917,
	["rbxasset://fonts/families/RobotoCondensed.json"] = 0.7917,
	["rbxasset://fonts/families/RobotoMono.json"] = 0.7945,
	["rbxasset://fonts/families/RomanAntique.json"] = 0.8189,
	["rbxasset://fonts/families/Sarpanch.json"] = 0.7500,
	["rbxasset://fonts/families/SourceSansPro.json"] = 0.7828,
	["rbxasset://fonts/families/SpecialElite.json"] = 0.7031,
	["rbxasset://fonts/families/TitilliumWeb.json"] = 0.7449,
	["rbxasset://fonts/families/Ubuntu.json"] = 0.8314,
	["rbxasset://fonts/families/Zekton.json"] = 0.8292,
}
local MASCOT_ICON = "rbxassetid://107059867564082" -- mascot face (toolbar + header)
local UITOOLS_ICON = "rbxassetid://115997769122149" -- crossed hammer + wrench (UI Tools)
local useScale = true -- responsive UDim2.fromScale; false = fixed offset px
FTB_ExplicitSizing = false
-- How the whole design lands on screen (toggled in the widget, persisted):
--   "fit"  = DEFAULT for first-time users: the design is centred and scaled to its
--            canvas fraction of 1920x1080, aspect-locked — never distorts, best
--            first impression for popups/panels.
--   "full" = "Exact (as in Figma)": the design keeps the SAME position & size it had
--            inside its Figma artboard. The blueprint carries the artboard ("screen")
--            size + the design's centre within it, so a button on the left of the
--            slide appears on the left of the Roblox screen, same proportion — even
--            when only that one button is selected. (No artboard info -> fills 1:1.)
local placementMode = "fit"
-- Live Sync: when a code that is already in StarterGui is re-imported, diff the new
-- blueprint against the existing tree (update in place, keep the developer's scripts
-- and hand-added children) instead of building a duplicate. Toggle in the UI.
local syncMode = true
-- rev of the most recently imported blueprint (embedded by the backend). The
-- auto-sync poller baselines on it, so pushes made while Studio was closed — or
-- between import and toggle-enable — are not silently swallowed as "baseline".
local lastImportRev = nil

-- ===================================================================== builder

local function color3(rgb)
	return Color3.fromRGB(rgb[1], rgb[2], rgb[3])
end

-- Open Cloud uploads produce a Decal; ImageLabel.Image needs the Image asset id
-- INSIDE it. game:GetObjects loads the asset under the signed-in user (no HTTP,
-- no API key). Cached so identical decals resolve once.
local imageCache = {}
-- An image Roblox has not released yet (moderation / processing) draws NOTHING, and a
-- design that is mostly pictures then looks like no import at all — "my UI is
-- invisible, no errors" (many reports, 28–29.09.2026, when review took hours). While
-- it waits it shows a translucent block in the editor, so the layout is visibly
-- there. Archivable = false: Studio never saves, publishes or plays it — it lives
-- only in this editor session and goes the moment the picture arrives.
local PENDING_NAME = "FW_PendingImage"
local LAYOUT_CLASSES = { UIListLayout = true, UIGridLayout = true, UITableLayout = true, UIPageLayout = true }
local function pendingMark(inst, on)
	local old = inst:FindFirstChild(PENDING_NAME)
	if not on then
		if old then old:Destroy() end
		return
	end
	if old then return end
	for _, c in ipairs(inst:GetChildren()) do
		if LAYOUT_CLASSES[c.ClassName] then return end -- a layout would take it for an item
	end
	if inst.ImageTransparency >= 0.99 then return end -- drawn invisible on purpose
	local f = Instance.new("Frame")
	f.Name = PENDING_NAME
	f.Archivable = false
	f.BorderSizePixel = 0
	f.BackgroundColor3 = Color3.fromRGB(139, 92, 246)
	f.BackgroundTransparency = 0.78
	f.AnchorPoint = Vector2.new(0, 0)
	f.Position = UDim2.fromScale(0, 0)
	f.Size = UDim2.fromScale(1, 1)
	f.ZIndex = inst.ZIndex
	-- ours, and a helper: a sync must not take it for a developer's addition (that
	-- stashed whole nodes in FramewispRemoved instead of dropping them)
	f:SetAttribute("FW_Owned", true)
	f.Parent = inst
end
-- The panel's status line, for news that arrives after the import returned
-- (images approved late, images that never loaded). Set once the panel exists.
local lateNote = nil
local unresolvedImages = setmetatable({}, { __mode = "k" })
local imageRetryAfter = {}
local retryWorkers = setmetatable({}, { __mode = "k" })
local function resolveImage(rbx)
	if not rbx or rbx == "" then return rbx, true end
	local decalId = string.match(rbx, "%d+")
	if not decalId then return rbx, true end
	if imageCache[decalId] then return imageCache[decalId], true end
	-- One moderating Decal may be reused by dozens of labels. Coalesce calls while
	-- a lookup is in flight and add a short failure cooldown; success is still the
	-- only result cached for the session.
	local now = os.clock()
	if imageRetryAfter[decalId] and imageRetryAfter[decalId] > now then return rbx, false end
	imageRetryAfter[decalId] = math.huge
	local resolved = rbx
	local didResolve = false
	local ok, objects = pcall(function()
		return game:GetObjects("rbxassetid://" .. decalId)
	end)
	if ok and objects and objects[1] then
		local obj = objects[1]
		local texture = obj:IsA("Decal") and obj.Texture or nil
		for _, loaded in ipairs(objects) do loaded:Destroy() end
		if texture then
			local id = string.match(texture, "%d+")
			if id then
				resolved = "rbxassetid://" .. id
				didResolve = true
			end
		end
	end
	-- Never negative-cache a fresh/moderating Decal id. A failed first lookup used
	-- to poison the whole Studio session, so re-importing could never recover. The
	-- short cooldown only deduplicates bursts; background retries continue later.
	if didResolve then
		imageCache[decalId] = resolved
		imageRetryAfter[decalId] = nil
	else
		imageRetryAfter[decalId] = os.clock() + 1.5
	end
	return resolved, didResolve
end

local FONT_WEIGHT = {}
for _, w in ipairs(Enum.FontWeight:GetEnumItems()) do
	FONT_WEIGHT[w.Name] = w
end

local function makeFont(ff)
	local weight = FONT_WEIGHT[ff.weight] or Enum.FontWeight.Regular
	local style = ff.style == "Italic" and Enum.FontStyle.Italic or Enum.FontStyle.Normal
	local ok, font = pcall(function()
		return Font.new(ff.asset, weight, style)
	end)
	if ok then
		return font
	end
	return nil
end

local function udim2(x, y, pw, ph)
	if useScale and pw > 0 and ph > 0 then
		return UDim2.fromScale(x / pw, y / ph)
	end
	return UDim2.fromOffset(x, y)
end

local function applyModifier(m, parent)
	local inst = Instance.new(m.className)
	local p = m.properties
	if m.className == "UICorner" then
		local cr = p.CornerRadius
		local short = math.min(parent:GetAttribute("FTB_DesignW") or 0, parent:GetAttribute("FTB_DesignH") or 0)
		local function radius(value)
			if parent:GetAttribute("FTB_LayoutPolicy") == "constraints" then return UDim.new(0, (value.offset or 0) + (value.scale or 0) * short) end
			if not parent:GetAttribute("FTB_ExplicitSizing") then return UDim.new(value.scale or 0, value.offset or 0) end
			if short <= 0 then return UDim.new(value.scale or 0, value.offset or 0) end
			if useScale then return UDim.new((value.scale or 0) + (value.offset or 0) / short, 0) end
			return UDim.new(0, (value.offset or 0) + (value.scale or 0) * short)
		end
		inst.CornerRadius = radius(cr)
		-- Roblox now supports four independent corner radii. Each assignment is
		-- guarded so an older Studio build still keeps the common CornerRadius
		-- instead of dropping the whole modifier.
		if type(p.per) == "table" then
			local function setRadius(property, value)
				if type(value) ~= "table" then return end
				pcall(function()
					inst[property] = radius(value)
				end)
			end
			setRadius("TopLeftRadius", p.per.TopLeft)
			setRadius("TopRightRadius", p.per.TopRight)
			setRadius("BottomRightRadius", p.per.BottomRight)
			setRadius("BottomLeftRadius", p.per.BottomLeft)
		end
	elseif m.className == "UIStroke" then
		inst.Color = color3(p.Color3)
		inst.Thickness = p.Thickness
		inst.Transparency = p.Transparency
		-- On a TEXT-capable instance the default Contextual mode outlines the
		-- GLYPHS, and a converted button carries no text of its own (Text = "") —
		-- so the border drew nothing at all. As a Frame the same design was fine,
		-- which is exactly how it read: "my stroke disappears when I add _button".
		-- A designed TEXT outline (FigmaTextStrokeW) still wants Contextual.
		if not p.FigmaTextStrokeW and parent
			and (parent:IsA("TextButton") or parent:IsA("TextLabel") or parent:IsA("TextBox")) then
			inst.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
		end
		-- Inside / outside borders (BorderStrokePosition, Roblox Dec 2025). Wrapped:
		-- an older Studio has no such property and must not lose the whole import
		-- over a border position.
		if p.BorderStrokePosition then
			pcall(function()
				inst.BorderStrokePosition = Enum.BorderStrokePosition[p.BorderStrokePosition]
			end)
		end
		-- Figma miters a border's corners by default; UIStroke rounds them unless told.
		-- A blueprint without the field (older export) keeps the old rounded corners.
		if p.LineJoinMode then
			pcall(function()
				inst.LineJoinMode = Enum.LineJoinMode[p.LineJoinMode]
			end)
		end
		if p.FigmaStrokeW then
			inst:SetAttribute("FigmaStrokeW", p.FigmaStrokeW)
		end
		if p.FigmaTextStrokeW then
			inst:SetAttribute("FigmaTextStrokeW", p.FigmaTextStrokeW)
		end
	elseif m.className == "UIGradient" then
		local cks, aks = {}, {}
		for _, k in ipairs(p.Color) do
			table.insert(cks, ColorSequenceKeypoint.new(k.p, color3(k.rgb)))
		end
		for _, k in ipairs(p.Transparency) do
			table.insert(aks, NumberSequenceKeypoint.new(k.p, k.a))
		end
		inst.Color = ColorSequence.new(cks)
		inst.Transparency = NumberSequence.new(aks)
		inst.Rotation = p.Rotation or 0
		inst.Offset = p.Offset and Vector2.new(p.Offset.x or 0, p.Offset.y or 0) or Vector2.new(0, 0)
		inst:SetAttribute("FigmaGradient", p.FigmaGradient)
		inst:SetAttribute("FigmaFlowRainbow", p.FigmaFlowRainbow)
		inst:SetAttribute("FigmaFlowPaletteFallback", p.FigmaFlowPaletteFallback)
	elseif m.className == "UIAspectRatioConstraint" then
		inst.AspectRatio = p.AspectRatio
	elseif m.className == "UIGridLayout" then
		-- _grid: fixed column count from the design. Cells/gaps here are DESIGN px;
		-- the scaler rebuilds them in screen px (Scale cells inside a ScrollingFrame
		-- resize against the canvas — the classic growing-gaps bug).
		inst.FillDirection = Enum.FillDirection.Horizontal
		inst.HorizontalAlignment = Enum.HorizontalAlignment.Left
		inst.VerticalAlignment = Enum.VerticalAlignment.Top
		inst.StartCorner = Enum.StartCorner.TopLeft
		inst.SortOrder = Enum.SortOrder.LayoutOrder
		inst.FillDirectionMaxCells = p.Cols or 0
		inst.CellSize = UDim2.fromOffset(p.FigmaCellW or 0, p.FigmaCellH or 0)
		inst.CellPadding = UDim2.fromOffset(p.FigmaGapX or 0, p.FigmaGapY or 0)
		inst:SetAttribute("FigmaCellW", p.FigmaCellW or 0)
		inst:SetAttribute("FigmaCellH", p.FigmaCellH or 0)
		inst:SetAttribute("FigmaGapX", p.FigmaGapX or 0)
		inst:SetAttribute("FigmaGapY", p.FigmaGapY or 0)
		-- How far a cell grows when hovered. Cells are anchored top-left, so the
		-- growth only ever needs room on the RIGHT and BELOW.
		inst:SetAttribute("FigmaHoverRoom", p.FigmaHoverRoom or 0)
		inst:SetAttribute("FigmaWinW", p.FigmaWinW or 0)
		inst:SetAttribute("FTB_DynamicLayout", p.FTB_DynamicLayout or nil)
	elseif m.className == "UIListLayout" then
		-- _list: one row or one column, placed by the engine. The gap arrives as a
		-- FRACTION of the Items frame along the fill direction (that is how Padding
		-- scale is measured), so it keeps its proportion on every screen and no
		-- runtime has to chase it. An Offset import keeps design px: the whole tree
		-- is px there and scales as one.
		local vertical = p.FigmaListDir ~= "H"
		local a = p.FigmaListAlign
		local main = p.FigmaListMainAlign
		inst.FillDirection = vertical and Enum.FillDirection.Vertical or Enum.FillDirection.Horizontal
		inst.SortOrder = Enum.SortOrder.LayoutOrder
		if vertical then
			inst.HorizontalAlignment = (a == "Center" and Enum.HorizontalAlignment.Center)
				or (a == "End" and Enum.HorizontalAlignment.Right) or Enum.HorizontalAlignment.Left
			inst.VerticalAlignment = main == "Center" and Enum.VerticalAlignment.Center or main == "End" and Enum.VerticalAlignment.Bottom or Enum.VerticalAlignment.Top
		else
			inst.VerticalAlignment = (a == "Center" and Enum.VerticalAlignment.Center)
				or (a == "End" and Enum.VerticalAlignment.Bottom) or Enum.VerticalAlignment.Top
			inst.HorizontalAlignment = main == "Center" and Enum.HorizontalAlignment.Center or main == "End" and Enum.HorizontalAlignment.Right or Enum.HorizontalAlignment.Left
		end
		inst.Padding = useScale and FTB_LayoutPolicy ~= "constraints" and UDim.new(p.FigmaGapS or 0, 0) or UDim.new(0, p.FigmaGap or 0)
		inst:SetAttribute("FigmaGap", p.FigmaGap or 0)
		inst:SetAttribute("FTB_NativeLayout", p.FTB_NativeLayout or nil)
		inst.Wraps = p.Wraps == true
		inst.HorizontalFlex = Enum.UIFlexAlignment[p.HorizontalFlex or "None"]
		inst.VerticalFlex = Enum.UIFlexAlignment[p.VerticalFlex or "None"]
	elseif m.className == "UIFlexItem" then
		inst.FlexMode = Enum.UIFlexMode[p.FlexMode or "None"]
	elseif m.className == "UIPadding" then
		-- _grid: where the first card sits inside the frame (design px; the scaler
		-- rescales).
		inst.PaddingLeft = UDim.new(0, p.FigmaPadL or 0)
		inst.PaddingRight = UDim.new(0, p.FigmaPadR or 0)
		inst.PaddingTop = UDim.new(0, p.FigmaPadT or 0)
		inst.PaddingBottom = UDim.new(0, p.FigmaPadB or 0)
		inst:SetAttribute("FigmaPadL", p.FigmaPadL or 0)
		inst:SetAttribute("FigmaPadR", p.FigmaPadR or 0)
		inst:SetAttribute("FigmaPadT", p.FigmaPadT or 0)
		inst:SetAttribute("FigmaPadB", p.FigmaPadB or 0)
	elseif m.className == "UIShadow" then
		-- Native drop shadow (used when no shadow PNG could be exported). The whole
		-- applyModifier call is pcall-guarded, so Studio versions without UIShadow
		-- simply skip it instead of breaking the import.
		inst.Color = color3(p.Color3)
		inst.Transparency = p.Transparency
		-- These are UDims, and their SCALE is measured against the layer itself —
		-- the blur against its shorter side, the offset and spread against each
		-- axis. Written as fractions the engine keeps the shadow the same size
		-- relative to its card on every screen, with nothing running to maintain it.
		-- Pixels stay as the fallback for a blueprint made before the fractions.
		if type(p.BlurS) == "number" then
			inst.BlurRadius = UDim.new(p.BlurS, 0)
			inst.Spread = UDim2.fromScale(p.SpreadS and p.SpreadS.x or 0, p.SpreadS and p.SpreadS.y or 0)
			inst.Offset = UDim2.fromScale(p.OffsetS and p.OffsetS.x or 0, p.OffsetS and p.OffsetS.y or 0)
		else
			inst.Offset = UDim2.fromOffset(p.Offset.x, p.Offset.y)
			inst.BlurRadius = UDim.new(0, p.Blur or 0)
			inst.Spread = UDim2.fromOffset(p.Spread or 0, p.Spread or 0)
		end
		-- Inset turns a drop shadow into an inner one; wrapped because an older
		-- Studio has the class without the property.
		if p.Inset ~= nil then pcall(function() inst.Inset = p.Inset == true end) end
		inst.ZIndex = -(p.Order or 1)
	end
	-- Live Sync: modifiers are Framewisp's, so a re-sync can clear and rebuild them
	-- without disturbing a UICorner/UIStroke a developer added by hand.
	inst:SetAttribute("FW_Owned", true)
	inst:SetAttribute("FTB_LayoutPolicy", parent:GetAttribute("FTB_LayoutPolicy"))
	-- A gradient can belong to the outline rather than the GuiObject's fill.
	-- Preserve that nesting on both a fresh import and Live Sync rebuilds.
	if m.modifiers then
		for _, child in ipairs(m.modifiers) do applyModifier(child, inst) end
	end
	inst.Parent = parent
end

local function applyProps(inst, p, pw, ph, layoutParent)
	-- UIListLayout resolves child Scale against the padded content box.
	local parent = layoutParent or inst.Parent
	local list = parent and parent:FindFirstChildOfClass("UIListLayout")
	local pad = parent and parent:FindFirstChildOfClass("UIPadding")
	if list and list:GetAttribute("FTB_NativeLayout") and pad then
		pw = math.max(1, pw - (pad:GetAttribute("FigmaPadL") or 0) - (pad:GetAttribute("FigmaPadR") or 0))
		ph = math.max(1, ph - (pad:GetAttribute("FigmaPadT") or 0) - (pad:GetAttribute("FigmaPadB") or 0))
	end
	if inst:IsA("GuiObject") then
		inst.BorderSizePixel = 0
	end
	if p.Size then
		inst.Size = udim2(p.Size.w, p.Size.h, pw, ph)
		inst:SetAttribute("FTB_DesignW", p.Size.w)
		inst:SetAttribute("FTB_DesignH", p.Size.h)
		inst:SetAttribute("FTB_ExplicitSizing", FTB_ExplicitSizing)
		inst:SetAttribute("FTB_LayoutPolicy", FTB_LayoutPolicy)
	end
	-- Centre pivot for every element (AnchorPoint 0.5): matches Figma's centre origin
	-- and is nicer for scaling/animation. Position is offset to the element's centre so
	-- it lands in the EXACT same spot — only the pivot changes. Nodes that already carry
	-- an explicit AnchorPoint (rotated/centred) keep their centre coords as-is.
	if p.AnchorPoint then
		inst.AnchorPoint = Vector2.new(p.AnchorPoint[1], p.AnchorPoint[2])
		if p.Position then
			inst.Position = udim2(p.Position.x, p.Position.y, pw, ph)
		end
	elseif p.Position and p.Size then
		inst.AnchorPoint = Vector2.new(0.5, 0.5)
		inst.Position = udim2(p.Position.x + p.Size.w / 2, p.Position.y + p.Size.h / 2, pw, ph)
	elseif p.Position then
		inst.Position = udim2(p.Position.x, p.Position.y, pw, ph)
	end
	if p.Position then
		if FTB_LayoutPolicy == "constraints" and parent and parent:IsA("GuiObject") and p.Size then
			local rules = p.Constraints or {}
			local ax,ay=inst.AnchorPoint.X,inst.AnchorPoint.Y
			local px=p.Position.x+(p.AnchorPoint and 0 or p.Size.w*ax)
			local py=p.Position.y+(p.AnchorPoint and 0 or p.Size.h*ay)
			local xs,xo,ws,wo=FTBLayoutMath.Axis(px,p.Size.w,pw,ax,rules.x)
			local ys,yo,hs,ho=FTBLayoutMath.Axis(py,p.Size.h,ph,ay,rules.y)
			inst.Position=UDim2.new(xs,xo,ys,yo);inst.Size=UDim2.new(ws,wo,hs,ho)
		end
		-- The blueprint just declared this position the truth, so the ink anchor
		-- must re-derive its base from it. A base captured on an already-shifted
		-- label (an old build's offset, a hand-drag) survived re-imports and kept
		-- ONE label high while everything around it healed.
		inst:SetAttribute("FW_TextYS0", nil)
		inst:SetAttribute("FW_TextY0", nil)
		inst:SetAttribute("FW_TextXS0", nil)
		inst:SetAttribute("FW_GradientShiftY", nil)
	end
	if p.Rotation then
		inst.Rotation = p.Rotation
	end
	if inst:IsA("GuiObject") then
		inst.AutomaticSize = Enum.AutomaticSize[p.AutomaticSize or "None"]
		if p.AutomaticSize then
			local x = p.AutomaticSize == "X" or p.AutomaticSize == "XY"
			local y = p.AutomaticSize == "Y" or p.AutomaticSize == "XY"
			inst.Size = UDim2.new(x and UDim.new() or inst.Size.X, y and UDim.new() or inst.Size.Y)
		end
		if FTB_LayoutPolicy == "constraints" or not useScale then
			if p.FTB_SizingX == "FILL" then inst.Size = UDim2.new(UDim.new(list and list.FillDirection==Enum.FillDirection.Horizontal and 0 or 1,0),inst.Size.Y) end
			if p.FTB_SizingY == "FILL" then inst.Size = UDim2.new(inst.Size.X,UDim.new(list and list.FillDirection==Enum.FillDirection.Vertical and 0 or 1,0)) end
		end
		if p.FTB_FillParent then inst.Size=UDim2.fromScale(1,1);inst.Position=UDim2.new();inst.AnchorPoint=Vector2.zero end
	end
	if p.ZIndex then
		inst.ZIndex = p.ZIndex
	end
	if p.LayoutOrder then
		inst.LayoutOrder = p.LayoutOrder
	end
	if p.Visible ~= nil then
		inst.Visible = p.Visible
	end
	if p.BackgroundColor3 then
		inst.BackgroundColor3 = color3(p.BackgroundColor3)
	end
	if p.BackgroundTransparency ~= nil then
		inst.BackgroundTransparency = p.BackgroundTransparency
	end
	if p.ClipsDescendants ~= nil and inst:IsA("GuiObject") then
		inst.ClipsDescendants = p.ClipsDescendants
	end
	if inst:IsA("CanvasGroup") and p.GroupTransparency ~= nil then
		inst.GroupTransparency = p.GroupTransparency
	end
	if inst:IsA("ScrollingFrame") then
		inst:SetAttribute("FTB_DynamicCanvas",p.FTB_DynamicCanvas or nil)
		-- Nothing overflowed in the design, so the engine grows the canvas itself —
		-- on the axis the designer chose. A shop row that a script fills at runtime
		-- arrives this way, and pinning it to Y left it scrolling the wrong way.
		if p.AutomaticCanvasSize == "Y" or p.AutomaticCanvasSize == "X" or p.AutomaticCanvasSize == "XY" then
			local sideways = p.AutomaticCanvasSize == "X"
			inst.CanvasSize = UDim2.new()
			inst.AutomaticCanvasSize = Enum.AutomaticSize[p.AutomaticCanvasSize]
			inst.ScrollingDirection = Enum.ScrollingDirection[p.ScrollingDirection or p.AutomaticCanvasSize]
		end
		-- CanvasSize.Scale resolves against this frame's parent. Children resolve
		-- Scale against AbsoluteCanvasSize. Both bases were checked in the engine;
		-- build/reconcile pass the authored canvas dimensions to the children.
		if p.CanvasSize and p.Size then
			local sw, sh = p.Size.w or 0, p.Size.h or 0
			local cw, ch = p.CanvasSize.w or 0, p.CanvasSize.h or 0
			inst.AutomaticCanvasSize = Enum.AutomaticSize.None
			-- CanvasSize.Scale is measured against the frame's PARENT, like Size —
			-- NOT against the scroll frame itself (the same rule UI Tools states in
			-- refFor). Dividing by the frame blew the canvas up by parent/frame and
			-- took every card with it: "everything is stretched and huge".
			if useScale and FTB_LayoutPolicy ~= "constraints" and pw > 0 and ph > 0 then
				inst.CanvasSize = UDim2.fromScale(cw / pw, ch / ph)
			else
				inst.CanvasSize = UDim2.fromOffset(cw, ch)
			end
			-- Both axes are stated even when only one overflows: it keeps the box the
			-- children are measured in exactly the design's, instead of the window minus
			-- a scrollbar. What stops the other axis moving is the DIRECTION, chosen in
			-- the plugin (vertical by default).
			if p.ScrollingDirection == "X" then
				inst.ScrollingDirection = Enum.ScrollingDirection.X
			else
				inst.ScrollingDirection = Enum.ScrollingDirection.Y
			end
		end
		if p.FWGridScroll and not p.FTB_DynamicCanvas then
			-- _grid + _scroll: the scaler owns CanvasSize (manual, from the grid's
			-- real content height) — AutomaticCanvasSize mis-measures padded grids.
			inst.AutomaticCanvasSize = Enum.AutomaticSize.None
			inst.CanvasSize = UDim2.new()
			inst.ScrollingDirection = Enum.ScrollingDirection.Y
			inst:SetAttribute("FWGridScroll", true)
			inst:SetAttribute("FWNestedGridScroll", p.FWNestedGridScroll == true and true or nil)
			-- The design reserved this many DESIGN px for the bar. The scaler resizes
			-- it with the rest of the UI: a fixed 6px bar eats a growing share of the
			-- row as the screen shrinks, and the fit cap takes that out of the cards.
			inst:SetAttribute("FigmaBar", p.ScrollBarThickness or 6)
		end
		if p.ScrollBarThickness then
			inst.ScrollBarThickness = p.ScrollBarThickness
		end
		if p.FTB_DynamicCanvas then
			inst:SetAttribute("FTB_DynamicCanvas",true)
			inst:SetAttribute("FWGridScroll",nil)
			inst.ScrollingDirection=Enum.ScrollingDirection[p.ScrollingDirection or "Y"]
		end
	end
	if (inst:IsA("TextButton") or inst:IsA("ImageButton")) and p.AutoButtonColor ~= nil then
		inst.AutoButtonColor = p.AutoButtonColor
	end
	if inst:IsA("TextLabel") or inst:IsA("TextButton") or inst:IsA("TextBox") then
		if p.RichText ~= nil then
			inst.RichText = p.RichText
		end
		inst:SetAttribute("FTB_RichTextSource",p.RichText and p.Text or nil)
		inst:SetAttribute("FTB_RichTextRendered",nil)
		if p.Text ~= nil then
			inst.Text = p.Text
		end
		-- _textbox: the drawn text is the placeholder, the field starts empty and keeps
		-- what the player typed. Written before the fonts so the placeholder inherits
		-- the same face and size the scaler settles below.
		if inst:IsA("TextBox") then
			if p.PlaceholderText ~= nil then
				inst.PlaceholderText = p.PlaceholderText
			end
			if p.PlaceholderColor3 then
				inst.PlaceholderColor3 = color3(p.PlaceholderColor3)
			end
			if p.ClearTextOnFocus ~= nil then
				inst.ClearTextOnFocus = p.ClearTextOnFocus
			end
			if p.TextEditable ~= nil then
				inst.TextEditable = p.TextEditable
			end
		end
		if p.TextColor3 then
			inst.TextColor3 = color3(p.TextColor3)
		end
		if p.TextTransparency ~= nil then
			inst.TextTransparency = p.TextTransparency
		end
		if p.TextXAlignment then
			inst.TextXAlignment = Enum.TextXAlignment[p.TextXAlignment]
		end
		if p.TextYAlignment then
			inst.TextYAlignment = Enum.TextYAlignment[p.TextYAlignment]
		end
		-- ORDER MATTERS, and it cost an evening: the engine couples these two, so
		-- writing TextWrapped = false CLEARS TextScaled. Written the other way round
		-- the label silently lost its TextScaled on every billboard import while the
		-- blueprint plainly asked for it. TextWrapped first, TextScaled last, always.
		if p.TextWrapped ~= nil then
			inst.TextWrapped = p.TextWrapped
		end
		-- A multiple of TextSize, so the px scaler cannot break it. Sent for
		-- wrapped labels whose Figma line height differs from the font's own.
		if p.LineHeight then
			inst.LineHeight = p.LineHeight
		end
		inst.TextTruncate = Enum.TextTruncate[p.TextTruncate or "None"]
		-- TextScaled is honoured again, but only where the converter ASKS for it:
		-- _fit and world-space billboards. The old blanket experiment shrank every
		-- sibling label by its own ratio — that is why this used to be ignored, and
		-- why it stays opt-in per label instead of a global switch.
		if p.TextScaled ~= nil then
			inst.TextScaled = p.TextScaled
			inst:SetAttribute("FW_TextScaledMine", p.TextScaled)
		end
		if p.TextSize then
			-- Design px initially (like the old plugin); the FramewispTextScaler
			-- applies the factor + resolution scale via the FigmaFontSize attribute.
			inst.TextSize = p.TextSize
			-- …and the scaler owns it again. Without this, a re-import or Live Sync
			-- wrote the design px over the scaled size, the scaler read the change as
			-- a developer's hand edit (FW_TextOwn) and left that label at raw design
			-- px for good — big on a small screen, small on a big one.
			inst:SetAttribute("FW_TextMine", nil)
			inst:SetAttribute("FW_TextOwn", nil)
		end
		if p.FontFace then
			local f = makeFont(p.FontFace)
			if f then
				inst.FontFace = f
				-- Where this face puts its baseline inside the line box Roblox draws.
				-- Stamped on the label so the runtime scaler and the editor preview
				-- read the same number, and so it can be tuned by hand in Studio.
				local bf = FW_BASE_FRAC[tostring(f.Family)]
				if bf then
					-- refresh OUR stamp when the table improves; a value the
					-- developer tuned by hand (differs from what we stamped) stays
					local cur = inst:GetAttribute("TextBaseFrac")
					local st = inst:GetAttribute("FW_BaseStamp")
					if cur == nil or cur == st then
						inst:SetAttribute("TextBaseFrac", bf)
						inst:SetAttribute("FW_BaseStamp", bf)
					end
				end
			end
		end
	end
	if inst:IsA("ImageLabel") or inst:IsA("ImageButton") then
		if p.Image ~= nil then
			inst:SetAttribute("FW_ImageSource", p.Image)
			local image, resolved = resolveImage(p.Image) -- backend gives a Decal id; resolve to the Image id
			inst.Image = image
			if resolved then unresolvedImages[inst] = nil else unresolvedImages[inst] = p.Image end
			pendingMark(inst, not resolved and p.Image ~= "")
		end
		if p.ImageTransparency ~= nil then
			inst.ImageTransparency = p.ImageTransparency
		end
		if p.ScaleType then
			inst.ScaleType = Enum.ScaleType[p.ScaleType]
		end
		if p.TileSize and p.Size then
			if useScale and p.Size.w > 0 and p.Size.h > 0 then
				inst.TileSize = UDim2.fromScale(p.TileSize.w / p.Size.w, p.TileSize.h / p.Size.h)
			else
				inst.TileSize = UDim2.fromOffset(p.TileSize.w, p.TileSize.h)
			end
		end
		-- A Design-tab shape: one 9-slice picture per style. SliceScale is in design px
		-- here; the scaler multiplies it by the screen's scale (FigmaSliceScale) on every pass.
		if p.SliceCenter then
			local r = p.SliceCenter
			pcall(function() inst.SliceCenter = Rect.new(r.x0, r.y0, r.x1, r.y1) end)
		end
		if p.SliceScale then
			pcall(function() inst.SliceScale = p.SliceScale end)
		end
	end
end

-- _color: which property actually PAINTS a class. The importer seeds the Color
-- attribute from it so the slot is already in the Properties panel with the
-- design's own colour in it; the runtime writes the same property at run time.
FW_COLOR_PROP = { -- global, like stampDesign: the main chunk is at Luau's local-register ceiling
	Frame = "BackgroundColor3", ScrollingFrame = "BackgroundColor3", CanvasGroup = "BackgroundColor3",
	ImageLabel = "ImageColor3", ImageButton = "ImageColor3",
	TextLabel = "TextColor3", TextButton = "TextColor3", TextBox = "TextColor3",
}
function fwColorProp(inst) -- global for the same reason
	local prop = FW_COLOR_PROP[inst.ClassName]
	if prop == "TextColor3" then
		local ok, txt = pcall(function() return inst.Text end)
		if ok and txt == "" then return "BackgroundColor3" end -- a Framewisp button shell holds no text: its fill IS its colour
	end
	return prop
end

local rememberManagedOptionalProps
local function build(spec, parent, pw, ph, inBB)
	local inst = Instance.new(spec.className)
	local p = spec.properties or {}
	-- World-space context: the root of a _billboard design carries the marker and
	-- children inherit it through this flag — the tree is only parented into its
	-- BillboardGui after build, so an ancestor check could never see it here.
	inBB = inBB or (spec.attributes and spec.attributes.FigmaBillboard ~= nil) or false
	applyProps(inst, p, pw, ph, parent)
	rememberManagedOptionalProps(inst, p)
	if spec.modifiers then
		for _, m in ipairs(spec.modifiers) do
			-- pcall: an unknown modifier class (e.g. UIShadow on an older Studio)
			-- must never take the whole import down with it.
			pcall(applyModifier, m, inst)
		end
	end
	-- Outlines scale with the design, not with the screen's pixel grid. In
	-- ScaledSize the engine reads Thickness as a fraction of the parent's shortest
	-- axis, so an outline keeps its proportion at any viewport and at any camera
	-- distance inside a billboard — where nothing else could scale it at all.
	if p.Size and p.Size.w and p.Size.h and FTB_LayoutPolicy ~= "constraints" then
		local short = math.max(1, math.min(p.Size.w, p.Size.h))
		for _, st in ipairs(inst:GetChildren()) do
			-- ONLY box outlines. A text outline follows the GLYPHS and must grow with
			-- the font, not with the label's box (which is usually far taller than the
			-- letters) — that is the scaler's job. And the mode is only trustworthy up
			-- to a tenth of the short side; past that, stay in pixels.
			-- Inside a _billboard both rules bend: TextScaled makes the glyphs fill
			-- the box (and the fit pass re-solves the fraction against the inked box
			-- afterwards), while a pixel outline has NO viewport scaler to fall back
			-- on in world space — it would simply be wrong at every camera distance.
			-- So text outlines ride along and the cap loosens to what the mode still
			-- renders faithfully. This is what keeps every stroke 1:1 with Figma.
			if st:IsA("UIStroke") then
				local dsw = st:GetAttribute("FigmaStrokeW")
				if inBB and not dsw then dsw = st:GetAttribute("FigmaTextStrokeW") end
				local frac = dsw and dsw > 0 and dsw / short or nil
				if frac and frac <= (inBB and 0.35 or 0.1) and (inBB or not st:GetAttribute("FigmaTextStrokeW"))
					and pcall(function() st.StrokeSizingMode = Enum.StrokeSizingMode.ScaledSize end) then
					st.Thickness = frac
					st:SetAttribute("FW_StrokeScaled", true)
				end
			end
		end
	end
	if spec.attributes then
		for k, v in pairs(spec.attributes) do
			inst:SetAttribute(k, v)
		end
	end
	if spec.attributes and spec.attributes.FigmaColor ~= nil then
		local prop = fwColorProp(inst)
		local grad = inst:FindFirstChildOfClass("UIGradient")
		if prop and inst:GetAttribute("Color") == nil then
			if grad then
				inst:SetAttribute("Color", grad.Color) -- a ColorSequence: stops and positions editable in Properties, like Figma's
			else
				local ok, cur = pcall(function() return inst[prop] end)
				if ok and typeof(cur) == "Color3" then inst:SetAttribute("Color", cur) end
			end
		end
	end
	-- Live Sync ownership: every instance Framewisp builds is marked FW_Owned so a
	-- later re-import can tell its own instances apart from anything a developer
	-- added by hand (which must never be touched). Content nodes also carry
	-- FigmaNodeId (set above from spec.attributes) as their diff identity.
	inst:SetAttribute("FW_Owned", true)
	inst.Name = spec.name or spec.className
	-- this instance's design size becomes the parent frame for its children
	local myW = (p.Size and p.Size.w) or pw
	local myH = (p.Size and p.Size.h) or ph
	-- Children of a ScrollingFrame resolve Scale against the CANVAS, not the window
	-- (same rule as refFor in UI Tools) — hand them the box they will be measured in.
	if p.CanvasSize then
		myW = math.max(myW, p.CanvasSize.w or 0)
		myH = math.max(myH, p.CanvasSize.h or 0)
	end
	if spec.children then
		for _, ch in ipairs(spec.children) do
			build(ch, inst, myW, myH, inBB)
		end
	end
	inst.Parent = parent
	return inst
end

-- Safety net for blueprints made by older Figma/backend builds. State variants
-- only work under their owning control; an orphan `_hover` otherwise remains
-- Visible=false forever (the exact 97H5AM failure).
local function repairOrphanStates(root)
	local repaired = 0
	local nodes = { root }
	for _, d in ipairs(root:GetDescendants()) do nodes[#nodes + 1] = d end
	for _, d in ipairs(nodes) do
		local state = d:GetAttribute("FigmaState")
		if state then
			local owner = nil
			local n = d.Parent
			while n and n ~= root.Parent do
				if state == "active" then
					if n:GetAttribute("FigmaAction") == "tab" and (n:IsA("TextButton") or n:IsA("ImageButton")) then owner = n break end
				elseif n:IsA("TextButton") or n:IsA("ImageButton") then
					owner = n break
				end
				n = n.Parent
			end
			if not owner then
				d:SetAttribute("FigmaState", nil)
				d:SetAttribute("FW_RecoveredState", state)
				if d:IsA("GuiObject") then d.Visible = true end
				repaired = repaired + 1
				warn(("[Framewisp] Recovered orphan _%s layer '%s' (no owning button)."):format(tostring(state), d:GetFullName()))
			end
		end
	end
	return repaired
end

-- Fresh uploads can take a few seconds before game:GetObjects can expose the
-- inner Image id. Retry in the background and report anything still unresolved.
local function retryUnresolvedImages(root, retryNow)
	-- Restore retry state after Studio/plugin restart. A successfully resolved
	-- image differs from its saved Decal source, so only still-blank sources enter
	-- the queue again.
	local nodes = { root }
	for _, d in ipairs(root:GetDescendants()) do nodes[#nodes + 1] = d end
	for _, inst in ipairs(nodes) do
		if inst:IsA("ImageLabel") or inst:IsA("ImageButton") then
			local source = inst:GetAttribute("FW_ImageSource")
			if type(source) == "string" and source ~= "" and inst.Image == source then
				unresolvedImages[inst] = source
				pendingMark(inst, true)
			else
				pendingMark(inst, false)
			end
		end
	end
	local function pending()
		local out = {}
		for inst, source in pairs(unresolvedImages) do
			if inst.Parent and (inst == root or inst:IsDescendantOf(root)) then
				out[#out + 1] = { inst = inst, source = source }
			end
		end
		return out
	end
	local initial = #pending()
	if initial == 0 then return 0, 0 end
	local function attemptPending()
		for _, item in ipairs(pending()) do
			-- A Live Sync may have assigned a newer source while this lookup was
			-- yielding. Never let an old retry overwrite that new image/generation.
			if unresolvedImages[item.inst] == item.source then
				if item.inst.Image ~= item.source then
					-- A developer manually replaced the image while moderation was
					-- pending. Their edit wins; stop managing this old source.
					unresolvedImages[item.inst] = nil
					pendingMark(item.inst, false)
				else
					local image, resolved = resolveImage(item.source)
					if unresolvedImages[item.inst] == item.source and item.inst.Image ~= item.source then
						unresolvedImages[item.inst] = nil
					elseif resolved and item.inst.Parent and unresolvedImages[item.inst] == item.source then
						item.inst.Image = image
						unresolvedImages[item.inst] = nil
						pendingMark(item.inst, false)
					end
				end
			end
		end
	end
	-- The UI's manual Retry button gets one immediate pass even when the existing
	-- background worker is sleeping. The same source/manual-edit guards still apply.
	if retryNow then attemptPending() end
	local remaining = #pending()
	if remaining == 0 then return initial, 0 end
	if retryWorkers[root] then return initial, remaining end
	retryWorkers[root] = true
	task.spawn(function()
		-- Roblox moderation commonly takes longer than the old ~20 second window —
		-- and on a bad day, hours: 28.09.2026 most fresh uploads sat in review for
		-- 4+ hours, and a twelve-minute give-up left every such design blank under
		-- "Done!" until Studio restarted. Quick tries first, then every two minutes
		-- for as long as six hours; each try is a local Studio lookup, not a billed
		-- request. The source stays marked either way, so the manual button, Live
		-- Sync and the next Studio session still pick it up.
		local schedule = { 2, 3, 5, 10, 20, 30, 60, 120, 180, 300 }
		for _ = 1, 175 do schedule[#schedule + 1] = 120 end
		for _, delay in ipairs(schedule) do
			task.wait(delay)
			if not root.Parent then retryWorkers[root] = nil return end -- the design was deleted
			attemptPending()
			if #pending() == 0 then
				print(("[Framewisp] All %d delayed image(s) resolved."):format(initial))
				if lateNote then lateNote(("Roblox approved the %d image(s) that were in review — they are in the design now."):format(initial), true) end
				retryWorkers[root] = nil
				return
			end
		end
		local left = pending()
		if #left > 0 then
			warn(("[Framewisp] %d image(s) are still unavailable after retries. They may be moderating or rejected:"):format(#left))
			for _, item in ipairs(left) do warn("  - " .. item.inst:GetFullName() .. " <- " .. tostring(item.source)) end
		end
		retryWorkers[root] = nil
	end)
	return initial, remaining
end

-- ================================================================== live sync
-- Forward declaration: reconcileScreen (below) re-runs the editor-side scaler after
-- a sync, but attachScaler is defined further down. Declared here so the reconcile
-- functions capture it as an upvalue instead of a nil global.
local attachScaler

-- Re-importing a code that is already in StarterGui does NOT rebuild from scratch.
-- We DIFF the new blueprint against the existing tree by FigmaNodeId and update in
-- place, so a developer's scripts, hand-added children and tweaks survive. Identity:
--   FigmaNodeId  — the source layer a content instance came from (diff key)
--   FW_Owned     — this instance was built by Framewisp (safe to touch); anything
--                  WITHOUT it was added by the developer and is never modified.

local MODIFIER_CLASSES = {
	UICorner = true, UIStroke = true, UIGradient = true, UIAspectRatioConstraint = true,
	UIShadow = true, UIPadding = true, UIListLayout = true, UIGridLayout = true, UIFlexItem = true,
	UITableLayout = true, UIScale = true, UISizeConstraint = true, UITextSizeConstraint = true,
}
-- FW_Owned helpers that carry no FigmaNodeId and regenerate themselves — never
-- diff-matched, orphaned or destroyed by a sync.
local HELPER_NAMES = { FWScale = true, FWTextBig = true, FramewispShade = true, FramewispPress = true, FramewispSmooth = true, FW_PendingImage = true, FW_SparkleLayer = true, FW_ShinyRepeat = true, FW_ShinyFade = true }

local function isModifier(c) return MODIFIER_CLASSES[c.ClassName] == true end
local function isHelper(c) return HELPER_NAMES[c.Name] == true or c:IsA("LuaSourceContainer") end
-- A child Framewisp built that reconcile may match / replace / remove.
local function isManaged(c)
	return c:GetAttribute("FW_Owned") == true and not isModifier(c) and not isHelper(c)
end
local function specId(spec) return spec.attributes and spec.attributes.FigmaNodeId end
local function specKey(spec) return spec.className .. "|" .. (spec.name or spec.className) end

-- Move a removed-but-referenceable instance out of the tree instead of deleting it:
-- a developer may have wired game logic to it, so keep it recoverable.
local function orphan(inst, screen)
	local folder = screen:FindFirstChild("FramewispRemoved")
	if not folder then
		folder = Instance.new("Folder")
		folder.Name = "FramewispRemoved"
		folder:SetAttribute("FW_Owned", true)
		folder.Parent = screen
	end
	inst.Parent = folder
	-- A Folder does NOT hide its GuiObject children — they keep RENDERING on
	-- screen. A removed full-screen panel then stretches over the whole UI as
	-- "garbage". Hide the removed instance so FramewispRemoved stays a
	-- recoverable stash, not visible junk. (Re-adopting reapplies Visible from
	-- the spec, so this never keeps a returning element hidden.)
	if inst:IsA("GuiObject") then inst.Visible = false end
end

-- Clear Framewisp-owned modifiers on inst and rebuild from spec.modifiers. A UICorner
-- or UIStroke a developer added by hand has no FW_Owned attribute and is left alone.
-- FWScale (the text scaler's UIScale) is FW_Owned but must survive — skip it.
local function refreshModifiers(inst, mods)
	for _, c in ipairs(inst:GetChildren()) do
		if isModifier(c) and c:GetAttribute("FW_Owned") and c.Name ~= "FWScale" then
			c:Destroy()
		end
	end
	if mods then
		for _, m in ipairs(mods) do pcall(applyModifier, m, inst) end
	end
end

-- Move a developer's own children (scripts, hand-added GuiObjects — anything NOT
-- FW_Owned) from an old instance onto a replacement. Used when a node keeps its
-- FigmaNodeId but changed Roblox class between imports, so the developer's work
-- follows the node instead of being stranded in FramewispRemoved.
local function adoptDeveloperChildren(old, new)
	for _, c in ipairs(old:GetChildren()) do
		if c:GetAttribute("FW_Owned") ~= true then
			c.Parent = new
		end
	end
end

-- A generated wrapper (Cells, Canvas) carries no FigmaNodeId of its own, but the
-- real design nodes inside it are exactly what a developer's scripts reference —
-- stash the wrapper instead of destroying them with it.
local function hasDesignDescendant(inst)
	for _, d in ipairs(inst:GetDescendants()) do
		if d:GetAttribute("FigmaNodeId") then return true end
	end
	return false
end

local function hasDeveloperDescendant(inst)
	for _, d in ipairs(inst:GetDescendants()) do
		if d:GetAttribute("FW_Owned") ~= true then return true end
	end
	return false
end

-- Wrapper insertion/removal (for example Frame[A] <-> Frame[Canvas[A]]) changes
-- parent-local diff boundaries. Snapshot top-level developer additions so they
-- can follow the same FigmaNodeId even when the managed wrapper structure moves.
local function snapshotDeveloperAttachments(root)
	local records = {}
	local owners = { root }
	for _, d in ipairs(root:GetDescendants()) do
		if d:GetAttribute("FW_Owned") == true then owners[#owners + 1] = d end
	end
	local function locator(owner)
		local path = {}
		local n = owner
		while n do
			local id = n:GetAttribute("FigmaNodeId")
			if id then return { baseId = id, path = path } end
			if n == root then return { atRoot = true, path = path } end
			table.insert(path, 1, n.ClassName .. "|" .. n.Name)
			n = n.Parent
		end
		return { atRoot = true, path = path }
	end
	for _, owner in ipairs(owners) do
		for _, child in ipairs(owner:GetChildren()) do
			if child:GetAttribute("FW_Owned") ~= true then
				records[#records + 1] = { child = child, locator = locator(owner) }
			end
		end
	end
	return records
end

local function restoreDeveloperAttachments(activeRoot, records)
	local byId = {}
	local nodes = { activeRoot }
	for _, d in ipairs(activeRoot:GetDescendants()) do nodes[#nodes + 1] = d end
	for _, d in ipairs(nodes) do
		local id = d:GetAttribute("FigmaNodeId")
		if id and not byId[id] then byId[id] = d end
	end
	for _, record in ipairs(records) do
		local child = record.child
		if not (child == activeRoot or child:IsDescendantOf(activeRoot)) then
			local loc = record.locator
			local target = loc.baseId and byId[loc.baseId] or (loc.atRoot and activeRoot or nil)
			if target then
				for _, key in ipairs(loc.path) do
					local nextTarget = nil
					for _, c in ipairs(target:GetChildren()) do
						if c:GetAttribute("FW_Owned") == true and c.ClassName .. "|" .. c.Name == key then
							nextTarget = c
							break
						end
					end
					if not nextTarget then break end -- wrapper changed: fall back to nearest stable owner
					target = nextTarget
				end
				child.Parent = target
			end
		end
	end
end

-- Root's visual modifiers only (never the aspect lock, layout, padding or FWScale).
local ROOT_VISUAL_MODS = { UICorner = true, UIStroke = true, UIGradient = true, UIShadow = true }
local function refreshRootModifiers(inst, mods)
	for _, c in ipairs(inst:GetChildren()) do
		if ROOT_VISUAL_MODS[c.ClassName] and c:GetAttribute("FW_Owned") then
			c:Destroy()
		end
	end
	if mods then
		for _, m in ipairs(mods) do
			if ROOT_VISUAL_MODS[m.className] then pcall(applyModifier, m, inst) end
		end
	end
end

-- Place the design root on screen: Exact (maps to the Figma artboard), whole-artboard
-- fill, or Fit & centre — all aspect-locked so nothing stretches. Idempotent: clears
-- any prior direct-child aspect lock, so it is safe to re-run on a Live Sync (the new
-- design's canvas size / place become the source of truth, avoiding drift).
-- Returns a note when "Exact" could not be honoured. It used to say so only in the
-- Output window, which nobody has open — so the toggle read "same spot as Figma"
-- and quietly centred the design, over and over.
local function placeRoot(root, bp)
	local fellBack = false
	for _, c in ipairs(root:GetChildren()) do
		if c:IsA("UIAspectRatioConstraint") and c:GetAttribute("FW_Owned") then c:Destroy() end
		if c:IsA("UISizeConstraint") and c.Name=="FTB_DesignSizeLimit" and c:GetAttribute("FW_Owned") then c:Destroy() end
	end
	local scr = bp.screen
	local hasScreen = type(scr) == "table" and type(scr.w) == "number" and type(scr.h) == "number"
		and scr.w > 0 and scr.h > 0
	root.AnchorPoint = Vector2.new(0.5, 0.5)
	root:SetAttribute("FTB_SizingMode", bp.sizingMode or "scale")
	if bp.sizingMode == "offset" then
		local ref = hasScreen and scr or bp.canvas
		local exact = placementMode == "full" and hasScreen and type(bp.place) == "table"
		local px = exact and tonumber(bp.place.x) or ref.w / 2
		local py = exact and tonumber(bp.place.y) or ref.h / 2
		root.Position = UDim2.fromOffset(px or ref.w / 2, py or ref.h / 2)
		root.Size = UDim2.fromOffset(bp.canvas.w, bp.canvas.h)
		return nil
	end
	local aspect = Instance.new("UIAspectRatioConstraint")
	aspect.AspectRatio = bp.canvas.w / math.max(bp.canvas.h, 1)
	aspect:SetAttribute("FW_Owned", true)
	if bp.sizingMode == "scale" then
		-- The selected artboard is its own reference when exported on its own.
		-- Nested panels use their actual artboard, never an unrelated 1920x1080.
		local ref = hasScreen and scr or bp.canvas
		local exact = placementMode == "full" and hasScreen and type(bp.place) == "table"
		local px = exact and tonumber(bp.place.x) or ref.w / 2
		local py = exact and tonumber(bp.place.y) or ref.h / 2
		root.Position = UDim2.fromScale((px or ref.w / 2) / ref.w, (py or ref.h / 2) / ref.h)
		root.Size = UDim2.fromScale(bp.canvas.w / ref.w, bp.canvas.h / ref.h)
		if bp.layoutPolicy=="constraints" then aspect:Destroy();return nil end
		if bp.layoutPolicy=="design" then
			local limit=Instance.new("UISizeConstraint");limit.Name="FTB_DesignSizeLimit";limit:SetAttribute("FW_Owned",true);limit.MaxSize=Vector2.new(bp.canvas.w,bp.canvas.h);limit.Parent=root
		end
		aspect.AspectType = Enum.AspectType.FitWithinMaxSize
	elseif placementMode == "full" and hasScreen then
		-- World / Exact: `place` is the design's CENTRE within the artboard; anchor 0.5
		-- keeps render-bounds and rotation consistent. build() already set root.Rotation.
		local px = (type(bp.place) == "table" and tonumber(bp.place.x)) or 0
		local py = (type(bp.place) == "table" and tonumber(bp.place.y)) or 0
		root.Position = UDim2.fromScale(px / scr.w, py / scr.h)
		root.Size = UDim2.fromScale(bp.canvas.w / scr.w, bp.canvas.h / scr.h)
		aspect.AspectType = Enum.AspectType.FitWithinMaxSize
	else
		-- Fit & centre — and ALSO the fallback for "Exact" without artboard info.
		-- "Exact" used to treat a screen-less blueprint as "the design IS the
		-- screen" and set Size(1,1): correct for a real whole-artboard export,
		-- but a bare panel exported without an artboard blew up to the entire
		-- viewport (real user report: a 766x678 VIP frame filling the screen).
		-- With no reference there is nothing to be exact against — centre it.
		-- The canvas fraction of 1920x1080 is CLAMPED to 1, so a full-HD or
		-- larger artboard still fills the screen exactly as before, while a
		-- panel lands at its designed fraction, aspect-locked.
		if placementMode == "full" then
			warn("[Framewisp] Exact layout: this convert has no artboard reference (the frame was exported on its own), so it was centred instead. For the exact Figma position, place the frame inside a screen-size artboard and convert again.")
			fellBack = true
		end
		root.Position = UDim2.fromScale(0.5, 0.5)
		local REF_W, REF_H = 1920, 1080
		root.Size = UDim2.fromScale(math.min(bp.canvas.w / REF_W, 1), math.min(bp.canvas.h / REF_H, 1))
		aspect.AspectType = Enum.AspectType.FitWithinMaxSize
	end
	aspect.Parent = root
	if fellBack then
		return "Exact layout needs an artboard: this frame was exported on its own, so it was centred. Put it inside a screen-size frame in Figma and convert again."
	end
	return nil
end

-- Remember only optional properties that the PREVIOUS blueprint actually owned.
-- A missing property must reset when a Figma tag/style was removed, but must not
-- erase an unrelated manual Studio edit on a property Framewisp never supplied.
local OPTIONAL_PROP_MARKERS = {
	Rotation = "FW_HadRotation",
	Visible = "FW_HadVisible",
	RichText = "FW_HadRichText",
}
rememberManagedOptionalProps = function(inst, p)
	for prop, marker in pairs(OPTIONAL_PROP_MARKERS) do
		inst:SetAttribute(marker, p[prop] ~= nil and true or nil)
	end
end

local function resetRemovedProps(inst, p)
	if inst:IsA("GuiObject") then
		if p.Rotation == nil and inst:GetAttribute(OPTIONAL_PROP_MARKERS.Rotation) then inst.Rotation = 0 end
		if p.Visible == nil and inst:GetAttribute(OPTIONAL_PROP_MARKERS.Visible) then inst.Visible = true end
	end
	if inst:IsA("TextLabel") or inst:IsA("TextButton") or inst:IsA("TextBox") then
		if p.RichText == nil and inst:GetAttribute(OPTIONAL_PROP_MARKERS.RichText) then inst.RichText = false end
	end
	-- A picture that MOVED (a card that gained a shadow hands its paint to an "Art"
	-- child) leaves the old one behind: applyProps only ever writes properties the
	-- new spec carries, so the shell kept drawing the previous image UNDER the new
	-- child — the same art twice, at two sizes. Only we ever set this, and only via
	-- FW_ImageSource, so clearing it cannot touch a developer's own image.
	if (inst:IsA("ImageLabel") or inst:IsA("ImageButton")) and p.Image == nil
		and inst:GetAttribute("FW_ImageSource") ~= nil then
		inst.Image = ""
		inst:SetAttribute("FW_ImageSource", nil)
		pendingMark(inst, false)
	end
end

local reconcileNode
-- Match spec.children against inst's managed children (by FigmaNodeId, or by
-- class+name for id-less internal nodes like "Canvas"/shadows), then update / add /
-- remove. `stat` accumulates the {upd, add, rem} counts for the summary line.
local function reconcileChildren(spec, inst, screen, myW, myH, stat)
	-- Snapshot the ORIGINAL managed children first. The gone-pass must iterate this
	-- list, NOT inst:GetChildren() again — build() below adds new nodes mid-pass and
	-- those must not be seen as "removed" and immediately destroyed.
	local existing, byId, byKey = {}, {}, {}
	for _, c in ipairs(inst:GetChildren()) do
		if isManaged(c) then
			existing[#existing + 1] = c
			local id = c:GetAttribute("FigmaNodeId")
			if id then
				byId[id] = c
			else
				local k = c.ClassName .. "|" .. c.Name
				byKey[k] = byKey[k] or c
			end
		end
	end
	local matched = {}
	for _, chspec in ipairs(spec.children or {}) do
		local id = specId(chspec)
		-- An id-bearing spec matches by id ONLY (never fall back to name — that would
		-- let a brand-new node adopt an unrelated id-less instance). Id-less internal
		-- nodes (Canvas / shadows / background) match by class+name.
		local ex
		if id then ex = byId[id] else ex = byKey[specKey(chspec)] end
		if ex and ex.ClassName == chspec.className and not matched[ex] then
			matched[ex] = true
			reconcileNode(chspec, ex, screen, myW, myH, stat)
		elseif id and ex and ex.ClassName ~= chspec.className and not matched[ex] then
			-- Replace only this node's shell. Move the old managed children into it
			-- and reconcile recursively so developer additions nested at ANY depth
			-- stay attached to their original FigmaNodeId owners.
			local shellSpec = {}
			for k, v in pairs(chspec) do if k ~= "children" then shellSpec[k] = v end end
			local newInst = build(shellSpec, nil, myW, myH)
			adoptDeveloperChildren(ex, newInst)
			for _, child in ipairs(ex:GetChildren()) do
				if isManaged(child) then child.Parent = newInst end
			end
			newInst.Parent = inst
			matched[ex] = true
			orphan(ex, screen)
			stat.add = stat.add + 1
			stat.rem = stat.rem + 1
			local p = chspec.properties or {}
			local childW = (p.Size and p.Size.w) or myW
			local childH = (p.Size and p.Size.h) or myH
			reconcileChildren(chspec, newInst, screen, childW, childH, stat)
		else
			local newInst = build(chspec, inst, myW, myH) -- genuinely new node
			stat.add = stat.add + 1
		end
	end
	-- Gone: original managed children with no matching spec this pass.
	for _, c in ipairs(existing) do
		if not matched[c] then
			if c:GetAttribute("FigmaNodeId") or hasDesignDescendant(c) or hasDeveloperDescendant(c) then
				orphan(c, screen) -- a real design node a developer might reference — keep it recoverable
			else
				c:Destroy() -- pure Framewisp decoration (old shadow / background) — safe to drop
			end
			stat.rem = stat.rem + 1
		end
	end
end

function reconcileNode(spec, inst, screen, pw, ph, stat)
	local p = spec.properties or {}
	resetRemovedProps(inst, p)
	applyProps(inst, p, pw, ph)
	rememberManagedOptionalProps(inst, p)
	-- A renamed layer keeps its id but must adopt the new name (build() sets it too);
	-- otherwise name-based lookups and name-matched shadow siblings drift.
	inst.Name = spec.name or spec.className
	-- Text changed? Drop the scaler's cached original ("FW_Text0") so the next pass
	-- re-baselines and can size the new text width-exact instead of the fallback path.
	if p.Text ~= nil then inst:SetAttribute("FW_Text0", nil) end
	refreshModifiers(inst, spec.modifiers)
	-- Clear FW-managed design attributes the new spec no longer carries, THEN set
	-- the current ones. Without the clear, REMOVING a tag in Figma (e.g. _nodim,
	-- _open, _bind) leaves the old Figma* attribute stale on Live Sync — the image
	-- keeps not-dimming / the button keeps opening, "same as before the edit".
	-- FigmaNodeId is the match anchor and is always re-set below — never drop it.
	local want = spec.attributes or {}
	for k in pairs(inst:GetAttributes()) do
		if k:sub(1, 5) == "Figma" and k ~= "FigmaNodeId" and want[k] == nil then
			inst:SetAttribute(k, nil)
		end
	end
	if spec.attributes then
		for k, v in pairs(spec.attributes) do inst:SetAttribute(k, v) end
	end
	inst:SetAttribute("FW_Owned", true)
	stat.upd = stat.upd + 1
	local myW = (p.Size and p.Size.w) or pw
	local myH = (p.Size and p.Size.h) or ph
	-- Children of a ScrollingFrame resolve Scale against the CANVAS, not the window
	-- (same rule as refFor in UI Tools) — hand them the box they will be measured in.
	if p.CanvasSize then
		myW = math.max(myW, p.CanvasSize.w or 0)
		myH = math.max(myH, p.CanvasSize.h or 0)
	end
	reconcileChildren(spec, inst, screen, myW, myH, stat)
end


-- Keep a Figma paint fixed in its authored box while the substitute font is
-- anchored or spills through a UIScale above Roblox's 100px TextSize limit.
-- Mirrored into the generated TextScaler: it only runs when geometry changes.
function fwGradientAnchor(d)
	if d:GetAttribute("FTB_MotionFlow") then return end
	local grads = {}
	for _, c in ipairs(d:GetChildren()) do
		if c:IsA("UIGradient") and d:GetAttribute("FigmaFlow") == nil then grads[#grads + 1] = c
		elseif c:IsA("UIStroke") and d:GetAttribute("FigmaStroke") == nil and d:GetAttribute("FigmaFlow") == nil then
			for _, g in ipairs(c:GetChildren()) do if g:IsA("UIGradient") then grads[#grads + 1] = g end end
		end
	end
	if #grads == 0 then return end
	fwGradientData = fwGradientData or setmetatable({}, { __mode = "k" })
	local host = d:FindFirstChild("FW_Scale")
	local ch = host and host:FindFirstChild("k_text")
	local spill = ch and ch.Value or 1
	local shift = d:GetAttribute("FW_GradientShiftY") or 0
	local anchor = d.AnchorPoint
	for _, grad in ipairs(grads) do
		local raw = grad:GetAttribute("FigmaGradient")
		if type(raw) ~= "string" then continue end
		local entry = fwGradientData[grad]
		if not entry or entry.raw ~= raw then
			local ok, paint = pcall(function() return game:GetService("HttpService"):JSONDecode(raw) end)
			if not ok or type(paint) ~= "table" or type(paint.geometry) ~= "table" or type(paint.stops) ~= "table" then continue end
			entry = { raw = raw, paint = paint }
			fwGradientData[grad] = entry
		end
		local key = tostring(spill) .. ":" .. tostring(shift) .. ":" .. tostring(anchor.X) .. ":" .. tostring(anchor.Y)
		if entry.key == key then continue end
		if entry.color and (grad.Color ~= entry.color or grad.Transparency ~= entry.alpha
			or grad.Rotation ~= entry.rotation or grad.Offset ~= entry.offset) then
			entry.own = true -- a developer edited the sequence: retain their paint
		end
		if entry.own then continue end
		local g, stops = entry.paint.geometry, entry.paint.stops
		if #stops < 1 or not (g.w > 0 and g.h > 0 and g.bw > 0 and g.bh > 0) then continue end
		local w, h = g.bw * spill, g.bh * spill
		local x = g.x - (spill - 1) * g.bw * anchor.X
		local y = g.y + shift - (spill - 1) * g.bh * anchor.Y
		local qx, qy = g.a / g.w, g.b / g.h
		local q = math.sqrt(qx * qx + qy * qy)
		local center = qx * (x + w / 2) + qy * (y + h / 2) + g.c
		local function sample(t)
			if t <= stops[1].p then return stops[1] end
			for i = 2, #stops do
				local l, r = stops[i - 1], stops[i]
				if t <= r.p then
					local u = r.p - l.p > 1e-10 and (t - l.p) / (r.p - l.p) or 1
					return { r = l.r + (r.r - l.r) * u, g = l.g + (r.g - l.g) * u,
						b = l.b + (r.b - l.b) * u, a = l.a + (r.a - l.a) * u }
				end
			end
			return stops[#stops]
		end
		local first, last = 1, #stops
		local function same(l, r)
			return math.abs(l.r - r.r) <= 1e-10 and math.abs(l.g - r.g) <= 1e-10
				and math.abs(l.b - r.b) <= 1e-10 and math.abs(l.a - r.a) <= 1e-10
		end
		while first < last and same(stops[first], stops[first + 1]) do first += 1 end
		while last > first and same(stops[last], stops[last - 1]) do last -= 1 end
		local span, start, nx, ny = 1, center, 1, 0
		if q >= 1e-10 then
			nx, ny = qx / q, qy / q
			local length = math.min(math.abs(nx) > 1e-10 and w / math.abs(nx) or math.huge,
				math.abs(ny) > 1e-10 and h / math.abs(ny) or math.huge)
			span = q * length
			local extent = (math.abs(qx) * w + math.abs(qy) * h) / 2
			local lo, hi = math.max(center - extent, stops[first].p), math.min(center + extent, stops[last].p)
			start = center - span / 2
			if hi > lo and hi - lo <= span + 1e-8 then start = math.max(hi - span, math.min(lo, start)) end
		end
		local times = { 0 }
		local values = { sample(q < 1e-10 and center or start) }
		if q >= 1e-10 then
			for i = first, last do
				local stop = stops[i]
				local t = (stop.p - start) / span
				if t > 1e-8 and t < 1 - 1e-8 then times[#times + 1] = t; values[#values + 1] = stop end
			end
		end
		times[#times + 1] = 1
		values[#values + 1] = sample(q < 1e-10 and center or start + span)
		if #times > 20 then
			times, values = {}, {}
			for i = 0, 19 do
				times[#times + 1] = i / 19; values[#values + 1] = sample(start + span * i / 19)
			end
			grad:SetAttribute("FW_GradientApprox", true)
		end
		for i = #times - 1, 2, -1 do if times[i] >= times[i + 1] then times[i] = times[i + 1] - 1e-6 end end
		local colors, alpha = {}, {}
		for i, t in ipairs(times) do
			local c = values[i]
			colors[#colors + 1] = ColorSequenceKeypoint.new(t, Color3.new(c.r, c.g, c.b))
			alpha[#alpha + 1] = NumberSequenceKeypoint.new(t, 1 - c.a)
		end
		grad.Color, grad.Transparency = ColorSequence.new(colors), NumberSequence.new(alpha)
		grad.Rotation = q < 1e-10 and 0 or math.deg(math.atan2(qy, qx))
		local delta = q < 1e-10 and 0 or (start + span / 2 - center) / q
		grad.Offset = Vector2.new(delta * nx / w, delta * ny / h)
		entry.key, entry.color, entry.alpha = key, grad.Color, grad.Transparency
		entry.rotation, entry.offset = grad.Rotation, grad.Offset
	end
end

function fwInkAnchor(d, k)
	if not (d:IsA("TextLabel") or d:IsA("TextButton") or d:IsA("TextBox")) then return end
	-- Why (or why not) this label was anchored, readable in the Properties panel:
	-- one silent gate exit cost a full round of guessing which label it was.
	local function why(r) d:SetAttribute("FW_Anchor", r) end
	if d.TextScaled then return why("TextScaled — Roblox owns the fit") end
	if d:FindFirstAncestorWhichIsA("BillboardGui") then return why("billboard") end
	local emD = d:GetAttribute("FigmaFontSize")
	if type(emD) ~= "number" then return why("no FigmaFontSize") end
	local baseY = d:GetAttribute("FigmaBaseY")
	-- the MEASURED Roblox fraction beats the design font's metric
	local baseF = d:GetAttribute("TextBaseFrac") or d:GetAttribute("FigmaBaseF")
	local inkC = d:GetAttribute("FigmaInkC")
	if type(baseF) ~= "number" then return why("no baseline fraction") end
	if type(baseY) ~= "number" and type(inkC) ~= "number" then return why("no baseline from the export — re-export") end
	if d.AbsoluteSize.Y < 1 then return why("not laid out yet") end
	local ph = d.Parent and d.Parent:IsA("GuiObject") and d.Parent.AbsoluteSize.Y or 0
	if ph < 1 then return why("parent not laid out") end
	local L = d.TextSize
	local host = d:FindFirstChild("FW_Scale")
	local ch = host and host:FindFirstChild("k_text")
	if ch then L = L * ch.Value end
	-- The label's own UIScale inflates its AbsoluteSize, while FW_TextPad keeps the
	-- text in the design box: measure the line against that box, not the grown one.
	local boxH = d.AbsoluteSize.Y / ((host and host.Scale > 0) and host.Scale or 1)
	local pos = d.Position
	-- Undo whatever a previous build wrote. Older builds shifted the OFFSET, and
	-- the game's scaler moved labels again in Play — text that jumped on run and
	-- could slide into a clipping shell. The shift is proportional to the
	-- viewport (every term scales with k), so written into the SCALE it is a
	-- static fact of the design: nothing moves at run time, ever.
	local yOff = pos.Y.Offset
	local legacy = d:GetAttribute("FW_TextY0")
	if type(legacy) == "number" then
		yOff = legacy
		d:SetAttribute("FW_TextY0", nil)
	end
	local ys0 = d:GetAttribute("FW_TextYS0")
	if type(ys0) ~= "number" then
		ys0 = pos.Y.Scale
		d:SetAttribute("FW_TextYS0", ys0)
	end
	local ay = d.TextYAlignment
	local lineTop
	if ay == Enum.TextYAlignment.Center then lineTop = boxH / 2 - L / 2
	elseif ay == Enum.TextYAlignment.Top then lineTop = 0
	else lineTop = boxH - L end
	local shift
	if type(baseY) == "number" then
		shift = baseY * k - (lineTop + baseF * L) -- Roblox's baseline onto the design's
	else
		if ay ~= Enum.TextYAlignment.Center then return end
		shift = L / 2 - (baseF * L - inkC * emD * k) -- older export: centre the ink
	end
	-- a wrong answer must not throw the label: past its own height, leave it be
	if math.abs(shift) > boxH then
		return why(string.format("shift %.1f px exceeds the label — the numbers do not describe it", shift))
	end
	local angle = math.rad(d.Rotation or 0)
	if math.abs(angle) < 1e-10 then
		d.Position = UDim2.new(pos.X.Scale, pos.X.Offset, ys0 + shift / ph, yOff)
	else
		local pw = d.Parent.AbsoluteSize.X
		local xs0 = d:GetAttribute("FW_TextXS0")
		if type(xs0) ~= "number" then xs0 = pos.X.Scale; d:SetAttribute("FW_TextXS0", xs0) end
		local dx, dy = -math.sin(angle) * shift, math.cos(angle) * shift
		d.Position = UDim2.new(xs0 + (pw and pw > 0 and dx / pw or 0), pos.X.Offset, ys0 + dy / ph, yOff)
	end
	d:SetAttribute("FW_GradientShiftY", k > 0 and shift / k or 0)
	why(string.format("ok %+.1f px (L=%.1f baseF=%.3f align=%s)", shift, L, baseF, tostring(ay)))
end

function stampDesign(screen, root, w, h) -- global, like attachScaler: the main chunk is at Luau's local-register ceiling
	for _, host in ipairs({ screen, root }) do
		if host then
			host:SetAttribute("BB_DesignH", h)
			host:SetAttribute("BB_DesignW", w)
			host:SetAttribute("BB_TextFactor", TEXT_SIZE_FACTOR)
			host:SetAttribute("FTB_SizingMode", useScale and "scale" or "offset")
			host:SetAttribute("FTB_LayoutPolicy", FTB_LayoutPolicy)
		end
	end
end

local function reconcileScreen(screen, bp)
	local placeNote = nil
	local w, h = bp.canvas.w, bp.canvas.h
	-- One-time cleanup: an older plugin left removed elements RENDERING inside
	-- FramewispRemoved (a Folder doesn't hide GuiObjects). Sweep it hidden so a
	-- single sync clears accumulated on-screen junk without a manual delete.
	local removedFolder = screen:FindFirstChild("FramewispRemoved")
	if removedFolder then
		for _, c in ipairs(removedFolder:GetChildren()) do
			if c:IsA("GuiObject") then c.Visible = false end
		end
	end
	local rootSpec = bp.root
	local rootId = specId(rootSpec)
	-- The design root is the FW_Owned GuiObject child of the ScreenGui (service
	-- scripts are siblings; FramewispRemoved is a Folder). Prefer an id match.
	local existingRoot
	for _, c in ipairs(screen:GetChildren()) do
		if c:IsA("GuiObject") and c:GetAttribute("FW_Owned") then
			if rootId and c:GetAttribute("FigmaNodeId") == rootId then
				existingRoot = c
				break
			end
			existingRoot = existingRoot or c
		end
	end
	if not existingRoot then return nil end
	local developerAttachments = snapshotDeveloperAttachments(existingRoot)

	local stat = { upd = 0, add = 0, rem = 0 }
	-- Some visual changes legitimately change the Roblox class (for example a
	-- Frame becomes a CanvasGroup when group opacity is introduced). Child nodes
	-- already rebuild on class changes, but the root used to be updated in place,
	-- so GroupTransparency was silently ignored and could then stay stale. Build
	-- only a replacement SHELL detached first, then reconcile the existing managed
	-- children into it. This preserves developer scripts/objects at every depth.
	if existingRoot.ClassName ~= rootSpec.className then
		local shellSpec = {}
		for k, v in pairs(rootSpec) do if k ~= "children" then shellSpec[k] = v end end
		local replacement = build(shellSpec, nil, w, h)
		placeNote = placeRoot(replacement, bp) or placeNote
		adoptDeveloperChildren(existingRoot, replacement)
		for _, child in ipairs(existingRoot:GetChildren()) do
			if isManaged(child) then child.Parent = replacement end
		end
		replacement.Parent = screen
		orphan(existingRoot, screen)
		local p = rootSpec.properties or {}
		local myW = (p.Size and p.Size.w) or w
		local myH = (p.Size and p.Size.h) or h
		reconcileChildren(rootSpec, replacement, screen, myW, myH, stat)
		restoreDeveloperAttachments(replacement, developerAttachments)
		stampDesign(screen, replacement, w, h)
		FTBMotionInstaller.Install(screen, replacement, bp)
		FTBPolishInstaller.Install(screen, replacement, bp)
		attachScaler(screen)
		Selection:Set({ replacement })
		return ("Synced — root rebuilt %s → %s; %d updated, %d added, %d removed. Scripts and unmanaged children were kept; Framewisp-owned properties now match Figma."):format(
			existingRoot.ClassName, replacement.ClassName, stat.upd, stat.add, stat.rem
		)
	end

	-- Refresh the root's own visuals + modifiers, then RE-PLACE it from the new design
	-- (placeRoot recomputes position/size/aspect from the new canvas & placement — so a
	-- resized or moved design doesn't drift). applyProps sets geometry first; placeRoot
	-- overrides it with the correct on-screen placement.
	local p = rootSpec.properties or {}
	resetRemovedProps(existingRoot, p)
	applyProps(existingRoot, p, w, h)
	rememberManagedOptionalProps(existingRoot, p)
	existingRoot.Name = rootSpec.name or existingRoot.Name
	refreshRootModifiers(existingRoot, rootSpec.modifiers)
	local want = rootSpec.attributes or {}
	for k in pairs(existingRoot:GetAttributes()) do
		-- The top-level blueprint can legitimately change from the source node to
		-- an id-less Holder (for example when a root PNG shadow is introduced).
		-- Keeping the old FigmaNodeId on that wrapper creates duplicate identities
		-- and restores developer attachments onto the wrong instance.
		if k:sub(1, 5) == "Figma" and want[k] == nil then existingRoot:SetAttribute(k, nil) end
	end
	for k, v in pairs(want) do existingRoot:SetAttribute(k, v) end
	placeNote = placeRoot(existingRoot, bp) or placeNote
	stampDesign(screen, existingRoot, w, h)
	local myW = (p.Size and p.Size.w) or w
	local myH = (p.Size and p.Size.h) or h
	reconcileChildren(rootSpec, existingRoot, screen, myW, myH, stat)
	restoreDeveloperAttachments(existingRoot, developerAttachments)
	FTBMotionInstaller.Install(screen, existingRoot, bp)
	FTBPolishInstaller.Install(screen, existingRoot, bp)

	-- Re-run editor-side scaling so any changed/added text sizes correctly, and
	-- keep the design selected for the user.
	attachScaler(screen)
	Selection:Set({ existingRoot })
	return ("Synced — %d updated, %d added, %d removed. Scripts and unmanaged children were kept; Framewisp-owned properties now match Figma."):format(stat.upd, stat.add, stat.rem)
		.. (placeNote and (" " .. placeNote) or "")
end

-- ===================================================================== scaler

-- TextSize / stroke thickness are ABSOLUTE px and don't follow the fromScale
-- frame, so they're recomputed as design px x (rendered height / design height).
-- This hooks that (re)scaler to an imported ScreenGui: applied now and on every
-- viewport resize. Called for fresh imports AND re-attached to previously
-- imported GUIs on every Studio session start — otherwise a place reopened (or
-- opened on another machine with a different viewport) keeps the OLD machine's
-- pixel values: layout adapts but text stays small/large and drifts off its spot.
local TextService = game:GetService("TextService")

-- One resize connection per screen. attachScaler is re-run after every Live Sync,
-- so without this each sync would stack another AbsoluteSize handler (a leak that
-- makes the scaler fire N times per resize). Weak keys let collected GUIs drop out.
local scalerConns = setmetatable({}, { __mode = "k" })

local function findManagedRoot(screen)
	local fallback = nil
	for _, child in ipairs(screen:GetChildren()) do
		if child:IsA("BillboardGui") then
			local inner = child:FindFirstChildWhichIsA("GuiObject")
			if inner then return inner end
		end
		if child:IsA("ObjectValue") and child.Name == "FW_ExtraRoot" and child.Value then
			-- _billboard: the collector sits on its anchor Part, so the pointer is
			-- the way home. Miss it and the scaler never attaches — TextSize stays
			-- in fixed px while the billboard shrinks and the text swells.
			local inner = child.Value:FindFirstChildWhichIsA("GuiObject")
			if inner then return inner end
		end
		if child:IsA("GuiObject") then
			fallback = fallback or child
			if child:GetAttribute("FW_Owned") == true then return child end
		end
	end
	return fallback -- legacy imports created before FW_Owned
end

function attachScaler(screen)
	local root = findManagedRoot(screen)
	local designH = screen:GetAttribute("BB_DesignH") or (root and root:GetAttribute("BB_DesignH"))
	if not root or type(designH) ~= "number" or designH <= 0 then return end
	-- A world-space design has no viewport to fit: the BillboardGui scales itself
	-- with camera distance, so its AbsoluteSize changes on every camera move and
	-- this pass would re-solve the whole tree each frame (Output spam, wasted work)
	-- only to fight the TextScaled the labels need. Leave billboards alone.
	if root:FindFirstAncestorWhichIsA("BillboardGui") then return end
	-- Drop any previous scaler hooked to this screen (a prior import/sync pass).
	local prev = scalerConns[screen]
	if prev then prev:Disconnect() end
	local designW = screen:GetAttribute("BB_DesignW") or root:GetAttribute("BB_DesignW")
	local factor = screen:GetAttribute("BB_TextFactor") or root:GetAttribute("BB_TextFactor") or TEXT_SIZE_FACTOR
	-- WIDTH-EXACT text sizing. The design carries each label's tight glyph width
	-- (FigmaTextW). We measure the SUBSTITUTE font's advance width at TextSize 100
	-- (GetTextBoundsAsync) and solve linearly for the TextSize that spans exactly
	-- the design footprint — metric-exact for any font, no 1.16-style guessing.
	-- Cached per FONT FACE + TEXT, never per label: two labels that read the same
	-- string in the same face must get the same number. Cached per label, the one
	-- measured while the font was still downloading kept the FALLBACK face's advance
	-- and rendered at another size than its twins (three identical "ON" buttons,
	-- the first one big — only on machines that had not downloaded the font yet).
	-- false = definitively unmeasurable (empty text).
	local byKey = {}
	local facesReady = {}
	local ContentProvider = game:GetService("ContentProvider")
	local function faceOf(d)
		local f = d.FontFace
		if not f then return "?" end
		return tostring(f.Family) .. "|" .. tostring(f.Weight) .. "|" .. tostring(f.Style)
	end
	local function textKey(d)
		return faceOf(d) .. "|" .. (d.ContentText:gsub("^%s+", ""):gsub("%s+$", ""))
	end
	local reverified = false
	-- _grid canvas rewiring: one AbsoluteContentSize connection per grid; the
	-- closure is refreshed each pass so it always uses the current k.
	local gridInfo = setmetatable({}, { __mode = "k" })
	-- A datamodel that is not being rendered reports a 1x1 viewport while its GUIs
	-- keep a stale, collapsed AbsoluteSize. Every path that writes geometry checks
	-- this: press Play and the EDITOR datamodel goes exactly like that, and writing
	-- from it is how a play session ended up with cards a third of their size.
	local function fwRenders()
		local cam = workspace.CurrentCamera
		return cam ~= nil and cam.ViewportSize.X >= 2 and cam.ViewportSize.Y >= 2
	end

	-- How far a hovered card reaches past its cell, in DESIGN px. Only used to keep
	-- a hand-typed SmoothHover from being clipped; the converter already reserved
	-- the room it knew about, so this never moves a design that was imported whole.
	local function fwHoverRoom(cells, cellW, cellH)
		local hs = 1
		if cells then
			for _, c in ipairs(cells:GetChildren()) do
				if c:IsA("GuiObject") and c:GetAttribute("FigmaSmooth") then
					local v = c:GetAttribute("SmoothHover") or c:GetAttribute("FigmaSmoothHover") or 1.08
					if type(v) == "number" and v > hs then hs = v end
				end
			end
		end
		if hs <= 1 then return 0, 0 end
		return cellW * (hs - 1) / 2, cellH * (hs - 1) / 2
	end

	local gridGeometry, gridScroll -- mutually recursive: a re-fit updates the canvas

	-- The one ratio the whole grid rides: the frame's real width over its design
	-- width. Measured on the FRAME, never on the canvas — a canvas already has the
	-- scrollbar taken out of it while the design width counts that bar in.
	local function gridRatio(cells, fallback, smScale)
		local grid = cells and cells:FindFirstChildWhichIsA("UIGridLayout")
		if not grid then return fallback end
		-- An import older than this attribute cannot tell us its window width, and
		-- guessing it from the row assumes a pixel-tight design, which oversizes every
		-- cell whenever the design has slack. The interface ratio at least stays
		-- consistent with the rest of the UI.
		local winW = grid:GetAttribute("FigmaWinW") or 0
		if winW <= 0 then return fallback end
		local host = cells.Parent
		local live = ((host and host:IsA("ScrollingFrame")) and host.AbsoluteSize.X or cells.AbsoluteSize.X) / smScale
		if live <= 1 then return fallback end
		return live / winW
	end

	-- Design px -> screen px for everything the grid owns. Fractions are kept: the
	-- layout accumulates its own steps, and rounding each gap down walked the last
	-- column off the design by a pixel per column.
	function gridGeometry(d, k, kx, smScale)
		if d:GetAttribute("FTB_DynamicLayout") then return end
		if d:IsA("UIPadding") and d:GetAttribute("FigmaPadL") ~= nil then
			local gs = d:GetAttribute("FTB_LayoutPolicy")=="constraints" and 1 or gridRatio(d.Parent, kx, smScale)
			d.PaddingLeft = UDim.new(0, (d:GetAttribute("FigmaPadL") or 0) * gs)
			d.PaddingRight = UDim.new(0, (d:GetAttribute("FigmaPadR") or 0) * gs)
			d.PaddingTop = UDim.new(0, (d:GetAttribute("FigmaPadT") or 0) * gs)
			d.PaddingBottom = UDim.new(0, (d:GetAttribute("FigmaPadB") or 0) * gs)
			return
		end
		if not (d:IsA("UIGridLayout") and d:GetAttribute("FigmaCellW") ~= nil) then return end
		local cells = d.Parent
		local cols = math.max(1, d.FillDirectionMaxCells)
		local gs = gridRatio(cells, kx, smScale)
		local cellWD = d:GetAttribute("FigmaCellW") or 0
		local cellHD = d:GetAttribute("FigmaCellH") or 0
		local gapXD = d:GetAttribute("FigmaGapX") or 0
		local gapYD = d:GetAttribute("FigmaGapY") or 0
		local pad = cells and cells:FindFirstChildWhichIsA("UIPadding")
		local padLD = (pad and pad:GetAttribute("FigmaPadL")) or 0

		-- The scrollbar is the only part of this measured in screen px: rescale it
		-- with the design, or it eats a growing share of the row as the screen shrinks.
		local sf = cells and cells.Parent
		local barD = 0
		if sf and sf:IsA("ScrollingFrame") then
			barD = sf:GetAttribute("FigmaBar") or sf.ScrollBarThickness
			-- The bar is re-derived from the design on every layout pass, which quietly
			-- undid anyone who set the thickness by hand in Studio. Remember what WE wrote:
			-- if the live value is not it, a developer changed it — adopt their number as
			-- the new design value instead of overwriting it on the next pass.
			local mineBar = sf:GetAttribute("FW_BarPx")
			if type(mineBar) == "number" and math.abs(sf.ScrollBarThickness - mineBar) > 0.5 then
				barD = sf.ScrollBarThickness / (gs > 0.001 and gs or 1)
				sf:SetAttribute("FigmaBar", barD)
			end
			local wantBar = math.max(2, barD * gs)
			sf.ScrollBarThickness = wantBar
			sf:SetAttribute("FW_BarPx", wantBar)
		end

		-- SAFETY NET ONLY. The converter sized the window to hold this row, so the
		-- design fits by construction; this bites only when someone has since made
		-- the frame narrower in Studio.
		-- What the converter actually RESERVED — it widened the window by exactly this,
		-- and only for a scroll window that is not the export root. Reading the hover off
		-- the cards instead would charge the row for room nobody took, and the cap below
		-- would shave every cell to pay for it. Only a legacy import, from before the
		-- attribute existed, still has to be measured that way.
		local roomD = d:GetAttribute("FigmaHoverRoom")
		if roomD == nil then roomD = select(1, fwHoverRoom(cells, cellWD, cellHD)) end
		-- Measured on the FRAME: the canvas has the bar taken out of it already, and
	-- the budget below subtracts that bar once by design.
	local hostW = ((sf and sf:IsA("ScrollingFrame")) and sf.AbsoluteSize.X) or (cells and cells.AbsoluteSize.X) or 0
	local availD = (hostW / smScale) / math.max(gs, 1e-6)
		local cellW = cellWD
		if availD > 1 then
			local maxD = (availD - padLD - (cols - 1) * gapXD - barD - roomD) / cols
			if maxD > 0 and maxD < cellW then cellW = maxD end
		end
		local cellH = cellHD * (cellW / math.max(cellWD, 1e-6)) -- keep the card's shape

		d.CellSize = UDim2.fromOffset(math.max(1, cellW * gs), math.max(1, cellH * gs))
		d.CellPadding = UDim2.fromOffset(gapXD * gs, gapYD * gs)

		-- Re-fit when the WINDOW changes size, not just when the whole GUI does:
		-- dragging the ScrollingFrame's own handles left the cells at their old width.
		local info = gridInfo[d]
		if not info then
			info = {}
			gridInfo[d] = info
		end
		if cells and not info.sizeWired then
			info.sizeWired = true
			cells:GetPropertyChangedSignal("AbsoluteSize"):Connect(function()
				if info.refit and not info.busy and fwRenders() then
					info.busy = true
					info.refit()
					info.busy = false
				end
			end)
		end
		info.refit = function()
			gridGeometry(d, k, kx, smScale)
			if pad then gridGeometry(pad, k, kx, smScale) end -- the origin rides along
			if sf then gridScroll(sf) end
		end
	end

	-- _grid + _scroll: we own CanvasSize (AutomaticCanvasSize cannot work here — our
	-- only content child is Scale-sized, its long-standing broken case). The row
	-- count comes from what the layout ACTUALLY produced, so an early wrap can never
	-- leave the canvas short.
	function gridScroll(sf)
		if not (sf:IsA("ScrollingFrame") and sf:GetAttribute("FWGridScroll")) then return end
		local cells, grid
		for _, c in ipairs(sf:GetAttribute("FWNestedGridScroll") and sf:GetDescendants() or sf:GetChildren()) do
			if c.Name == "Cells" and c:GetAttribute("FW_Owned") and c:FindFirstAncestorWhichIsA("ScrollingFrame") == sf then
				local g = c:FindFirstChildWhichIsA("UIGridLayout")
				if g then cells, grid = c, g break end
			end
		end
		if not grid then return end
		local pad = cells:FindFirstChildWhichIsA("UIPadding")
		local info = gridInfo[grid]
		if not info then
			info = {}
			gridInfo[grid] = info
		end
		if not info.canvasWired then
			info.canvasWired = true
			grid:GetPropertyChangedSignal("AbsoluteContentSize"):Connect(function()
				if info.set and fwRenders() then info.set() end
			end)
			-- Slots added or removed by a game script at runtime: the layout may not
			-- have flushed yet, so watch the children themselves as well.
			cells.ChildAdded:Connect(function() if info.set and fwRenders() then info.set() end end)
			cells.ChildRemoved:Connect(function() if info.set and fwRenders() then info.set() end end)
		end
		info.set = function()
			local cellH = grid.CellSize.Y.Offset
			local gapY = grid.CellPadding.Y.Offset
			local pt = pad and pad.PaddingTop.Offset or 0
			local pb = pad and pad.PaddingBottom.Offset or 0
			-- Rows as the ENGINE laid them out, not as the column count predicts: it
			-- wraps early whenever a row is a hair too wide, and a predicted row count
			-- would then leave the last rows outside the canvas.
			local step = cellH + gapY
			local rows = 0
			if step > 0 then
				rows = math.max(0, math.floor((grid.AbsoluteContentSize.Y + gapY) / step + 0.5))
			end
			if rows == 0 then
				local n = 0
				for _, c in ipairs(cells:GetChildren()) do
					if c:IsA("GuiObject") and c.Visible then n = n + 1 end
				end
				rows = math.ceil(n / math.max(1, grid.FillDirectionMaxCells))
			end
			local h = rows > 0 and (pt + rows * cellH + (rows - 1) * gapY + pb) or 0
			if sf:GetAttribute("FWNestedGridScroll") then
				h += math.max(0, cells.AbsolutePosition.Y - sf.AbsolutePosition.Y + sf.CanvasPosition.Y)
			end
			-- A canvas a fraction taller than its window still counts as scrollable:
			-- the list drifts a pixel or two and clips the first row.
			if h <= sf.AbsoluteWindowSize.Y + 1 then h = 0 end
			sf.CanvasSize = UDim2.fromOffset(0, h)
		end
		info.set()
	end

	-- The compositor, INSIDE the scaler: this runs in the plugin chunk, which cannot
	-- see the copies injected into the runtime strings, and the main chunk has no
	-- register room left for another top-level local.
	local function fwChannel(el, key)
	local host = el:FindFirstChild("FW_Scale")
	if not host then
		host = el:FindFirstChildWhichIsA("UIScale")
		if host then
			host.Name = "FW_Scale"
		else
			host = Instance.new("UIScale")
			host.Name = "FW_Scale"
			host:SetAttribute("FW_Owned", true)
			host.Parent = el
		end
	end
	local ch = host:FindFirstChild(key)
	if not ch then
		ch = Instance.new("NumberValue")
		ch.Name = key
		ch.Value = 1
		ch:SetAttribute("FW_Owned", true)
		ch.Parent = host
		ch.Changed:Connect(function()
			local total = 1
			for _, c in ipairs(host:GetChildren()) do
				if c:IsA("NumberValue") then total = total * c.Value end
			end
			host.Scale = total
		end)
	end
	return ch
	end
	local lastMeasureErr = nil
	local function measure(d)
		local key = textKey(d)
		local cached = byKey[key]
		if cached ~= nil then return cached or nil end
		-- The face is DOWNLOADED first: a probe that lands mid-download measures the
		-- fallback face. PreloadAsync on the label yields until its font is in.
		local face = faceOf(d)
		if not facesReady[face] then
			facesReady[face] = true
			pcall(function() ContentProvider:PreloadAsync({ d }) end)
		end
		local ok, b = pcall(function()
			local prm = Instance.new("GetTextBoundsParams")
			-- trim: Figma's tight bounds exclude edge spaces, advance width doesn't
			prm.Text = (d.ContentText:gsub("^%s+", ""):gsub("%s+$", ""))
			prm.Font = d.FontFace
			prm.Size = 100
			prm.Width = 1e6 -- finite (defensive: some builds may reject inf)
			return TextService:GetTextBoundsAsync(prm)
		end)
		if ok and b and b.X > 0 then
			byKey[key] = b.X
			return b.X
		end
		if ok then
			byKey[key] = false -- empty text: definitively unmeasurable
		else
			lastMeasureErr = tostring(b) -- surfaced in the Output diagnostic line
		end
		return nil -- transient failure (font still loading): retry next apply
	end
	-- Roblox hard-caps TextSize at 100. Big display text (a 96px font near 1:1
	-- scale needs ~113+) silently rendered too small — the exact "text is smaller
	-- on the PC" bug. Spill the remainder into a UIScale child: rendered size =
	-- TextSize x Scale, unlimited. Scale 1 when not needed.
	-- NOT TextScaled + a Min == Max UITextSizeConstraint: that was tried for crisper
	-- glyphs and it stops at 100 as well. In the live Studio reports of 26.09.2026
	-- all 33 labels on that path had TextBounds.Y exactly 100, boxes tall enough
	-- for 190 included, and a shop's S-H-O-P (Press Start 2P, 154 solved) drew at
	-- 100: a third smaller than Figma. Such constraints are removed on sight.
	-- The UIScale grows the label's box about its AnchorPoint; textPad insets the
	-- text area back to exactly the design box, so the words stay where Figma put
	-- them whatever the anchor and the alignment (children follow the same area).
	local padWired = setmetatable({}, { __mode = "k" })
	local function textPad(d, s)
		local pad = d:FindFirstChild("FW_TextPad")
		if s <= 1.0001 then
			if pad then pad:Destroy() end
			return
		end
		if not pad then
			if d:FindFirstChildWhichIsA("UIPadding") then return end -- the developer's padding owns the text area
			pad = Instance.new("UIPadding")
			pad.Name = "FW_TextPad"
			pad:SetAttribute("FW_Owned", true)
			pad.Parent = d
		end
		local a, g = d.AnchorPoint, 1 - 1 / s
		pad.PaddingLeft = UDim.new(a.X * g, 0)
		pad.PaddingRight = UDim.new((1 - a.X) * g, 0)
		pad.PaddingTop = UDim.new(a.Y * g, 0)
		pad.PaddingBottom = UDim.new((1 - a.Y) * g, 0)
		if not padWired[d] then
			padWired[d] = true
			-- a layout slot re-anchors a label after the fact: the inset follows
			d:GetPropertyChangedSignal("AnchorPoint"):Connect(function()
				local h = d:FindFirstChild("FW_Scale")
				local c = h and h:FindFirstChild("k_text")
				textPad(d, c and c.Value or 1)
			end)
		end
	end
	-- A text stroke is drawn inside its label's spill: divide it back out so the
	-- outline stays the design's width at any text size.
	local function spillOver(x)
		local sp, n = 1, x.Parent
		while n and n ~= root do
			local h = n:FindFirstChild("FW_Scale")
			local c = h and h:FindFirstChild("k_text")
			if c and c.Value > 0 then sp = sp * c.Value end
			n = n.Parent
		end
		return sp
	end
	local function setTextPx(d, t, exact)
		-- Inside a BillboardGui the label sizes ITSELF (TextScaled): a px value
		-- computed here is huge at spawn and wrong at every distance, and chasing
		-- it from a script always lags a frame behind the camera.
		if d:FindFirstAncestorWhichIsA("BillboardGui") then return end
		local mine = d:GetAttribute("FW_TextMine")
		if type(mine) == "number" and (math.abs(d.TextSize - mine) > 0.5
			or d.TextScaled ~= (d:GetAttribute("FW_TextScaledMine") == true)) then
			d:SetAttribute("FW_TextOwn", true)
		end
		if d:GetAttribute("FW_TextOwn") then return end
		local sc = fwChannel(d, "k_text")
		local con = d:FindFirstChild("FWTextBig")
		if con then con:Destroy() end
		d.TextScaled = false
		if t > 100 then
			sc.Value = t / 100
			d.TextSize = 100
		else
			sc.Value = 1
			-- Width-exact labels round DOWN: TextSize is an integer, and rounding
			-- a fractional solve UP rendered the string a few % wider than the
			-- design — a clipping frame then ate edge letters Figma keeps ("P").
			local px = exact and math.floor(t) or math.floor(t + 0.5)
			d.TextSize = math.max(1, px)
		end
		textPad(d, sc.Value)
		d:SetAttribute("FW_TextMine", d.TextSize)
		d:SetAttribute("FW_TextScaledMine", d.TextScaled)
	end
	-- Generation counter: apply() yields inside measure(), so a resize during a
	-- cold-cache pass starts a NEWER run — the stale one must stop writing.
	local gen = 0
	local coldTries = 0
	-- Every import builds a NEW ScreenGui, so earlier ones stay in StarterGui and
	-- keep running their OWN runtimes on their OWN copy of the design. Two screens
	-- stacked look like one, and the older script's effects land on top of the new
	-- one's — which reads as "the fix did nothing" and cost several rounds of it.
	local function warnStaleScreens(fresh)
		local host = fresh.Parent
		if not host then return end
		local others = {}
		for _, sg in ipairs(host:GetChildren()) do
			if sg ~= fresh and (sg:IsA("ScreenGui") or sg:IsA("SurfaceGui")) and sg.Name:sub(1, 10) == "Framewisp_" then
				others[#others + 1] = sg.Name
			end
		end
		if #others == 0 then return end
		warn(("[Framewisp] %d earlier import%s still in %s: %s. They run their own copy of the "
			.. "design and their own effect scripts, on top of this one — delete the ones you no "
			.. "longer need, or what you see is the older import."):format(
			#others, #others == 1 and "" or "s", host.Name, table.concat(others, ", ")))
	end

	local function apply()
		-- Press Play and the edit datamodel stops rendering: viewport goes to
		-- 1x1 and every AbsoluteSize collapses. Reacting to that collapse
		-- rewrote the grid with junk sizes, which the play session then showed.
		-- The GUI in play has its own runtime scaler; this pass is the editor's.
		if game:GetService("RunService"):IsRunning() then return end
		gen = gen + 1
		local myGen = gen
		-- A root-level _smooth button tweens a UIScale on the root itself; that
		-- inflates AbsoluteSize and re-ran this solver mid-hover, double-scaling
		-- text (render transform x TextSize). Solve against the UNSCALED size.
		local sm = root:FindFirstChild("FW_Scale") or root:FindFirstChild("FramewispSmooth") or root:FindFirstChild("FWActScale")
		local smScale = (sm and sm:IsA("UIScale") and sm.Scale > 0) and sm.Scale or 1
		local fluid = screen:GetAttribute("FTB_LayoutPolicy")=="constraints"
		local k = fluid and 1 or root.AbsoluteSize.Y / designH / smScale
		if k <= 0 then return end
		-- A datamodel that is not being rendered reports a 1x1 viewport while its
		-- GUIs keep a stale, collapsed AbsoluteSize. Writing geometry from that
		-- is how a Play session ended up with cards a third of their size.
		if not fwRenders() then return end
		if root.AbsoluteSize.X < 2 or root.AbsoluteSize.Y < 2 then return end
		local kx = fluid and 1 or ((type(designW) == "number" and designW > 0) and root.AbsoluteSize.X / designW / smScale or k)
		local exact, fallback = 0, 0
		local transient = false
		for _, d in ipairs(root:GetDescendants()) do
			if myGen ~= gen then return end -- superseded by a newer run
			local fs = d:GetAttribute("FigmaFontSize")
			if fs then
				local m = nil
				local tw = d:GetAttribute("FigmaTextW")
				if type(tw) == "number" and tw > 0 then
					-- If a game script rewrote the text, the design width no longer
					-- applies — that label drops to the factor path.
					local t0 = d:GetAttribute("FW_Text0")
					if t0 == nil then
						t0 = d.ContentText
						d:SetAttribute("FW_Text0", t0)
					end
					if d.ContentText == t0 then
						m = measure(d)
						-- nil with no cache entry = font still loading; the label
						-- falls to the factor path (often wider than the design) and
						-- nothing re-runs until a resize — schedule our own retry.
						if m == nil and byKey[textKey(d)] == nil then transient = true end
						-- The advance at size 100 is a FONT constant. Stamp it, and
						-- the game never measures: on the client the first probe can
						-- land while the font is still downloading, get the fallback
						-- face's numbers, and CACHE them — every label then renders
						-- ~16% oversized for the whole session, ink climbing out the
						-- top of its plate ("весь текст наверх при Play").
						if m then d:SetAttribute("FW_M100", m) end
					end
					if myGen ~= gen then return end -- measure() may have yielded
				end
				if m then
					setTextPx(d, 100 * (tw * kx) / m, true)
					exact = exact + 1
				else
					-- multi-line / rich / rewritten / measure failure: the em path — the face's
					-- own TextSize per em; the flat factor only for a font not in the table
					local f = d.FontFace
					setTextPx(d, fs * k * ((f and FW_EM_RATIO[tostring(f.Family)]) or factor))
					fallback = fallback + 1
				end
				fwInkAnchor(d, k)
				fwGradientAnchor(d)
				-- The editor's verdict, in root fractions, stamped on the label. The
				-- game compares its own outcome against this and PRINTS what moved —
				-- size, position, or nothing — because five rounds of "в Play выше"
				-- could not name which property actually changed.
				local rootH = root.AbsoluteSize.Y
				if rootH > 1 and d.AbsoluteSize.Y > 0 then
					d:SetAttribute("FW_EDbg", string.format("%.4f|%.4f",
						d.TextSize / rootH,
						(d.AbsolutePosition.Y - root.AbsolutePosition.Y + d.AbsoluteSize.Y / 2) / rootH))
				end
			end
			local swMine = d:GetAttribute("FW_StrokeMine")
			if type(swMine) == "number" and math.abs(d.Thickness - swMine) > 0.01 then
				d:SetAttribute("FW_StrokeOwn", true)
			end
			-- A ScaledSize stroke is a FRACTION of its parent: writing pixels into it
			-- would blow the outline up by two orders of magnitude. The engine owns it —
			-- by its real mode, not only by the import's mark: UI Tools' Scale on a design
			-- it could not measure (nested in the developer's frame, the 2nd design of a
			-- screen) switched the mode without the mark, and the next pass drew 480 px
			-- outlines (report 30.09). Pixels already written that way are turned back
			-- into the fraction they meant.
			local okMode, isFrac = pcall(function() return d.StrokeSizingMode == Enum.StrokeSizingMode.ScaledSize end)
			if d:GetAttribute("FW_StrokeScaled") or (okMode and isFrac) then
				d:SetAttribute("FW_StrokeScaled", true)
				local host = d.Parent
				if d.Thickness > 0.5 and (d:GetAttribute("FigmaStrokeW") or d:GetAttribute("FigmaTextStrokeW"))
					and host and host:IsA("GuiObject") and math.min(host.AbsoluteSize.X, host.AbsoluteSize.Y) > 1 then
					d.Thickness = d.Thickness / math.min(host.AbsoluteSize.X, host.AbsoluteSize.Y)
				end
			elseif not d:GetAttribute("FW_StrokeOwn") then
				local sw = d:GetAttribute("FigmaStrokeW")
				-- Floor at 0.35 (not 1): UIStroke renders sub-pixel thickness with AA, and
				-- flooring a downscaled hairline to a full 1px made thin outlines visibly
				-- fatter than the design at small viewports.
				if sw then d.Thickness = math.max(0.35, sw * k) end
				local tsw = d:GetAttribute("FigmaTextStrokeW")
				if tsw then
					-- Stroke width is authored geometry. The font fallback multiplier
					-- compensates glyph metrics, not the outline (it made ACCEPT 16% bolder).
					-- FW_StrokeExtra: a gleam halo's extra width, screen px like the outline itself
					d.Thickness = math.max(0.35, (tsw * k + (d:GetAttribute("FW_StrokeExtra") or 0)) / spillOver(d))
				end
				if sw or tsw then d:SetAttribute("FW_StrokeMine", d.Thickness) end
			end
			-- 9-slice corners keep the design's size on this screen, like an outline does
			local ss = d:GetAttribute("FigmaSliceScale")
			if type(ss) == "number" and ss > 0 then pcall(function() d.SliceScale = ss * k end) end
			gridGeometry(d, k, kx, smScale)
		gridScroll(d)
		end
		-- One diagnostic line per pass (View > Output): proves WHICH plugin ran
		-- and whether width-exact sizing engaged — or why it didn't.
		gridScroll(root) -- the root can BE the scrolling grid
		print(("[Framewisp] %s: text %d width-exact, %d fallback%s"):format(
			screen.Name, exact, fallback,
			lastMeasureErr and (" | measure error: " .. lastMeasureErr) or ""))
		warnStaleScreens(screen)
		if transient and coldTries < 6 then
			coldTries = coldTries + 1
			task.delay(0.5, function()
				if myGen == gen then apply() end
			end)
		elseif not reverified and exact > 0 then
			-- Once more, two seconds on, with every face surely in: measured afresh,
			-- a number taken during a download is replaced before it is stamped for good.
			reverified = true
			task.delay(2, function()
				table.clear(byKey)
				apply()
			end)
		end
	end
	-- GetTextBoundsAsync yields, so apply() must never run directly inside the
	-- AbsoluteSize signal; defer + coalesce resize bursts into one trailing run.
	local pending = false
	local function schedule()
		if pending then return end
		pending = true
		task.spawn(function()
			task.wait()
			pending = false
			apply()
		end)
	end
	scalerConns[screen] = root:GetPropertyChangedSignal("AbsoluteSize"):Connect(schedule)
	-- A billboard resizes with camera distance; its inner root follows, but the
	-- collector itself is the signal that fires first — listen to both so text
	-- tracks the walk-away instead of lagging a frame behind it.
	local bbHost = root.Parent
	if bbHost and bbHost:IsA("BillboardGui") then
		bbHost:GetPropertyChangedSignal("AbsoluteSize"):Connect(schedule)
	end
	task.spawn(function()
		-- AbsoluteSize can be 0 right after parenting; wait briefly, then apply.
		local deadline = os.clock() + 3
		while root.Parent and root.AbsoluteSize.Y <= 0 and os.clock() < deadline do
			task.wait(0.05)
		end
		apply()
	end)
end

-- Self-heal GUIs imported in earlier sessions (possibly on another machine).
-- Descendants, not children: a design filed away in a Folder — or moved into the
-- developer's own ScreenGui, which is where most of them end up — is still a
-- design, and it used to get no editor preview at all, so its text sat at raw
-- Figma px in the viewport while the running game drew it correctly.
for _, sg in ipairs(StarterGui:GetDescendants()) do
	if sg:IsA("LayerCollector") then
		local mine = findManagedRoot(sg)
		if sg:GetAttribute("BB_DesignH") or (mine and mine:GetAttribute("BB_DesignH")) then
			attachScaler(sg)
		end
	end
end

-- ================================================================ runtime scripts
-- Service scripts are injected ONLY when the tree needs them: an idle service in
-- someone's GUI is clutter. Scaler — when there are texts/strokes, button FX —
-- when there are buttons, Actions — for action tags, Data — for {bindings}.
-- Runs on fresh builds AND after Live Sync: a new push may introduce the first
-- button/binding, so the missing script gets added (existing ones stay untouched).
-- Returns a short note naming the behaviours that were wired, or "" when the tree
-- has none. Every one of them is a LocalScript, and Roblox does not run LocalScripts
-- in edit mode — without being told, a designer sees a static picture and concludes
-- the tag is broken. It is the single most common "it does not work" report.
-- The page a _tab:Name button shows, chosen at BUILD time exactly as the game's
-- findPanel chooses it: a _panel of that name wins; otherwise the first element of
-- that name that is neither the tab button itself nor a frame holding it. The
-- natural naming "Enemies_tab:Enemies" gives the BUTTON the name Enemies too, and
-- without the exclusion the import hid the tab button instead of its page — the
-- game then showed the page while Studio showed a missing button.
local function tabTarget(root, btn, nm)
	if not nm then return nil end
	local want = nm:lower()
	local fb = nil
	for _, d in ipairs(root:GetDescendants()) do
		if d:IsA("GuiObject") and d.Name:lower() == want then
			if d:GetAttribute("FigmaAction") == "panel" then return d end
			if not fb and d ~= btn and not btn:IsDescendantOf(d) then fb = d end
		end
	end
	return fb
end

local function ensureRuntime(screen, root, initializeTabs, freeImport, bbEmbed)
	screen:SetAttribute("FW_Importing", true) -- the guard must not eat scripts mid-injection
	-- These live INSIDE the function on purpose. Studio compiles plugins with full
	-- debug info, and then every top-level local of the main chunk holds a register
	-- at once — the chunk was already at Luau's 200 ceiling, so six more up there
	-- refused to load the whole plugin. Nothing outside this function needs them.
	-- Fingerprint of exactly what we shipped. Every runtime openly invites tuning
	-- ("========== tune the feel here =========="), and until now an update silently
	-- destroyed that work: the version gate only asked "is this old?", never "is this
	-- still ours?". An untouched script is ours to replace; an edited one is the
	-- developer's, and it stays — we say so instead of deleting it.
	local function srcHash(src)
		local h = 5381
		for i = 1, #src do
			h = (h * 33 + string.byte(src, i)) % 4294967291
		end
		return h
	end

	-- Names of runtimes we declined to replace because the developer edited them.
	local runtimeKept = {}
	-- Drops an outdated runtime — unless the developer has edited it, in which case
	-- their copy wins and the caller finds it still there (so nothing is re-created).
	-- EVERY copy, not the first one FindFirstChild happens to return. Two Framewisp
	-- plugins installed side by side (a published build and a local one) each inject
	-- their own runtime under the same name, and the older of the two goes on running
	-- its own effects next to the new one. From the outside that is indistinguishable
	-- from "the fix did nothing", and it cost several rounds of exactly that.
	local function dropIfOurs(screen, name, version)
		local dupes = 0
		for _, old in ipairs(screen:GetChildren()) do
			if old.Name == name and old:IsA("LocalScript") then
				dupes = dupes + 1
				if old:GetAttribute("FWv") ~= version then
					local stamp = old:GetAttribute("FW_Src")
					local edited = false
					if type(stamp) == "number" then
						local ok, live = pcall(function() return srcHash(old.Source) end)
						edited = ok and live ~= stamp
					end
					if edited then
						runtimeKept[#runtimeKept + 1] = name
					else
						old:Destroy()
						dupes = dupes - 1
					end
				end
			end
		end
		if dupes > 1 then
			warn(("[Framewisp] %d copies of %s are in %s. Another Framewisp plugin is installed and "
				.. "injecting its own — they both run, and the older one's effects land on top. "
				.. "Keep one plugin, or delete the extra script."):format(dupes, name, screen.Name))
		end
	end

	-- Stamps a freshly created runtime so a later update can tell ours from edited.
	local function stampRuntime(inst)
		inst:SetAttribute("FW_Owned", true)
		local ok, h = pcall(function() return srcHash(inst.Source) end)
		if ok then inst:SetAttribute("FW_Src", h) end
	end


	-- ONE-SCRIPT MODE (optional, off by default). Same blocks, same conditions — only
	-- what the design actually needs is included — merged into a single LocalScript
	-- after they are built. Two rules make the merge behave exactly like the separate
	-- scripts it replaces:
	--   * each block runs in its OWN thread (task.spawn), because several of them
	--     wait — _3D deliberately sleeps 0.1s before moving cards — and in one thread
	--     that wait would hold up everything after it;
	--   * each block is a function, because blocks use a bare `return` to bail out
	--     ("no movers, nothing to do") and at file level that would kill the rest.
	-- A block that errors now warns and leaves the others running, which separate
	-- scripts already gave us for free.
	local BUNDLE_NAME = "Framewisp"
	local function bundleRuntimes(screen)
		local parts = {}
		for _, d in ipairs(screen:GetChildren()) do
			if d:IsA("LocalScript") and d:GetAttribute("FW_Owned") and d.Name ~= BUNDLE_NAME
				and string.sub(d.Name, 1, 9) == "Framewisp" then
				parts[#parts + 1] = d
			end
		end
		if #parts == 0 then return end
		table.sort(parts, function(a, b) return a.Name < b.Name end)
		local out = {
			"-- Framewisp runtime. Every behaviour your design asked for, in one script.",
			"-- Each section below is independent: delete one, the rest keep working.",
			"-- Sections in this build: see the FW_Parts attribute on this script.",
			"",
		}
		local stamp = {}
		for _, part in ipairs(parts) do
			stamp[#stamp + 1] = string.sub(part.Name, 10) .. ":" .. tostring(part:GetAttribute("FWv"))
			out[#out + 1] = "-- ======================================== " .. part.Name
			out[#out + 1] = "task.spawn(function()"
			out[#out + 1] = "local ok, err = pcall(function()"
			out[#out + 1] = part.Source
			out[#out + 1] = "end)"
			out[#out + 1] = "if not ok then warn(\"[Framewisp] " .. part.Name .. ": \" .. tostring(err)) end"
			out[#out + 1] = "end)"
			out[#out + 1] = ""
		end
		local one = Instance.new("LocalScript")
		one.Name = BUNDLE_NAME
		one.Source = table.concat(out, "\n")
		one:SetAttribute("FW_Parts", table.concat(stamp, "|"))
		stampRuntime(one)
		one.Parent = screen
		for _, part in ipairs(parts) do part:Destroy() end
	end

	-- SELF-CONTAINED BILLBOARD (plain, non-clickable _billboard). The same blocks,
	-- merged the same way as the bundle — but into a Script with RunContext=Client
	-- parented INSIDE the BillboardGui on its anchor Part. Unlike a LocalScript,
	-- such a Script runs on every player's client even from Workspace, so the
	-- billboard needs no StarterGui host at all: duplicate or move the anchor Part,
	-- copy it to another place — every copy keeps its effects.
	local function embedRuntimes(bbTarget)
		local parts = {}
		for _, d in ipairs(screen:GetChildren()) do
			if d:IsA("LocalScript") and d:GetAttribute("FW_Owned")
				and string.sub(d.Name, 1, 9) == "Framewisp" then
				parts[#parts + 1] = d
			end
		end
		if #parts == 0 then return end
		local one = Instance.new("Script")
		-- An old Studio without client RunContext would run this on the SERVER —
		-- worse than the PlayerGui host path, so fall back to it instead.
		if not pcall(function() one.RunContext = Enum.RunContext.Client end) then
			one:Destroy()
			return
		end
		table.sort(parts, function(a, b) return a.Name < b.Name end)
		local out = {
			"-- Framewisp billboard runtime. RunContext=Client makes this Script run on",
			"-- each player's client even from Workspace (a LocalScript here would not),",
			"-- so the billboard is self-contained: move or duplicate the anchor Part and",
			"-- every copy keeps its effects. Sections are independent: delete one, the",
			"-- rest keep working.",
			"",
		}
		local stamp = {}
		for _, part in ipairs(parts) do
			stamp[#stamp + 1] = string.sub(part.Name, 10) .. ":" .. tostring(part:GetAttribute("FWv"))
			out[#out + 1] = "-- ======================================== " .. part.Name
			out[#out + 1] = "task.spawn(function()"
			out[#out + 1] = "local ok, err = pcall(function()"
			out[#out + 1] = part.Source
			out[#out + 1] = "end)"
			out[#out + 1] = "if not ok then warn(\"[Framewisp] " .. part.Name .. ": \" .. tostring(err)) end"
			out[#out + 1] = "end)"
			out[#out + 1] = ""
		end
		local old = bbTarget:FindFirstChild(BUNDLE_NAME)
		if old and old:GetAttribute("FW_Owned") then old:Destroy() end
		one.Name = BUNDLE_NAME
		one.Source = table.concat(out, "\n")
		one:SetAttribute("FW_Parts", table.concat(stamp, "|"))
		stampRuntime(one)
		one.Parent = bbTarget
		for _, part in ipairs(parts) do part:Destroy() end
	end

	local bundleMode = plugin:GetSetting("fw_bundle") == true
	-- An unedited bundle is disposable: it is rebuilt from the same blocks every
	-- import. An edited one is the developer's work — then we add nothing at all,
	-- because injecting the separate scripts alongside it would double every effect.
	local keepTheirs = false
	do
		local old = screen:FindFirstChild(BUNDLE_NAME)
		if old and old:IsA("LocalScript") and old:GetAttribute("FW_Owned") then
			local mark = old:GetAttribute("FW_Src")
			local ok, live = pcall(function() return srcHash(old.Source) end)
			if type(mark) == "number" and ok and live ~= mark then
				keepTheirs = true
				runtimeKept[#runtimeKept + 1] = BUNDLE_NAME
			else
				old:Destroy()
			end
		end
	end
	local hasScale, hasButtons, hasActions, hasBind, has3D, hasShiny, hasSpin = false, false, false, false, false, false, false
	local hasFloat, hasSelect, hasDrift = false, false, false
	local hasPrompt = false
	local hasFlow = false
	local hasStroke = false
	local hasFall = false
	local hasFocus = false
	local hasBlink = false
	local hasFadein = false
	local hasColor = false
	local hasBurst = false
	local hasType = false
	local hasSparkle = false
	local hasPointer, hasCard = false, false
	local hasJuice = false
	local hasTL = false
	-- A _billboard design lives on its anchor Part, not under this ScreenGui, so
	-- scanning only our own descendants decided "no effects here" and injected
	-- NOTHING — the billboard came back with zero scripts inside it.
	local scanList = {}
	for _, d in ipairs(screen:GetDescendants()) do scanList[#scanList + 1] = d end
	for _, v in ipairs(screen:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			for _, d in ipairs(v.Value:GetDescendants()) do scanList[#scanList + 1] = d end
		end
	end
	for _, d in ipairs(scanList) do
		if d:GetAttribute("FigmaFontSize") ~= nil or d:GetAttribute("FigmaStrokeW") ~= nil or d:GetAttribute("FigmaTextStrokeW") ~= nil or d:GetAttribute("FigmaCellW") ~= nil or d:GetAttribute("FigmaSliceScale") ~= nil then
			hasScale = true
		end
		if d:GetAttribute("Figma3D") ~= nil or d:GetAttribute("FigmaTilt") ~= nil
			or d:GetAttribute("FigmaSwing") ~= nil then
			has3D = true
			if d:GetAttribute("Figma3D") ~= nil and d:GetAttribute("FigmaTiltMax") == 0 and d:GetAttribute("FigmaTilt") == nil then
				warn(("[Framewisp] _3d on %q: Tilt strength is 0 and there is no _tilt pose — the card renders in the world but nothing will move. Raise Tilt strength in the effect panel."):format(d.Name))
			end
		end
		if d:GetAttribute("FigmaShiny") ~= nil or d:GetAttribute("FigmaGlint") ~= nil then
			hasShiny = true
		end
		if d:GetAttribute("FigmaSpin") ~= nil then
			hasSpin = true
		end
		if d:GetAttribute("FigmaFloat") ~= nil then
			hasFloat = true
		end
		if d:GetAttribute("FigmaBlink") ~= nil then
			hasBlink = true
		end
		if d:GetAttribute("FigmaFadein") ~= nil then
			hasFadein = true
		end
		if d:GetAttribute("FigmaColor") ~= nil then
			hasColor = true
		end
		if d:GetAttribute("FigmaBurst") ~= nil then
			hasBurst = true
		end
		if d:GetAttribute("FigmaType") ~= nil and (d:IsA("TextLabel") or d:IsA("TextButton")) then
			hasType = true
		end
		if d:GetAttribute("FigmaSparkle") ~= nil then
			hasSparkle = true
		end
		if d:GetAttribute("FigmaPointer") ~= nil then
			hasPointer = true
		end
		if d:GetAttribute("FigmaCard") ~= nil then
			hasCard = true
		end
		if d:GetAttribute("FigmaTimeline") ~= nil then
			hasTL = true
		end
		if d:GetAttribute("FigmaPop") ~= nil or d:GetAttribute("FigmaPulse") ~= nil or d:GetAttribute("FigmaShake") ~= nil
			or d:GetAttribute("FigmaWiggle") ~= nil or d:GetAttribute("FigmaGlow") ~= nil or d:GetAttribute("FigmaRays") ~= nil
			or d:GetAttribute("FigmaCascade") ~= nil or d:GetAttribute("FigmaJelly") ~= nil or d:GetAttribute("FigmaPixels") ~= nil
			or d:GetAttribute("FigmaReveal") ~= nil or d:GetAttribute("FigmaSwing") ~= nil or d:GetAttribute("FigmaGleam") ~= nil
			or d:GetAttribute("FigmaDrop") ~= nil then
			hasJuice = true
		end
		if d:GetAttribute("FigmaDrift") ~= nil then
			hasDrift = true
		end
		if d:GetAttribute("FigmaPrompt") ~= nil then
			hasPrompt = true
		end
		if d:GetAttribute("FigmaFlow") ~= nil then
			hasFlow = true
		end
		if d:GetAttribute("FigmaStroke") ~= nil then
			hasStroke = true
		end
		if d:GetAttribute("FigmaFall") ~= nil then
			hasFall = true
		end
		if d:GetAttribute("FigmaFocus") ~= nil then
			hasFocus = true
		end
		if d:GetAttribute("FigmaSelect") ~= nil then
			hasSelect = true
		end
		if d:IsA("TextButton") or d:IsA("ImageButton") or d:GetAttribute("FigmaLean") ~= nil or d:GetAttribute("FigmaColorPick") ~= nil then
			hasButtons = true -- _lean and a hover colour live in the button runtime but are never promoted to a button
		end
		if d:GetAttribute("FigmaAction") ~= nil then
			hasActions = true
		end
		if d:GetAttribute("FigmaBind") ~= nil then
			hasBind = true
		end
	end

	-- A Free import carries no Pro features — the server strips them before the
	-- blueprint is written. So anything found here was typed in by hand, and
	-- honouring it would make the plan a suggestion. Existing runtimes are left
	-- exactly as they are: this only declines to ADD new ones.
	if freeImport then
		-- ...and SAY which ones, by name. Declining in silence is why "I have flow
		-- on but it doesn't move in-game" arrives as a bug report instead of a
		-- question about the plan: the design looks converted, the effect is simply
		-- never wired, and nothing anywhere admits it.
		local held = {}
		local note = function(on, name) if on then held[#held + 1] = name end end
		note(hasButtons, "buttons"); note(hasActions, "actions"); note(hasBind, "{bindings}")
		note(has3D, "_3d"); note(hasShiny, "_shiny"); note(hasSpin, "_spin")
		note(hasFloat, "_float"); note(hasSelect, "_select"); note(hasDrift, "_drift")
		note(hasBlink, "_blink"); note(hasPrompt, "_prompt"); note(hasFlow, "_flow")
		note(hasStroke, "_stroke")
		note(hasFall, "_fall"); note(hasFocus, "_focus")
		note(hasFadein, "_fadein"); note(hasColor, "_color"); note(hasBurst, "_burst"); note(hasPointer, "_pointer"); note(hasCard, "_card")
		note(hasType, "_type")
		note(hasSparkle, "_sparkle")
		note(hasJuice, "juice effects"); note(hasTL, "timelines")
		if #held > 0 then
			warn("[Framewisp] This is a FREE import, so these were not wired: "
				.. table.concat(held, ", ") .. ". The design imported in full; the moving parts need a licence.")
		end
		hasButtons, hasActions, hasBind, has3D, hasShiny, hasSpin = false, false, false, false, false, false
		hasFloat, hasSelect, hasDrift, hasBlink = false, false, false, false
		hasFadein = false
		hasColor = false
		hasBurst = false
		hasType = false
		hasSparkle = false
		hasPointer, hasCard = false, false
		hasPrompt = false
		hasFlow = false
		hasStroke = false
		hasFall = false
		hasFocus = false
		hasJuice = false
		hasTL = false
	end

	-- Their bundle, their rules: add nothing next to a runtime the developer edited.
	if keepTheirs then
		hasScale, hasButtons, hasActions, hasBind, has3D, hasShiny, hasSpin = false, false, false, false, false, false, false
		hasStroke = false
		hasFloat, hasSelect, hasDrift = false, false, false
		hasJuice = false
		hasBurst = false
		hasType = false
		hasSparkle = false
		hasPointer, hasCard = false, false
		hasTL = false
	end

	do
		dropIfOurs(screen, "FramewispTextScaler", 34)
	end
	if hasScale and not screen:FindFirstChild("FramewispTextScaler") then
	local scaler = Instance.new("LocalScript")
	scaler.Name = "FramewispTextScaler"
	scaler.Source = [[
-- Framewisp: keeps text and stroke sizes accurate at any screen resolution.
-- Safe to delete only if your UI never changes resolution (text will stop scaling).
local TextService = game:GetService("TextService")
local gui = script.Parent
function fwGradientAnchor(d)
	if d:GetAttribute("FTB_MotionFlow") then return end
	local grads = {}
	for _, c in ipairs(d:GetChildren()) do
		if c:IsA("UIGradient") and d:GetAttribute("FigmaFlow") == nil then grads[#grads + 1] = c
		elseif c:IsA("UIStroke") and d:GetAttribute("FigmaStroke") == nil and d:GetAttribute("FigmaFlow") == nil then
			for _, g in ipairs(c:GetChildren()) do if g:IsA("UIGradient") then grads[#grads + 1] = g end end
		end
	end
	if #grads == 0 then return end
	fwGradientData = fwGradientData or setmetatable({}, { __mode = "k" })
	local host = d:FindFirstChild("FW_Scale")
	local ch = host and host:FindFirstChild("k_text")
	local spill = ch and ch.Value or 1
	local shift = d:GetAttribute("FW_GradientShiftY") or 0
	local anchor = d.AnchorPoint
	for _, grad in ipairs(grads) do
		local raw = grad:GetAttribute("FigmaGradient")
		if type(raw) ~= "string" then continue end
		local entry = fwGradientData[grad]
		if not entry or entry.raw ~= raw then
			local ok, paint = pcall(function() return game:GetService("HttpService"):JSONDecode(raw) end)
			if not ok or type(paint) ~= "table" or type(paint.geometry) ~= "table" or type(paint.stops) ~= "table" then continue end
			entry = { raw = raw, paint = paint }
			fwGradientData[grad] = entry
		end
		local key = tostring(spill) .. ":" .. tostring(shift) .. ":" .. tostring(anchor.X) .. ":" .. tostring(anchor.Y)
		if entry.key == key then continue end
		if entry.color and (grad.Color ~= entry.color or grad.Transparency ~= entry.alpha
			or grad.Rotation ~= entry.rotation or grad.Offset ~= entry.offset) then
			entry.own = true -- a developer edited the sequence: retain their paint
		end
		if entry.own then continue end
		local g, stops = entry.paint.geometry, entry.paint.stops
		if #stops < 1 or not (g.w > 0 and g.h > 0 and g.bw > 0 and g.bh > 0) then continue end
		local w, h = g.bw * spill, g.bh * spill
		local x = g.x - (spill - 1) * g.bw * anchor.X
		local y = g.y + shift - (spill - 1) * g.bh * anchor.Y
		local qx, qy = g.a / g.w, g.b / g.h
		local q = math.sqrt(qx * qx + qy * qy)
		local center = qx * (x + w / 2) + qy * (y + h / 2) + g.c
		local function sample(t)
			if t <= stops[1].p then return stops[1] end
			for i = 2, #stops do
				local l, r = stops[i - 1], stops[i]
				if t <= r.p then
					local u = r.p - l.p > 1e-10 and (t - l.p) / (r.p - l.p) or 1
					return { r = l.r + (r.r - l.r) * u, g = l.g + (r.g - l.g) * u,
						b = l.b + (r.b - l.b) * u, a = l.a + (r.a - l.a) * u }
				end
			end
			return stops[#stops]
		end
		local first, last = 1, #stops
		local function same(l, r)
			return math.abs(l.r - r.r) <= 1e-10 and math.abs(l.g - r.g) <= 1e-10
				and math.abs(l.b - r.b) <= 1e-10 and math.abs(l.a - r.a) <= 1e-10
		end
		while first < last and same(stops[first], stops[first + 1]) do first += 1 end
		while last > first and same(stops[last], stops[last - 1]) do last -= 1 end
		local span, start, nx, ny = 1, center, 1, 0
		if q >= 1e-10 then
			nx, ny = qx / q, qy / q
			local length = math.min(math.abs(nx) > 1e-10 and w / math.abs(nx) or math.huge,
				math.abs(ny) > 1e-10 and h / math.abs(ny) or math.huge)
			span = q * length
			local extent = (math.abs(qx) * w + math.abs(qy) * h) / 2
			local lo, hi = math.max(center - extent, stops[first].p), math.min(center + extent, stops[last].p)
			start = center - span / 2
			if hi > lo and hi - lo <= span + 1e-8 then start = math.max(hi - span, math.min(lo, start)) end
		end
		local times = { 0 }
		local values = { sample(q < 1e-10 and center or start) }
		if q >= 1e-10 then
			for i = first, last do
				local stop = stops[i]
				local t = (stop.p - start) / span
				if t > 1e-8 and t < 1 - 1e-8 then times[#times + 1] = t; values[#values + 1] = stop end
			end
		end
		times[#times + 1] = 1
		values[#values + 1] = sample(q < 1e-10 and center or start + span)
		if #times > 20 then
			times, values = {}, {}
			for i = 0, 19 do
				times[#times + 1] = i / 19; values[#values + 1] = sample(start + span * i / 19)
			end
			grad:SetAttribute("FW_GradientApprox", true)
		end
		for i = #times - 1, 2, -1 do if times[i] >= times[i + 1] then times[i] = times[i + 1] - 1e-6 end end
		local colors, alpha = {}, {}
		for i, t in ipairs(times) do
			local c = values[i]
			colors[#colors + 1] = ColorSequenceKeypoint.new(t, Color3.new(c.r, c.g, c.b))
			alpha[#alpha + 1] = NumberSequenceKeypoint.new(t, 1 - c.a)
		end
		grad.Color, grad.Transparency = ColorSequence.new(colors), NumberSequence.new(alpha)
		grad.Rotation = q < 1e-10 and 0 or math.deg(math.atan2(qy, qx))
		local delta = q < 1e-10 and 0 or (start + span / 2 - center) / q
		grad.Offset = Vector2.new(delta * nx / w, delta * ny / h)
		entry.key, entry.color, entry.alpha = key, grad.Color, grad.Transparency
		entry.rotation, entry.offset = grad.Rotation, grad.Offset
	end
end

do
	local okv, v = pcall(function() return script:GetAttribute("FWv") end)
	print("[Framewisp] TextScaler v" .. tostring(okv and v or "?") .. " in " .. gui.Name .. " — baselines are static, Play moves nothing")
end
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end
local function fwScaleHost(el) -- Roblox honours ONE UIScale per object
	local sc = el:FindFirstChild("FW_Scale")
	if not sc then
		sc = el:FindFirstChildWhichIsA("UIScale")
		if sc then
			sc.Name = "FW_Scale"
		else
			sc = Instance.new("UIScale")
			sc.Name = "FW_Scale"
			sc:SetAttribute("FW_Owned", true)
			sc.Parent = el
		end
	end
	return sc
end
local function fwScaleApply(host)
	local total = 1
	for _, ch in ipairs(host:GetChildren()) do
		if ch:IsA("NumberValue") then total = total * ch.Value end
	end
	host.Scale = total
end
local function fwChannel(el, key) -- every runtime writes its OWN channel; the product applies once
	local host = fwScaleHost(el)
	local ch = host:FindFirstChild(key)
	if not ch then
		ch = Instance.new("NumberValue")
		ch.Name = key
		ch.Value = 1
		ch:SetAttribute("FW_Owned", true)
		ch.Parent = host
		ch.Changed:Connect(function() fwScaleApply(host) end)
	end
	return ch
end
local function fwRotSet(el, key, deg) -- Rotation is shared by three runtimes too
	local base = el:GetAttribute("FW_RotBase")
	if base == nil then
		base = el.Rotation
		el:SetAttribute("FW_RotBase", base)
	end
	el:SetAttribute(key, deg)
	local total = 0
	for _, k in ipairs({ "r_juice", "r_spin", "r_tl", "r_hover" }) do
		local v = el:GetAttribute(k)
		if type(v) == "number" then total = total + v end
	end
	el.Rotation = base + total
end
local function findRoot()
	local dw, dh = gui:GetAttribute("BB_DesignW"), gui:GetAttribute("BB_DesignH")
	for _, d in ipairs(fwAll()) do -- slots transport the design; only stampDesign marks its actual bounds
		if d:IsA("GuiObject") and d:GetAttribute("FW_Owned") == true then
			local w, h = d:GetAttribute("BB_DesignW"), d:GetAttribute("BB_DesignH")
			if type(w) == "number" and w > 0 and type(h) == "number" and h > 0
				and (dw == nil or w == dw) and (dh == nil or h == dh) then
				return d -- retain this object when Card3D reparents it into a SurfaceGui
			end
		end
	end
	local fallback = nil
	for _, child in ipairs(gui:GetChildren()) do
		if child:IsA("BillboardGui") then -- _billboard: the design lives one level deeper
			local inner = child:FindFirstChildWhichIsA("GuiObject")
			if inner then return inner end
		end
		if child:IsA("ObjectValue") and child.Name == "FW_ExtraRoot" and child.Value then
			local inner = child.Value:FindFirstChildWhichIsA("GuiObject")
			if inner then return inner end
		end
		if child:IsA("GuiObject") then
			fallback = fallback or child
			if child:GetAttribute("FW_Owned") == true then return child end
		end
	end
	return fallback
end
local root = findRoot()
if not root then return end
local designH = gui:GetAttribute("BB_DesignH") or 1080
local designW = gui:GetAttribute("BB_DesignW")
local factor = gui:GetAttribute("BB_TextFactor") or 1.16
local byKey, facesReady = {}, {}
local reverified = false
local EM = { -- TextSize per design em of each bundled face: a label not sized by its width uses its em
	["rbxasset://fonts/families/AccanthisADFStd.json"] = 1.168,
	["rbxasset://fonts/families/AmaticSC.json"] = 1.261,
	["rbxasset://fonts/families/Arimo.json"] = 1.1172,
	["rbxasset://fonts/families/Balthazar.json"] = 1.018,
	["rbxasset://fonts/families/Bangers.json"] = 1.064,
	["rbxasset://fonts/families/BuilderExtended.json"] = 1.26,
	["rbxasset://fonts/families/BuilderMono.json"] = 1.26,
	["rbxasset://fonts/families/BuilderSans.json"] = 1.26,
	["rbxasset://fonts/families/ComicNeueAngular.json"] = 1.209,
	["rbxasset://fonts/families/Creepster.json"] = 1.1689,
	["rbxasset://fonts/families/DenkOne.json"] = 1.25,
	["rbxasset://fonts/families/Fondamento.json"] = 1.3838,
	["rbxasset://fonts/families/FredokaOne.json"] = 1.21,
	["rbxasset://fonts/families/GrenzeGotisch.json"] = 1.48,
	["rbxasset://fonts/families/Guru.json"] = 1.1846,
	["rbxasset://fonts/families/HighwayGothic.json"] = 1.107,
	["rbxasset://fonts/families/Inconsolata.json"] = 1.049,
	["rbxasset://fonts/families/IndieFlower.json"] = 1.459,
	["rbxasset://fonts/families/JosefinSans.json"] = 1.0,
	["rbxasset://fonts/families/Jura.json"] = 1.183,
	["rbxasset://fonts/families/Kalam.json"] = 1.594,
	["rbxasset://fonts/families/LegacyArial.json"] = 1.1172,
	["rbxasset://fonts/families/LegacyArimo.json"] = 1.1172,
	["rbxasset://fonts/families/LuckiestGuy.json"] = 1.0,
	["rbxasset://fonts/families/Merriweather.json"] = 1.257,
	["rbxasset://fonts/families/Michroma.json"] = 1.4219,
	["rbxasset://fonts/families/Montserrat.json"] = 1.219,
	["rbxasset://fonts/families/Nunito.json"] = 1.364,
	["rbxasset://fonts/families/Oswald.json"] = 1.482,
	["rbxasset://fonts/families/PatrickHand.json"] = 1.354,
	["rbxasset://fonts/families/PermanentMarker.json"] = 1.4268,
	["rbxasset://fonts/families/PressStart2P.json"] = 1.834, -- Figma's face is 1.790x wider than this file: 1.0244 x 1.790
	["rbxasset://fonts/families/Roboto.json"] = 1.1719,
	["rbxasset://fonts/families/RobotoCondensed.json"] = 1.1719,
	["rbxasset://fonts/families/RobotoMono.json"] = 1.3188,
	["rbxasset://fonts/families/RomanAntique.json"] = 1.049,
	["rbxasset://fonts/families/Sarpanch.json"] = 1.4,
	["rbxasset://fonts/families/SourceSansPro.json"] = 1.257,
	["rbxasset://fonts/families/SpecialElite.json"] = 1.0,
	["rbxasset://fonts/families/TitilliumWeb.json"] = 1.521,
	["rbxasset://fonts/families/Ubuntu.json"] = 1.121,
	["rbxasset://fonts/families/Zekton.json"] = 1.2,
}
local ContentProvider = game:GetService("ContentProvider")
local function faceOf(d)
	local f = d.FontFace
	if not f then return "?" end
	return tostring(f.Family) .. "|" .. tostring(f.Weight) .. "|" .. tostring(f.Style)
end
local function textKey(d)
	return faceOf(d) .. "|" .. (d.ContentText:gsub("^%s+", ""):gsub("%s+$", ""))
end
local gridInfo = setmetatable({}, { __mode = "k" })
local function fwRenders()
	local cam = workspace.CurrentCamera
	return cam ~= nil and cam.ViewportSize.X >= 2 and cam.ViewportSize.Y >= 2
end

local function fwHoverRoom(cells, cellW, cellH)
	local hs = 1
	if cells then
		for _, c in ipairs(cells:GetChildren()) do
			if c:IsA("GuiObject") and c:GetAttribute("FigmaSmooth") then
				local v = c:GetAttribute("SmoothHover") or c:GetAttribute("FigmaSmoothHover") or 1.08
				if type(v) == "number" and v > hs then hs = v end
			end
		end
	end
	if hs <= 1 then return 0, 0 end
	return cellW * (hs - 1) / 2, cellH * (hs - 1) / 2
end

local gridGeometry, gridScroll -- mutually recursive: a re-fit updates the canvas

local function gridRatio(cells, fallback, smScale)
	local grid = cells and cells:FindFirstChildWhichIsA("UIGridLayout")
	if not grid then return fallback end
	local winW = grid:GetAttribute("FigmaWinW") or 0
	if winW <= 0 then return fallback end
	local host = cells.Parent
	local live = ((host and host:IsA("ScrollingFrame")) and host.AbsoluteSize.X or cells.AbsoluteSize.X) / smScale
	if live <= 1 then return fallback end
	return live / winW
end

function gridGeometry(d, k, kx, smScale)
		if d:GetAttribute("FTB_DynamicLayout") then return end
	if d:IsA("UIPadding") and d:GetAttribute("FigmaPadL") ~= nil then
		local gs = d:GetAttribute("FTB_LayoutPolicy")=="constraints" and 1 or gridRatio(d.Parent, kx, smScale)
		d.PaddingLeft = UDim.new(0, (d:GetAttribute("FigmaPadL") or 0) * gs)
		d.PaddingRight = UDim.new(0, (d:GetAttribute("FigmaPadR") or 0) * gs)
		d.PaddingTop = UDim.new(0, (d:GetAttribute("FigmaPadT") or 0) * gs)
		d.PaddingBottom = UDim.new(0, (d:GetAttribute("FigmaPadB") or 0) * gs)
		return
	end
	if not (d:IsA("UIGridLayout") and d:GetAttribute("FigmaCellW") ~= nil) then return end
	local cells = d.Parent
	local cols = math.max(1, d.FillDirectionMaxCells)
	local gs = gridRatio(cells, kx, smScale)
	local cellWD = d:GetAttribute("FigmaCellW") or 0
	local cellHD = d:GetAttribute("FigmaCellH") or 0
	local gapXD = d:GetAttribute("FigmaGapX") or 0
	local gapYD = d:GetAttribute("FigmaGapY") or 0
	local pad = cells and cells:FindFirstChildWhichIsA("UIPadding")
	local padLD = (pad and pad:GetAttribute("FigmaPadL")) or 0

	local sf = cells and cells.Parent
	local barD = 0
	if sf and sf:IsA("ScrollingFrame") then
		barD = sf:GetAttribute("FigmaBar") or sf.ScrollBarThickness
		local mineBar = sf:GetAttribute("FW_BarPx")
		if type(mineBar) == "number" and math.abs(sf.ScrollBarThickness - mineBar) > 0.5 then
			barD = sf.ScrollBarThickness / (gs > 0.001 and gs or 1)
			sf:SetAttribute("FigmaBar", barD)
		end
		local wantBar = math.max(2, barD * gs)
		sf.ScrollBarThickness = wantBar
		sf:SetAttribute("FW_BarPx", wantBar)
	end

	local roomD = d:GetAttribute("FigmaHoverRoom")
	if roomD == nil then roomD = select(1, fwHoverRoom(cells, cellWD, cellHD)) end
	local hostW = ((sf and sf:IsA("ScrollingFrame")) and sf.AbsoluteSize.X) or (cells and cells.AbsoluteSize.X) or 0
	local availD = (hostW / smScale) / math.max(gs, 1e-6)
	local cellW = cellWD
	if availD > 1 then
		local maxD = (availD - padLD - (cols - 1) * gapXD - barD - roomD) / cols
		if maxD > 0 and maxD < cellW then cellW = maxD end
	end
	local cellH = cellHD * (cellW / math.max(cellWD, 1e-6)) -- keep the card's shape

	d.CellSize = UDim2.fromOffset(math.max(1, cellW * gs), math.max(1, cellH * gs))
	d.CellPadding = UDim2.fromOffset(gapXD * gs, gapYD * gs)

	local info = gridInfo[d]
	if not info then
		info = {}
		gridInfo[d] = info
	end
	if cells and not info.sizeWired then
		info.sizeWired = true
		cells:GetPropertyChangedSignal("AbsoluteSize"):Connect(function()
			if info.refit and not info.busy and fwRenders() then
				info.busy = true
				info.refit()
				info.busy = false
			end
		end)
	end
	info.refit = function()
		gridGeometry(d, k, kx, smScale)
		if pad then gridGeometry(pad, k, kx, smScale) end -- the origin rides along
		if sf then gridScroll(sf) end
	end
end

function gridScroll(sf)
	if not (sf:IsA("ScrollingFrame") and sf:GetAttribute("FWGridScroll")) then return end
	local cells, grid
	for _, c in ipairs(sf:GetAttribute("FWNestedGridScroll") and sf:GetDescendants() or sf:GetChildren()) do
		if c.Name == "Cells" and c:GetAttribute("FW_Owned") and c:FindFirstAncestorWhichIsA("ScrollingFrame") == sf then
			local g = c:FindFirstChildWhichIsA("UIGridLayout")
			if g then cells, grid = c, g break end
		end
	end
	if not grid then return end
	local pad = cells:FindFirstChildWhichIsA("UIPadding")
	local info = gridInfo[grid]
	if not info then
		info = {}
		gridInfo[grid] = info
	end
	if not info.canvasWired then
		info.canvasWired = true
		grid:GetPropertyChangedSignal("AbsoluteContentSize"):Connect(function()
			if info.set and fwRenders() then info.set() end
		end)
		cells.ChildAdded:Connect(function() if info.set and fwRenders() then info.set() end end)
		cells.ChildRemoved:Connect(function() if info.set and fwRenders() then info.set() end end)
	end
	info.set = function()
		local cellH = grid.CellSize.Y.Offset
		local gapY = grid.CellPadding.Y.Offset
		local pt = pad and pad.PaddingTop.Offset or 0
		local pb = pad and pad.PaddingBottom.Offset or 0
		local step = cellH + gapY
		local rows = 0
		if step > 0 then
			rows = math.max(0, math.floor((grid.AbsoluteContentSize.Y + gapY) / step + 0.5))
		end
		if rows == 0 then
			local n = 0
			for _, c in ipairs(cells:GetChildren()) do
				if c:IsA("GuiObject") and c.Visible then n = n + 1 end
			end
			rows = math.ceil(n / math.max(1, grid.FillDirectionMaxCells))
		end
		local h = rows > 0 and (pt + rows * cellH + (rows - 1) * gapY + pb) or 0
		if sf:GetAttribute("FWNestedGridScroll") then
			h += math.max(0, cells.AbsolutePosition.Y - sf.AbsolutePosition.Y + sf.CanvasPosition.Y)
		end
		if h <= sf.AbsoluteWindowSize.Y + 1 then h = 0 end
		sf.CanvasSize = UDim2.fromOffset(0, h)
	end
	info.set()
end

local function measure(d) -- per face + text, after the face is downloaded
	local key = textKey(d)
	local cached = byKey[key]
	if cached ~= nil then return cached or nil end
	local face = faceOf(d)
	if not facesReady[face] then
		facesReady[face] = true
		pcall(function() ContentProvider:PreloadAsync({ d }) end)
	end
	local ok, b = pcall(function()
		local prm = Instance.new("GetTextBoundsParams")
		prm.Text = (d.ContentText:gsub("^%s+", ""):gsub("%s+$", ""))
		prm.Font = d.FontFace
		prm.Size = 100
		prm.Width = 1e6
		return TextService:GetTextBoundsAsync(prm)
	end)
	if ok and b and b.X > 0 then
		byKey[key] = b.X
		return b.X
	end
	if ok then
		byKey[key] = false
	end
	return nil
end
local function stampVote() -- twins agree: the stamp most labels of one face + text carry
	local votes, best = {}, {}
	for _, d in ipairs(root:GetDescendants()) do
		local st = d:GetAttribute("FW_M100")
		if type(st) == "number" and st > 0 and d:GetAttribute("FigmaTextW") then
			local key = textKey(d)
			local r = math.floor(st * 10 + 0.5) / 10
			votes[key] = votes[key] or {}
			votes[key][r] = (votes[key][r] or 0) + 1
		end
	end
	for key, tally in pairs(votes) do
		local top, n = nil, 0
		for v, c in pairs(tally) do
			if c > n or (c == n and top and v > top) then top, n = v, c end
		end
		best[key] = top
	end
	return best
end
local padWired = setmetatable({}, { __mode = "k" })
local function textPad(d, s) -- the spill grows the box about its AnchorPoint: inset the text back to the design box
	local pad = d:FindFirstChild("FW_TextPad")
	if s <= 1.0001 then
		if pad then pad:Destroy() end
		return
	end
	if not pad then
		if d:FindFirstChildWhichIsA("UIPadding") then return end -- the developer's padding owns the text area
		pad = Instance.new("UIPadding")
		pad.Name = "FW_TextPad"
		pad:SetAttribute("FW_Owned", true)
		pad.Parent = d
	end
	local a, g = d.AnchorPoint, 1 - 1 / s
	pad.PaddingLeft = UDim.new(a.X * g, 0)
	pad.PaddingRight = UDim.new((1 - a.X) * g, 0)
	pad.PaddingTop = UDim.new(a.Y * g, 0)
	pad.PaddingBottom = UDim.new((1 - a.Y) * g, 0)
	if not padWired[d] then
		padWired[d] = true
		d:GetPropertyChangedSignal("AnchorPoint"):Connect(function() -- a layout slot re-anchors it later
			local h = d:FindFirstChild("FW_Scale")
			local c = h and h:FindFirstChild("k_text")
			textPad(d, c and c.Value or 1)
		end)
	end
end
local function spillOver(x) -- a stroke or a gleam copy is drawn inside its label's spill
	local sp, n = 1, x.Parent
	while n and n ~= root do
		local h = n:FindFirstChild("FW_Scale")
		local c = h and h:FindFirstChild("k_text")
		if c and c.Value > 0 then sp = sp * c.Value end
		n = n.Parent
	end
	return sp
end
local function setTextPx(d, t, exact)
	if d:FindFirstAncestorWhichIsA("BillboardGui") then return end -- billboards size their own text
	local mine = d:GetAttribute("FW_TextMine")
	if type(mine) == "number" and (math.abs(d.TextSize - mine) > 0.5
		or d.TextScaled ~= (d:GetAttribute("FW_TextScaledMine") == true)) then
		d:SetAttribute("FW_TextOwn", true)
	end
	if d:GetAttribute("FW_TextOwn") then return end
	local sc = fwChannel(d, "k_text")
	local con = d:FindFirstChild("FWTextBig")
	if con then con:Destroy() end -- TextScaled + Min==Max stops at 100 too: the spill is the only way past it
	d.TextScaled = false
	if t > 100 then
		sc.Value = t / 100
		d.TextSize = 100
	else
		sc.Value = 1
		local px = exact and math.floor(t) or math.floor(t + 0.5)
		d.TextSize = math.max(1, px)
	end
	textPad(d, sc.Value)
	d:SetAttribute("FW_TextMine", d.TextSize)
	d:SetAttribute("FW_TextScaledMine", d.TextScaled)
end
local gen = 0
local coldTries = 0
local printedPass = false
local smHooked, smPend = nil, false
local apply
local function smRerun()
	if smPend then return end
	smPend = true
	task.delay(0.2, function()
		smPend = false
		apply()
	end)
end
function apply()
	gen = gen + 1
	local myGen = gen
	local sm = root:FindFirstChild("FW_Scale") or root:FindFirstChild("FramewispSmooth") or root:FindFirstChild("FWActScale")
	local smScale = (sm and sm:IsA("UIScale") and sm.Scale > 0) and sm.Scale or 1
	if sm and sm ~= smHooked and sm:IsA("UIScale") then
		smHooked = sm
		sm:GetPropertyChangedSignal("Scale"):Connect(smRerun) -- solved mid-tween = a size compensating a scale that finished at 1
	end
	local fluid = gui:GetAttribute("FTB_LayoutPolicy")=="constraints"
	local k = fluid and 1 or root.AbsoluteSize.Y / designH / smScale
	if k <= 0 then return end
	if not fwRenders() then return end
	if root.AbsoluteSize.X < 2 or root.AbsoluteSize.Y < 2 then return end
	local kx = fluid and 1 or ((type(designW) == "number" and designW > 0) and root.AbsoluteSize.X / designW / smScale or k)
	local transient = false
	local nExact, nFallback = 0, 0
	local measured = false
	local agreed = stampVote()
	for _, d in ipairs(root:GetDescendants()) do
		if myGen ~= gen then return end
		local fs = d:GetAttribute("FigmaFontSize")
		if fs and d.Name ~= "FW_GleamShine" then -- a gleam copy inherits its label's spill: solving it again doubled it
			local m = nil
			local tw = d:GetAttribute("FigmaTextW")
			if type(tw) == "number" and tw > 0 then
				local t0 = d:GetAttribute("FW_Text0")
				if t0 == nil then
					t0 = d.ContentText
					d:SetAttribute("FW_Text0", t0)
				end
				if d.ContentText == t0 then
					m = agreed[textKey(d)] or d:GetAttribute("FW_M100")
					if m == nil then m = measure(d); measured = true end -- stamped at import; twins vote; else measured here
					if m == nil and byKey[textKey(d)] == nil then transient = true end
				end
				if myGen ~= gen then return end
			end
			if m then
				setTextPx(d, 100 * (tw * kx) / m, true)
				nExact = nExact + 1
			else
				local f = d.FontFace
				setTextPx(d, fs * k * ((f and EM[tostring(f.Family)]) or factor))
				nFallback = nFallback + 1
			end
			fwGradientAnchor(d)
		end
		local swMine = d:GetAttribute("FW_StrokeMine")
		if type(swMine) == "number" and math.abs(d.Thickness - swMine) > 0.01 then
			d:SetAttribute("FW_StrokeOwn", true)
		end
		local okMode, isFrac = pcall(function() return d.StrokeSizingMode == Enum.StrokeSizingMode.ScaledSize end)
		if d:GetAttribute("FW_StrokeScaled") or (okMode and isFrac) then -- a fraction, not pixels
			d:SetAttribute("FW_StrokeScaled", true)
			local host = d.Parent
			if d.Thickness > 0.5 and (d:GetAttribute("FigmaStrokeW") or d:GetAttribute("FigmaTextStrokeW"))
				and host and host:IsA("GuiObject") and math.min(host.AbsoluteSize.X, host.AbsoluteSize.Y) > 1 then
				d.Thickness = d.Thickness / math.min(host.AbsoluteSize.X, host.AbsoluteSize.Y)
			end
		elseif not d:GetAttribute("FW_StrokeOwn") then
			local sw = d:GetAttribute("FigmaStrokeW")
			if sw then d.Thickness = math.max(0.35, sw * k) end
			local tsw = d:GetAttribute("FigmaTextStrokeW")
			if tsw then
				d.Thickness = math.max(0.35, (tsw * k + (d:GetAttribute("FW_StrokeExtra") or 0)) / spillOver(d)) -- geometry, not font compensation; a gleam halo keeps its extra
			end
			if sw or tsw then d:SetAttribute("FW_StrokeMine", d.Thickness) end
		end
		local ss = d:GetAttribute("FigmaSliceScale")
		if type(ss) == "number" and ss > 0 then pcall(function() d.SliceScale = ss * k end) end -- 9-slice corners keep the design's size
		gridGeometry(d, k, kx, smScale)
		gridScroll(d)
	end
	gridScroll(root) -- the root can BE the scrolling grid
	if not printedPass and (nExact + nFallback) > 0 then
		printedPass = true
		print(("[Framewisp] TextScaler: %d width-exact, %d fallback"):format(nExact, nFallback))
		local rootH = root.AbsoluteSize.Y
		local worst, shown = {}, 0
		if rootH > 1 then
			for _, d in ipairs(root:GetDescendants()) do
				local tag = d:GetAttribute("FW_EDbg")
				if type(tag) == "string" and d:IsA("TextLabel") and d.AbsoluteSize.Y > 0 then
					local eL, eC = tag:match("([%d.]+)|([%d.]+)")
					eL, eC = tonumber(eL), tonumber(eC)
					if eL and eC then
						local pL = d.TextSize / rootH
						local pC = (d.AbsolutePosition.Y - root.AbsolutePosition.Y + d.AbsoluteSize.Y / 2) / rootH
						local dl, dc = pL - eL, pC - eC
						if math.abs(dl) > 0.002 or math.abs(dc) > 0.002 then
							worst[#worst + 1] = { n = d.Name, dl = dl * rootH, dc = dc * rootH }
						end
					end
				end
			end
		end
		table.sort(worst, function(a, b) return math.abs(a.dc) + math.abs(a.dl) > math.abs(b.dc) + math.abs(b.dl) end)
		for i = 1, math.min(3, #worst) do
			local x = worst[i]
			print(("[Framewisp] play vs edit %q: size %+.1f px, centre %+.1f px"):format(x.n, x.dl, x.dc))
		end
		if #worst == 0 then
			print("[Framewisp] play matches the editor within 0.2% — any remaining shift is pure rendering")
		end
	end
	if transient and coldTries < 6 then
		coldTries = coldTries + 1
		task.delay(0.5, function()
			if myGen == gen then apply() end
		end)
	elseif measured and not reverified then
		reverified = true
		task.delay(2, function() table.clear(byKey); apply() end) -- once more with every face surely downloaded
	end
end
local pending = false
root:GetPropertyChangedSignal("AbsoluteSize"):Connect(function()
	if pending then return end
	pending = true
	task.spawn(function()
		task.wait()
		pending = false
		apply()
	end)
end)
apply()
]]
	stampRuntime(scaler)
	scaler:SetAttribute("FWv", 34)
	scaler.Parent = screen
	end

	do
		-- Replace an outdated FX BEFORE injecting: otherwise a reimport sees the old
		-- script, skips creating the new one, and the cleanup below removes the old —
		-- leaving buttons with no animation at all.
		dropIfOurs(screen, "FramewispButtonFX", 35)
	end
	if hasButtons and not screen:FindFirstChild("FramewispButtonFX") then
	-- Hover/press feedback: darken the button's OWN textures via ImageColor3 (no
	-- overlay frames — the clean way). Every image inside the button dims together;
	-- a layer tagged _nodim in Figma (FigmaNoDim attribute) is left at full
	-- brightness. Designer _hover/_clicked variants still take priority, and flat
	-- buttons with nothing to tint fall back to Roblox's own AutoButtonColor.
	-- slotFor() inside this runtime is used by BOTH _up and _turn. A layout owns a
	-- cell's position and its pivot: the lift was cancelled outright, and a rotation
	-- swung around the corner the layout pinned instead of the card's middle. Giving
	-- the button its own slot takes the layout out of the equation for both, and the
	-- call is idempotent — once wrapped, the parent has no layout and it returns.
	local fx = Instance.new("LocalScript")
	fx.Name = "FramewispButtonFX"
	fx.Source = [[
-- Framewisp: hover/press feedback for buttons (darkens their images).
-- Tag a layer "_nodim" in Figma to keep it at full brightness.
-- Safe to delete: buttons stay, only the hover effect stops.
local TweenService = game:GetService("TweenService")
local UserInputService = game:GetService("UserInputService")
local Debris = game:GetService("Debris")
local RunService = game:GetService("RunService")
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end
local function fwScaleHost(el) -- Roblox honours ONE UIScale per object
	local sc = el:FindFirstChild("FW_Scale")
	if not sc then
		sc = el:FindFirstChildWhichIsA("UIScale")
		if sc then
			sc.Name = "FW_Scale"
		else
			sc = Instance.new("UIScale")
			sc.Name = "FW_Scale"
			sc:SetAttribute("FW_Owned", true)
			sc.Parent = el
		end
	end
	return sc
end
local function fwScaleApply(host)
	local total = 1
	for _, ch in ipairs(host:GetChildren()) do
		if ch:IsA("NumberValue") then total = total * ch.Value end
	end
	host.Scale = total
end
local function fwChannel(el, key) -- every runtime writes its OWN channel; the product applies once
	local host = fwScaleHost(el)
	local ch = host:FindFirstChild(key)
	if not ch then
		ch = Instance.new("NumberValue")
		ch.Name = key
		ch.Value = 1
		ch:SetAttribute("FW_Owned", true)
		ch.Parent = host
		ch.Changed:Connect(function() fwScaleApply(host) end)
	end
	return ch
end
local function fwRotSet(el, key, deg) -- Rotation is shared by three runtimes too
	local base = el:GetAttribute("FW_RotBase")
	if base == nil then
		base = el.Rotation
		el:SetAttribute("FW_RotBase", base)
	end
	el:SetAttribute(key, deg)
	local total = 0
	for _, k in ipairs({ "r_juice", "r_spin", "r_tl", "r_hover" }) do
		local v = el:GetAttribute(k)
		if type(v) == "number" then total = total + v end
	end
	el.Rotation = base + total
end
local function findRoot()
	local fallback = nil
	for _, child in ipairs(gui:GetChildren()) do
		if child:IsA("BillboardGui") then -- _billboard: the design lives one level deeper
			local inner = child:FindFirstChildWhichIsA("GuiObject")
			if inner then return inner end
		end
		if child:IsA("ObjectValue") and child.Name == "FW_ExtraRoot" and child.Value then
			local inner = child.Value:FindFirstChildWhichIsA("GuiObject")
			if inner then return inner end
		end
		if child:IsA("GuiObject") then
			fallback = fallback or child
			if child:GetAttribute("FW_Owned") == true then return child end
		end
	end
	return fallback
end
local root = findRoot()
if not root then return end
local HOVER, PRESS = 0.8, 0.62
local TIME = 0.08
local UP_DIST, UP_TIME = 6, 0.12
local TURN_ANGLE, TURN_TIME = -5, 0.14
local LEAN_ANGLE, LEAN_TIME = -8, 0.14
-- ========================== tune the feel here ==========================
-- MAGNET_PULL — how far a _magnet button leans toward the cursor.
--   0.15 = shy   ·   0.35 = default, juicy   ·   0.6 = clingy
-- MAGNET_RADIUS — attraction zone around the button, in screen px.
--   30 = touchy   ·   60 = default   ·   120 = feels it from afar
-- ========================================================================
local MAGNET_PULL = 0.35
local MAGNET_RADIUS = 60
local GuiService = game:GetService("GuiService")
local function magnetPx() -- design px -> screen px, defined here because the loop runs first
	local r = gui:FindFirstChildWhichIsA("GuiObject")
	if not r then -- a billboard design lives one level deeper, or hangs off FW_ExtraRoot
		for _, v in ipairs(gui:GetChildren()) do
			if v:IsA("BillboardGui") then -- clickable _billboard: kept inside this ScreenGui
				r = v:FindFirstChildWhichIsA("GuiObject")
				break
			end
			if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
				r = v.Value:FindFirstChildWhichIsA("GuiObject")
				break
			end
		end
	end
	local dh = gui:GetAttribute("BB_DesignH")
	if r and type(dh) == "number" and dh > 0 and r.AbsoluteSize.Y > 1 then return r.AbsoluteSize.Y / dh end
	return 1
end
local magnets = {}
local magnetLoop = nil
local function startMagnetLoop()
	if magnetLoop then return end
	magnetLoop = RunService.RenderStepped:Connect(function(dt)
		dt = math.min(dt, 1 / 20)
		local mouse = UserInputService:GetMouseLocation()
		local inset = GuiService:GetGuiInset()
		for _, m in ipairs(magnets) do
			local b = m.btn
			if b.Parent then
				if not m.base then m.base = b.Position end
				local p = b.AbsolutePosition
				local sz = b.AbsoluteSize
				local mx, my = mouse.X - inset.X, mouse.Y - inset.Y
				local radius = m.radius * magnetPx() -- a DESIGN distance: 15 px must mean 15 px of the mockup
				local col = b:FindFirstAncestorWhichIsA("SurfaceGui")
				if col and col:GetAttribute("FW_RectW") then
					local rx, ry = col:GetAttribute("FW_RectX"), col:GetAttribute("FW_RectY")
					local rw, rh = col:GetAttribute("FW_RectW"), col:GetAttribute("FW_RectH")
					if rw and rw > 0 and rh and rh > 0 then
						local cs = col.CanvasSize
						local kx = cs.X / rw
						mx = (mouse.X - rx) * kx
						my = (mouse.Y - ry) * (cs.Y / rh)
						radius = radius * kx
					end
				end
				local par = b.Parent -- rest centre from the LAYOUT: stable, and never our own output
				local ppos = par and par:IsA("GuiObject") and par.AbsolutePosition or Vector2.new(0, 0)
				local psz = par and par:IsA("GuiObject") and par.AbsoluteSize or sz
				local cx, cy
				if par and par:IsA("GuiObject") and psz.X > 1 then
					local ap = b.AnchorPoint
					cx = ppos.X + m.base.X.Scale * psz.X + m.base.X.Offset + (0.5 - ap.X) * sz.X
					cy = ppos.Y + m.base.Y.Scale * psz.Y + m.base.Y.Offset + (0.5 - ap.Y) * sz.Y
				else
					cx = p.X + sz.X / 2 - m.ox
					cy = p.Y + sz.Y / 2 - m.oy
				end
				m.cx0, m.cy0 = cx, cy
				local dx, dy = mx - cx, my - cy
				local nearX = math.abs(dx) - sz.X / 2
				local nearY = math.abs(dy) - sz.Y / 2
				local tx, ty = 0, 0
				if math.max(nearX, nearY) < radius then
					tx = dx * m.pull
					ty = dy * m.pull
					local len = math.sqrt(tx * tx + ty * ty)
					if len > radius then
						tx = tx / len * radius
						ty = ty / len * radius
					end
				end
				local K, C = 260, 14
				m.vx = m.vx + (-K * (m.ox - tx) - C * m.vx) * dt
				m.vy = m.vy + (-K * (m.oy - ty) - C * m.vy) * dt
				m.ox = m.ox + m.vx * dt
				m.oy = m.oy + m.vy * dt
				if math.abs(m.ox - tx) < 0.2 and math.abs(m.oy - ty) < 0.2 -- settle on ANY target: writing Position every frame re-lays out the subtree
					and math.abs(m.vx) < 2 and math.abs(m.vy) < 2 then
					m.ox, m.oy, m.vx, m.vy = tx, ty, 0, 0
				end
				local px, py = math.floor(m.ox + 0.5), math.floor(m.oy + 0.5)
				if px ~= m.lastX or py ~= m.lastY then
					m.lastX, m.lastY = px, py
					b.Position = m.base + UDim2.fromOffset(px, py)
				end
			end
		end
	end)
end

local wired = setmetatable({}, { __mode = "k" })

local function dimTargets(btn)
	local t = {}
	local function insideState(inst)
		local n = inst
		while n and n ~= btn do
			if n:GetAttribute("FigmaState") ~= nil then return true end
			n = n.Parent
		end
		return false
	end
	local function add(inst, prop)
		local pick = inst:GetAttribute("FigmaColorPick") -- a layer with its own hover colour is not dimmed: the pick IS its hover look
		if type(pick) == "number" and pick >= 0 and inst:GetAttribute("FigmaColor") ~= nil then return end
		local e = { inst = inst, prop = prop, base = inst[prop], own = 0 }
		inst:GetPropertyChangedSignal(prop):Connect(function()
			if e.own == 0 then e.base = inst[prop] end
		end)
		t[#t + 1] = e
	end
	if btn:IsA("ImageButton") and btn.Image ~= "" and btn.ImageTransparency < 1 then
		add(btn, "ImageColor3")
	end
	if btn.BackgroundTransparency < 1 then
		add(btn, "BackgroundColor3")
	end
	for _, d in ipairs(btn:GetDescendants()) do
		if (d:IsA("ImageLabel") or d:IsA("ImageButton")) and d:GetAttribute("FigmaNoDim") == nil and not insideState(d) then
			add(d, "ImageColor3")
		end
	end
	if #t == 0 then
		if btn:IsA("TextButton") and btn.TextTransparency < 1 then add(btn, "TextColor3") end
		for _, d in ipairs(btn:GetDescendants()) do
			if (d:IsA("TextLabel") or d:IsA("TextButton")) and d.TextTransparency < 1
				and d:GetAttribute("FigmaNoDim") == nil and not insideState(d) then
				add(d, "TextColor3")
			end
		end
	end
	return t
end

local function centreAnchor(btn)
	if btn.AnchorPoint == Vector2.new(0.5, 0.5) then return end
	if btn.Parent then
		for _, ch in ipairs(btn.Parent:GetChildren()) do
			if ch:IsA("UIListLayout") or ch:IsA("UIGridLayout") or ch:IsA("UITableLayout") or ch:IsA("UIPageLayout") then
				return
			end
		end
	end
	local ap, pos, sz = btn.AnchorPoint, btn.Position, btn.Size
	btn.Position = UDim2.new(
		pos.X.Scale + (0.5 - ap.X) * sz.X.Scale,
		pos.X.Offset + (0.5 - ap.X) * sz.X.Offset,
		pos.Y.Scale + (0.5 - ap.Y) * sz.Y.Scale,
		pos.Y.Offset + (0.5 - ap.Y) * sz.Y.Offset
	)
	btn.AnchorPoint = Vector2.new(0.5, 0.5)
end

local function buttonSound(btn, names, fallbackId)
	local id
	for _, a in ipairs(names) do
		id = btn:GetAttribute(a)
		if id ~= nil then break end
	end
	if id == nil then id = fallbackId end
	if type(id) == "number" then id = string.format("%.0f", id) end
	id = tostring(id)
	if id == "" or id == "0" then return nil end
	if not id:match("^rbxassetid://") then id = "rbxassetid://" .. id end
	local s = Instance.new("Sound")
	s.SoundId = id
	s.Parent = btn
	return s
end
local function voice(template)
	if not template then return end
	local s = template:Clone()
	s.Parent = template.Parent
	s.Ended:Once(function() s:Destroy() end)
	s:Play()
	Debris:AddItem(s, 15)
end

local function wire(btn)
	if btn:GetAttribute("FTB_MotionOwned") then return end
	if wired[btn] then return end
	wired[btn] = true

	local sndHover = buttonSound(btn, { "HoverSound", "FigmaHoverSound", "SmoothHoverSound" }, "139800881181209") -- "" or 0 = silent
	local sndClick = buttonSound(btn, { "ClickSound", "FigmaClickSound", "SmoothClickSound" }, "102702078778790")
	if sndHover then btn.MouseEnter:Connect(function() voice(sndHover) end) end
	if sndClick then btn.MouseButton1Down:Connect(function() voice(sndClick) end) end

	if btn:GetAttribute("FigmaMagnet") and UserInputService.MouseEnabled then
		magnets[#magnets + 1] = {
			btn = btn,
			pull = btn:GetAttribute("MagnetPull") or btn:GetAttribute("FigmaMagnetPull") or MAGNET_PULL,
			radius = btn:GetAttribute("MagnetRadius") or btn:GetAttribute("FigmaMagnetRadius") or MAGNET_RADIUS,
			ox = 0, oy = 0, vx = 0, vy = 0,
		}
		startMagnetLoop()
	end

	if btn:GetAttribute("FigmaSmooth") then
		btn.AutoButtonColor = false
		centreAnchor(btn)
		local scale = fwChannel(btn, "k_btn") -- a channel, so an idle pulse survives the hover
		local base = scale.Value
		local hoverK = btn:GetAttribute("SmoothHover") or btn:GetAttribute("FigmaSmoothHover") or 1.08
		local pressK = btn:GetAttribute("SmoothPress") or btn:GetAttribute("FigmaSmoothPress") or 0.9
		local hovering, held, tween = false, false, nil
		local function glide(target, t)
			if tween then tween:Cancel() end
			tween = TweenService:Create(scale, TweenInfo.new(t, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), { Value = target })
			tween:Play()
		end
		btn.MouseEnter:Connect(function()
			hovering = true
			if not held then glide(base * hoverK, 0.15) end
		end)
		btn.MouseLeave:Connect(function()
			hovering = false
			if not held then glide(base, 0.15) end
		end)
		btn.MouseButton1Down:Connect(function()
			held = true
			glide(base * pressK, 0.08)
		end)
		local function release()
			if not held then return end
			held = false
			glide(hovering and base * hoverK or base, 0.1)
		end
		btn.MouseButton1Up:Connect(release)
		UserInputService.InputEnded:Connect(function(input)
			if input.UserInputType == Enum.UserInputType.MouseButton1
				or input.UserInputType == Enum.UserInputType.Touch then
				release()
			end
		end)
	end

	local states = {} -- state -> EVERY layer of it: an icon and a frame each carry their own _hover
	for _, c in ipairs(btn:GetDescendants()) do
		local s = c:GetAttribute("FigmaState")
		if s == "hover" or s == "clicked" or s == "disabled" or s == "default" then
			local owned, n = true, c.Parent
			while n and n ~= btn do
				if n:IsA("GuiButton") then owned = false break end
				n = n.Parent
			end
			if owned then
				states[s] = states[s] or {}
				table.insert(states[s], c)
			end
		end
	end
	if next(states) then
		local function show(name)
			for s, list in pairs(states) do
				local on = (s == name) or (s == "default" and name == nil)
				for _, c in ipairs(list) do c.Visible = on end
			end
		end
		local function disabled()
			local ok, value = pcall(function() return btn.Interactable == false end)
			return (ok and value) or btn.Active == false
		end
		local function rest() show(disabled() and states.disabled and "disabled" or nil) end
		btn.MouseEnter:Connect(function() if not disabled() and states.hover then show("hover") end end)
		btn.MouseLeave:Connect(rest)
		btn.MouseButton1Down:Connect(function() if not disabled() and states.clicked then show("clicked") end end)
		btn.MouseButton1Up:Connect(function() if disabled() then rest() else show(states.hover and "hover" or nil) end end)
		btn:GetPropertyChangedSignal("Active"):Connect(rest)
		pcall(function() btn:GetPropertyChangedSignal("Interactable"):Connect(rest) end)
		rest()
		if states.hover or states.clicked then return end
	end

	if btn:GetAttribute("FigmaSmooth") then return end

	local targets = dimTargets(btn)
	if #targets == 0 then
		btn.AutoButtonColor = true
		return
	end
	btn.AutoButtonColor = false
	centreAnchor(btn)
	local hoverDim = btn:GetAttribute("HoverDim") or btn:GetAttribute("FigmaHoverDim") or HOVER
	local pressDim = btn:GetAttribute("PressDim") or btn:GetAttribute("FigmaPressDim") or PRESS
	local pressIn = btn:GetAttribute("PressScale") or btn:GetAttribute("FigmaSmoothPress") or 0.985
	local scale = fwChannel(btn, "k_press")
	local function to(k, s)
		for _, tg in ipairs(targets) do
			local c = tg.base
			tg.own = tg.own + 1
			local tw = TweenService:Create(tg.inst, TweenInfo.new(TIME), { [tg.prop] = Color3.new(c.R * k, c.G * k, c.B * k) })
			tw.Completed:Once(function()
				if tg.own > 0 then tg.own = tg.own - 1 end
			end)
			tw:Play()
		end
		TweenService:Create(scale, TweenInfo.new(TIME), { Value = s }):Play()
	end
	btn.MouseEnter:Connect(function() to(hoverDim, 1) end)
	btn.MouseLeave:Connect(function() to(1, 1) end)
	btn.MouseButton1Down:Connect(function() to(pressDim, pressIn) end)
	btn.MouseButton1Up:Connect(function() to(hoverDim, 1) end)
end

local function onScrollMoved(btn, fn)
	local sf = btn:FindFirstAncestorWhichIsA("ScrollingFrame")
	if not sf then return end
	sf:GetPropertyChangedSignal("CanvasPosition"):Connect(fn)
end
local function laidOutBy(btn)
	local p = btn.Parent
	if not p then return false end
	return p:FindFirstChildWhichIsA("UIGridLayout") ~= nil
		or p:FindFirstChildWhichIsA("UIListLayout") ~= nil
		or p:FindFirstChildWhichIsA("UITableLayout") ~= nil
		or p:FindFirstChildWhichIsA("UIPageLayout") ~= nil
end
local function slotFor(btn)
	if not laidOutBy(btn) then return end
	local slot = Instance.new("Frame")
	slot.Name = btn.Name .. "_LiftSlot"
	slot:SetAttribute("FW_LiftSlot", true)
	slot.BackgroundTransparency = 1
	slot.BorderSizePixel = 0
	slot.Size = btn.Size
	slot.Position = btn.Position
	slot.AnchorPoint = btn.AnchorPoint
	slot.LayoutOrder = btn.LayoutOrder
	slot.ZIndex = btn.ZIndex
	slot.Visible = btn.Visible
	slot.Parent = btn.Parent
	btn.AnchorPoint = Vector2.new(0, 0)
	btn.Position = UDim2.fromScale(0, 0)
	btn.Size = UDim2.fromScale(1, 1)
	btn.Parent = slot
	centreAnchor(btn)
end
local function cardAround(el)
	local n = el.Parent
	while n and n ~= gui do
		if n:IsA("GuiButton") then return n end
		n = n.Parent
	end
	return nil
end

local function wireSquish(btn)
	if not btn:GetAttribute("FigmaSquish") then return end
	if btn:GetAttribute("FW_Squish") then return end
	btn:SetAttribute("FW_Squish", true)
	slotFor(btn)
	centreAnchor(btn)
	local base = nil
	local tw = nil
	local function squash(on)
		if base == nil then base = btn.Size end
		local amp = (btn:GetAttribute("SquishAmp") or btn:GetAttribute("FigmaSquishAmp") or 10) / 100
		local t = btn:GetAttribute("SquishTime") or btn:GetAttribute("FigmaSquishTime") or 0.18
		if tw then tw:Cancel() end
		local target = on
			and UDim2.new(base.X.Scale * (1 + amp), base.X.Offset * (1 + amp), base.Y.Scale * (1 - amp), base.Y.Offset * (1 - amp))
			or base
		tw = TweenService:Create(btn, TweenInfo.new(on and t / 3 or t, Enum.EasingStyle.Back, Enum.EasingDirection.Out), { Size = target })
		tw:Play()
	end
	btn.MouseButton1Down:Connect(function() squash(true) end)
	btn.MouseButton1Up:Connect(function() squash(false) end)
	btn.MouseLeave:Connect(function() if base and btn.Size ~= base then squash(false) end end)
end

local function wireRipple(btn)
	if not btn:GetAttribute("FigmaRipple") then return end
	if btn:GetAttribute("FW_Ripple") then return end
	btn:SetAttribute("FW_Ripple", true)
	btn.InputBegan:Connect(function(input)
		if input.UserInputType ~= Enum.UserInputType.MouseButton1 and input.UserInputType ~= Enum.UserInputType.Touch then return end
		local host = Instance.new("Frame")
		host.BackgroundTransparency = 1
		host.Size = UDim2.fromScale(1, 1)
		host.ClipsDescendants = true
		host:SetAttribute("FW_Owned", true)
		local corner = btn:FindFirstChildWhichIsA("UICorner")
		if corner then corner:Clone().Parent = host end
		local top = btn.ZIndex -- above the button's own content, or the wash hides under it
		for _, d in ipairs(btn:GetChildren()) do
			if d:IsA("GuiObject") and d.ZIndex > top then top = d.ZIndex end
		end
		host.ZIndex = top + 1
		host.Parent = btn
		local c = btn:GetAttribute("RippleColor") or btn:GetAttribute("FigmaRippleColor") or 16777215
		local op = btn:GetAttribute("RippleOp") or btn:GetAttribute("FigmaRippleOp") or 0.4
		local t = btn:GetAttribute("RippleTime") or btn:GetAttribute("FigmaRippleTime") or 0.45
		local dot = Instance.new("Frame")
		dot.AnchorPoint = Vector2.new(0.5, 0.5)
		dot.BorderSizePixel = 0
		dot.BackgroundColor3 = Color3.fromRGB(math.floor(c / 65536) % 256, math.floor(c / 256) % 256, c % 256)
		dot.BackgroundTransparency = 1 - op
		dot.Position = UDim2.fromOffset(input.Position.X - btn.AbsolutePosition.X, input.Position.Y - btn.AbsolutePosition.Y)
		dot.Size = UDim2.fromOffset(0, 0)
		local round = Instance.new("UICorner")
		round.CornerRadius = UDim.new(1, 0)
		round.Parent = dot
		dot.Parent = host
		local sz = btn.AbsoluteSize -- reach the farthest corner from the touch, no further
		local px = input.Position.X - btn.AbsolutePosition.X
		local py = input.Position.Y - btn.AbsolutePosition.Y
		local far = math.sqrt(math.max(px, sz.X - px) ^ 2 + math.max(py, sz.Y - py) ^ 2)
		local m = far * 2 -- diameter
		dot.ZIndex = host.ZIndex
		TweenService:Create(dot, TweenInfo.new(t, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
			{ Size = UDim2.fromOffset(m, m) }):Play()
		TweenService:Create(dot, TweenInfo.new(t * 0.85, Enum.EasingStyle.Quad, Enum.EasingDirection.In), -- fades as it travels
			{ BackgroundTransparency = 1 }):Play()
		task.delay(t + 0.1, function() host:Destroy() end)
	end)
end

local function wireLean(el)
	if not el:GetAttribute("FigmaLean") then return end
	if el:GetAttribute("FW_Lean") then return end
	el:SetAttribute("FW_Lean", true)
	local card = cardAround(el)
	if not card then return end
	local knob = Instance.new("NumberValue") -- rotation goes through the compositor
	knob.Name = "FW_LeanKnob"
	knob:SetAttribute("FW_Owned", true)
	knob.Parent = el
	knob.Changed:Connect(function() fwRotSet(el, "r_hover", knob.Value) end)
	local function lean(on)
		local a = el:GetAttribute("LeanAngle")
		if type(a) ~= "number" then a = el:GetAttribute("FigmaLeanAngle") end
		if type(a) ~= "number" then a = LEAN_ANGLE end
		local t = el:GetAttribute("LeanTime")
		if type(t) ~= "number" then t = el:GetAttribute("FigmaLeanTime") end
		if type(t) ~= "number" then t = LEAN_TIME end
		TweenService:Create(knob, TweenInfo.new(t, Enum.EasingStyle.Back, Enum.EasingDirection.Out),
			{ Value = on and a or 0 }):Play()
	end
	local hovered = false
	card.MouseEnter:Connect(function() hovered = true; lean(true) end)
	card.MouseLeave:Connect(function() hovered = false; lean(false) end)
	onScrollMoved(el, function()
		if hovered then hovered = false; lean(false) end
	end)
end

local COLOR_PROP = { -- what paints each class (same rule as the Color runtime)
	Frame = "BackgroundColor3", ScrollingFrame = "BackgroundColor3", CanvasGroup = "BackgroundColor3",
	ImageLabel = "ImageColor3", ImageButton = "ImageColor3",
	TextLabel = "TextColor3", TextButton = "TextColor3", TextBox = "TextColor3",
}
local function hexColor(n)
	if type(n) ~= "number" or n < 0 then return nil end
	return Color3.fromRGB(math.floor(n / 65536) % 256, math.floor(n / 256) % 256, n % 256)
end
local function hoverCoat(el, c1, c2, angle) -- a copy of the layer that carries the gradient and fades over the original
	local coat = el:FindFirstChild("FW_HoverCoat")
	if coat then return coat end
	local fadeProp = "BackgroundTransparency"
	if (el:IsA("TextLabel") or el:IsA("TextButton") or el:IsA("TextBox")) and el.Text ~= "" then
		coat = Instance.new("TextLabel")
		coat.Text = el.Text
		coat.RichText = el.RichText == true
		coat.FontFace = el.FontFace
		coat.TextScaled = el.TextScaled == true
		coat.TextSize = el.TextSize
		coat.TextWrapped = el.TextWrapped == true
		coat.LineHeight = el.LineHeight
		coat.TextXAlignment = el.TextXAlignment
		coat.TextYAlignment = el.TextYAlignment
		coat.TextColor3 = Color3.new(1, 1, 1)
		coat.TextStrokeTransparency = 1
		coat.BackgroundTransparency = 1
		fadeProp = "TextTransparency"
	elseif el:IsA("ImageLabel") or el:IsA("ImageButton") then
		coat = Instance.new("ImageLabel")
		coat.Image = el.Image
		coat.ImageColor3 = Color3.new(1, 1, 1)
		coat.ScaleType = el.ScaleType
		coat.SliceCenter = el.SliceCenter
		coat.SliceScale = el.SliceScale
		coat.TileSize = el.TileSize
		coat.ImageRectOffset = el.ImageRectOffset
		coat.ImageRectSize = el.ImageRectSize
		coat.BackgroundTransparency = 1
		fadeProp = "ImageTransparency"
	else
		coat = Instance.new("Frame")
		coat.BackgroundColor3 = Color3.new(1, 1, 1)
		local corner = el:FindFirstChildOfClass("UICorner")
		if corner then corner:Clone().Parent = coat end
	end
	coat.Name = "FW_HoverCoat"
	coat[fadeProp] = 1
	coat.Size = UDim2.fromScale(1, 1)
	coat.ZIndex = el.ZIndex + 1
	coat:SetAttribute("FW_Owned", true)
	coat:SetAttribute("FW_FadeProp", fadeProp)
	local g = Instance.new("UIGradient")
	g.Color = ColorSequence.new(c1, c2)
	g.Rotation = angle
	g:SetAttribute("FW_Owned", true)
	g.Parent = coat
	coat.Parent = el
	if fadeProp == "TextTransparency" then -- the text scaler resizes the label later: the copy follows it
		for _, prop in ipairs({ "Text", "TextSize", "TextScaled" }) do
			el:GetPropertyChangedSignal(prop):Connect(function() coat[prop] = el[prop] end)
		end
	end
	return coat
end
local function wireHoverColor(el) -- _color inside a button: the picked colour is the HOVER colour, rest is as drawn
	if not el:GetAttribute("FigmaColor") then return end
	if el:GetAttribute("FW_HoverColor") then return end
	local card = el:IsA("GuiButton") and el or cardAround(el)
	if not card then return end
	local prop = COLOR_PROP[el.ClassName]
	if prop == "TextColor3" then
		local ok, txt = pcall(function() return el.Text end)
		if ok and txt == "" then prop = "BackgroundColor3" end -- a button shell holds no text: its fill IS its colour
	end
	if not prop then return end
	local function hoverColor()
		local c = el:GetAttribute("HoverColor")
		if typeof(c) == "Color3" then return c end
		return hexColor(el:GetAttribute("FigmaColorPick"))
	end
	local function secondColor()
		local c = el:GetAttribute("HoverColor2")
		if typeof(c) == "Color3" then return c end
		return hexColor(el:GetAttribute("FigmaColorPick2"))
	end
	if not hoverColor() then return end
	el:SetAttribute("FW_HoverColor", true)
	local rest = el[prop] -- the design's colour, read BEFORE any hover dim has touched the layer
	el:GetAttributeChangedSignal("Color"):Connect(function() -- code repainted the slot: that is the rest colour now
		local c = el:GetAttribute("Color")
		if typeof(c) == "Color3" then rest = c end
	end)
	local function secs(on)
		local t = el:GetAttribute(on and "ColorIn" or "ColorOut")
		if type(t) ~= "number" then t = el:GetAttribute(on and "FigmaColorIn" or "FigmaColorOut") end
		if type(t) ~= "number" then t = on and LEAN_TIME or 0.25 end -- leaving is slower than arriving, like a real glow cooling
		return math.max(0, t)
	end
	local function paint(on)
		local info = TweenInfo.new(secs(on), Enum.EasingStyle.Quad, Enum.EasingDirection.Out)
		local c1, c2 = hoverColor(), secondColor()
		if c2 then -- a gradient: a copy of the layer carrying it fades over the original
			local angle = el:GetAttribute("HoverAngle")
			if type(angle) ~= "number" then angle = el:GetAttribute("FigmaColorAngle") or 0 end
			local coat = hoverCoat(el, c1, c2, angle)
			local g = coat:FindFirstChildOfClass("UIGradient")
			if g then g.Color = ColorSequence.new(c1, c2); g.Rotation = angle end
			TweenService:Create(coat, info, { [coat:GetAttribute("FW_FadeProp")] = on and 0 or 1 }):Play()
			return
		end
		local goal = on and c1 or rest
		TweenService:Create(el, info, { [prop] = goal }):Play()
	end
	local hovered = false
	card.MouseEnter:Connect(function() hovered = true; paint(true) end)
	card.MouseLeave:Connect(function() hovered = false; paint(false) end)
	onScrollMoved(el, function()
		if hovered then hovered = false; paint(false) end
	end)
end

local function wireTurn(btn)
	if not btn:GetAttribute("FigmaTurn") then return end
	if btn:GetAttribute("FW_Turn") then return end -- DescendantAdded re-fires on every reparent
	btn:SetAttribute("FW_Turn", true)
	slotFor(btn)
	local knob = Instance.new("NumberValue") -- rotation goes through the compositor
	knob.Name = "FW_TurnKnob"
	knob:SetAttribute("FW_Owned", true)
	knob.Parent = btn
	knob.Changed:Connect(function() fwRotSet(btn, "r_hover", knob.Value) end)
	local function turn(on)
		local a = btn:GetAttribute("TurnAngle")
		if type(a) ~= "number" then a = btn:GetAttribute("FigmaTurnAngle") end
		if type(a) ~= "number" then a = TURN_ANGLE end
		local t = btn:GetAttribute("TurnTime")
		if type(t) ~= "number" then t = btn:GetAttribute("FigmaTurnTime") end
		if type(t) ~= "number" then t = TURN_TIME end
		TweenService:Create(knob, TweenInfo.new(t, Enum.EasingStyle.Back, Enum.EasingDirection.Out),
			{ Value = on and a or 0 }):Play()
	end
	local hovered = false
	btn.MouseEnter:Connect(function() hovered = true; turn(true) end)
	btn.MouseLeave:Connect(function() hovered = false; turn(false) end)
	onScrollMoved(btn, function()
		if hovered then hovered = false; turn(false) end
	end)
end

local function wireLift(btn)
	if not btn:GetAttribute("FigmaUp") then return end
	if btn:GetAttribute("FW_Lift") then return end
	btn:SetAttribute("FW_Lift", true)
	slotFor(btn)
	local base = nil
	local function px()
		local r = gui:FindFirstChildWhichIsA("GuiObject")
		if not r then
			for _, v in ipairs(gui:GetChildren()) do
				if v:IsA("BillboardGui") then -- clickable _billboard: kept inside this ScreenGui
					r = v:FindFirstChildWhichIsA("GuiObject")
					break
				end
				if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
					r = v.Value:FindFirstChildWhichIsA("GuiObject")
					break
				end
			end
		end
		local dh = gui:GetAttribute("BB_DesignH")
		if r and type(dh) == "number" and dh > 0 and r.AbsoluteSize.Y > 1 then return r.AbsoluteSize.Y / dh end
		return 1
	end
	local function lift(on)
		local d = btn:GetAttribute("UpDist")
		if type(d) ~= "number" then d = btn:GetAttribute("FigmaUpDist") end
		if type(d) ~= "number" then d = UP_DIST end
		local t = btn:GetAttribute("UpTime")
		if type(t) ~= "number" then t = btn:GetAttribute("FigmaUpTime") end
		if type(t) ~= "number" then t = UP_TIME end
		local info = TweenInfo.new(t, Enum.EasingStyle.Quad, Enum.EasingDirection.Out)
		if not base then base = btn.Position end
		local goal = on and (base + UDim2.fromOffset(0, -d * px())) or base
		TweenService:Create(btn, info, { Position = goal }):Play()
	end
	local raised = false
	btn.MouseEnter:Connect(function() raised = true; lift(true) end)
	btn.MouseLeave:Connect(function() raised = false; lift(false) end)
	if btn:IsA("GuiButton") then
		btn.MouseButton1Up:Connect(function() raised = true; lift(true) end)
	end
	onScrollMoved(btn, function()
		if raised then raised = false; lift(false) end
	end)
end

local function scan(inst)
	if (inst:IsA("TextButton") or inst:IsA("ImageButton")) and inst:GetAttribute("FW_Owned") == true then
		wire(inst)
		wireLift(inst)
		wireTurn(inst)
		wireSquish(inst)
		wireRipple(inst)
	elseif inst:IsA("GuiObject") then
		wireLift(inst) -- hover effects need no button: _scroll/_canvas win the class
		wireTurn(inst)
	end
	if inst:IsA("GuiObject") then wireLean(inst); wireHoverColor(inst) end
end
scan(root)
for _, d in ipairs(root:GetDescendants()) do scan(d) end
root.DescendantAdded:Connect(scan)
]]
	stampRuntime(fx)
	fx:SetAttribute("FWv", 35)
	fx.Parent = screen
	end

	do
		dropIfOurs(screen, "FramewispCard3D", 13)
	end
	if has3D and not screen:FindFirstChild("FramewispCard3D") then
	-- Handoff uses the exact resting rectangle. Mid-swing Size.Y includes
	-- scale*cos(pitch), Position includes the bob, and Back may overshoot 1.
	-- Dividing both axes by one scale cannot recover that original rectangle.
	local card3d = Instance.new("LocalScript")
	card3d.Name = "FramewispCard3D"
	card3d.Source = [==[
-- Framewisp: _3D / _tilt cards — real perspective, not a fake skew.
-- _tilt is the POSE the card stands in: turn left/right, look up/down.
-- _3D adds the tilt toward the cursor.
-- On the same layer the cursor tilt swings AROUND the pose instead of around zero.
-- The card is re-hosted on an invisible part in front of the camera with a
-- SurfaceGui (AlwaysOnTop), so it renders with real 3D perspective while every
-- button, state and _smooth effect inside keeps working. Play-mode only; the
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")

local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end
local player = Players.LocalPlayer
if not player then return end
local playerGui = player:FindFirstChildOfClass("PlayerGui")
if not playerGui then return end

-- ========================== tune the feel here ==========================
-- MAX_TILT — how far the card leans toward the cursor, in degrees.
--   3 = subtle, premium   ·   8 = default, lively   ·   15 = showy
--   25+ = motion-sickness territory, you were warned
-- SMOOTH — how fast the tilt follows the cursor (per-second rate).
--   4 = floaty, trails behind   ·   10 = default   ·   20 = near-instant
-- DIST — camera-to-card distance in studs; closer = stronger perspective
--   at the same tilt.   1 = dramatic   ·   2 = default   ·   4 = flat-ish
-- SWAY — idle sway on touch devices (no cursor there), in degrees.
--   0 = off   ·   2 = default breathing   ·   5 = noticeable rocking
-- ========================================================================
local MAX_TILT = 8
local SMOOTH = 10
local DIST = 2
local SWAY = 2

local rig = workspace:FindFirstChild("FramewispCards3D")
if not rig then
	rig = Instance.new("Folder")
	rig.Name = "FramewispCards3D"
	rig.Parent = workspace
end

local cards = {}
local function paints(e) -- does this layer put pixels on screen by itself?
	if not e:IsA("GuiObject") or not e.Visible then return false end
	if e.BackgroundTransparency < 0.99 then return true end
	if (e:IsA("ImageLabel") or e:IsA("ImageButton")) and e.Image ~= "" and e.ImageTransparency < 0.99 then return true end
	if (e:IsA("TextLabel") or e:IsA("TextButton") or e:IsA("TextBox")) and e.Text ~= "" and e.TextTransparency < 0.99 then return true end
	local st = e:FindFirstChildOfClass("UIStroke")
	return st ~= nil and st.Transparency < 0.99
end
local function overlaps(a, b)
	local ap, as, bp, bs = a.AbsolutePosition, a.AbsoluteSize, b.AbsolutePosition, b.AbsoluteSize
	return ap.X < bp.X + bs.X and ap.X + as.X > bp.X and ap.Y < bp.Y + bs.Y and ap.Y + as.Y > bp.Y
end
local function branchUnder(a, n) -- the child of a on the way down to n; nil when n is a itself
	while n and n.Parent ~= a do n = n.Parent end
	return n
end
local function beneath(e, card, a) -- e is drawn before the card, seen from their common ancestor a
	local eb, cb = branchUnder(a, e), branchUnder(a, card)
	if eb == nil then return true end -- e IS the ancestor: its own paint lies under everything in it
	if eb == cb then return false end -- inside the card's own branch: not a cover
	if eb.ZIndex ~= cb.ZIndex then return eb.ZIndex < cb.ZIndex end
	for _, k in ipairs(a:GetChildren()) do
		if k == eb then return true end
		if k == cb then return false end
	end
	return false
end
local function commonAncestor(e, card)
	local seen = {}
	local n = card.Parent
	while n do seen[n] = true; n = n.Parent end
	n = e
	while n and not seen[n] do n = n.Parent end
	return n
end
local function firstHost(card) -- the smallest ancestor holding every painted layer under the card
	local host, covers, name = nil, 0, ""
	for _, r in ipairs(fwRoots()) do
		for _, e in ipairs(r:GetDescendants()) do
			if e ~= card and paints(e) and not e:IsDescendantOf(card) and overlaps(e, card) then
				local a = commonAncestor(e, card)
				if a and a:IsA("GuiObject") and beneath(e, card, a) then
					covers, name = covers + 1, e.Name
					if not host or host:IsDescendantOf(a) then host = a end
				end
			end
		end
	end
	return host, covers, name
end
local function hostFor(card) -- climb: whatever covers the host is covered by ITS container, up to the design root
	local host, covers, name = firstHost(card)
	local h = host
	while h do
		local up = firstHost(h)
		if not up or up == h then break end
		h = up
	end
	return h, covers, name
end
local attach
attach = function(card, asHost)
	if card:GetAttribute("FW_3DHosted") then return true end
	for _, d in ipairs(card:GetDescendants()) do
		if d:IsA("CanvasGroup") then
			if not asHost then warn("[Framewisp] _3D: '" .. card.Name .. "' contains a CanvasGroup, which SurfaceGuis render unreliably — the card stays flat.") end
			return true
		end
	end
	local px = card.AbsoluteSize
	if px.X < 1 or px.Y < 1 then return false end -- not laid out yet: the caller retries
	if not asHost then
		local host, covers, name = hostFor(card) -- a ScreenGui draws over the world: what lies UNDER the card would cover it
		if host then -- so the container holding the card and those layers leaves the screen too: flat, zero tilt, one surface behind the card
			if not attach(host, true) then return false end -- the host is not laid out yet either
			if not host:GetAttribute("FW_3DHosted") and not card:GetAttribute("FW_3DLayerSaid") then
				card:SetAttribute("FW_3DLayerSaid", true)
				warn(("[Framewisp] _3d: %q renders in the world so it can have real perspective, and a ScreenGui always draws over that. %d layer(s) behind it (%s) will cover it in game. Framewisp would draw %q as a flat surface behind the card, but it holds a CanvasGroup, which a surface cannot render — move the tag onto the group that holds the card and its backdrop, or take the CanvasGroup out.")
					:format(card.Name, covers, name, host.Name))
			end
		end
	end

	local slot = Instance.new("Frame")
	slot.Name = card.Name .. "_3DSlot"
	slot.BackgroundTransparency = 1
	local restSize = card:GetAttribute("FW_EntrSize0") -- resting geometry, without scale, pitch or bob
	local restPos = card:GetAttribute("FW_EntrPos0")
	local ek = card:GetAttribute("FW_EntrK") -- an entrance mid-flight has the card scaled DOWN; the slot must hold the full size
	if typeof(restSize) == "UDim2" then
		slot.Size = restSize
	elseif type(ek) == "number" and ek > 0.05 and ek < 1 then
		slot.Size = UDim2.new(card.Size.X.Scale / ek, card.Size.X.Offset / ek, card.Size.Y.Scale / ek, card.Size.Y.Offset / ek)
	else
		slot.Size = card.Size
	end
	slot.Position = typeof(restPos) == "UDim2" and restPos or card.Position
	slot.AnchorPoint = card.AnchorPoint
	slot.LayoutOrder = card.LayoutOrder
	slot.ZIndex = card.ZIndex -- holds the card's place in the sibling order
	slot.Parent = card.Parent

	local part = Instance.new("Part")
	part.Name = "Card_" .. card.Name
	part.Anchored = true
	part.CanCollide = false
	part.CanTouch = false
	part.CastShadow = false
	part.CanQuery = true -- SurfaceGui button input rides on this
	part.Transparency = 1
	part.Size = Vector3.new(1, 1, 0.001)
	part.Parent = rig

	local sg = Instance.new("SurfaceGui")
	sg.Name = "FramewispCard3D_" .. card.Name
	sg.ResetOnSpawn = false
	sg.AlwaysOnTop = true -- over world geometry, ScreenGui-exact colours, sharp text
	sg.Face = Enum.NormalId.Back -- the face that looks at the camera
	sg.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize
	local SS = 1 -- 1:1 with the screen: the size must be right first, smoothness second
	sg.CanvasSize = Vector2.new(px.X * SS, px.Y * SS)
	sg.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	sg.ZOffset = #cards -- stack multiple cards without z-fighting
	sg.Adornee = part
	sg.Parent = playerGui -- input only works for PlayerGui descendants

	card.AnchorPoint = Vector2.new(0.5, 0.5)
	card.Position = UDim2.fromScale(0.5, 0.5)
	card.Size = UDim2.fromScale(1, 1)
	card:SetAttribute("FW_EntrK", nil) -- the normalisation above already removed the entrance scale
	card:SetAttribute("FW_EntrSize0", nil)
	card:SetAttribute("FW_EntrPos0", nil)
	card.Parent = sg
	local ov = Instance.new("ObjectValue") -- the card left the screen: every other runtime scans fwRoots(), so it must find it here
	ov.Name = "FW_ExtraRoot"
	ov.Value = sg
	ov.Parent = gui

	local tiltMax = card:GetAttribute("TiltMax") or card:GetAttribute("FigmaTiltMax")
	local persp = card:GetAttribute("TiltPersp") or card:GetAttribute("FigmaTiltPersp") -- camera distance: closer = stronger
	card:SetAttribute("FW_3DHosted", true) -- the juice runtime rocks THIS card in real 3D
	local host = nil -- the slot sits inside a hosted container's surface: its pixels are canvas pixels
	local n = slot.Parent
	while n and n ~= playerGui and n ~= gui do
		if n:IsA("SurfaceGui") then
			for _, h in ipairs(cards) do if h.sg == n then host = h end end
			break
		end
		n = n.Parent
	end
	local scroller = nil -- the list it scrolls in: a world surface is not clipped by it
	if not asHost then
		local m = slot.Parent
		while m and m ~= gui and not m:IsA("LayerCollector") do
			if m:IsA("ScrollingFrame") then scroller = m break end
			m = m.Parent
		end
	end
	cards[#cards + 1] = {
		slot = slot, part = part, sg = sg, card = card, host = host, flat = asHost == true, tiltX = 0, tiltY = 0, tiltMax = tiltMax,
		scroller = scroller, inWorld = true,
		live = card:GetAttribute("Figma3D") ~= nil, -- only _3D reacts to the cursor
		baseX = card:GetAttribute("TiltX") or card:GetAttribute("FigmaTiltX") or 0,
		baseY = card:GetAttribute("TiltY") or card:GetAttribute("FigmaTiltY") or 0,
		dist = persp and math.clamp(8 / math.max(persp, 0.5), 0.3, 20) or DIST,
	}
	return true
end
local function tagged(d)
	return (d:GetAttribute("Figma3D") or d:GetAttribute("FigmaTilt") or d:GetAttribute("FigmaSwing")) and d:IsA("GuiObject") and not d:IsA("ScrollingFrame") -- only layers that MEANT to leave the plane
end
local function tryAttach(d, tries)
	if not d.Parent or attach(d) then return end
	if tries > 0 then task.delay(0.5, function() tryAttach(d, tries - 1) end) end -- a zero-size card is one still being laid out
end

task.wait(0.1)
for _, d in ipairs(fwAll()) do
	if tagged(d) then tryAttach(d, 4) end
end
for _, r in ipairs(fwRoots()) do -- a card that arrives later still gets its depth
	r.DescendantAdded:Connect(function(d) if tagged(d) then task.defer(tryAttach, d, 4) end end)
end
local function shown(slot) -- the slot holds the card's place in the screen; its visibility chain is the card's
	if not gui.Enabled then return false end
	local n = slot
	while n do
		if n == gui then return true end
		if n:IsA("GuiObject") and not n.Visible then return false end
		if n:IsA("SurfaceGui") then -- inside a hosted container: its chain continues from THAT slot
			local h = nil
			for _, c in ipairs(cards) do if c.sg == n then h = c end end
			if not h then return false end
			n = h.slot
		else
			n = n.Parent
		end
	end
	return false
end

local touchOnly = UserInputService.TouchEnabled and not UserInputService.MouseEnabled

local function windowFit(c, sp, rs) -- 1 = well inside the list, fading to 0 at its edge; -1 = over it; nil = no list
	local w = c.scroller
	if not w or not w.Parent then return nil end
	local wp = w.AbsolutePosition
	local ok, ws = pcall(function() return w.AbsoluteWindowSize end) -- the visible part, scrollbars excluded
	if not ok or ws == nil or type(ws.Y) ~= "number" then ws = w.AbsoluteSize end
	local dir = w.ScrollingDirection -- only the edges it scrolls across: cards touch a list's sides by design
	local okC, canvas = pcall(function() return w.AbsoluteCanvasSize end)
	local known = okC and canvas ~= nil and type(canvas.Y) == "number"
	local useY = dir ~= Enum.ScrollingDirection.X and (not known or canvas.Y > ws.Y + 1)
	local useX = dir ~= Enum.ScrollingDirection.Y and (not known or canvas.X > ws.X + 1)
	if not useX and not useY then return nil end -- nothing scrolls: nothing can cross an edge
	local d, span = math.huge, math.huge
	if useY then d = math.min(d, sp.Y - wp.Y, wp.Y + ws.Y - (sp.Y + rs.Y)); span = math.min(span, rs.Y) end
	if useX then d = math.min(d, sp.X - wp.X, wp.X + ws.X - (sp.X + rs.X)); span = math.min(span, rs.X) end
	if d < -0.5 then return -1 end
	local margin = math.max(12, 0.35 * span)
	return math.clamp(d / margin, 0, 1)
end
local function toWorld(c, yes) -- the card's AnchorPoint/Position/Size fill either parent the same way
	if c.inWorld == yes then return end
	c.inWorld = yes
	c.card.Parent = yes and c.sg or c.slot
	if not yes then c.tiltX, c.tiltY = 0, 0 end
end

local function step(dt)
	local cam = workspace.CurrentCamera -- re-grabbed: CurrentCamera can be replaced
	if not cam then return end
	local inset = GuiService:GetGuiInset()
	local vp = cam.ViewportSize
	if vp.Y <= 0 then return end
	local tanHalf = math.tan(math.rad(cam.FieldOfView) / 2)
	local mouse = UserInputService:GetMouseLocation() -- viewport space, like ViewportPointToRay
	local alpha = 1 - math.exp(-dt * SMOOTH)
	for i, c in ipairs(cards) do
		c.rp = nil
		if c.slot.Parent and (not c.host or c.host.rp) then -- a host is always earlier in the list: its rect is fresh
			local spp = (2 * c.dist * tanHalf) / vp.Y
			local rp = c.host and (c.host.rp + c.slot.AbsolutePosition) or (c.slot.AbsolutePosition + inset)
			c.rp = rp
			local rs = c.slot.AbsoluteSize
			c.sg:SetAttribute("FW_RectX", rp.X)
			c.sg:SetAttribute("FW_RectY", rp.Y)
			c.sg:SetAttribute("FW_RectW", rs.X)
			c.sg:SetAttribute("FW_RectH", rs.Y)
			local wantW = math.floor(rs.X + 0.5)
			local wantH = math.floor(rs.Y + 0.5)
			local cs = c.sg.CanvasSize
			if math.abs(cs.X - wantW) > 2 or math.abs(cs.Y - wantH) > 2 then
				c.sg.CanvasSize = Vector2.new(math.max(wantW, 8), math.max(wantH, 8))
			end
			local cx = rp.X + rs.X / 2
			local cy = rp.Y + rs.Y / 2
			local fit = windowFit(c, c.slot.AbsolutePosition, rs)
			if fit ~= nil then c.sg:SetAttribute("FW_TiltK", math.max(fit, 0)) end
			if fit == -1 then
				toWorld(c, false) -- over the edge: flat in its slot, clipped by the list
				if c.sg.Enabled ~= false then c.sg.Enabled = false end
				continue
			end
			toWorld(c, true)
			local k = fit or 1
			if c.live then -- a pose-only card just holds its angle: no cursor, no sway
				local tx, ty = 0, 0
				if touchOnly then
					local t = time()
					tx = math.sin(t * 0.9 + i) * SWAY
					ty = math.cos(t * 0.7 + i) * SWAY
				else
					local nx = (mouse.X - cx) / math.max(rs.X / 2, 1)
					local ny = (mouse.Y - cy) / math.max(rs.Y / 2, 1)
					if math.abs(nx) <= 1 and math.abs(ny) <= 1 then
						local mt = c.tiltMax or MAX_TILT
						tx = -ny * mt
						ty = nx * mt
					end
				end
				c.tiltX = c.tiltX + (tx - c.tiltX) * alpha
				c.tiltY = c.tiltY + (ty - c.tiltY) * alpha
			end
			local hs = (c.card and c.card:GetAttribute("FW_HostScale")) or 1 -- a 3D quad has no pixel grid
			local sz = Vector3.new(math.max(rs.X * spp * hs, 0.001), math.max(rs.Y * spp * hs, 0.001), 0.001)
			local offX = (cx - vp.X / 2) * spp
			local offY = -(cy - vp.Y / 2) * spp -- screen Y is down, camera Y is up
			c.part.Size = sz
			c.part.CFrame = cam.CFrame
				* CFrame.new(offX, offY, -(c.dist + sz.Z / 2))
				* CFrame.Angles(math.rad(-(c.baseX + c.tiltX + (c.card and c.card:GetAttribute("FW_SwingPitch") or 0)) * k),
					math.rad((c.baseY + c.tiltY) * k), 0) -- -X: CSS and Roblox pitch opposite ways; k fades it at a list's edge
			local faces = (-c.part.CFrame.LookVector):Dot(cam.CFrame.Position - c.part.Position) > 0
			local on = faces and shown(c.slot) -- a closed panel or a disabled screen hides its world cards too
			if c.sg.Enabled ~= on then c.sg.Enabled = on end
		end
	end
end
RunService:BindToRenderStep("FramewispCard3D", Enum.RenderPriority.Camera.Value + 1, step)
]==]
	stampRuntime(card3d)
	card3d:SetAttribute("FWv", 13)
	card3d.Parent = screen
	end

	do
		dropIfOurs(screen, "FramewispShine", 11)
	end
	if hasShiny and not screen:FindFirstChild("FramewispShine") then
	local shine = Instance.new("LocalScript")
	shine.Name = "FramewispShine"
	shine.Source = [==[
-- Framewisp: _shiny and _glint — your drawn shines in motion.
-- _shiny: sweeps across its parent in an endless loop, starting where you
--         placed it; after the whole formation leaves the right edge it
--         re-enters from the left.
-- ShineMode: 0 sweep (default), 1 seamless formation conveyor; cooldown is sweep only.
-- ShineDirection is conveyor only: 0 right, 90 down, 180 left, -90/270 up.
-- Speed is parent projected spans/sec: widths for horizontal, heights for vertical.
-- ShineFade: stationary upper fade height (0..1, default0), conveyor only.
-- ShineFadeStrength (0..1) and ShineFadeCurve (.25..4) shape the fade.
-- ShineOpacity (0..1) affects only this formation via a dedicated 2D group.
-- ShineWidth (.25..2) scales authored sweep width; cleanup restores its size.
-- Conveyor repeats your existing local art, capped at 64 copies/512 descendants.
-- Tiny/complex formations exceeding that budget use sweep with a warning.
-- Hidden parents pause; FW_ReduceMotion restores authored positions. Cleanup
-- restores original visibility/position and clipping owned by this runtime.
local RunService = game:GetService("RunService")
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end

-- ========================== tune the feel here ==========================
-- SPEED — _shiny travel speed, in parent-widths per second.
--   0.4 = slow, luxurious   ·   1.2 = default   ·   3 = fast flicker
-- COOLDOWN — pause between _shiny sweeps, in seconds.
--   0 = continuous conveyor   ·   2 = default glint   ·   6 = rare tease
-- GLINT_SPEED — _glint sweep speed on hover, in parent-widths per second.
--   1 = calm   ·   1.8 = default   ·   3 = snappy
-- ========================================================================
local SPEED = 1.2
local COOLDOWN = 2
local GLINT_SPEED = 1.8

local loops, glints = {}, {}
local hooks, clips = {}, {}
local MAX_COPIES, MAX_NODES = 64, 512
local copies, nodes, fadeGroups, stopped = 0, 0, 0, false
local function finite(n) return type(n) == "number" and n == n and math.abs(n) ~= math.huge end
local function number(el, key, fallback, lo, hi)
	local n = el:GetAttribute(key)
	if not finite(n) then n = el:GetAttribute("Figma" .. key) end
	return finite(n) and math.clamp(n, lo, hi) or fallback
end
local function visible(el)
	local p = el
	while p do
		if p:IsA("GuiObject") and not p.Visible then return false end
		if (p:IsA("ScreenGui") or p:IsA("SurfaceGui") or p:IsA("BillboardGui")) and not p.Enabled then return false end
		p = p.Parent
	end
	return true
end
local function reduced(el)
	local p = el
	while p do if p:GetAttribute("FW_ReduceMotion") == true then return true end;p = p.Parent end
	return gui:GetAttribute("FW_ReduceMotion") == true
end
local function clearCopies(g)
	for _, c in ipairs(g.repeats) do c.el:Destroy(); copies -= 1; nodes -= c.cost end
	table.clear(g.repeats);g.plan = nil
end
local function clearFade(g, deferred)
	local wrapper = g.fade
	if not wrapper then return end
	g.fade, g.fadeGradient, g.fadeValue, g.fadeStrength, g.fadeCurve, g.opacity = nil, nil, nil, nil, nil, nil
	fadeGroups -= 1
	g.mutating = true
	for _, it in ipairs(g.items) do
		if not it.leaving and not it.destroying and it.el.Parent == wrapper then it.el.Parent = g.parent end
	end
	if deferred then task.delay(0, function() wrapper:Destroy() end) else wrapper:Destroy() end
	g.mutating = false
end
local function restoreWidth(it)
	if it.width ~= nil and it.el.Parent then it.el.Size = it.size end
	it.width = nil
end
local function sweepWidth(g)
	local width = number(g.items[1].el, "ShineWidth", 1, .25, 2)
	for _, it in ipairs(g.items) do
		if it.width ~= width then
			it.width = width
			local s = it.size
			it.el.Size = UDim2.new(s.X.Scale * width, s.X.Offset * width, s.Y.Scale, s.Y.Offset)
			g.measured = false
		end
	end
end
local function restore(g)
	clearCopies(g)
	clearFade(g)
	for _, it in ipairs(g.items) do if it.el.Parent then restoreWidth(it);it.el.Position = it.position;it.el.Visible = it.visible end end
end
local function fadeAllowed(g)
	local p, screen = g.parent, nil
	while p do
		if p:IsA("SurfaceGui") or p:IsA("BillboardGui") or p:GetAttribute("Figma3D")
			or p:GetAttribute("FigmaTilt") or p:GetAttribute("FigmaSwing") then return false end
		if p:IsA("ScreenGui") then screen = p;break end
		p = p.Parent
	end
	if not screen or screen.ZIndexBehavior ~= Enum.ZIndexBehavior.Sibling then return false end
	if g.parent:FindFirstChildWhichIsA("UILayout") then return false end
	local z = g.items[1].el.ZIndex
	local owned = {}
	for _, it in ipairs(g.items) do
		if it.el.ZIndex ~= z then return false end
		owned[it.el] = true
	end
	for _, child in ipairs(g.parent:GetChildren()) do
		if child:IsA("GuiObject") and child.ZIndex == z and not owned[child] and child ~= g.fade
			and child:GetAttribute("FW_ShinyRepeat") ~= true then return false end
	end
	return true
end
local function configureFade(g, conveyorMode)
	local source = g.items[1].el
	local value = conveyorMode and number(source, "ShineFade", 0, 0, 1) or 0
	local strength = number(source, "ShineFadeStrength", 1, 0, 1)
	local curve = number(source, "ShineFadeCurve", 1, .25, 4)
	local opacity = number(source, "ShineOpacity", 1, 0, 1)
	if value < 1e-6 then value = 0 end
	if strength == 0 then value = 0 end
	if value <= 0 and opacity == 1 then
		if g.fade then clearCopies(g);clearFade(g) end
		return
	end
	if not fadeAllowed(g) or (not g.fade and fadeGroups >= 32) then
		if g.fade then clearCopies(g);clearFade(g) end
		if not g.fadeWarned then
			g.fadeWarned = true
			warn("[Framewisp] Shine fade/intensity needs a dedicated 2D viewport with ScreenGui Sibling stacking, no layout/3D tags and one effect ZIndex (max 32 masks); moving art is preserved without the group modifier.")
		end
		return
	end
	if not g.fade then
		clearCopies(g)
		local wrapper = Instance.new("CanvasGroup")
		wrapper.Name = "FW_ShinyFade";wrapper:SetAttribute("FW_Owned", true);wrapper:SetAttribute("FW_ShinyFade", true)
		wrapper.BackgroundTransparency = 1;wrapper.BorderSizePixel = 0
		wrapper.Size = UDim2.fromScale(1, 1);wrapper.Position = UDim2.fromScale(0, 0);wrapper.AnchorPoint = Vector2.new(0, 0)
		wrapper.ClipsDescendants = true;wrapper.GroupTransparency = 0;wrapper.GroupColor3 = Color3.new(1, 1, 1)
		wrapper.Active = false;wrapper.Selectable = false;wrapper.ZIndex = g.items[1].el.ZIndex;wrapper.LayoutOrder = g.items[1].el.LayoutOrder
		local gradient = Instance.new("UIGradient")
		gradient.Name = "FW_ShinyFadeGradient";gradient:SetAttribute("FW_Owned", true)
		gradient.Rotation = 90;gradient.Color = ColorSequence.new(Color3.new(1, 1, 1));gradient.Parent = wrapper
		g.fade, g.fadeGradient = wrapper, gradient;fadeGroups += 1
		g.mutating = true
		wrapper.Parent = g.parent
		for _, it in ipairs(g.items) do it.el.Parent = wrapper end
		g.mutating = false
	end
	g.fade.ZIndex, g.fade.LayoutOrder = g.items[1].el.ZIndex, g.items[1].el.LayoutOrder
	if g.opacity ~= opacity then g.fade.GroupTransparency = 1 - opacity;g.opacity = opacity end
	if g.fadeValue == value and g.fadeStrength == strength and g.fadeCurve == curve then return end
	local keys = {}
	if value == 0 then
		keys = { NumberSequenceKeypoint.new(0, 0), NumberSequenceKeypoint.new(1, 0) }
	else
		local divisions = curve == 1 and 4 or 8
		for i = 0, divisions do
			local u = i / divisions
			local smooth = u * u * (3 - 2 * u)
			keys[#keys + 1] = NumberSequenceKeypoint.new(value * u, strength * (1 - smooth ^ curve))
		end
		if value < 1 then keys[#keys + 1] = NumberSequenceKeypoint.new(1, 0) end
	end
	g.fadeGradient.Transparency = NumberSequence.new(keys)
	g.fadeValue, g.fadeStrength, g.fadeCurve = value, strength, curve
end
local function releaseClip(g)
	local c = clips[g.parent];if not c or g.released then return end
	g.released = true;c.refs -= 1
	if c.refs == 0 then
		if c.changed and not c.manual and g.parent.ClipsDescendants == true then g.parent.ClipsDescendants = c.prior end
		clips[g.parent] = nil
	end
end
local function remove(g, it, leaving)
	if it.removed then return end
	it.removed, it.leaving = true, leaving == true
	clearCopies(g)
	if g.fade and not it.leaving and not it.destroying and it.el.Parent == g.fade then
		g.mutating = true;it.el.Parent = g.parent;g.mutating = false
	end
	it.el.Position = it.position;it.el.Visible = it.visible
	restoreWidth(it)
	for i, item in ipairs(g.items) do if item == it then table.remove(g.items, i);break end end
	g.measured = false
	if #g.items == 0 then clearFade(g, leaving);releaseClip(g) end
end
local function collect(attr, store)
	for _, d in ipairs(fwAll()) do
		if d:GetAttribute(attr) and d:IsA("GuiObject") and d.Parent and d.Parent:IsA("GuiObject") then
			local parent = d.Parent
			local g = store[parent]
			if not g then
				g = { parent = parent, items = {}, off = 0, rest = 0, active = false,
					measured = false, minLeft = -2, maxRight = 2, pad = 0, repeats = {}, attr = attr }
				store[parent] = g
				local c = clips[parent]
				if not c then
					c = { prior = parent.ClipsDescendants, changed = parent.ClipsDescendants ~= true, refs = 0 };clips[parent] = c
					parent.ClipsDescendants = true
					hooks[#hooks + 1] = parent:GetPropertyChangedSignal("ClipsDescendants"):Connect(function() c.manual = true end)
				end
				c.refs += 1
				hooks[#hooks + 1] = parent:GetPropertyChangedSignal("AbsoluteSize"):Connect(function() g.measured = false end)
			end
			local it = { el = d, x0 = d.Position.X.Scale, ox = d.Position.X.Offset, position = d.Position, size = d.Size, visible = d.Visible }
			g.items[#g.items + 1] = it
			d.Visible = true
			local function changed()
				if stopped or g.mutating then return end
				local value = d:GetAttribute(attr)
				local moved = not d.Parent or (d.Parent ~= parent and d.Parent ~= g.fade)
				if not d.Parent or moved or value == nil or value == false or value == 0 then remove(g, it, moved) end
			end
			hooks[#hooks + 1] = d:GetAttributeChangedSignal(attr):Connect(changed)
			hooks[#hooks + 1] = d:GetPropertyChangedSignal("Parent"):Connect(changed)
			hooks[#hooks + 1] = d.Destroying:Connect(function() it.destroying = true;remove(g, it, true) end)
			for _, key in ipairs({ "Size", "AbsoluteSize", "Rotation", "AnchorPoint" }) do
				hooks[#hooks + 1] = d:GetPropertyChangedSignal(key):Connect(function() g.measured = false end)
			end
			g.speed = g.speed or d:GetAttribute("ShineSpeed") or d:GetAttribute("FigmaShineSpeed")
				or d:GetAttribute("GlintSpeed") or d:GetAttribute("FigmaGlintSpeed")
			g.cd = g.cd or d:GetAttribute("ShineCooldown") or d:GetAttribute("FigmaShineCooldown")
		end
	end
end
collect("FigmaShiny", loops)
collect("FigmaGlint", glints)

local function measure(g) -- a tilted streak spans w*cos + h*sin, well past Size.X.Scale
	local pw, ph = g.parent.AbsoluteSize.X, g.parent.AbsoluteSize.Y
	if pw <= 0 then return false end
	local minLeft, maxRight = math.huge, -math.huge
	for _, it in ipairs(g.items) do
		local d = it.el
		if d.Parent then
			local aw, ah = d.AbsoluteSize.X, d.AbsoluteSize.Y
			if aw <= 0 then aw = math.abs(d.Size.X.Scale) * pw + d.Size.X.Offset end
			if ah <= 0 then ah = math.abs(d.Size.Y.Scale) * ph + d.Size.Y.Offset end
			local r = math.rad(d.Rotation or 0)
			local st = d:FindFirstChildOfClass("UIStroke")
			local edge = (st and st.Enabled ~= false and st.Thickness or 0) -- a stroke paints outside the box
			local reach = (math.abs(aw * math.cos(r)) + math.abs(ah * math.sin(r))) / 2 + edge
			local centre = it.x0 + it.ox / pw + (0.5 - d.AnchorPoint.X) * (aw / pw)
			minLeft = math.min(minLeft, centre - reach / pw)
			maxRight = math.max(maxRight, centre + reach / pw)
		end
	end
	if maxRight == -math.huge then return false end
	g.minLeft, g.maxRight, g.pad, g.measured = minLeft, maxRight, 1 / pw, true -- pad: one pixel of daylight
	return true
end

local function place(g)
	for _, it in ipairs(g.items) do
		local el = it.el
		if el.Parent then
			el.Position = UDim2.new(it.x0 + g.off, it.ox, el.Position.Y.Scale, el.Position.Y.Offset)
		end
	end
end

local function park(g) -- the whole formation out on the left, tilt and stroke included
	if not g.measured then measure(g) end
	g.off = -(g.maxRight + g.pad)
end

local function conveyor(g, dt)
	local direction = number(g.items[1].el, "ShineDirection", 0, -360, 360) % 360
	local dx, dy = math.cos(math.rad(direction)), math.sin(math.rad(direction))
	if math.abs(dx) < 1e-10 then dx = 0 end
	if math.abs(dy) < 1e-10 then dy = 0 end
	local pw, ph = g.parent.AbsoluteSize.X, g.parent.AbsoluteSize.Y
	if pw <= 0 or ph <= 0 then return false end
	local viewport = math.abs(dx) * pw + math.abs(dy) * ph
	local origin = math.min(0, dx * pw) + math.min(0, dy * ph)
	local firstEdge, lastEdge = math.huge, -math.huge
	for _, it in ipairs(g.items) do
		local el = it.el
		local aw, ah = el.AbsoluteSize.X, el.AbsoluteSize.Y
		if aw <= 0 then aw = math.abs(el.Size.X.Scale) * pw + el.Size.X.Offset end
		if ah <= 0 then ah = math.abs(el.Size.Y.Scale) * ph + el.Size.Y.Offset end
		local r = math.rad(el.Rotation or 0)
		local stroke = el:FindFirstChildOfClass("UIStroke")
		local edge = stroke and stroke.Enabled ~= false and stroke.Thickness or 0
		local reach = (math.abs(dx * math.cos(r) + dy * math.sin(r)) * aw
			+ math.abs(-dx * math.sin(r) + dy * math.cos(r)) * ah) / 2 + edge
		local cx = it.x0 * pw + it.ox + (0.5 - el.AnchorPoint.X) * aw
		local cy = it.position.Y.Scale * ph + it.position.Y.Offset + (0.5 - el.AnchorPoint.Y) * ah
		local centre = dx * cx + dy * cy - origin
		firstEdge = math.min(firstEdge, (centre - reach) / viewport)
		lastEdge = math.max(lastEdge, (centre + reach) / viewport)
	end
	if g.direction ~= direction then clearCopies(g);g.phase = 0;g.direction = direction end
	local period = math.max(lastEdge - firstEdge, 1 / viewport)
	local tileCount = math.ceil(1 / period) + 3
	local cost, perTile = 0, #g.items
	for _, it in ipairs(g.items) do cost += 1 + #it.el:GetDescendants() end
	local requiredCopies, requiredNodes = tileCount * perTile, tileCount * cost
	if requiredCopies > MAX_COPIES or requiredNodes > MAX_NODES then
		clearCopies(g)
		if not g.warned then g.warned = true;warn("[Framewisp] _shiny conveyor formation exceeds 64 copies/512 descendants; using sweep. Widen or simplify the beam formation.") end
		return false
	end
	local ownCopies, ownNodes = #g.repeats, 0
	for _, c in ipairs(g.repeats) do ownNodes += c.cost end
	if copies - ownCopies + requiredCopies > MAX_COPIES or nodes - ownNodes + requiredNodes > MAX_NODES then
		clearCopies(g)
		if not g.warned then g.warned = true;warn("[Framewisp] _shiny conveyor shared copy budget reached; using sweep.") end
		return false
	end
	configureFade(g, true)
	local plan = tostring(tileCount) .. ":" .. tostring(perTile) .. ":" .. tostring(cost)
	if g.plan ~= plan then
		clearCopies(g)
		if copies + requiredCopies > MAX_COPIES or nodes + requiredNodes > MAX_NODES then
			if not g.warned then g.warned = true;warn("[Framewisp] _shiny conveyor shared copy budget reached; using sweep.") end
			return false
		end
		for tile = 1, tileCount do
			for _, it in ipairs(g.items) do
				local ok, clone = pcall(function() return it.el:Clone() end)
				if not ok or not clone then clearCopies(g);return false end
				for _, child in ipairs(clone:GetDescendants()) do
					local template = child:GetAttribute("FigmaFlowOverlay")
					if child.Parent and ((template ~= nil and template ~= false and template ~= 0 and child:IsA("GuiObject") and not child.Visible)
						or (child:GetAttribute("FW_Owned") == true and child:GetAttribute("FW_FlowOverlay") == true)) then child:Destroy() end
				end
				local all = clone:GetDescendants();all[#all + 1] = clone
				for _, child in ipairs(all) do
					if child:IsA("LuaSourceContainer") then child:Destroy()
					else
						for key in pairs(child:GetAttributes()) do if key:match("^Figma") and key ~= "FigmaGradient" then child:SetAttribute(key, nil) end end
						if child:IsA("GuiObject") then child.Active = false;child.Selectable = false end
					end
				end
				clone.Name = "FW_ShinyRepeat";clone:SetAttribute("FW_Owned", true);clone:SetAttribute("FW_ShinyRepeat", true)
				local n = 1 + #clone:GetDescendants();copies += 1;nodes += n
				g.repeats[#g.repeats + 1] = { el = clone, source = it, tile = tile, cost = n }
				clone.Parent = g.fade or g.parent
			end
		end
		g.plan = plan
	end
	g.phase = ((g.phase or 0) + number(g.items[1].el, "ShineSpeed", SPEED, 0, 60) * dt) % period
	local first = math.floor((-lastEdge - g.phase) / period)
	local sx, sy = dx * viewport / pw, dy * viewport / ph
	local function position(it, el, travel)
		el.Position = UDim2.new(it.x0 + travel * sx, it.ox, it.position.Y.Scale + travel * sy, it.position.Y.Offset)
		el.Visible = true
	end
	for _, it in ipairs(g.items) do
		position(it, it.el, g.phase)
	end
	for _, c in ipairs(g.repeats) do
		local index = first + c.tile - 1
		if index >= 0 then index += 1 end
		local it = c.source
		position(it, c.el, g.phase + index * period)
	end
	return true
end

local list = {}
for _, g in pairs(loops) do list[#list + 1] = g end
local glist = {}
for parent, g in pairs(glints) do
	park(g)
	place(g)
	glist[#glist + 1] = g
	hooks[#hooks + 1] = parent.MouseEnter:Connect(function()
		if stopped then return end
		if not g.active then
			park(g)
			g.active = true
		end
	end)
end
if #list == 0 and #glist == 0 then return end

hooks[#hooks + 1] = RunService.Heartbeat:Connect(function(dt)
	if stopped then return end
	for _, g in ipairs(list) do
		if #g.items == 0 then continue end
		if reduced(g.parent) then restore(g);g.reduced = true;continue end
		if not visible(g.parent) then for _, c in ipairs(g.repeats) do c.el.Visible = false end;continue end
		if g.reduced then g.reduced = false;for _, it in ipairs(g.items) do it.el.Visible = true end end
		if not g.measured and measure(g) and g.rest > 0 then park(g); place(g) end -- a resize moves "outside"
		if not g.measured then continue end
		local mode = math.floor(number(g.items[1].el, "ShineMode", 0, 0, 1) + .5)
		if mode == 1 then
			for _, it in ipairs(g.items) do restoreWidth(it) end
			if conveyor(g, finite(dt) and math.clamp(dt, 0, .25) or 0) then continue end
		end
		if #g.repeats > 0 then clearCopies(g) end
		sweepWidth(g)
		configureFade(g, false)
		if not g.measured and not measure(g) then continue end
		if g.direction ~= nil then
			for _, it in ipairs(g.items) do it.el.Position = it.position end
			g.direction = nil
		end
		if g.rest > 0 then
			g.rest = g.rest - dt
		else
			g.off = g.off + number(g.items[1].el, "ShineSpeed", SPEED, 0, 60) * dt
			if g.minLeft + g.off > 1 + g.pad then
				park(g)
				g.rest = number(g.items[1].el, "ShineCooldown", COOLDOWN, 0, 60)
			end
			place(g)
		end
	end
	for _, g in ipairs(glist) do
		if #g.items == 0 then continue end
		if reduced(g.parent) then restore(g);g.reduced = true;continue end
		if not visible(g.parent) then continue end
		if g.reduced then
			g.reduced = false;for _, it in ipairs(g.items) do it.el.Visible = true end
			park(g);place(g)
		end
		if not g.measured and measure(g) and not g.active then park(g); place(g) end
		if g.active then
			g.off = g.off + (g.speed or GLINT_SPEED) * dt
			if g.minLeft + g.off > 1 + g.pad then
				park(g)
				g.active = false
			end
			place(g)
		end
	end
end)
for _, root in ipairs(fwRoots()) do
	hooks[#hooks + 1] = root.DescendantRemoving:Connect(function(d)
		for _, store in ipairs({ loops, glints }) do
			for _, g in pairs(store) do
				if g.mutating then continue end
				if d == g.parent or d == g.fade then
					restore(g)
					for i = #g.items, 1, -1 do remove(g, g.items[i], true) end
				else
					for i = #g.items, 1, -1 do if g.items[i].el == d then remove(g, g.items[i], true) end end
				end
			end
		end
	end)
end
script.Destroying:Connect(function()
	stopped = true
	for _, hook in ipairs(hooks) do hook:Disconnect() end
	for _, store in ipairs({ loops, glints }) do for _, g in pairs(store) do restore(g);releaseClip(g) end end
end)
]==]
	stampRuntime(shine)
	shine:SetAttribute("FWv", 11)
	shine.Parent = screen
	end

	do
		dropIfOurs(screen, "FramewispSpin", 2)
		dropIfOurs(screen, "FramewispPrompt", 6)
		dropIfOurs(screen, "FramewispFlow", 14)
		dropIfOurs(screen, "FramewispStroke", 4)
		dropIfOurs(screen, "FramewispFall", 33)
		dropIfOurs(screen, "FramewispFocus", 2)
	end
	do
		dropIfOurs(screen, "FramewispFloat", 3)
		dropIfOurs(screen, "FramewispSelect", 4)
	end
	if hasFloat and not screen:FindFirstChild("FramewispFloat") then
	-- _float: a slow drift back and forth along ONE direction. The angle is a
	-- compass: 0 is up, 90 is right. Tuned in the plugin; per-element attributes
	-- win, a hand-typed Studio attribute wins over those.
	-- slotFor() inside this runtime is the same answer _up and _turn needed: a
	-- layout owns its cells' Position, so writing to it does nothing and the
	-- levitation looked broken inside any _grid or list ("Does anyone know why
	-- float isnt working"). The element gets its own slot and moves inside it.
	local flt = Instance.new("LocalScript")
	flt.Name = "FramewispFloat"
	flt.Source = [==[
-- Framewisp: _float — gentle levitation along one direction.
-- Safe to delete: the layout stays, only the drifting stops.
local RunService = game:GetService("RunService")
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end
local DIST, SPEED, ANGLE = 8, 0.6, 0

local function num(el, manual, auto, def)
	local v = el:GetAttribute(manual)
	if type(v) ~= "number" then v = el:GetAttribute(auto) end
	if type(v) ~= "number" then v = def end
	return v
end

local function laidOutBy(el)
	local p = el.Parent
	if not p then return false end
	return p:FindFirstChildWhichIsA("UIGridLayout") ~= nil
		or p:FindFirstChildWhichIsA("UIListLayout") ~= nil
		or p:FindFirstChildWhichIsA("UITableLayout") ~= nil
		or p:FindFirstChildWhichIsA("UIPageLayout") ~= nil
end

local function slotFor(el)
	if not laidOutBy(el) then return end
	local slot = Instance.new("Frame")
	slot.Name = el.Name .. "_FloatSlot"
	slot:SetAttribute("FW_Owned", true)
	slot.BackgroundTransparency = 1
	slot.BorderSizePixel = 0
	slot.Size = el.Size
	slot.Position = el.Position
	slot.AnchorPoint = el.AnchorPoint
	slot.LayoutOrder = el.LayoutOrder
	slot.ZIndex = el.ZIndex
	slot.Visible = el.Visible
	slot.Parent = el.Parent
	el.AnchorPoint = Vector2.new(0, 0)
	el.Position = UDim2.fromScale(0, 0)
	el.Size = UDim2.fromScale(1, 1)
	el.Parent = slot
end

local floaters = {}
for _, d in ipairs(fwAll()) do
	if d:GetAttribute("FigmaFloat") and d:IsA("GuiObject") then
		slotFor(d)
		floaters[#floaters + 1] = { el = d, base = nil, t = 0 }
	end
end
if #floaters == 0 then return end

local function pxScale()
	local root = gui:FindFirstChildWhichIsA("GuiObject")
	if not root then -- a billboard design lives one level deeper, or hangs off FW_ExtraRoot
		for _, v in ipairs(gui:GetChildren()) do
			if v:IsA("BillboardGui") then -- clickable _billboard: kept inside this ScreenGui
				root = v:FindFirstChildWhichIsA("GuiObject")
				break
			end
			if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
				root = v.Value:FindFirstChildWhichIsA("GuiObject")
				break
			end
		end
	end
	local designH = gui:GetAttribute("BB_DesignH")
	if root and type(designH) == "number" and designH > 0 and root.AbsoluteSize.Y > 1 then
		return root.AbsoluteSize.Y / designH
	end
	return 1
end

RunService.RenderStepped:Connect(function(dt)
	local k = pxScale()
	for _, f in ipairs(floaters) do
		local el = f.el
		if el.Parent then
			if not f.base then f.base = el.Position end
			local dist = num(el, "FloatDist", "FigmaFloatDist", DIST)
			local speed = num(el, "FloatSpeed", "FigmaFloatSpeed", SPEED)
			local ang = math.rad(num(el, "FloatAngle", "FigmaFloatAngle", ANGLE))
			f.t = f.t + dt * speed
			local a = math.sin(f.t * math.pi * 2) * (dist * k) / 2
			el.Position = f.base + UDim2.fromOffset(math.sin(ang) * a, -math.cos(ang) * a)
		end
	end
end)
]==]
	stampRuntime(flt)
	flt:SetAttribute("FWv", 3)
	flt.Parent = screen
	end

	-- _blink fades a whole subtree instead of toggling Visible: an invisible child
	-- is dropped from a UIGridLayout and the row re-packs, so every neighbour would
	-- jump each time it hid. Rest values are captured once and restored exactly,
	-- which also keeps a layer the designer drew semi-transparent semi-transparent.
	do
		dropIfOurs(screen, "FramewispTimeline", 2)
	end
	if hasTL and not screen:FindFirstChild("FramewispTimeline") then
	local tline = Instance.new("LocalScript")
	tline.Name = "FramewispTimeline"
	tline.Source = [==[
-- Framewisp: hand-authored timelines (fwtl v1) — intro lane once per appearance,
-- loop lane forever after. Channels: scale, rot, x, y, op, pitch.
-- Safe to delete: the layer simply keeps its designed pose.
local RunService = game:GetService("RunService")
local HttpService = game:GetService("HttpService")
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end
local function fwScaleHost(el) -- Roblox honours ONE UIScale per object
	local sc = el:FindFirstChild("FW_Scale")
	if not sc then
		sc = el:FindFirstChildWhichIsA("UIScale")
		if sc then
			sc.Name = "FW_Scale"
		else
			sc = Instance.new("UIScale")
			sc.Name = "FW_Scale"
			sc:SetAttribute("FW_Owned", true)
			sc.Parent = el
		end
	end
	return sc
end
local function fwScaleApply(host)
	local total = 1
	for _, ch in ipairs(host:GetChildren()) do
		if ch:IsA("NumberValue") then total = total * ch.Value end
	end
	host.Scale = total
end
local function fwChannel(el, key) -- every runtime writes its OWN channel; the product applies once
	local host = fwScaleHost(el)
	local ch = host:FindFirstChild(key)
	if not ch then
		ch = Instance.new("NumberValue")
		ch.Name = key
		ch.Value = 1
		ch:SetAttribute("FW_Owned", true)
		ch.Parent = host
		ch.Changed:Connect(function() fwScaleApply(host) end)
	end
	return ch
end
local function fwRotSet(el, key, deg) -- Rotation is shared by three runtimes too
	local base = el:GetAttribute("FW_RotBase")
	if base == nil then
		base = el.Rotation
		el:SetAttribute("FW_RotBase", base)
	end
	el:SetAttribute(key, deg)
	local total = 0
	for _, k in ipairs({ "r_juice", "r_spin", "r_tl", "r_hover" }) do
		local v = el:GetAttribute(k)
		if type(v) == "number" then total = total + v end
	end
	el.Rotation = base + total
end

local DEFS = { scale = 1, rot = 0, x = 0, y = 0, op = 1, pitch = 0 }
local function cubicBezier(e, p)
	local x1, y1, x2, y2 = e:match("^c:([%-%d%.]+),([%-%d%.]+),([%-%d%.]+),([%-%d%.]+)$")
	x1, y1, x2, y2 = tonumber(x1) or 0, tonumber(y1) or 0, tonumber(x2) or 1, tonumber(y2) or 1
	local t = p
	for _ = 1, 8 do
		local omt = 1 - t
		local x = 3 * omt * omt * t * x1 + 3 * omt * t * t * x2 + t * t * t
		local dx = 3 * omt * omt * x1 + 6 * omt * t * (x2 - x1) + 3 * t * t * (1 - x2)
		if math.abs(dx) < 1e-6 then break end
		t = math.clamp(t - (x - p) / dx, 0, 1)
	end
	local o = 1 - t
	return 3 * o * o * t * y1 + 3 * o * t * t * y2 + t * t * t
end
local function ease(e, p)
	if type(e) == "string" and e:sub(1, 2) == "c:" then return cubicBezier(e, p) end
	if e == "out" then return 1 - (1 - p) ^ 3 end
	if e == "inout" then if p < 0.5 then return 4 * p * p * p else return 1 - ((-2 * p + 2) ^ 3) / 2 end end
	if e == "back" then local c = 2.2 return 1 + (c + 1) * (p - 1) ^ 3 + c * (p - 1) ^ 2 end
	if e == "hold" then if p >= 1 then return 1 else return 0 end end
	return p
end
local function sample(keys, t, def)
	if not keys or #keys == 0 then return def end
	if t <= keys[1].t then return keys[1].v end
	local last = keys[#keys]
	if t >= last.t then return last.v end
	for i = 2, #keys do
		if t <= keys[i].t then
			local k0, k1 = keys[i - 1], keys[i]
			local span = math.max(1e-6, k1.t - k0.t)
			return k0.v + (k1.v - k0.v) * ease(k1.e or "lin", (t - k0.t) / span)
		end
	end
	return last.v
end

local function fadeTargets(el)
	local map = {
		ImageLabel = { "ImageTransparency", "BackgroundTransparency" },
		ImageButton = { "ImageTransparency", "BackgroundTransparency" },
		TextLabel = { "TextTransparency", "BackgroundTransparency", "TextStrokeTransparency" },
		TextButton = { "TextTransparency", "BackgroundTransparency", "TextStrokeTransparency" },
		Frame = { "BackgroundTransparency" },
		ScrollingFrame = { "BackgroundTransparency" },
		CanvasGroup = { "GroupTransparency" },
		UIStroke = { "Transparency" },
	}
	local list = {}
	local function grab(inst)
		local props = map[inst.ClassName]
		if props then
			for _, pr in ipairs(props) do
				list[#list + 1] = { inst = inst, prop = pr, base = inst[pr] }
			end
		end
	end
	grab(el)
	local function under(inst) -- an arrow or a card shows and hides itself: never faded from here
		for _, c in ipairs(inst:GetChildren()) do
			if not (c:GetAttribute("FigmaPointer") or c:GetAttribute("FigmaCard")) then grab(c); under(c) end
		end
	end
	under(el)
	return list
end

local function slotFor(el)
	local p = el.Parent
	if not p or p:GetAttribute("FW_TLSlot") then return end
	local slot = Instance.new("Frame")
	slot.Name = el.Name .. "_TLSlot"
	slot.BackgroundTransparency = 1
	slot.Size = el.Size
	slot.Position = el.Position
	slot.AnchorPoint = el.AnchorPoint
	slot.LayoutOrder = el.LayoutOrder
	slot.ZIndex = el.ZIndex -- the wrapper takes the layer's PLACE, order included
	slot.Visible = el.Visible
	slot:SetAttribute("FW_Owned", true)
	slot:SetAttribute("FW_TLSlot", true)
	slot.Parent = p
	el.Size = UDim2.fromScale(1, 1)
	el.Position = UDim2.fromScale(0.5, 0.5)
	el.AnchorPoint = Vector2.new(0.5, 0.5)
	el.Parent = slot
end

local played = {}
local function wire(el)
	if not el:IsA("GuiObject") then return end
	local raw = el:GetAttribute("FigmaTimeline")
	if type(raw) ~= "string" or el:GetAttribute("FW_TL") then return end
	el:SetAttribute("FW_TL", true)
	local ok, tl = pcall(function() return HttpService:JSONDecode(raw) end)
	if not ok or type(tl) ~= "table" then return end
	slotFor(el)
	local entry = { el = el, tl = tl, t = 0, base = el.Rotation, fade = nil }
	local function start()
		entry.t = 0
		entry.fade = entry.fade or fadeTargets(el)
		played[el] = entry
	end
	if el.Visible then start() end
	el:GetPropertyChangedSignal("Visible"):Connect(function()
		if el.Visible then start() end
	end)
end
for _, d in ipairs(fwAll()) do wire(d) end
for _, r in ipairs(fwRoots()) do r.DescendantAdded:Connect(wire) end

RunService.RenderStepped:Connect(function(dt)
	for el, e in pairs(played) do
		if el.Parent and el.Visible then
			local tl = e.tl
			e.t = e.t + dt * ((tonumber(tl.fps) or 30) / 30)
			local lane, t01
			local iDur = 0
			if tl.intro then iDur = math.max(0.05, tonumber(tl.intro.dur) or 1) end
			if tl.intro and e.t < iDur then
				lane = tl.intro
				t01 = e.t / iDur
			elseif tl.loop then
				lane = tl.loop
				local d = math.max(0.05, tonumber(tl.loop.dur) or 1)
				t01 = ((e.t - iDur) % d) / d
			else
				lane = tl.intro
				t01 = 1
			end
			local ch = lane and lane.ch or nil
			local v = {}
			for name, def in pairs(DEFS) do
				v[name] = sample(ch and ch[name], t01, def)
			end
			local pr = math.rad(v.pitch)
			e.el.Size = UDim2.fromScale(v.scale, v.scale * math.abs(math.cos(pr)))
			e.el.Position = UDim2.fromScale(0.5 + v.x, 0.5 + v.y - math.sin(pr) * 0.09)
			e.el.Rotation = e.base + v.rot
			local fadeAmt = 1 - math.clamp(v.op, 0, 1)
			for _, tg in ipairs(e.fade) do
				tg.inst[tg.prop] = tg.base + (1 - tg.base) * fadeAmt
			end
		end
	end
end)
]==]
	stampRuntime(tline)
	tline:SetAttribute("FWv", 2)
	tline.Parent = screen
	end

	do
		dropIfOurs(screen, "FramewispJuice", 29)
	end
	if hasJuice and not screen:FindFirstChild("FramewispJuice") then
	local juice = Instance.new("LocalScript")
	juice.Name = "FramewispJuice"
	juice.Source = [==[
-- Framewisp: juice — idle motion (_pulse/_wiggle/_shake/_jelly/_glow/_rays/_pixels)
-- and entrances (_pop/_cascade/_reveal/_swing/_drop). Every number comes from the
-- plugin; a Studio attribute without the Figma prefix wins (DropHeight, DropTime,
-- DropBounce, DropSquash, DropFade, DropDelay, DropKids, DropStep, DropSound).
-- Safe to delete: everything just holds still.
local RunService = game:GetService("RunService")
do
	local okv, v = pcall(function() return script:GetAttribute("FWv") end)
	print("[Framewisp] Juice v" .. tostring(okv and v or "?") .. " in " .. script.Parent.Name)
end
local TweenService = game:GetService("TweenService")
local TextService = game:GetService("TextService")
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end
local function fwScaleHost(el) -- Roblox honours ONE UIScale per object
	local sc = el:FindFirstChild("FW_Scale")
	if not sc then
		sc = el:FindFirstChildWhichIsA("UIScale")
		if sc then
			sc.Name = "FW_Scale"
		else
			sc = Instance.new("UIScale")
			sc.Name = "FW_Scale"
			sc:SetAttribute("FW_Owned", true)
			sc.Parent = el
		end
	end
	return sc
end
local function fwScaleApply(host)
	local total = 1
	for _, ch in ipairs(host:GetChildren()) do
		if ch:IsA("NumberValue") then total = total * ch.Value end
	end
	host.Scale = total
end
local function fwChannel(el, key) -- every runtime writes its OWN channel; the product applies once
	local host = fwScaleHost(el)
	local ch = host:FindFirstChild(key)
	if not ch then
		ch = Instance.new("NumberValue")
		ch.Name = key
		ch.Value = 1
		ch:SetAttribute("FW_Owned", true)
		ch.Parent = host
		ch.Changed:Connect(function() fwScaleApply(host) end)
	end
	return ch
end
local function fwRotSet(el, key, deg) -- Rotation is shared by three runtimes too
	local base = el:GetAttribute("FW_RotBase")
	if base == nil then
		base = el.Rotation
		el:SetAttribute("FW_RotBase", base)
	end
	el:SetAttribute(key, deg)
	local total = 0
	for _, k in ipairs({ "r_juice", "r_spin", "r_tl", "r_hover" }) do
		local v = el:GetAttribute(k)
		if type(v) == "number" then total = total + v end
	end
	el.Rotation = base + total
end

local function attr(el, name, def)
	local v = el:GetAttribute(name)
	if v == nil then v = el:GetAttribute("Figma" .. name) end
	if type(v) ~= "number" then return def end
	return v
end
local function pxScale() -- design px -> rendered px, the same factor _float and _up use
	local root = gui:FindFirstChildWhichIsA("GuiObject")
	if not root then -- a billboard design lives one level deeper, or hangs off FW_ExtraRoot
		for _, v in ipairs(gui:GetChildren()) do
			if v:IsA("BillboardGui") then -- clickable _billboard: kept inside this ScreenGui
				root = v:FindFirstChildWhichIsA("GuiObject")
				break
			end
			if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
				root = v.Value:FindFirstChildWhichIsA("GuiObject")
				break
			end
		end
	end
	local designH = gui:GetAttribute("BB_DesignH")
	if root and type(designH) == "number" and designH > 0 and root.AbsoluteSize.Y > 1 then
		return root.AbsoluteSize.Y / designH
	end
	return 1
end
local function slotFor(el, force) -- also the host for juice scaling: Roblox honours one UIScale per object
	local p = el.Parent
	if not p then return end
	local laid = p:FindFirstChildWhichIsA("UIGridLayout") or p:FindFirstChildWhichIsA("UIListLayout")
		or p:FindFirstChildWhichIsA("UITableLayout") or p:FindFirstChildWhichIsA("UIPageLayout")
	if not laid and not force then return end
	if p:GetAttribute("FW_JuiceSlot") then return end
	local slot = Instance.new("Frame")
	slot.Name = el.Name .. "_JSlot"
	slot.BackgroundTransparency = 1
	slot.Size = el.Size
	slot.Position = el.Position -- the wrapper must stand exactly where the layer stood
	slot.AnchorPoint = el.AnchorPoint
	slot.ZIndex = el.ZIndex
	slot.LayoutOrder = el.LayoutOrder
	slot:SetAttribute("FW_Owned", true)
	slot:SetAttribute("FW_JuiceSlot", true)
	slot.Parent = p
	el.Size = UDim2.fromScale(1, 1)
	el.Position = UDim2.fromScale(0.5, 0.5)
	el.AnchorPoint = Vector2.new(0.5, 0.5)
	el.Parent = slot
	return slot
end

local function scaleOf(el)
	return fwChannel(el, "k_juice") -- a channel, never the UIScale itself
end

local function shown(el) -- visible TO THE PLAYER: every ancestor counts, not just this layer
	local n = el
	while n and not n:IsA("LayerCollector") do
		if n:IsA("GuiObject") and not n.Visible then return false end
		n = n.Parent
	end
	return n ~= nil
end
local function onShown(el, fn)
	local was = shown(el)
	if was then fn() end
	local n = el
	while n and not n:IsA("LayerCollector") do
		if n:IsA("GuiObject") then
			n:GetPropertyChangedSignal("Visible"):Connect(function()
				local now = shown(el)
				if now and not was then fn() end
				was = now
			end)
		end
		n = n.Parent
	end
end

local idle = {}
local function popIn(el)
	local sc = fwChannel(el, "k_pop") -- its own channel: the idle tick owns k_juice
	local from = attr(el, "PopFrom", 0.8)
	sc.Value = from
	TweenService:Create(sc, TweenInfo.new(attr(el, "PopTime", 0.3), Enum.EasingStyle.Back, Enum.EasingDirection.Out), { Value = 1 }):Play()
end
local function wirePop(el)
	if el:GetAttribute("FW_Pop") then return end
	el:SetAttribute("FW_Pop", true)
	onShown(el, function() popIn(el) end)
end
local function cascadeIn(el)
	local gap = attr(el, "CascadeGap", 70) / 1000
	local i = 0
	local function cardish(c) -- a card is something you CLICK, not decoration that animates
		return c:IsA("GuiButton") or c:GetAttribute("FigmaAction") ~= nil
	end
	local kids, actors = {}, {}
	local function sweep(host, depth)
		for _, c in ipairs(host:GetChildren()) do
			if c:IsA("GuiObject") and c:GetAttribute("FW_Owned") ~= false then
				if depth == 0 then kids[#kids + 1] = c end
				if cardish(c) then
					actors[#actors + 1] = c
				elseif depth < 3 then
					sweep(c, depth + 1) -- a plain container is not a card: look inside it
				end
			end
		end
	end
	sweep(el, 0)
	if #actors > 1 then kids = actors end -- the preview staggers the CARDS, not the plate
	if #kids == 0 then -- fully baked: nothing to stagger, so at least make it arrive
		popIn(el)
		return
	end
	if #kids == 1 and #kids[1]:GetChildren() > 1 then
		local n = kids[1].Name
		if n:sub(-7) == "Content" or n:sub(-4) == "Mask" or n:sub(-6) == "Masked" then
			return cascadeIn(kids[1])
		end
	end
	local laid = false -- design order, like the preview; a layout's own order still wins
	for _, c in ipairs(kids) do
		if c.LayoutOrder ~= 0 then laid = true break end
	end
	if laid then
		table.sort(kids, function(a, b) return a.LayoutOrder < b.LayoutOrder end)
	end
	for _, c in ipairs(kids) do
		local sc = fwChannel(c, "k_pop")
		sc.Value = 0.001
		task.delay(i * gap, function()
			if c.Parent then
				TweenService:Create(sc, TweenInfo.new(0.35, Enum.EasingStyle.Back, Enum.EasingDirection.Out), { Value = 1 }):Play()
			end
		end)
		i += 1
	end
end
local function wireCascade(el)
	if el:GetAttribute("FW_Cascade") then return end
	el:SetAttribute("FW_Cascade", true)
	onShown(el, function() cascadeIn(el) end)
end
local function wireGlow(el)
	if el:GetAttribute("FW_Glow") then return end
	el:SetAttribute("FW_Glow", true)
	local host = el
	local sw = attr(el, "GlowSW", 1)
	local sh = attr(el, "GlowSH", 1)
	local rot = attr(el, "GlowRot", 0)
	if sw < 0.999 or sw > 1.001 or sh < 0.999 or sh > 1.001 or math.abs(rot) > 0.05 then
		local ring = Instance.new("Frame")
		ring.Name = "FW_GlowRing"
		ring.BackgroundTransparency = 1
		ring.AnchorPoint = Vector2.new(0.5, 0.5)
		ring.Position = UDim2.fromScale(0.5, 0.5)
		ring.Size = UDim2.fromScale(sw, sh)
		ring.Rotation = rot
		ring:SetAttribute("FW_Owned", true)
		local rad = attr(el, "GlowRad", 0)
		if rad > 0 then
			local uc = Instance.new("UICorner")
			uc.CornerRadius = UDim.new(rad, 0)
			uc.Parent = ring
		end
		ring.Parent = el
		host = ring
	end
	local stroke = host:FindFirstChildWhichIsA("UIStroke")
	if stroke and stroke:GetAttribute("FW_Owned") ~= true then stroke = nil end -- the DESIGNED border is sacred
	if not stroke then
		stroke = Instance.new("UIStroke")
		stroke.ApplyStrokeMode = Enum.ApplyStrokeMode.Border -- on text, Contextual outlines the GLYPHS
		stroke:SetAttribute("FW_Owned", true)
		local c = attr(el, "GlowColor", 16777215)
		stroke.Color = Color3.fromRGB(math.floor(c / 65536) % 256, math.floor(c / 256) % 256, c % 256)
		stroke.Thickness = 0
		stroke.Parent = host
	end
	idle[#idle + 1] = { kind = "glow", el = el, stroke = stroke, base = stroke.Thickness,
		frac = stroke:GetAttribute("FW_StrokeScaled") == true, t = math.random() * 7 }
end
local function wirePixels(el)
	if el:GetAttribute("FW_Pixels") then return end
	el:SetAttribute("FW_Pixels", true)
	local wrap = Instance.new("Frame")
	wrap.Name = "FW_PixelHost"
	wrap.BackgroundTransparency = 1
	wrap.Size = UDim2.fromScale(1, 1)
	wrap.ClipsDescendants = true
	wrap:SetAttribute("FW_Owned", true)
	local corner = el:FindFirstChildWhichIsA("UICorner")
	if corner then corner:Clone().Parent = wrap end
	local top = el.ZIndex
	for _, d in ipairs(el:GetChildren()) do
		if d:IsA("GuiObject") and d.ZIndex > top then top = d.ZIndex end
	end
	wrap.ZIndex = top + 1 -- the preview draws the mosaic OVER the layer's contents
	wrap.Parent = el
	local c = attr(el, "PixColor", 16777215)
	local col = Color3.fromRGB(math.floor(c / 65536) % 256, math.floor(c / 256) % 256, c % 256)
	local alpha = attr(el, "PixAlpha", 0.35)
	for _ = 1, 240 do -- a grid cut before the layout exists collapses to one cell
		if el.AbsoluteSize.X > 2 and el.AbsoluteSize.Y > 2 then break end
		task.wait()
		if not el.Parent then return end
	end
	local w, h = el.AbsoluteSize.X, el.AbsoluteSize.Y
	local cellPx = math.max(1, attr(el, "PixCell", 14)) * pxScale() -- a DESIGN size, like every other
	local k = math.max(1, math.ceil(math.sqrt((math.ceil(w / cellPx) * math.ceil(h / cellPx)) / 1600))) -- same cap as the preview
	local cw = cellPx * k
	local cells = {}
	local sx, sy = cw / math.max(1, w), cw / math.max(1, h) -- square in RENDERED px, and scales with the box
	local y = 0
	while y < h do
		local x = 0
		while x < w do
			local f = Instance.new("Frame")
			f.BorderSizePixel = 0
			f.BackgroundColor3 = col
			f.BackgroundTransparency = 1
			f.AnchorPoint = Vector2.new(0.5, 0.5)
			f.Size = UDim2.fromScale(sx, sy)
			f.Position = UDim2.fromScale((x + cw / 2) / w, (y + cw / 2) / h)
			f.ZIndex = wrap.ZIndex
			f.Parent = wrap
			cells[#cells + 1] = f
			x = x + cw
		end
		y = y + cw
	end
	idle[#idle + 1] = { kind = "pixels", el = el, t = 0, cells = cells, acc = 0, rate = attr(el, "PixRate", 8), alpha = alpha,
		vary = attr(el, "PixVary", 0) >= 0.5, cw = sx, ch = sy }
end

local function wireReveal(el)
	if el:GetAttribute("FW_Reveal") then return end
	el:SetAttribute("FW_Reveal", true)
	slotFor(el, true)
	local size0, pos0 = el.Size, el.Position -- restore THESE, never an assumed 1x1 at centre
	local function play()
		idle[#idle + 1] = {
			kind = "reveal", el = el, t = 0, size0 = size0, pos0 = pos0,
			T = math.max(0.02, attr(el, "RevealTime", 0.7)),
			A = math.rad(attr(el, "RevealAngle", 35)),
			dir = math.rad(attr(el, "RevealDir", 0)),
			from = attr(el, "RevealFrom", 0.55),
		}
	end
	onShown(el, play)
end

local function gleamSeq(w, peak) -- the preview's core: shoulders at 30/70% of the band
	local h = math.clamp(w * 0.5, 0.04, 0.46) -- w is the FULL band, as in the preview
	if peak then
		return NumberSequence.new({
			NumberSequenceKeypoint.new(0, 1),
			NumberSequenceKeypoint.new(0.5 - h, 1),
			NumberSequenceKeypoint.new(0.5, peak),
			NumberSequenceKeypoint.new(0.5 + h, 1),
			NumberSequenceKeypoint.new(1, 1),
		})
	end
	return NumberSequence.new({
		NumberSequenceKeypoint.new(0, 1),
		NumberSequenceKeypoint.new(0.5 - h, 1),
		NumberSequenceKeypoint.new(0.5 - h * 0.4, 0.45),
		NumberSequenceKeypoint.new(0.5, 0),
		NumberSequenceKeypoint.new(0.5 + h * 0.4, 0.45),
		NumberSequenceKeypoint.new(0.5 + h, 1),
		NumberSequenceKeypoint.new(1, 1),
	})
end
local GLEAM_TILT = -14 -- the preview skews the beam by the same angle
local function textSpill(x) -- the text scaler's k_text on x and every layer above it
	local sp = 1
	while x and x ~= gui do
		local h = x:FindFirstChild("FW_Scale")
		local c = h and h:FindFirstChild("k_text")
		if c and c.Value > 0 then sp = sp * c.Value end
		x = x.Parent
	end
	return sp
end
local GLEAM_TAN = 0.25 -- tan(14 deg): below this aspect the tilt eats the sweep
local function gleamShine(el, w)
	local grads = {}
	local box = el.AbsoluteSize -- a tilt on a wide, short layer collapses the sweep axis
	local tilt = (box.Y >= box.X * GLEAM_TAN) and GLEAM_TILT or 0
	local function band(host, width, peak)
		local g = Instance.new("UIGradient")
		g.Transparency = gleamSeq(width, peak)
		g.Rotation = tilt
		g.Offset = Vector2.new(-2, 0)
		g:SetAttribute("FW_Owned", true)
		g.Parent = host
		grads[#grads + 1] = g
	end
	local function whiteCopy(z)
		local ov
		if el:IsA("TextLabel") or el:IsA("TextButton") then
			ov = Instance.new("TextLabel")
			ov.Text = el.Text
			ov.RichText = el.RichText
			ov.FontFace = el.FontFace
			ov.TextScaled = el.TextScaled
			ov.TextSize = el.TextSize
			ov.TextWrapped = el.TextWrapped
			ov.LineHeight = el.LineHeight
			ov.TextXAlignment = el.TextXAlignment
			ov.TextYAlignment = el.TextYAlignment
			ov.TextColor3 = Color3.new(1, 1, 1)
			ov.TextStrokeTransparency = 1
		elseif el:IsA("ImageLabel") or el:IsA("ImageButton") then
			ov = Instance.new("ImageLabel")
			local sheen = el:FindFirstChild(el.Name .. "_Sheen") -- the white silhouette the plugin exported for this picture
			if sheen and sheen:IsA("ImageLabel") and sheen.Image ~= "" then
				ov.Image = sheen.Image
			else
				ov.Image = el.Image -- tinted white this IS the picture again: the sweep cannot show (older export)
				if not el:GetAttribute("FW_GleamNoSheen") then
					el:SetAttribute("FW_GleamNoSheen", true)
					warn("[Framewisp] _gleam: '" .. el.Name .. "' is a picture without its white silhouette, so the sweep has nothing to paint. Re-export with the current Framewisp plugin.")
				end
			end
			ov.ImageColor3 = Color3.new(1, 1, 1)
			ov.ScaleType = el.ScaleType
			ov.SliceCenter = el.SliceCenter
			ov.SliceScale = el.SliceScale
			ov.TileSize = el.TileSize
			ov.ImageRectOffset = el.ImageRectOffset
			ov.ImageRectSize = el.ImageRectSize
		else
			ov = Instance.new("Frame") -- a layer kept native is a plain Frame: it gets a sheen too
			ov.BackgroundColor3 = Color3.new(1, 1, 1)
		end
		ov.Name = "FW_GleamShine"
		ov.Visible = false -- shown ONLY while the light travels: no ghost copy at rest
		if not ov:IsA("Frame") then ov.BackgroundTransparency = 1 end
		ov.Size = UDim2.fromScale(1, 1)
		ov.Position = UDim2.fromScale(0.5, 0.5)
		ov.AnchorPoint = Vector2.new(0.5, 0.5)
		ov.ZIndex = el.ZIndex + z
		ov:SetAttribute("FW_Owned", true)
		local corner = el:FindFirstChildWhichIsA("UICorner")
		if corner then corner:Clone().Parent = ov end
		local bb = el:FindFirstChild("FW_BBText") -- a billboard's constraint rides along, or the copy fits differently
		if bb then bb:Clone().Parent = ov end -- no FigmaFontSize: the copy sits inside its label's spill and follows its TextSize
		ov.Parent = el
		return ov
	end
	local st = el:FindFirstChildWhichIsA("UIStroke")
	local function whiteStroke(host, extra)
		local c = st and st:Clone() or Instance.new("UIStroke")
		for _, k in ipairs(c:GetChildren()) do k:Destroy() end -- a stroke gradient measures in STROKE space, so it desyncs
		c.Color = Color3.new(1, 1, 1)
		pcall(function() c.BorderStrokePosition = Enum.BorderStrokePosition.Outer end)
		if host:IsA("TextLabel") or host:IsA("TextButton") then
			c.ApplyStrokeMode = Enum.ApplyStrokeMode.Contextual -- a cloned Border-mode stroke drew a white BOX around each letter
		end
		if st and st:GetAttribute("FW_StrokeScaled") then
			c.Thickness = st.Thickness * (extra > 0 and 1.7 or 1) -- a fraction, so widen by ratio
		else
			c.Thickness = (st and st.Thickness or 0) + extra / textSpill(el) -- the copy draws inside the label's text spill: the extra stays screen px
			if extra > 0 then c:SetAttribute("FW_StrokeExtra", extra) end -- the text scaler keeps the halo this much wider on every resize
			c:SetAttribute("FW_StrokeMine", c.Thickness) -- written by us, not a hand edit the scaler must leave alone
		end
		c:SetAttribute("FW_Owned", true)
		c.Parent = host
	end
	local isText = el:IsA("TextLabel") or el:IsA("TextButton") -- a stroke on an image outlines its rectangle, not glyphs
	local halo = whiteCopy(1) -- wide and soft: Roblox has no blur, a fatter outline stands in
	if halo then
		if isText then whiteStroke(halo, 3) end
		band(halo, w * 1.6, 0.4)
	end
	local core = whiteCopy(2)
	if not core then return grads end
	if st and isText then whiteStroke(core, 0) end -- the layer's gradient already covers its stroke
	band(core, w)
	return grads
end
local function wireGleam(el)
	if el:GetAttribute("FW_Gleam") then return end
	el:SetAttribute("FW_Gleam", true)
	local w = attr(el, "GleamWidth", 0.22)
	if not (el:IsA("TextLabel") or el:IsA("TextButton") or el:IsA("ImageLabel") or el:IsA("ImageButton")) then
		idle[#idle + 1] = { kind = "gleamG", el = el, t = 0, parts = nil, waited = 0 } -- collected on first tick: a group wires before its letters exist
		return
	end
	idle[#idle + 1] = { kind = "gleam", el = el, t = 0, w = w, grads = gleamShine(el, w) }
end
local function wireSwing(el)
	if el:GetAttribute("FW_Swing") then return end
	el:SetAttribute("FW_Swing", true)
	slotFor(el, true)
	local size0, pos0 = el.Size, el.Position -- restore THESE, never an assumed 1x1 at centre
	local parent0 = el.Parent
	local function playSwing()
		if parent0 ~= el.Parent then -- replay after the 3D host changed coordinate spaces
			parent0, size0, pos0 = el.Parent, el.Size, el.Position
		end
		if not el:GetAttribute("FW_3DHosted") then
			el:SetAttribute("FW_EntrSize0", size0)
			el:SetAttribute("FW_EntrPos0", pos0)
		end
		idle[#idle + 1] = {
			kind = "swing", el = el, t = 0, size0 = size0, pos0 = pos0, par = el.Parent,
			T = math.max(0.02, attr(el, "SwingTime", 1.2)),
			A = attr(el, "SwingAngle", 20),
			n = attr(el, "SwingCount", 4),
			from = attr(el, "SwingFrom", 0.5),
		}
	end
	onShown(el, playSwing)
end

local SoundService = game:GetService("SoundService")
local DROP_FADE = {
	ImageLabel = { "ImageTransparency", "BackgroundTransparency" },
	ImageButton = { "ImageTransparency", "BackgroundTransparency" },
	TextLabel = { "TextTransparency", "BackgroundTransparency", "TextStrokeTransparency" },
	TextButton = { "TextTransparency", "BackgroundTransparency", "TextStrokeTransparency" },
	TextBox = { "TextTransparency", "BackgroundTransparency" },
	Frame = { "BackgroundTransparency" },
	ScrollingFrame = { "BackgroundTransparency" },
	CanvasGroup = { "GroupTransparency" },
	UIStroke = { "Transparency" },
}
local function dropParts(root) -- read ONCE: a replay mid-fade must not take a faded value for the rest
	local parts = {}
	local function add(inst)
		for _, prop in ipairs(DROP_FADE[inst.ClassName] or {}) do
			local ok, rest = pcall(function() return inst[prop] end)
			if ok and type(rest) == "number" then parts[#parts + 1] = { inst = inst, prop = prop, rest = rest } end
		end
	end
	add(root)
	local function under(inst) -- an arrow or a card shows and hides itself: never faded from here
		for _, c in ipairs(inst:GetChildren()) do
			if not (c:GetAttribute("FigmaPointer") or c:GetAttribute("FigmaCard")) then add(c); under(c) end
		end
	end
	under(root)
	return parts
end
local function dropAlpha(parts, a)
	for _, part in ipairs(parts) do
		if part.inst.Parent then pcall(function() part.inst[part.prop] = part.rest + (1 - part.rest) * (1 - a) end) end
	end
end
local function dropPose(e, kx, ky, dy) -- the layer's own box in its slot, scaled, lifted by dy slot heights
	local sz, po = e.size0, e.pos0
	e.el.Size = UDim2.new(sz.X.Scale * kx, sz.X.Offset * kx, sz.Y.Scale * ky, sz.Y.Offset * ky)
	e.el.Position = UDim2.new(po.X.Scale, po.X.Offset, po.Y.Scale + dy, po.Y.Offset)
end
local function dropAt(t, H, T, b, s, fade) -- the preview's dropAt, number for number: y px (up is negative), sx, sy, alpha
	local Tf = 0.55 * T
	local Tb = math.max(0.1, T - Tf - 0.08)
	if t < 0 then return -H, 1, 1, fade and 0 or 1 end
	local y, q = 0, 0
	if t < Tf then
		local p = t / Tf
		y = -H * (1 - p * p) -- speeds up like a weight
	elseif t < Tf + 0.08 then
		q = math.sin((t - Tf) / 0.08 * math.pi / 2) -- squashes where it lands
	else
		local r = t - Tf - 0.08
		y = -H * b * math.sin(math.pi * math.min(1, r / Tb)) -- one soft bounce
		local x = math.min(1, r / 0.2)
		q = 1 - (1 + 3.2 * (x - 1) ^ 3 + 2.2 * (x - 1) ^ 2) -- back out: a small stretch, then rest
	end
	return y, 1 + 0.6 * s * q, 1 - s * q, fade and math.min(1, t / (0.3 * Tf)) or 1
end
local function dropLen(T)
	local Tf = 0.55 * T
	return Tf + 0.08 + math.max(math.max(0.1, T - Tf - 0.08), 0.2)
end
local function dropTargets(el) -- the layer itself, or its children in reading order (their shadows ride along)
	if attr(el, "DropKids", 0) < 0.5 then return { { el } } end
	local kids, byName = {}, {}
	for _, c in ipairs(el:GetChildren()) do
		if c:IsA("GuiObject") and c.Visible and c.Name ~= "Background" and c.Name ~= "TextureClip" then
			kids[#kids + 1] = c
			byName[c.Name] = c
		end
	end
	local laid = el:FindFirstChildWhichIsA("UIListLayout") or el:FindFirstChildWhichIsA("UIGridLayout")
	local main, shadows = {}, {}
	for i, c in ipairs(kids) do
		local base = c.Name:sub(-6) == "Shadow" and byName[c.Name:sub(1, -7)] or nil
		if base and base ~= c then
			shadows[base] = shadows[base] or {}
			table.insert(shadows[base], c)
		else
			main[#main + 1] = { c = c, i = i }
		end
	end
	local measured = el.AbsoluteSize.Y > 1
	local function at(c, axis)
		if measured then return c.AbsolutePosition[axis] end
		return c.Position[axis].Scale * 1e4 + c.Position[axis].Offset
	end
	table.sort(main, function(a, b)
		if laid then
			if a.c.LayoutOrder ~= b.c.LayoutOrder then return a.c.LayoutOrder < b.c.LayoutOrder end
			return a.i < b.i
		end
		local ay, by = at(a.c, "Y"), at(b.c, "Y")
		if math.abs(ay - by) > 1 then return ay < by end -- reading order: top to bottom, then left to right
		local ax, bx = at(a.c, "X"), at(b.c, "X")
		if ax ~= bx then return ax < bx end
		return a.i < b.i
	end)
	local out = {}
	for _, m in ipairs(main) do
		local group = { m.c }
		for _, sh in ipairs(shadows[m.c] or {}) do group[#group + 1] = sh end
		out[#out + 1] = group
	end
	if #out == 0 then return { { el } } end -- baked flat: nothing inside to stagger, so the layer falls whole
	return out
end
local function wireDrop(el)
	if el:GetAttribute("FW_Drop") then return end
	el:SetAttribute("FW_Drop", true)
	local groups = nil
	local live = {}
	local function dropPlay()
		groups = groups or dropTargets(el)
		local step = attr(el, "DropKids", 0) >= 0.5 and attr(el, "DropStep", 0.06) or 0
		local delay = attr(el, "DropDelay", 0)
		for i, group in ipairs(groups) do
			for gi, target in ipairs(group) do
				local e = live[target]
				if not e then
					slotFor(target, true)
					e = { kind = "drop", el = target, src = el, size0 = target.Size, pos0 = target.Position, par = target.Parent,
						parts = dropParts(target), voice = (i == 1 and gi == 1) }
					live[target] = e
				end
				e.t = -(delay + (i - 1) * step)
				e.landed = false
				if not e.on then
					e.on = true
					idle[#idle + 1] = e
				end
				local slotH = target.Parent and target.Parent:IsA("GuiObject") and target.Parent.AbsoluteSize.Y or 0
				if slotH >= 1 and not target:GetAttribute("FW_3DHosted") then -- the first pose now: no frame shows it at rest
					dropPose(e, 1, 1, -attr(el, "DropHeight", 160) * pxScale() / slotH)
				end
				if attr(el, "DropFade", 1) >= 0.5 then dropAlpha(e.parts, 0) end
			end
		end
	end
	onShown(el, dropPlay)
end

local function wire(el)
	if not el:IsA("GuiObject") then return end
	if el:GetAttribute("FigmaTimeline") ~= nil then return end -- the timeline owns this layer
	local function try(fn, ...) -- one tag must never take the rest of the UI down
		local ok, err = pcall(fn, ...)
		if not ok then warn("[Framewisp] " .. el:GetFullName() .. ": " .. tostring(err)) end
	end
	if el:GetAttribute("FigmaGleam") then try(wireGleam, el) end
	if el:GetAttribute("FigmaSwing") then try(wireSwing, el) end
	if el:GetAttribute("FigmaReveal") then try(wireReveal, el) end
	if el:GetAttribute("FigmaDrop") then try(wireDrop, el) -- _drop plays the entrance: a _pop beside it would fight it
	elseif el:GetAttribute("FigmaPop") then try(wirePop, el) end
	if el:GetAttribute("FigmaCascade") then try(wireCascade, el) end
	if el:GetAttribute("FigmaGlow") then try(wireGlow, el) end
	if el:GetAttribute("FigmaPixels") then task.spawn(try, wirePixels, el) end -- waits for a real box
	local function once(name) -- reparenting into a slot re-fires DescendantAdded
		if el:GetAttribute(name) then return false end
		el:SetAttribute(name, true)
		return true
	end
	if el:GetAttribute("FigmaPulse") and once("FW_Pulse") then
		idle[#idle + 1] = { kind = "pulse", el = el, sc = scaleOf(el), t = math.random() * 7 }
	end
	if el:GetAttribute("FigmaJelly") and once("FW_Jelly") then
		idle[#idle + 1] = { kind = "jelly", el = el, sc = scaleOf(el), base = el.Rotation, t = math.random() * 7 }
	end
	if el:GetAttribute("FigmaWiggle") and once("FW_Wiggle") then
		idle[#idle + 1] = { kind = "wiggle", el = el, base = el.Rotation, t = 0 }
	end
	if el:GetAttribute("FigmaRays") and once("FW_Rays") then
		idle[#idle + 1] = { kind = "rays", el = el, sc = scaleOf(el), base = el.Rotation, t = math.random() * 7 }
	end
	if el:GetAttribute("FigmaShake") and once("FW_Shake") then
		slotFor(el)
		idle[#idle + 1] = { kind = "shake", el = el, base = nil, t = 0 }
	end
end
for _, d in ipairs(fwAll()) do wire(d) end
for _, r in ipairs(fwRoots()) do r.DescendantAdded:Connect(wire) end

local function posed(e, kx, ky, dx, dy) -- the layer's own box, scaled and nudged
	local sz, po = e.size0, e.pos0
	e.el.Size = UDim2.new(sz.X.Scale * kx, sz.X.Offset * kx, sz.Y.Scale * ky, sz.Y.Offset * ky)
	e.el.Position = UDim2.new(po.X.Scale + dx, po.X.Offset, po.Y.Scale + dy, po.Y.Offset)
end
local scaleAcc, rotAcc, rotBase = {}, {}, {}
local function tickIdle(dt)
	local dead = nil
	table.clear(scaleAcc)
	table.clear(rotAcc)
	table.clear(rotBase)
	for i, e in ipairs(idle) do
		if e.el.Parent then
			e.t = e.t + dt
			if e.size0 and e.par ~= e.el.Parent then
				e.par = e.el.Parent -- a slot re-hosted it with canonical FULL-size coords; dividing the entrance out again doubled the card
				e.size0 = e.el.Size
				e.pos0 = e.el.Position
			end
			if e.kind == "swing" then
				local p = math.min(1, e.t / e.T)
				if p >= 1 then
					posed(e, 1, 1, 0, 0)
					if e.el:GetAttribute("FW_SwingPitch") then e.el:SetAttribute("FW_SwingPitch", 0) end
					e.el:SetAttribute("FW_HostScale", nil)
					e.el:SetAttribute("FW_EntrK", nil)
					e.el:SetAttribute("FW_EntrSize0", nil)
					e.el:SetAttribute("FW_EntrPos0", nil)
					dead = dead or {}
					dead[#dead + 1] = i
				else
					local deg = e.A * math.exp(-4 * p) * math.cos(p * math.pi * 2 * e.n)
					local th = math.rad(deg)
					local rise = math.min(1, e.t / (e.T * 0.3))
					local c = 2.2
					local sc = e.from + (1 - e.from) * (1 + (c + 1) * (rise - 1) ^ 3 + c * (rise - 1) ^ 2)
					if e.el:GetAttribute("FW_3DHosted") then -- real depth: scale the WORLD QUAD, never the card's box
						e.el:SetAttribute("FW_SwingPitch", deg)
						e.el:SetAttribute("FW_HostScale", sc)
						posed(e, 1, 1, 0, 0) -- the flat frames before hosting left the box shrunken; hold it at full or the finish SNAPS
					else
						e.el:SetAttribute("FW_EntrSize0", e.size0)
						e.el:SetAttribute("FW_EntrPos0", e.pos0)
						e.el:SetAttribute("FW_EntrK", sc) -- the 3D slot reads this if it adopts the card mid-entrance
						posed(e, sc, sc * math.abs(math.cos(th)), 0, -math.sin(th) * 0.09)
					end
				end
			elseif e.kind == "drop" then
				local src = e.src
				local T = math.max(0.1, attr(src, "DropTime", 0.6))
				local y, sx, sy, o = dropAt(e.t, attr(src, "DropHeight", 160) * pxScale(), T,
					attr(src, "DropBounce", 12) / 100, attr(src, "DropSquash", 10) / 100, attr(src, "DropFade", 1) >= 0.5)
				local slot = e.el.Parent
				local slotH = slot and slot:IsA("GuiObject") and slot.AbsoluteSize.Y or 0
				if e.el:GetAttribute("FW_3DHosted") or slotH < 1 then
					dropPose(e, 1, 1, 0) -- a card in the world only fades: its quad follows the slot, not this box
				else
					dropPose(e, sx, sy, y / slotH + (1 - sy) / 2) -- the bottom edge stays put while it squashes
				end
				dropAlpha(e.parts, o)
				if not e.landed and e.t >= 0.55 * T then
					e.landed = true
					local id = attr(src, "DropSound", 0)
					if id > 0 and e.voice then -- one landing sound per drop, not one per child
						local snd = src:FindFirstChild("FW_DropSound")
						if not snd then
							snd = Instance.new("Sound")
							snd.Name = "FW_DropSound"
							snd:SetAttribute("FW_Owned", true)
							snd.Parent = src
						end
						snd.SoundId = "rbxassetid://" .. string.format("%d", id)
						pcall(function() SoundService:PlayLocalSound(snd) end)
					end
				end
				if e.t >= dropLen(T) then
					dropPose(e, 1, 1, 0)
					dropAlpha(e.parts, 1)
					e.on = false
					dead = dead or {}
					dead[#dead + 1] = i
				end
			elseif e.kind == "reveal" then
				local p = math.min(1, e.t / e.T)
				if p >= 1 then
					posed(e, 1, 1, 0, 0)
					dead = dead or {}
					dead[#dead + 1] = i
				else
					local th = e.A * math.exp(-5 * p) * math.cos(p * math.pi * 5)
					local rise = math.min(1, e.t / (e.T * 0.45))
					local c = 2.2
					local sc = e.from + (1 - e.from) * (1 + (c + 1) * (rise - 1) ^ 3 + c * (rise - 1) ^ 2)
					local fore = 1 - math.cos(th)
					local drift = math.sin(th) * 0.07
					posed(e, sc * (1 - fore * math.abs(math.sin(e.dir))), sc * (1 - fore * math.abs(math.cos(e.dir))),
						math.sin(e.dir) * drift, -math.cos(e.dir) * drift)
				end
			elseif e.kind == "pulse" then
				local sp = attr(e.el, "PulseSpeed", 1)
				local w = (1 - math.cos(e.t * math.pi * 2 * sp)) * 0.5 -- even speed: a flattened peak held its last pixel step
				local amp = attr(e.el, "PulseAmp", 5) / 100
				if e.el:GetAttribute("FW_3DHosted") then
					e.el:SetAttribute("FW_HostScale", 1 + amp * w) -- scaled as a 3D quad: no pixel grid
				else
					local px = math.min(e.el.AbsoluteSize.X, e.el.AbsoluteSize.Y) -- UI lays out on WHOLE pixels
					if px > 1 and amp * px < 10 then amp = math.min(amp * 4, 10 / px) end -- more travel = more steps
					scaleAcc[e.sc] = (scaleAcc[e.sc] or 1) * (1 + amp * w)
				end
			elseif e.kind == "jelly" then
				local sp = attr(e.el, "JellySpeed", 1.2)
				rotBase[e.el] = e.base
				rotAcc[e.el] = (rotAcc[e.el] or 0) + math.sin(e.t * math.pi * 2 * sp) * attr(e.el, "JellyAmp", 3)
				scaleAcc[e.sc] = (scaleAcc[e.sc] or 1) * (1 + 0.01 * math.sin(e.t * math.pi * 4 * sp + 1))
			elseif e.kind == "wiggle" then
				local every = attr(e.el, "WiggleEvery", 4)
				local tt = e.t % (every + 0.7)
				rotBase[e.el] = e.base
				rotAcc[e.el] = rotAcc[e.el] or 0
				if tt < 0.7 then
					local p = tt / 0.7
					rotAcc[e.el] = rotAcc[e.el] + math.sin(p * math.pi * 6) * attr(e.el, "WiggleAngle", 12) * (1 - p)
				end
			elseif e.kind == "rays" then
				e.ang = (e.ang or 0) + attr(e.el, "RaysSpeed", 25) * dt
				rotBase[e.el] = e.base or 0
				rotAcc[e.el] = (rotAcc[e.el] or 0) + e.ang
				scaleAcc[e.sc] = (scaleAcc[e.sc] or 1) * (1 + attr(e.el, "RaysPulse", 6) / 100 * (0.5 + 0.5 * math.sin(e.t * 2)))
			elseif e.kind == "shake" then
				local every = attr(e.el, "ShakeEvery", 3)
				local dur = attr(e.el, "ShakeTime", 0.5)
				local tt = e.t % (every + dur)
				if e.base == nil then e.base = e.el.Position end
				if tt < dur then
					local p = tt / dur
					local amp = attr(e.el, "ShakeAmp", 6) * (1 - p)
					e.el.Position = e.base + UDim2.fromOffset(math.sin(e.t * 53) * amp, math.cos(e.t * 47) * amp)
				else
					e.el.Position = e.base
				end
			elseif e.kind == "glow" then
				local sp = attr(e.el, "GlowSpeed", 0.8)
				local size = attr(e.el, "GlowSize", 12)
				local breathe = 0.5 + 0.5 * math.sin(e.t * math.pi * 2 * sp)
				if e.frac then -- a ScaledSize stroke is a FRACTION: pixels here meant 150-600%
					local short = math.max(1, math.min(e.el.AbsoluteSize.X, e.el.AbsoluteSize.Y))
					e.stroke.Thickness = e.base + (size * 0.5 * breathe) / short
				else
					e.stroke.Thickness = math.max(e.base + size * 0.5 * breathe, 1.5) -- same 0.5 factor as the demo ring
				end
				e.stroke.Transparency = 0.15 -- the preview's ring holds its density; only SIZE breathes
			elseif e.kind == "gleam" then
				local dur = attr(e.el, "GleamSpeed", 0.8)
				local cool = attr(e.el, "GleamCooldown", 2)
				local w = attr(e.el, "GleamWidth", 0.22)
				local tt = e.t % (dur + cool)
				if e.grads then
					local live = tt < dur
					local off = -2
					if live then
						local span = 0.5 + w
						off = -span + (tt / dur) * span * 2
					end
					for gi = 1, #e.grads do
						e.grads[gi].Offset = Vector2.new(off, 0)
						local host = e.grads[gi].Parent
						if host and host:IsA("GuiObject") then
							if host.Visible ~= live then host.Visible = live end
							if live and host:IsA("TextLabel") and (e.el:IsA("TextLabel") or e.el:IsA("TextButton")) then -- both text classes share the original's spill
								if host.TextSize ~= e.el.TextSize then host.TextSize = e.el.TextSize end
								if host.TextScaled ~= e.el.TextScaled then host.TextScaled = e.el.TextScaled end
							end
						end
					end
				end
			elseif e.kind == "gleamG" then
				if e.parts == nil then
					local w0 = attr(e.el, "GleamWidth", 0.22)
					local gw0 = math.max(1, e.el.AbsoluteSize.X)
					local found = {}
					if gw0 > 1 then
						for _, d in ipairs(e.el:GetDescendants()) do
							local isText = d:IsA("TextLabel") or d:IsA("TextButton")
							if (isText or d:IsA("ImageLabel") or d:IsA("ImageButton")) -- overlays excluded by NAME: FW_Owned marks every imported instance, letters included
								and d.Name ~= "FW_GleamShine" and d.Name ~= "Background" then
								local dw = d.AbsoluteSize.X
								local pad = d:FindFirstChild("FW_TextPad")
								if pad and pad:IsA("UIPadding") then
									dw = dw * math.max(0, 1 - pad.PaddingLeft.Scale - pad.PaddingRight.Scale) -- the glyph copy lives inside the text spill's inset
								end
								if dw > 0 and (isText or dw < gw0 * 0.95) then -- only a group-sized IMAGE is a backdrop; a full-width title is still text
									local wl = math.clamp(w0 * gw0 / math.max(1, dw), 0.05, 0.6) -- capped: an uncapped band lit each letter WHOLE, a square flash instead of a sheen
									found[#found + 1] = { el = d, grads = gleamShine(d, wl) }
								end
							end
						end
					end
					if #found > 0 then
						e.parts = found
					else
						e.waited = e.waited + dt
						if e.waited > 2 then -- a group with genuinely nothing inside: the single sheen
							e.kind = "gleam"
							e.w = w0
							e.grads = gleamShine(e.el, w0)
						end
						continue
					end
				end
				local dur = math.max(0.02, attr(e.el, "GleamSpeed", 0.8))
				local cool = attr(e.el, "GleamCooldown", 2)
				local w = attr(e.el, "GleamWidth", 0.22)
				local tt = e.t % (dur + cool)
				local live = tt < dur
				local gp = e.el.AbsolutePosition.X
				local gw = math.max(1, e.el.AbsoluteSize.X)
				local m = 0.5 + w
				local c = -m + (tt / dur) * (1 + 2 * m) -- the band's centre, in GROUP fractions
				for pi = 1, #e.parts do
					local p = e.parts[pi]
					if p.el.Parent then
						for gi = 1, #p.grads do
							local host = p.grads[gi].Parent
							if host and host:IsA("GuiObject") then
								local px = (host.AbsolutePosition.X - gp) / gw
								local pw = math.max(0.001, host.AbsoluteSize.X / gw) -- use the rendered copy, not its parent's expanded text-spill box
								local off = live and ((c - px) / pw - 0.5) or -10 -- the ONE light, in this letter's own fractions
								p.grads[gi].Offset = Vector2.new(off, 0)
								if host.Visible ~= live then host.Visible = live end
								if live and host:IsA("TextLabel") and (p.el:IsA("TextLabel") or p.el:IsA("TextButton")) then
									if host.TextSize ~= p.el.TextSize then host.TextSize = p.el.TextSize end
									if host.TextScaled ~= p.el.TextScaled then host.TextScaled = p.el.TextScaled end
								end
							end
						end
					end
				end
			elseif e.kind == "pixels" then
				e.acc = e.acc + dt * e.rate
				while e.acc >= 1 do
					e.acc = e.acc - 1
					local f = e.cells[math.random(#e.cells)]
					if f then
						if e.vary then
							local kk = 0.3 + math.random() * 1.4
							f.Size = UDim2.fromScale(e.cw * kk, e.ch * kk)
						else
							f.Size = UDim2.fromScale(e.cw, e.ch)
						end
						local lit = 1 - e.alpha * (0.55 + 0.45 * math.random()) -- each twinkle its own brightness
						TweenService:Create(f, TweenInfo.new(0.14, Enum.EasingStyle.Quad, Enum.EasingDirection.Out),
							{ BackgroundTransparency = lit }):Play() -- the preview's envelope: fast lift, hold, slow fall
						local hold = 0.16 + math.random() * 0.48
						local fall = 0.35 + math.random() * 0.45
						task.delay(hold, function()
							if f.Parent then
								TweenService:Create(f, TweenInfo.new(fall, Enum.EasingStyle.Quad, Enum.EasingDirection.In),
									{ BackgroundTransparency = 1 }):Play()
							end
						end)
					end
				end
			end
		end
	end
	for sc, v in pairs(scaleAcc) do -- one write per property: effects multiply, never overwrite
		sc.Value = v
	end
	for el, d in pairs(rotAcc) do
		fwRotSet(el, "r_juice", d)
	end
	if dead then
		for i = #dead, 1, -1 do
			table.remove(idle, dead[i])
		end
	end
end
task.delay(0.4, function() -- after the 3D host has had its turn
	local flat, deep = 0, 0
	for _, e in ipairs(idle) do
		if e.kind == "pulse" then
			if e.el:GetAttribute("FW_3DHosted") then deep = deep + 1 else flat = flat + 1 end
		end
	end
	print(("[Framewisp] juice: %d effect(s) on %s | pulse: %d smooth (3D host), %d on the pixel grid")
		:format(#idle, gui:GetFullName(), deep, flat))
end)
local told = false
RunService.RenderStepped:Connect(function(dt) -- one bad frame must not stop every effect
	local ok, err = pcall(tickIdle, dt)
	if not ok and not told then
		told = true
		warn("[Framewisp] effects: " .. tostring(err))
	end
end)
]==]
	stampRuntime(juice)
	juice:SetAttribute("FWv", 29)
	juice.Parent = screen
	end

	do
		dropIfOurs(screen, "FramewispBlink", 2)
	end
	if hasBlink and not screen:FindFirstChild("FramewispBlink") then
	local blink = Instance.new("LocalScript")
	blink.Name = "FramewispBlink"
	blink.Source = [==[
-- Framewisp: _blink — the layer disappears and comes back, forever.
-- Visible/hidden seconds, fade time and a start delay come from the plugin;
-- a Studio attribute (BlinkOn / BlinkOff / BlinkFade / BlinkDelay) wins.
-- Safe to delete: the layer simply stays visible.
local TweenService = game:GetService("TweenService")
local RunService = game:GetService("RunService")
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end

local FADE_PROPS = {
	ImageLabel = { "ImageTransparency", "BackgroundTransparency" },
	ImageButton = { "ImageTransparency", "BackgroundTransparency" },
	TextLabel = { "TextTransparency", "BackgroundTransparency", "TextStrokeTransparency" },
	TextButton = { "TextTransparency", "BackgroundTransparency", "TextStrokeTransparency" },
	TextBox = { "TextTransparency", "BackgroundTransparency" },
	Frame = { "BackgroundTransparency" },
	ScrollingFrame = { "BackgroundTransparency" },
	CanvasGroup = { "GroupTransparency" },
	UIStroke = { "Transparency" },
}

local function num(el, manual, auto, def)
	local v = el:GetAttribute(manual)
	if type(v) ~= "number" then v = el:GetAttribute(auto) end
	if type(v) ~= "number" then v = def end
	return v
end

local function collect(root)
	local parts = {}
	local function add(inst)
		local props = FADE_PROPS[inst.ClassName]
		if not props then return end
		for _, prop in ipairs(props) do
			local ok, rest = pcall(function() return inst[prop] end)
			if ok and type(rest) == "number" then
				parts[#parts + 1] = { inst = inst, prop = prop, rest = rest }
			end
		end
	end
	add(root)
	local function under(inst) -- an arrow or a card shows and hides itself: never faded from here
		for _, c in ipairs(inst:GetChildren()) do
			if not (c:GetAttribute("FigmaPointer") or c:GetAttribute("FigmaCard")) then add(c); under(c) end
		end
	end
	under(root)
	return parts
end

local targets = {}
for _, d in ipairs(fwAll()) do
	if d:GetAttribute("FigmaBlink") and d:IsA("GuiObject") then
		targets[#targets + 1] = { el = d, parts = collect(d) }
	end
end
if #targets == 0 then return end

local function fade(t, hidden, seconds)
	for _, part in ipairs(t.parts) do
		if part.inst.Parent then
			local goal = hidden and 1 or part.rest
			if seconds <= 0.001 then
				pcall(function() part.inst[part.prop] = goal end)
			else
				TweenService:Create(part.inst, TweenInfo.new(seconds, Enum.EasingStyle.Quad), { [part.prop] = goal }):Play()
			end
		end
	end
end

for _, t in ipairs(targets) do
	task.spawn(function()
		local el = t.el
		task.wait(num(el, "BlinkDelay", "FigmaBlinkDelay", 0))
		while el.Parent do
			local fadeS = math.max(0, num(el, "BlinkFade", "FigmaBlinkFade", 0.25))
			local onS = math.max(0.05, num(el, "BlinkOn", "FigmaBlinkOn", 1.2))
			local offS = math.max(0.05, num(el, "BlinkOff", "FigmaBlinkOff", 0.8))
			task.wait(onS)
			if not el.Parent then break end
			fade(t, true, fadeS)
			task.wait(offS + fadeS)
			if not el.Parent then break end
			fade(t, false, fadeS)
			task.wait(fadeS)
		end
	end)
end
]==]
	stampRuntime(blink)
	blink:SetAttribute("FWv", 2)
	blink.Parent = screen
	end

	do
		dropIfOurs(screen, "FramewispFadein", 2)
	end
	if hasFadein and not screen:FindFirstChild("FramewispFadein") then
	local fadein = Instance.new("LocalScript")
	fadein.Name = "FramewispFadein"
	fadein.Source = [==[
-- Framewisp: _fadein — the layer arrives from nothing, every time it appears.
-- Fade time and start delay come from the plugin; a Studio attribute
-- (FadeinTime / FadeinDelay) wins. Safe to delete: the layer stays visible.
local TweenService = game:GetService("TweenService")
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end

local FADE_PROPS = {
	ImageLabel = { "ImageTransparency", "BackgroundTransparency" },
	ImageButton = { "ImageTransparency", "BackgroundTransparency" },
	TextLabel = { "TextTransparency", "BackgroundTransparency", "TextStrokeTransparency" },
	TextButton = { "TextTransparency", "BackgroundTransparency", "TextStrokeTransparency" },
	TextBox = { "TextTransparency", "BackgroundTransparency" },
	Frame = { "BackgroundTransparency" },
	ScrollingFrame = { "BackgroundTransparency" },
	CanvasGroup = { "GroupTransparency" },
	UIStroke = { "Transparency" },
}

local function num(el, manual, auto, def)
	local v = el:GetAttribute(manual)
	if type(v) ~= "number" then v = el:GetAttribute(auto) end
	if type(v) ~= "number" then v = def end
	return v
end

local function collect(root)
	local parts = {}
	local function add(inst)
		local props = FADE_PROPS[inst.ClassName]
		if not props then return end
		for _, prop in ipairs(props) do
			local ok, rest = pcall(function() return inst[prop] end)
			if ok and type(rest) == "number" then
				parts[#parts + 1] = { inst = inst, prop = prop, rest = rest }
			end
		end
	end
	add(root)
	local function under(inst) -- an arrow or a card shows and hides itself: never faded from here
		for _, c in ipairs(inst:GetChildren()) do
			if not (c:GetAttribute("FigmaPointer") or c:GetAttribute("FigmaCard")) then add(c); under(c) end
		end
	end
	under(root)
	return parts
end

local function shown(el) -- a panel that _open shows flips ITS Visible, never the layer's
	local n = el
	while n and n:IsA("GuiObject") do
		if not n.Visible then return false end
		n = n.Parent
	end
	return true
end

local function hide(t)
	for _, part in ipairs(t.parts) do
		if part.inst.Parent then pcall(function() part.inst[part.prop] = 1 end) end
	end
end

local function play(t)
	t.gen = (t.gen or 0) + 1
	local gen, el = t.gen, t.el
	hide(t)
	task.spawn(function()
		local wait0 = math.max(0, num(el, "FadeinDelay", "FigmaFadeinDelay", 0))
		if wait0 > 0 then task.wait(wait0) end
		if t.gen ~= gen or not el.Parent then return end -- hidden again mid-delay: that run is stale
		local secs = math.max(0.02, num(el, "FadeinTime", "FigmaFadeinTime", 0.35))
		local info = TweenInfo.new(secs, Enum.EasingStyle.Quad, Enum.EasingDirection.Out)
		for _, part in ipairs(t.parts) do
			if part.inst.Parent then
				TweenService:Create(part.inst, info, { [part.prop] = part.rest }):Play()
			end
		end
	end)
end

local targets = {}
for _, d in ipairs(fwAll()) do
	if d:GetAttribute("FigmaFadein") and d:IsA("GuiObject") then
		targets[#targets + 1] = { el = d, parts = collect(d) }
	end
end
if #targets == 0 then return end

for _, t in ipairs(targets) do
	t.was = shown(t.el)
	local n = t.el
	while n and n:IsA("GuiObject") do
		n:GetPropertyChangedSignal("Visible"):Connect(function()
			local now = shown(t.el)
			if now and not t.was then play(t) end
			t.was = now
		end)
		n = n.Parent
	end
	if t.was then play(t) else hide(t) end
end
]==]
	stampRuntime(fadein)
	fadein:SetAttribute("FWv", 2)
	fadein.Parent = screen
	end

	do
		dropIfOurs(screen, "FramewispBurst", 2)
	end
	if hasBurst and not screen:FindFirstChild("FramewispBurst") then
	local burst = Instance.new("LocalScript")
	burst.Name = "FramewispBurst"
	-- _burst: the particles draw UNDER the button and OVER the card it sits on — a
	-- layer one ZIndex step below the button in the button's own parent. The
	-- conversion leaves that odd step free under every layer (restack), so the order
	-- holds in Sibling and Global mode alike. A parent that lays its children out
	-- would take the layer for one of its items, so the layer climbs to the first
	-- parent nothing lays out and sits under the whole row. Built lazily on the first
	-- press: by then the other runtimes have finished slotting buttons into wrappers.
	-- Every particle: out along its own ray with an ease-out, a quick pop in, then a
	-- fade that always ends fully transparent (and a shrink, when asked for).
	burst.Source = [==[
-- Framewisp: _burst — particles fly out of a button on every press.
-- Count, time in the air, reach, start transparency, size, spin and colour come
-- from the plugin; a Studio attribute without the Figma prefix wins (BurstCount,
-- BurstTime, BurstDist, BurstAlpha, BurstSize, BurstSizeMax, BurstShrink,
-- BurstSpin, BurstSpinSpeed, BurstColor). Fire one from your own code with
--   button:SetAttribute("Burst", (button:GetAttribute("Burst") or 0) + 1)
-- Safe to delete: the button keeps working, it only stops throwing particles.
local RunService = game:GetService("RunService")
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end

local MAX_LIVE = 240 -- every particle on screen at once, all buttons together
local live = {}
local spare = { dot = {}, img = {} }
local layers = {}
local conn = nil

local function num(el, manual, auto, def, lo, hi)
	local v = el:GetAttribute(manual)
	if type(v) ~= "number" then v = el:GetAttribute(auto) end
	if type(v) ~= "number" or v ~= v then v = def end
	if lo and v < lo then v = lo end
	if hi and v > hi then v = hi end
	return v
end

local function rgb(n)
	n = math.floor(n)
	return Color3.fromRGB(math.floor(n / 65536) % 256, math.floor(n / 256) % 256, n % 256)
end

local function laidOut(p)
	return p ~= nil and (p:FindFirstChildWhichIsA("UIGridLayout") ~= nil or p:FindFirstChildWhichIsA("UIListLayout") ~= nil
		or p:FindFirstChildWhichIsA("UITableLayout") ~= nil or p:FindFirstChildWhichIsA("UIPageLayout") ~= nil)
end

local function shown(el)
	local n = el
	while n and n:IsA("GuiObject") do
		if not n.Visible then return false end
		n = n.Parent
	end
	return true
end

local function anchorOf(el) -- the first ancestor whose parent does NOT lay its children out
	local a = el
	while a.Parent and a.Parent:IsA("GuiObject") and laidOut(a.Parent) do a = a.Parent end
	return a
end

local function layerFor(el)
	local anchor = anchorOf(el)
	local host = anchor.Parent
	if not host or laidOut(host) then return nil end
	local layer = layers[el]
	if not (layer and layer.Parent == host) then
		if layer then layer:Destroy() end
		layer = Instance.new("Frame")
		layer.Name = el.Name .. "_Burst"
		layer.BackgroundTransparency = 1
		layer.BorderSizePixel = 0
		layer.ClipsDescendants = false
		layer.Active = false
		layer.Selectable = false
		layer:SetAttribute("FW_Owned", true)
		layer:SetAttribute("FW_BurstLayer", true)
		layer.Parent = host
		layers[el] = layer
	end
	layer.ZIndex = anchor.ZIndex - 1 -- under the button, over the card: the odd step the import leaves free
	return layer
end

local function cover(layer, el) -- the layer takes the button's box, rotation included
	local host = layer.Parent
	if el.Parent == host then -- same parent: copy the geometry
		layer.AnchorPoint = el.AnchorPoint
		layer.Position = el.Position
		layer.Size = el.Size
		layer.Rotation = el.Rotation
		return true
	end
	local hp, hs = host.AbsolutePosition, host.AbsoluteSize -- in a laid-out row: measured on screen
	if host:IsA("ScrollingFrame") then
		local cs = host.AbsoluteCanvasSize
		if cs and cs.X > 0 and cs.Y > 0 then hp = hp - host.CanvasPosition; hs = cs end
	end
	if not hs or hs.X < 1 or hs.Y < 1 then return false end
	local ep, es = el.AbsolutePosition, el.AbsoluteSize
	layer.AnchorPoint = Vector2.new(0, 0)
	layer.Rotation = 0
	layer.Position = UDim2.fromScale((ep.X - hp.X) / hs.X, (ep.Y - hp.Y) / hs.Y)
	layer.Size = UDim2.fromScale(es.X / hs.X, es.Y / hs.Y)
	return true
end

local function template(el) -- the picture uploaded in the plugin; nil = circles
	for _, c in ipairs(el:GetChildren()) do
		if c:IsA("ImageLabel") and c:GetAttribute("FigmaBurstImg") and c.Image ~= "" then return c end
	end
	return nil
end

local function take(tpl)
	local kind = tpl and "img" or "dot"
	local p = table.remove(spare[kind])
	if not p then
		if tpl then
			p = Instance.new("ImageLabel")
			p.BackgroundTransparency = 1
			p.ScaleType = Enum.ScaleType.Fit
		else
			p = Instance.new("Frame")
			p.BorderSizePixel = 0
			local round = Instance.new("UICorner")
			round.CornerRadius = UDim.new(0.5, 0)
			round.Parent = p
		end
		p.Name = "BurstBit"
		p.AnchorPoint = Vector2.new(0.5, 0.5)
		p.Active = false
		p:SetAttribute("FW_Owned", true)
	end
	if tpl then
		p.Image = tpl.Image
		p.ImageRectOffset = tpl.ImageRectOffset
		p.ImageRectSize = tpl.ImageRectSize
	end
	return p, kind
end

local function give(b)
	b.p.Parent = nil
	local pool = spare[b.kind]
	if #pool < MAX_LIVE then pool[#pool + 1] = b.p else b.p:Destroy() end
end

local function paint(b)
	local p = math.min(1, math.max(0, b.t) / b.life)
	local e = 1 - (1 - p) ^ 3 -- out fast, lands soft
	local x = b.x0 + (b.x1 - b.x0) * e
	local y = b.y0 + (b.y1 - b.y0) * e
	local g = p < 0.12 and (0.35 + 0.65 * (p / 0.12)) or 1 -- pops in
	if b.shrink and p > 0.12 then g = math.max(0, 1 - ((p - 0.12) / 0.88) ^ 2) end
	local f = p <= 0.4 and 0 or ((p - 0.4) / 0.6) ^ 1.5 -- always fades out to nothing
	local tr = b.a0 + (1 - b.a0) * f
	if b.t < 0 then tr = 1 end -- still waiting for its turn
	local s = b.size * g
	b.p.Position = UDim2.fromScale(x / b.W, y / b.H)
	b.p.Size = UDim2.fromScale(s / b.W, s / b.H)
	b.p.Rotation = b.rot0 + b.spin * b.t
	if b.kind == "img" then b.p.ImageTransparency = tr else b.p.BackgroundTransparency = tr end
end

local function step(dt)
	for i = #live, 1, -1 do
		local b = live[i]
		b.t = b.t + dt
		if b.t >= b.life or not b.layer.Parent or b.p.Parent ~= b.layer then
			table.remove(live, i)
			give(b)
		else
			paint(b)
		end
	end
	if #live == 0 and conn then
		conn:Disconnect()
		conn = nil
	end
end

local function emit(el)
	if not shown(el) then return end
	local layer = layerFor(el)
	if not layer or not cover(layer, el) then return end
	local W, H = el.AbsoluteSize.X, el.AbsoluteSize.Y
	if W < 1 or H < 1 then return end
	local k = W / num(el, "FigmaBurstW", "FigmaBurstW", W, 1) -- screen px per design px
	local count = math.floor(num(el, "BurstCount", "FigmaBurstCount", 12, 1, 200) + 0.5)
	local life = num(el, "BurstTime", "FigmaBurstTime", 0.6, 0.05, 10)
	local reach = num(el, "BurstDist", "FigmaBurstDist", 0.6, 0, 10) * math.min(W, H)
	local a0 = num(el, "BurstAlpha", "FigmaBurstAlpha", 0, 0, 0.95)
	local sMin = num(el, "BurstSize", "FigmaBurstSize", 12, 1, 500)
	local sMax = math.max(sMin, num(el, "BurstSizeMax", "FigmaBurstSizeMax", 12, 1, 500))
	local shrink = num(el, "BurstShrink", "FigmaBurstShrink", 1, 0, 1) >= 0.5
	local spin = 0
	if num(el, "BurstSpin", "FigmaBurstSpin", 0, 0, 1) >= 0.5 then
		spin = num(el, "BurstSpinSpeed", "FigmaBurstSpinSpeed", 360, 0, 3600)
	end
	local colour = rgb(num(el, "BurstColor", "FigmaBurstColor", 16777215, 0, 16777215))
	local scatter = num(el, "BurstRandom", "FigmaBurstRandom", 0, 0, 1) >= 0.5 -- random points on the edge
	local tpl = template(el)
	local phase = math.random() * math.pi * 2
	for i = 1, count do
		if #live >= MAX_LIVE then break end
		local x0, y0, x1, y1, wait = 0, 0, 0, 0, 0
		if scatter then
			local per = 2 * (W + H)
			local r = math.random() * per
			local ex, ey, nx, ny
			if r < W then ex, ey, nx, ny = r, 0, 0, -1
			elseif r < W + H then ex, ey, nx, ny = W, r - W, 1, 0
			elseif r < 2 * W + H then ex, ey, nx, ny = W - (r - W - H), H, 0, 1
			else ex, ey, nx, ny = 0, H - (r - 2 * W - H), -1, 0 end
			local tilt = (math.random() - 0.5) * 1.4 -- up to ±40° off the edge's normal
			local sdx = nx * math.cos(tilt) - ny * math.sin(tilt)
			local sdy = nx * math.sin(tilt) + ny * math.cos(tilt)
			local inset = 0.06 * math.min(W, H)
			local len = inset + reach * (0.7 + math.random() * 0.6)
			x0, y0 = ex - nx * inset, ey - ny * inset
			x1, y1 = x0 + sdx * len, y0 + sdy * len
			if i > math.ceil(count * 0.35) then wait = math.random() * 0.25 * life end -- a third at once, the rest trickle
		else
			local th = phase + (i - 1 + math.random() * 0.6) / count * math.pi * 2
			local dx, dy = math.cos(th), math.sin(th)
			local edge = math.min((W / 2) / math.max(1e-6, math.abs(dx)), (H / 2) / math.max(1e-6, math.abs(dy)))
			local r0, r1 = edge * 0.8, edge + reach * (0.7 + math.random() * 0.6) -- born under the edge, out past it
			x0, y0 = W / 2 + dx * r0, H / 2 + dy * r0
			x1, y1 = W / 2 + dx * r1, H / 2 + dy * r1
		end
		local p, kind = take(tpl)
		if kind == "img" then p.ImageColor3 = colour else p.BackgroundColor3 = colour end
		p.ZIndex = layer.ZIndex
		local b = {
			p = p, kind = kind, layer = layer, W = W, H = H, t = -wait,
			life = life * (0.85 + math.random() * 0.3),
			x0 = x0, y0 = y0, x1 = x1, y1 = y1,
			size = (sMin + (sMax - sMin) * math.random()) * k,
			a0 = a0, shrink = shrink,
			rot0 = kind == "img" and math.random() * 360 or 0,
			spin = spin * (math.random() < 0.5 and -1 or 1) * (0.7 + math.random() * 0.6),
		}
		paint(b)
		p.Parent = layer
		live[#live + 1] = b
	end
	if not conn and #live > 0 then conn = RunService.Heartbeat:Connect(step) end
end

local count = 0
for _, d in ipairs(fwAll()) do
	if d:GetAttribute("FigmaBurst") and d:IsA("GuiObject") and not d:GetAttribute("FW_BurstWired") then
		d:SetAttribute("FW_BurstWired", true)
		local fire = function() emit(d) end
		local btn = d:IsA("GuiButton") and d or d:FindFirstAncestorWhichIsA("GuiButton")
		if btn then
			btn.Activated:Connect(fire)
		else
			d.InputBegan:Connect(function(input)
				local t = input.UserInputType
				if t == Enum.UserInputType.MouseButton1 or t == Enum.UserInputType.Touch then fire() end
			end)
		end
		d:GetAttributeChangedSignal("Burst"):Connect(fire)
		count = count + 1
	end
end
if count > 0 then
	local okv, v = pcall(function() return script:GetAttribute("FWv") end)
	print(("[Framewisp] _burst v%s: %d button%s throw particles on press"):format(tostring(okv and v or "?"), count, count == 1 and "" or "s"))
end
]==]
	stampRuntime(burst)
	burst:SetAttribute("FWv", 2)
	burst.Parent = screen
	end

	do
		dropIfOurs(screen, "FramewispTypewriter", 1)
	end
	if hasType and not screen:FindFirstChild("FramewispTypewriter") then
	local typewriter = Instance.new("LocalScript")
	typewriter.Name = "FramewispTypewriter"
	typewriter.Source = [==[
-- Framewisp: _type — Unicode-safe native text reveal without rewriting Text.
-- TypeMode: 0 once per text/restart, 1 loop; hidden panels pause their clock.
-- TypeRate (graphemes/sec, 1..120), TypeDelay (0..10 sec), TypePause (.1..10 sec)
-- override exported FigmaType*. TextLabel/TextButton only; TextBox input is untouched.
-- Increment TypeComplete to show all and stop a loop; increment TypeRestart to replay.
-- RichText/localization use the engine's ContentText and utf8.graphemes. Full layout
-- remains intact. FW_ReduceMotion completes immediately. Removing the tag/runtime
-- restores the previous MaxVisibleGraphemes. No instances/assets are generated.
local RunService = game:GetService("RunService")
local gui = script.Parent
local roots = { gui }
for _, v in ipairs(gui:GetChildren()) do
	if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then roots[#roots + 1] = v.Value end
end
local MAX_TEXTS, MAX_GRAPHEMES = 256, 32768
local states, connections = {}, {}
local tracked, stopped, warned = 0, false, false
local function finite(value)
	return type(value) == "number" and value == value and math.abs(value) ~= math.huge
end
local function number(el, key, fallback, lo, hi)
	local value = el:GetAttribute(key)
	if not finite(value) then value = el:GetAttribute("Figma" .. key) end
	if not finite(value) then return fallback end
	return math.clamp(value, lo, hi)
end
local function tagged(el)
	local value = el:GetAttribute("FigmaType")
	return value ~= nil and value ~= false and value ~= 0
end
local function inside(el)
	for _, root in ipairs(roots) do if el == root or el:IsDescendantOf(root) then return true end end
	return false
end
local function visible(el)
	local p = el
	while p do
		if p:IsA("GuiObject") and not p.Visible then return false end
		if (p:IsA("ScreenGui") or p:IsA("SurfaceGui") or p:IsA("BillboardGui")) and not p.Enabled then return false end
		p = p.Parent
	end
	return true
end
local function reduced(el)
	local p = el
	while p do if p:GetAttribute("FW_ReduceMotion") == true then return true end; p = p.Parent end
	return gui:GetAttribute("FW_ReduceMotion") == true
end
local function config(el)
	return {
		mode = math.floor(number(el, "TypeMode", 0, 0, 1) + .5),
		rate = number(el, "TypeRate", 30, 1, 120), delay = number(el, "TypeDelay", 0, 0, 10),
		pause = number(el, "TypePause", 2, .1, 10),
	}
end
local function restoreMirror(st, el)
	local entry = st.mirrors[el]; if not entry then return end
	st.mirrors[el] = nil
	entry.hook:Disconnect()
	el.MaxVisibleGraphemes = finite(entry.prior) and entry.prior or -1
end
local function syncMirrors(st)
	local el, parent = st.el, st.el.Parent
	if st.mirrorParent ~= parent then
		for _, hook in ipairs(st.parentHooks) do hook:Disconnect() end
		table.clear(st.parentHooks); st.mirrorParent = parent; st.mirrorsDirty = true
		if parent then
			local function dirty() st.mirrorsDirty = true end
			st.parentHooks[#st.parentHooks + 1] = parent.ChildAdded:Connect(dirty)
			st.parentHooks[#st.parentHooks + 1] = parent.ChildRemoved:Connect(dirty)
		end
	end
	if not st.mirrorsDirty then return end
	st.mirrorsDirty = false
	local identity = el:GetAttribute("FigmaNodeId") or el.Name
	for shadow in pairs(st.mirrors) do
		if shadow.Parent ~= parent or shadow:GetAttribute("FigmaTypeMirrorFor") ~= identity then restoreMirror(st, shadow) end
	end
	if not parent then return end
	for _, shadow in ipairs(parent:GetChildren()) do
		if shadow ~= el and shadow:IsA("TextLabel") and shadow:GetAttribute("FigmaTypeMirrorFor") == identity and not st.mirrors[shadow] then
			local entry = { prior = shadow.MaxVisibleGraphemes }
			st.mirrors[shadow] = entry
			entry.hook = shadow:GetPropertyChangedSignal("Parent"):Connect(function()
				if shadow.Parent ~= el.Parent then restoreMirror(st, shadow) end
			end)
			shadow.MaxVisibleGraphemes = el.MaxVisibleGraphemes
		end
	end
end
local function write(st, value)
	if st.el.MaxVisibleGraphemes ~= value then st.el.MaxVisibleGraphemes = value end
	for shadow in pairs(st.mirrors) do if shadow.MaxVisibleGraphemes ~= value then shadow.MaxVisibleGraphemes = value end end
end
local function complete(st, manual)
	st.phase = "done"; st.progress = st.count or 0; st.manual = manual or false
	write(st, -1)
end
local function count(content)
	local ok, result = pcall(function()
		local n = 0
		for _ in utf8.graphemes(content) do
			n += 1; if n > MAX_GRAPHEMES then return nil end
		end
		return n
	end)
	if ok then return result end
	return nil
end
local function reset(st, cfg)
	st.mode = cfg.mode; st.progress = 0; st.remaining = cfg.delay; st.manual = false; st.wasReduced = false
	st.phase = cfg.delay > 0 and "delay" or "reveal"
	if st.count == nil or st.count == 0 then complete(st, false)
	elseif reduced(st.el) then st.wasReduced = true; complete(st, false)
	else write(st, 0) end
end
local function refresh(st, force)
	local el = st.el
	local text, content, rich = el.Text, el.ContentText, el.RichText
	local changed = st.text ~= text or st.content ~= content or st.rich ~= rich
	st.dirty = false
	if changed or force then
		st.text, st.content, st.rich = text, content, rich
		st.count = count(content)
		reset(st, config(el))
	end
end
local function enable(st)
	if st.active then return end
	st.active = true; st.prior = st.el.MaxVisibleGraphemes; st.mirrorsDirty = true
	syncMirrors(st)
	refresh(st, true)
end
local function disable(st)
	if not st.active then return end
	st.active = false
	for shadow in pairs(st.mirrors) do restoreMirror(st, shadow) end
	write(st, finite(st.prior) and st.prior or -1)
	st.prior = nil
end
local function dispose(el)
	local st = states[el]; if not st then return end
	states[el] = nil; tracked -= 1
	disable(st)
	for _, hook in ipairs(st.hooks) do hook:Disconnect() end
	for _, hook in ipairs(st.parentHooks) do hook:Disconnect() end
end
local function wire(el)
	if stopped or states[el] or not (el:IsA("TextLabel") or el:IsA("TextButton")) then return end
	if tracked >= MAX_TEXTS then
		if not warned then warned = true; warn("[Framewisp] _type text limit (256) reached; extra text layers were left intact.") end
		return
	end
	tracked += 1
	local st = { el = el, active = false, dirty = true, hooks = {}, mirrors = {}, parentHooks = {}, lastComplete = el:GetAttribute("TypeComplete"), lastRestart = el:GetAttribute("TypeRestart") }
	states[el] = st
	local function current() return not stopped and states[el] == st end
	for _, prop in ipairs({ "Text", "ContentText", "RichText" }) do
		st.hooks[#st.hooks + 1] = el:GetPropertyChangedSignal(prop):Connect(function() if current() then st.dirty = true end end)
	end
	st.hooks[#st.hooks + 1] = el:GetAttributeChangedSignal("FigmaType"):Connect(function()
		if not current() then return end
		if tagged(el) then enable(st) else disable(st) end
	end)
	for _, key in ipairs({ "TypeComplete", "TypeRestart" }) do
		st.hooks[#st.hooks + 1] = el:GetAttributeChangedSignal(key):Connect(function()
			if not current() then return end
			local value = el:GetAttribute(key)
			local lastKey = key == "TypeComplete" and "lastComplete" or "lastRestart"
			if finite(value) and value ~= st[lastKey] and st.active and tagged(el) then
				if key == "TypeRestart" then refresh(st, true)
				else
					if st.dirty then refresh(st, false) end
					st.mode = config(el).mode; complete(st, true) -- mode + skip may arrive before the same render frame
				end
			end
			st[lastKey] = value
		end)
	end
	st.hooks[#st.hooks + 1] = el.Destroying:Connect(function() dispose(el) end)
	if tagged(el) then enable(st) end
end
for _, root in ipairs(roots) do
	local descendants = root:GetDescendants()
	for _, d in ipairs(descendants) do if tagged(d) then wire(d) end end
	for _, d in ipairs(descendants) do wire(d) end
	connections[#connections + 1] = root.DescendantAdded:Connect(wire)
	connections[#connections + 1] = root.DescendantRemoving:Connect(function(d)
		for _, st in pairs(states) do if st.mirrors[d] then restoreMirror(st, d) end end
		if states[d] then dispose(d) end
	end)
end
connections[#connections + 1] = RunService.RenderStepped:Connect(function(dt)
	if stopped then return end
	for el, st in pairs(states) do
		if not inside(el) or not el.Parent then dispose(el); continue end
		if not st.active or not tagged(el) then continue end
		syncMirrors(st)
		if st.dirty then refresh(st, false) end
		local cfg = config(el)
		if st.mode ~= cfg.mode then reset(st, cfg) end
		if reduced(el) then complete(st, st.manual); st.wasReduced = true; continue end
		if st.wasReduced then
			st.wasReduced = false
			if cfg.mode == 1 and not st.manual and st.count and st.count > 0 then st.phase = "hold"; st.remaining = cfg.pause end
		end
		if not visible(el) or st.manual or not st.count or st.count == 0 then continue end
		if st.phase == "done" then
			if cfg.mode == 0 then continue end
			st.phase = "hold"; st.remaining = cfg.pause
		end
		local budget = finite(dt) and math.clamp(dt, 0, .25) or 0
		for _ = 1, 4 do
			if st.phase == "delay" or st.phase == "hold" then
				local used = math.min(budget, st.remaining)
				budget -= used; st.remaining -= used
				if st.remaining > 0 then break end
				if st.phase == "hold" then reset(st, cfg) else st.phase = "reveal" end
			elseif st.phase == "reveal" then
				local used = math.min(budget, (st.count - st.progress) / cfg.rate)
				st.progress += used * cfg.rate; budget -= used
				if st.progress + 1e-7 >= st.count then
					complete(st, false)
					if cfg.mode == 0 then break end
					st.phase = "hold"; st.remaining = cfg.pause
				else write(st, math.floor(st.progress + 1e-7)); break end
			else break end
			if budget <= 0 then break end
		end
	end
end)
script.Destroying:Connect(function()
	stopped = true
	for _, connection in ipairs(connections) do connection:Disconnect() end
	for el in pairs(states) do dispose(el) end
end)
]==]
	stampRuntime(typewriter)
	typewriter:SetAttribute("FWv", 1)
	typewriter.Parent = screen
	end

	do
		dropIfOurs(screen, "FramewispSparkle", 3)
	end
	if hasSparkle and not screen:FindFirstChild("FramewispSparkle") then
	local sparkle = Instance.new("LocalScript")
	sparkle.Name = "FramewispSparkle"
	sparkle.Source = [==[
-- Framewisp: _sparkle — a local field of four-point twinkles, no image assets.
-- SparkleMode: 0 idle, 1 hover/gamepad focus, 2 manual reward pulse.
-- Trigger a reward with element:SetAttribute("Sparkle", (element:GetAttribute("Sparkle") or 0) + 1).
-- SparkleCount (1..24), Time, Size (design px), Color (packed RGB), Alpha,
-- Drift (design px/sec) and Spin (degrees/sec) override exported FigmaSparkle*.
-- SparkleSmooth: 1 (default) fades triggers in/out; 0 keeps the immediate gate.
-- SparkleFadeTime: .05..1 seconds, default .18. Hover return reverses from the
-- current alpha; outgoing stars finish without spawning another twinkle cycle.
-- The fixed pool caps at 96 stars per runtime and 64 emitters. Hidden emitters
-- pause their clocks and return visuals to the shared pool. FW_ReduceMotion hides
-- the decorative motion. Safe to delete: the design itself is never changed.
local RunService = game:GetService("RunService")
local gui = script.Parent
local roots = { gui }
for _, v in ipairs(gui:GetChildren()) do
	if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then roots[#roots + 1] = v.Value end
end
local MAX_PARTICLES, MAX_EMITTERS = 96, 64
local states, free, connections = {}, {}, {}
local created, emitters, stopped, warned = 0, 0, false, false
local function number(el, key, fallback, lo, hi)
	local value = el:GetAttribute(key)
	if type(value) ~= "number" or value ~= value or math.abs(value) == math.huge then value = el:GetAttribute("Figma" .. key) end
	if type(value) ~= "number" or value ~= value or math.abs(value) == math.huge then return fallback end
	return math.clamp(value, lo, hi)
end
local function tagged(el)
	local value = el:GetAttribute("FigmaSparkle")
	return value ~= nil and value ~= false and value ~= 0
end
local function inside(el)
	for _, root in ipairs(roots) do if el == root or el:IsDescendantOf(root) then return true end end
	return false
end
local function visible(el)
	local p = el
	while p do
		if p:IsA("GuiObject") and not p.Visible then return false end
		if (p:IsA("ScreenGui") or p:IsA("SurfaceGui") or p:IsA("BillboardGui")) and not p.Enabled then return false end
		p = p.Parent
	end
	return true
end
local function reduced(el)
	local p = el
	while p do if p:GetAttribute("FW_ReduceMotion") == true then return true end; p = p.Parent end
	return gui:GetAttribute("FW_ReduceMotion") == true
end
local function config(el)
	return {
		mode = math.floor(number(el, "SparkleMode", 0, 0, 2) + 0.5), count = math.floor(number(el, "SparkleCount", 8, 1, 24) + 0.5),
		life = number(el, "SparkleTime", 1.4, 0.25, 8), size = number(el, "SparkleSize", 16, 2, 80),
		color = math.floor(number(el, "SparkleColor", 16777215, 0, 16777215)), alpha = number(el, "SparkleAlpha", 0.1, 0, 0.95),
		drift = number(el, "SparkleDrift", 8, 0, 100), spin = number(el, "SparkleSpin", 30, -360, 360),
		smooth = number(el, "SparkleSmooth", 1, 0, 1) >= 0.5, fadeTime = number(el, "SparkleFadeTime", .18, .05, 1),
	}
end
local function destroyVisual(p)
	p.node:Destroy(); created -= 1
end
local function give(p)
	p.node.Parent = nil; p.node.Visible = false; free[#free + 1] = p
end
local function take()
	if #free > 0 then return table.remove(free) end
	if created >= MAX_PARTICLES then return nil end
	created += 1
	local node = Instance.new("Frame")
	node.Name = "FW_SparkleStar"; node.BackgroundTransparency = 1; node.BorderSizePixel = 0
	node.AnchorPoint = Vector2.new(0.5, 0.5); node.Active = false; node.Selectable = false
	node:SetAttribute("FW_Owned", true)
	local bits = {}
	for i = 1, 4 do
		local bit = Instance.new("Frame")
		bit.Name = i == 4 and "Bloom" or "Ray"; bit.BorderSizePixel = 0; bit.Active = false; bit.Selectable = false
		bit.AnchorPoint = Vector2.new(0.5, 0.5); bit.Position = UDim2.fromScale(0.5, 0.5)
		bit.BackgroundTransparency = 1; bit:SetAttribute("FW_Owned", true)
		if i == 1 then bit.Size = UDim2.fromScale(1, 0.1)
		elseif i == 2 then bit.Size = UDim2.fromScale(0.1, 1)
		elseif i == 3 then bit.Size = UDim2.fromScale(0.23, 0.23); bit.Rotation = 45
		else bit.Size = UDim2.fromScale(0.5, 0.5) end
		if i ~= 3 then
			local corner = Instance.new("UICorner"); corner.CornerRadius = UDim.new(0.5, 0); corner.Parent = bit
		end
		if i <= 2 then
			local gradient = Instance.new("UIGradient"); gradient.Rotation = i == 1 and 0 or 90
			gradient.Transparency = NumberSequence.new({ NumberSequenceKeypoint.new(0, 1), NumberSequenceKeypoint.new(0.5, 0), NumberSequenceKeypoint.new(1, 1) })
			gradient.Parent = bit
		end
		bit.Parent = node; bits[i] = bit
	end
	return { node = node, bits = bits }
end
local function release(st, destroy)
	for _, p in ipairs(st.particles) do if destroy then destroyVisual(p) else give(p) end end
	table.clear(st.particles)
	if st.layer then st.layer.Visible = false end
end
local function clearLayer(st)
	release(st, true)
	if st.layer then st.layer:Destroy(); st.layer = nil end
end
local function dispose(el)
	local st = states[el]; if not st then return end
	states[el] = nil; emitters -= 1
	for _, hook in ipairs(st.hooks) do hook:Disconnect() end
	for _, hook in ipairs(st.ownerHooks) do hook:Disconnect() end
	clearLayer(st)
end
local function hoverOwner(el)
	local p = el
	while p and p:IsA("GuiObject") do if p:IsA("GuiButton") then return p end; p = p.Parent end
	return el
end
local function bindOwner(st)
	local owner = hoverOwner(st.el); if owner == st.owner then return end
	for _, hook in ipairs(st.ownerHooks) do hook:Disconnect() end
	table.clear(st.ownerHooks); st.owner = owner; st.hovered = false; st.focused = false
	local function set(key, value) if not stopped and states[st.el] == st then st[key] = value end end
	st.ownerHooks[#st.ownerHooks + 1] = owner.MouseEnter:Connect(function() set("hovered", true) end)
	st.ownerHooks[#st.ownerHooks + 1] = owner.MouseLeave:Connect(function() set("hovered", false) end)
	st.ownerHooks[#st.ownerHooks + 1] = owner.SelectionGained:Connect(function() set("focused", true) end)
	st.ownerHooks[#st.ownerHooks + 1] = owner.SelectionLost:Connect(function() set("focused", false) end)
end
local function wire(el)
	if stopped or not el:IsA("GuiObject") or states[el] or not tagged(el) then return end
	if emitters >= MAX_EMITTERS then
		if not warned then warned = true; warn("[Framewisp] _sparkle emitter limit (64) reached; extra decorative emitters were skipped.") end
		return
	end
	emitters += 1
	local st = { el = el, mode = config(el).mode, time = 0, envelope = 0, emitting = false, particles = {}, samples = {}, hooks = {}, ownerHooks = {}, reward = false, lastTrigger = el:GetAttribute("Sparkle") }
	states[el] = st -- reserve before parenting helpers fires DescendantAdded
	for i = 1, 24 do st.samples[i] = { x = math.random(), y = math.random(), factor = 0.65 + math.random() * 0.5, phase = math.random(), angle = math.random() * 90, cycle = -1 } end
	bindOwner(st)
	st.hooks[#st.hooks + 1] = el:GetAttributeChangedSignal("Sparkle"):Connect(function()
		if stopped or states[el] ~= st or not tagged(el) then return end
		local value = el:GetAttribute("Sparkle")
		if config(el).mode == 2 and type(value) == "number" and value == value and math.abs(value) ~= math.huge and value ~= st.lastTrigger then
			st.mode = 2; st.reward = true; st.time = 0 -- mode + trigger may arrive before the same render frame
		end
		st.lastTrigger = value
	end)
	st.hooks[#st.hooks + 1] = el:GetAttributeChangedSignal("FigmaSparkle"):Connect(function()
		if states[el] == st and not tagged(el) then st.reward = false; st.envelope = 0; st.emitting = false; clearLayer(st) end
	end)
	st.hooks[#st.hooks + 1] = el.Destroying:Connect(function() dispose(el) end)
end
local function layer(st)
	if st.layer and st.layer.Parent == st.el then return st.layer end
	clearLayer(st)
	local wrap = Instance.new("Frame")
	wrap.Name = "FW_SparkleLayer"; wrap.BackgroundTransparency = 1; wrap.BorderSizePixel = 0
	wrap.Size = UDim2.fromScale(1, 1); wrap.ClipsDescendants = true; wrap.Active = false; wrap.Selectable = false
	wrap:SetAttribute("FW_Owned", true); wrap:SetAttribute("FW_SparkleLayer", true)
	st.layer = wrap; wrap.Parent = st.el
	return wrap
end
local function paint(st, cfg, emitting)
	local w, h = st.el.AbsoluteSize.X, st.el.AbsoluteSize.Y
	if w <= 1 or h <= 1 then release(st, false); return end
	local wrap = layer(st)
	local top = st.el.ZIndex
	for _, child in ipairs(st.el:GetChildren()) do if child ~= wrap and child:IsA("GuiObject") then top = math.max(top, child.ZIndex) end end
	wrap.ZIndex = top + 1; wrap.Visible = true
	while #st.particles > cfg.count do give(table.remove(st.particles)) end
	if emitting then
		while #st.particles < cfg.count do local p = take(); if not p then break end; st.particles[#st.particles + 1] = p; p.node.Parent = wrap end
	end
	local k = math.min(w / number(st.el, "SparkleW", w, 1, 100000), h / number(st.el, "SparkleH", h, 1, 100000))
	local color = Color3.fromRGB(math.floor(cfg.color / 65536) % 256, math.floor(cfg.color / 256) % 256, cfg.color % 256)
	for i, p in ipairs(st.particles) do
		local sample = st.samples[i]
		local phase, cycle
		if cfg.mode == 2 then phase = st.time / cfg.life - sample.phase * 0.6; cycle = 0
		else local q = st.time / cfg.life + sample.phase; cycle = math.floor(q); phase = q % 1 end
		if emitting then p.retireCycle = nil end -- re-entry retains the running cycle
		if p.retireCycle ~= nil and cycle ~= p.retireCycle then p.node.Visible = false; continue end
		p.node.Visible = phase >= 0 and phase <= 1
		if not p.node.Visible then continue end
		if cycle ~= sample.cycle then sample.cycle = cycle; sample.x = math.random(); sample.y = math.random() end
		local wave = math.sin(math.pi * phase)
		local size = math.min(math.min(w, h) * 0.6, cfg.size * k * sample.factor * (0.35 + 0.65 * wave))
		local margin = size * 0.72 -- every rotated particle stays within its own box, even where Roblox rectangle clipping ignores rotation
		local x = math.clamp(sample.x * w, margin, w - margin)
		local y = math.clamp(sample.y * h - cfg.drift * k * phase * cfg.life, margin, h - margin)
		p.node.Position = UDim2.fromOffset(x, y); p.node.Size = UDim2.fromOffset(size, size); p.node.Rotation = sample.angle + st.time * cfg.spin
		local strength = (1 - cfg.alpha) * wave * wave * st.envelope
		for j, bit in ipairs(p.bits) do
			bit.ZIndex = wrap.ZIndex; bit.BackgroundColor3 = color; bit.BackgroundTransparency = 1 - strength * (j == 4 and 0.22 or 1)
		end
	end
end
for _, root in ipairs(roots) do
	for _, d in ipairs(root:GetDescendants()) do wire(d) end
	connections[#connections + 1] = root.DescendantAdded:Connect(wire)
	connections[#connections + 1] = root.DescendantRemoving:Connect(function(d) if states[d] then dispose(d) end end)
end
connections[#connections + 1] = RunService.RenderStepped:Connect(function(dt)
	if stopped then return end
	local anyTagged = false
	for el, st in pairs(states) do
		if not inside(el) or not el.Parent then dispose(el); continue end
		if not tagged(el) then continue end
		anyTagged = true; bindOwner(st)
		local cfg = config(el)
		if st.mode ~= cfg.mode then st.mode = cfg.mode; st.time = 0; if cfg.mode == 2 then st.reward = false end end
		if not visible(el) or reduced(el) then st.envelope = 0; st.emitting = false; release(st, false); continue end
		if cfg.mode == 2 and st.time >= cfg.life * 1.65 then st.reward = false end
		local active = cfg.mode == 0 or (cfg.mode == 1 and (st.hovered or st.focused)) or (cfg.mode == 2 and st.reward)
		local elapsed = math.max(0, math.min(dt, 0.25))
		if cfg.smooth then
			local step = elapsed / cfg.fadeTime
			st.envelope = active and math.min(1, st.envelope + step) or math.max(0, st.envelope - step)
		else st.envelope = active and 1 or 0 end
		if not active and st.envelope <= 0 then st.emitting = false; release(st, false); continue end
		if not active and st.emitting then
			for i, p in ipairs(st.particles) do p.retireCycle = st.samples[i].cycle end
		end
		st.emitting = active
		st.time += elapsed
		if cfg.mode == 2 and st.reward and st.time >= cfg.life * 1.65 then
			st.reward = false
			if not cfg.smooth then st.envelope = 0; st.emitting = false; release(st, false); continue end
		end
		paint(st, cfg, active)
	end
	if not anyTagged then for _, p in ipairs(free) do destroyVisual(p) end; table.clear(free) end
end)
script.Destroying:Connect(function()
	stopped = true
	for _, connection in ipairs(connections) do connection:Disconnect() end
	for el in pairs(states) do dispose(el) end
	for _, p in ipairs(free) do destroyVisual(p) end
	table.clear(free)
end)
]==]
	stampRuntime(sparkle)
	sparkle:SetAttribute("FWv", 3)
	sparkle.Parent = screen
	end

	do
		dropIfOurs(screen, "FramewispPointer", 9)
	end
	if hasPointer and not screen:FindFirstChild("FramewispPointer") then
	local ptr = Instance.new("LocalScript")
	ptr.Name = "FramewispPointer"
	-- _pointer: one arrow per group. It hides at start, and on hover (mouse), selection
	-- (gamepad) or touch it appears next to that button on the side and at the gap it
	-- was DRAWN at (the exporter measured both), then crawls to the next hovered button
	-- on a spring that keeps its speed when retargeted. It lingers PointerHold seconds
	-- after the cursor leaves. It is drawn above every button of its group (a z above
	-- the group's highest, its own subtree shifted with it, so Global mode agrees), and
	-- it never stays in a parent that lays its children out. A button that lives on
	-- another surface (a _3d card in the world) takes the arrow into that surface: it
	-- fades there instead of crawling through space it cannot cross. The exporter
	-- ships the arrow HIDDEN and leaves it out of its group's box (the import is the
	-- button, centred as the button); the runtime switches it on at transparency 1.
	-- Its MENU: out of the button it is drawn in, then up past any group that holds
	-- only one button (a "button + its arrow" group is not a menu). Several arrows in
	-- one menu are ONE arrow: the first travels, each of the others marks a button
	-- (FigmaPointerFor = that button's FigmaNodeId, else the nearest one) and where the
	-- arrow sits at it; only those buttons are served. A button with FigmaNoPointer
	-- (_nopointer) is never pointed at.
	ptr.Source = [==[
-- Framewisp: _pointer — an arrow that crawls to whichever button you hover.
-- Side and distance come from where you drew it; the plugin sets the feel. A
-- Studio attribute without the Figma prefix wins (PointerSide 0-4, PointerNudge,
-- PointerIn, PointerSpeed, PointerBounce, PointerHold, PointerBob, PointerBobAmp,
-- PointerPad, PointerTurn, PointerPress). NoPointer on a button keeps the arrow off
-- it. Safe to delete: the buttons keep working, the arrow stays hidden.
local RunService = game:GetService("RunService")
local GuiService = game:GetService("GuiService")
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end
local function num(el, manual, auto, def, lo, hi)
	local v = el:GetAttribute(manual)
	if type(v) ~= "number" then v = el:GetAttribute(auto) end
	if type(v) ~= "number" or v ~= v then v = def end
	if lo and v < lo then v = lo end
	if hi and v > hi then v = hi end
	return v
end
local FADE_PROPS = {
	ImageLabel = { "ImageTransparency", "BackgroundTransparency" },
	ImageButton = { "ImageTransparency", "BackgroundTransparency" },
	TextLabel = { "TextTransparency", "BackgroundTransparency", "TextStrokeTransparency" },
	TextButton = { "TextTransparency", "BackgroundTransparency", "TextStrokeTransparency" },
	Frame = { "BackgroundTransparency" },
	CanvasGroup = { "GroupTransparency" },
	UIStroke = { "Transparency" },
}
local function collect(root)
	local parts = {}
	local function add(inst)
		for _, prop in ipairs(FADE_PROPS[inst.ClassName] or {}) do
			local ok, rest = pcall(function() return inst[prop] end)
			if ok and type(rest) == "number" then parts[#parts + 1] = { inst = inst, prop = prop, rest = rest } end
		end
	end
	add(root)
	for _, d in ipairs(root:GetDescendants()) do add(d) end
	return parts
end
local function setAlpha(parts, a) -- 0 hidden, 1 as drawn
	for _, part in ipairs(parts) do
		if part.inst.Parent then pcall(function() part.inst[part.prop] = part.rest + (1 - part.rest) * (1 - a) end) end
	end
end
local function laidOut(p)
	return p ~= nil and (p:FindFirstChildWhichIsA("UIGridLayout") ~= nil or p:FindFirstChildWhichIsA("UIListLayout") ~= nil
		or p:FindFirstChildWhichIsA("UITableLayout") ~= nil or p:FindFirstChildWhichIsA("UIPageLayout") ~= nil)
end
local function shown(el)
	local n = el
	while n and n:IsA("GuiObject") do
		if not n.Visible then return false end
		n = n.Parent
	end
	return true
end
local function fwChannel(el, key) -- one UIScale per object: every runtime multiplies into it
	local host = el:FindFirstChild("FW_Scale")
	if not host then
		host = el:FindFirstChildWhichIsA("UIScale")
		if host then host.Name = "FW_Scale" else
			host = Instance.new("UIScale")
			host.Name = "FW_Scale"
			host:SetAttribute("FW_Owned", true)
			host.Parent = el
		end
	end
	local ch = host:FindFirstChild(key)
	if not ch then
		ch = Instance.new("NumberValue")
		ch.Name = key
		ch.Value = 1
		ch:SetAttribute("FW_Owned", true)
		ch.Parent = host
		ch.Changed:Connect(function()
			local total = 1
			for _, c in ipairs(host:GetChildren()) do
				if c:IsA("NumberValue") then total = total * c.Value end
			end
			host.Scale = total
		end)
	end
	return ch, host
end
local function hostBox(host) -- where fractions of this parent land on screen
	local hp, hs = host.AbsolutePosition, host.AbsoluteSize
	if host:IsA("ScrollingFrame") then
		local cs = host.AbsoluteCanvasSize
		if cs and cs.X > 0 and cs.Y > 0 then hp = hp - host.CanvasPosition; hs = cs end
	end
	return hp, hs
end
local function lift(el, home) -- above everything in `home`, subtree shifted along (Global mode)
	local top = 0
	for _, d in ipairs(home:GetDescendants()) do
		if d:IsA("GuiObject") and d ~= el and not d:IsDescendantOf(el) and d.ZIndex > top then top = d.ZIndex end
	end
	local delta = top + 2 - el.ZIndex
	if delta <= 0 then return end
	el.ZIndex = el.ZIndex + delta
	for _, d in ipairs(el:GetDescendants()) do
		if d:IsA("GuiObject") then d.ZIndex = d.ZIndex + delta end
	end
end
local function topOf(b, lc) -- the outermost layer under a surface: the arrow's home there
	local n = b
	while n.Parent and n.Parent ~= lc do n = n.Parent end
	return n
end

local ANGLE = { [1] = 0, [3] = 90, [2] = 180, [4] = 270 } -- drawn left of a button, the arrow points right
local function insideCard(b, stop)
	local n = b
	while n and n ~= stop do
		if n:GetAttribute("FigmaCard") then return true end
		n = n.Parent
	end
	return false
end
local arrows = {}
local conn = nil
local clock = 0

local function drawnOf(arr) -- where THIS arrow was drawn beside its button: side 1-4, gap in design px
	return math.floor(num(arr, "FigmaPointerDrawnSide", "FigmaPointerDrawnSide", 1, 1, 4) + 0.5),
		num(arr, "FigmaPointerDrawnGap", "FigmaPointerDrawnGap", 8, -2000, 2000)
end
local function sideOf(st, arr)
	arr = arr or st.el
	local s = math.floor(num(arr, "PointerSide", "FigmaPointerSide", 0, 0, 4) + 0.5)
	if s == 0 then s = (drawnOf(arr)) end
	return s
end

local function visualBox(b) -- what the player sees as the button: a group-turned-button is its drawn content
	local own = b.BackgroundTransparency < 0.99
		or (b:IsA("ImageButton") and b.Image ~= "" and b.ImageTransparency < 0.99)
		or (b:IsA("TextButton") and b.Text ~= "" and b.TextTransparency < 0.99)
	if own then return b.AbsolutePosition, b.AbsoluteSize end
	local x0, y0, x1, y1 = math.huge, math.huge, -math.huge, -math.huge
	for _, c in ipairs(b:GetChildren()) do
		if c:IsA("GuiObject") and c.Visible and not c:GetAttribute("FigmaPointer") and not c:GetAttribute("FigmaCard") and c:GetAttribute("FigmaState") == nil then
			local p, s = c.AbsolutePosition, c.AbsoluteSize
			if s.X > 0 and s.Y > 0 then
				x0, y0 = math.min(x0, p.X), math.min(y0, p.Y)
				x1, y1 = math.max(x1, p.X + s.X), math.max(y1, p.Y + s.Y)
			end
		end
	end
	if x0 == math.huge then return b.AbsolutePosition, b.AbsoluteSize end
	return Vector2.new(x0, y0), Vector2.new(x1 - x0, y1 - y0)
end

local function anchor(st, b) -- the arrow's centre next to b, in screen px
	local _, host = fwChannel(st.el, "k_ptr")
	local sc = host.Scale > 0 and host.Scale or 1
	local w, h = st.el.AbsoluteSize.X / sc, st.el.AbsoluteSize.Y / sc
	local k = w / st.designW
	local arr = st.forButton[b] or st.el -- the arrow drawn at THIS button says where to sit
	local side = sideOf(st, arr)
	local turn = num(arr, "PointerTurn", "FigmaPointerTurn", 1, 0, 1) >= 0.5
	local rot = turn and (ANGLE[side] - ANGLE[st.drawnSide]) or 0 -- the travelling arrow's art turns to match
	if rot % 180 ~= 0 then w, h = h, w end
	local _, drawnGap = drawnOf(arr)
	local gap = (drawnGap + num(arr, "PointerNudge", "FigmaPointerNudge", 0, -2000, 2000)) * k
	local p, s = visualBox(b)
	local cx, cy
	if side == 1 then cx, cy = p.X - gap - w / 2, p.Y + s.Y / 2
	elseif side == 2 then cx, cy = p.X + s.X + gap + w / 2, p.Y + s.Y / 2
	elseif side == 3 then cx, cy = p.X + s.X / 2, p.Y - gap - h / 2
	else cx, cy = p.X + s.X / 2, p.Y + s.Y + gap + h / 2 end
	return cx, cy, side, rot, k
end

local function place(st, x, y)
	local hp, hs = hostBox(st.el.Parent)
	if hs.X < 1 or hs.Y < 1 then return end
	st.el.Position = UDim2.fromScale((x - hp.X) / hs.X, (y - hp.Y) / hs.Y)
end

local function rehome(el, parent) -- sizes are fractions of the parent: keep the arrow's pixels, not its fractions
	local old = el.Parent
	local w, h = nil, nil
	if old and old:IsA("GuiObject") and old.AbsoluteSize.X >= 1 then
		w = old.AbsoluteSize.X * el.Size.X.Scale + el.Size.X.Offset
		h = old.AbsoluteSize.Y * el.Size.Y.Scale + el.Size.Y.Offset
	end
	el.Parent = parent
	local ps = parent:IsA("GuiObject") and parent.AbsoluteSize or nil
	if w and ps and ps.X >= 1 and ps.Y >= 1 and w > 0 and h > 0 then el.Size = UDim2.fromScale(w / ps.X, h / ps.Y) end
end

local function moveTo(st, b) -- into the surface b lives on (a _3d card is its own surface)
	local lc = b:FindFirstAncestorWhichIsA("LayerCollector")
	local parent = (lc == st.homeLC) and st.home or topOf(b, lc)
	if st.el.Parent ~= parent then
		rehome(st.el, parent)
		lift(st.el, parent)
		return true
	end
	return false
end

local tick

local function wake()
	if not conn then conn = RunService.Heartbeat:Connect(tick) end
end

local function enter(st, b)
	st.hovered[b] = true
	local jumped = moveTo(st, b) -- another surface: fade in there, never crawl across
	if jumped or st.v <= 0 then -- appearing from nothing: start right at the button
		local x, y, _, rot = anchor(st, b)
		st.x, st.y, st.vx, st.vy = x, y, 0, 0
		st.rot = st.rot0 + rot
		if jumped then st.v = 0 end
	end
	st.showing = true
	st.target = b
	wake()
end

local function leave(st, b)
	st.hovered[b] = nil
	if st.pressed == b then st.pressed = nil end
	if next(st.hovered) == nil then st.leftAt = clock end
	wake()
end

function tick(dt)
	clock = clock + dt
	local busy = false
	for _, st in ipairs(arrows) do
		local hold = num(st.el, "PointerHold", "FigmaPointerHold", 0.5, 0, 10)
		if st.showing and next(st.hovered) == nil and clock - (st.leftAt or clock) >= hold then st.showing = false end
		if st.target and not shown(st.target) then st.showing = false; st.hovered = {} end
		local inT = 0.18
		st.v = math.clamp(st.v + (st.showing and dt or -dt) / inT, 0, 1)
		if st.target and (st.showing or st.v > 0) then
			local tx, ty, side, rot, k = anchor(st, st.target)
			local want = ((st.pressed ~= nil and st.pressed == st.target) or ((st.poke or 0) > 0 and st.target ~= nil)) and 1 or 0 -- pressed: follow the (shrinking) edge and poke in on top
			local w0 = 2 * math.pi * num(st.el, "PointerSpeed", "FigmaPointerSpeed", 5, 0.5, 20)
			local z = 1 - num(st.el, "PointerBounce", "FigmaPointerBounce", 0.25, 0, 0.9)
			local n = math.max(1, math.ceil(dt / (1 / 120)))
			local h = dt / n
			local vmax = 72 * w0 * k -- a long way is a glide you can follow, not a blink: the spring's pace is capped
			for _ = 1, n do -- a spring that keeps its speed when the target changes: it crawls, it does not restart
				st.vx = st.vx + (w0 * w0 * (tx - st.x) - 2 * z * w0 * st.vx) * h
				st.vy = st.vy + (w0 * w0 * (ty - st.y) - 2 * z * w0 * st.vy) * h
				local sp = math.sqrt(st.vx * st.vx + st.vy * st.vy)
				if sp > vmax then st.vx, st.vy = st.vx * vmax / sp, st.vy * vmax / sp end
				st.x = st.x + st.vx * h
				st.y = st.y + st.vy * h
			end
			st.rot = st.rot + ((st.rot0 + rot) - st.rot) * math.min(1, dt * 14)
			local ox, oy = 0, 0
			local dirx = (side == 1 and -1) or (side == 2 and 1) or 0
			local diry = (side == 3 and -1) or (side == 4 and 1) or 0
			local style = math.floor(num(st.el, "PointerIn", "FigmaPointerIn", 0, 0, 2) + 0.5)
			if style == 2 then ox, oy = dirx * (1 - st.v) * 10 * k, diry * (1 - st.v) * 10 * k end -- slides in from its own side
			local poke = num(st.el, "PointerPress", "FigmaPointerPress", 10, 0, 200)
			if st.poke then st.poke = st.poke - dt; if st.poke <= 0 then st.poke = nil end end
			st.pk = (st.pk or 0) + (want - (st.pk or 0)) * math.min(1, dt * 30) -- held down: it pokes in toward the button
			ox, oy = ox - dirx * st.pk * poke * k, oy - diry * st.pk * poke * k
			if want > 0 or st.pk > 0.001 then busy = true end
			if num(st.el, "PointerBob", "FigmaPointerBob", 1, 0, 1) >= 0.5 and st.v >= 1 then
				local b = math.sin(clock * 2 * math.pi / 1.2) * num(st.el, "PointerBobAmp", "FigmaPointerBobAmp", 4, 0, 100) * k -- breathes toward the button
				ox, oy = ox + dirx * b, oy + diry * b
			end
			place(st, st.x + ox, st.y + oy)
			st.el.Rotation = st.rot
			local e = st.v
			local sc = 1
			if style == 0 then sc = 0.6 + 0.4 * (1 + 2.2 * (e - 1) ^ 3 + 1.2 * (e - 1) ^ 2) end -- pops with a little overshoot
			st.scale.Value = math.max(0.01, sc)
			setAlpha(st.parts, e)
			if st.showing or st.v > 0 then busy = true end
			if math.abs(st.vx) + math.abs(st.vy) > 1 then busy = true end
		end
		if st.v <= 0 and (st.lastV or 0) > 0 then setAlpha(st.parts, 0); st.scale.Value = 1 end -- the last step of a fade lands on nothing
		st.lastV = st.v
		if st.showing and next(st.hovered) == nil then busy = true end
		if num(st.el, "PointerBob", "FigmaPointerBob", 1, 0, 1) >= 0.5 and st.showing then busy = true end
	end
	if not busy and conn then conn:Disconnect(); conn = nil end
end

local blank = Instance.new("Frame") -- replaces Roblox's blue selection box on the group's buttons
blank.BackgroundTransparency = 1
blank.Name = "FW_NoSelection"

local function menuButtons(area, skip) -- the outermost buttons of a menu (a button in a button is part of it)
	local out = {}
	local function walk(n)
		for _, c in ipairs(n:GetChildren()) do
			if c:IsA("GuiObject") and c ~= skip and c.Visible and not c:GetAttribute("FigmaPointer") and not c:GetAttribute("FigmaCard") then
				if c:IsA("GuiButton") then out[#out + 1] = c else walk(c) end
			end
		end
	end
	walk(area)
	return out
end
local function menuOf(d) -- out of the button it is drawn in, then up past a group that is just one button and its arrow
	local area = d.Parent
	local up = d:FindFirstAncestorWhichIsA("GuiButton") -- drawn inside a button (even in a mask's clip frame there): it serves that button's menu
	if up and up.Parent and up.Parent:IsA("GuiObject") then area = up.Parent end
	while area and area:IsA("GuiButton") and area.Parent and area.Parent:IsA("GuiObject") do area = area.Parent end
	while area and area.Parent and area.Parent:IsA("GuiObject") and #menuButtons(area, d) <= 1 do area = area.Parent end
	return area
end
local function centre(g)
	local p, s = g.AbsolutePosition, g.AbsoluteSize
	return p.X + s.X / 2, p.Y + s.Y / 2
end

task.wait() -- sizes exist from the first rendered frame on
local menus, order = {}, {}
for _, d in ipairs(fwAll()) do
	if d:GetAttribute("FigmaPointer") and d:IsA("GuiObject") and not d:GetAttribute("FW_PointerWired") then
		d:SetAttribute("FW_PointerWired", true)
		local area = menuOf(d)
		if area then
			if not menus[area] then menus[area] = {}; order[#order + 1] = area end
			table.insert(menus[area], d)
		end
	end
end
for _, area in ipairs(order) do
	local list = menus[area]
	local d = list[1] -- the arrow that travels; the others only say where it sits at their button
	do
		local home = area
		while home and home:IsA("GuiObject") and laidOut(home) do home = home.Parent end
		if home and home ~= d.Parent then rehome(d, home) end -- out of the button (its _smooth scale is not the arrow's) and into the menu
		local st = {
			el = d, area = area, home = home, homeLC = d:FindFirstAncestorWhichIsA("LayerCollector"),
			drawnSide = (drawnOf(d)), forButton = {},
			designW = num(d, "FigmaPointerW", "FigmaPointerW", math.max(1, d.AbsoluteSize.X), 1),
			rot0 = d.Rotation, rot = d.Rotation, x = 0, y = 0, vx = 0, vy = 0, v = 0,
			showing = false, hovered = {}, parts = collect(d),
		}
		st.scale = fwChannel(d, "k_ptr")
		d.AnchorPoint = Vector2.new(0.5, 0.5)
		lift(d, home)
		setAlpha(st.parts, 0)
		d.Visible = true -- it ships hidden (no part of the layout); from here it is shown by its transparency
		local all = {}
		for _, b in ipairs(area:GetDescendants()) do
			local ours = false
			for _, a in ipairs(list) do if b == a or b:IsDescendantOf(a) then ours = true break end end
			local np = b:GetAttribute("NoPointer") -- set by hand in Studio it wins, like every setting
			if np == nil then np = b:GetAttribute("FigmaNoPointer") end
			if b:IsA("GuiButton") and not ours and not insideCard(b, area) and not (np == true or (type(np) == "number" and np >= 0.5)) then
				all[#all + 1] = b
			end
		end
		local buttons = all
		if #list > 1 then -- several arrows in one menu: exactly the buttons they were drawn at
			buttons = {}
			for _, a in ipairs(list) do
				local want, pick = a:GetAttribute("FigmaPointerFor"), nil
				for _, b in ipairs(all) do if want ~= nil and b:GetAttribute("FigmaNodeId") == want then pick = b break end end
				if not pick then -- an older export: the nearest button to where it was drawn
					local ax, ay = centre(a)
					local bd = math.huge
					for _, b in ipairs(all) do
						local bx, by = centre(b)
						local dd = (bx - ax) ^ 2 + (by - ay) ^ 2
						if dd < bd then bd, pick = dd, b end
					end
				end
				if pick and not st.forButton[pick] then
					st.forButton[pick] = a
					buttons[#buttons + 1] = pick
				end
				if a ~= d then a.Visible = false end -- only the one that travels is ever seen
			end
		end
		st.buttons = buttons
		local pad = num(d, "PointerPad", "FigmaPointerPad", 1, 0, 1) >= 0.5
		for _, b in ipairs(buttons) do
			b.MouseEnter:Connect(function() enter(st, b) end)
			b.MouseLeave:Connect(function() leave(st, b) end)
			b.MouseButton1Down:Connect(function() st.pressed = b; st.poke = 0.2; wake() end) -- mouse and touch: held, and at least 0.2 s so a click reads
			b.MouseButton1Up:Connect(function() if st.pressed == b then st.pressed = nil end; wake() end)
			b.Activated:Connect(function(input) -- gamepad or keyboard: one quick poke
				local t = input and input.UserInputType
				if t == Enum.UserInputType.MouseButton1 or t == Enum.UserInputType.Touch then return end
				st.poke = 0.12
				wake()
			end)
			b.InputBegan:Connect(function(input)
				if input.UserInputType == Enum.UserInputType.Touch then enter(st, b) end
			end)
			b.InputEnded:Connect(function(input)
				if input.UserInputType == Enum.UserInputType.Touch then leave(st, b) end
			end)
			if pad and b.SelectionImageObject == nil then b.SelectionImageObject = blank end
		end
		if pad then
			local sel = nil
			GuiService:GetPropertyChangedSignal("SelectedObject"):Connect(function()
				local now = GuiService.SelectedObject
				if sel then leave(st, sel); sel = nil end
				for _, b in ipairs(buttons) do
					if b == now then sel = b; enter(st, b) break end
				end
			end)
		end
		arrows[#arrows + 1] = st
	end
end
if #arrows > 0 then
	local okv, v = pcall(function() return script:GetAttribute("FWv") end)
	print(("[Framewisp] _pointer v%s: %d arrow%s, %d button%s to point at"):format(tostring(okv and v or "?"), #arrows,
		#arrows == 1 and "" or "s", #arrows[1].buttons, #arrows[1].buttons == 1 and "" or "s"))
end
]==]
	stampRuntime(ptr)
	ptr:SetAttribute("FWv", 9)
	ptr.Parent = screen
	end

	do
		dropIfOurs(screen, "FramewispCard", 2)
	end
	if hasCard and not screen:FindFirstChild("FramewispCard") then
	local card = Instance.new("LocalScript")
	card.Name = "FramewispCard"
	-- _card: a drawn group that its button shows on hover. The owner is found by name
	-- (FigmaCardOwner) in the smallest group around the card that has a button called
	-- that — so ten inventory slots named "Slot" share one card and each shop "Buy"
	-- finds its own — else the button the card sits in. The card is lifted to the root
	-- of its design, above everything (subtree shifted, Global mode agrees), and sized
	-- there as it was: a scroll window or a mask can no longer cut it. It is placed by
	-- pinning one of its corners (CardCorner) to a point of the button (CardPoint), so
	-- a UIScale grows it out of that corner — "out of the button". At the screen edge
	-- the corner mirrors; still out, it is clamped. Shows after CardDelay, hides after
	-- CardHide unless the cursor is on the card itself (sticky). Moving to another owner
	-- glides on a spring. The game fills it: Owner attribute + FW_Owner ObjectValue.
	-- Turn over (CardTurn, off by default): the reverse is the layer named Back inside
	-- the card (Front, when named, is the face; else the face is everything next to
	-- Back — a BUTTON is never a side, so a "Back" button on the reverse works). A click
	-- on the owner (mouse, gamepad) or on the card itself, or a second tap on touch,
	-- turns it: the width follows |cos| of the angle about the card's centre, a 5% lift
	-- rides on its own UIScale channel, and past 90 degrees the sides swap. Hidden
	-- again, it rests face up.
	card.Source = [==[
-- Framewisp: _card — a card you drew appears next to its button on hover.
-- Corner of the card, point of the button, offset, entrance and delays come from
-- the plugin; a Studio attribute without the Figma prefix wins (CardCorner 0-8,
-- CardPoint 0-8, CardX, CardY, CardIn, CardTime, CardDelay, CardHide, CardFlip,
-- CardSticky, CardTurn, CardTurnTime). Fill it from your code:
-- card:GetAttributeChangedSignal("Owner"); the reverse is the layer named Back.
-- Safe to delete: the card simply stays hidden.
local RunService = game:GetService("RunService")
local GuiService = game:GetService("GuiService")
local UserInputService = game:GetService("UserInputService")
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end
local function num(el, manual, auto, def, lo, hi)
	local v = el:GetAttribute(manual)
	if type(v) ~= "number" then v = el:GetAttribute(auto) end
	if type(v) ~= "number" or v ~= v then v = def end
	if lo and v < lo then v = lo end
	if hi and v > hi then v = hi end
	return v
end
local FADE_PROPS = {
	ImageLabel = { "ImageTransparency", "BackgroundTransparency" },
	ImageButton = { "ImageTransparency", "BackgroundTransparency" },
	TextLabel = { "TextTransparency", "BackgroundTransparency", "TextStrokeTransparency" },
	TextButton = { "TextTransparency", "BackgroundTransparency", "TextStrokeTransparency" },
	TextBox = { "TextTransparency", "BackgroundTransparency" },
	Frame = { "BackgroundTransparency" },
	ScrollingFrame = { "BackgroundTransparency" },
	CanvasGroup = { "GroupTransparency" },
	UIStroke = { "Transparency" },
}
local function collect(root)
	local parts = {}
	local function add(inst)
		for _, prop in ipairs(FADE_PROPS[inst.ClassName] or {}) do
			local ok, rest = pcall(function() return inst[prop] end)
			if ok and type(rest) == "number" then parts[#parts + 1] = { inst = inst, prop = prop, rest = rest } end
		end
	end
	add(root)
	for _, d in ipairs(root:GetDescendants()) do add(d) end
	return parts
end
local function setAlpha(parts, a)
	for _, part in ipairs(parts) do
		if part.inst.Parent then pcall(function() part.inst[part.prop] = part.rest + (1 - part.rest) * (1 - a) end) end
	end
end
local function shown(el)
	local n = el
	while n and n:IsA("GuiObject") do
		if not n.Visible then return false end
		n = n.Parent
	end
	return true
end
local function fwChannel(el, key)
	local host = el:FindFirstChild("FW_Scale")
	if not host then
		host = el:FindFirstChildWhichIsA("UIScale")
		if host then host.Name = "FW_Scale" else
			host = Instance.new("UIScale")
			host.Name = "FW_Scale"
			host:SetAttribute("FW_Owned", true)
			host.Parent = el
		end
	end
	local ch = host:FindFirstChild(key)
	if not ch then
		ch = Instance.new("NumberValue")
		ch.Name = key
		ch.Value = 1
		ch:SetAttribute("FW_Owned", true)
		ch.Parent = host
		ch.Changed:Connect(function()
			local total = 1
			for _, c in ipairs(host:GetChildren()) do
				if c:IsA("NumberValue") then total = total * c.Value end
			end
			host.Scale = total
		end)
	end
	return ch, host
end
local function topOf(el)
	local n = el
	while n.Parent and not n.Parent:IsA("LayerCollector") do n = n.Parent end
	return n
end
local GRID = { [0] = { 0, 0 }, { 0.5, 0 }, { 1, 0 }, { 0, 0.5 }, { 0.5, 0.5 }, { 1, 0.5 }, { 0, 1 }, { 0.5, 1 }, { 1, 1 } }
local SIDE_BACK = { back = true, reverse = true, ["Рубашка"] = true, ["рубашка"] = true, ["Оборот"] = true, ["оборот"] = true }
local SIDE_FRONT = { front = true, face = true, ["Лицо"] = true, ["лицо"] = true }
local function sideIn(card, names) -- by NAME, two levels deep; a button is never a side
	local function walk(host, depth)
		for _, c in ipairs(host:GetChildren()) do
			if c:IsA("GuiObject") and not c:IsA("GuiButton") and (names[c.Name] or names[string.lower(c.Name)]) then return c end
		end
		if depth >= 2 then return nil end
		for _, c in ipairs(host:GetChildren()) do
			if c:IsA("GuiObject") and not c:IsA("GuiButton") then
				local f = walk(c, depth + 1)
				if f then return f end
			end
		end
		return nil
	end
	return walk(card, 1)
end
local function showSide(st, back) -- past 90 degrees the reverse, else the face as designed
	if not st.back then return end
	st.back.Visible = back
	for _, f in ipairs(st.fronts) do
		if f.Parent then f.Visible = (not back) and st.frontVis[f] end
	end
end

local function ownersFor(el, name)
	local out = {}
	if type(name) == "string" and name ~= "" then
		local want = string.lower(name)
		local host = el.Parent
		while host and not host:IsA("LayerCollector") do
			if host:IsA("GuiButton") and string.lower(host.Name) == want then out[#out + 1] = host end
			for _, d in ipairs(host:GetDescendants()) do
				if d:IsA("GuiButton") and d ~= el and not d:IsDescendantOf(el) and string.lower(d.Name) == want then out[#out + 1] = d end
			end
			if #out > 0 then return out end
			host = host.Parent
		end
	end
	local up = el:FindFirstAncestorWhichIsA("GuiButton") -- no name: the button it is drawn in
	if up then out[1] = up end
	return out
end

local cards = {}
local conn = nil
local clock = 0
local tick

local function wake()
	if not conn then conn = RunService.Heartbeat:Connect(tick) end
end

local function liftCard(st) -- to the design root, above everything, keeping its on-screen size
	local el = st.el
	local root = topOf(el)
	if root == el or el.Parent == root then return true end
	local a, rs = el.AbsoluteSize, root.AbsoluteSize
	if a.X < 1 or rs.X < 1 then return false end
	el.Size = UDim2.fromScale(a.X / rs.X, a.Y / rs.Y)
	el.Parent = root
	local top = 0
	for _, d in ipairs(root:GetDescendants()) do
		if d:IsA("GuiObject") and d ~= el and not d:IsDescendantOf(el) and d.ZIndex > top then top = d.ZIndex end
	end
	local delta = top + 10 - el.ZIndex
	if delta > 0 then
		el.ZIndex = el.ZIndex + delta
		for _, d in ipairs(el:GetDescendants()) do if d:IsA("GuiObject") then d.ZIndex = d.ZIndex + delta end end
	end
	return true
end

local function aim(st, owner) -- where the card's corner goes, and which corner, after flipping at the edge
	local el = st.el
	local _, host = fwChannel(el, "k_card")
	local sc = host.Scale > 0 and host.Scale or 1
	local w, h = el.AbsoluteSize.X / sc, el.AbsoluteSize.Y / sc
	if (st.tp or 0) > 0 and st.w0 then w, h = st.w0, st.h0 end -- turning: the width on screen is not the card's
	local k = w / st.designW
	local c = GRID[math.floor(num(el, "CardCorner", "FigmaCardCorner", 6, 0, 8) + 0.5)]
	local p = GRID[math.floor(num(el, "CardPoint", "FigmaCardPoint", 4, 0, 8) + 0.5)]
	local cx, cy, px, py = c[1], c[2], p[1], p[2]
	local ox = num(el, "CardX", "FigmaCardX", 0, -2000, 2000) * k
	local oy = num(el, "CardY", "FigmaCardY", 0, -2000, 2000) * k
	local op, os = owner.AbsolutePosition, owner.AbsoluteSize
	local function at() return op.X + os.X * px + ox, op.Y + os.Y * py + oy end
	local x, y = at()
	if num(el, "CardFlip", "FigmaCardFlip", 1, 0, 1) >= 0.5 then
		local lc = el:FindFirstAncestorWhichIsA("LayerCollector")
		local sw = lc and lc.AbsoluteSize or Vector2.new(1e6, 1e6)
		local L, T, R, B = 0, 0, sw.X, sw.Y
		if x - w * cx < L or x - w * cx + w > R then cx, px, ox = 1 - cx, 1 - px, -ox; x, y = at() end
		if y - h * cy < T or y - h * cy + h > B then cy, py, oy = 1 - cy, 1 - py, -oy; x, y = at() end
		local m = 8 * k
		local left = x - w * cx
		if left < L + m then x = x + (L + m - left) elseif left + w > R - m then x = x - (left + w - (R - m)) end
		local top = y - h * cy
		if top < T + m then y = y + (T + m - top) elseif top + h > B - m then y = y - (top + h - (B - m)) end
	end
	return x, y, cx, cy
end

local function show(st, owner)
	if not st.lifted then st.lifted = liftCard(st) end
	if st.owner ~= owner then
		st.owner = owner
		st.el:SetAttribute("Owner", owner.Name)
		st.ref.Value = owner
	end
	if st.v <= 0 then
		local x, y, cx, cy = aim(st, owner)
		st.x, st.y, st.vx, st.vy = x, y, 0, 0
		st.el.AnchorPoint = Vector2.new(cx, cy)
	end
	st.showing = true
	wake()
end

local function over(st)
	return st.inCard and num(st.el, "CardSticky", "FigmaCardSticky", 1, 0, 1) >= 0.5
end

local function turn(st) -- only a card that is up: the click that showed it must not also turn it
	if num(st.el, "CardTurn", "FigmaCardTurn", 0, 0, 1) < 0.5 or not st.showing or st.v < 0.5 then return end
	st.turned = not st.turned
	wake()
end

function tick(dt)
	clock = clock + dt
	local busy = false
	for _, st in ipairs(cards) do
		local delay = num(st.el, "CardDelay", "FigmaCardDelay", 0.25, 0, 5)
		local hide = num(st.el, "CardHide", "FigmaCardHide", 0.15, 0, 5)
		if st.pending and clock - st.pendingAt >= delay then
			if st.hovered[st.pending] then show(st, st.pending) end
			st.pending = nil
		end
		if st.showing and next(st.hovered) == nil and not over(st) and clock - (st.leftAt or clock) >= hide then st.showing = false end
		if st.owner and not shown(st.owner) then st.showing = false; st.hovered = {} end
		local t = num(st.el, "CardTime", "FigmaCardTime", 0.16, 0.02, 3)
		st.v = math.clamp(st.v + (st.showing and dt / t or -dt / (t * 0.75)), 0, 1)
		if st.owner and st.v > 0 then
			local x, y, cx, cy = aim(st, st.owner)
			local w0, z = 2 * math.pi * 6, 0.85
			local n = math.max(1, math.ceil(dt / (1 / 120)))
			local h = dt / n
			for _ = 1, n do -- another owner: the card glides there instead of popping twice
				st.vx = st.vx + (w0 * w0 * (x - st.x) - 2 * z * w0 * st.vx) * h
				st.vy = st.vy + (w0 * w0 * (y - st.y) - 2 * z * w0 * st.vy) * h
				st.x = st.x + st.vx * h
				st.y = st.y + st.vy * h
			end
			st.el.AnchorPoint = Vector2.new(cx, cy)
			local tt = num(st.el, "CardTurnTime", "FigmaCardTurnTime", 0.4, 0.05, 5)
			if num(st.el, "CardTurn", "FigmaCardTurn", 0, 0, 1) < 0.5 then st.turned = false end
			if (st.tp or 0) <= 0 then -- at rest: the true box, for the turn to come back to
				local _, host = fwChannel(st.el, "k_card")
				local sc0 = host.Scale > 0 and host.Scale or 1
				st.size0 = st.el.Size
				st.w0, st.h0 = st.el.AbsoluteSize.X / sc0, st.el.AbsoluteSize.Y / sc0
			end
			st.tp = math.clamp((st.tp or 0) + (st.turned and dt or -dt) / tt, 0, 1)
			local q = st.tp < 0.5 and 2 * st.tp * st.tp or 1 - (2 - 2 * st.tp) ^ 2 / 2 -- ease in and out
			local th = math.pi * q
			local kx, lift = math.max(0.001, math.abs(math.cos(th))), 1 + 0.05 * math.sin(th)
			local px, py = st.x, st.y
			if st.tp > 0 and st.size0 then
				local sz = st.size0
				st.el.Size = UDim2.new(sz.X.Scale * kx, sz.X.Offset * kx, sz.Y.Scale, sz.Y.Offset)
				local W, H = st.w0 * st.scale.Value, st.h0 * st.scale.Value
				px = st.x + (0.5 - cx) * (W - W * lift * kx) -- narrows about its centre, not the pinned corner
				py = st.y + (0.5 - cy) * (H - H * lift)
				busy = true
			elseif st.size0 and st.el.Size ~= st.size0 then
				st.el.Size = st.size0
			end
			st.turnCh.Value = lift
			local backNow = th > math.pi / 2 -- edge-on is where the sides swap
			if backNow ~= (st.backNow == true) then
				st.backNow = backNow
				showSide(st, backNow)
			end
			local parent = st.el.Parent
			local pp, ps = parent.AbsolutePosition, parent.AbsoluteSize
			if ps.X >= 1 and ps.Y >= 1 then
				st.el.Position = UDim2.fromScale((px - pp.X) / ps.X, (py - pp.Y) / ps.Y)
			end
			local style = math.floor(num(st.el, "CardIn", "FigmaCardIn", 0, 0, 2) + 0.5)
			local e = st.v
			local sc = 1
			if style == 0 then sc = 0.85 + 0.15 * (1 - (1 - e) ^ 3) -- grows out of the corner pinned to the button
			elseif style == 1 then sc = 0.5 + 0.5 * (1 + 2.2 * (e - 1) ^ 3 + 1.2 * (e - 1) ^ 2) end
			st.scale.Value = math.max(0.01, sc)
			setAlpha(st.parts, e)
			st.el.Visible = true
			busy = true
		elseif st.v <= 0 and st.el.Visible then
			st.el.Visible = false
			st.turned, st.tp, st.backNow = false, 0, false -- hidden again: it rests face up
			if st.size0 then st.el.Size = st.size0 end
			st.turnCh.Value = 1
			showSide(st, false)
		end
		if st.showing or st.pending or (next(st.hovered) ~= nil) then busy = true end
	end
	if not busy and conn then conn:Disconnect(); conn = nil end
end

task.wait() -- sizes exist from the first rendered frame on
for _, d in ipairs(fwAll()) do
	if d:GetAttribute("FigmaCard") and d:IsA("GuiObject") and not d:GetAttribute("FW_CardWired") then
		d:SetAttribute("FW_CardWired", true)
		local owners = ownersFor(d, d:GetAttribute("FigmaCardOwner"))
		if #owners == 0 then
			warn(("[Framewisp] _card %q: no button called %q around it — it stays hidden. Name the button in the tag (_card:Buy) or draw the card inside it."):format(
				d.Name, tostring(d:GetAttribute("FigmaCardOwner") or "?")))
		else
			local ref = d:FindFirstChild("FW_Owner") or Instance.new("ObjectValue")
			ref.Name = "FW_Owner"
			ref.Parent = d
			local st = {
				el = d, owners = owners, ref = ref, hovered = {}, v = 0, x = 0, y = 0, vx = 0, vy = 0,
				designW = num(d, "FigmaCardW", "FigmaCardW", math.max(1, d.AbsoluteSize.X), 1),
				showing = false, inCard = false,
			}
			st.parts = collect(d)
			st.scale = fwChannel(d, "k_card")
			st.turnCh = fwChannel(d, "k_turn")
			st.back = sideIn(d, SIDE_BACK)
			st.fronts, st.frontVis = {}, {}
			if st.back then
				local front = sideIn(d, SIDE_FRONT)
				if front then st.fronts = { front } else
					for _, c in ipairs(st.back.Parent:GetChildren()) do
						if c:IsA("GuiObject") and c ~= st.back then st.fronts[#st.fronts + 1] = c end
					end
				end
				for _, f in ipairs(st.fronts) do st.frontVis[f] = f.Visible end
				if num(d, "CardTurn", "FigmaCardTurn", 0, 0, 1) >= 0.5 then showSide(st, false) end
			elseif num(d, "CardTurn", "FigmaCardTurn", 0, 0, 1) >= 0.5 then
				warn(("[Framewisp] _card %q turns over on click, but nothing in it is called Back — it turns and shows the same face."):format(d.Name))
			end
			d.Visible = false
			st.lifted = liftCard(st)
			d.MouseEnter:Connect(function() st.inCard = true end)
			d.InputBegan:Connect(function(input) -- a click on the card turns it too, unless it lands on a button in it
				local t = input.UserInputType
				if t ~= Enum.UserInputType.MouseButton1 and t ~= Enum.UserInputType.Touch then return end
				local pos = input.Position
				for _, b in ipairs(d:GetDescendants()) do
					if b:IsA("GuiButton") and shown(b) then -- a button on the hidden side is not in the way
						local p, s = b.AbsolutePosition, b.AbsoluteSize
						if pos.X >= p.X and pos.Y >= p.Y and pos.X <= p.X + s.X and pos.Y <= p.Y + s.Y then return end
					end
				end
				turn(st)
			end)
			d.MouseLeave:Connect(function() st.inCard = false; st.leftAt = clock; wake() end)
			local function enter(o)
				st.hovered[o] = true
				if st.showing then show(st, o) else st.pending = o; st.pendingAt = clock end
				wake()
			end
			local function leave(o)
				st.hovered[o] = nil
				if next(st.hovered) == nil then st.leftAt = clock end
				wake()
			end
			for _, o in ipairs(owners) do
				o.MouseEnter:Connect(function() enter(o) end)
				o.MouseLeave:Connect(function() leave(o) end)
				o.InputBegan:Connect(function(input) -- touch has no hover: a tap toggles it (or turns a card that turns)
					if input.UserInputType ~= Enum.UserInputType.Touch then return end
					if st.showing and st.owner == o and num(d, "CardTurn", "FigmaCardTurn", 0, 0, 1) >= 0.5 then turn(st)
					elseif st.showing and st.owner == o then st.hovered = {}; st.showing = false else st.hovered = { [o] = true }; show(st, o) end
					wake()
				end)
				o.Activated:Connect(function(input) -- mouse and gamepad; touch went through the tap above
					if input and input.UserInputType == Enum.UserInputType.Touch then return end
					if st.owner == o then turn(st) end
				end)
			end
			UserInputService.InputBegan:Connect(function(input) -- a tap anywhere else puts it away
				if input.UserInputType ~= Enum.UserInputType.Touch or not st.showing then return end
				local pos = input.Position
				local function inside(g)
					local p, s = g.AbsolutePosition, g.AbsoluteSize
					return pos.X >= p.X and pos.Y >= p.Y and pos.X <= p.X + s.X and pos.Y <= p.Y + s.Y
				end
				if inside(d) then return end
				for _, o in ipairs(owners) do if inside(o) then return end end
				st.hovered = {}
				st.showing = false
				wake()
			end)
			local sel = nil
			GuiService:GetPropertyChangedSignal("SelectedObject"):Connect(function()
				local now = GuiService.SelectedObject
				if sel then leave(sel); sel = nil end
				for _, o in ipairs(owners) do
					if o == now then sel = o; enter(o) break end
				end
			end)
			cards[#cards + 1] = st
		end
	end
end
if #cards > 0 then
	local okv, v = pcall(function() return script:GetAttribute("FWv") end)
	print(("[Framewisp] _card v%s: %d card%s, %d button%s show them"):format(tostring(okv and v or "?"), #cards,
		#cards == 1 and "" or "s", #cards[1].owners, #cards[1].owners == 1 and "" or "s"))
end
]==]
	stampRuntime(card)
	card:SetAttribute("FWv", 2)
	card.Parent = screen
	end

	do
		dropIfOurs(screen, "FramewispColor", 2)
	end
	if hasColor and not screen:FindFirstChild("FramewispColor") then
	local recolour = Instance.new("LocalScript")
	recolour.Name = "FramewispColor"
	recolour.Source = [==[
-- Framewisp: _color — the layer's colour belongs to the game.
-- el:SetAttribute("Color", Color3.fromRGB(255, 0, 0)) repaints it: the fill of a
-- frame, the tint of a picture, the ink of a label. A picture is tinted by
-- MULTIPLYING, so white art takes any colour and coloured art only darkens.
-- Safe to delete: the layer keeps the colour the design gave it.
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end

local PROP = {
	Frame = "BackgroundColor3", ScrollingFrame = "BackgroundColor3", CanvasGroup = "BackgroundColor3",
	ImageLabel = "ImageColor3", ImageButton = "ImageColor3",
	TextLabel = "TextColor3", TextButton = "TextColor3", TextBox = "TextColor3",
}

local function propFor(el)
	local prop = PROP[el.ClassName]
	if prop == "TextColor3" then
		local ok, txt = pcall(function() return el.Text end)
		if ok and txt == "" then return "BackgroundColor3" end -- a button shell holds no text: its fill IS its colour
	end
	return prop
end

local function paint(el, prop)
	local c = el:GetAttribute("Color")
	if typeof(c) == "ColorSequence" then -- the whole gradient, stops and all
		local g = el:FindFirstChildOfClass("UIGradient")
		if g then g.Color = c end
		return
	end
	if typeof(c) ~= "Color3" then return end
	pcall(function() el[prop] = c end) -- on a gradient layer this TINTS it: the gradient multiplies into the base colour
end

for _, d in ipairs(fwAll()) do
	if d:GetAttribute("FigmaColor") ~= nil and d:IsA("GuiObject") then
		local prop = propFor(d)
		if prop then
			if d:GetAttribute("Color") == nil then -- an older import never got the seed
				local g = d:FindFirstChildOfClass("UIGradient")
				local ok, cur = pcall(function() return g and g.Color or d[prop] end)
				if ok and (typeof(cur) == "Color3" or typeof(cur) == "ColorSequence") then d:SetAttribute("Color", cur) end
			end
			paint(d, prop)
			d:GetAttributeChangedSignal("Color"):Connect(function() paint(d, prop) end)
		end
	end
end
]==]
	stampRuntime(recolour)
	recolour:SetAttribute("FWv", 2)
	recolour.Parent = screen
	end

	do
		dropIfOurs(screen, "FramewispDrift", 2)
	end
	if hasDrift and not screen:FindFirstChild("FramewispDrift") then
	-- _drift: an endless scrolling texture. Roblox cannot move a tile inside its
	-- own ImageLabel, so the LABEL moves instead — it is one tile larger than the
	-- window it sits in, and its offset is taken modulo the tile. The pattern
	-- repeats every tile, so "one tile along" and "not moved at all" are the same
	-- picture: the walk never ends and never shows a seam.
	local drift = Instance.new("LocalScript")
	drift.Name = "FramewispDrift"
	drift.Source = [==[
-- Framewisp: _drift — a tiled texture that scrolls forever.
-- Speed is design px/s; direction is a compass (0 = up, 270 = left).
-- Per-element Studio attributes DriftSpeed / DriftAngle win over the plugin's.
-- Safe to delete: the texture stays, it just stops moving.
local RunService = game:GetService("RunService")
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end
local SPEED, ANGLE = 40, 270

local function num(el, manual, auto, def)
	local v = el:GetAttribute(manual)
	if type(v) ~= "number" then v = el:GetAttribute(auto) end
	if type(v) ~= "number" then v = def end
	return v
end

local movers = {}
for _, d in ipairs(fwAll()) do
	if d:GetAttribute("FigmaDrift") and d:IsA("ImageLabel") then
		movers[#movers + 1] = { el = d, d = 0 }
	end
end
if #movers == 0 then return end

RunService.RenderStepped:Connect(function(dt)
	for _, m in ipairs(movers) do
		local el = m.el
		if el.Parent then
			local size = el.AbsoluteSize
			local tw = el.TileSize.X.Scale * size.X + el.TileSize.X.Offset
			local th = el.TileSize.Y.Scale * size.Y + el.TileSize.Y.Offset
			if tw > 0.5 and th > 0.5 then
				local designW = el:GetAttribute("FigmaTileW")
				local k = (type(designW) == "number" and designW > 0.5) and (tw / designW) or 1
				m.d = m.d + num(el, "DriftSpeed", "FigmaDriftSpeed", SPEED) * k * dt
				local a = math.rad(num(el, "DriftAngle", "FigmaDriftAngle", ANGLE))
				local dx, dy = math.sin(a) * m.d, -math.cos(a) * m.d
				local ax, ay = el.AnchorPoint.X * size.X, el.AnchorPoint.Y * size.Y
				el.Position = UDim2.fromOffset((dx % tw) - tw + ax, (dy % th) - th + ay)
			end
		end
	end
end)
]==]
	stampRuntime(drift)
	drift:SetAttribute("FWv", 2)
	drift.Parent = screen
	end

	if hasSelect and not screen:FindFirstChild("FramewispSelect") then
	-- _select: one live choice per parent. The button keeps its baked look and
	-- gains an outline that animates in when it is picked — the inventory-slot
	-- behaviour every shop UI ends up writing by hand.
	local sel = Instance.new("LocalScript")
	sel.Name = "FramewispSelect"
	sel.Source = [==[
-- Framewisp: _select — click a card to select it, one at a time per parent.
-- Put the tag on the thing that should light up: the outline square you drew
-- INSIDE the card works, and so does the card itself.
-- The outline colour/thickness/pop come from the plugin; a Studio attribute wins.
local TweenService = game:GetService("TweenService")
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end
local function fwScaleHost(el) -- Roblox honours ONE UIScale per object
	local sc = el:FindFirstChild("FW_Scale")
	if not sc then
		sc = el:FindFirstChildWhichIsA("UIScale")
		if sc then
			sc.Name = "FW_Scale"
		else
			sc = Instance.new("UIScale")
			sc.Name = "FW_Scale"
			sc:SetAttribute("FW_Owned", true)
			sc.Parent = el
		end
	end
	return sc
end
local function fwScaleApply(host)
	local total = 1
	for _, ch in ipairs(host:GetChildren()) do
		if ch:IsA("NumberValue") then total = total * ch.Value end
	end
	host.Scale = total
end
local function fwChannel(el, key) -- every runtime writes its OWN channel; the product applies once
	local host = fwScaleHost(el)
	local ch = host:FindFirstChild(key)
	if not ch then
		ch = Instance.new("NumberValue")
		ch.Name = key
		ch.Value = 1
		ch:SetAttribute("FW_Owned", true)
		ch.Parent = host
		ch.Changed:Connect(function() fwScaleApply(host) end)
	end
	return ch
end
local function fwRotSet(el, key, deg) -- Rotation is shared by three runtimes too
	local base = el:GetAttribute("FW_RotBase")
	if base == nil then
		base = el.Rotation
		el:SetAttribute("FW_RotBase", base)
	end
	el:SetAttribute(key, deg)
	local total = 0
	for _, k in ipairs({ "r_juice", "r_spin", "r_tl", "r_hover" }) do
		local v = el:GetAttribute(k)
		if type(v) == "number" then total = total + v end
	end
	el.Rotation = base + total
end
local GREEN, WIDTH, POP, TIME = Color3.fromRGB(74, 222, 128), 3, 1.06, 0.18
local POP_TIME = 0.16

local function num(el, manual, auto, def)
	local v = el:GetAttribute(manual)
	if type(v) ~= "number" then v = el:GetAttribute(auto) end
	if type(v) ~= "number" then v = def end
	return v
end

local function colourOf(el)
	local v = el:GetAttribute("SelectColor")
	if typeof(v) == "Color3" then return v end
	if type(v) ~= "number" then v = el:GetAttribute("FigmaSelectColor") end
	if type(v) == "number" then return Color3.fromRGB(math.floor(v / 65536) % 256, math.floor(v / 256) % 256, v % 256) end
	return GREEN
end

local current = nil
local function outlineOf(btn)
	local st = btn:FindFirstChildWhichIsA("UIStroke")
	if not st then
		st = Instance.new("UIStroke")
		st.Name = "FWSelectOutline"
		st.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
		st.Thickness = 0
		st.Transparency = 1
		st.Parent = btn
	end
	return st
end

local function scaleOf(btn)
	return fwChannel(btn, "k_select") -- its own channel: _smooth owns k_btn
end

local function paint(mark, on, btn)
	local st = outlineOf(mark)
	local t = num(mark, "SelectTime", "FigmaSelectTime", TIME)
	local w = num(mark, "SelectWidth", "FigmaSelectWidth", WIDTH)
	local rest = st:GetAttribute("FWRestWidth")
	if type(rest) ~= "number" then
		rest = st.Thickness
		st:SetAttribute("FWRestWidth", rest)
		st:SetAttribute("FWRestColor", st.Color)
		st:SetAttribute("FWRestAlpha", st.Transparency)
	end
	if t <= 0.001 then
		if on then
			st.Color = colourOf(mark)
			st.Thickness = st:GetAttribute("FW_StrokeScaled") and (w / math.max(1, math.min(btn.AbsoluteSize.X, btn.AbsoluteSize.Y))) or w
			st.Transparency = 0
		else
			st.Thickness = rest
			st.Transparency = st:GetAttribute("FWRestAlpha") or 1
		end
	elseif on then
		local info = TweenInfo.new(t, Enum.EasingStyle.Back, Enum.EasingDirection.Out)
		st.Color = colourOf(mark)
		TweenService:Create(st, info, { Thickness = w, Transparency = 0 }):Play()
	else
		TweenService:Create(st, TweenInfo.new(t), {
			Thickness = rest,
			Transparency = st:GetAttribute("FWRestAlpha") or 1,
		}):Play()
	end
	local pop = num(mark, "SelectPop", "FigmaSelectPop", POP)
	if on and pop > 1.001 and btn then
		local pt = math.max(t, POP_TIME)
		local sc = scaleOf(btn)
		local up = TweenService:Create(sc, TweenInfo.new(pt * 0.45, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), { Value = pop })
		up.Completed:Connect(function()
			TweenService:Create(sc, TweenInfo.new(pt * 0.55, Enum.EasingStyle.Back, Enum.EasingDirection.Out), { Value = 1 }):Play()
		end)
		up:Play()
	end
end

local function clickTargetFor(el)
	local n = el
	while n and n ~= gui do
		if n:IsA("GuiButton") then return n end
		n = n.Parent
	end
	return nil
end

for _, d in ipairs(fwAll()) do
	if d:GetAttribute("FigmaSelect") and d:IsA("GuiObject") then
		local mark = d
		local btn = clickTargetFor(mark)
		local host = btn or mark
		outlineOf(mark) -- built up front so the first click has nothing to create
		local group = host.Parent
		local function release(m)
			if not (m and m.Parent) then return end
			local pb = clickTargetFor(m) or m
			paint(m, false, pb)
			pb:SetAttribute("FWSelected", false)
			if pb.Parent then pb.Parent:SetAttribute("FWSelected", nil) end
		end
		local function choose()
			if current == mark then -- the same card takes its choice back
				release(mark)
				current = nil
				return
			end
			release(current)
			current = mark
			host:SetAttribute("FWSelected", true)
			if group then group:SetAttribute("FWSelected", host.Name) end
			paint(mark, true, host)
		end
		if btn then
			btn.MouseButton1Click:Connect(choose)
		else
			mark.Active = true
			mark.InputBegan:Connect(function(input)
				if input.UserInputType == Enum.UserInputType.MouseButton1
					or input.UserInputType == Enum.UserInputType.Touch then
					choose()
				end
			end)
		end
	end
end
]==]
	stampRuntime(sel)
	sel:SetAttribute("FWv", 4)
	sel.Parent = screen
	end

	if hasPrompt and not screen:FindFirstChild("FramewispPrompt") then
	local pr = Instance.new("LocalScript")
	pr.Name = "FramewispPrompt"
	pr.Source = [==[
-- Framewisp: _prompt — this billboard is the custom UI of a ProximityPrompt.
-- Visuals only: shows the UI when the prompt appears; while the key is held,
-- every _hold element fills with the hold colour — its OWN stroke repainted
-- through a gradient with a hard sweeping edge (no copies; the stroke turns
-- white and the gradient carries both colours, because gradients multiply).
-- Released early, the fill drains back instead of snapping. Colour/style:
-- Colour: a "HoldColor" (Color3) attribute on the _hold element.
-- Your game logic connects prompt.Triggered in your own script — the prompt
-- sits on the anchor Part, where KeyCode, HoldDuration and
-- MaxActivationDistance are plain Properties. Safe to delete for a static UI.
local pps = game:GetService("ProximityPromptService")
local RunService = game:GetService("RunService")
local gui = script.Parent
local function fwBillboards()
	local list = {}
	if gui:IsA("BillboardGui") then list[#list + 1] = gui end
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value and v.Value:IsA("BillboardGui") then
			list[#list + 1] = v.Value
		end
	end
	for _, v in ipairs(gui:GetDescendants()) do
		if v:IsA("BillboardGui") then list[#list + 1] = v end
	end
	return list
end
local function wire(bb)
	local root = bb:FindFirstChildWhichIsA("GuiObject")
	if not root or root:GetAttribute("FigmaPrompt") == nil then return end
	local anchor = bb.Adornee
	if typeof(anchor) ~= "Instance" then anchor = bb.Parent end
	if typeof(anchor) ~= "Instance" or not anchor:IsA("BasePart") then return end
	local prompt = anchor:FindFirstChildOfClass("ProximityPrompt")
	if not prompt then return end
	bb.Enabled = false
	print(("[Framewisp] prompt runtime v%s on %s"):format(tostring(script:GetAttribute("FWv")), bb:GetFullName()))
	local fills = {}
	for _, d in ipairs(bb:GetDescendants()) do
		if d:GetAttribute("FigmaHold") ~= nil and d:IsA("GuiObject") then fills[#fills + 1] = d end
	end
	local wraps = {}
	for _, f in ipairs(fills) do
		local col = f:GetAttribute("HoldColor")
		if typeof(col) ~= "Color3" then
			local n = tonumber(f:GetAttribute("FigmaHoldColor"))
			col = n and Color3.fromRGB(math.floor(n / 65536) % 256, math.floor(n / 256) % 256, n % 256)
				or Color3.fromRGB(34, 197, 94)
		end
		do
			local st = f:FindFirstChildOfClass("UIStroke")
			local host, base
			if st then
				base = st.Color
				st.Color = Color3.new(1, 1, 1) -- gradients multiply; white lets the gradient paint
				host = st
			else
				base = f:IsA("ImageLabel") and f.ImageColor3 or f.BackgroundColor3
				if f:IsA("ImageLabel") then f.ImageColor3 = Color3.new(1, 1, 1)
				else f.BackgroundColor3 = Color3.new(1, 1, 1) end
				host = f
			end
			local grad = Instance.new("UIGradient")
			grad.Color = ColorSequence.new(base)
			grad.Parent = host
			print(("[Framewisp] hold %q: %s"):format(f.Name, st and "fills its stroke" or "BACKGROUND fill (this layer has no UIStroke)"))
			wraps[#wraps + 1] = { grad = grad, base = base, col = col }
		end
	end
	local function setFill(p)
		for _, w in ipairs(wraps) do
			if p >= 0.96 then
				w.grad.Color = ColorSequence.new(w.col)
			elseif p <= 0.001 then
				w.grad.Color = ColorSequence.new(w.base) -- the designed look, exactly
			else
				local edge = math.clamp(p * 1.08 - 0.04, 0.002, 0.996)
				w.grad.Color = ColorSequence.new({
					ColorSequenceKeypoint.new(0, w.col),
					ColorSequenceKeypoint.new(edge, w.col),
					ColorSequenceKeypoint.new(math.min(edge + 0.002, 0.998), w.base),
					ColorSequenceKeypoint.new(1, w.base),
				})
			end
		end
	end
	local holding = nil
	local fillNow = 0
	local rawSetFill = setFill
	setFill = function(p) fillNow = p rawSetFill(p) end
	pps.PromptShown:Connect(function(pp)
		if pp == prompt then bb.Enabled = true setFill(0) end
	end)
	pps.PromptHidden:Connect(function(pp)
		if pp == prompt then bb.Enabled = false holding = nil setFill(0) end
	end)
	prompt.PromptButtonHoldBegan:Connect(function()
		local t0 = os.clock()
		holding = t0
		local dur = math.max(prompt.HoldDuration, 0.05)
		local conn
		conn = RunService.RenderStepped:Connect(function()
			if holding ~= t0 then conn:Disconnect() return end
			local p = math.min((os.clock() - t0) / dur, 1)
			setFill(p)
			if p >= 1 then conn:Disconnect() end
		end)
	end)
	local firedAt = 0
	prompt.PromptButtonHoldEnded:Connect(function()
		holding = nil
		if os.clock() - firedAt < 0.6 then return end -- a completed hold is not a release
		local from = fillNow -- drain back, 3x faster than the fill
		local t0 = os.clock()
		local dur = math.max(prompt.HoldDuration, 0.05) / 3 * from
		if dur <= 0 then setFill(0) return end
		local conn
		conn = RunService.RenderStepped:Connect(function()
			if holding then conn:Disconnect() return end
			local k = math.min((os.clock() - t0) / dur, 1)
			setFill(from * (1 - k))
			if k >= 1 then conn:Disconnect() end
		end)
	end)
	prompt.Triggered:Connect(function()
		firedAt = os.clock()
		holding = nil
		setFill(1)
		task.delay(0.45, function() if not holding then setFill(0) end end)
	end)
end
for _, bb in ipairs(fwBillboards()) do
	local ok, err = pcall(wire, bb)
	if not ok then warn("[Framewisp] prompt: " .. tostring(err)) end
end
]==]
	stampRuntime(pr)
	pr:SetAttribute("FWv", 6)
	pr.Parent = screen
	end

	if hasFall and not screen:FindFirstChild("FramewispFall") then
	local fall = Instance.new("LocalScript")
	fall.Name = "FramewispFall"
	fall.Source = [==[
-- Framewisp: _fall — copies of the layer drift down behind the design.
-- The tagged layer is the TEMPLATE: it hides itself and its copies fall inside
-- the frame it lived in, each at its own size, tilt and fade. Attributes:
-- FallCount, FallTime (seconds top to bottom), FallAlpha, FallScale (smallest
-- copy, 1 = never smaller), FallTilt (degrees either way), FallSpread + FallGap
-- (keep copies apart, gap in copy widths). FallHostX/Y/W/H/R say
-- which box the copies rain inside, as fractions of the layer's own box; without
-- them the copies fill whatever the layer's parent is. The copies sit at the
-- template's own ZIndex, so the layer order in Figma decides what covers them.
-- A dedicated native _stroke child stays on the card; it is never the rain
-- template unless that child also explicitly carries _fall. With only outline
-- children, the card stays intact until particle artwork or an upload is added.
-- FigmaFallTemplateId resolves exact authored artwork through generated mask
-- wrappers. A missing identity fails closed instead of raining the whole card.
-- Safe to delete: the layer comes back and nothing falls.
local RunService = game:GetService("RunService")
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end
local function attr(el, key, def)
	local v = el:GetAttribute(key)
	if type(v) ~= "number" then v = el:GetAttribute("Figma" .. key) end
	return type(v) == "number" and v or def
end
local drops = {}
local roots, groups, hooks, watched = fwRoots(), {}, {}, {}
local missingTemplates = {}
local stopped, queued = false, false
local function inside(el)
	for _, root in ipairs(roots) do if el == root or el:IsDescendantOf(root) then return true end end
	return false
end
local function release(el)
	local group = groups[el]
	if not group then return end
	groups[el] = nil
	for i = #drops, 1, -1 do
		local d = drops[i]
		if d.owner == group then table.remove(drops, i); d.art:Destroy() end
	end
	for _, item in ipairs(group.pool) do
		if item.el.Parent then item.el.Visible = item.visible end
	end
	if group.mine and group.stage.Parent then group.stage:Destroy() end
	el:SetAttribute("FW_Fall", nil)
end
local function applyVariant(d, index)
	local item = d.owner.pool[index]
	d.variant, d.w, d.h, d.aspect = index, item.el.Size.X, item.el.Size.Y, item.aspect
	if #d.owner.pool > 1 then
		d.art.Image = item.el.Image
		d.art.ImageColor3 = item.el.ImageColor3
		for _, f in ipairs(d.fades) do
			if f.c == d.art and f.p == "ImageTransparency" then f.b = item.el.ImageTransparency end
		end
	end
end
local FADE = 0.18 -- share of the trip spent arriving, and the same leaving
local myVer = "?"
do
	local ok, v = pcall(function() return script:GetAttribute("FWv") end)
	if ok and v then myVer = tostring(v) end
end
local function scatter(d, first)
	if not first and #d.owner.pool > 1 then
		applyVariant(d, d.owner.next)
		d.owner.next = d.owner.next % #d.owner.pool + 1
	end
	d.rot = (math.random() * 2 - 1) * d.tilt
	d.dir = math.random() < 0.5 and -1 or 1 -- each copy turns its own way
	d.scale = d.minS + math.random() * (d.maxS - d.minS)
	d.speed = 1 / (d.time * (0.75 + math.random() * 0.5)) -- no two fall in step
	d.t = first and math.random() or 0
	d.x = math.random()
	local need = d.sep0 * (d.wf or 0.2) -- asked gap, in stage widths, at this copy's last drawn width
	if need > 0 then
		local xs = {} -- middle of the widest hole, wandering only in its slack: random retries barely move a full frame
		for _, o in ipairs(drops) do
			if o ~= d and o.grp == d.grp then xs[#xs + 1] = o.x end
		end
		table.sort(xs)
		local from, to, size, prev = 0, 1, -1, 0
		for i = 1, #xs + 1 do
			local cur = xs[i] or 1
			if cur - prev > size then size, from, to = cur - prev, prev, cur end
			prev = cur
		end
		local slack = math.max(0, (size - need) / 2)
		d.x = (from + to) / 2 + (math.random() * 2 - 1) * slack
	end
end
local function exactTemplate(el, id)
	if el:GetAttribute("FigmaNodeId") == id then return el end
	for _, child in ipairs(el:GetDescendants()) do
		if child:IsA("GuiObject") and not child:GetAttribute("FW_FallDrop")
			and not child:GetAttribute("FW_FallStage") and child:GetAttribute("FigmaNodeId") == id then
			return child
		end
	end
	return nil
end
local function wire(el, signature)
	if not el:IsA("GuiObject") then return end
	if not inside(el) or not el:GetAttribute("FigmaFall") or el:GetAttribute("FigmaFall") == 0 or el:GetAttribute("FW_Fall") then return end
	local host = el.Parent -- the copies fall in the group the template sits in
	if not host or not host:IsA("GuiObject") then return end
	local tpl, over = el, false -- old blueprints choose the top eligible child; exact exports choose authored artwork
	local templateId = el:GetAttribute("FigmaFallTemplateId")
	if type(templateId) == "string" then
		tpl = exactTemplate(el, templateId)
		if templateId == "" or not tpl then
			if not missingTemplates[el] then
				missingTemplates[el] = true
				warn(("[Framewisp] _fall on %q could not find template %q. The card was kept intact; restore the authored layer or re-export."):format(el.Name, templateId))
			end
			return
		end
		over = tpl ~= el
	else
		local best, visibleChildren = nil, 0
		local active = function(child, key)
			local value = child:GetAttribute(key)
			return value ~= nil and value ~= false and value ~= 0
		end
		for _, c in ipairs(el:GetChildren()) do
			if c:IsA("GuiObject") and c.Visible ~= false then
				visibleChildren += 1
				local outlineOnly = active(c, "FigmaStroke") and not active(c, "FigmaFall")
					and c:FindFirstChildWhichIsA("UIStroke") ~= nil
				if not outlineOnly and (not best or c.ZIndex >= best.ZIndex) then best = c end
			end
		end
		if best then tpl, over = best, true end
		if not best and visibleChildren > 0 then
			if not missingTemplates[el] then
				missingTemplates[el] = true
				warn(("[Framewisp] _fall on %q has only dedicated outline children. Add particle artwork or a Fall image; the card was kept intact."):format(el.Name))
			end
			return
		end
	end
	missingTemplates[el] = nil
	el:SetAttribute("FW_Fall", true)
	local low = over and (el.ZIndex + 1) or el.ZIndex -- over the content, or the template's own slot
	local stage, mine = host, false
	if not host:GetAttribute("FigmaFallBox") then
		local in3D, n = false, host
		while n and n ~= gui do -- one CanvasGroup anywhere in a 3D card and the card refuses to tilt
			if n:GetAttribute("Figma3D") or n:GetAttribute("FigmaTilt") or n:GetAttribute("FigmaSwing") then in3D = true break end
			n = n.Parent
		end
		stage = Instance.new(in3D and "Frame" or "CanvasGroup") -- older blueprint has no imported box: use the parent
		if not in3D then stage.GroupTransparency = 0 end
		stage.Name = el.Name .. "_Fall"
		stage.BackgroundTransparency = 1
		stage.BorderSizePixel = 0
		stage.ClipsDescendants = true
		stage.ZIndex = low
		stage.AnchorPoint = Vector2.new(0.5, 0.5)
		stage.Position = UDim2.fromScale(0.5, 0.5)
		stage.Size = UDim2.fromScale(1, 1)
		stage:SetAttribute("FW_Owned", true)
		stage:SetAttribute("FW_FallStage", true)
		stage.Parent = host
		mine = true
	end
	local n = math.clamp(math.floor(attr(el, "FallCount", 12)), 1, 60)
	local time = math.max(0.3, attr(el, "FallTime", 6))
	local alpha = math.clamp(attr(el, "FallAlpha", 0.75), 0, 1)
	local minS = math.clamp(attr(el, "FallScale", 0.6), 0.15, 2)
	local maxS = math.clamp(attr(el, "FallScaleMax", 1), 0.15, 2)
	if maxS < minS then maxS = minS end -- a crossed pair means "exactly this size"
	local tilt = math.clamp(attr(el, "FallTilt", 40), 0, 180)
	local sep0 = attr(el, "FallSpread", 0) >= 1 and math.clamp(attr(el, "FallGap", 1), 0.2, 3) or 0
	local spin = attr(el, "FallSpin", 0) >= 1 and math.clamp(attr(el, "FallSpinSpeed", 90), 0, 3600) or 0 -- degrees per second; off by default
	if not stage:IsA("CanvasGroup") then
		tilt, spin = 0, 0 -- a plain Frame cannot clip a rotated copy; inside a 3D card the box was flattened so the CARD can tilt
	end
	local aspect = attr(el, "FallAspect", 0) -- the image's own w/h; 0 = keep the drawn box
	local nested = type(templateId) == "string" and tpl ~= el and tpl.Parent ~= el -- use current visual size through mask wrappers
	local pool = {{ el = tpl, aspect = aspect, visible = tpl.Visible, absolute = nested }}
	if el:GetAttribute("FigmaFallVariant") == 1 then
		local variants = {}
		for _, child in ipairs(host:GetChildren()) do
			local index = child:GetAttribute("FigmaFallVariant")
			if child:IsA("ImageLabel") and type(index) == "number" and index >= 2 and index <= 4 then
				variants[#variants + 1] = { el = child, index = index, aspect = attr(child, "FallAspect", 0), visible = child.Visible }
			end
		end
		table.sort(variants, function(a, b) return a.index < b.index end)
		for _, item in ipairs(variants) do if #pool < 4 then pool[#pool + 1] = item end end
	end
	local group = { pool = pool, next = n % #pool + 1, stage = stage, mine = mine, signature = signature, templateParent = tpl.Parent }
	groups[el] = group
	local strip = function(c, show)
		for k in pairs(c:GetAttributes()) do -- scenery: no tag may wake another runtime
			if k:sub(1, 5) == "Figma" or k:sub(1, 3) == "FW_" then c:SetAttribute(k, nil) end
		end
		c:SetAttribute("FW_Owned", true)
		c:SetAttribute("FW_FallDrop", true)
		if show ~= false then c.Visible = true end
	end
	local fadeTargets = function(root) -- every surface a copy can fade, at the template's own value
		local out = {}
		local add = function(c, prop)
			local ok, v = pcall(function() return c[prop] end)
			if ok and type(v) == "number" then out[#out + 1] = { c = c, p = prop, b = v } end
		end
		local scan = function(c)
			if c:IsA("GuiObject") then add(c, "BackgroundTransparency") end
			if c:IsA("ImageLabel") or c:IsA("ImageButton") then add(c, "ImageTransparency") end
			if c:IsA("TextLabel") or c:IsA("TextButton") or c:IsA("TextBox") then
				add(c, "TextTransparency")
				add(c, "TextStrokeTransparency")
			end
			if c:IsA("CanvasGroup") then add(c, "GroupTransparency") end
			if c:IsA("UIStroke") then add(c, "Transparency") end
		end
		scan(root)
		for _, c in ipairs(root:GetDescendants()) do scan(c) end
		return out
	end
	for i = 1, n do
		local item = pool[(i - 1) % #pool + 1]
		local art = item.el:Clone()
		for _, child in ipairs(art:GetDescendants()) do
			local template = child:GetAttribute("FigmaFlowOverlay")
			if child.Parent and ((template ~= nil and template ~= false and template ~= 0 and child:IsA("GuiObject") and not child.Visible)
				or (child:GetAttribute("FW_Owned") == true and child:GetAttribute("FW_FlowOverlay") == true)) then child:Destroy() end
		end
		strip(art)
		if item.absolute then art.Visible = false end -- wait for a valid native layout before showing a nested copy
		for _, child in ipairs(art:GetDescendants()) do
			if child:IsA("GuiObject") then strip(child, false) end
		end
		art.Name = el.Name .. "_Drop" .. i
		art.AnchorPoint = Vector2.new(0.5, 0.5)
		art.ZIndex = low
		if art:IsA("ImageLabel") or art:IsA("ImageButton") then
			local st = art.ScaleType
			if st == Enum.ScaleType.Crop or st == Enum.ScaleType.Fit then
				art.ScaleType = Enum.ScaleType.Stretch -- Crop zooms into a fragment; Fit keeps a baked stretch
			end
		end
		art.Parent = stage
		local d = { art = art, w = item.el.Size.X, h = item.el.Size.Y, time = time, minS = minS, tilt = tilt,
			alpha = alpha, fades = fadeTargets(art), warm = 0, aspect = aspect, maxS = maxS, owner = group,
			grp = stage, sep0 = sep0, spin = spin }
		applyVariant(d, (i - 1) % #pool + 1)
		scatter(d, true)
		d.t = (i - 1) / n -- spread the first pass out, or they all arrive together
		drops[#drops + 1] = d
	end
	for _, item in ipairs(pool) do item.el.Visible = false end
	local sp, sz = stage.AbsolutePosition, stage.AbsoluteSize
	local r = function(v) return math.floor(v + 0.5) end
	local lc = stage:FindFirstAncestorWhichIsA("LayerCollector")
	local zb, zGlobal = "?", false
	if lc then
		local ok, v = pcall(function() return lc.ZIndexBehavior end)
		if ok and v then
			zb = tostring(v.Name or v)
			zGlobal = v == Enum.ZIndexBehavior.Global
		end
	end
	if zGlobal then
		warn(("[Framewisp] _fall: %s.ZIndexBehavior is Global. A CanvasGroup does not flatten there, "
			.. "so the tilted copies will not be cut by the box. Set it to Sibling."):format(lc:GetFullName()))
	end
	local tex = "(not an image)"
	if tpl:IsA("ImageLabel") or tpl:IsA("ImageButton") then
		tex = tostring(tpl.Image)
		local src = tpl:GetAttribute("FW_ImageSource")
		if src and tostring(src) ~= tex then tex = tex .. " (source " .. tostring(src) .. ")" end
	end
	print(("[Framewisp] _fall v%s %q x%d z%d | box %s | aspect %.3f | %s | zindex %s | template %s | %s %d,%d %dx%d"):format(
		myVer, el.Name, n, stage.ZIndex,
		mine and "runtime (no box in blueprint — re-export)" or "import",
		attr(el, "FallAspect", 0),
		stage.ClassName == "CanvasGroup" and "canvas" or "PLAIN FRAME (a tilted copy is not clipped)",
		zb, tex, stage.Name, r(sp.X), r(sp.Y), r(sz.X), r(sz.Y)))
end
local queueRefresh
local rootHooks, references = {}, {}
local controls = { "Count", "Time", "Alpha", "Scale", "ScaleMax", "Tilt", "Spread", "Gap", "Spin", "SpinSpeed", "Aspect" }
local function unwatch(el)
	local record = watched[el]
	if not record then return end
	watched[el] = nil
	missingTemplates[el] = nil
	for _, hook in ipairs(record.hooks) do hook:Disconnect() end
end
local function watch(el)
	if not el:IsA("GuiObject") or el:GetAttribute("FW_FallDrop") or el:GetAttribute("FW_FallStage") then return end
	if not watched[el] then
		watched[el] = { level = 1, hooks = {} }
		watched[el].hooks[#watched[el].hooks + 1] = el.AncestryChanged:Connect(function() queueRefresh() end)
		for _, key in ipairs({ "FigmaFall", "FigmaFallVariant", "FigmaNodeId", "FigmaFallTemplateId" }) do
			watched[el].hooks[#watched[el].hooks + 1] = el:GetAttributeChangedSignal(key):Connect(function() queueRefresh() end)
		end
	end
	if watched[el].level == 1 and (el:GetAttribute("FigmaFall") or el:GetAttribute("FigmaFallVariant")) then
		watched[el].level = 2
		for _, prop in ipairs({ "Size", "ZIndex", "Image", "ImageColor3", "ImageTransparency" }) do
			if prop ~= "Image" and prop ~= "ImageColor3" and prop ~= "ImageTransparency" or el:IsA("ImageLabel") or el:IsA("ImageButton") then
				watched[el].hooks[#watched[el].hooks + 1] = el:GetPropertyChangedSignal(prop):Connect(function() queueRefresh() end)
			end
		end
		for _, key in ipairs(controls) do
			for _, prefix in ipairs({ "Fall", "FigmaFall" }) do
				watched[el].hooks[#watched[el].hooks + 1] = el:GetAttributeChangedSignal(prefix .. key):Connect(function() queueRefresh() end)
			end
		end
	end
end
local function signature(el)
	local id = el:GetAttribute("FigmaFallTemplateId")
	local target = type(id) == "string" and exactTemplate(el, id) or nil
	local out = { tostring(el.Parent), tostring(el.Size), tostring(el.ZIndex), tostring(el:GetAttribute("FigmaFallVariant")), tostring(id), tostring(target) }
	if target then
		out[#out + 1] = tostring(target.Parent)
		out[#out + 1] = tostring(target.Size)
	end
	for _, key in ipairs(controls) do out[#out + 1] = tostring(attr(el, "Fall" .. key, -999)) end
	local list = { el }
	if el.Parent and el:GetAttribute("FigmaFallVariant") == 1 then
		for _, child in ipairs(el.Parent:GetChildren()) do
			if child ~= el and child:GetAttribute("FigmaFallVariant") then list[#list + 1] = child end
		end
	end
	for _, item in ipairs(list) do
		watch(item)
		out[#out + 1] = tostring(item)
		out[#out + 1] = tostring(item.Size)
		out[#out + 1] = tostring(item:GetAttribute("FigmaFallVariant"))
		out[#out + 1] = tostring(attr(item, "FallAspect", 0))
		if item:IsA("ImageLabel") or item:IsA("ImageButton") then
			out[#out + 1] = item.Image
			out[#out + 1] = tostring(item.ImageColor3)
			out[#out + 1] = tostring(item.ImageTransparency)
		end
	end
	return table.concat(out, "|"), target, type(id) == "string"
end
local function disconnect(list)
	for _, hook in ipairs(list) do hook:Disconnect() end
end
local function syncRoots()
	local refs, nextRoots, seen = {}, {}, {}
	for _, child in ipairs(gui:GetChildren()) do
		if child:IsA("ObjectValue") then
			refs[child] = true
			if not references[child] then
				references[child] = {
					child:GetPropertyChangedSignal("Value"):Connect(function() queueRefresh() end),
					child:GetPropertyChangedSignal("Name"):Connect(function() queueRefresh() end),
				}
			end
		end
	end
	for ref, list in pairs(references) do
		if not refs[ref] then disconnect(list); references[ref] = nil end
	end
	for _, root in ipairs(fwRoots()) do
		if not seen[root] then seen[root] = true; nextRoots[#nextRoots + 1] = root end
	end
	roots = nextRoots
	for root, list in pairs(rootHooks) do
		if not seen[root] then disconnect(list); rootHooks[root] = nil end
	end
	for _, root in ipairs(roots) do
		if not rootHooks[root] then
			rootHooks[root] = {
				root.DescendantAdded:Connect(function(el)
					if el:IsA("ObjectValue") and el.Parent == gui then queueRefresh() end
					if el:GetAttribute("FW_FallDrop") or el:GetAttribute("FW_FallStage") then return end
					watch(el)
					if el:GetAttribute("FigmaFall") or el:GetAttribute("FigmaFallVariant") or el:GetAttribute("FigmaFallBox") or el:GetAttribute("FigmaNodeId") then queueRefresh() end
				end),
				root.DescendantRemoving:Connect(function(el)
					if references[el] then queueRefresh() end
					unwatch(el)
					if groups[el] then release(el) end
					if el:GetAttribute("FigmaFallVariant") or el:GetAttribute("FigmaNodeId") then queueRefresh() end
				end),
			}
		end
	end
	for el in pairs(watched) do if not inside(el) then unwatch(el) end end
end
local function refresh()
	queued = false
	if stopped then return end
	syncRoots()
	for el in pairs(groups) do
		local tag = el:GetAttribute("FigmaFall")
		if not inside(el) or not tag or tag == 0 then release(el) end
	end
	for _, el in ipairs(fwAll()) do
		watch(el)
		if el:IsA("GuiObject") and el:GetAttribute("FigmaFall") and el:GetAttribute("FigmaFall") ~= 0 then
			local key, target, exact = signature(el)
			local group = groups[el]
			if group and (group.signature ~= key or exact and
				(group.pool[1].el ~= target or group.templateParent ~= (target and target.Parent))) then release(el) end
			if not groups[el] then wire(el, key) end
		end
	end
end
queueRefresh = function()
	if stopped or queued then return end
	queued = true
	task.defer(refresh)
end
refresh()
if script.Destroying then hooks[#hooks + 1] = script.Destroying:Connect(function()
	stopped = true
	for el in pairs(groups) do release(el) end
	for el in pairs(watched) do unwatch(el) end
	for _, list in pairs(rootHooks) do disconnect(list) end
	for _, list in pairs(references) do disconnect(list) end
	for _, hook in ipairs(hooks) do hook:Disconnect() end
end) end

hooks[#hooks + 1] = RunService.RenderStepped:Connect(function(dt)
	if stopped then return end
	for el in pairs(groups) do if not inside(el) then release(el) end end
	for _, d in ipairs(drops) do
		local stage = d.art.Parent
		if stage then
			local item = d.owner.pool[d.variant]
			local absolute = item.absolute and item.el.AbsoluteSize
			if absolute and (absolute.X ~= absolute.X or absolute.Y ~= absolute.Y
				or absolute.X <= 0 or absolute.Y <= 0 or absolute.X == math.huge or absolute.Y == math.huge) then
				d.art.Visible = false -- layout is not ready; do not advance an invisible flight
				continue
			end
			if absolute then d.art.Visible = true end
			d.t = d.t + dt * d.speed * (1.4 / (1 + (d.half or 0.2) * 2)) -- same on-screen pace as before
			if d.t >= 1 then scatter(d, false) end
			if (d.spin or 0) > 0 then d.rot = (d.rot + d.dir * d.spin * dt) % 360 end -- spinning: the tilt is only where it starts
			local sw = math.max(1, stage.AbsoluteSize.X)
			local sh = math.max(1, stage.AbsoluteSize.Y)
			local cw = (d.w.Scale * sw + d.w.Offset) * d.scale
			local ch = (d.h.Scale * sh + d.h.Offset) * d.scale
			if absolute then cw, ch = absolute.X * d.scale, absolute.Y * d.scale end
			if d.aspect > 0 and cw > 0 and ch > 0 then -- the image's own shape, not the stretch it was drawn at
				if cw / ch > d.aspect then cw = ch * d.aspect else ch = cw / d.aspect end
			end
			local a = math.rad(d.rot)
			local ca, sa = math.abs(math.cos(a)), math.abs(math.sin(a))
			local bw, bh = cw * ca + ch * sa, cw * sa + ch * ca -- the tilted picture's own bounds
			d.wf = math.clamp(bw / sw, 0.01, 1) -- footprint for the keep-apart gap
			local travelHeight = (d.spin or 0) > 0 and math.sqrt(cw * cw + ch * ch) or bh
			d.half = math.clamp((travelHeight / 2) / sh, 0, 2) -- spinning keeps one flight span at every angle
			local y = -d.half + d.t * (1 + d.half * 2) -- fully above at 0, fully gone at 1
			d.art.Size = UDim2.fromOffset(math.ceil(cw), math.ceil(ch))
			d.art.Position = UDim2.fromScale(d.x, y)
			d.art.Rotation = d.rot
			d.warm = math.min(1, d.warm + dt * 3) -- the first pass starts mid-flight
			local env = math.min(d.t / FADE, (1 - d.t) / FADE, 1) * d.warm
			if env < 0 then env = 0 end
			local k = (1 - d.alpha) * env
			for _, f in ipairs(d.fades) do
				f.c[f.p] = 1 - (1 - f.b) * k
			end
		end
	end
end)
]==]
	stampRuntime(fall)
	fall:SetAttribute("FWv", 33)
	fall.Parent = screen
	end

	if hasFocus and not screen:FindFirstChild("FramewispFocus") then
	local focus = Instance.new("LocalScript")
	focus.Name = "FramewispFocus"
	focus.Source = [==[
-- Framewisp: _focus — opening this panel focuses the world behind it.
-- The camera pushes in, Lighting picks up a blur, and the world can dim; closing
-- the panel puts all three back. Attributes: FocusFov (degrees ADDED to the
-- game's own field of view, negative pushes in), FocusBlur, FocusDim (0-1),
-- FocusTime (seconds). Safe to delete: the world stops reacting, nothing else.
local TweenService = game:GetService("TweenService")
local Lighting = game:GetService("Lighting")
local RunService = game:GetService("RunService")
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end
local function attr(el, key, def)
	local v = el:GetAttribute(key)
	if type(v) ~= "number" then v = el:GetAttribute("Figma" .. key) end
	return type(v) == "number" and v or def
end

local open = {} -- one shared set of world effects, however many panels are open
local openCount = 0
local blur, dim
local baseFov, fovOwned = nil, false
local function cam() return workspace.CurrentCamera end

local function ensure()
	if not blur or not blur.Parent then
		blur = Lighting:FindFirstChild("FW_FocusBlur") or Instance.new("BlurEffect")
		blur.Name = "FW_FocusBlur"
		blur.Size = 0
		blur.Enabled = true
		blur.Parent = Lighting
	end
	if not dim or not dim.Parent then
		dim = Lighting:FindFirstChild("FW_FocusDim") or Instance.new("ColorCorrectionEffect")
		dim.Name = "FW_FocusDim"
		dim.Brightness = 0
		dim.Enabled = true
		dim.Parent = Lighting
	end
end

local function settle() -- strongest open panel wins; none open = the world back
	local fov, bl, dm, t = 0, 0, 0, 0.3
	for panel in pairs(open) do
		if panel.Parent then
			local f = attr(panel, "FocusFov", -8)
			if math.abs(f) > math.abs(fov) then fov = f end
			bl = math.max(bl, attr(panel, "FocusBlur", 18))
			dm = math.max(dm, attr(panel, "FocusDim", 0))
			t = math.max(0.05, attr(panel, "FocusTime", 0.35))
		end
	end
	ensure()
	local info = TweenInfo.new(t, Enum.EasingStyle.Quad, Enum.EasingDirection.Out)
	TweenService:Create(blur, info, { Size = bl }):Play()
	TweenService:Create(dim, info, { Brightness = -dm * 0.5 }):Play()
	local c = cam()
	if not c then return end
	if openCount > 0 then
		if not fovOwned then baseFov, fovOwned = c.FieldOfView, true end
		TweenService:Create(c, info, { FieldOfView = math.clamp(baseFov + fov, 1, 120) }):Play()
	elseif fovOwned then
		local back = baseFov
		fovOwned, baseFov = false, nil
		TweenService:Create(c, info, { FieldOfView = back }):Play()
	end
end

local function setOpen(panel, on)
	if on == (open[panel] == true) then return end
	if on then open[panel] = true; openCount = openCount + 1
	else open[panel] = nil; openCount = math.max(0, openCount - 1) end
	settle()
end

local function wire(el)
	if not el:IsA("GuiObject") then return end
	if el:GetAttribute("FigmaFocus") == nil or el:GetAttribute("FW_Focus") then return end
	el:SetAttribute("FW_Focus", true)
	local function shown()
		if not gui.Enabled then return false end
		local n = el
		while n and n ~= gui do
			if n:IsA("GuiObject") and not n.Visible then return false end
			n = n.Parent
		end
		return el.Parent ~= nil
	end
	local hooks = {} -- one Visible hook per ancestor: _close hides the PANEL, not the tagged layer
	local rehook
	local function refresh() setOpen(el, shown()) end
	rehook = function()
		for _, c in ipairs(hooks) do c:Disconnect() end
		hooks = {}
		local n = el
		while n and n ~= gui do
			if n:IsA("GuiObject") then
				hooks[#hooks + 1] = n:GetPropertyChangedSignal("Visible"):Connect(refresh)
			end
			n = n.Parent
		end
		hooks[#hooks + 1] = gui:GetPropertyChangedSignal("Enabled"):Connect(refresh)
		refresh()
	end
	el.AncestryChanged:Connect(function()
		if not el:IsDescendantOf(game) then
			for _, c in ipairs(hooks) do c:Disconnect() end
			hooks = {}
			setOpen(el, false)
		else
			rehook()
		end
	end)
	rehook()
end
for _, d in ipairs(fwAll()) do wire(d) end
for _, r in ipairs(fwRoots()) do r.DescendantAdded:Connect(wire) end

script.Destroying:Connect(function() -- never leave the world blurred
	if blur then blur:Destroy() end
	if dim then dim:Destroy() end
	local c = cam()
	if c and fovOwned and baseFov then c.FieldOfView = baseFov end
end)
]==]
	stampRuntime(focus)
	focus:SetAttribute("FWv", 2)
	focus.Parent = screen
	end

	if hasStroke and not screen:FindFirstChild("FramewispStroke") then
	local strokeFx = Instance.new("LocalScript")
	strokeFx.Name = "FramewispStroke"
	strokeFx.Source = [==[
-- Framewisp: _stroke animates only the UIGradient inside an existing UIStroke.
-- StrokeMode: 0 Rotation (default), 1 Offset. Only the selected channel moves.
-- StrokeAngle / StrokeRotate: initial angle and signed degrees per second.
-- StrokeDirection: travel heading (0 right, 90 down); StrokeSpeed: cycles/sec.
-- Offset translates a mirrored period of the source colors and opacity continuously.
-- StrokeStretch: gradient width (0.5..4); StrokePhase: 0..1 of the mirrored period.
-- Dense sources simplify once per stretch to fit Roblox's 20-key sequence limit.
-- StrokeOffsetX/Y: the gradient's resting Offset, in native normalized units.
-- Manual Stroke* attributes override exported FigmaStroke*. Fill stays untouched.
local RunService = game:GetService("RunService")
local gui = script.Parent
local roots = { gui }
for _, v in ipairs(gui:GetChildren()) do
	if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
		roots[#roots + 1] = v.Value
	end
end
local function number(el, key, fallback, lo, hi)
	local v = el:GetAttribute(key)
	if type(v) ~= "number" or v ~= v or math.abs(v) == math.huge then v = el:GetAttribute("Figma" .. key) end
	if type(v) ~= "number" or v ~= v or math.abs(v) == math.huge then return fallback end
	return math.clamp(v, lo, hi)
end
local function tagged(el)
	local value = el:GetAttribute("FigmaStroke")
	return value ~= nil and value ~= false and value ~= 0
end
local function inside(el)
	for _, root in ipairs(roots) do
		if el == root or el:IsDescendantOf(root) then return true end
	end
	return false
end
local function visible(el)
	local p = el
	while p do
		if p:IsA("GuiObject") and not p.Visible then return false end
		if (p:IsA("ScreenGui") or p:IsA("SurfaceGui") or p:IsA("BillboardGui")) and not p.Enabled then return false end
		p = p.Parent
	end
	return true
end
local function reduced(el)
	local p = el
	while p do
		if p:GetAttribute("FW_ReduceMotion") == true then return true end
		p = p.Parent
	end
	return gui:GetAttribute("FW_ReduceMotion") == true
end
local states, watched, connections = {}, {}, {}
local stopped = false
local function interpolate(a, b, t, color)
	return color and a:Lerp(b, t) or a + (b - a) * t
end
local function sample(keys, u, color)
	local x = u % 2
	if x > 1 then x = 2 - x end
	for i = 2, #keys do
		local a, b = keys[i - 1], keys[i]
		if x <= b.Time then
			local t = (x - a.Time) / (b.Time - a.Time)
			return interpolate(a.Value, b.Value, t, color), color and 0 or interpolate(a.Envelope or 0, b.Envelope or 0, t, false)
		end
	end
	local last = keys[#keys]
	return last.Value, color and 0 or (last.Envelope or 0)
end
local function windowKeys(keys, span)
	local times = {}
	for _, key in ipairs(keys) do times[#times + 1] = key.Time end
	for i = #keys - 1, 2, -1 do times[#times + 1] = 2 - keys[i].Time end
	local n, largest = #times, 0
	for i = 1, n do
		local j = i
		while j < i + n do
			local time = times[(j - 1) % n + 1] + (j > n and 2 or 0)
			if time - times[i] >= span then break end
			j = j + 1
		end
		largest = math.max(largest, j - i)
	end
	return largest + 2
end
local function fitSource(source, stretch, color)
	local keys = {}
	for _, key in ipairs(source) do
		if #keys > 0 and keys[#keys].Time == key.Time then keys[#keys] = key
		else keys[#keys + 1] = key end
	end
	while #keys > 2 and windowKeys(keys, 1 / stretch) > 20 do
		local best, index = math.huge, 2
		for i = 2, #keys - 1 do
			local a, b, c = keys[i - 1], keys[i], keys[i + 1]
			local t = (b.Time - a.Time) / (c.Time - a.Time)
			local error
			if color then
				error = math.max(math.abs(b.Value.R - interpolate(a.Value.R, c.Value.R, t, false)),
					math.abs(b.Value.G - interpolate(a.Value.G, c.Value.G, t, false)), math.abs(b.Value.B - interpolate(a.Value.B, c.Value.B, t, false)))
			else
				local predicted = interpolate(a.Value, c.Value, t, false)
				error = math.max(math.abs(b.Value - predicted), math.abs((b.Envelope or 0) - interpolate(a.Envelope or 0, c.Envelope or 0, t, false)))
			end
			if error < best then best, index = error, i end
		end
		table.remove(keys, index)
	end
	return keys
end
local function translated(keys, first, stretch, color)
	local points = {}
	local function add(u, key)
		local time = (u - first) * stretch
		if time > 0 and time < 1 then points[#points + 1] = { time = time, value = key.Value, envelope = color and 0 or (key.Envelope or 0) } end
	end
	for cycle = math.floor(first / 2), math.floor((first + 1 / stretch) / 2) do
		for _, key in ipairs(keys) do
			add(cycle * 2 + key.Time, key)
			add(cycle * 2 + 2 - key.Time, key)
		end
	end
	table.sort(points, function(a, b) return a.time < b.time end)
	local function keypoint(time, value, envelope)
		return color and ColorSequenceKeypoint.new(time, value) or NumberSequenceKeypoint.new(time, value, envelope)
	end
	local value, envelope = sample(keys, first, color)
	local out = { keypoint(0, value, envelope) }
	for _, point in ipairs(points) do
		local key = keypoint(point.time, point.value, point.envelope)
		if key.Time > 0 and key.Time < 1 then
			if key.Time > out[#out].Time then out[#out + 1] = key
			elseif key.Time == out[#out].Time then out[#out] = key end
		end
	end
	value, envelope = sample(keys, first + 1 / stretch, color)
	out[#out + 1] = keypoint(1, value, envelope)
	return color and ColorSequence.new(out) or NumberSequence.new(out)
end
local function restoreSequences(state)
	if state.first ~= nil then
		state.grad.Color = state.color
		state.grad.Transparency = state.alpha
		state.first = nil
	end
end
local function restore(st, state)
	states[st] = nil
	local grad = state.grad
	if not grad or grad.Parent ~= st then return end
	if state.made then
		grad:Destroy()
	else
		grad.Color = state.color
		grad.Transparency = state.alpha
		grad.Rotation = state.rotation
		grad.Offset = state.offset
	end
end
local function paint(state, dt)
	local el, grad = state.el, state.grad
	local still = reduced(el)
	local mode = number(el, "StrokeMode", 0, 0, 1) >= 0.5 and 1 or 0
	if state.mode ~= mode then
		state.mode, state.turn, state.travel = mode, 0, 0
	end
	local angle = number(el, "StrokeAngle", state.rotation, -360, 360)
	if not still then
		if mode == 0 then
			state.turn = (state.turn + dt * number(el, "StrokeRotate", 45, -360, 360)) % 360
		else
			local direction = number(el, "StrokeDirection", 0, -360, 360)
			local projection = (direction - angle) % 180 == 90 and 0 or math.cos(math.rad(direction - angle))
			state.travel = (state.travel + dt * number(el, "StrokeSpeed", 0.35, 0, 4) * projection) % 1
		end
	end
	local phase = number(el, "StrokePhase", 0, 0, 1)
	grad.Rotation = (angle + (not still and mode == 0 and (state.turn + phase * 360) or 0)) % 360
	local x = number(el, "StrokeOffsetX", state.offset.X, -2, 2)
	local y = number(el, "StrokeOffsetY", state.offset.Y, -2, 2)
	if still or mode == 0 then
		restoreSequences(state)
		grad.Offset = Vector2.new(x, y)
		return
	end
	grad.Offset = Vector2.new(0, 0)
	local stretch = number(el, "StrokeStretch", 1, 0.5, 4)
	local size = el.AbsoluteSize
	local w, h = math.max(size.X, 1), math.max(size.Y, 1)
	local cos, sin = math.cos(math.rad(angle)), math.sin(math.rad(angle))
	local length = math.abs(cos) * w + math.abs(sin) * h
	local rest = (cos * w * x + sin * h * y) / length
	local first = (0 - 0.5 - rest) / stretch + 0.5 - 2 * ((state.travel + phase) % 1)
	if state.first == first and state.stretch == stretch then return end
	if state.stretch ~= stretch then
		state.colors = fitSource(state.color.Keypoints, stretch, true)
		state.alphas = fitSource(state.alpha.Keypoints, stretch, false)
		state.stretch = stretch
	end
	grad.Color = translated(state.colors, first, stretch, true)
	grad.Transparency = translated(state.alphas, first, stretch, false)
	state.first = first
end
local function attach(el, st)
	if states[st] then return end
	local grad = st:FindFirstChildWhichIsA("UIGradient")
	local state = { el = el, turn = 0, travel = 0, made = grad == nil }
	states[st] = state -- reserve before parenting a generated gradient fires DescendantAdded
	if not grad then
		grad = Instance.new("UIGradient")
		grad.Name = "FW_StrokeGradient"
		grad:SetAttribute("FW_Owned", true)
		grad.Color = ColorSequence.new({
			ColorSequenceKeypoint.new(0, Color3.new(0.3, 0.3, 0.3)),
			ColorSequenceKeypoint.new(0.5, Color3.new(1, 1, 1)),
			ColorSequenceKeypoint.new(1, Color3.new(0.3, 0.3, 0.3)),
		})
		grad.Transparency = NumberSequence.new({
			NumberSequenceKeypoint.new(0, 0.65),
			NumberSequenceKeypoint.new(0.5, 0),
			NumberSequenceKeypoint.new(1, 0.65),
		}) -- opacity makes the highlight visible even on a black outline
		grad.Parent = st
	end
	state.grad = grad
	state.rotation = grad.Rotation
	state.offset = grad.Offset
	state.color = grad.Color
	state.alpha = grad.Transparency
	paint(state, 0)
end
local function wire(el)
	if not el:IsA("GuiObject") or not inside(el) then return end
	if not watched[el] then
		local hooks = {}
		watched[el] = hooks
		hooks[#hooks + 1] = el:GetAttributeChangedSignal("FigmaStroke"):Connect(function()
			if tagged(el) then
				task.defer(function() -- _flow first restores the design regardless of signal subscription order
					if stopped or not watched[el] or not tagged(el) or not inside(el) then return end
					for _, child in ipairs(el:GetChildren()) do if child:IsA("UIStroke") then attach(el, child) end end
				end)
			else
				for st, state in pairs(states) do if state.el == el then restore(st, state) end end
			end
		end)
		hooks[#hooks + 1] = el.Destroying:Connect(function()
			for st, state in pairs(states) do if state.el == el then restore(st, state) end end
			for _, hook in ipairs(hooks) do hook:Disconnect() end
			watched[el] = nil
		end)
	end
	if not tagged(el) then return end
	local found = false
	for _, child in ipairs(el:GetChildren()) do
		if child:IsA("UIStroke") then found = true; attach(el, child) end
	end
	if not found then
		local function rasterOutline(parent)
			for _, child in ipairs(parent:GetChildren()) do
				if child:IsA("ImageLabel") and not child.Visible and child:GetAttribute("FigmaFlowOverlay") == 1
					and child:GetAttribute("FigmaFlowOutline") == 1 and child:GetAttribute("FigmaFlowStrokeOwn") == 1
					and not child:GetAttribute("FW_FlowOverlay") then return true end
			end
			return false
		end
		found = rasterOutline(el)
		if not found then
			for _, child in ipairs(el:GetChildren()) do
				if child:IsA("CanvasGroup") and child:GetAttribute("FigmaFlowSurface") == 1 and not child:GetAttribute("FigmaNodeId") then
					if rasterOutline(child) then found = true; break end
				end
			end
		end
	end
	if not found and not el:GetAttribute("FW_StrokeMissing") then
		el:SetAttribute("FW_StrokeMissing", true)
		warn(("[Framewisp] _stroke on %q needs an outline. Add a stroke to that Figma layer, then re-export."):format(el.Name))
	end
end
local function added(d)
	if stopped then return end
	if d:IsA("GuiObject") then wire(d)
	elseif d:IsA("UIStroke") and d.Parent then wire(d.Parent)
	elseif d:IsA("UIGradient") and d.Parent then
		local st = d.Parent
		local state = states[st]
		if state and state.made and state.grad and state.grad ~= d then
			restore(st, state) -- a supplied gradient replaces our temporary fallback
			if tagged(state.el) and inside(state.el) then attach(state.el, st) end
		end
	end
end
for _, root in ipairs(roots) do
	for _, d in ipairs(root:GetDescendants()) do wire(d) end
	connections[#connections + 1] = root.DescendantAdded:Connect(added)
	connections[#connections + 1] = root.DescendantRemoving:Connect(function(d)
		if d:IsA("GuiObject") then
			for st, state in pairs(states) do if state.el == d then restore(st, state) end end
		elseif d:IsA("UIStroke") and states[d] then
			restore(d, states[d]) -- restore before a different root can capture the layer
		end
	end)
end
connections[#connections + 1] = RunService.RenderStepped:Connect(function(dt)
	if stopped then return end
	for st, state in pairs(states) do
		if not st.Parent or st.Parent ~= state.el or not inside(state.el) or not tagged(state.el) then
			restore(st, state)
		elseif state.grad.Parent ~= st then
			states[st] = nil
			attach(state.el, st)
		elseif visible(state.el) then
			paint(state, math.max(0, dt))
		end
	end
end)
script.Destroying:Connect(function()
	stopped = true
	for _, connection in ipairs(connections) do connection:Disconnect() end
	for st, state in pairs(states) do restore(st, state) end
	for _, hooks in pairs(watched) do for _, hook in ipairs(hooks) do hook:Disconnect() end end
	table.clear(watched)
end)
]==]
	stampRuntime(strokeFx)
	strokeFx:SetAttribute("FWv", 4)
	strokeFx.Parent = screen
	end

	if hasFlow and not screen:FindFirstChild("FramewispFlow") then
	local flow = Instance.new("LocalScript")
	flow.Name = "FramewispFlow"
	flow.Source = [==[
-- Framewisp: _flow animates a fill, its outline, or both. Safe to delete.
-- FlowMove: 0 seamless Offset (default), 1 Rotation. FlowOn: 0 fill, 1 stroke, 2 both.
-- FlowMode: 0 original colors, 1 rainbow. _stroke keeps priority over the outline.
-- FlowAngle defaults to the original angle; FlowDirection defaults to that angle.
-- FlowSpeed: cycles/sec (0..4); FlowRotate: signed degrees/sec (-3600..3600).
-- With no explicit speed, legacy FlowTime still controls seconds per full pass.
-- FlowStretch: gradient width (0.5..4); FlowPhase: 0..1 of the mirrored period.
-- FlowOffsetX/Y default to the original gradient offset. Manual Flow* overrides FigmaFlow*.
-- FlowCount: 1..8 Offset bands; Rotation and reduced motion keep the authored stops.
-- Dense bands simplify once, then limit density to preserve an Own color/alpha peak.
-- Textured fills animate a private clone of the hidden FigmaFlowOverlay silhouette.
-- Original image RGB/alpha and the template are readonly; overlay intensity defaults to .35.
-- A generated FigmaFlowSurface Canvas composites the fill below foreground UI;
-- its outer wrapper retains the Flow controls and native stroke ownership.
-- FlowFillBrightness defaults to .9; FlowOutlineBrightness defaults to 1.15.
-- Both preserve HSV hue in 0..2 without altering alpha; 1 restores the chosen palette.
-- Dimming scales Value; boosting scales Value and Saturation, never mixes in white.
-- FlowContrast defaults to .35: RGB-only light band, source palette/alpha unchanged.
-- A private FigmaFlowStrokeOwn outline uses only Stroke* controls and raw source RGB/alpha.
local RunService = game:GetService("RunService")
local gui = script.Parent
local roots = { gui }
for _, v in ipairs(gui:GetChildren()) do
	if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
		roots[#roots + 1] = v.Value
	end
end
local function number(el, key, fallback, lo, hi)
	local v = el:GetAttribute(key)
	if type(v) ~= "number" or v ~= v or math.abs(v) == math.huge then v = el:GetAttribute("Figma" .. key) end
	if type(v) ~= "number" or v ~= v or math.abs(v) == math.huge then return fallback end
	return math.clamp(v, lo, hi)
end
local function inside(el)
	for _, root in ipairs(roots) do
		if el == root or el:IsDescendantOf(root) then return true end
	end
	return false
end
local function visible(el)
	local p = el
	while p do
		if p:IsA("GuiObject") and not p.Visible then return false end
		if (p:IsA("ScreenGui") or p:IsA("SurfaceGui") or p:IsA("BillboardGui")) and not p.Enabled then return false end
		p = p.Parent
	end
	return true
end
local function reduced(el)
	local p = el
	while p do
		if p:GetAttribute("FW_ReduceMotion") == true then return true end
		p = p.Parent
	end
	return gui:GetAttribute("FW_ReduceMotion") == true
end
local RAINBOW = ColorSequence.new({
	ColorSequenceKeypoint.new(0.00, Color3.fromRGB(255, 79, 79)),
	ColorSequenceKeypoint.new(0.17, Color3.fromRGB(255, 176, 59)),
	ColorSequenceKeypoint.new(0.34, Color3.fromRGB(247, 226, 74)),
	ColorSequenceKeypoint.new(0.50, Color3.fromRGB(93, 222, 130)),
	ColorSequenceKeypoint.new(0.67, Color3.fromRGB(78, 178, 255)),
	ColorSequenceKeypoint.new(0.84, Color3.fromRGB(163, 122, 255)),
	ColorSequenceKeypoint.new(1.00, Color3.fromRGB(255, 79, 79)),
})
local SHINE = ColorSequence.new({
	ColorSequenceKeypoint.new(0, Color3.new(0.35, 0.35, 0.35)),
	ColorSequenceKeypoint.new(0.5, Color3.new(1, 1, 1)),
	ColorSequenceKeypoint.new(1, Color3.new(0.35, 0.35, 0.35)),
})
local SHINE_ALPHA = NumberSequence.new({
	NumberSequenceKeypoint.new(0, 0.35),
	NumberSequenceKeypoint.new(0.5, 0),
	NumberSequenceKeypoint.new(1, 0.35),
})
local OPAQUE = NumberSequence.new(0)
local moving, watched, connections = {}, {}, {}
local overlayOwners, outlineOwners, templateHooks, surfaceHooks = {}, {}, {}, {}
local ownerTables = { overlayOwners, outlineOwners }
local queueSync, watchTemplate, watchSurface
local stopped = false
local function active(el, key)
	local value = el:GetAttribute(key)
	return value ~= nil and value ~= false and value ~= 0
end
local function surfaceOwner(surface)
	if surface and surface:IsA("CanvasGroup") and active(surface, "FigmaFlowSurface")
		and not surface:GetAttribute("FigmaNodeId") and surface.Parent and surface.Parent:IsA("GuiObject") then
		return surface.Parent
	end
	return nil
end
local function templateOwner(template)
	local parent = template.Parent
	if not parent or not parent:IsA("GuiObject") then return nil end
	return surfaceOwner(parent) or parent
end
local function paintParent(el, template)
	local parent = template and template.Parent
	if parent == el or surfaceOwner(parent) == el then return parent end
	return nil
end
local function interpolate(a, b, t, color)
	return color and a:Lerp(b, t) or a + (b - a) * t
end
local function sample(keys, u, color)
	local x = u % 2
	if x > 1 then x = 2 - x end
	for i = 2, #keys do
		local a, b = keys[i - 1], keys[i]
		if x <= b.Time then
			local t = (x - a.Time) / (b.Time - a.Time)
			return interpolate(a.Value, b.Value, t, color), color and 0 or interpolate(a.Envelope or 0, b.Envelope or 0, t, false)
		end
	end
	local last = keys[#keys]
	return last.Value, color and 0 or (last.Envelope or 0)
end
local function windowKeys(keys, span)
	local times = {}
	for _, key in ipairs(keys) do times[#times + 1] = key.Time end
	for i = #keys - 1, 2, -1 do times[#times + 1] = 2 - keys[i].Time end
	local n = #times
	local whole = math.floor(span / 2)
	local remainder = span - whole * 2
	local largest = 0
	if remainder > 1e-10 then
		for i = 1, n do
			local j = i
			while j < i + n do
				local time = times[(j - 1) % n + 1] + math.floor((j - 1) / n) * 2
				if time - times[i] >= remainder then break end
				j += 1
			end
			largest = math.max(largest, j - i)
		end
	end
	return whole * n + largest + 2
end
local function sourceError(a, b, c, color)
	local t = (b.Time - a.Time) / (c.Time - a.Time)
	if color then
		return math.max(math.abs(b.Value.R - interpolate(a.Value.R, c.Value.R, t, false)),
			math.abs(b.Value.G - interpolate(a.Value.G, c.Value.G, t, false)), math.abs(b.Value.B - interpolate(a.Value.B, c.Value.B, t, false)))
	end
	return math.max(math.abs(b.Value - interpolate(a.Value, c.Value, t, false)),
		math.abs((b.Envelope or 0) - interpolate(a.Envelope or 0, c.Envelope or 0, t, false)))
end
local function fitSource(source, stretch, color)
	local keys = {}
	for _, key in ipairs(source) do
		if #keys > 0 and keys[#keys].Time == key.Time then keys[#keys] = key
		else keys[#keys + 1] = key end
	end
	local minimum = 2
	for i = 2, #keys - 1 do
		if sourceError(keys[1], keys[i], keys[#keys], color) > 1e-10 then minimum = 3;break end
	end
	local approximated = false
	while #keys > minimum and windowKeys(keys, 1 / stretch) > 20 do
		local best, index = math.huge, 2
		for i = 2, #keys - 1 do
			local error = sourceError(keys[i - 1], keys[i], keys[i + 1], color)
			if error < best then best, index = error, i end
		end
		if best > 1e-10 then approximated = true end
		table.remove(keys, index)
	end
	local safe = stretch
	if windowKeys(keys, 1 / safe) > 20 then
		local lo, hi = safe, math.max(1, safe)
		for _ = 1, 40 do
			local mid = (lo + hi) / 2
			if windowKeys(keys, 1 / mid) > 20 then lo = mid else hi = mid end
		end
		safe = hi
	end
	return keys, safe, approximated or safe > stretch + 1e-10
end
local function translated(keys, first, stretch, color)
	local points = {}
	local function add(u, key)
		local time = (u - first) * stretch
		if time > 0 and time < 1 then points[#points + 1] = { time = time, value = key.Value, envelope = color and 0 or (key.Envelope or 0) } end
	end
	for cycle = math.floor(first / 2), math.floor((first + 1 / stretch) / 2) do
		for _, key in ipairs(keys) do
			add(cycle * 2 + key.Time, key)
			add(cycle * 2 + 2 - key.Time, key)
		end
	end
	table.sort(points, function(a, b) return a.time < b.time end)
	local function keypoint(time, value, envelope)
		return color and ColorSequenceKeypoint.new(time, value) or NumberSequenceKeypoint.new(time, value, envelope)
	end
	local value, envelope = sample(keys, first, color)
	local out = { keypoint(0, value, envelope) }
	for _, point in ipairs(points) do
		local key = keypoint(point.time, point.value, point.envelope)
		if key.Time > 0 and key.Time < 1 then
			if key.Time > out[#out].Time then out[#out + 1] = key
			elseif key.Time == out[#out].Time then out[#out] = key end
		end
	end
	value, envelope = sample(keys, first + 1 / stretch, color)
	out[#out + 1] = keypoint(1, value, envelope)
	return color and ColorSequence.new(out) or NumberSequence.new(out)
end
local function setTint(host, m, white)
	if m.white == white then return end
	m.white = white
	if m.tintKey then host[m.tintKey] = white and Color3.new(1, 1, 1) or m.tint end
	if m.nativeOutline then host:SetAttribute("FW_FlowWhite", white and true or m.strokeWhite) end
end
local function opacityAlpha(m, source, opacity)
	if opacity == 1 then return source end
	if m.opacity == opacity and m.opacitySource == source then return m.opacityAlpha end
	local keys = {}
	for _, key in ipairs(source.Keypoints) do
		keys[#keys + 1] = NumberSequenceKeypoint.new(key.Time, 1 - (1 - key.Value) * opacity, (key.Envelope or 0) * opacity)
	end
	m.opacity, m.opacitySource, m.opacityAlpha = opacity, source, NumberSequence.new(keys)
	return m.opacityAlpha
end
local function contrastColor(m, source, contrast)
	if contrast == 0 then return source end
	if m.contrast == contrast and m.contrastSource == source then return m.contrastColor end
	local times = { 0.5 }
	for _, key in ipairs(source.Keypoints) do times[#times + 1] = key.Time end
	table.sort(times)
	local keys, previous = {}, nil
	for _, time in ipairs(times) do
		if time ~= previous then
			local c = sample(source.Keypoints, time, true)
			local gain = 1 - contrast * math.abs(2 * time - 1)
			keys[#keys + 1] = ColorSequenceKeypoint.new(time, Color3.new(c.R * gain, c.G * gain, c.B * gain))
			previous = time
		end
	end
	if #keys > 20 then keys = fitSource(keys, 1, true) end -- budget before creating a sequence
	m.contrast, m.contrastSource, m.contrastColor = contrast, source, ColorSequence.new(keys)
	return m.contrastColor
end
local function brightnessColor(m, source, brightness)
	if brightness == 1 then return source end
	if m.brightness == brightness and m.brightnessSource == source then return m.brightnessColor end
	local keys = {}
	for _, key in ipairs(source.Keypoints) do
		local c = key.Value
		local color
		if brightness <= 1 then
			color = Color3.new(c.R * brightness, c.G * brightness, c.B * brightness)
		else
			local maximum, minimum = math.max(c.R, c.G, c.B), math.min(c.R, c.G, c.B)
			local delta = maximum - minimum
			local value = math.min(1, maximum * brightness)
			local saturation = maximum > 0 and math.min(1, delta / maximum * brightness) or 0
			local low = value * (1 - saturation)
			local function channel(v)
				return delta > 0 and low + (v - minimum) / delta * (value - low) or value -- keeps Hue
			end
			color = Color3.new(channel(c.R), channel(c.G), channel(c.B))
		end
		keys[#keys + 1] = ColorSequenceKeypoint.new(key.Time, color)
	end
	m.brightness, m.brightnessSource, m.brightnessColor = brightness, source, ColorSequence.new(keys)
	return m.brightnessColor
end
local function release(host, removing)
	local m = moving[host]
	if not m then return end
	moving[host] = nil
	if m.overlay then
		local state = m.state
		if state and state.host == host then state.host = nil end
		if host ~= removing and host.Parent and host:GetAttribute("FW_FlowOverlay") == true then
			if removing then task.defer(function() if host.Parent then host:Destroy() end end)
			else host:Destroy() end
		end
		return
	end
	if m.grad and m.grad.Parent == host then
		if m.made then
			if m.grad ~= removing then m.grad:Destroy() end
		else
			m.grad.Color = m.color
			m.grad.Transparency = m.alpha
			m.grad.Rotation = m.rotation
			m.grad.Offset = m.offset
		end
	end
	if m.tintKey then host[m.tintKey] = m.tint end
	if m.nativeOutline then host:SetAttribute("FW_FlowWhite", m.strokeWhite) end
	host:SetAttribute("FW_FlowCountEffective", m.countEffective)
	host:SetAttribute("FW_FlowCountApprox", m.countApprox)
end
local function paintStrokeOwn(host, m, dt)
	local el, grad = m.el, m.grad
	local still = reduced(el) or (m.paintParent and reduced(m.paintParent))
	local mode = number(el, "StrokeMode", 0, 0, 1) >= 0.5 and 1 or 0
	if m.mode ~= mode then m.mode, m.turn, m.travel = mode, 0, 0 end
	local angle = number(el, "StrokeAngle", m.rotation, -360, 360)
	if not still then
		if mode == 0 then m.turn = (m.turn + dt * number(el, "StrokeRotate", 45, -360, 360)) % 360
		else
			local direction = number(el, "StrokeDirection", 0, -360, 360)
			local projection = (direction - angle) % 180 == 90 and 0 or math.cos(math.rad(direction - angle))
			m.travel = (m.travel + dt * number(el, "StrokeSpeed", 0.35, 0, 4) * projection) % 1
		end
	end
	grad.Rotation = (angle + (not still and mode == 0 and (m.turn + number(el, "StrokePhase", 0, 0, 1) * 360) or 0)) % 360
	local x = number(el, "StrokeOffsetX", m.offset.X, -2, 2)
	local y = number(el, "StrokeOffsetY", m.offset.Y, -2, 2)
	if still or mode == 0 then
		if m.currentColor ~= m.color then grad.Color = m.color; m.currentColor = m.color end
		if m.currentAlpha ~= m.alpha then grad.Transparency = m.alpha; m.currentAlpha = m.alpha end
		m.first, m.requested = nil, nil
		grad.Offset = Vector2.new(x, y)
		return
	end
	grad.Offset = Vector2.new(0, 0)
	local requested = number(el, "StrokeStretch", 1, 0.5, 4)
	if m.requested ~= requested then
		local c, cs = fitSource(m.color.Keypoints, requested, true)
		local a, as = fitSource(m.alpha.Keypoints, requested, false)
		m.colors, m.alphas, m.stretch, m.requested = c, a, math.max(cs, as), requested
		m.first = nil
	end
	local size = el.AbsoluteSize
	local w, h = math.max(size.X, 1), math.max(size.Y, 1)
	local cos, sin = math.cos(math.rad(angle)), math.sin(math.rad(angle))
	local length = math.abs(cos) * w + math.abs(sin) * h
	local rest = (cos * w * x + sin * h * y) / length
	local first = (-0.5 - rest) / m.stretch + 0.5 - 2 * ((m.travel + number(el, "StrokePhase", 0, 0, 1)) % 1)
	if m.first == first then return end
	grad.Color = translated(m.colors, first, m.stretch, true)
	grad.Transparency = translated(m.alphas, first, m.stretch, false)
	m.first, m.currentColor, m.currentAlpha = first, grad.Color, grad.Transparency
end
local function paint(host, m, dt)
	if m.strokeOwn then paintStrokeOwn(host, m, dt); return end
	local el, grad = m.el, m.grad
	local still = reduced(el)
	local mode = number(el, "FlowMove", 0, 0, 1) >= 0.5 and 1 or 0
	if m.mode ~= mode then m.mode, m.turn, m.travel = mode, 0, 0 end
	local rainbow = number(el, "FlowMode", 0, 0, 1) >= 0.5
	local sourceRotation = rainbow and m.rainbowRotation or m.rotation
	local sourceOffset = rainbow and m.rainbowOffset or m.offset
	local angle = number(el, "FlowAngle", sourceRotation, -360, 360)
	local duration = number(el, "FlowTime", 2, 0.05, math.huge)
	if not still then
		if mode == 1 then
			m.turn = (m.turn + dt * number(el, "FlowRotate", 360 / duration, -3600, 3600)) % 360
		else
			local direction = number(el, "FlowDirection", angle, -360, 360)
			local projection = (direction - angle) % 180 == 90 and 0 or math.cos(math.rad(direction - angle))
			m.travel = (m.travel + dt * number(el, "FlowSpeed", 1 / duration, 0, 4) * projection) % 1
		end
	end
	local phase = number(el, "FlowPhase", 0, 0, 1)
	grad.Rotation = (angle + (not still and mode == 1 and (m.turn + phase * 360) or 0)) % 360
	local x = number(el, "FlowOffsetX", sourceOffset.X, -2, 2)
	local y = number(el, "FlowOffsetY", sourceOffset.Y, -2, 2)
	local fallback = m.fallback or m.made and not m.seeded
	local color = still and (m.fallback and not rainbow and m.fallbackStillColor or m.color)
		or (rainbow and m.rainbowColor or (fallback and (m.fallbackOwnColor or SHINE) or m.color))
	local alpha = still and m.alpha or (fallback and not rainbow and (m.fallbackOwnAlpha or SHINE_ALPHA) or m.alpha)
	if not still then
		alpha = opacityAlpha(m, alpha, number(el, "FlowOpacity", m.overlay and 0.35 or 1, 0, 1))
		color = contrastColor(m, color, number(el, "FlowContrast", 0.35, 0, 1))
		color = brightnessColor(m, color, m.outline and number(el, "FlowOutlineBrightness", 1.15, 0, 2) or number(el, "FlowFillBrightness", 0.9, 0, 2))
	end
	setTint(host, m, not still and (m.outline or rainbow))
	if still or mode == 1 then
		if m.currentColor ~= color then grad.Color = color; m.currentColor = color end
		if m.currentAlpha ~= alpha then grad.Transparency = alpha; m.currentAlpha = alpha end
		m.first, m.requested = nil, nil
		host:SetAttribute("FW_FlowCountEffective", m.countEffective)
		host:SetAttribute("FW_FlowCountApprox", m.countApprox)
		grad.Offset = Vector2.new(x, y)
		return
	end
	grad.Offset = Vector2.new(0, 0)
	local authoredStretch = number(el, "FlowStretch", 1, 0.5, 4)
	local count = math.floor(number(el, "FlowCount", 1, 1, 8) + 0.5)
	local requested = authoredStretch / count
	if m.requested ~= requested or m.count ~= count or m.sourceColor ~= color or m.sourceAlpha ~= alpha then
		local c, cs, ca = fitSource(color.Keypoints, requested, true)
		local a, as, aa = fitSource(alpha.Keypoints, requested, false)
		local stretch = math.max(cs, as)
		m.colors, m.alphas = c, a
		m.stretch, m.requested, m.count = stretch, requested, count
		m.sourceColor, m.sourceAlpha = color, alpha
		if count > 1 then
			host:SetAttribute("FW_FlowCountEffective", authoredStretch / stretch)
			host:SetAttribute("FW_FlowCountApprox", (ca or aa) and true or nil)
			if (ca or aa) and not m.countWarned then
				m.countWarned = true
				warn("[Framewisp] _flow bands approximated to fit 20 gradient keys; Own color/alpha peaks are retained. See FW_FlowCountEffective.")
			end
		else
			host:SetAttribute("FW_FlowCountEffective", m.countEffective)
			host:SetAttribute("FW_FlowCountApprox", m.countApprox)
		end
		m.first = nil
	end
	local stretch = m.stretch
	local size = el.AbsoluteSize
	local w, h = math.max(size.X, 1), math.max(size.Y, 1)
	local cos, sin = math.cos(math.rad(angle)), math.sin(math.rad(angle))
	local length = math.abs(cos) * w + math.abs(sin) * h
	local rest = (cos * w * x + sin * h * y) / length
	local first = (-0.5 - rest) / stretch + 0.5 - 2 * ((m.travel + phase) % 1)
	if m.first == first then return end
	local outputColor = translated(m.colors, first, stretch, true)
	local outputAlpha = translated(m.alphas, first, stretch, false)
	grad.Color, grad.Transparency = outputColor, outputAlpha
	m.first, m.currentColor, m.currentAlpha = first, outputColor, outputAlpha
end
local function acquire(el, host, overlay, state, outline, strokeOwn, palette)
	if moving[host] or not inside(el) then return end
	local grad = host:FindFirstChildWhichIsA("UIGradient")
	local m = { el = el, made = grad == nil, turn = 0, travel = 0, outline = host:IsA("UIStroke") or outline, nativeOutline = host:IsA("UIStroke"), overlay = overlay,
		state = state, strokeOwn = strokeOwn, paintParent = overlay and host.Parent or nil }
	moving[host] = m -- reserve before parenting a generated gradient fires DescendantAdded
	if not grad then
		grad = Instance.new("UIGradient")
		grad.Name = "FW_FlowGradient"
		grad:SetAttribute("FW_Owned", true)
	end
	if m.made and m.nativeOutline and palette then
		grad.Color, grad.Transparency, grad.Rotation, grad.Offset = palette.Color, palette.Transparency, palette.Rotation, palette.Offset
		m.seeded = true -- a solid outline shares the chosen fill palette, without a permanent source gradient
	end
	m.grad, m.color, m.alpha, m.rotation, m.offset = grad, grad.Color, grad.Transparency, grad.Rotation, grad.Offset
	m.rainbowColor, m.rainbowRotation, m.rainbowOffset = RAINBOW, m.rotation, m.offset
	local sourcePalette = m.made and m.nativeOutline and palette or grad
	local function paletteAttribute(key)
		if type(sourcePalette.GetAttribute) == "function" then return sourcePalette:GetAttribute(key) end
		return sourcePalette[key]
	end
	m.fallback = paletteAttribute("FigmaFlowPaletteFallback") == 1
	local rawPalette = paletteAttribute("FigmaFlowRainbow")
	m.rawPalette = rawPalette
	if type(rawPalette) == "string" then
		local ok, data = pcall(function() return game:GetService("HttpService"):JSONDecode(rawPalette) end)
		if ok and type(data) == "table" and type(data.stops) == "table" and #data.stops >= 2 and #data.stops <= 20 then
			local points, last, valid = {}, -1, true
			for _, stop in ipairs(data.stops) do
				if type(stop) ~= "table" or type(stop.p) ~= "number" or stop.p ~= stop.p or stop.p <= last or stop.p < 0 or stop.p > 1 then valid = false; break end
				for _, key in ipairs({"r", "g", "b"}) do if type(stop[key]) ~= "number" or stop[key] ~= stop[key] or stop[key] < 0 or stop[key] > 1 then valid = false end end
				if not valid then break end
				points[#points + 1] = ColorSequenceKeypoint.new(stop.p, Color3.fromRGB(math.floor(stop.r * 255 + .5), math.floor(stop.g * 255 + .5), math.floor(stop.b * 255 + .5)))
				last = stop.p
			end
			if valid and points[1].Time == 0 and points[#points].Time == 1 then
				m.rainbowColor = ColorSequence.new(points)
				local fallbackColor = data.fallbackColor
				if m.fallback and type(fallbackColor) == "table" then
					local validColor = true
					for _, key in ipairs({"r", "g", "b", "a"}) do
						local value = fallbackColor[key]
						if type(value) ~= "number" or value ~= value or value < 0 or value > 1 then validColor = false end
					end
					if validColor then
						local tint = Color3.fromRGB(math.floor(fallbackColor.r * 255 + .5), math.floor(fallbackColor.g * 255 + .5), math.floor(fallbackColor.b * 255 + .5))
						m.fallbackStillColor = ColorSequence.new(tint)
						m.fallbackOwnColor = ColorSequence.new({ColorSequenceKeypoint.new(0, Color3.new(tint.R * .35, tint.G * .35, tint.B * .35)),
							ColorSequenceKeypoint.new(.5, tint), ColorSequenceKeypoint.new(1, Color3.new(tint.R * .35, tint.G * .35, tint.B * .35))})
						m.fallbackOwnAlpha = NumberSequence.new({NumberSequenceKeypoint.new(0, 1 - .65 * fallbackColor.a),
							NumberSequenceKeypoint.new(.5, 1 - fallbackColor.a), NumberSequenceKeypoint.new(1, 1 - .65 * fallbackColor.a)})
					end
				end
				if type(data.rotation) == "number" and data.rotation == data.rotation and math.abs(data.rotation) <= 360 then m.rainbowRotation = data.rotation end
				if type(data.offset) == "table" and type(data.offset.x) == "number" and type(data.offset.y) == "number"
					and data.offset.x == data.offset.x and data.offset.y == data.offset.y and math.abs(data.offset.x) <= 2 and math.abs(data.offset.y) <= 2 then
					m.rainbowOffset = Vector2.new(data.offset.x, data.offset.y)
				end
			end
		end
	end
	m.currentColor, m.currentAlpha = m.color, m.alpha
	m.countEffective, m.countApprox = host:GetAttribute("FW_FlowCountEffective"), host:GetAttribute("FW_FlowCountApprox")
	if m.nativeOutline then
		m.tintKey, m.strokeWhite = "Color", host:GetAttribute("FW_FlowWhite")
	elseif host:IsA("TextLabel") or host:IsA("TextButton") or host:IsA("TextBox") then m.tintKey = "TextColor3"
	elseif host:IsA("ImageLabel") or host:IsA("ImageButton") then m.tintKey = "ImageColor3"
	else m.tintKey = "BackgroundColor3" end
	m.tint = host[m.tintKey]
	if m.made then grad.Parent = host end
	paint(host, m, 0)
end
local function overlayTemplate(el, outline)
	local function find(host)
		for _, child in ipairs(host:GetChildren()) do
			if child:IsA("ImageLabel") and not child.Visible and active(child, "FigmaFlowOverlay") and not child:GetAttribute("FW_FlowOverlay")
				and active(child, "FigmaFlowOutline") == (outline == true) then return child end
		end
	end
	local direct = find(el)
	if direct then return direct end
	for _, child in ipairs(el:GetChildren()) do
		if surfaceOwner(child) == el then
			local template = find(child)
			if template then return template end
		end
	end
	return nil
end
local function overlayClone(el, template, state)
	local parent = paintParent(el, template)
	if not parent then return end
	local ok, host = pcall(function() return template:Clone() end)
	if not ok or not host then
		if not state.warned then state.warned = true; warn("[Framewisp] _flow silhouette cannot be cloned; original texture is preserved.") end
		return
	end
	for _, child in ipairs(host:GetChildren()) do
		if not child:IsA("UIGradient") and not child:IsA("UICorner") then child:Destroy() end
	end
	local nodes = host:GetDescendants(); nodes[#nodes + 1] = host
	for _, node in ipairs(nodes) do
		for key in pairs(node:GetAttributes()) do
			if (key:sub(1, 5) == "Figma" and not (node:IsA("UIGradient") and (key == "FigmaGradient" or key == "FigmaFlowRainbow" or key == "FigmaFlowPaletteFallback"))) or key:sub(1, 3) == "FW_" then
				node:SetAttribute(key, nil)
			end
		end
	end
	host.Name = state.outline and "FW_FlowOutline" or "FW_FlowOverlay"
	host:SetAttribute("FW_Owned", true)
	host:SetAttribute("FW_FlowOverlay", true)
	if state.outline then host:SetAttribute("FW_FlowOutline", true) end
	host.Visible = true
	host.Active = false
	host.Selectable = false
	state.host = host -- reserve before parenting fires DescendantAdded
	host.Parent = parent
	acquire(el, host, true, state, state.outline, state.strokeOwn)
end
local function syncOutline(el, template, on)
	local state = outlineOwners[el]
	if template then
		if not state then state = { outline = true }; outlineOwners[el] = state end
		if template.Parent ~= el then watchSurface(template.Parent) end
		watchTemplate(template, el)
	end
	if not state then return end
	local parent = paintParent(el, template)
	local strokeOwn = template ~= nil and active(template, "FigmaFlowStrokeOwn") and active(el, "FigmaStroke")
	if state.template ~= template or state.paintParent ~= parent or state.strokeOwn ~= strokeOwn then
		if state.host then release(state.host) end
		state.template, state.paintParent, state.strokeOwn = template, parent, strokeOwn
	end
	state.allowed = parent ~= nil and (strokeOwn or (on >= 1 and not active(el, "FigmaStroke")))
		and visible(el) and visible(parent) and not reduced(el) and not reduced(parent)
	if state.allowed and template then
		if not state.host then overlayClone(el, template, state) end
	elseif state.host then release(state.host) end
end
local function sync(el)
	if not el.Parent or not inside(el) or not active(el, "FigmaFlow") then
		for _, owners in ipairs(ownerTables) do local state = owners[el]; if state then state.allowed = false end end
		for host, m in pairs(moving) do if m.el == el then release(host) end end
		return
	end
	local on = math.floor(number(el, "FlowOn", 0, 0, 2) + 0.5)
	local template = overlayTemplate(el)
	local state = overlayOwners[el]
	if template then
		if not state then state = {}; overlayOwners[el] = state end
		if template.Parent ~= el then watchSurface(template.Parent) end
		watchTemplate(template, el)
	end
	if state then
		release(el) -- a missing known silhouette cannot fall back to the RGB source
		local parent = paintParent(el, template)
		if state.template ~= template or state.paintParent ~= parent then
			if state.host then release(state.host) end
			state.template, state.paintParent = template, parent
		end
		state.allowed = (on == 0 or on == 2) and parent ~= nil and visible(el) and visible(parent) and not reduced(el) and not reduced(parent)
		if state.allowed and template then
			if not state.host then overlayClone(el, template, state) end
		elseif state.host then release(state.host) end
	elseif on == 0 or on == 2 then acquire(el, el) else release(el) end
	local outline = overlayTemplate(el, true)
	syncOutline(el, outline, on)
	local found = outline ~= nil
	local paletteHost = template or el
	local source = moving[paletteHost] -- source palette precedes fill brightness/alpha
	local palette = paletteHost:FindFirstChildWhichIsA("UIGradient")
	if source then
		palette = (not source.made or source.seeded)
			and { Color = source.color, Transparency = source.alpha, Rotation = source.rotation, Offset = source.offset,
				FigmaFlowRainbow = source.rawPalette, FigmaFlowPaletteFallback = source.fallback and 1 or nil } or nil
	end
	for _, st in ipairs(el:GetChildren()) do
		if st:IsA("UIStroke") then
			found = true
			if not outline and on >= 1 and not active(el, "FigmaStroke") then acquire(el, st, nil, nil, nil, nil, palette)
			else release(st) end -- _stroke owns the outline; _flow can still own the fill
		end
	end
	if not found and on == 1 and not active(el, "FigmaStroke") then
		warn(("[Framewisp] _flow on %q asks for the stroke, but the layer has none — add one in Figma."):format(el.Name))
	end
end
queueSync = function(el)
	local hooks = watched[el]
	if not hooks or hooks.pending or not inside(el) then return end
	hooks.pending = true
	task.defer(function() -- the other runtime restores its design first, in either subscription order
		hooks.pending = false
		if not stopped and watched[el] == hooks and inside(el) then sync(el) end
	end)
end
watchTemplate = function(template, el)
	local previous = templateHooks[template]
	if previous then
		if previous.el == el then return end
		local owners = previous.outline and outlineOwners or overlayOwners
		local state = owners[previous.el]
		if state and state.host then release(state.host) end
		for _, hook in ipairs(previous) do hook:Disconnect() end
		queueSync(previous.el)
	end
	local hooks = { el = el, outline = active(template, "FigmaFlowOutline") }
	templateHooks[template] = hooks
	local function refresh()
		for _, owners in ipairs(ownerTables) do
			local state = owners[el]
			if state and state.template == template and state.host then release(state.host) end
		end
		queueSync(el)
	end
	hooks.refresh = refresh
	hooks[#hooks + 1] = template:GetPropertyChangedSignal("Parent"):Connect(function()
		refresh()
		local owner = templateOwner(template)
		if owner then queueSync(owner) end
	end)
	for _, key in ipairs({ "Archivable", "Visible", "Image", "ImageColor3", "ImageTransparency", "ImageRectOffset", "ImageRectSize", "ScaleType", "Size", "Position", "AnchorPoint", "Rotation", "ZIndex" }) do
		hooks[#hooks + 1] = template:GetPropertyChangedSignal(key):Connect(refresh)
	end
	for _, key in ipairs({ "FigmaFlowOverlay", "FigmaFlowOutline", "FigmaFlowStrokeOwn" }) do
		hooks[#hooks + 1] = template:GetAttributeChangedSignal(key):Connect(refresh)
	end
	local function watchGradient(gradient)
		if not gradient:IsA("UIGradient") then return end
		for _, key in ipairs({ "Color", "Transparency", "Rotation", "Offset" }) do
			hooks[#hooks + 1] = gradient:GetPropertyChangedSignal(key):Connect(refresh)
		end
		hooks[#hooks + 1] = gradient:GetAttributeChangedSignal("FigmaGradient"):Connect(refresh)
		hooks[#hooks + 1] = gradient:GetAttributeChangedSignal("FigmaFlowRainbow"):Connect(refresh)
		hooks[#hooks + 1] = gradient:GetAttributeChangedSignal("FigmaFlowPaletteFallback"):Connect(refresh)
	end
	for _, child in ipairs(template:GetChildren()) do watchGradient(child) end
	hooks[#hooks + 1] = template.ChildAdded:Connect(function(child) watchGradient(child); refresh() end)
	hooks[#hooks + 1] = template.ChildRemoved:Connect(refresh)
end
watchSurface = function(surface)
	if surfaceHooks[surface] then return end
	local hooks = { el = surfaceOwner(surface) }
	surfaceHooks[surface] = hooks
	local function refreshSurface()
		local previous = hooks.el
		hooks.el = surfaceOwner(surface)
		if previous then
			for _, owners in ipairs(ownerTables) do
				local state = owners[previous]
				if state and state.paintParent == surface and state.host then release(state.host) end
			end
			queueSync(previous)
		end
		if hooks.el then
			for _, child in ipairs(surface:GetChildren()) do
				if active(child, "FigmaFlowOverlay") then watchTemplate(child, hooks.el) end
			end
			queueSync(hooks.el)
		end
	end
	hooks[#hooks + 1] = surface:GetPropertyChangedSignal("Parent"):Connect(refreshSurface)
	hooks[#hooks + 1] = surface:GetAttributeChangedSignal("FigmaFlowSurface"):Connect(refreshSurface)
	hooks[#hooks + 1] = surface:GetAttributeChangedSignal("FigmaNodeId"):Connect(refreshSurface)
end
local function wire(el)
	if not el:IsA("GuiObject") or not inside(el) or el:GetAttribute("FW_FlowOverlay") == true then return end
	if surfaceOwner(el) then watchSurface(el); queueSync(surfaceOwner(el)); return end
	if active(el, "FigmaFlowOverlay") then
		local owner = templateOwner(el)
		if owner then watchTemplate(el, owner); queueSync(owner) end
		return
	end
	if not watched[el] then
		local hooks = {}
		watched[el] = hooks
		hooks[#hooks + 1] = el:GetAttributeChangedSignal("FigmaStroke"):Connect(function()
			if active(el, "FigmaStroke") then
				for host, m in pairs(moving) do if m.el == el and m.outline then release(host) end end
			end -- release synchronously, before Stroke's deferred attach snapshots its rest pose
			queueSync(el)
		end)
		hooks[#hooks + 1] = el:GetAttributeChangedSignal("FigmaFlow"):Connect(function()
			if not active(el, "FigmaFlow") then
				for host, m in pairs(moving) do if m.el == el then release(host) end end
			end
			queueSync(el)
		end)
		for _, key in ipairs({ "FlowOn", "FigmaFlowOn" }) do
			hooks[#hooks + 1] = el:GetAttributeChangedSignal(key):Connect(function() queueSync(el) end)
		end
		hooks[#hooks + 1] = el.Destroying:Connect(function()
			for host, m in pairs(moving) do if m.el == el then release(host) end end
			for _, hook in ipairs(hooks) do hook:Disconnect() end
			watched[el] = nil
		end)
	end
	if active(el, "FigmaFlow") then el:SetAttribute("FW_Flow", true) end
	sync(el)
end
local function added(d)
	if stopped then return end
	if d:IsA("GuiObject") then
		wire(d)
		if active(d, "FigmaFlowOverlay") then local owner = templateOwner(d); if owner then queueSync(owner) end end
	elseif d:IsA("UIStroke") and d.Parent then queueSync(d.Parent)
	elseif d:IsA("UIGradient") and d.Parent then
		local host = d.Parent
		local m = moving[host]
		if m and m.made and m.grad and m.grad ~= d then
			release(host) -- a supplied gradient replaces our temporary fallback
			queueSync(m.el)
		end
	end
end
for _, r in ipairs(roots) do
	for _, d in ipairs(r:GetDescendants()) do wire(d) end
	connections[#connections + 1] = r.DescendantAdded:Connect(added)
	connections[#connections + 1] = r.DescendantRemoving:Connect(function(d)
		if stopped then return end
		if d:IsA("GuiObject") then
			local surface = surfaceHooks[d]
			if surface then
				for _, owners in ipairs(ownerTables) do
					local state = surface.el and owners[surface.el]
					if state and state.paintParent == d and state.host then release(state.host, d) end
				end
				for _, hook in ipairs(surface) do hook:Disconnect() end
				surfaceHooks[d] = nil
				if surface.el then queueSync(surface.el) end
			end
			local hooks = templateHooks[d]
			if hooks then
				for _, owners in ipairs(ownerTables) do
					local state = owners[hooks.el]
					if state and state.template == d then
						state.template = nil
						if state.host then release(state.host) end
					end
				end
				for _, hook in ipairs(hooks) do hook:Disconnect() end
				templateHooks[d] = nil
				queueSync(hooks.el)
			end
			if moving[d] and moving[d].overlay then
				local el = moving[d].el
				release(d, d)
				queueSync(el)
			end
			for host, m in pairs(moving) do
				if m.el == d or m.el:IsDescendantOf(d) then release(host) end
			end
			for el, hooks in pairs(watched) do
				if el == d or el:IsDescendantOf(d) then
					for _, hook in ipairs(hooks) do hook:Disconnect() end
					watched[el] = nil
					overlayOwners[el], outlineOwners[el] = nil, nil
				end
			end
		elseif d:IsA("UIStroke") then release(d)
		elseif d:IsA("UIGradient") and d.Parent then
			local host = d.Parent
			local hooks = templateHooks[host]
			if hooks then hooks.refresh() end
			local m = moving[host]
			if m and m.grad == d then
				release(host, d) -- never destroy a gradient from inside its own Removing event
				queueSync(m.el)
			end
		end
	end)
end
local count = 0
for _ in pairs(moving) do count = count + 1 end
print(("[Framewisp] _flow: %d gradient(s) moving"):format(count))
connections[#connections + 1] = RunService.RenderStepped:Connect(function(dt)
	if stopped then return end
	for _, owners in ipairs(ownerTables) do
		for el, state in pairs(owners) do
			if not el.Parent or not inside(el) then
				if state.host then release(state.host) end
				owners[el] = nil
			else
				local on = math.floor(number(el, "FlowOn", 0, 0, 2) + 0.5)
				local parent = state.template and paintParent(el, state.template)
				local strokeOwn = state.outline and state.template ~= nil and active(state.template, "FigmaFlowStrokeOwn") and active(el, "FigmaStroke")
				local channel = state.outline and (strokeOwn or (on >= 1 and not active(el, "FigmaStroke"))) or (not state.outline and on ~= 1)
				local allowed = active(el, "FigmaFlow") and channel and parent ~= nil and visible(el) and visible(parent) and not reduced(el) and not reduced(parent)
				if state.allowed ~= allowed or state.paintParent ~= parent or state.strokeOwn ~= strokeOwn
					or (state.template and not active(state.template, "FigmaFlowOverlay")) then sync(el) end
			end
		end
	end
	for host, m in pairs(moving) do
		if not host.Parent or not inside(m.el) or not active(m.el, "FigmaFlow")
			or (m.nativeOutline and (host.Parent ~= m.el or active(m.el, "FigmaStroke")))
			or (m.overlay and m.outline and not m.strokeOwn and active(m.el, "FigmaStroke"))
			or (m.overlay and (host.Parent ~= m.paintParent or (host.Parent ~= m.el and surfaceOwner(host.Parent) ~= m.el))) then
			release(host)
			queueSync(m.el)
		elseif m.grad.Parent ~= host then
			release(host)
			queueSync(m.el)
		elseif visible(m.el) then
			paint(host, m, math.max(0, dt))
		end
	end
end)
script.Destroying:Connect(function()
	stopped = true
	for _, connection in ipairs(connections) do connection:Disconnect() end
	for host in pairs(moving) do release(host) end
	for _, hooks in pairs(watched) do for _, hook in ipairs(hooks) do hook:Disconnect() end end
	table.clear(watched)
	for _, hooks in pairs(templateHooks) do for _, hook in ipairs(hooks) do hook:Disconnect() end end
	for _, hooks in pairs(surfaceHooks) do for _, hook in ipairs(hooks) do hook:Disconnect() end end
	table.clear(templateHooks)
	table.clear(surfaceHooks)
	table.clear(overlayOwners)
	table.clear(outlineOwners)
end)
]==]
	stampRuntime(flow)
	flow:SetAttribute("FWv", 14)
	flow.Parent = screen
	end

	if hasSpin and not screen:FindFirstChild("FramewispSpin") then
	local spin = Instance.new("LocalScript")
	spin.Name = "FramewispSpin"
	spin.Source = [==[
-- Framewisp: _spin — rotates the element around its centre in game.
-- Per-element override: add a number attribute "SpinSpeed" to any spinning
-- element in the Properties panel (degrees per second, negative spins
-- counter-clockwise) — it survives Live Sync. Safe to delete for static UI.
local RunService = game:GetService("RunService")
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end
local function fwScaleHost(el) -- Roblox honours ONE UIScale per object
	local sc = el:FindFirstChild("FW_Scale")
	if not sc then
		sc = el:FindFirstChildWhichIsA("UIScale")
		if sc then
			sc.Name = "FW_Scale"
		else
			sc = Instance.new("UIScale")
			sc.Name = "FW_Scale"
			sc:SetAttribute("FW_Owned", true)
			sc.Parent = el
		end
	end
	return sc
end
local function fwScaleApply(host)
	local total = 1
	for _, ch in ipairs(host:GetChildren()) do
		if ch:IsA("NumberValue") then total = total * ch.Value end
	end
	host.Scale = total
end
local function fwChannel(el, key) -- every runtime writes its OWN channel; the product applies once
	local host = fwScaleHost(el)
	local ch = host:FindFirstChild(key)
	if not ch then
		ch = Instance.new("NumberValue")
		ch.Name = key
		ch.Value = 1
		ch:SetAttribute("FW_Owned", true)
		ch.Parent = host
		ch.Changed:Connect(function() fwScaleApply(host) end)
	end
	return ch
end
local function fwRotSet(el, key, deg) -- Rotation is shared by three runtimes too
	local base = el:GetAttribute("FW_RotBase")
	if base == nil then
		base = el.Rotation
		el:SetAttribute("FW_RotBase", base)
	end
	el:SetAttribute(key, deg)
	local total = 0
	for _, k in ipairs({ "r_juice", "r_spin", "r_tl", "r_hover" }) do
		local v = el:GetAttribute(k)
		if type(v) == "number" then total = total + v end
	end
	el.Rotation = base + total
end

-- ========================== tune the feel here ==========================
-- SPIN_SPEED — default rotation speed, in degrees per second.
--   45 = slow ambient   ·   120 = default   ·   360 = fast loader
--   negative = counter-clockwise
-- ========================================================================
local SPIN_SPEED = 120

local function centre(el)
	if el.AnchorPoint == Vector2.new(0.5, 0.5) then return end
	if el.Parent then
		for _, ch in ipairs(el.Parent:GetChildren()) do
			if ch:IsA("UIListLayout") or ch:IsA("UIGridLayout") or ch:IsA("UITableLayout") or ch:IsA("UIPageLayout") then
				return
			end
		end
	end
	local ap, pos, sz = el.AnchorPoint, el.Position, el.Size
	el.Position = UDim2.new(
		pos.X.Scale + (0.5 - ap.X) * sz.X.Scale,
		pos.X.Offset + (0.5 - ap.X) * sz.X.Offset,
		pos.Y.Scale + (0.5 - ap.Y) * sz.Y.Scale,
		pos.Y.Offset + (0.5 - ap.Y) * sz.Y.Offset
	)
	el.AnchorPoint = Vector2.new(0.5, 0.5)
end

local spinners = {}
for _, d in ipairs(fwAll()) do
	if d:GetAttribute("FigmaSpin") and d:IsA("GuiObject") then
		centre(d)
		spinners[#spinners + 1] = d
	end
end
if #spinners == 0 then return end

RunService.Heartbeat:Connect(function(dt)
	for _, el in ipairs(spinners) do
		if el.Parent then
			local spd = el:GetAttribute("SpinSpeed")
			if type(spd) ~= "number" then spd = el:GetAttribute("FigmaSpinSpeed") end
			if type(spd) ~= "number" then spd = SPIN_SPEED end
			fwRotSet(el, "r_spin", ((el:GetAttribute("r_spin") or 0) + spd * dt) % 360)
		end
	end
end)
]==]
	stampRuntime(spin)
	spin:SetAttribute("FWv", 2)
	spin.Parent = screen
	end

	do
		-- animation behaviour changes between plugin versions — replace an outdated
		-- script (otherwise old imports keep the old animations forever)
		dropIfOurs(screen, "FramewispActions", 5)
	end
	if hasActions and not screen:FindFirstChild("FramewispActions") then
	-- Interactivity from Figma tags (Phase 1): _close/_exit hides the nearest panel
	-- (or the whole GUI), _open:Name / _toggle:Name drive a panel by name, _panel
	-- marks the closing boundary. All the logic is attributes + this one script,
	-- so the behaviour can be removed in a single move.
	local act = Instance.new("LocalScript")
	act.Name = "FramewispActions"
	act.Source = [[
-- Framewisp: menu + tab behavior from your Figma tags (_open/_close/_toggle/_tab).
-- Driven by the FigmaAction attributes on the buttons themselves.
-- Safe to delete: the UI stays, only these interactions stop.
local TweenService = game:GetService("TweenService")
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end
local function fwScaleHost(el) -- Roblox honours ONE UIScale per object
	local sc = el:FindFirstChild("FW_Scale")
	if not sc then
		sc = el:FindFirstChildWhichIsA("UIScale")
		if sc then
			sc.Name = "FW_Scale"
		else
			sc = Instance.new("UIScale")
			sc.Name = "FW_Scale"
			sc:SetAttribute("FW_Owned", true)
			sc.Parent = el
		end
	end
	return sc
end
local function fwScaleApply(host)
	local total = 1
	for _, ch in ipairs(host:GetChildren()) do
		if ch:IsA("NumberValue") then total = total * ch.Value end
	end
	host.Scale = total
end
local function fwChannel(el, key) -- every runtime writes its OWN channel; the product applies once
	local host = fwScaleHost(el)
	local ch = host:FindFirstChild(key)
	if not ch then
		ch = Instance.new("NumberValue")
		ch.Name = key
		ch.Value = 1
		ch:SetAttribute("FW_Owned", true)
		ch.Parent = host
		ch.Changed:Connect(function() fwScaleApply(host) end)
	end
	return ch
end
local function fwRotSet(el, key, deg) -- Rotation is shared by three runtimes too
	local base = el:GetAttribute("FW_RotBase")
	if base == nil then
		base = el.Rotation
		el:SetAttribute("FW_RotBase", base)
	end
	el:SetAttribute(key, deg)
	local total = 0
	for _, k in ipairs({ "r_juice", "r_spin", "r_tl", "r_hover" }) do
		local v = el:GetAttribute(k)
		if type(v) == "number" then total = total + v end
	end
	el.Rotation = base + total
end
local function findRoot()
	local fallback = nil
	for _, child in ipairs(gui:GetChildren()) do
		if child:IsA("BillboardGui") then -- _billboard: the design lives one level deeper
			local inner = child:FindFirstChildWhichIsA("GuiObject")
			if inner then return inner end
		end
		if child:IsA("ObjectValue") and child.Name == "FW_ExtraRoot" and child.Value then
			local inner = child.Value:FindFirstChildWhichIsA("GuiObject")
			if inner then return inner end
		end
		if child:IsA("GuiObject") then
			fallback = fallback or child
			if child:GetAttribute("FW_Owned") == true then return child end
		end
	end
	return fallback
end
local root = findRoot()
if not root then return end

local function panelFor(btn)
	local n = btn.Parent
	while n and n ~= gui do
		if n:GetAttribute("FigmaAction") == "panel" then return n end
		n = n.Parent
	end
	return root
end

local function findPanel(name, btn)
	if not name then return nil end
	local want = name:lower()
	local fallback = nil
	for _, d in ipairs(fwAll()) do
		if d:IsA("GuiObject") and d.Name:lower() == want then
			if d:GetAttribute("FigmaAction") == "panel" then return d end
			if not fallback and btn then
				local bad = (d == btn)
				if not bad then -- would this candidate contain the button?
					local n = btn.Parent
					while n and n ~= gui do
						if n == d then bad = true break end
						n = n.Parent
					end
				end
				if not bad then fallback = d end
			elseif not fallback then
				fallback = d
			end
		end
	end
	return fallback
end

local function centrePanel(p)
	if p.AnchorPoint == Vector2.new(0.5, 0.5) then return end
	if p.Parent then
		for _, ch in ipairs(p.Parent:GetChildren()) do
			if ch:IsA("UIListLayout") or ch:IsA("UIGridLayout") or ch:IsA("UITableLayout") or ch:IsA("UIPageLayout") then
				return
			end
		end
	end
	local ap, pos, sz = p.AnchorPoint, p.Position, p.Size
	p.Position = UDim2.new(
		pos.X.Scale + (0.5 - ap.X) * sz.X.Scale,
		pos.X.Offset + (0.5 - ap.X) * sz.X.Offset,
		pos.Y.Scale + (0.5 - ap.Y) * sz.Y.Scale,
		pos.Y.Offset + (0.5 - ap.Y) * sz.Y.Offset
	)
	p.AnchorPoint = Vector2.new(0.5, 0.5)
end

local function scaleOf(p)
	if not p:FindFirstChild("FW_Scale") then centrePanel(p) end
	return fwChannel(p, "k_act") -- the panel shares one UIScale with juice, via channels
end

local TIN_SHOW = TweenInfo.new(0.22, Enum.EasingStyle.Back, Enum.EasingDirection.Out)
local TIN_HIDE = TweenInfo.new(0.18, Enum.EasingStyle.Quad, Enum.EasingDirection.In)
local hiding = {}
local function showPanel(p)
	local tw = hiding[p]
	if tw then
		hiding[p] = nil
		tw:Cancel()
	elseif p.Visible then
		return
	end
	local s = scaleOf(p)
	if not p.Visible then s.Value = 0 end
	p.Visible = true
	TweenService:Create(s, TIN_SHOW, { Value = 1 }):Play()
end
local function hidePanel(p)
	if not p.Visible or hiding[p] then return end
	local s = scaleOf(p)
	local tw = TweenService:Create(s, TIN_HIDE, { Value = 0 })
	hiding[p] = tw
	tw.Completed:Once(function()
		if hiding[p] ~= tw then return end
		hiding[p] = nil
		p.Visible = false
		s.Value = 1
	end)
	tw:Play()
end

local function tabGroupRoot(btn)
	local n = btn.Parent
	while n and n ~= gui do
		if n:GetAttribute("FigmaAction") == "tabgroup" then return n end
		n = n.Parent
	end
	return findRoot() or gui -- the ScreenGui holds nothing on a billboard import
end

local function setActive(tabBtn, on)
	for _, c in ipairs(tabBtn:GetDescendants()) do
		if c:GetAttribute("FigmaState") == "active" then c.Visible = on end
	end
end

local function selectTab(btn, animate)
	local groot = tabGroupRoot(btn)
	for _, other in ipairs(groot:GetDescendants()) do
		if other:GetAttribute("FigmaAction") == "tab" and tabGroupRoot(other) == groot then
			local ot = findPanel(other:GetAttribute("FigmaActionParam"), other)
			if ot then
				if other == btn then
					if animate then showPanel(ot) else ot.Visible = true end
				else
					if animate then hidePanel(ot) else ot.Visible = false end
				end
			end
			setActive(other, other == btn)
		end
	end
end

local wired = setmetatable({}, { __mode = "k" })
local function wire(btn)
	if wired[btn] then return end
	local action = btn:GetAttribute("FigmaAction")
	if not action or action == "panel" or action == "tabgroup" then return end
	if not (btn:IsA("TextButton") or btn:IsA("ImageButton")) then return end
	wired[btn] = true
	local param = btn:GetAttribute("FigmaActionParam")
	btn.Activated:Connect(function()
		if action == "close" then
			hidePanel((param and findPanel(param, btn)) or panelFor(btn))
		elseif action == "open" then
			local p = findPanel(param, btn)
			if p then showPanel(p) end
		elseif action == "toggle" then
			local p = findPanel(param, btn)
			if p then
				if p.Visible and not hiding[p] then hidePanel(p) else showPanel(p) end
			end
		elseif action == "tab" then
			selectTab(btn, true)
		end
	end)
end
for _, d in ipairs(fwAll()) do wire(d) end
for _, r in ipairs(fwRoots()) do r.DescendantAdded:Connect(wire) end

local seenGroup = {}
for _, d in ipairs(fwAll()) do
	if d:GetAttribute("FigmaAction") == "tab" then
		local g = tabGroupRoot(d)
		if not seenGroup[g] then
			seenGroup[g] = true
			selectTab(d, false)
		end
	end
end
]]
	stampRuntime(act)
	act:SetAttribute("FWv", 5)
	act.Parent = screen
	end

	do
		dropIfOurs(screen, "FramewispData", 2)
	end
	if hasBind and not screen:FindFirstChild("FramewispData") then
	-- Live data (Phase 3): a text with a FigmaBind template ("Coins: {Coins}")
	-- substitutes values from leaderstats / attributes / the player name in game
	-- and updates on change. Player-only (in the Studio editor the text is static).
	local data = Instance.new("LocalScript")
	data.Name = "FramewispData"
	data.Source = [[
-- Framewisp: live text from your Figma {tokens} — e.g. "Coins: {Coins}" shows
-- leaderstats.Coins and updates in game. Also {PlayerName}, {DisplayName}, {attr:X}.
-- Safe to delete: labels keep their last text, they just stop updating.
local Players = game:GetService("Players")
local gui = script.Parent
local function fwRoots()
	local list = { gui }
	for _, v in ipairs(gui:GetChildren()) do
		if v:IsA("ObjectValue") and v.Name == "FW_ExtraRoot" and v.Value then
			list[#list + 1] = v.Value
		end
	end
	return list
end
local function fwAll()
	local out = {}
	for _, r in ipairs(fwRoots()) do
		for _, d in ipairs(r:GetDescendants()) do out[#out + 1] = d end
	end
	return out
end
local plr = Players.LocalPlayer
if not plr then return end

local function resolveToken(tok)
	tok = tok:match("^%s*(.-)%s*$")
	if tok == "" then return "" end
	if tok == "PlayerName" or tok == "Player" then return plr.Name end
	if tok == "DisplayName" then return plr.DisplayName end
	local attr = tok:match("^attr:(.+)$")
	if attr then local v = plr:GetAttribute(attr); return v ~= nil and tostring(v) or "" end
	local path = tok
	if not path:find("%.") then path = "leaderstats." .. path end
	local node = plr
	for part in path:gmatch("[^%.]+") do
		if not node then return "" end
		node = node:FindFirstChild(part)
	end
	if node == nil then return "" end
	local ok, val = pcall(function() return node.Value end)
	if ok and val ~= nil then return tostring(val) end
	return tostring(node.Name)
end

local bound = setmetatable({}, { __mode = "k" })
local function escapeRichValue(value)
	return tostring(value)
		:gsub("&", "&amp;")
		:gsub("<", "&lt;")
		:gsub(">", "&gt;")
		:gsub('"', "&quot;")
		:gsub("'", "&apos;")
end
local function bindLabel(lbl)
	if bound[lbl] then return end
	local tmpl = lbl:GetAttribute("FigmaBind")
	if type(tmpl) ~= "string" then return end
	bound[lbl] = true
	local conns = {}
	local function on(sig, fn) conns[#conns + 1] = sig:Connect(fn) end
	local function render()
		lbl.Text = (tmpl:gsub("{([^}]+)}", function(tok)
			local value = resolveToken(tok)
			return lbl.RichText and escapeRichValue(value) or value
		end))
	end
	on(plr.AttributeChanged, render)
	local function watchStats(ls)
		for _, v in ipairs(ls:GetChildren()) do
			pcall(function() on(v:GetPropertyChangedSignal("Value"), render) end)
		end
		on(ls.ChildAdded, function(v)
			pcall(function() on(v:GetPropertyChangedSignal("Value"), render) end)
			render()
		end)
	end
	local ls = plr:FindFirstChild("leaderstats")
	if ls then watchStats(ls) end
	on(plr.ChildAdded, function(c)
		if c.Name == "leaderstats" then task.wait(); watchStats(c); render() end
	end)
	lbl.Destroying:Once(function()
		for _, c in ipairs(conns) do c:Disconnect() end
	end)
	render()
end

local function scan(d)
	if (d:IsA("TextLabel") or d:IsA("TextButton")) and d:GetAttribute("FigmaBind") then bindLabel(d) end
end
for _, d in ipairs(fwAll()) do scan(d) end
for _, r in ipairs(fwRoots()) do r.DescendantAdded:Connect(scan) end -- a billboard hangs off FW_ExtraRoot
]]
	stampRuntime(data)
	data:SetAttribute("FWv", 2)
	data.Parent = screen
	end

	if hasActions and root and initializeTabs then
	-- Hide inactive tabs at BUILD time: otherwise there is a frame on game entry
	-- where all content panels sit stacked on top of each other (the runtime init
	-- hides them only after scripts start). First tab of each group stays visible.
	do
		local function groupOf(btn)
			local n = btn.Parent
			while n and n ~= root and n.Parent do
				if n:GetAttribute("FigmaAction") == "tabgroup" then return n end
				n = n.Parent
			end
			return root
		end
		local seen = {}
		for _, d in ipairs(root:GetDescendants()) do
			if d:GetAttribute("FigmaAction") == "tab" then
				local g = groupOf(d)
				local t = tabTarget(root, d, d:GetAttribute("FigmaActionParam"))
				if t then t.Visible = not seen[g] end
				seen[g] = true
			end
		end
	end
	end

	if bbEmbed and not keepTheirs then
		embedRuntimes(bbEmbed)
	elseif bundleMode and not keepTheirs then
		bundleRuntimes(screen)
	end
	-- Name what will only come alive in a running game. Roblox never runs a
	-- LocalScript in edit mode, so hover, selection and drift are all frozen in the
	-- viewport no matter how right the import is — say so instead of letting the
	-- designer conclude the tag is broken.
	local live = {}
	if hasButtons then live[#live + 1] = "hover/click" end
	if hasSelect then live[#live + 1] = "selection" end
	if hasDrift then live[#live + 1] = "drift" end
	if hasBlink then live[#live + 1] = "blinking" end
	if hasBurst then live[#live + 1] = "particle bursts" end
	if hasType then live[#live + 1] = "native text reveal" end
	if hasSparkle then live[#live + 1] = "sparkle twinkles" end
	if hasPointer then live[#live + 1] = "pointer arrows" end
	if hasCard then live[#live + 1] = "hover cards" end
	if hasJuice then live[#live + 1] = "juice" end
	if hasTL then live[#live + 1] = "timelines" end
	if hasFloat then live[#live + 1] = "float" end
	if hasSpin then live[#live + 1] = "spin" end
	if hasShiny then live[#live + 1] = "shine" end
	if has3D then live[#live + 1] = "3D cards" end
	if hasActions then live[#live + 1] = "menu actions" end
	-- The manifest of what THIS import shipped. The load-time pass compares the
	-- screen against it: a script missing from a screen that once had it was
	-- deleted by the developer — the headers promise "Safe to delete", so it
	-- stays deleted until an explicit re-import puts it back.
	do
		local names = {}
		for _, c in ipairs(screen:GetChildren()) do
			if c:IsA("LocalScript") and c.Name:sub(1, 9) == "Framewisp" then
				names[#names + 1] = c.Name
			end
		end
		screen:SetAttribute("FW_RT", table.concat(names, ","))
		screen:SetAttribute("FW_Importing", nil)
		-- The manifest is the developer's WILL from here on: deleting a script in
		-- the editor updates it, so nothing may put that script back — not another
		-- import pass, and not the second plugin copy's old self-heal (see guard).
		if not screen:GetAttribute("FW_GuardEdit") and not game:GetService("RunService"):IsRunning() then
			screen:SetAttribute("FW_GuardEdit", true)
			screen.ChildRemoved:Connect(function(c)
				if screen:GetAttribute("FW_Importing") then return end
				if c:IsA("LocalScript") and c.Name:sub(1, 9) == "Framewisp" and type(screen:GetAttribute("FW_RT")) == "string" then
					local left = {}
					for _, k in ipairs(screen:GetChildren()) do
						if k:IsA("LocalScript") and k.Name:sub(1, 9) == "Framewisp" then left[#left + 1] = k.Name end
					end
					screen:SetAttribute("FW_RT", table.concat(left, ","))
				end
			end)
		end
	end
	-- The passport. Two plugin copies and one stale screen produced four rounds of
	-- "the fix did nothing" — this line settles in one look what is actually
	-- inside the screen and which plugin built it.
	do
		local rt = {}
		for _, c in ipairs(screen:GetChildren()) do
			if c:IsA("LocalScript") and c.Name:sub(1, 9) == "Framewisp" then
				rt[#rt + 1] = c.Name:gsub("^Framewisp", "") .. " v" .. tostring(c:GetAttribute("FWv") or "?")
			end
		end
		if #rt > 0 then
			print("[Framewisp] " .. screen.Name .. " · plugin " .. FW_BUILD .. " · runtimes: " .. table.concat(rt, ", "))
		end
	end
	local note = ""
	if #runtimeKept > 0 then
		-- Never silently. A developer who tuned a runtime must hear that we left it
		-- alone, or they will wonder why an update changed nothing for them.
		note = note .. " Kept your edited " .. table.concat(runtimeKept, ", ") .. " — not replaced, so your changes are safe."
	end
	if #live == 0 then return note end
	if bundleMode then
		note = note .. " Runtime bundled into one script."
	end
	return " Press Play to see " .. table.concat(live, ", ") .. " — Roblox only runs them in a running game." .. note
end

local function healthSummary(repaired, pending)
	local notes = {}
	if repaired > 0 then notes[#notes + 1] = ("Recovered %d orphan state layer(s)."):format(repaired) end
	if pending > 0 then notes[#notes + 1] = ("%d image(s) are waiting for Roblox to review them and stay blank until then. They appear by themselves once approved — keep Studio open; this can take a while when Roblox is busy."):format(pending) end
	return table.concat(notes, " ")
end

local function healthCheck(root)
	return healthSummary(repairOrphanStates(root), retryUnresolvedImages(root))
end

-- Existing imports receive runtime fixes as soon as the updated Studio plugin
-- loads; users do not have to delete/re-import every ScreenGui.
for _, sg in ipairs(StarterGui:GetChildren()) do
	if (sg:IsA("ScreenGui") or sg:IsA("SurfaceGui")) and (sg:GetAttribute("FW_Owned") or sg:GetAttribute("BB_DesignH")) then
		local root = findManagedRoot(sg)
		if root then
			local note = healthCheck(root)
			-- NO self-heal here — and the manifest is ENFORCED. The other installed
			-- plugin copy (the published one) still carries the old self-heal: it
			-- loads in BOTH Play worlds and re-injects its own runtimes into each,
			-- which is exactly the doubled scripts in the screenshot. Anything not
			-- in the manifest, and any same-name duplicate, is removed on sight.
			sg:SetAttribute("FW_GuardEdit", nil) -- connections died with the last session; the flag must not outlive them
			local raw = sg:GetAttribute("FW_RT")
			if type(raw) == "string" and raw ~= "" then
				local manifest = {}
				for name in raw:gmatch("[^,]+") do manifest[name] = true end
				local function sweep()
					if sg:GetAttribute("FW_Importing") then return end
					local seen = {}
					for _, c in ipairs(sg:GetChildren()) do
						if c:IsA("LocalScript") and c.Name:sub(1, 9) == "Framewisp" and c:GetAttribute("FW_Owned") then
							if not manifest[c.Name] or seen[c.Name] then
								c:Destroy()
							else
								seen[c.Name] = true
							end
						end
					end
					local missing = {}
					for name in raw:gmatch("[^,]+") do
						if not seen[name] then missing[#missing + 1] = name end
					end
					return missing
				end
				local missing = sweep()
				sg.ChildAdded:Connect(function(c)
					if c:IsA("LocalScript") and c.Name:sub(1, 9) == "Framewisp" then task.defer(sweep) end
				end)
				if missing and #missing > 0 then
					print(("[Framewisp] %s: %s deleted — those effects stay off. Re-import to restore."):format(
						sg.Name, table.concat(missing, ", ")))
				end
				if not sg:GetAttribute("FW_GuardEdit") and not game:GetService("RunService"):IsRunning() then
					sg:SetAttribute("FW_GuardEdit", true)
					sg.ChildRemoved:Connect(function(c)
						if sg:GetAttribute("FW_Importing") then return end
						if c:IsA("LocalScript") and c.Name:sub(1, 9) == "Framewisp" and type(sg:GetAttribute("FW_RT")) == "string" then
							local left = {}
							for _, k in ipairs(sg:GetChildren()) do
								if k:IsA("LocalScript") and k.Name:sub(1, 9) == "Framewisp" then left[#left + 1] = k.Name end
							end
							sg:SetAttribute("FW_RT", table.concat(left, ","))
						end
					end)
				end
			end
			if note ~= "" then print("[Framewisp] " .. sg.Name .. ": " .. note) end
		end
	end
end

-- ===================================================================== import

-- "Done! Imported" with nothing on screen is a support case of its own (nassh,
-- 28.09.2026: Live said delivered, Studio showed nothing, and nothing said why).
-- The import cannot see the viewport, but Studio can say what keeps a design out
-- of sight: UI hidden in the editor, a hidden top frame, images that do not load.
local function visibilityNote(root)
	local notes = {}
	local okShow, show = pcall(function() return StarterGui.ShowDevelopmentGui end)
	if okShow and show == false then
		notes[#notes + 1] = "Studio is hiding UI in the editor: StarterGui > ShowDevelopmentGui is off. Turn it on to see the design."
	end
	if root and root:IsA("GuiObject") and not root.Visible then
		notes[#notes + 1] = "The design's top frame '" .. root.Name .. "' is hidden (hidden in Figma, or a closed _panel): set its Visible on to see it."
	end
	return #notes > 0 and (" " .. table.concat(notes, " ")) or ""
end
local function watchImages(root)
	if not root then return end
	-- Only what should be ON SCREEN now: a hidden tab or a closed panel may never
	-- load its pictures until it is shown, and that is not a failure.
	local function shown(inst)
		local n = inst
		while n and n ~= root.Parent do
			if n:IsA("GuiObject") and not n.Visible then return false end
			n = n.Parent
		end
		return true
	end
	local labels, seen = {}, {}
	for _, d in ipairs(root:GetDescendants()) do
		if (d:IsA("ImageLabel") or d:IsA("ImageButton")) and d.Image ~= "" and not seen[d.Image]
			and (d.Image:find("^rbxassetid://") or d.Image:find("asset/%?id="))
			and d:GetAttribute("FW_ImageSource") ~= d.Image -- still in review: already reported as processing
			and shown(d) then
			seen[d.Image] = true
			labels[#labels + 1] = d
		end
	end
	if #labels == 0 then return end
	task.spawn(function()
		-- Two signals must agree before anyone is told their images are broken. The
		-- fetch status alone lied: preloading the id STRINGS reported "3 of 3 did not
		-- load" over the owner's own VIP button, fully drawn (29.09.2026). So the
		-- labels themselves are preloaded, and a failure counts only when that label
		-- has not loaded either.
		local failedIds = {}
		pcall(function()
			game:GetService("ContentProvider"):PreloadAsync(labels, function(id, st)
				if st == Enum.AssetFetchStatus.Failure then failedIds[id] = true end
			end)
		end)
		task.wait(2)
		if not root.Parent then return end
		local failed = 0
		for _, l in ipairs(labels) do
			if l.Parent and failedIds[l.Image] then
				local ok, loaded = pcall(function() return l.IsLoaded end)
				if ok and loaded == false then failed = failed + 1 end
			end
		end
		if failed == 0 then return end
		local msg = ("%d of %d image(s) did not load in this place, so parts of the design stay blank. Either Roblox is still reviewing them (press Retry unresolved images in a few minutes), or they were uploaded by a different Roblox account than the one this place belongs to: sign in to Framewisp in Figma with that account and send the design again."):format(failed, #labels)
		warn("[Framewisp] " .. msg)
		if lateNote then lateNote(msg) end
	end)
end

local function importByCodeUnsafe(code, liveRequest, beginTransaction)
	local bp
	if not liveRequest and type(code) == "string" and code:match("^%s*{") then
		local okJ, decoded = pcall(function() return HttpService:JSONDecode(code) end)
		if not okJ or type(decoded) ~= "table" then
			return false, "Invalid Blueprint JSON pasted."
		end
		bp = decoded
		local identity=tostring(bp.documentKey or "manual")..":"..tostring(bp.root and bp.root.attributes and bp.root.attributes.FigmaNodeId or bp.root and bp.root.name or "MANUAL")
		local hash=5381;for i=1,#identity do hash=(hash*33+identity:byte(i))%4294967296 end
		code = tostring(bp.code or ("JSON_"..string.format("%08x",hash))):gsub("[^A-Za-z0-9_-]", ""):upper()
		if code == "" then code = "MANUAL" end
	else
		local url = liveRequest and (BACKEND_URL .. "/live/transfer/" .. code .. "?rev=" .. tostring(liveRequest.rev) .. "&receiverId=" .. liveRequest.receiverId)
			or (BACKEND_URL .. "/import/" .. code)
		local headers = liveRequest and { ["x-live-token"] = liveRequest.token } or nil
		local ok, res = pcall(function()
			return HttpService:RequestAsync({ Url = url, Method = "GET", Headers = headers })
		end)
		if not ok then
			local err = tostring(res):lower()
			if err:find("not enabled") or err:find("http requests") or err:find("permission") or err:find("not permitted") or err:find("denied") then
				return false, "Studio blocked localhost access. Allow localhost in plugin permissions, then retry."
			end
			return false, "Couldn't reach FigtoBlox Local Bridge at " .. BACKEND_URL .. ". Make sure 'npm start' is running in bridge-local."
		end
		local ok2, decoded = pcall(function()
			return HttpService:JSONDecode(res.Body)
		end)
		if not ok2 then
			return false, "Bad response (HTTP " .. tostring(res.StatusCode) .. ")"
		end
		bp = decoded
		if type(bp) ~= "table" then return false, "Bad blueprint response" end
		if bp.error then
			return false, bp.error
		end
		if not res.Success then return false, "Request failed (HTTP " .. tostring(res.StatusCode) .. ")" end
	end
	if liveRequest and (bp.transferId ~= code or tonumber(bp.rev) ~= liveRequest.rev or tonumber(bp.seq) ~= liveRequest.seq) then
		return false, "live_superseded"
	end
	if liveRequest and not liveRequest.canApply() then return false, "live_paused" end
	if liveRequest then liveRequest.fetched = true end
	if bp.format ~= "framewisp-blueprint" and bp.format ~= "figtoblox-blueprint" then
		return false, "Not a Framewisp blueprint"
	end
	if type(bp.root) ~= "table" or type(bp.canvas) ~= "table"
		or type(bp.canvas.w) ~= "number" or type(bp.canvas.h) ~= "number" then
		return false, "Bad blueprint (missing root/canvas)"
	end
	if bp.sizingMode ~= nil and bp.sizingMode ~= "scale" and bp.sizingMode ~= "offset" then
		return false, "Unsupported sizing mode. Choose Scale or Offset in the Figma exporter."
	end
	if bp.sizingMode == "offset" and bp.root.attributes and bp.root.attributes.FigmaBillboard ~= nil then
		return false, "BillboardGui requires Scale sizing. Choose Scale in the Figma exporter."
	end
	useScale = bp.sizingMode ~= "offset"
	if bp.layoutPolicy~=nil and bp.layoutPolicy~="fit" and bp.layoutPolicy~="design" and bp.layoutPolicy~="constraints" then return false,"Unsupported layout policy" end
	FTB_LayoutPolicy = useScale and (bp.layoutPolicy or "fit") or "fit"
	FTB_ExplicitSizing = bp.sizingMode ~= nil
	do local valid,reason=FTBImportContract.Validate(bp);if not valid then return false,tostring(reason) end end
	do
		local valid, reason = FTBMotionInstaller.Validate(bp)
		if not valid then return false, reason end
	end
	if type(bp.warnings) == "table" then
		for _, w in ipairs(bp.warnings) do
			warn("[Framewisp] Conversion warning: " .. tostring(w.detail or w.code or "unknown"))
		end
	end
	local warningNote = ""
	if type(bp.warnings) == "table" and #bp.warnings > 0 then
		warningNote = (" %d conversion warning(s) — see Output."):format(#bp.warnings)
	end
	-- The backend embeds its push counter in the body; remember it so the auto-sync
	-- poller baselines on what was ACTUALLY imported (see lastImportRev).
	if not liveRequest then lastImportRev = tonumber(bp.rev) end

	-- _surface: the design renders on a Part's face, so its host is a SurfaceGui.
	beginTransaction(bp)
	-- Decided from the blueprint up front: Live Sync must not diff a surface design
	-- into a screen host (or back) — a change of host class means a fresh build.
	local rootAttrs = type(bp.root.attributes) == "table" and bp.root.attributes or {}
	local wantSurface = rootAttrs.FigmaSurface ~= nil and rootAttrs.FigmaBillboard == nil

	-- Live Sync: if this code is already imported and Sync is on, diff into the
	-- existing tree instead of building a duplicate — the developer keeps their
	-- scripts and hand-added children. Only touch a genuine Framewisp import.
	if (syncMode or bp.importPolicy=="merge" or bp.importPolicy=="replace" or bp.importPolicy=="cancel") and bp.importPolicy~="keepBoth" then
		-- Find the existing import by its FW_Code ATTRIBUTE, not its name: the
		-- whole identity model (placeHasTarget) keys off FW_Code, and a developer
		-- who renames the ScreenGui must still be reconciled into — not have a
		-- second copy built beside their renamed, script-carrying original.
		local existing = nil
		for _, sg in ipairs(StarterGui:GetChildren()) do
			if (sg:IsA("ScreenGui") or sg:IsA("SurfaceGui")) and sg:GetAttribute("FW_Owned") and sg:GetAttribute(liveRequest and "FW_LiveTransfer" or "FW_Code") == code then
				existing = sg
				break
			end
		end
		-- A design that gained or lost _surface needs the other host class: build it
		-- fresh (the old host stays in StarterGui and is reported as an earlier import).
		if existing and existing:IsA("SurfaceGui") ~= wantSurface then existing = nil end
		if existing then
			if bp.importPolicy=="cancel" then return false,"Import cancelled: matching UI already exists." end
			if liveRequest and existing:GetAttribute("FW_LiveRev") == liveRequest.rev then
				return true, "This Live revision is already applied."
			end
			local ok3, summary = pcall(reconcileScreen, existing, bp)
			if ok3 and summary then
				if existing:IsA("SurfaceGui") then
					-- a resized design keeps mapping 1:1 onto the Part's face
					existing.CanvasSize = Vector2.new(bp.canvas.w, bp.canvas.h)
				end
				-- A push may introduce the first button/action/binding — inject the
				-- missing service scripts (existing ones are not duplicated).
				local existingRoot = findManagedRoot(existing)
				local note = existingRoot and healthCheck(existingRoot) or ""
				-- A sync can introduce/reorder tabs; initialize their editor state now.
				-- Startup self-heal remains false so merely opening Studio changes nothing.
				local okRuntime, runtimeErr = pcall(ensureRuntime, existing, existingRoot, true)
				if not okRuntime then
					warn("[Framewisp] Runtime update failed: " .. tostring(runtimeErr))
					if liveRequest then return false, "Runtime update failed (see Output). Send the design again after fixing the error." end
					note = note .. (note ~= "" and " " or "") .. "Runtime update needs attention (see Output)."
				end
				if liveRequest then existing:SetAttribute("FW_LiveRev", liveRequest.rev) end
				watchImages(existingRoot)
				return true, summary .. (note ~= "" and (" " .. note) or "") .. warningNote .. visibilityNote(existingRoot)
			elseif not ok3 then
				-- Reconcile threw AFTER partially mutating the LIVE tree. Falling through
				-- to a fresh full build now would leave two same-named ScreenGuis (one
				-- corrupt) and strand the developer's scripts — the exact failure this
				-- feature exists to prevent. Stop instead: the original tree is still
				-- present (partially updated) and recoverable, and nothing is duplicated.
				warn("[Framewisp] Live Sync error: " .. tostring(summary))
				return false, "Reconcile failed: " .. tostring(summary)
			end
			-- ok3 == true but summary == nil: the existing ScreenGui had no design root
			-- (not a real import) — fall through and build a fresh copy.
		end
	end

	local screen = Instance.new(wantSurface and "SurfaceGui" or "ScreenGui")
	screen.Name = liveRequest and ("Framewisp_Live_" .. tostring(bp.root.name or "Design")) or ("Framewisp_" .. code)
	if bp.importPolicy=="keepBoth" then
		local base=screen.Name;local count=2
		while StarterGui:FindFirstChild(screen.Name)do screen.Name=base.."_Copy"..count;count+=1 end
		screen:SetAttribute("FTB_Copy",true)
	end
	screen.ResetOnSpawn = false
	screen.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	-- Without this the gui's basis is the viewport MINUS the Roblox topbar, so
	-- every Scale size is ~5% short of the Figma design in a live client (the
	-- aspect lock spreads the height loss to both axes) while emulation looks
	-- right. Full-viewport basis = what the 1920x1080 canvas fractions assume.
	-- Existing imports are reconciled, not recreated, so they keep their value.
	if not wantSurface then screen.IgnoreGuiInset = true end -- a SurfaceGui has no inset (and no such property)
	-- Build the root detached, then place it like the old plugin: centred and sized
	-- to the design's fraction of a 1920x1080 reference canvas, with an aspect lock,
	-- so a design does NOT stretch to fill the whole screen (children still scale
	-- relative to the design canvas, so proportions stay pixel-accurate).
	local root = build(bp.root, nil, bp.canvas.w, bp.canvas.h)
	-- A _3d card refuses to tilt when it holds a CanvasGroup: Studio renders those
	-- on a SurfaceGui unreliably. One rounded, clipping sub-frame (a mask) was
	-- enough to cost the whole effect. The converter no longer promotes one under a
	-- 3D card, but blueprints already exported still carry them — repair on import
	-- so the tilt works without waiting for a re-export. Only where the group is
	-- fully opaque: a translucent one exists to fade its whole subtree, and a Frame
	-- cannot do that.
	do
		local KEEP = { "Name", "Position", "Size", "AnchorPoint", "Rotation", "Visible", "ZIndex",
			"LayoutOrder", "BackgroundColor3", "BackgroundTransparency", "BorderSizePixel", "ClipsDescendants" }
		local flattened = 0
		for _, card in ipairs(root:GetDescendants()) do
			if card:GetAttribute("Figma3D") ~= nil or card:GetAttribute("FigmaTilt") ~= nil
				or card:GetAttribute("FigmaSwing") ~= nil then
				for _, d in ipairs(card:GetDescendants()) do
					-- A _fall box is flattened too: ONE canvas anywhere in the card and
					-- the 3D host refuses the whole tilt — _swing played as a flat
					-- up-and-down bob. Inside a 3D card the rain gives up its TILT
					-- instead (the runtime sees a plain Frame and un-tilts the copies,
					-- which a Frame clips fine); the card keeps its depth.
					if d:IsA("CanvasGroup") and d.GroupTransparency < 0.01 then
						local f = Instance.new("Frame")
						for _, k in ipairs(KEEP) do
							pcall(function() f[k] = d[k] end)
						end
						for k, v in pairs(d:GetAttributes()) do f:SetAttribute(k, v) end
						for _, kid in ipairs(d:GetChildren()) do kid.Parent = f end
						f.Parent = d.Parent
						d:Destroy()
						flattened = flattened + 1
					end
				end
			end
		end
		if flattened > 0 then
			print(("[Framewisp] _3D: flattened %d CanvasGroup(s) inside a 3D card so it can tilt."):format(flattened))
		end
	end
	local placeNote = placeRoot(root, bp)
	root.Parent = screen
	local bbGui, bbClick = nil, false
	if root:GetAttribute("FigmaBillboard") then
		-- World-space UI: everything inside is already scale-based, so the whole
		-- design maps 1:1 onto the billboard's face. Width in studs from the
		-- playground; height follows the design's aspect. Set Adornee and go.
		local studs = root:GetAttribute("BBStuds") or root:GetAttribute("FigmaBBStuds") or 8
		local bb = Instance.new("BillboardGui")
		bb.Name = root.Name .. "_Billboard"
		bb.Size = UDim2.new(studs, 0, studs * bp.canvas.h / math.max(1, bp.canvas.w), 0)
		bb.AlwaysOnTop = (root:GetAttribute("BBTop") or root:GetAttribute("FigmaBBTop") or 1) >= 1
		local dist = root:GetAttribute("BBDist") or root:GetAttribute("FigmaBBDist") or 0
		if dist > 0 then bb.MaxDistance = dist end
		bb.ResetOnSpawn = false
		-- Design colours, not world colours: with light influence on, the scene's
		-- lighting tints and darkens the UI — the same blueprint looked right in
		-- a ScreenGui and washed out on the billboard (customer screenshot).
		bb.LightInfluence = 0
		bb:SetAttribute("FW_Owned", true)
		bb.Parent = screen -- временно; в обычном режиме ниже уедет на парт
		-- The playground toggle: clickable billboards must live in PlayerGui
		-- (player input never reaches Gui objects parented under Workspace), plain
		-- ones ride on the Part with an embedded client Script (see embedRuntimes).
		bbClick = (root:GetAttribute("BBClick") or root:GetAttribute("FigmaBBClick") or 0) >= 1
		bbGui = bb
		-- Runtimes turn design px into rendered px by reading the design box off
		-- their host gui; stamp it on the billboard itself so the embedded Script
		-- (and any copy the developer duplicates) is self-sufficient.
		bb:SetAttribute("BB_DesignH", bp.canvas.h)
		bb:SetAttribute("BB_DesignW", bp.canvas.w)
		bb:SetAttribute("BB_TextFactor", TEXT_SIZE_FACTOR)
		if not bbClick then
			-- The pointer guides ensureRuntime's effect scan across to the Part, and
			-- keeps any legacy PlayerGui-hosted runtime able to find the billboard.
			local link = Instance.new("ObjectValue")
			link.Name = "FW_ExtraRoot"
			link:SetAttribute("FW_Owned", true)
			link.Value = bb
			link.Parent = screen
		end
		local anchor = workspace:FindFirstChild(root.Name .. "_BillboardAnchor")
		if not anchor then
			anchor = Instance.new("Part")
			anchor.Name = root.Name .. "_BillboardAnchor"
			anchor.Anchored = true
			anchor.CanCollide = false
			anchor.CanQuery = false
			anchor.Size = Vector3.new(1, 1, 1)
			anchor.Transparency = 0.6
			anchor.Color = Color3.fromRGB(109, 63, 242)
			local cam = workspace.CurrentCamera
			anchor.CFrame = cam and (cam.CFrame * CFrame.new(0, 0, -14)) or CFrame.new(0, 6, 0)
			anchor:SetAttribute("FW_Owned", true)
			anchor.Parent = workspace
		end
		-- A re-import lands on the SAME anchor (found by name above). Without this,
		-- every pass hung ANOTHER billboard on the part: identical copies stacked in
		-- one spot, rendering through each other, and Explorer listing several
		-- entries with the same name — so the properties you inspect belong to a
		-- stale copy while the fresh one sits next to it. Replace, never pile up.
		local stale = 0
		for _, old in ipairs(anchor:GetChildren()) do
			if old:IsA("BillboardGui") and old:GetAttribute("FW_Owned") then
				-- Its script host in StarterGui drove that copy and nothing else.
				-- Take it too, but only while every child is still ours: the moment
				-- the developer put their own script in there, it is their ScreenGui.
				for _, host in ipairs(StarterGui:GetChildren()) do
					local ptr = host:GetAttribute("FW_Owned") and host:FindFirstChild("FW_ExtraRoot")
					if ptr and ptr:IsA("ObjectValue") and ptr.Value == old then
						local mine = true
						for _, ch in ipairs(host:GetChildren()) do
							if not ch:GetAttribute("FW_Owned") then mine = false break end
						end
						if mine then host:Destroy() end
					end
				end
				old:Destroy()
				stale = stale + 1
			end
		end
		-- A previous CLICKABLE import keeps its BillboardGui inside a StarterGui
		-- host instead (Adornee on this anchor) — sweep that shape too, or a mode
		-- switch stacks a second copy of the UI on the same Part.
		for _, host in ipairs(StarterGui:GetChildren()) do
			if host:IsA("ScreenGui") and host:GetAttribute("FW_Owned") then
				for _, ch in ipairs(host:GetChildren()) do
					if ch:IsA("BillboardGui") and ch:GetAttribute("FW_Owned") and ch.Adornee == anchor then
						ch:Destroy()
						stale = stale + 1
						local mine = true
						for _, rest in ipairs(host:GetChildren()) do
							if not rest:GetAttribute("FW_Owned") then mine = false break end
						end
						if mine then host:Destroy() end
						break
					end
				end
			end
		end
		-- ADORNEE ONLY WHERE IT IS NEEDED. A BillboardGui renders at its Adornee if
		-- one is set, and at its PARENT otherwise. Setting both pinned the UI to
		-- the original anchor for ever: drag the billboard onto another object and
		-- it kept drawing at the old part — "I move it and it just disappears".
		-- Self-contained mode lives ON the part, so the parent already says where
		-- it belongs; the clickable mode lives in a ScreenGui and genuinely needs
		-- the pointer. Set below, per mode.
		-- _prompt: this billboard is the CUSTOM UI of a ProximityPrompt. The
		-- prompt instance lives on the anchor Part where the developer naturally
		-- edits it (KeyCode, HoldDuration, MaxActivationDistance are plain
		-- Properties). Replace-not-pile, same rule as the billboard itself.
		if root:GetAttribute("FigmaPrompt") then
			for _, old in ipairs(anchor:GetChildren()) do
				if old:IsA("ProximityPrompt") and old:GetAttribute("FW_Owned") then old:Destroy() end
			end
			local prompt = Instance.new("ProximityPrompt")
			prompt.Style = Enum.ProximityPromptStyle.Custom
			-- ALWAYS visible: with line-of-sight on, a prompt inside a crate or
			-- behind glass silently never shows — the "no light" effect. Off for
			-- good; the developer asked for a prompt they can actually see.
			prompt.RequiresLineOfSight = false
			-- The key the designer typed, carried as its KeyCode value (letters are
			-- their lowercase ASCII code). Unknown value = Roblox's own default, E.
			local kv = tonumber(root:GetAttribute("PromptKey") or root:GetAttribute("FigmaPromptKey"))
			if kv then
				for _, item in ipairs(Enum.KeyCode:GetEnumItems()) do
					if item.Value == kv then prompt.KeyboardKeyCode = item break end
				end
			end
			prompt.MaxActivationDistance = root:GetAttribute("FigmaPromptDist") or 10
			-- A design with a _hold element clearly wants a hold; without one the
			-- prompt triggers instantly. Both are one Properties edit away.
			-- Scan the ROOT: it is not parented into the BillboardGui yet, so
			-- bb:GetDescendants() here found nothing — HoldDuration came out 0 and
			-- the prompt triggered instantly instead of filling.
			local holds = false
			for _, d in ipairs(root:GetDescendants()) do
				if d:GetAttribute("FigmaHold") ~= nil then holds = true break end
			end
			local ph = root:GetAttribute("FigmaPromptHold")
			prompt.HoldDuration = ph or (holds and 0.6 or 0)
			prompt:SetAttribute("FW_Owned", true)
			prompt.Parent = anchor
			-- Visibility-on-approach belongs to the RUNTIME (wire() re-disables in
			-- Play). Disabling at BUILD time zeroed AbsoluteSize for the whole text
			-- fit pass — every label kept its raw box and the design shrank.
			placeNote = (placeNote and (placeNote .. " ") or "")
				.. "Prompt: a ProximityPrompt was placed on the anchor Part (Style=Custom) — edit its Key/Hold/Distance there, and connect .Triggered in your own script for the game logic."
		end
		if bbClick then
			-- Clickable mode: input only reaches Gui objects under PlayerGui, so the
			-- billboard stays in this ScreenGui (StarterGui clones it per player)
			-- and follows the anchor Part through Adornee — moving the Part still
			-- moves the UI, and buttons actually press.
			bb.Adornee = anchor
			bb.Parent = screen
		else
			-- No Adornee: the billboard renders at whatever Part it is parented to,
			-- so dragging it onto another object in Explorer moves the UI with it.
			bb.Adornee = nil
			bb.Parent = anchor -- живёт на парте; рантайм едет внутри (embedRuntimes)
		end
		root.AnchorPoint = Vector2.new(0.5, 0.5)
		root.Position = UDim2.fromScale(0.5, 0.5)
		root.Size = UDim2.fromScale(1, 1)
		local asp = root:FindFirstChildWhichIsA("UIAspectRatioConstraint")
		if asp then asp:Destroy() end -- the billboard's own aspect already matches
		root.Parent = bb
		placeNote = (placeNote and (placeNote .. " ") or "")
			.. (stale > 0
				and ("Billboard: replaced the previous UI on the existing anchor Part (" .. stale .. " stale copy removed).")
				or "Billboard: an anchor Part was created in front of the camera — move it where the UI belongs (or point Adornee at your own Part) and make it fully transparent.")
			.. (bbClick
				and " Clickable: the BillboardGui stays in StarterGui and follows the Part via Adornee, so buttons receive input."
				or " Self-contained: the runtime Script rides inside the BillboardGui — duplicate the Part and every copy keeps its effects. Drag the BillboardGui onto any other Part and the UI goes with it (a Model or Folder shows nothing — Roblox needs a Part or an Attachment).")
	end
	-- _surface: the host is already a SurfaceGui (see wantSurface); here it gets
	-- its canvas and its Part.
	if screen:IsA("SurfaceGui") then
		-- FixedSize in DESIGN px: every pixel of the design maps 1:1 onto the face, and
		-- the text scaler (it reads the root's AbsoluteSize) lands on exactly 1.
		local studs = root:GetAttribute("SFStuds") or root:GetAttribute("FigmaSFStuds") or 8
		local aspect = bp.canvas.h / math.max(1, bp.canvas.w)
		screen.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize
		screen.CanvasSize = Vector2.new(bp.canvas.w, bp.canvas.h)
		screen.Face = Enum.NormalId.Front
		-- Design colours, not scene-lit ones: the same call as _billboard.
		screen.LightInfluence = 0
		screen.AlwaysOnTop = (root:GetAttribute("SFTop") or root:GetAttribute("FigmaSFTop") or 0) >= 1
		local dist = root:GetAttribute("SFDist") or root:GetAttribute("FigmaSFDist") or 0
		if dist > 0 then screen.MaxDistance = dist end
		local anchorName = "Framewisp_" .. code .. "_Surface"
		local anchor = workspace:FindFirstChild(anchorName)
		local reused = anchor ~= nil and anchor:IsA("BasePart")
		if reused then
			-- A re-import keeps the Part where the developer put it; only its height
			-- follows a design whose proportions changed, so the UI never stretches.
			anchor.Size = Vector3.new(anchor.Size.X, anchor.Size.X * aspect, anchor.Size.Z)
		else
			anchor = Instance.new("Part")
			anchor.Name = anchorName
			anchor.Anchored = true
			anchor.CanCollide = false
			anchor.Size = Vector3.new(studs, studs * aspect, 0.2)
			anchor.Color = Color3.fromRGB(28, 28, 34)
			anchor.Material = Enum.Material.SmoothPlastic
			-- In front of the camera, upright, its FRONT face turned toward the viewer.
			local placed = CFrame.new(0, 6, 0)
			local cam = workspace.CurrentCamera
			if cam then
				local eye = cam.CFrame.Position
				local at = eye + cam.CFrame.LookVector * 14
				local flat = Vector3.new(eye.X, at.Y, eye.Z)
				placed = (flat - at).Magnitude > 0.01 and CFrame.lookAt(at, flat) or CFrame.new(at)
			end
			anchor.CFrame = placed
			anchor:SetAttribute("FW_Owned", true)
			anchor.Parent = workspace
		end
		-- Player input reaches a SurfaceGui's buttons through a ray at its Part, so the
		-- Part must be queryable (the same thing the _3d cards rely on).
		anchor.CanQuery = true
		screen.Adornee = anchor
		-- One UI per Part: an earlier import on this Part would render through the new
		-- one. Take it while everything in it is still ours; otherwise say so.
		local stale, kept = 0, 0
		for _, host in ipairs(StarterGui:GetChildren()) do
			if host:IsA("SurfaceGui") and host:GetAttribute("FW_Owned") and host.Adornee == anchor then
				local mine = true
				for _, ch in ipairs(host:GetChildren()) do
					if not ch:GetAttribute("FW_Owned") then mine = false break end
				end
				if mine then
					host:Destroy()
					stale = stale + 1
				else
					kept = kept + 1
				end
			end
		end
		if kept > 0 then
			warn(("[Framewisp] _surface: %d earlier SurfaceGui import(s) on '%s' carry your own scripts, so they were kept. Delete them or point their Adornee elsewhere, or both UIs draw on the same Part."):format(kept, anchor.Name))
		end
		root.AnchorPoint = Vector2.new(0.5, 0.5)
		root.Position = UDim2.fromScale(0.5, 0.5)
		root.Size = UDim2.fromScale(1, 1)
		local asp = root:FindFirstChildWhichIsA("UIAspectRatioConstraint")
		if asp then asp:Destroy() end -- the Part carries the aspect
		placeNote = "Surface: the UI renders on the front face of the Part '" .. anchor.Name .. "' in Workspace"
			.. (reused and (" (existing Part reused" .. (stale > 0 and (", " .. stale .. " older copy replaced") or "") .. ")") or "")
			.. " — move, rotate or resize it (keep its shape) and the UI follows. The SurfaceGui stays in StarterGui, so buttons, hovers and effects work in game."
	end
	stampDesign(screen, root, bp.canvas.w, bp.canvas.h)
	FTBMotionInstaller.Install(screen, root, bp)
	FTBPolishInstaller.Install(screen, root, bp)
	-- Live Sync anchors: FW_Owned marks the whole import as Framewisp-built, FW_Code
	-- ties this ScreenGui back to its source design so a re-import can find and diff it.
	screen:SetAttribute("FW_Owned", true)
	if bp.importPolicy=="keepBoth" then
		screen:SetAttribute("FTB_SourceCode",code)
		screen:SetAttribute("FW_Code",code.."_COPY_"..HttpService:GenerateGUID(false))
	elseif liveRequest then
		screen:SetAttribute("FW_LiveTransfer", code)
	else
		screen:SetAttribute("FW_Code", code)
	end

	-- Repair the tree before runtime discovery, but start network retries only
	-- after commit so a runtime-build error cannot leave detached retry tasks.
	local repaired = repairOrphanStates(root)
	local liveNote = ensureRuntime(screen, root, true, false, (bbGui and not bbClick) and bbGui or nil)
	-- Commit only after the whole managed tree + runtime is valid. A build error
	-- no longer leaves a half-imported ScreenGui in StarterGui.
	screen.Parent = StarterGui
	local note = healthSummary(repaired, retryUnresolvedImages(root))

	-- Editor-side text/stroke scaling (see attachScaler); a LocalScript keeps it
	-- correct in-game at any resolution.
	attachScaler(screen)

	-- Last word on billboard text. Three passes touch these labels (build, the
	-- editor scaler, Live Sync) and any one of them switching TextScaled back off
	-- leaves the design wrong at every distance. Settle it AFTER everyone else.
	if root:FindFirstAncestorWhichIsA("BillboardGui") then
		local labels = {}
		local function seal(d)
			if d:IsA("TextLabel") or d:IsA("TextButton") or d:IsA("TextBox") then
				-- Wrapping first: writing it after would clear TextScaled (see applyProps).
				d.TextWrapped = true
				d.TextScaled = true
				d:SetAttribute("FW_TextScaledMine", true)
				-- TextSize stops at 100 engine-wide and TextScaled obeys that: up close the
				-- box asks for ~145 and the glyphs freeze, which is the "мелкий текст"
				-- report exactly. A UITextSizeConstraint is the only way past the cap.
				local cap = d:FindFirstChild("FW_BBText")
				if not cap then
					cap = Instance.new("UITextSizeConstraint")
					cap.Name = "FW_BBText"
					cap:SetAttribute("FW_Owned", true)
					cap.Parent = d
				end
				cap.MaxTextSize = 1000 -- the documented default ceiling; plain TextScaled stops at 100
				cap.MinTextSize = 1
				labels[#labels + 1] = d
			end
		end
		seal(root)
		for _, d in ipairs(root:GetDescendants()) do seal(d) end
		-- Then hold the line. Something downstream of import has been switching
		-- these back off, so every label keeps a watcher that re-asserts the state and
		-- names the culprit in the Output instead of silently losing the property.
		for _, d in ipairs(labels) do
			local conn
			conn = d:GetPropertyChangedSignal("TextScaled"):Connect(function()
				if not d.Parent then conn:Disconnect() return end
				if d.TextScaled then return end
				d.TextScaled = true
				if not d:GetAttribute("FW_ScaledFought") then
					d:SetAttribute("FW_ScaledFought", true)
					warn(("[Framewisp] %s: something switched TextScaled off after import — put back on."):format(d.Name))
				end
			end)
		end
		-- EXACT 1:1 with Figma, in ONE pass and in design units only.
		-- TextSize is NOT a font size: it is the height of the font's whole-glyph
		-- bounding box, while Figma's number is an em. Solving one against the other
		-- is what rendered every billboard label small. Solve on WIDTH instead — the
		-- design's ink width is exported (FigmaTextW), and the screen path already
		-- sizes text that way. TextScaled picks TextSize = the box height, so the box
		-- height that makes the rendered advance width equal the design's is
		-- 100 * inkW / w100 design px. Everything inside a billboard shares one
		-- scalar, so this ratio holds at every distance, FOV and resolution.
		local canvasW, canvasH = bp.canvas.w, bp.canvas.h
		task.spawn(function()
			local left, fitted = #labels, 0
			for _ = 1, 8 do
				local rootAbs = root.AbsoluteSize
				left = 0
				for _, d in ipairs(labels) do
					if d.Parent and not d:GetAttribute("FW_TextFit") then
						local inkW = d:GetAttribute("FigmaTextW")
						local parent = d.Parent
						local pAbs = parent and parent:IsA("GuiObject") and parent.AbsoluteSize or nil
						if type(inkW) ~= "number" or inkW <= 0 or d.ContentText:find("\n")
							or d.BackgroundTransparency < 1 or not pAbs then
							d:SetAttribute("FW_TextFit", true) -- nothing to solve for
						elseif rootAbs.X < 2 or pAbs.X < 2 or pAbs.Y < 2 then
							left = left + 1 -- layout has not happened yet
						else
							local ok, b = pcall(function()
								local prm = Instance.new("GetTextBoundsParams")
								prm.Text = d.ContentText
								prm.Font = d.FontFace
								prm.Size = 100
								prm.Width = 1e6 -- never wrap: the design is one line
								prm.RichText = d.RichText
								return TextService:GetTextBoundsAsync(prm)
							end)
							if not ok or not b or b.X <= 0 then
								left = left + 1 -- font still loading
							else
								local k = canvasW / math.max(1, rootAbs.X) -- render px -> design px
								local pW, pH = pAbs.X * k, pAbs.Y * k
								local boxH = 100 * inkW / b.X
								-- SLACK IS MANDATORY: TextScaled turns wrapping on and cannot turn
								-- it off, so a box that hugs the ink wraps on a pixel of metric
								-- drift and the fitted size halves.
								local boxW = math.max(d.Size.X.Scale * pW, inkW * 1.08)
								local old, pos = d.Size, d.Position
								local new = UDim2.fromScale(boxW / math.max(1, pW), boxH / math.max(1, pH))
								local ax, ay = d.TextXAlignment, d.TextYAlignment
								local sx = (ax == Enum.TextXAlignment.Left and 1) or (ax == Enum.TextXAlignment.Right and -1) or 0
								local sy = (ay == Enum.TextYAlignment.Top and 1) or (ay == Enum.TextYAlignment.Bottom and -1) or 0
								-- VERTICAL: the box just grew from the design height to a whole line
								-- box (30 -> 87 design px for one keycap letter) and a glyph is NOT
								-- centred in it — Roblox pads this font to 1.82em where its own box
								-- is 1.37em. Place by BASELINE: the exporter measured how far the
								-- ink centre sits above the baseline (FigmaInkC, in em), the rendered
								-- em equals the design font size (the fit matched advance widths),
								-- and the baseline sits at BASE of the line box. TextBaseFrac and
								-- TextNudgeY on the label tune it without a re-convert.
								local inkC = d:GetAttribute("FigmaInkC")
								local emD = d:GetAttribute("FigmaFontSize")
								-- Where Roblox puts the baseline inside the line box is a FONT
								-- constant, and the engine reports it nowhere. 0.74 was measured for
								-- Press Start 2P (b 0.809, less the 0.125 em its glyphs sit above the
								-- baseline, which the exporter's probe reads low) — and applying that
								-- one number to every other font pushed whole labels off their
								-- plaques. A font nobody calibrated gets no guess: its box stays
								-- CENTRED on the design's ink, which is where it sat before any of
								-- this and is right to within a few percent for a normal typeface.
								-- Per-label TextBaseFrac still wins, for tuning without a re-convert.
								local fam = d.FontFace and tostring(d.FontFace.Family) or ""
								local baseF = d:GetAttribute("TextBaseFrac") or FW_BASE_FRAC[fam]
								local nudge = d:GetAttribute("TextNudgeY") or 0
								local yScale, why
								if type(inkC) == "number" and type(emD) == "number" and emD > 0 and type(baseF) == "number" then
									-- Position means whatever the ANCHOR says it means. These labels are
									-- centre-anchored, so a top-edge number written straight into Position
									-- lifted every one of them by half a box — and the fitted box is two
									-- to three times the design's height, which is why the whole design
									-- appeared to jump up. Convert through the anchor, both ways.
									local ay = d.AnchorPoint.Y
									local target = (pos.Y.Scale + (0.5 - ay) * old.Y.Scale) * pH -- the backend anchored this box ON the ink
									local topD = target - (baseF * boxH - inkC * emD) + nudge
									yScale = (topD + ay * boxH) / math.max(1, pH)
									why = ("baseline inkC %.3f em, base %.2f, anchor %.2f"):format(inkC, baseF, ay)
								else
									-- The box grows around its own centre, so a centre-anchored label
									-- does not move at all — and the backend already parked that centre
									-- on the design's ink.
									yScale = pos.Y.Scale + (new.Y.Scale - old.Y.Scale) / 2 * sy
									why = "centred on the design's ink (no calibrated baseline for this font)"
								end
								d.Size = new
								d.Position = UDim2.new(
									pos.X.Scale + (new.X.Scale - old.X.Scale) / 2 * sx, pos.X.Offset,
									yScale, pos.Y.Offset)
								-- the outline is a fraction of the box we just changed
								for _, st in ipairs(d:GetChildren()) do
									if st:IsA("UIStroke") and st:GetAttribute("FW_StrokeScaled") then
										local dsw = st:GetAttribute("FigmaTextStrokeW") or st:GetAttribute("FigmaStrokeW")
										if dsw and dsw > 0 then
											st.Thickness = dsw / math.max(1, math.min(boxW, boxH))
										end
									end
								end
								d:SetAttribute("FW_TextFit", true)
								fitted = fitted + 1
								print(("[Framewisp] fit %q: ink %d px, w100 %.0f -> box %.1fx%.1f, top y %.1f in a %.0fx%.0f parent · %s")
									:format(d.Name, inkW, b.X, boxW, boxH,
										yScale * pH - d.AnchorPoint.Y * boxH, pW, pH, why))
							end
						end
					end
				end
				if left == 0 then break end
				task.wait(0.3)
			end
			if left > 0 then
				warn(("[Framewisp] billboard text: %d label(s) could not be measured — tell support."):format(left))
			else
				print(("[Framewisp] billboard text: %d label(s) fitted to the design size."):format(fitted))
			end
		end)
		print(("[Framewisp] billboard text: %d label(s) set to TextScaled."):format(#labels))
	end

	-- A billboard-on-the-Part import leaves the ScreenGui as a mere script host.
	-- With the runtime embedded in the billboard there is nothing left to host —
	-- litter in StarterGui, drop it. A CLICKABLE billboard is the opposite: the
	-- ScreenGui IS its home (root is a descendant), never drop that one.
	if root:FindFirstAncestorWhichIsA("BillboardGui") and not root:IsDescendantOf(screen)
		and #screen:GetChildren() <= 1 then
		screen:Destroy()
	end
	-- Select the anchor Part the developer actually moves (Adornee points at it in
	-- both billboard modes); a screen import selects its design root as before.
	local bbHost = root.Parent
	if bbHost and bbHost:IsA("BillboardGui") then
		Selection:Set({ bbHost.Adornee or bbHost.Parent or root })
	else
		Selection:Set({ root })
	end
	-- Measurement report → backend, keyed by the import code. What actually
	-- rendered (positions, sizes, text bounds, the solved TextSize) lands next
	-- to the design's own numbers, so support can diff design px against
	-- rendered px from the code alone — no screenshots, no API keys, nothing
	-- for the user to install or click. Deferred so the text scaler settles;
	-- failures are silent, diagnostics must never scare anyone.
	if not liveRequest then
	task.delay(4, function()
		pcall(function()
			local nodes = {}
			local function rec(inst, depth)
				if #nodes >= 1500 or depth > 24 then return end
				if inst:IsA("GuiObject") or inst:IsA("LayerCollector") then
					local e = { n = inst.Name, c = inst.ClassName }
					if inst:IsA("GuiObject") then
						e.ap = { math.floor(inst.AbsolutePosition.X + 0.5), math.floor(inst.AbsolutePosition.Y + 0.5) }
						e.as = { math.floor(inst.AbsoluteSize.X + 0.5), math.floor(inst.AbsoluteSize.Y + 0.5) }
						if inst.Visible == false then e.v = false end
					end
					if inst:IsA("TextLabel") or inst:IsA("TextButton") or inst:IsA("TextBox") then
						e.t = string.sub(inst.Text, 1, 40)
						e.ts = inst.TextSize
						if inst.TextScaled then e.sc = true end
						e.tb = { math.floor(inst.TextBounds.X + 0.5), math.floor(inst.TextBounds.Y + 0.5) }
						e.ink = inst:GetAttribute("FigmaInk")
						e.fs = inst:GetAttribute("FigmaFontSize")
						pcall(function() e.f = inst.FontFace.Family end)
					end
					nodes[#nodes + 1] = e
				end
				for _, ch in ipairs(inst:GetChildren()) do rec(ch, depth + 1) end
			end
			local top = (bbGui and bbGui.Parent) and bbGui or screen
			if not top or not top.Parent then return end
			rec(top, 0)
			-- the bundle stamp: proof of which runtime builds are IN this scene —
			-- "the fix changed nothing" turned out to mean "the fix never loaded"
			local stamps = {}
			local function stamp(host)
				for _, ch in ipairs(host:GetChildren()) do
					local fp = ch:GetAttribute("FW_Parts")
					if fp then stamps[#stamps + 1] = ch.Name .. "=" .. tostring(fp) end
					if ch:IsA("LocalScript") or ch:IsA("Script") then
						local v = ch:GetAttribute("FWv")
						if v then stamps[#stamps + 1] = ch.Name .. ":" .. tostring(v) end
					end
				end
			end
			stamp(screen)
			if bbGui then stamp(bbGui) end
			HttpService:RequestAsync({
				Url = BACKEND_URL .. "/import/" .. code .. "/diag",
				Method = "POST",
				Headers = { ["Content-Type"] = "application/json" },
				Body = HttpService:JSONEncode({ v = 1, build = FW_BUILD, runtimes = table.concat(stamps, " | "), nodes = nodes,
					pendingImages = (function() local n = 0 for i in pairs(unresolvedImages) do if i.Parent and (i == root or i:IsDescendantOf(root)) then n = n + 1 end end return n end)() }),
			})
		end)
	end)
	end
	-- Build stamp: "is the new plugin even loaded?" was guesswork three times over.
	-- The exporter's fingerprint travels in the code, the plugin's build is here —
	-- one glance answers which halves are current.
	if liveRequest then screen:SetAttribute("FW_LiveRev", liveRequest.rev) end
	watchImages(root)
	return true, "Done! Imported into StarterGui. [plugin " .. FW_BUILD .. " · exporter " .. tostring(bp.exporter or "?") .. "]" .. (note ~= "" and (" " .. note) or "")
		.. (placeNote and (" " .. placeNote) or "") .. liveNote .. warningNote .. visibilityNote(root)
end

-- One undo transaction covers the synchronous build/reconcile pass.
local function importByCode(code, liveRequest)
 if FTBImportBusy then return false,"Another FigtoBlox import is active." end
 FTBImportBusy=true
 local history=game:GetService("ChangeHistoryService")
 local recording,payload
 local ran,ok,message=pcall(importByCodeUnsafe,code,liveRequest,function(bp)
  payload=bp
  recording=history:TryBeginRecording("FigtoBlox import", "Import "..tostring(bp.root.name))
  assert(recording,"Studio could not start an undo transaction. Finish the active edit and retry.")
 end)
 local transactionError
 if recording then
  local finished,err=pcall(function()history:FinishRecording(recording,ran and ok and Enum.FinishRecordingOperation.Commit or Enum.FinishRecordingOperation.Cancel)end)
  if not finished then transactionError="Undo transaction failed; inspect the scene before retrying: "..tostring(err) end
 end
 FTBImportBusy=false
 if transactionError then return false,transactionError end
 if not ran then return false,(recording and "Import rolled back: " or "Import stopped: ")..tostring(ok) end
 if not ok and recording then return false,"Import rolled back: "..tostring(message) end
 if ok and payload then pcall(FTBAssets.Record,payload) end
 return ok,message
end
FTBAssets.Setup(plugin,importByCode)

-- ===================================================================== ui

local COL = {
	bg = Color3.fromRGB(22, 22, 27),
	field = Color3.fromRGB(29, 29, 35),
	surface = Color3.fromRGB(38, 38, 46),
	stroke = Color3.fromRGB(57, 57, 68),
	accent = Color3.fromRGB(112, 84, 183),
	accentHover = Color3.fromRGB(128, 99, 202),
	lilac = Color3.fromRGB(196, 181, 229),
	ink = Color3.fromRGB(24, 23, 29),
	text = Color3.fromRGB(237, 237, 242),
	dim = Color3.fromRGB(161, 161, 174),
	ok = Color3.fromRGB(129, 193, 156),
	err = Color3.fromRGB(238, 145, 154),
}

local function corner(inst, r)
	local c = Instance.new("UICorner")
	c.CornerRadius = UDim.new(0, r)
	c.Parent = inst
end
local function stroke(inst, col, th)
	local s = Instance.new("UIStroke")
	s.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
	s.Color = col
	s.Thickness = th or 1
	s.Parent = inst
	return s
end

-- UI helpers share one register: Studio compiles the plugin with full debug info.
local UI = {}
function UI.text(parent, text, size, color, position, dimensions, bold)
	local t = Instance.new("TextLabel")
	t.BackgroundTransparency = 1
	t.BorderSizePixel = 0
	t.Font = bold and Enum.Font.GothamBold or Enum.Font.Gotham
	t.Text = text
	t.TextSize = size
	t.TextColor3 = color
	t.TextXAlignment = Enum.TextXAlignment.Left
	t.TextYAlignment = Enum.TextYAlignment.Center
	t.Position = position or UDim2.new()
	t.Size = dimensions or UDim2.fromScale(1, 1)
	t.Parent = parent
	return t
end
function UI.hover(button, normal, over)
	button.MouseEnter:Connect(function() button.BackgroundColor3 = over end)
	button.MouseLeave:Connect(function() button.BackgroundColor3 = normal end)
end
function UI.heading(parent, text, order, context)
	local heading = Instance.new("Frame")
	heading.Name = "CompactHeading"
	heading.BackgroundTransparency = 1
	heading.BorderSizePixel = 0
	heading.Size = UDim2.new(1, 0, 0, 24)
	heading.LayoutOrder = order
	heading.Parent = parent
	UI.text(heading, text, 16, COL.text, nil, UDim2.new(1, -70, 1, 0), true).Name = "Title"
	local mode = UI.text(heading, context or "", 10.5, COL.dim, UDim2.new(1, -70, 0, 0), UDim2.fromOffset(70, 24))
	mode.Name = "PanelName"
	mode.TextXAlignment = Enum.TextXAlignment.Right
	return heading
end
function UI.option(parent, name, titleText, order, toggle)
	local row = Instance.new("TextButton")
	row.Name = name
	row.Text = ""
	row.TextTransparency = 1
	row.AutoButtonColor = false
	row.BackgroundColor3 = COL.field
	row.BorderSizePixel = 0
	row.Size = UDim2.new(1, 0, 0, 30)
	row.LayoutOrder = order
	row.Parent = parent
	corner(row, 5)
	UI.text(row, titleText, 11.5, COL.text, nil, UDim2.new(0.48, 0, 1, 0)).Name = "Label"
	local value = UI.text(row, "", 11, COL.dim, UDim2.new(1, toggle and -39 or -13, 0, 0), UDim2.new(0.52, toggle and -45 or -18, 1, 0))
	value.Name = "Value"
	value.Font = Enum.Font.GothamMedium
	value.AnchorPoint = Vector2.new(1, 0)
	value.TextXAlignment = Enum.TextXAlignment.Right
	value.TextTruncate = Enum.TextTruncate.AtEnd
	if toggle then
		local track = Instance.new("Frame")
		track.Name = "Switch"
		track.Size = UDim2.fromOffset(28, 16)
		track.Position = UDim2.new(1, 0, 0.5, 0)
		track.AnchorPoint = Vector2.new(1, 0.5)
		track.BorderSizePixel = 0
		track.BackgroundColor3 = COL.stroke
		track.Parent = row
		corner(track, 8)
		local handle = Instance.new("Frame")
		handle.Name = "Handle"
		handle.Size = UDim2.fromOffset(10, 10)
		handle.Position = UDim2.new(0, 3, 0.5, 0)
		handle.AnchorPoint = Vector2.new(0, 0.5)
		handle.BorderSizePixel = 0
		handle.BackgroundColor3 = COL.text
		handle.Parent = track
		corner(handle, 5)
	else
		local arrow = UI.text(row, ">", 11, COL.dim, UDim2.new(1, -8, 0, 0), UDim2.new(0, 8, 1, 0))
		arrow.TextXAlignment = Enum.TextXAlignment.Right
	end
	local line = Instance.new("Frame")
	line.Name = "Separator"
	line.Size = UDim2.new(1, 0, 0, 1)
	line.Position = UDim2.new(0, 0, 1, -1)
	line.BackgroundColor3 = COL.stroke
	line.BackgroundTransparency = 0.65
	line.BorderSizePixel = 0
	line.Parent = row
	UI.hover(row, COL.field, COL.surface)
	-- Both user clicks and programmatic sync changes still update this one
	-- source of truth. Text stays available to the original state handlers.
	row:GetPropertyChangedSignal("Text"):Connect(function() value.Text = row.Text end)
	return row
end
function UI.toggle(row, on)
	local track = row:FindFirstChild("Switch")
	if track then
		track.BackgroundColor3 = on and COL.accent or COL.stroke
		track.Handle.Position = UDim2.new(0, on and 15 or 3, 0.5, 0)
	end
	local value = row:FindFirstChild("Value")
	if value then value.TextColor3 = on and COL.lilac or COL.dim end
end

local toolbar = plugin:CreateToolbar("FigtoBlox")
-- Parentheses keep resolveImage's boolean return out of the toolbar label.
local button = toolbar:CreateButton("FigtoBlox", "Import a Figma design via Local Bridge or JSON — FigtoBlox", (resolveImage(MASCOT_ICON)))
button.ClickableWhenViewportHidden = true

-- Studio remembers size by id. This revision opens with every import option
-- visible, with enough room for the native titlebar and the last-code shortcut.
local widget = plugin:CreateDockWidgetPluginGui(
	"FigtoBloxImport1",
	DockWidgetPluginGuiInfo.new(Enum.InitialDockState.Float, false, false, 340, 460, 280, 280)
)
widget.Title = "FigtoBlox v1.0 — Import"

local bg = Instance.new("Frame")
bg.Size = UDim2.fromScale(1, 1)
bg.BackgroundColor3 = COL.bg
bg.BorderSizePixel = 0
bg.Parent = widget

local content = Instance.new("ScrollingFrame")
content.Name = "ImportContent"
content.Size = UDim2.fromScale(1, 1)
content.BackgroundTransparency = 1
content.BorderSizePixel = 0
content.CanvasSize = UDim2.new()
content.AutomaticCanvasSize = Enum.AutomaticSize.Y
content.ScrollingDirection = Enum.ScrollingDirection.Y
content.ScrollBarThickness = 3
content.ScrollBarImageColor3 = COL.stroke
content.Parent = bg

local pad = Instance.new("UIPadding")
pad.PaddingTop = UDim.new(0, 14)
pad.PaddingBottom = UDim.new(0, 14)
pad.PaddingLeft = UDim.new(0, 14)
pad.PaddingRight = UDim.new(0, 14)
pad.Parent = content

local list = Instance.new("UIListLayout")
list.FillDirection = Enum.FillDirection.Vertical
list.SortOrder = Enum.SortOrder.LayoutOrder
list.HorizontalAlignment = Enum.HorizontalAlignment.Center
list.Padding = UDim.new(0, 7)
list.Parent = content

local function label(text, font, size, col, order, height)
	local l = UI.text(content, text, size, col, nil, UDim2.new(1, 0, 0, height))
	l.Font = font
	l.LayoutOrder = order
	return l
end
UI.heading(content, "FigtoBlox", 0, "Bridge")
UI.inputMode = plugin:GetSetting("fw_inputmode")
if UI.inputMode ~= "code" and UI.inputMode ~= "live" then
	UI.inputMode = type(plugin:GetSetting("fw_livetoken")) == "string" and plugin:GetSetting("fw_liveon") ~= false and "live" or "code"
end
UI.tabs = Instance.new("Frame")
UI.tabs.Name = "InputMode"
UI.tabs.BackgroundColor3 = COL.field
UI.tabs.BorderSizePixel = 0
UI.tabs.Size = UDim2.new(1, 0, 0, 30)
UI.tabs.LayoutOrder = 1
UI.tabs.Parent = content
corner(UI.tabs, 7)
UI.modeButtons = {}
do
	for i, mode in ipairs({ "code", "live" }) do
		local tab = Instance.new("TextButton")
		tab.Name = mode == "live" and "LiveMode" or "CodeMode"
		tab.Text = mode == "live" and "Live from Figma" or "Import code"
		tab.Font = Enum.Font.GothamMedium
		tab.TextSize = 11
		tab.AutoButtonColor = false
		tab.BorderSizePixel = 0
		tab.Position = UDim2.new((i - 1) / 2, 3, 0, 3)
		tab.Size = UDim2.new(0.5, -6, 1, -6)
		tab.Parent = UI.tabs
		corner(tab, 5)
		UI.modeButtons[mode] = tab
		tab.MouseButton1Click:Connect(function() if UI.setMode then UI.setMode(mode) end end)
	end
end
UI.codePanel = Instance.new("Frame")
UI.codePanel.Name = "CodeInputPanel"
UI.codePanel.BackgroundTransparency = 1
UI.codePanel.Size = UDim2.new(1, 0, 0, 42)
UI.codePanel.LayoutOrder = 2
UI.codePanel.Parent = content
UI.livePanel = Instance.new("Frame")
UI.livePanel.Name = "LiveInputPanel"
UI.livePanel.BackgroundColor3 = COL.field
UI.livePanel.BorderSizePixel = 0
UI.livePanel.Size = UDim2.new(1, 0, 0, 96)
UI.livePanel.LayoutOrder = 2
UI.livePanel.Visible = false
UI.livePanel.Parent = content
corner(UI.livePanel, 8)

local box = Instance.new("TextBox")
box.Name = "ImportCode"
box.PlaceholderText = "Code (SHOP01) or Paste JSON"
box.Text = ""
box.ClearTextOnFocus = false
box.Font = Enum.Font.Code
box.TextSize = 15
box.TextXAlignment = Enum.TextXAlignment.Left
box.TextColor3 = COL.text
box.PlaceholderColor3 = COL.dim
box.BackgroundColor3 = COL.field
box.BorderSizePixel = 0
box.Size = UDim2.new(1, 0, 0, 42)
box.LayoutOrder = 2
box.Parent = UI.codePanel
corner(box, 8)
local boxStroke = stroke(box, COL.stroke, 1)
local boxPad = Instance.new("UIPadding")
boxPad.PaddingLeft = UDim.new(0, 12)
boxPad.PaddingRight = UDim.new(0, 12)
boxPad.Parent = box
box.Focused:Connect(function() boxStroke.Color = COL.lilac end)
box.FocusLost:Connect(function() boxStroke.Color = COL.stroke end)

-- The familiar four settings stay visible before Import. One quiet surface
-- groups them; the right-hand values and switches carry their current state.
UI.settings = Instance.new("Frame")
UI.settings.Name = "ImportSettings"
UI.settings.BackgroundColor3 = COL.field
UI.settings.BorderSizePixel = 0
UI.settings.Size = UDim2.new(1, 0, 0, 128)
UI.settings.LayoutOrder = 3
UI.settings.Parent = content
corner(UI.settings, 8)
do
	local inset = Instance.new("UIPadding")
	inset.PaddingTop = UDim.new(0, 4)
	inset.PaddingBottom = UDim.new(0, 4)
	inset.PaddingLeft = UDim.new(0, 12)
	inset.PaddingRight = UDim.new(0, 12)
	inset.Parent = UI.settings
	local layout = Instance.new("UIListLayout")
	layout.Padding = UDim.new(0, 0)
	layout.SortOrder = Enum.SortOrder.LayoutOrder
	layout.Parent = UI.settings
end

local saved = plugin:GetSetting("fw_placement")
if saved == "full" or saved == "fit" then placementMode = saved end
local modeBtn = UI.option(UI.settings, "Placement", "Placement", 1, false)
local function modeLabel()
	return placementMode == "full" and "Exact artboard" or "Fit & centre"
end
modeBtn.Text = modeLabel()
modeBtn.MouseButton1Click:Connect(function()
	placementMode = (placementMode == "full") and "fit" or "full"
	plugin:SetSetting("fw_placement", placementMode)
	modeBtn.Text = modeLabel()
end)

local savedSync = plugin:GetSetting("fw_sync")
if savedSync == false then syncMode = false end
local syncBtn = UI.option(UI.settings, "LiveSync", "Live Sync", 2, true)
local function syncLabel()
	UI.toggle(syncBtn, syncMode)
	return syncMode and "On" or "Off"
end
syncBtn.Text = syncLabel()
syncBtn.MouseButton1Click:Connect(function()
	syncMode = not syncMode
	plugin:SetSetting("fw_sync", syncMode)
	syncBtn.Text = syncLabel()
	if UI.syncSettingsChanged then UI.syncSettingsChanged() end
end)

local autoSyncOn = plugin:GetSetting("fw_autosync") ~= false
local lastSyncCode = plugin:GetSetting("fw_lastcode")
local importBusy = false
if type(lastSyncCode) ~= "string" or lastSyncCode == "" then lastSyncCode = nil end
local autoBtn = UI.option(UI.settings, "AutoSync", "Auto-sync", 3, true)
local function autoLabel()
	UI.toggle(autoBtn, autoSyncOn)
	if autoSyncOn and lastSyncCode and UI.inputMode == "code" then return lastSyncCode end
	return autoSyncOn and "On" or "Off"
end
autoBtn.Text = autoLabel()

do
	local bundleMode = plugin:GetSetting("fw_bundle") == true
	local row = Instance.new("TextButton")
	row.Name = "BundleScripts"
	row.Text = ""
	row.AutoButtonColor = false
	row.BackgroundTransparency = 1
	row.Size = UDim2.new(1, 0, 0, 30)
	row.LayoutOrder = 4
	row.Parent = UI.settings
	local check = Instance.new("Frame")
	check.Size = UDim2.fromOffset(18, 18)
	check.Position = UDim2.new(0, 0, 0.5, 0)
	check.AnchorPoint = Vector2.new(0, 0.5)
	check.BorderSizePixel = 0
	check.Parent = row
	corner(check, 4)
	stroke(check, COL.stroke, 1)
	local tick = UI.text(check, "✓", 12, COL.text)
	tick.TextXAlignment = Enum.TextXAlignment.Center
	local text = UI.text(row, "Bake into one script", 11.5, COL.dim, UDim2.fromOffset(28, 0), UDim2.new(1, -28, 1, 0))
	local function paint()
		check.BackgroundColor3 = bundleMode and COL.accent or COL.surface
		tick.Visible = bundleMode
		text.TextColor3 = bundleMode and COL.text or COL.dim
	end
	paint()
	row.MouseButton1Click:Connect(function()
		bundleMode = not bundleMode
		plugin:SetSetting("fw_bundle", bundleMode)
		paint()
	end)
end

local btn = Instance.new("TextButton")
btn.Name = "ImportAction"
btn.Text = "Import to Studio"
btn.Font = Enum.Font.GothamBold
btn.TextSize = 13
btn.AutoButtonColor = false
btn.TextColor3 = COL.text
btn.BackgroundColor3 = COL.accent
btn.BorderSizePixel = 0
btn.Size = UDim2.new(1, 0, 0, 40)
btn.LayoutOrder = 4
btn.Parent = content
corner(btn, 8)
UI.hover(btn, COL.accent, COL.accentHover)

UI.utility = Instance.new("Frame")
UI.utility.Name = "UtilityActions"
UI.utility.BackgroundTransparency = 1
UI.utility.Size = UDim2.new(1, 0, 0, 26)
UI.utility.LayoutOrder = 7
UI.utility.Parent = content
local retryImagesBtn = Instance.new("TextButton")
retryImagesBtn.Name = "RetryImages"
retryImagesBtn.Text = "Retry unresolved images"
retryImagesBtn.Font = Enum.Font.Gotham
retryImagesBtn.TextSize = 10.5
retryImagesBtn.AutoButtonColor = false
retryImagesBtn.TextColor3 = COL.dim
retryImagesBtn.BackgroundColor3 = COL.field
retryImagesBtn.BorderSizePixel = 0
retryImagesBtn.Size = UDim2.new(1, -54, 1, 0)
retryImagesBtn.Parent = UI.utility
corner(retryImagesBtn, 6)
UI.hover(retryImagesBtn, COL.field, COL.surface)

local status = Instance.new("TextLabel")
status.Name = "ImportStatus"
status.Text = ""
status.Visible = false
status.Font = Enum.Font.Gotham
status.TextSize = 11
status.TextWrapped = true
status.TextColor3 = COL.dim
status.BackgroundTransparency = 1
status.Size = UDim2.new(1, 0, 0, 20)
status.AutomaticSize = Enum.AutomaticSize.Y
status.LayoutOrder = 5
status.TextXAlignment = Enum.TextXAlignment.Left
status.TextYAlignment = Enum.TextYAlignment.Top
status.Parent = content
status:GetPropertyChangedSignal("Text"):Connect(function() status.Visible = status.Text ~= "" end)

do
	local help = label("Placement: Exact uses your artboard; Fit centres a popup.\nLive Sync updates an import and keeps your scripts.\nAuto-sync watches the last code for Figma changes.\nBake combines the generated scripts into one.", Enum.Font.Gotham, 10.5, COL.dim, 8, 0)
	help.Name = "SettingsHelp"
	help.TextWrapped = true
	help.TextYAlignment = Enum.TextYAlignment.Top
	help.AutomaticSize = Enum.AutomaticSize.Y
	help.Visible = false
	local more = Instance.new("TextButton")
	more.Name = "HelpAction"
	more.Text = "Help"
	more.Font = Enum.Font.Gotham
	more.TextSize = 10.5
	more.TextColor3 = COL.dim
	more.AutoButtonColor = false
	more.BackgroundColor3 = COL.field
	more.BorderSizePixel = 0
	more.AnchorPoint = Vector2.new(1, 0)
	more.Position = UDim2.fromScale(1, 0)
	more.Size = UDim2.new(0, 47, 1, 0)
	more.Parent = UI.utility
	corner(more, 6)
	UI.hover(more, COL.field, COL.surface)
	more.MouseButton1Click:Connect(function()
		help.Visible = not help.Visible
		more.Text = help.Visible and "Close" or "Help"
	end)
	local recent
	local recall = Instance.new("TextButton")
	recall.Name = "RecentCode"
	UI.recall = recall
	recall.Font = Enum.Font.Gotham
	recall.TextSize = 10
	recall.TextColor3 = COL.dim
	recall.TextXAlignment = Enum.TextXAlignment.Left
	recall.BackgroundTransparency = 1
	recall.Size = UDim2.new(1, 0, 0, 18)
	recall.LayoutOrder = 9
	recall.Parent = content
	function UI.rememberCode(code)
		recent = (type(code) == "string" and code:match("^[A-Z0-9]+$") and #code == 6) and code or nil
		recall.Visible = recent ~= nil and UI.inputMode == "code"
		recall.Text = recent and ("Last import  " .. recent .. "   ·   Use code") or ""
	end
	UI.rememberCode(plugin:GetSetting("fw_lastcode"))
	recall.MouseButton1Click:Connect(function()
		if recent and UI.inputMode == "code" then box.Text = recent; box:CaptureFocus() end
	end)
end

retryImagesBtn.MouseButton1Click:Connect(function()
	local found, remaining, roots = 0, 0, 0
	for _, sg in ipairs(StarterGui:GetChildren()) do
		if (sg:IsA("ScreenGui") or sg:IsA("SurfaceGui")) and (sg:GetAttribute("FW_Owned") or sg:GetAttribute("BB_DesignH")) then
			local root = findManagedRoot(sg)
			if root then
				roots = roots + 1
				local before, left = retryUnresolvedImages(root, true)
				found = found + (before or 0)
				remaining = remaining + (left or 0)
			end
		end
	end
	if roots == 0 then
		status.TextColor3 = COL.dim
		status.Text = "No Framewisp UI was found in StarterGui."
	elseif found == 0 then
		status.TextColor3 = COL.ok
		status.Text = "All Framewisp images are already resolved."
	elseif remaining == 0 then
		status.TextColor3 = COL.ok
		status.Text = ("Resolved %d image(s)."):format(found)
	else
		status.TextColor3 = COL.dim
		status.Text = ("Retried %d image(s); %d still processing. Automatic retries continue in the background."):format(found, remaining)
	end
end)

-- ================================================================== auto-sync poll
-- One watcher at a time: bumping the generation retires any previous loop (toggle
-- flips, re-imports, new codes) without having to hunt down its thread.
local autoGen = 0

-- Settings are GLOBAL per user across every place. Only watch a code when THIS place
-- actually contains its import (FW_Code ScreenGui) — otherwise opening another
-- project would auto-build the synced GUI into the wrong game.
local function placeHasTarget()
	if not lastSyncCode then
		return false
	end
	for _, sg in ipairs(StarterGui:GetChildren()) do
		if (sg:IsA("ScreenGui") or sg:IsA("SurfaceGui")) and sg:GetAttribute("FW_Code") == lastSyncCode then
			return true
		end
	end
	return false
end

local function startAutoSync()
	autoGen = autoGen + 1
	local myGen = autoGen
	local code = lastSyncCode
	if not (UI.inputMode == "code" and autoSyncOn and syncMode and code) then return end
	task.spawn(function()
		-- Baseline on the rev we actually IMPORTED (persisted across restarts), so a
		-- push made while Studio was closed still lands on the first poll instead of
		-- being swallowed as "current".
		local lastRev = lastImportRev or tonumber(plugin:GetSetting("fw_lastrev"))
		local interval = 5
		-- A single 404 is NOT proof the code expired — the meta key can lag KV
		-- propagation right after a convert. Only give up after several in a row.
		local miss404 = 0
		while UI.inputMode == "code" and autoSyncOn and syncMode and myGen == autoGen do
			local ok, res = pcall(function()
				return HttpService:RequestAsync({ Url = BACKEND_URL .. "/import/" .. code .. "/version", Method = "GET" })
			end)
			if myGen ~= autoGen or UI.inputMode ~= "code" or not (autoSyncOn and syncMode) then break end
			if ok and res.Success then
				miss404 = 0 -- a 200 proves the code is alive; clear the miss streak
				local ok2, data = pcall(function()
					return HttpService:JSONDecode(res.Body)
				end)
				if ok2 and type(data) == "table" and type(data.rev) == "number" then
					-- The server sets the pace (3 s right after a push, 10 s for a code at
					-- rest): every poll is a billed request. An older server says nothing: 5 s.
					local pace = (type(data.pollMs) == "number" and data.pollMs >= 1000 and data.pollMs <= 60000) and data.pollMs / 1000 or 5
					if lastRev == nil then
						-- No known import rev (legacy import): current rev becomes the baseline.
						lastRev = data.rev
						interval = pace
					elseif data.rev ~= lastRev then
						if importBusy then
							-- A manual import (or the previous watcher pass) is still yielding.
							-- Keep the old baseline so this revision is retried next poll.
							interval = 2
						else
							status.TextColor3 = COL.dim
							status.Text = "Auto-sync: updating from Figma…"
							importBusy = true
							local ran, ok3, msg = pcall(importByCode, code)
							importBusy = false
							if myGen ~= autoGen then break end
							if ran and ok3 then
							-- Commit ONLY after success, and commit what was ACTUALLY
							-- imported (the body's own rev), not the poll's rev: a stale
							-- cache can serve a pre-push body under a bumped rev, and
							-- baselining on the poll's rev would drop that edit forever.
							-- With the body rev the next tick sees the gap and retries.
							lastRev = lastImportRev or data.rev
							plugin:SetSetting("fw_lastrev", lastRev)
							interval = pace
							status.TextColor3 = COL.ok
							status.Text = "Auto-sync " .. os.date("%H:%M:%S") .. " — " .. tostring(msg)
							else
								interval = math.min(math.max(interval, 5) * 2, 60) -- retry with backoff
								status.TextColor3 = COL.err
								status.Text = "Auto-sync error: " .. tostring(ran and msg or ok3)
							end
						end
					else
						interval = pace
					end
				end
			elseif ok and res.StatusCode == 404 then
				miss404 = miss404 + 1
				if miss404 >= 3 then
					-- Code genuinely gone (24h TTL). Stop cleanly and say what to do next.
					autoSyncOn = false
					plugin:SetSetting("fw_autosync", false)
					autoBtn.Text = autoLabel()
					status.TextColor3 = COL.err
					status.Text = "Auto-sync stopped: the code expired (24h). Convert in Figma again and import the new code (Figma may already show it)."
					break
				else
					-- Likely a transient propagation gap on a still-valid code — back
					-- off and keep watching instead of giving up on the first miss.
					interval = math.min(math.max(interval, 5) * 2, 60)
					status.TextColor3 = COL.dim
					status.Text = "Auto-sync: reconnecting…"
				end
			else
				-- Transport hiccup / rate limit: back off, keep watching.
				interval = math.min(interval * 2, 60)
			end
			task.wait(interval)
		end
	end)
end

autoBtn.MouseButton1Click:Connect(function()
	autoSyncOn = not autoSyncOn
	plugin:SetSetting("fw_autosync", autoSyncOn)
	autoBtn.Text = autoLabel()
	if UI.syncSettingsChanged then UI.syncSettingsChanged() end
end)
-- Resume watching across Studio restarts — but only in the place that actually
-- contains this import (see placeHasTarget).
if UI.inputMode == "code" and autoSyncOn and syncMode and lastSyncCode then
	if placeHasTarget() then
		startAutoSync()
	else
		status.TextColor3 = COL.dim
		status.Text = "Auto-sync paused — this place doesn't contain " .. lastSyncCode .. ". Import it here to resume."
	end
end

-- ================================================================ Studio → Figma
-- The selected UI as it renders right now: every box in viewport pixels (Scale and
-- Offset already resolved by the engine, layouts and scrolling already applied),
-- with its paint, corners, outline, gradient, text and pictures. Figma rebuilds it
-- on a 1920×1080 canvas. Pictures travel as pixels only when Studio may read them
-- (EditableImage: images this account owns); the rest go as ids, and Figma takes
-- the public ones from Roblox (rbx-picture on the backend).
local StudioCapture = {}
do
	local AssetService = game:GetService("AssetService")
	local MAX_SIDE = 768 -- a picture's longer side on the wire
	local PIXEL_BUDGET = 3000000 -- all pictures of one capture together
	local B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
	local b64map = {}
	for i = 1, 64 do b64map[i - 1] = string.byte(B64, i) end

	local function base64(buf)
		local ok, out = pcall(function()
			local enc = game:GetService("EncodingService")
			return buffer.tostring(enc:Base64Encode(buf))
		end)
		if ok and type(out) == "string" then return out end
		local n = buffer.len(buf)
		local res = buffer.create(math.ceil(n / 3) * 4)
		local o = 0
		for i = 0, n - 1, 3 do
			local a = buffer.readu8(buf, i)
			local b = i + 1 < n and buffer.readu8(buf, i + 1) or 0
			local c = i + 2 < n and buffer.readu8(buf, i + 2) or 0
			local v = a * 65536 + b * 256 + c
			buffer.writeu8(res, o, b64map[bit32.rshift(v, 18) % 64])
			buffer.writeu8(res, o + 1, b64map[bit32.rshift(v, 12) % 64])
			buffer.writeu8(res, o + 2, i + 1 < n and b64map[bit32.rshift(v, 6) % 64] or 61)
			buffer.writeu8(res, o + 3, i + 2 < n and b64map[v % 64] or 61)
			o = o + 4
		end
		return buffer.tostring(res)
	end
	StudioCapture.base64 = base64

	local function round(v) return math.floor(v * 100 + 0.5) / 100 end
	local function c3(c) return { math.floor(c.R * 255 + 0.5), math.floor(c.G * 255 + 0.5), math.floor(c.B * 255 + 0.5) } end
	local function isWhite(c) return c.R > 0.999 and c.G > 0.999 and c.B > 0.999 end

	-- Pixels of one picture, RGBA, at most MAX_SIDE on the longer side.
	local function readPixels(id, budget)
		local num = tostring(id):match("^rbxassetid://(%d+)$") or tostring(id):match("[?&]id=(%d+)")
		if not num then return { err = "not_asset" } end
		local okI, img = pcall(function()
			local okC, content = pcall(function() return Content.fromUri("rbxassetid://" .. num) end)
			if okC and content ~= nil then return AssetService:CreateEditableImageAsync(content) end
			return AssetService:CreateEditableImageAsync("rbxassetid://" .. num)
		end)
		if not okI or not img then return { err = "no_access" } end
		local size = img.Size
		local w, h = math.floor(size.X), math.floor(size.Y)
		local okP, buf = pcall(function() return img:ReadPixelsBuffer(Vector2.zero, size) end)
		pcall(function() img:Destroy() end)
		if not okP or not buf or w < 1 or h < 1 then return { err = "no_access" } end
		local step = math.max(1, math.ceil(math.max(w, h) / MAX_SIDE))
		local ow, oh = math.max(1, math.floor(w / step)), math.max(1, math.floor(h / step))
		if ow * oh > budget.left then
			-- shrink further rather than drop: a softer picture beats a placeholder
			local k = math.sqrt(math.max(budget.left, 1) / (ow * oh))
			if k < 0.25 then return { err = "budget", w = w, h = h } end
			step = math.max(step, math.ceil(math.max(w, h) / math.max(1, math.floor(math.max(ow, oh) * k))))
			ow, oh = math.max(1, math.floor(w / step)), math.max(1, math.floor(h / step))
		end
		budget.left = budget.left - ow * oh
		if step > 1 then
			local small = buffer.create(ow * oh * 4)
			for y = 0, oh - 1 do
				local sy = y * step
				for x = 0, ow - 1 do
					buffer.writeu32(small, (y * ow + x) * 4, buffer.readu32(buf, (sy * w + x * step) * 4))
				end
			end
			buf = small
		end
		return { w = ow, h = oh, sw = w, sh = h, rgba = base64(buf) }
	end

	-- Where Studio breaks a label's lines, and the size TextScaled picked: Figma
	-- wraps with its own metrics and cannot know either. Advance widths grow
	-- linearly with size, so each word is measured once per face at size 100 and
	-- the rest is arithmetic (greedy at spaces, like Roblox).
	local TextService = game:GetService("TextService")
	local function unitWidth(ctx, face, fk, str)
		local key = fk .. "\0" .. str
		local v = ctx.widths[key]
		if v == nil then
			v = false
			if ctx.measures < 800 then
				ctx.measures = ctx.measures + 1
				local ok, b = pcall(function()
					local prm = Instance.new("GetTextBoundsParams")
					prm.Text = str
					prm.Font = face
					prm.Size = 100
					prm.Width = 1e6
					return TextService:GetTextBoundsAsync(prm)
				end)
				if ok and b and b.X > 0 then v = b.X / 100 end
			end
			ctx.widths[key] = v
		end
		return v or nil
	end
	-- lines (and the widest one, per unit of size) at wrapW per unit of size; nil wrapW = no wrapping
	local function breakLines(ctx, face, fk, text, wrapW)
		local out, widest, sp = {}, 0, nil
		for para in (text .. "\n"):gmatch("(.-)\n") do
			local line, lw = nil, 0
			for word in para:gmatch("%S+") do
				local ww = unitWidth(ctx, face, fk, word)
				if not ww then return nil end
				if line then
					if not sp then
						local a2, a1 = unitWidth(ctx, face, fk, "a a"), unitWidth(ctx, face, fk, "aa")
						sp = (a2 and a1) and math.max(0, a2 - a1) or 0.25
					end
					if wrapW and lw + sp + ww > wrapW then
						out[#out + 1] = line
						widest = math.max(widest, lw)
						line, lw = word, ww
					else
						line, lw = line .. " " .. word, lw + sp + ww
					end
				else
					line, lw = word, ww
				end
			end
			out[#out + 1] = line or ""
			widest = math.max(widest, lw)
		end
		return out, widest
	end
	-- the largest whole size (at most 100) whose lines fit the box, as TextScaled does
	local function scaledSize(ctx, face, fk, text, bw, bh, wrap, lh)
		local function fits(sz)
			local lines, widest = breakLines(ctx, face, fk, text, wrap and bw / sz or nil)
			if not lines then return nil end
			return widest * sz <= bw + 0.5 and #lines * sz * lh <= bh + 0.5
		end
		local first = fits(1)
		if first == nil then return nil end
		if not first then return 1 end
		local lo, hi = 1, 100
		if fits(hi) then return hi end
		while hi - lo > 1 do
			local mid = math.floor((lo + hi) / 2)
			local ok = fits(mid)
			if ok == nil then return nil end
			if ok then lo = mid else hi = mid end
		end
		return lo
	end

	local function textOf(g)
		if g:IsA("TextBox") then
			if g.Text ~= "" then return g.ContentText ~= "" and g.ContentText or g.Text, false end
			return g.PlaceholderText, true
		end
		return g.ContentText ~= "" and g.ContentText or g.Text, false
	end

	local function sequence(seq, f)
		local out = {}
		for _, k in ipairs(seq.Keypoints) do out[#out + 1] = f(k) end
		return out
	end

	-- children GuiObjects in the order Roblox draws them: ZIndex, then child order.
	-- Framewisp's own helpers (a hover shade, a pending-image placeholder) and anything
	-- not saved with the place are not part of the design.
	local function drawOrder(parent)
		local list, i = {}, 0
		for _, ch in ipairs(parent:GetChildren()) do
			if ch:IsA("GuiObject") and not HELPER_NAMES[ch.Name] and ch.Archivable ~= false then
				i = i + 1
				list[#list + 1] = { g = ch, z = ch.ZIndex, i = i }
			end
		end
		table.sort(list, function(a, b) if a.z ~= b.z then return a.z < b.z end return a.i < b.i end)
		return list
	end

	local function node(g, scale, ctx)
		ctx.count = ctx.count + 1
		if ctx.count > 4000 then ctx.truncated = true return nil end
		for _, ch in ipairs(g:GetChildren()) do
			if ch:IsA("UIScale") then scale = scale * ch.Scale end
		end
		local ap, as = g.AbsolutePosition, g.AbsoluteSize
		local e = { c = g.ClassName, n = g.Name, x = round(ap.X), y = round(ap.Y), w = round(as.X), h = round(as.Y) }
		if g.Rotation ~= 0 then e.r = g.Rotation end
		if not g.Visible then e.v = false end
		if g.ClipsDescendants or g:IsA("ScrollingFrame") or g:IsA("CanvasGroup") then e.clip = true end
		if g.BackgroundTransparency < 1 then e.bg = c3(g.BackgroundColor3); e.ba = round(1 - g.BackgroundTransparency) end
		if g:IsA("CanvasGroup") and g.GroupTransparency > 0 then e.op = round(1 - g.GroupTransparency) end
		local isText = g:IsA("TextLabel") or g:IsA("TextButton") or g:IsA("TextBox")
		for _, ch in ipairs(g:GetChildren()) do
			if ch:IsA("UICorner") then
				local short = math.min(as.X, as.Y)
				e.cr = round(math.min(short / 2, ch.CornerRadius.Scale * short + ch.CornerRadius.Offset * scale))
			elseif ch:IsA("UIStroke") and ch.Enabled ~= false then
				local t = ch.Thickness
				local okM, mode = pcall(function() return ch.StrokeSizingMode end)
				if okM and mode == Enum.StrokeSizingMode.ScaledSize then t = t * math.min(as.X, as.Y) else t = t * scale end
				local pos = "center"
				local okP, p = pcall(function() return ch.BorderStrokePosition end)
				if okP and p then pos = (p.Name == "Inner" and "in") or (p.Name == "Outer" and "out") or "center" end
				local contextual = isText and ch.ApplyStrokeMode == Enum.ApplyStrokeMode.Contextual
				local s = { c = c3(ch.Color), a = round(1 - ch.Transparency), t = round(t), p = pos }
				local sg = ch:FindFirstChildOfClass("UIGradient")
				if sg and sg.Enabled then s.gc = c3(sg.Color.Keypoints[1].Value) end
				if contextual then e.ts = s else e.st = s end
			elseif ch:IsA("UIPadding") then
				local l, t = ch.PaddingLeft, ch.PaddingTop
				local r, b = ch.PaddingRight, ch.PaddingBottom
				local pad = { round(l.Scale * as.X + l.Offset * scale), round(t.Scale * as.Y + t.Offset * scale),
					round(r.Scale * as.X + r.Offset * scale), round(b.Scale * as.Y + b.Offset * scale) }
				if pad[1] ~= 0 or pad[2] ~= 0 or pad[3] ~= 0 or pad[4] ~= 0 then e.pad = pad end
			elseif ch:IsA("UIGradient") and ch.Enabled then
				e.gr = {
					k = sequence(ch.Color, function(k) local c = c3(k.Value) return { round(k.Time), c[1], c[2], c[3] } end),
					a = sequence(ch.Transparency, function(k) return { round(k.Time), round(1 - k.Value) } end),
					rot = ch.Rotation, off = { round(ch.Offset.X), round(ch.Offset.Y) },
				}
			end
		end
		if isText then
			local s, placeholder = textOf(g)
			if s ~= "" then
				local f = g.FontFace
				local tb = g.TextBounds
				e.tx = {
					s = s, f = tostring(f.Family), wt = f.Weight.Name, it = f.Style == Enum.FontStyle.Italic or nil,
					sz = round(g.TextSize * scale), sc = g.TextScaled or nil,
					tb = { round(tb.X * scale), round(tb.Y * scale) },
					c = c3(placeholder and g.PlaceholderColor3 or g.TextColor3), a = round(1 - g.TextTransparency),
					ax = g.TextXAlignment.Name, ay = g.TextYAlignment.Name,
					wrap = g.TextWrapped or nil, lh = g.LineHeight ~= 1 and g.LineHeight or nil,
				}
				if not e.ts and g.TextStrokeTransparency < 1 then
					e.ts = { c = c3(g.TextStrokeColor3), a = round(1 - g.TextStrokeTransparency), t = round(scale), p = "out" }
				end
				local pad = e.pad or { 0, 0, 0, 0 }
				local bw, bh = (as.X - pad[1] - pad[3]) / scale, (as.Y - pad[2] - pad[4]) / scale
				local fk = tostring(f.Family) .. "|" .. tostring(f.Weight.Name) .. "|" .. tostring(f.Style and f.Style.Name)
				local lh = g.LineHeight > 0 and g.LineHeight or 1
				local size = g.TextSize
				if g.TextScaled then size = scaledSize(ctx, f, fk, s, bw, bh, g.TextWrapped, lh) end
				if size then
					e.tx.rs = round(size * scale)
					if g.TextWrapped or s:find("\n") then
						local lines = breakLines(ctx, f, fk, s, g.TextWrapped and bw / size or nil)
						if lines and #lines > 1 then e.tx.lines = lines end
					end
				end
			end
		end
		if (g:IsA("ImageLabel") or g:IsA("ImageButton")) and g.Image ~= "" then
			local im = { id = g.Image, a = round(1 - g.ImageTransparency), sc = g.ScaleType.Name }
			local okR, px = pcall(function() return g.ResampleMode == Enum.ResamplerMode.Pixelated end)
			if okR and px then im.px = true end -- pixel art: hard edges
			if not isWhite(g.ImageColor3) then im.col = c3(g.ImageColor3) end
			if g.ImageRectSize.X > 0 and g.ImageRectSize.Y > 0 then
				im.rect = { g.ImageRectOffset.X, g.ImageRectOffset.Y, g.ImageRectSize.X, g.ImageRectSize.Y }
			end
			if g.ScaleType == Enum.ScaleType.Slice then
				local r = g.SliceCenter
				im.slice = { r.Min.X, r.Min.Y, r.Max.X, r.Max.Y, g.SliceScale }
			elseif g.ScaleType == Enum.ScaleType.Tile then
				im.tile = { round(g.TileSize.X.Scale * as.X + g.TileSize.X.Offset), round(g.TileSize.Y.Scale * as.Y + g.TileSize.Y.Offset) }
			end
			e.im = im
			if not ctx.images[g.Image] then ctx.images[g.Image] = readPixels(g.Image, ctx.budget) end
		end
		if g:IsA("ScrollingFrame") then e.scroll = { round(g.CanvasPosition.X), round(g.CanvasPosition.Y) } end
		local kids = {}
		for _, item in ipairs(drawOrder(g)) do
			local k = node(item.g, scale, ctx)
			if k then kids[#kids + 1] = k end
		end
		if #kids > 0 then e.k = kids end
		return e
	end

	-- what the person picked: a GuiObject, or a whole ScreenGui / SurfaceGui / BillboardGui
	function StudioCapture.pick(selection)
		for _, s in ipairs(selection) do
			if s:IsA("GuiObject") or s:IsA("LayerCollector") then return s end
		end
		return nil
	end

	function StudioCapture.capture(target)
		local ctx = { count = 0, images = {}, budget = { left = PIXEL_BUDGET }, widths = {}, measures = 0 }
		local cam = workspace.CurrentCamera
		local vp = cam and cam.ViewportSize or Vector2.new(1920, 1080)
		local root
		if target:IsA("LayerCollector") then
			local size = target:IsA("ScreenGui") and target.AbsoluteSize or (target.AbsoluteSize or vp)
			if target:IsA("ScreenGui") then vp = size end
			root = { c = target.ClassName, n = target.Name, x = 0, y = 0, w = round(size.X), h = round(size.Y), screen = true }
			local kids = {}
			for _, item in ipairs(drawOrder(target)) do
				local k = node(item.g, 1, ctx)
				if k then kids[#kids + 1] = k end
			end
			if #kids > 0 then root.k = kids end
		else
			local screen = target:FindFirstAncestorWhichIsA("ScreenGui")
			if screen then vp = screen.AbsoluteSize end
			local scale = 1
			local p = target.Parent
			while p and not p:IsA("LayerCollector") do
				for _, ch in ipairs(p:GetChildren()) do if ch:IsA("UIScale") then scale = scale * ch.Scale end end
				p = p.Parent
			end
			root = node(target, scale, ctx)
		end
		local images, readable, missing = {}, 0, 0
		for id, px in pairs(ctx.images) do
			images[id] = px
			if px.rgba then readable = readable + 1 else missing = missing + 1 end
		end
		return {
			v = 1, source = "studio", name = target.Name, viewport = { w = round(vp.X), h = round(vp.Y) },
			root = root, images = images, nodes = ctx.count, truncated = ctx.truncated or nil,
		}, { readable = readable, missing = missing, nodes = ctx.count }
	end
end

-- ================================================================ Live delivery
-- The link persists across modes; only an open Live tab in Edit mode receives.
-- The scoped controller avoids adding permanent main-chunk Luau registers.
do
local liveTok = plugin:GetSetting("fw_livetoken")
if type(liveTok) ~= "string" or not liveTok:match("^%x+$") then liveTok = "f1670b10000000000000000000000000" end
local liveOn = liveTok ~= nil and plugin:GetSetting("fw_liveon") ~= false
local liveSeq, liveGen = 0, 0
local receiverId = HttpService:GenerateGUID(false):gsub("[^A-Za-z0-9_-]", "")
local EditRun = game:GetService("RunService")
local dirty, serverReady, pendingAck, lastFailure, pairBusy = true, false, nil, nil, false
local presenceAt = -math.huge
local panel = UI.livePanel
local title = UI.text(panel, "Live from Figma", 11.5, COL.text, UDim2.fromOffset(12, 8), UDim2.new(1, -116, 0, 16), true)
title.Name = "LiveTitle"
local state = UI.text(panel, "", 10.5, COL.dim, UDim2.new(1, -110, 0, 8), UDim2.fromOffset(98, 16))
state.Name = "LiveState"
state.TextXAlignment = Enum.TextXAlignment.Right
local help = UI.text(panel, "", 10.5, COL.dim, UDim2.fromOffset(12, 29), UDim2.new(1, -24, 0, 30))
help.Name = "LiveHelp"
help.TextWrapped = true
help.TextYAlignment = Enum.TextYAlignment.Top
local pair = Instance.new("TextBox")
pair.Name = "LivePairCode"
pair.PlaceholderText = "L-XXXXXX"
pair.Text = ""
pair.ClearTextOnFocus = false
pair.Font = Enum.Font.Code
pair.TextSize = 15
pair.TextColor3 = COL.text
pair.PlaceholderColor3 = COL.dim
pair.BackgroundColor3 = COL.bg
pair.BorderSizePixel = 0
pair.Position = UDim2.fromOffset(12, 52)
pair.Size = UDim2.new(1, -106, 0, 32)
pair.Parent = panel
corner(pair, 5)
do
	local inset = Instance.new("UIPadding")
	inset.PaddingLeft = UDim.new(0, 9)
	inset.PaddingRight = UDim.new(0, 9)
	inset.Parent = pair
end
local function action(name, text, position, dimensions)
	local b = Instance.new("TextButton")
	b.Name, b.Text = name, text
	b.Font = Enum.Font.GothamMedium
	b.TextSize = 10.5
	b.TextColor3 = COL.text
	b.BackgroundColor3 = COL.surface
	b.BorderSizePixel = 0
	b.AutoButtonColor = false
	b.Position, b.Size = position, dimensions
	b.Parent = panel
	corner(b, 5)
	UI.hover(b, COL.surface, COL.stroke)
	return b
end
local connect = action("LiveConnect", "Connect", UDim2.new(1, -86, 0, 52), UDim2.fromOffset(74, 32))
local toggle = action("LivePause", "Pause", UDim2.new(1, -86, 0, 30), UDim2.fromOffset(74, 28))
local enable = action("LiveEnableBoth", "Enable Live Sync + Auto-sync", UDim2.fromOffset(12, 67), UDim2.new(1, -24, 0, 29))
-- Studio → Figma: the other direction of the same link
local sendFig = action("LiveSendFigma", "Send selection to Figma", UDim2.fromOffset(12, 70), UDim2.new(1, -24, 0, 30))
sendFig.BackgroundColor3 = COL.accent
UI.hover(sendFig, COL.accent, COL.accentHover)
local sendBusy, sentSeq = false, nil
local function active()
	return UI.inputMode == "live" and liveOn and widget.Enabled and EditRun:IsEdit()
end
local function ready()
	return liveTok ~= nil and active() and syncMode and autoSyncOn
end
local function say(text, color)
	status.TextColor3 = color or COL.dim
	status.Text = text
end
lateNote = function(msg, good)
	status.TextColor3 = good and COL.ok or COL.err
	status.Text = status.Text .. " " .. msg
end
local function paintLive()
	local blocked = not (syncMode and autoSyncOn)
	pair.Visible, connect.Visible = liveTok == nil, liveTok == nil
	pair.TextEditable, pair.Active = liveTok == nil and not pairBusy, liveTok == nil and not pairBusy
	connect.Active = not pairBusy
	connect.Text = pairBusy and "Linking…" or "Connect"
	toggle.Visible = liveTok ~= nil
	toggle.Text = liveOn and "Pause" or "Resume"
	enable.Visible = blocked
	enable.Position = UDim2.fromOffset(12, liveTok and 70 or 94)
	sendFig.Visible = liveTok ~= nil
	sendFig.Position = UDim2.fromOffset(12, 70 + (blocked and 38 or 0))
	sendFig.Text = sendBusy and "Sending to Figma…" or "Send selection to Figma"
	sendFig.Active = not sendBusy
	panel.Size = UDim2.new(1, 0, 0, (liveTok and 70 or 96) + (blocked and 38 or 0) + (liveTok and 38 or 0))
	help.Size = UDim2.new(1, liveTok and -110 or -24, 0, 32)
	state.TextColor3, help.TextColor3 = COL.dim, COL.dim
	if not liveTok then
		state.Text = "Not linked"
		help.Text = "In Figma, choose Live and get a link code."
	elseif blocked then
		state.Text, state.TextColor3 = "Setup required", COL.err
		help.Text = "Enable Live Sync and Auto-sync to receive designs."
		help.TextColor3 = COL.err
	elseif not liveOn then
		state.Text = "Paused"
		help.Text = "Your account is still linked. Resume when ready."
	elseif not widget.Enabled or not EditRun:IsEdit() then
		state.Text = "Not receiving"
		help.Text = "Keep this panel open in Edit mode."
	elseif UI.inputMode ~= "live" then
		state.Text = "Code mode"
		help.Text = "Choose Live to receive designs from Figma."
	elseif importBusy then
		state.Text = "Importing…"
		help.Text = "Applying your design to this place."
	elseif pendingAck then
		state.Text = "Confirming…"
		help.Text = "Confirming delivery to Figma."
	elseif lastFailure then
		state.Text, state.TextColor3 = "Import failed", COL.err
		help.Text = "See the error below, then send the design again."
	elseif serverReady then
		state.Text, state.TextColor3 = "Ready", COL.ok
		help.Text = "Send a design from Figma. It will appear here."
	else
		state.Text = "Connecting…"
		help.Text = "Checking the Live connection."
	end
end
local function unlinked(why)
	liveTok, liveOn, pendingAck = nil, false, nil
	liveGen, liveSeq = liveGen + 1, 0
	serverReady = false
	plugin:SetSetting("fw_livetoken", nil)
	plugin:SetSetting("fw_liveon", false)
	paintLive()
	say(why, COL.err)
end
local function presenceUrl(forceInactive)
	return BACKEND_URL .. "/live/inbox?protocol=2&pace=1&liveSync=" .. (syncMode and "1" or "0") -- pace=1: this client follows pollMs
		.. "&autoSync=" .. (autoSyncOn and "1" or "0") .. "&active=" .. ((not forceInactive and active()) and "1" or "0")
		.. "&receiverId=" .. receiverId
		.. "&importerVersion=1.2.0&placeId=" .. tostring(game.PlaceId)
end
local function responseBody(res)
	local ok, body = pcall(function() return HttpService:JSONDecode(res.Body) end)
	return ok and type(body) == "table" and body or {}
end
local function obsolete(res, body)
	return (res.StatusCode == 409 and body.error == "live_superseded")
		or (res.StatusCode == 404 and body.error == "live_transfer_not_found")
end
local function finishAck()
	local receipt = pendingAck
	if not receipt or not ready() then return false end
	if not receipt.acked then
		-- A large design can take longer than the server's presence lease to build.
		-- Renew before acknowledging, without re-running that completed build.
		if os.clock() - presenceAt >= 10 then
			local token = liveTok
			local ok, res = pcall(function()
				return HttpService:RequestAsync({ Url = presenceUrl(false), Method = "GET", Headers = { ["x-live-token"] = token } })
			end)
			if not ok or not res.Success or liveTok ~= token or not ready() then serverReady = false; return false end
			presenceAt = os.clock()
		end
		if receipt.needsRead then
			local ok, res = pcall(function()
				return HttpService:RequestAsync({ Url = BACKEND_URL .. "/live/transfer/" .. receipt.item.transferId
					.. "?rev=" .. tostring(receipt.item.rev) .. "&receiverId=" .. receiverId, Method = "GET",
					Headers = { ["x-live-token"] = liveTok } })
			end)
			if not ok then return false end
			if res.StatusCode == 401 then unlinked("Live link removed. Get a new link code in Figma."); return false end
			local body = responseBody(res)
			if obsolete(res, body) then
				if res.StatusCode == 404 then say("Live delivery expired before confirmation. Send the design again in Figma.", COL.err) end
				receipt.acked = true
			elseif res.Success and body.transferId == receipt.item.transferId and body.rev == receipt.item.rev and body.seq == receipt.item.seq then
				receipt.needsRead = nil -- re-register delivery, keeping the already completed build
			else
				presenceAt, serverReady = -math.huge, false
				return false
			end
			if not ready() then return false end
		end
	end
	if not receipt.acked then
		local ok, res = pcall(function()
			return HttpService:RequestAsync({
				Url = BACKEND_URL .. "/live/ack", Method = "POST",
				Headers = { ["x-live-token"] = liveTok, ["Content-Type"] = "application/json" },
				Body = HttpService:JSONEncode({ transferId = receipt.item.transferId, rev = receipt.item.rev,
					seq = receipt.item.seq, receiverId = receiverId, status = receipt.status, error = receipt.error }),
			})
		end)
		if not ok then serverReady = false; return false end
		if res.StatusCode == 401 then unlinked("Live link removed. Get a new link code in Figma."); return false end
		local body = responseBody(res)
		if not res.Success and not obsolete(res, body) then
			if body.error == "live_not_received" then receipt.needsRead = true end
			presenceAt, serverReady = -math.huge, false
			return false
		end
		if res.StatusCode == 404 then say("Live delivery expired before confirmation. Send the design again in Figma.", COL.err) end
		receipt.acked = true -- a lost response retries only this acknowledgement, never the build
	end
	if not ready() or pendingAck ~= receipt then return false end
	liveSeq = math.max(liveSeq, receipt.item.seq)
	pendingAck = nil
	return true
end
local function importOne(item)
	if not ready() or importBusy then return false end
	local token = liveTok
	local request = { token = token, receiverId = receiverId, rev = item.rev, seq = item.seq,
		canApply = function() return liveTok == token and ready() end }
	local what = type(item.name) == "string" and item.name ~= "" and item.name or "your design"
	lastFailure = nil
	say("Live: applying " .. what .. "…")
	importBusy = true
	paintLive()
	local building = true
	local generation = liveGen
	task.spawn(function()
		while building and liveTok == token and generation == liveGen do
			task.wait(5)
			if not building or liveTok ~= token or generation ~= liveGen then break end
			local ok, res = pcall(function()
				return HttpService:RequestAsync({ Url = presenceUrl(false), Method = "GET", Headers = { ["x-live-token"] = token } })
			end)
			if ok and res.Success and liveTok == token then presenceAt = os.clock() end
		end
	end)
	local ran, ok, message = pcall(importByCode, item.transferId, request)
	building = false
	importBusy = false
	if liveTok ~= token then return false end
	if not request.fetched then
		if message ~= "live_paused" and message ~= "live_superseded" then
			serverReady = false
			say("Live: " .. tostring(ran and message or ok) .. " — retrying.", COL.err)
		end
		paintLive()
		return false
	end
	if ran and ok then
		pendingAck = { item = item, status = "applied" }
		say("Live " .. os.date("%H:%M:%S") .. " — " .. tostring(message), COL.ok)
	else
		lastFailure = tostring(ran and message or ok)
		pendingAck = { item = item, status = "failed", error = lastFailure:sub(1, 500) }
		say("Live: " .. what .. " did not build — " .. lastFailure, COL.err)
	end
	paintLive()
	return finishAck()
end
local function validItem(item)
	return type(item) == "table" and type(item.seq) == "number" and item.seq == math.floor(item.seq) and item.seq > liveSeq
		and item.seq < math.huge and type(item.rev) == "number" and item.rev >= 1 and item.rev < math.huge and item.rev == math.floor(item.rev)
		and type(item.transferId) == "string" and #item.transferId == 51 and item.transferId:match("^lt_[0-9a-f]+$") ~= nil
end
local function livePoll()
	liveGen = liveGen + 1
	local my = liveGen
	if not liveTok then paintLive(); return end
	dirty = true
	task.spawn(function()
		local nextPoll, interval, previous = 0, 2, nil
		while liveTok and my == liveGen do
			local signature = presenceUrl(false)
			if signature ~= previous then dirty = true; serverReady = false; paintLive() end
			if dirty or os.clock() >= nextPoll then
				dirty, previous = false, signature
				local token = liveTok
				local ok, res = pcall(function()
					return HttpService:RequestAsync({ Url = signature, Method = "GET", Headers = { ["x-live-token"] = token } })
				end)
				if my ~= liveGen or liveTok ~= token then break end
				if ok and res.Success then
					local decoded, inbox = pcall(function() return HttpService:JSONDecode(res.Body) end)
					if decoded and type(inbox) == "table" and inbox.protocol == 2 and type(inbox.items) == "table" then
						-- The server sets the pace: fast while Figma is sending, slower when idle,
						-- slowest with the panel closed (each ask is a billed request). No hint: 2 s.
						interval = (type(inbox.pollMs) == "number" and inbox.pollMs >= 1000 and inbox.pollMs <= 30000) and inbox.pollMs / 1000 or 2
						presenceAt = os.clock()
						serverReady = inbox.ready == true and ready()
						if sentSeq and type(inbox.up) == "table" and inbox.up.seq == sentSeq then
							if inbox.up.state == "applied" then
								sentSeq = nil
								say("Built in Figma — a new 1920×1080 frame on the current page.", COL.ok)
							elseif inbox.up.state == "failed" then
								sentSeq = nil
								say("Figma could not build it: " .. tostring(inbox.up.error), COL.err)
							end
						end
						if serverReady and not importBusy then
							local acknowledged = not pendingAck or finishAck()
							if acknowledged then
								for _, item in ipairs(inbox.items) do
									if my ~= liveGen or not ready() or importBusy then break end
									if validItem(item) and not importOne(item) then break end
								end
							end
						end
					else
						serverReady = false
						interval = math.min(interval * 2, 30)
						say("Live needs the current Framewisp service. Retry in a moment.", COL.err)
					end
				elseif ok and res.StatusCode == 401 then
					unlinked("Live link removed. Get a new link code in Figma.")
					break
				else
					serverReady = false
					interval = math.min(interval * 2, 30)
				end
				nextPoll = os.clock() + interval
				paintLive()
			end
			task.wait(0.25)
		end
	end)
end
connect.MouseButton1Click:Connect(function()
	if pairBusy or importBusy or UI.inputMode ~= "live" then return end
	local value = pair.Text:upper():gsub("[%s-]", "")
	if not value:match("^L[A-Z0-9][A-Z0-9][A-Z0-9][A-Z0-9][A-Z0-9][A-Z0-9]$") then
		say("Enter the L-XXXXXX link code shown in Figma.", COL.err)
		return
	end
	pairBusy = true
	paintLive()
	local ok, res = pcall(function()
		return HttpService:RequestAsync({ Url = BACKEND_URL .. "/live/claim", Method = "POST",
			Headers = { ["Content-Type"] = "application/json" }, Body = HttpService:JSONEncode({ pair = value }) })
	end)
	pairBusy = false
	local decoded, data = false, nil
	if ok then decoded, data = pcall(function() return HttpService:JSONDecode(res.Body) end) end
	if ok and res.Success and decoded and type(data) == "table" and type(data.token) == "string" and data.token:match("^%x+$") then
		liveTok, liveOn, liveSeq, pendingAck = data.token, true, 0, nil
		plugin:SetSetting("fw_livetoken", liveTok)
		plugin:SetSetting("fw_liveon", true)
		pair.Text = ""
		say((syncMode and autoSyncOn) and "Account linked. Checking Live readiness…" or "Account linked. Enable Live Sync and Auto-sync to receive designs.", (syncMode and autoSyncOn) and COL.dim or COL.err)
		livePoll()
	else
		say(ok and "That link code expired or was already used. Get a new one in Figma." or "Could not reach Framewisp. Check the plugin's internet permissions and retry.", COL.err)
	end
	paintLive()
end)
-- Studio → Figma: read the selection, send it in parts, then the ordinary poll
-- reports what Figma did with it.
local function sendToFigma()
	if sendBusy or not liveTok then return end
	local target = StudioCapture.pick(Selection:Get())
	if not target then
		say("Select a ScreenGui or a Frame in the Explorer, then press Send selection to Figma.", COL.err)
		return
	end
	if target:IsA("GuiObject") and (target.AbsoluteSize.X < 1 or target.AbsoluteSize.Y < 1) then
		say("'" .. target.Name .. "' is not on screen right now (hidden, or its ScreenGui is disabled). Show it, then send.", COL.err)
		return
	end
	sendBusy = true
	paintLive()
	say("Reading '" .. target.Name .. "'…")
	local token = liveTok
	local function finish(msg, col)
		sendBusy = false
		paintLive()
		if msg then say(msg, col) end
	end
	local okC, cap, stats = pcall(StudioCapture.capture, target)
	if not okC or type(cap) ~= "table" then finish("Could not read the selection: " .. tostring(cap), COL.err) return end
	local okJ, json = pcall(function() return HttpService:JSONEncode(cap) end)
	if not okJ then finish("Could not pack the design: " .. tostring(json), COL.err) return end
	local function call(path, body)
		local ok, res = pcall(function()
			return HttpService:RequestAsync({ Url = BACKEND_URL .. path, Method = "POST",
				Headers = { ["Content-Type"] = "application/json", ["x-live-token"] = token }, Body = HttpService:JSONEncode(body) })
		end)
		if not ok then return nil, "could not reach Framewisp" end
		local okD, data = pcall(function() return HttpService:JSONDecode(res.Body) end)
		if not res.Success then return nil, (okD and type(data) == "table" and data.error) or ("HTTP " .. res.StatusCode) end
		return okD and type(data) == "table" and data or {}, nil
	end
	local begin, err = call("/live/up/begin", { name = target.Name })
	if not begin or type(begin.uploadId) ~= "string" then
		finish(err == "live_unlinked" and "Live link removed. Get a new link code in Figma." or ("Could not start the send: " .. tostring(err)), COL.err)
		return
	end
	-- parts cut on UTF-8 boundaries, small enough that JSON escaping never overflows a request
	local PART = 450000
	local parts, i, start = {}, 0, 1
	while start <= #json do
		local stop = math.min(#json, start + PART - 1)
		while stop < #json and bit32.band(string.byte(json, stop + 1), 0xC0) == 0x80 do stop = stop - 1 end
		parts[#parts + 1] = json:sub(start, stop)
		start = stop + 1
	end
	for idx, piece in ipairs(parts) do
		if liveTok ~= token then finish(nil) return end
		say(("Sending '%s' to Figma… %d%%"):format(target.Name, math.floor((idx - 1) / #parts * 100)))
		local r, e2 = call("/live/up/chunk", { uploadId = begin.uploadId, index = idx - 1, data = piece })
		if not r then
			finish(e2 == "live_payload_too_large" and "This UI is too big to send at once (pictures included). Send a smaller part of it." or ("Send failed: " .. tostring(e2)), COL.err)
			return
		end
		i = idx
	end
	local done, e3 = call("/live/up/commit", { uploadId = begin.uploadId, parts = i })
	if not done or type(done.seq) ~= "number" then finish("Send failed: " .. tostring(e3), COL.err) return end
	sentSeq = done.seq
	dirty = true -- poll now: the server speeds up while Figma builds
	local pics = ""
	if stats and stats.missing and stats.missing > 0 then
		pics = (" %d picture(s) are not this account's: Figma takes the public ones from Roblox, private ones arrive as placeholders."):format(stats.missing)
	end
	finish((done.figma and "Sent — Figma is building it…" or "Sent. In Figma open Framewisp → Live → Roblox → Figma to build it.") .. pics, COL.dim)
end
sendFig.MouseButton1Click:Connect(function() task.spawn(sendToFigma) end)
toggle.MouseButton1Click:Connect(function()
	if not liveTok or importBusy then return end
	liveOn = not liveOn
	plugin:SetSetting("fw_liveon", liveOn)
	dirty, serverReady = true, false
	paintLive()
end)
enable.MouseButton1Click:Connect(function()
	if UI.inputMode ~= "live" then return end
	syncMode, autoSyncOn = true, true
	plugin:SetSetting("fw_sync", true)
	plugin:SetSetting("fw_autosync", true)
	syncBtn.Text, autoBtn.Text = syncLabel(), autoLabel()
	UI.syncSettingsChanged()
	say(liveTok and "Settings enabled. Checking Live readiness…" or "Settings enabled. Enter the link code from Figma.")
end)
UI.liveChanged = function()
	dirty, serverReady = true, false
	paintLive()
end
UI.paintLive = paintLive
widget:GetPropertyChangedSignal("Enabled"):Connect(UI.liveChanged)
plugin.Unloading:Connect(function()
	local token = liveTok
	liveGen = liveGen + 1
	if token then
		pcall(function() HttpService:RequestAsync({ Url = presenceUrl(true), Method = "GET", Headers = { ["x-live-token"] = token } }) end)
	end
end)
paintLive()
livePoll()
end

function UI.syncSettingsChanged()
	autoGen = autoGen + 1
	autoBtn.Text = autoLabel()
	if UI.inputMode == "code" then
		if autoSyncOn and not syncMode then
			status.TextColor3, status.Text = COL.err, "Auto-sync is paused. Enable Live Sync to update the existing import safely."
		elseif autoSyncOn and lastSyncCode and placeHasTarget() then
			startAutoSync()
		elseif autoSyncOn then
			status.TextColor3, status.Text = COL.dim, "Auto-sync is armed. Import a code into this place first."
		end
	end
	if UI.liveChanged then UI.liveChanged() end
end
function UI.setMode(mode, persist)
	if importBusy or (mode ~= "code" and mode ~= "live") then return end
	UI.inputMode = mode
	if persist ~= false then plugin:SetSetting("fw_inputmode", mode) end
	local manual = mode == "code"
	UI.codePanel.Visible, UI.livePanel.Visible = manual, not manual
	box.TextEditable, box.Active = manual, manual
	btn.Visible, btn.Active = manual, manual
	if UI.recall then UI.recall.Visible = manual and UI.recall.Text ~= ""; UI.recall.Active = manual end
	for name, tab in pairs(UI.modeButtons) do
		tab.BackgroundColor3 = name == mode and COL.surface or COL.field
		tab.TextColor3 = name == mode and COL.text or COL.dim
	end
	status.Text = ""
	UI.syncSettingsChanged()
end
UI.setMode(UI.inputMode, false)

btn.MouseButton1Click:Connect(function()
	if importBusy then return end
	if UI.inputMode ~= "code" then return end
	local rawText = box.Text or ""
	local isJson = rawText:match("^%s*{") ~= nil
	local code = isJson and rawText or rawText:gsub("%s", ""):gsub("#", ""):upper()
	if code == "" then
		status.TextColor3 = COL.err
		status.Text = "Error: enter a 6-character code (e.g. SHOP01) or paste Blueprint JSON first."
		return
	end
	if not isJson and (#code ~= 6 or not code:match("^[A-Z0-9]+$")) then
		status.TextColor3 = COL.err
		status.Text = "Error: enter a 6-char code (e.g. SHOP01) or paste a valid JSON Blueprint starting with '{'."
		return
	end
	importBusy = true
	btn.Active = false
	btn.Text = "Importing…"
	status.TextColor3 = COL.dim
	status.Text = "Importing…"
	-- pcall so an unexpected build error never leaves the status stuck on "Importing…"
	local ran, ok, msg = pcall(importByCode, code)
	if not ran then
		ok, msg = false, "Import error: " .. tostring(ok)
	end
	importBusy = false
	btn.Active = true
	btn.Text = "Import to Studio"
	status.TextColor3 = ok and COL.ok or COL.err
	-- Plain-text "Error:" prefix (Studio fonts render ✓/✗ as tofu boxes), plus the
	-- green/red colour, so success/failure reads either way.
	status.Text = ok and msg or ("Error: " .. tostring(msg))
	if ok then
		-- This code is now the auto-sync target; rebase the watcher onto it. The
		-- imported rev persists alongside so a restart baselines correctly.
		if not isJson then
			lastSyncCode = code
			plugin:SetSetting("fw_lastcode", code)
			UI.rememberCode(code)
			plugin:SetSetting("fw_lastrev", lastImportRev)
			autoBtn.Text = autoLabel()
			if autoSyncOn then
				startAutoSync()
			end
		end
	end
end)

button.Click:Connect(function()
	widget.Enabled = not widget.Enabled
end)

-- ================================================================= UI Tools (editor)
-- A second toolbar + dock: edit an imported (or any) GUI right here in Studio — set
-- the anchor, nudge move/resize, switch Size between Scale/Offset, and CHANGE an
-- element's type (ImageLabel -> ImageButton, Frame -> ScrollingFrame, …). This closes
-- the "tweak after import without touching code" gap. Everything is undo-able.
local ChangeHistoryService = game:GetService("ChangeHistoryService")

local function record(name, fn)
	local id = ChangeHistoryService:TryBeginRecording(name)
	local ok, err = pcall(fn)
	if id then
		ChangeHistoryService:FinishRecording(id,
			ok and Enum.FinishRecordingOperation.Commit or Enum.FinishRecordingOperation.Cancel)
	end
	if not ok then
		warn("[Framewisp UI Tools] " .. tostring(err))
	end
	return ok, err
end

local function firstSelectedGui()
	for _, s in ipairs(Selection:Get()) do
		if s:IsA("GuiObject") then
			return s
		end
	end
	return nil
end

-- pixel size of the element's reference box (parent GuiObject, else the viewport)
local function parentSize(g)
	local p = g.Parent
	if p and p:IsA("GuiObject") then
		return p.AbsoluteSize
	end
	local cam = workspace.CurrentCamera
	return cam and cam.ViewportSize or Vector2.new(1, 1)
end

-- Change an element's class: make the target, copy over every property it supports,
-- move all children (corners, strokes, gradients, nested GUIs, scripts) and attributes.
local CONVERT_CLASSES = {
	"Frame", "ScrollingFrame", "CanvasGroup",
	"TextLabel", "TextButton", "TextBox",
	"ImageLabel", "ImageButton", "ViewportFrame",
}
local CONVERT_PROPS = {
	"Name", "Position", "Size", "AnchorPoint", "Rotation", "Visible", "ZIndex",
	"LayoutOrder", "AutomaticSize", "SizeConstraint", "Active", "Selectable",
	"BackgroundColor3", "BackgroundTransparency", "BorderSizePixel", "BorderColor3",
	"BorderMode", "ClipsDescendants",
	"Image", "ImageColor3", "ImageTransparency", "ImageRectOffset", "ImageRectSize",
	"ScaleType", "SliceCenter", "SliceScale", "TileSize", "ResampleMode",
	"Text", "FontFace", "TextColor3", "TextSize", "TextScaled", "TextWrapped",
	"TextXAlignment", "TextYAlignment", "TextTransparency", "RichText", "LineHeight",
	"TextTruncate", "TextStrokeColor3", "TextStrokeTransparency",
}
local function convertClass(old, targetClass)
	if not old or old.ClassName == targetClass then
		return old
	end
	local new = Instance.new(targetClass)
	for _, prop in ipairs(CONVERT_PROPS) do
		pcall(function()
			new[prop] = old[prop] -- skips any property the target class doesn't have
		end)
	end
	for k, v in pairs(old:GetAttributes()) do
		new:SetAttribute(k, v)
	end
	for _, child in ipairs(old:GetChildren()) do
		child.Parent = new
	end
	new.Parent = old.Parent
	old:Destroy()
	return new
end

local StudioService = game:GetService("StudioService")

local toolsBtn = toolbar:CreateButton("UI Tools",
	"Edit imported UI in Studio — drag to move, pull the dots to resize, change element type", (resolveImage(UITOOLS_ICON)))
toolsBtn.ClickableWhenViewportHidden = true

local toolsWidget = plugin:CreateDockWidgetPluginGui(
	"FigtoBloxUITools1",
	DockWidgetPluginGuiInfo.new(Enum.InitialDockState.Float, false, false, 340, 620, 280, 360)
)
toolsWidget.Title = "FigtoBlox v1.0 — UI Tools"

local tbg = Instance.new("Frame")
tbg.Size = UDim2.fromScale(1, 1)
tbg.BackgroundColor3 = COL.bg
tbg.BorderSizePixel = 0
tbg.Parent = toolsWidget
tbg.ClipsDescendants = true

local tscroll = Instance.new("ScrollingFrame")
tscroll.Size = UDim2.fromScale(1, 1)
tscroll.BackgroundTransparency = 1
tscroll.BorderSizePixel = 0
tscroll.CanvasSize = UDim2.new()
tscroll.AutomaticCanvasSize = Enum.AutomaticSize.Y
tscroll.ScrollingDirection = Enum.ScrollingDirection.Y
tscroll.ScrollBarThickness = 3
tscroll.ScrollBarImageColor3 = COL.stroke
tscroll.ZIndex = 2
tscroll.Parent = tbg

-- everything lives in `tcontent`, scaled by a UIScale that tracks the widget
-- width, so the whole panel compresses/grows with the dock size (like Kekui).
local DESIGN_W = 336
local tcontent = Instance.new("Frame")
tcontent.Name = "Content"
tcontent.AnchorPoint = Vector2.new(0.5, 0)
tcontent.Position = UDim2.fromScale(0.5, 0)
tcontent.Size = UDim2.new(0, DESIGN_W, 0, 0)
tcontent.AutomaticSize = Enum.AutomaticSize.Y
tcontent.BackgroundTransparency = 1
tcontent.Parent = tscroll

local uiScale = Instance.new("UIScale")
uiScale.Parent = tcontent
local function fitScale()
	local w = tscroll.AbsoluteSize.X
	if w < 1 then return end
	local s = math.clamp(w / DESIGN_W, 0.86, 1.15)
	uiScale.Scale = s
	-- logical width chosen so the SCALED content fills the dock EXACTLY at any
	-- size — never cut off, never off-centre (w/s * s == w)
	tcontent.Size = UDim2.new(0, w / s, 0, 0)
end
tscroll:GetPropertyChangedSignal("AbsoluteSize"):Connect(fitScale)
task.defer(fitScale)

local tpad = Instance.new("UIPadding")
tpad.PaddingTop = UDim.new(0, 14)
tpad.PaddingBottom = UDim.new(0, 14)
tpad.PaddingLeft = UDim.new(0, 14)
tpad.PaddingRight = UDim.new(0, 14)
tpad.Parent = tcontent

local tvlist = Instance.new("UIListLayout")
tvlist.FillDirection = Enum.FillDirection.Vertical
tvlist.SortOrder = Enum.SortOrder.LayoutOrder
tvlist.HorizontalAlignment = Enum.HorizontalAlignment.Center
tvlist.Padding = UDim.new(0, 10)
tvlist.Parent = tcontent

local torder = 0
local function ord()
	torder = torder + 1
	return torder
end

local function card(titleText)
	local c = Instance.new("Frame")
	c.BackgroundTransparency = 1
	c.BorderSizePixel = 0
	c.Size = UDim2.new(1, 0, 0, 0)
	c.AutomaticSize = Enum.AutomaticSize.Y
	c.LayoutOrder = ord()
	c.Parent = tcontent
	local cp = Instance.new("UIPadding")
	cp.PaddingTop = UDim.new(0, 6)
	cp.PaddingBottom = UDim.new(0, 12)
	cp.PaddingLeft = UDim.new(0, 0)
	cp.PaddingRight = UDim.new(0, 0)
	cp.Parent = c
	local cl = Instance.new("UIListLayout")
	cl.FillDirection = Enum.FillDirection.Vertical
	cl.SortOrder = Enum.SortOrder.LayoutOrder
	cl.Padding = UDim.new(0, 9)
	cl.Parent = c
	if titleText then
		local t = Instance.new("TextLabel")
		t.BackgroundTransparency = 1
		t.Font = Enum.Font.GothamBold
		t.Text = titleText
		t.TextSize = 12
		t.TextColor3 = COL.dim
		t.TextXAlignment = Enum.TextXAlignment.Left
		t.Size = UDim2.new(1, 0, 0, 18)
		t.LayoutOrder = 0
		t.Parent = c
	end
	return c
end

local tstatus
local function setStatus(msg, col)
	if tstatus then
		tstatus.Text = msg
		tstatus.TextColor3 = col or COL.dim
	end
end

local function classIcon(imageLabel, className)
	local ok, ci = pcall(function()
		return StudioService:GetClassIcon(className)
	end)
	if ok and ci and ci.Image then
		imageLabel.Image = ci.Image
		imageLabel.ImageRectOffset = ci.ImageRectOffset
		imageLabel.ImageRectSize = ci.ImageRectSize
		imageLabel.Visible = true
	else
		imageLabel.Visible = false
	end
end

-- ---- header -----------------------------------------------------------------
UI.heading(tcontent, "Framewisp", ord(), "UI tools")

-- ---- selection chip ---------------------------------------------------------
local selChip = Instance.new("Frame")
selChip.BackgroundColor3 = COL.field
selChip.Size = UDim2.new(1, 0, 0, 36)
selChip.LayoutOrder = ord()
selChip.Parent = tcontent
corner(selChip, 9)
selChip.BorderSizePixel = 0
local scList = Instance.new("UIListLayout")
scList.FillDirection = Enum.FillDirection.Horizontal
scList.VerticalAlignment = Enum.VerticalAlignment.Center
scList.Padding = UDim.new(0, 7)
scList.Parent = selChip
local scPad = Instance.new("UIPadding")
scPad.PaddingLeft = UDim.new(0, 10)
scPad.PaddingRight = UDim.new(0, 10)
scPad.Parent = selChip
local selIcon = Instance.new("ImageLabel")
selIcon.BackgroundTransparency = 1
selIcon.Size = UDim2.fromOffset(16, 16)
selIcon.Parent = selChip
local selText = Instance.new("TextLabel")
selText.BackgroundTransparency = 1
selText.Font = Enum.Font.Gotham
selText.Text = "Select a UI element to edit"
selText.TextSize = 11.5
selText.TextColor3 = COL.dim
selText.TextXAlignment = Enum.TextXAlignment.Left
selText.TextTruncate = Enum.TextTruncate.AtEnd
selText.Size = UDim2.new(1, -24, 1, 0)
selText.Parent = selChip

-- ---- POSITION & SIZE (visual editor) ----------------------------------------
local ps = card("Position & size")

-- editor state: the element's box as fractions of its parent (top-left based)
local curX, curY, curW, curH = 0, 0, 0.5, 0.5
-- size is written responsive (Scale, holds at any screen size) by default; the
-- user can switch to fixed pixels. Position is ALWAYS Scale.
local sizeMode = "scale" -- "scale" | "offset"
-- true when the selected element has a UIAspectRatioConstraint — resize must
-- keep the ratio so the box matches what Roblox actually renders
local aspectLocked = false
local fX, fY, fW, fH -- numeric fields (declared early for applyToElement)
local syncKnob -- set by the slider block

local stageWrap = Instance.new("Frame")
stageWrap.BackgroundTransparency = 1
stageWrap.Size = UDim2.new(1, 0, 0, 150)
stageWrap.LayoutOrder = 1
stageWrap.Parent = ps
local stage = Instance.new("Frame")
stage.AnchorPoint = Vector2.new(0.5, 0.5)
stage.Position = UDim2.fromScale(0.5, 0.5)
stage.Size = UDim2.new(1, 0, 1, 0)
stage.BackgroundColor3 = COL.field
stage.BorderSizePixel = 0
stage.Parent = stageWrap
corner(stage, 8)

stage.ClipsDescendants = true -- the box can never fly outside the stage
local stageRatio = Instance.new("UIAspectRatioConstraint")
stageRatio.AspectRatio = 1.6
stageRatio.AspectType = Enum.AspectType.FitWithinMaxSize
stageRatio.Parent = stage
UI.emptyStage = UI.text(stage, "Select an element in Explorer\nto move and resize it here.", 12, COL.dim, UDim2.new(0, 16, 0.5, -24), UDim2.new(1, -32, 0, 48))
UI.emptyStage.TextXAlignment = Enum.TextXAlignment.Center
UI.emptyStage.TextWrapped = true

-- dashed guide lines — rebuilt whenever the stage is laid out (pro-editor look)
local guideRebuilds = {}
local function dashedLine(horizontal, colr, thick, zi)
	thick = thick or 1
	zi = zi or 0
	local c = Instance.new("Frame")
	c.BackgroundTransparency = 1
	c.BorderSizePixel = 0
	c.ZIndex = zi
	c.Parent = stage
	local function rebuild()
		-- AbsoluteSize already includes the UIScale; divide it back out so the
		-- dashes are generated in the container's own (unscaled) space and stay
		-- even at any dock width
		local raw = horizontal and c.AbsoluteSize.X or c.AbsoluteSize.Y
		local len = raw / math.max(uiScale.Scale, 0.01)
		if len < 2 then return end
		c:ClearAllChildren()
		local step = 8
		local n = math.floor(len / step)
		for i = 0, n - 1 do
			local seg = Instance.new("Frame")
			seg.BorderSizePixel = 0
			seg.BackgroundColor3 = colr
			seg.ZIndex = zi
			if horizontal then
				seg.Size = UDim2.fromOffset(5, thick)
				seg.Position = UDim2.fromOffset(i * step, 0)
			else
				seg.Size = UDim2.fromOffset(thick, 5)
				seg.Position = UDim2.fromOffset(0, i * step)
			end
			seg.Parent = c
		end
	end
	table.insert(guideRebuilds, rebuild)
	return c
end
local function rebuildGuides()
	for _, fn in ipairs(guideRebuilds) do
		fn()
	end
end
-- Smart centre guides (V + H): HIDDEN until the box is dragged near the parent
-- centre, then they light up and snap it exactly — like Figma. Bright, 2px,
-- drawn above the box (ZIndex 2).
local GUIDE_MID = Color3.fromRGB(160, 130, 255)
local gV = dashedLine(false, GUIDE_MID, 2, 2)
gV.AnchorPoint = Vector2.new(0.5, 0.5); gV.Position = UDim2.fromScale(0.5, 0.5); gV.Size = UDim2.new(0, 2, 1, -6)
gV.Visible = false
local gH = dashedLine(true, GUIDE_MID, 2, 2)
gH.AnchorPoint = Vector2.new(0.5, 0.5); gH.Position = UDim2.fromScale(0.5, 0.5); gH.Size = UDim2.new(1, -6, 0, 2)
gH.Visible = false
stage:GetPropertyChangedSignal("AbsoluteSize"):Connect(rebuildGuides)
task.defer(rebuildGuides)

local box = Instance.new("Frame")
box.Active = true
box.BackgroundColor3 = COL.accent
box.BackgroundTransparency = 0.72
box.Size = UDim2.fromScale(curW, curH)
box.Position = UDim2.fromScale(curX, curY)
box.Parent = stage
corner(box, 4)
stroke(box, COL.accent, 1.5)

local function stagePx()
	return stage.AbsoluteSize
end
local function drawBox()
	-- keep the box fully inside the stage (no flying off) — this also stops the
	-- element from being dragged outside its parent
	curW = math.clamp(curW, 0.02, 1)
	curH = math.clamp(curH, 0.02, 1)
	curX = math.clamp(curX, 0, 1 - curW)
	curY = math.clamp(curY, 0, 1 - curH)
	box.Position = UDim2.fromScale(curX, curY)
	box.Size = UDim2.fromScale(curW, curH)
end
-- Parent's usable rect in absolute screen px: (origin top-left, size).
-- For a ScreenGui/LayerCollector with IgnoreGuiInset=false the 36px topbar inset
-- is baked into every child's AbsolutePosition and into Scale positioning, so we
-- must account for it here or scale positions double-count it and drift downward.
local GuiService = game:GetService("GuiService")
local function parentRect(g)
	local p = g.Parent
	if p and p:IsA("GuiObject") then
		return p.AbsolutePosition, p.AbsoluteSize
	end
	local origin = Vector2.new(0, 0)
	local shrink = Vector2.new(0, 0)
	if p and p:IsA("ScreenGui") and not p.IgnoreGuiInset then -- only a ScreenGui has an inset
		local tl, br = GuiService:GetGuiInset()
		origin = tl
		shrink = tl + br
	end
	local base
	if p and p:IsA("LayerCollector") then
		base = p.AbsoluteSize
	else
		local cam = workspace.CurrentCamera
		base = (cam and cam.ViewportSize) or Vector2.new(1280, 720)
	end
	local size = base - shrink
	size = Vector2.new(math.max(1, size.X), math.max(1, size.Y))
	return origin, size
end
local function applyToElement()
	local g = firstSelectedGui()
	if not g then return end
	local _, pp = parentRect(g)
	local a = g.AnchorPoint
	-- position is SCALE (responsive): the anchor sits at this parent fraction.
	-- top-left is (curX,curY); anchor point adds a fraction of the size.
	local posX = curX + a.X * curW
	local posY = curY + a.Y * curH
	if sizeMode == "offset" then
		g.Size = UDim2.fromOffset(math.max(1, math.round(curW * pp.X)), math.max(1, math.round(curH * pp.Y)))
	else
		g.Size = UDim2.fromScale(curW, curH)
	end
	g.Position = UDim2.fromScale(posX, posY)
	if fX then
		fX.Text = string.format("%.3f", posX)
		fY.Text = string.format("%.3f", posY)
		if sizeMode == "offset" then
			fW.Text = tostring(math.round(curW * pp.X))
			fH.Text = tostring(math.round(curH * pp.Y))
		else
			fW.Text = string.format("%.3f", curW)
			fH.Text = string.format("%.3f", curH)
		end
	end
end
local function readFromElement()
	local g = firstSelectedGui()
	if not g or not g.Parent then return end
	local origin, pp = parentRect(g)
	if pp.X <= 0 or pp.Y <= 0 then return end
	curX = (g.AbsolutePosition.X - origin.X) / pp.X
	curY = (g.AbsolutePosition.Y - origin.Y) / pp.Y
	curW = g.AbsoluteSize.X / pp.X
	curH = g.AbsoluteSize.Y / pp.Y
	aspectLocked = g:FindFirstChildWhichIsA("UIAspectRatioConstraint") ~= nil
	stageRatio.AspectRatio = math.clamp(pp.X / pp.Y, 0.4, 3)
	drawBox()
	if fX then
		local a = g.AnchorPoint
		fX.Text = string.format("%.3f", curX + a.X * curW)
		fY.Text = string.format("%.3f", curY + a.Y * curH)
		if sizeMode == "offset" then
			fW.Text = tostring(math.round(g.AbsoluteSize.X))
			fH.Text = tostring(math.round(g.AbsoluteSize.Y))
		else
			fW.Text = string.format("%.3f", curW)
			fH.Text = string.format("%.3f", curH)
		end
	end
	if syncKnob then syncKnob() end
end

-- one undo record spans a whole drag; direct property writes in between
local dragRec
local function beginDrag()
	if firstSelectedGui() then
		dragRec = ChangeHistoryService:TryBeginRecording("Move/resize")
		return true
	end
	setStatus("Select a UI element first.", COL.err)
	return false
end
local function endDrag()
	if dragRec then
		ChangeHistoryService:FinishRecording(dragRec, Enum.FinishRecordingOperation.Commit)
		dragRec = nil
	end
end

-- Drag machinery: a full-widget invisible overlay reliably captures mouse
-- movement + release during a drag (GuiObject input fires in plugin widgets;
-- UserInputService does not for docked widgets). One drag at a time.
local dragOverlay = Instance.new("TextButton")
dragOverlay.Text = ""
dragOverlay.AutoButtonColor = false
dragOverlay.BackgroundTransparency = 1
dragOverlay.Size = UDim2.fromScale(1, 1)
dragOverlay.ZIndex = 50
dragOverlay.Active = true
dragOverlay.Visible = false
dragOverlay.Parent = tbg
local dragMove -- function(mousePos) while dragging, else nil
local function endSession()
	if not dragMove then return end
	dragMove = nil
	dragOverlay.Visible = false
	gV.Visible = false
	gH.Visible = false
	endDrag()
	if syncKnob then syncKnob() end
end
dragOverlay.InputChanged:Connect(function(input)
	if dragMove and input.UserInputType == Enum.UserInputType.MouseMovement then
		dragMove(input.Position)
	end
end)
dragOverlay.InputEnded:Connect(function(input)
	if input.UserInputType == Enum.UserInputType.MouseButton1 then
		endSession()
	end
end)
-- Backstop: the mouse-button release can be delivered to the object the press
-- STARTED on (the box/handle), not the overlay, so also end on a global mouse-up.
local UserInputService = game:GetService("UserInputService")
UserInputService.InputEnded:Connect(function(input)
	if input.UserInputType == Enum.UserInputType.MouseButton1 then
		endSession()
	end
end)

-- onMove(dx, dy) gets the per-frame delta in stage fractions
local function bindDrag(obj, onMove)
	obj.InputBegan:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.MouseButton1 and not dragMove then
			if not beginDrag() then return end
			local last = input.Position
			dragMove = function(pos)
				local sp = stagePx()
				if sp.X > 0 and sp.Y > 0 then
					onMove((pos.X - last.X) / sp.X, (pos.Y - last.Y) / sp.Y)
					drawBox()
					applyToElement()
				end
				last = pos
			end
			dragOverlay.Visible = true
		end
	end)
	-- release on the object the press began on, in case it captured the input
	obj.InputEnded:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.MouseButton1 then
			endSession()
		end
	end)
end

bindDrag(box, function(dx, dy)
	curX = math.clamp(curX + dx, -0.5, 1.5)
	curY = math.clamp(curY + dy, -0.5, 1.5)
	-- auto-centre: when the box centre gets close to the stage centre, snap it
	-- exactly there and light up the guide (hidden otherwise)
	local SNAP = 0.022
	if math.abs((curX + curW / 2) - 0.5) <= SNAP then
		curX = 0.5 - curW / 2
		gV.Visible = true
	else
		gV.Visible = false
	end
	if math.abs((curY + curH / 2) - 0.5) <= SNAP then
		curY = 0.5 - curH / 2
		gH.Visible = true
	else
		gH.Visible = false
	end
end)

local HANDLES = {
	{ ex = -1, ey = -1, px = 0, py = 0 },
	{ ex = 0, ey = -1, px = 0.5, py = 0 },
	{ ex = 1, ey = -1, px = 1, py = 0 },
	{ ex = -1, ey = 0, px = 0, py = 0.5 },
	{ ex = 1, ey = 0, px = 1, py = 0.5 },
	{ ex = -1, ey = 1, px = 0, py = 1 },
	{ ex = 0, ey = 1, px = 0.5, py = 1 },
	{ ex = 1, ey = 1, px = 1, py = 1 },
}
for _, hd in ipairs(HANDLES) do
	local dot = Instance.new("Frame")
	dot.Active = true
	dot.AnchorPoint = Vector2.new(0.5, 0.5)
	dot.Position = UDim2.fromScale(hd.px, hd.py)
	dot.Size = UDim2.fromOffset(9, 9)
	dot.BackgroundColor3 = COL.text
	dot.ZIndex = 3
	dot.Parent = box
	corner(dot, 3)
	stroke(dot, COL.accent, 1.5)
	bindDrag(dot, function(dx, dy)
		if aspectLocked then
			-- keep the ratio so the box tracks the real (constrained) frame:
			-- resize uniformly, anchored at the opposite corner/edge
			local ratio = curW / math.max(curH, 1e-4)
			local dW = (hd.ex ~= 0) and (dx * hd.ex) or (dy * hd.ey * ratio)
			local newW = math.max(0.02, curW + dW)
			local newH = math.max(0.02, newW / ratio)
			local anchorX = curX + (1 - hd.px) * curW
			local anchorY = curY + (1 - hd.py) * curH
			curW, curH = newW, newH
			curX = anchorX - (1 - hd.px) * newW
			curY = anchorY - (1 - hd.py) * newH
			return
		end
		if hd.ex == 1 then
			curW = curW + dx
		elseif hd.ex == -1 then
			curX = curX + dx
			curW = curW - dx
		end
		if hd.ey == 1 then
			curH = curH + dy
		elseif hd.ey == -1 then
			curY = curY + dy
			curH = curH - dy
		end
	end)
end

-- scale slider (uniform, keeps aspect + centre)
local sliderTrack = Instance.new("Frame")
sliderTrack.BackgroundColor3 = COL.bg
sliderTrack.Size = UDim2.new(1, 0, 0, 6)
sliderTrack.LayoutOrder = 2
sliderTrack.Parent = ps
corner(sliderTrack, 3)
local sliderFill = Instance.new("Frame")
sliderFill.BackgroundColor3 = COL.accent
sliderFill.Size = UDim2.fromScale(0.5, 1)
sliderFill.BorderSizePixel = 0
sliderFill.Parent = sliderTrack
corner(sliderFill, 3)
local knob = Instance.new("Frame")
knob.Active = true
knob.AnchorPoint = Vector2.new(0.5, 0.5)
knob.Position = UDim2.fromScale(0.5, 0.5)
knob.Size = UDim2.fromOffset(14, 14)
knob.BackgroundColor3 = COL.text
knob.ZIndex = 2
knob.Parent = sliderTrack
corner(knob, 7)
stroke(knob, COL.accent, 1.5)
do
	local aspect, cx, cy
	local function setKnob(frac)
		frac = math.clamp(frac, 0, 1)
		knob.Position = UDim2.fromScale(frac, 0.5)
		sliderFill.Size = UDim2.fromScale(frac, 1)
	end
	local function applySlider(frac)
		local newW = math.clamp(0.02 + frac * 0.98, 0.02, 1.5)
		local newH = (aspect and aspect > 0) and (newW / aspect) or newW
		newW = math.clamp(newW, 0.02, 1)
		newH = math.clamp(newH, 0.02, 1)
		curW, curH = newW, newH
		curX, curY = cx - newW / 2, cy - newH / 2
		drawBox()
		applyToElement()
	end
	syncKnob = function()
		setKnob(math.clamp((curW - 0.02) / 0.98, 0, 1))
	end
	knob.InputBegan:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.MouseButton1 and not dragMove then
			if not beginDrag() then return end
			aspect = curW / math.max(curH, 0.001)
			cx, cy = curX + curW / 2, curY + curH / 2
			dragMove = function(pos)
				local w = sliderTrack.AbsoluteSize.X
				if w > 0 then
					local frac = math.clamp((pos.X - sliderTrack.AbsolutePosition.X) / w, 0, 1)
					setKnob(frac)
					applySlider(frac)
				end
			end
			dragOverlay.Visible = true
		end
	end)
	knob.InputEnded:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.MouseButton1 then
			endSession()
		end
	end)
	syncKnob()
end

-- numeric fields (exact input)
local psGrid = Instance.new("Frame")
psGrid.BackgroundTransparency = 1
psGrid.Size = UDim2.new(1, 0, 0, 0)
psGrid.AutomaticSize = Enum.AutomaticSize.Y
psGrid.LayoutOrder = 3
psGrid.Parent = ps
local psLayout = Instance.new("UIGridLayout")
psLayout.CellSize = UDim2.new(0.5, -4, 0, 32)
psLayout.CellPadding = UDim2.fromOffset(8, 8)
psLayout.SortOrder = Enum.SortOrder.LayoutOrder
psLayout.Parent = psGrid

local function fieldCell(letter, order)
	local cell = Instance.new("Frame")
	cell.BackgroundTransparency = 1
	cell.LayoutOrder = order
	cell.Parent = psGrid
	local h = Instance.new("UIListLayout")
	h.FillDirection = Enum.FillDirection.Horizontal
	h.VerticalAlignment = Enum.VerticalAlignment.Center
	h.Padding = UDim.new(0, 5)
	h.Parent = cell
	local lab = Instance.new("TextLabel")
	lab.BackgroundTransparency = 1
	lab.Font = Enum.Font.GothamBold
	lab.Text = letter
	lab.TextSize = 12
	lab.TextColor3 = COL.dim
	lab.Size = UDim2.fromOffset(15, 26)
	lab.Parent = cell
	local b = Instance.new("TextBox")
	b.Text = ""
	b.PlaceholderText = "-"
	b.ClearTextOnFocus = false
	b.Font = Enum.Font.Code
	b.TextSize = 13
	b.TextColor3 = COL.text
	b.PlaceholderColor3 = COL.dim
	b.BackgroundColor3 = COL.field
	b.Size = UDim2.new(1, -20, 0, 26)
	b.Parent = cell
	corner(b, 6)
	local st = stroke(b, COL.stroke, 1)
	b.Focused:Connect(function() st.Color = COL.accent end)
	b.FocusLost:Connect(function() st.Color = COL.stroke end)
	return b
end
fX = fieldCell("X", 1)
fY = fieldCell("Y", 2)
fW = fieldCell("W", 3)
fH = fieldCell("H", 4)
local function commitFields()
	local g = firstSelectedGui()
	if not g then return end
	local px, py = tonumber(fX.Text), tonumber(fY.Text) -- scale (0..1)
	local sw, sh = tonumber(fW.Text), tonumber(fH.Text) -- scale OR pixels per sizeMode
	-- fall back to the element's CURRENT scale position (what the field shows),
	-- not its raw Position.Scale, so blanking a field never drops an offset
	local origin, pp = parentRect(g)
	local a = g.AnchorPoint
	local curPX = (g.AbsolutePosition.X - origin.X) / pp.X + a.X * (g.AbsoluteSize.X / pp.X)
	local curPY = (g.AbsolutePosition.Y - origin.Y) / pp.Y + a.Y * (g.AbsoluteSize.Y / pp.Y)
	record("Edit position/size", function()
		g.Position = UDim2.fromScale(px or curPX, py or curPY)
		if sizeMode == "offset" then
			g.Size = UDim2.fromOffset(
				sw or math.round(g.AbsoluteSize.X),
				sh or math.round(g.AbsoluteSize.Y))
		else
			g.Size = UDim2.fromScale(
				sw or (g.AbsoluteSize.X / pp.X),
				sh or (g.AbsoluteSize.Y / pp.Y))
		end
	end)
	readFromElement()
end
fX.FocusLost:Connect(commitFields)
fY.FocusLost:Connect(commitFields)
fW.FocusLost:Connect(commitFields)
fH.FocusLost:Connect(commitFields)

-- quick actions
local function quickBtn(label, order)
	local b = Instance.new("TextButton")
	b.Text = label
	b.Font = Enum.Font.Gotham
	b.TextSize = 12
	b.AutoButtonColor = false
	b.TextColor3 = COL.text
	b.BackgroundColor3 = COL.field
	b.Size = UDim2.new(1, 0, 0, 30)
	b.LayoutOrder = order
	b.Parent = ps
	corner(b, 7)
	b.BorderSizePixel = 0
	b.MouseEnter:Connect(function()
		if b:GetAttribute("active") ~= true then b.BackgroundColor3 = COL.stroke end
	end)
	b.MouseLeave:Connect(function()
		if b:GetAttribute("active") ~= true then b.BackgroundColor3 = COL.field end
	end)
	return b
end
quickBtn("Fit to parent", 4).MouseButton1Click:Connect(function()
	local g = firstSelectedGui()
	if not g then setStatus("Select a UI element first.", COL.err) return end
	record("Fit to parent", function()
		g.AnchorPoint = Vector2.new(0, 0)
		g.Position = UDim2.fromScale(0, 0)
		g.Size = UDim2.fromScale(1, 1)
	end)
	readFromElement()
	setStatus("Filled its parent.", COL.ok)
end)
-- SIZE MODE toggle (persistent). Scale = holds at any screen/viewport size;
-- Offset = locked pixels. Default is Scale so edits stay responsive.
local sBtnScale = quickBtn("Size: responsive — fits any screen", 5)
local sBtnOffset = quickBtn("Size: fixed pixels", 6)
local function refreshSizeMode()
	sBtnScale:SetAttribute("active", sizeMode == "scale")
	sBtnOffset:SetAttribute("active", sizeMode == "offset")
	sBtnScale.BackgroundColor3 = (sizeMode == "scale") and COL.accent or COL.field
	sBtnOffset.BackgroundColor3 = (sizeMode == "offset") and COL.accent or COL.field
end
sBtnScale.MouseButton1Click:Connect(function()
	if not firstSelectedGui() then setStatus("Select a UI element first.", COL.err) return end
	sizeMode = "scale"
	refreshSizeMode()
	record("Size to Scale", applyToElement)
	readFromElement()
	setStatus("Size is responsive (Scale) — holds at any screen size.", COL.ok)
end)
sBtnOffset.MouseButton1Click:Connect(function()
	if not firstSelectedGui() then setStatus("Select a UI element first.", COL.err) return end
	sizeMode = "offset"
	refreshSizeMode()
	record("Size to Offset", applyToElement)
	readFromElement()
	setStatus("Size is fixed (pixels) — won't scale with the screen.", COL.ok)
end)
refreshSizeMode()

-- ---- ANCHOR ------------------------------------------------------------------
local anchorCard = card("Anchor")
local anchorHint = Instance.new("TextLabel")
anchorHint.BackgroundTransparency = 1
anchorHint.Font = Enum.Font.Gotham
anchorHint.Text = "Snap the element to this spot of its parent — corner, edge or centre. Sets the matching anchor too."
anchorHint.TextSize = 11
anchorHint.TextWrapped = true
anchorHint.TextColor3 = COL.dim
anchorHint.TextXAlignment = Enum.TextXAlignment.Left
anchorHint.Size = UDim2.new(1, 0, 0, 14)
anchorHint.AutomaticSize = Enum.AutomaticSize.Y
anchorHint.LayoutOrder = 1
anchorHint.Parent = anchorCard

local anchorRow = Instance.new("Frame")
anchorRow.BackgroundTransparency = 1
anchorRow.Size = UDim2.new(1, 0, 0, 98)
anchorRow.LayoutOrder = 2
anchorRow.Parent = anchorCard

local anchorBox = Instance.new("Frame")
anchorBox.AnchorPoint = Vector2.new(0.5, 0.5)
anchorBox.Position = UDim2.fromScale(0.5, 0.5)
anchorBox.Size = UDim2.fromOffset(98, 98)
anchorBox.BackgroundColor3 = COL.field
anchorBox.Parent = anchorRow
corner(anchorBox, 10)
stroke(anchorBox, COL.stroke, 1)
local anchorPad = Instance.new("UIPadding")
anchorPad.PaddingLeft = UDim.new(0, 7); anchorPad.PaddingTop = UDim.new(0, 7)
anchorPad.Parent = anchorBox
local ag = Instance.new("UIGridLayout")
ag.CellSize = UDim2.fromOffset(26, 26)
ag.CellPadding = UDim2.fromOffset(3, 3)
ag.SortOrder = Enum.SortOrder.LayoutOrder
ag.Parent = anchorBox

local anchorBtns = {}
local function highlightAnchor()
	local g = firstSelectedGui()
	for _, b in ipairs(anchorBtns) do
		local on = g ~= nil
			and math.abs(b:GetAttribute("ax") - g.AnchorPoint.X) < 0.01
			and math.abs(b:GetAttribute("ay") - g.AnchorPoint.Y) < 0.01
		b:SetAttribute("on", on)
		b.BackgroundColor3 = on and COL.accent or COL.field
		local d = b:FindFirstChild("dot")
		if d then d.BackgroundColor3 = on and COL.text or COL.dim end
	end
end

for i = 0, 8 do
	local cc = i % 3
	local rr = math.floor(i / 3)
	local ax, ay = cc * 0.5, rr * 0.5
	local b = Instance.new("TextButton")
	b.Text = ""
	b.AutoButtonColor = false
	b.BackgroundColor3 = COL.field
	b.LayoutOrder = i + 1
	b.Parent = anchorBox
	b:SetAttribute("ax", ax)
	b:SetAttribute("ay", ay)
	corner(b, 6)
	b.BorderSizePixel = 0
	local dot = Instance.new("Frame")
	dot.Name = "dot"
	dot.AnchorPoint = Vector2.new(ax, ay)
	dot.Position = UDim2.new(ax, (0.5 - ax) * 8, ay, (0.5 - ay) * 8)
	dot.Size = UDim2.fromOffset(7, 7)
	dot.BackgroundColor3 = COL.dim
	dot.Parent = b
	corner(dot, 4)
	anchorBtns[i + 1] = b
	b.MouseEnter:Connect(function()
		if b:GetAttribute("on") ~= true then b.BackgroundColor3 = COL.stroke end
	end)
	b.MouseLeave:Connect(function()
		if b:GetAttribute("on") ~= true then b.BackgroundColor3 = COL.field end
	end)
	b.MouseButton1Click:Connect(function()
		local g = firstSelectedGui()
		if not g then setStatus("Select a UI element first.", COL.err) return end
		record("Snap to parent", function()
			-- move the element to this spot of the parent AND set the anchor there:
			-- anchor (ax,ay) placed at parent scale (ax,ay) sits it flush to that
			-- corner/edge/centre. Pure scale, so no GuiInset double-count.
			g.AnchorPoint = Vector2.new(ax, ay)
			g.Position = UDim2.fromScale(ax, ay)
		end)
		readFromElement()
		highlightAnchor()
		local where = ({ [0] = "left", [0.5] = "centre", [1] = "right" })[ax]
			.. " / " .. ({ [0] = "top", [0.5] = "middle", [1] = "bottom" })[ay]
		setStatus("Snapped to " .. where .. " of parent.", COL.ok)
	end)
end

-- ---- CHANGE ELEMENT TYPE ----------------------------------------------------
-- ---- SCALE <-> OFFSET ---------------------------------------------------------
-- Built inside a function, not just a do-block: a main-chunk local lives to the
-- end of the file and Luau allows 200 registers per function, so a plain scope
-- would still count against that ceiling. Nothing here is needed outside.
;(function()
-- Scale = a share of the parent, so the element holds its place on any screen.
-- Offset = fixed pixels. Each property below is measured against a DIFFERENT
-- reference; converting against the wrong one is the classic way UI drifts.
local function refFor(inst, prop)
	local p = inst.Parent
	local box = (p and p:IsA("GuiObject")) and p.AbsoluteSize or nil
	if not box then
		local cam = workspace.CurrentCamera
		box = cam and cam.ViewportSize or Vector2.new(1, 1)
	end
	if prop == "CanvasSize" then
		-- CanvasSize.Scale is measured against the frame's PARENT, like Size —
		-- not against the scroll frame itself.
		return parentSize(inst)
	end
	-- Children of a ScrollingFrame resolve Scale against the CANVAS, not the
	-- window: converting against the window silently resizes everything.
	if p and p:IsA("ScrollingFrame") then
		box = p.AbsoluteCanvasSize
	end
	return box
end

-- A stroke's "Scale" is the Framewisp scaler's: it draws FigmaStrokeW * k, where
-- k = the design's height on screen now / its height in Figma. So the attribute
-- must hold the DESIGN width. Writing today's pixels there applied k twice — on
-- any screen bigger than the design every outline swelled, and each Scale click
-- swelled it again (report, 29.09.2026). nil = no scaler runs over this stroke.
local function strokeK(st)
	local screen = st:FindFirstAncestorWhichIsA("LayerCollector")
	if not screen then return nil end
	local root = findManagedRoot(screen)
	if not root or not st:IsDescendantOf(root) then return nil end
	local designH = screen:GetAttribute("BB_DesignH") or root:GetAttribute("BB_DesignH")
	if type(designH) ~= "number" or designH <= 0 then return nil end
	local sm = root:FindFirstChild("FW_Scale") or root:FindFirstChild("FramewispSmooth") or root:FindFirstChild("FWActScale")
	local smScale = (sm and sm:IsA("UIScale") and sm.Scale > 0) and sm.Scale or 1
	local k = root.AbsoluteSize.Y / designH / smScale
	return k > 0 and k or nil
end
local function strokeShort(st) -- what Roblox measures a ScaledSize stroke against
	local host = st.Parent
	if not (host and host:IsA("GuiObject")) then return 0 end
	return math.min(host.AbsoluteSize.X, host.AbsoluteSize.Y)
end
local function strokeScaledSize(st)
	local ok, mode = pcall(function() return st.StrokeSizingMode end)
	return ok and mode == Enum.StrokeSizingMode.ScaledSize
end

local function toScaleU(u, ref)
	if ref <= 0 then return u end
	return UDim.new(u.Scale + u.Offset / ref, 0)
end
local function toOffsetU(u, ref)
	return UDim.new(0, math.floor(u.Scale * ref + u.Offset + 0.5))
end
local function convU2(v, refX, refY, toScale)
	if toScale then
		return UDim2.new(toScaleU(v.X, refX), toScaleU(v.Y, refY))
	end
	return UDim2.new(toOffsetU(v.X, refX), toOffsetU(v.Y, refY))
end

-- what the chips can turn on; order is the order they are drawn
-- Rewrite one instance's properties. Returns how many it actually touched.
local function convertInstance(inst, toScale, wants)
	local n = 0
	if inst:IsA("GuiObject") then
		if wants("Position") or wants("Size") then
			local ref = refFor(inst, "Size")
			if wants("Position") then
				inst.Position = convU2(inst.Position, ref.X, ref.Y, toScale)
				n = n + 1
			end
			if wants("Size") then
				inst.Size = convU2(inst.Size, ref.X, ref.Y, toScale)
				n = n + 1
			end
		end
		if wants("CanvasSize") and inst:IsA("ScrollingFrame") then
			local ref = refFor(inst, "CanvasSize")
			inst.CanvasSize = convU2(inst.CanvasSize, ref.X, ref.Y, toScale)
			n = n + 1
		end
	elseif inst:IsA("UIPadding") then
		if wants("Padding") then
			local box = (inst.Parent and inst.Parent:IsA("GuiObject")) and inst.Parent.AbsoluteSize or Vector2.new(1, 1)
			local f = toScale and toScaleU or toOffsetU
			inst.PaddingLeft = f(inst.PaddingLeft, box.X)
			inst.PaddingRight = f(inst.PaddingRight, box.X)
			inst.PaddingTop = f(inst.PaddingTop, box.Y)
			inst.PaddingBottom = f(inst.PaddingBottom, box.Y)
			n = n + 1
		end
	elseif inst:IsA("UIGridLayout") then
		local host = inst.Parent
		local box = (host and host:IsA("ScrollingFrame")) and host.AbsoluteCanvasSize
			or ((host and host:IsA("GuiObject")) and host.AbsoluteSize or Vector2.new(1, 1))
		if wants("CellSize") then
			inst.CellSize = convU2(inst.CellSize, box.X, box.Y, toScale)
			n = n + 1
		end
		if wants("CellPadding") then
			inst.CellPadding = convU2(inst.CellPadding, box.X, box.Y, toScale)
			n = n + 1
		end
	elseif inst:IsA("UIListLayout") then
		if wants("CellPadding") then
			local host = inst.Parent
			local box = (host and host:IsA("GuiObject")) and host.AbsoluteSize or Vector2.new(1, 1)
			local ref = (inst.FillDirection == Enum.FillDirection.Horizontal) and box.X or box.Y
			inst.Padding = toScale and toScaleU(inst.Padding, ref) or toOffsetU(inst.Padding, ref)
			n = n + 1
		end
	elseif inst:IsA("UIStroke") then
		if wants("UIStroke") then
			-- Scale: the outline keeps the width it shows NOW and grows with the UI from
			-- here. Offset: locked pixels, again at the width it shows now.
			if toScale then
				if not strokeScaledSize(inst) then -- already a fraction of its parent: nothing to do
					local k = strokeK(inst)
					if k then
						if inst:GetAttribute("FigmaTextStrokeW") == nil then
							inst:SetAttribute("FigmaStrokeW", inst.Thickness / k)
						end -- a text outline keeps its Figma width: its pixels also carry the label's spill
						inst:SetAttribute("FW_StrokeOwn", nil)
						inst:SetAttribute("FW_StrokeMine", inst.Thickness)
						n = n + 1
					else
						-- no Framewisp scaler runs here (a hand-made UI): Roblox scales it itself
						local short = strokeShort(inst)
						local px = inst.Thickness
						if short > 0 and pcall(function() inst.StrokeSizingMode = Enum.StrokeSizingMode.ScaledSize end) then
							inst.Thickness = px / short
							-- the mark every scaler and effect reads: "this Thickness is a fraction"
							inst:SetAttribute("FW_StrokeScaled", true)
							n = n + 1
						end
					end
				end
			else
				if strokeScaledSize(inst) then
					local px = inst.Thickness * strokeShort(inst)
					if px > 0 and pcall(function() inst.StrokeSizingMode = Enum.StrokeSizingMode.FixedSize end) then
						inst.Thickness = px
						inst:SetAttribute("FW_StrokeScaled", nil)
						n = n + 1
					end
				end
				if (inst:GetAttribute("FigmaStrokeW") ~= nil or inst:GetAttribute("FigmaTextStrokeW") ~= nil)
					and not inst:GetAttribute("FW_StrokeOwn") then
					inst:SetAttribute("FW_StrokeOwn", true) -- both scalers leave an owned stroke alone; Scale takes it back
					n = n + 1
				end
			end
		end
	elseif inst:IsA("UICorner") then
		if wants("CornerRadius") then
			local host = inst.Parent
			local box = (host and host:IsA("GuiObject")) and host.AbsoluteSize or Vector2.new(1, 1)
			-- Roblox resolves a corner against the SHORTER side and clamps at half
			local side = math.max(1, math.min(box.X, box.Y))
			inst.CornerRadius = toScale and toScaleU(inst.CornerRadius, side) or toOffsetU(inst.CornerRadius, side)
			n = n + 1
		end
	end
	return n
end

local soCard = card("Scale & offset")

-- Scale | Offset — the direction the chosen property is converted to.
local soMode = "scale"
local soSeg = Instance.new("Frame")
soSeg.BackgroundTransparency = 1
soSeg.Size = UDim2.new(1, 0, 0, 30)
soSeg.LayoutOrder = 1
soSeg.Parent = soCard
local soSegLay = Instance.new("UIListLayout")
soSegLay.FillDirection = Enum.FillDirection.Horizontal
soSegLay.Padding = UDim.new(0, 8)
soSegLay.Parent = soSeg

local soBtnScale, soBtnOffset
local function paintMode()
	soBtnScale.BackgroundColor3 = (soMode == "scale") and COL.accent or COL.field
	soBtnOffset.BackgroundColor3 = (soMode == "offset") and COL.accent or COL.field
	soBtnScale.TextColor3 = (soMode == "scale") and COL.text or COL.dim
	soBtnOffset.TextColor3 = (soMode == "offset") and COL.text or COL.dim
end
local function segBtn(label, order)
	local b = Instance.new("TextButton")
	b.AutoButtonColor = false
	b.Font = Enum.Font.GothamBold
	b.Text = label
	b.TextSize = 12
	b.TextColor3 = COL.text
	b.BackgroundColor3 = COL.field
	b.Size = UDim2.new(0.5, -4, 1, 0)
	b.LayoutOrder = order
	b.Parent = soSeg
	corner(b, 7)
	b.BorderSizePixel = 0
	return b
end
soBtnScale = segBtn("Scale", 1)
soBtnOffset = segBtn("Offset", 2)

-- the property this applies to
local SO_PROPS = {
	{ key = "All", label = "Everything" },
	{ key = "Position", label = "Position" },
	{ key = "Size", label = "Size" },
	{ key = "CellSize", label = "CellSize" },
	{ key = "Padding", label = "Padding" },
	{ key = "CellPadding", label = "CellPadding" },
	{ key = "CornerRadius", label = "CornerRadius" },
	{ key = "UIStroke", label = "UIStroke" },
	{ key = "CanvasSize", label = "CanvasSize" },
}
local soPick = "All"
local soDeep = true

local soDrop = Instance.new("TextButton")
soDrop.AutoButtonColor = false
soDrop.Font = Enum.Font.GothamBold
soDrop.Text = "Everything"
soDrop.TextSize = 12
soDrop.TextColor3 = COL.text
soDrop.BackgroundColor3 = COL.field
soDrop.Size = UDim2.new(1, 0, 0, 30)
soDrop.LayoutOrder = 2
soDrop.Parent = soCard
corner(soDrop, 7)
soDrop.BorderSizePixel = 0
local soArrow = Instance.new("TextLabel")
soArrow.BackgroundTransparency = 1
soArrow.Font = Enum.Font.GothamBold
soArrow.Text = "v"
soArrow.TextSize = 11
soArrow.TextColor3 = COL.dim
soArrow.AnchorPoint = Vector2.new(1, 0.5)
soArrow.Position = UDim2.new(1, -10, 0.5, 0)
soArrow.Size = UDim2.fromOffset(12, 12)
soArrow.Parent = soDrop

local soList = Instance.new("Frame")
soList.BackgroundTransparency = 1
soList.Size = UDim2.new(1, 0, 0, 0)
soList.AutomaticSize = Enum.AutomaticSize.Y
soList.Visible = false
soList.LayoutOrder = 3
soList.Parent = soCard
local soListLay = Instance.new("UIListLayout")
soListLay.SortOrder = Enum.SortOrder.LayoutOrder
soListLay.Padding = UDim.new(0, 4)
soListLay.Parent = soList

for i, d in ipairs(SO_PROPS) do
	local b = Instance.new("TextButton")
	b.AutoButtonColor = false
	b.Font = Enum.Font.Gotham
	b.Text = d.label
	b.TextSize = 11.5
	b.TextColor3 = COL.text
	b.TextXAlignment = Enum.TextXAlignment.Left
	b.BackgroundColor3 = COL.field
	b.Size = UDim2.new(1, 0, 0, 26)
	b.LayoutOrder = i
	b.Parent = soList
	corner(b, 6)
	local bp = Instance.new("UIPadding")
	bp.PaddingLeft = UDim.new(0, 10)
	bp.Parent = b
	b.MouseEnter:Connect(function() b.BackgroundColor3 = COL.stroke end)
	b.MouseLeave:Connect(function() b.BackgroundColor3 = COL.field end)
	b.MouseButton1Click:Connect(function()
		soPick = d.key
		soDrop.Text = d.label
		soList.Visible = false
	end)
end
soDrop.MouseButton1Click:Connect(function()
	soList.Visible = not soList.Visible
	soArrow.Text = soList.Visible and "^" or "v"
end)

local soDeepBtn = Instance.new("TextButton")
soDeepBtn.AutoButtonColor = false
soDeepBtn.Font = Enum.Font.Gotham
soDeepBtn.Text = "Everything inside too"
soDeepBtn.TextSize = 11
soDeepBtn.TextColor3 = COL.text
soDeepBtn.BackgroundColor3 = COL.accent
soDeepBtn.Size = UDim2.new(1, 0, 0, 26)
soDeepBtn.LayoutOrder = 4
soDeepBtn.Parent = soCard
corner(soDeepBtn, 7)
soDeepBtn.BorderSizePixel = 0
soDeepBtn.MouseButton1Click:Connect(function()
	soDeep = not soDeep
	soDeepBtn.BackgroundColor3 = soDeep and COL.accent or COL.field
	soDeepBtn.TextColor3 = soDeep and COL.text or COL.dim
	soDeepBtn.Text = soDeep and "Everything inside too" or "Only the selected element"
end)

local function wants(key)
	return soPick == "All" or soPick == key
end

local soReact
local function runConvert(toScale, btn)
	local roots = {}
	for _, s2 in ipairs(Selection:Get()) do
		-- a UIStroke, UICorner, UIPadding or layout picked in the Explorer is what the
		-- person means to convert: it is not a GuiObject, and dropping it left
		-- "Nothing selected" on screen with the stroke highlighted (29.09.2026)
		if s2:IsA("GuiObject") or s2:IsA("UIComponent") then table.insert(roots, s2) end
	end
	if #roots == 0 then
		setStatus("Select a UI element first.", COL.dim)
		if btn then soReact(btn, "Nothing selected — pick a UI element (or its UIStroke, UICorner, UIPadding) in the Explorer first.", COL.dim) end
		return
	end
	local touched, elements = 0, 0
	record(toScale and "Convert to Scale" or "Convert to Offset", function()
		local seen = {}
		local function visit(inst)
			if seen[inst] then return end
			seen[inst] = true
			local n = convertInstance(inst, toScale, wants)
			if n > 0 then
				touched = touched + n
				elements = elements + 1
			end
			if soDeep then
				for _, c in ipairs(inst:GetChildren()) do visit(c) end
			else
				-- a corner, a padding or a layout is a CHILD, not a property:
				-- "only this element" still has to reach its own modifiers
				for _, c in ipairs(inst:GetChildren()) do
					if c:IsA("UIComponent") then
						local n2 = convertInstance(c, toScale, wants)
						if n2 > 0 then touched = touched + n2 end
					end
				end
			end
		end
		for _, r in ipairs(roots) do visit(r) end
	end)
	readFromElement()
	local msg, col
	if touched == 0 then
		-- Name the property that was asked for: the usual cause is a filter matching
		-- nothing in this selection, not a button that failed to fire.
		msg = (soPick == "All")
			and ("Nothing to convert — everything here is already " .. (toScale and "Scale" or "Offset") .. ".")
			or ("Nothing to convert — no " .. soPick .. " here, or it is already " .. (toScale and "Scale" or "Offset") .. ".")
		col = COL.dim
	else
		msg = ("%s → %s: %d %s on %d element%s."):format(
			(soPick == "All") and "Everything" or soPick,
			toScale and "Scale" or "Offset", touched,
			touched == 1 and "property" or "properties",
			elements, elements == 1 and "" or "s")
		col = COL.ok
	end
	setStatus(msg, col)
	if btn then soReact(btn, msg, col) end
end

-- The panel's status line lives at the very bottom, often scrolled out of sight, so
-- a click here looked like nothing happened at all. Answer next to the buttons.
local soResult = Instance.new("TextLabel")
soResult.BackgroundTransparency = 1
soResult.Font = Enum.Font.GothamMedium
soResult.Text = ""
soResult.TextSize = 11
soResult.TextColor3 = COL.dim
soResult.TextWrapped = true
soResult.TextXAlignment = Enum.TextXAlignment.Left
soResult.Size = UDim2.new(1, 0, 0, 0)
soResult.AutomaticSize = Enum.AutomaticSize.Y
soResult.Visible = false
soResult.LayoutOrder = 5
soResult.Parent = soCard

-- ...and the button itself answers for a moment: colour, then its own label back.
-- The token guards a second click landing while the first is still counting down.
local soBeat = 0
function soReact(btn, msg, col) -- fills the forward local declared above runConvert
	soResult.Text = msg
	soResult.TextColor3 = col
	soResult.Visible = true
	-- Only a real conversion touches the button. "Nothing selected" and "nothing
	-- matched" are not failures — they are the panel telling you where you are, and
	-- flashing a red button at that reads as if something broke.
	if col ~= COL.ok then return end
	soBeat = soBeat + 1
	local beat = soBeat
	local label = (btn == soBtnScale) and "Scale" or "Offset"
	btn.Text = "✓  " .. label
	btn.BackgroundColor3 = COL.ok
	btn.TextColor3 = COL.field
	task.delay(0.9, function()
		if beat ~= soBeat then return end
		btn.Text = label
		paintMode()
	end)
end

soBtnScale.MouseButton1Click:Connect(function()
	soMode = "scale"; paintMode(); runConvert(true, soBtnScale)
end)
soBtnOffset.MouseButton1Click:Connect(function()
	soMode = "offset"; paintMode(); runConvert(false, soBtnOffset)
end)
paintMode()

local soHint = Instance.new("TextLabel")
soHint.BackgroundTransparency = 1
soHint.Font = Enum.Font.Gotham
soHint.Text = "Scale keeps a share of the parent, so it holds on any screen. Offset is fixed pixels. Pick a property, then a direction."
soHint.TextSize = 11
soHint.TextColor3 = COL.dim
soHint.TextWrapped = true
soHint.TextXAlignment = Enum.TextXAlignment.Left
soHint.Size = UDim2.new(1, 0, 0, 0)
soHint.AutomaticSize = Enum.AutomaticSize.Y
soHint.LayoutOrder = 6 -- the answer to the last click sits above the standing hint
soHint.Parent = soCard

-- ---- QUICK ACTIONS -----------------------------------------------------------
local qaCard = card("Quick actions")
local function qaBtn(label, order, fn)
	local b = Instance.new("TextButton")
	b.AutoButtonColor = false
	b.Font = Enum.Font.Gotham
	b.Text = label
	b.TextSize = 12
	b.TextColor3 = COL.text
	b.BackgroundColor3 = COL.field
	b.Size = UDim2.new(1, 0, 0, 30)
	b.LayoutOrder = order
	b.Parent = qaCard
	corner(b, 7)
	b.BorderSizePixel = 0
	b.MouseEnter:Connect(function() b.BackgroundColor3 = COL.stroke end)
	b.MouseLeave:Connect(function() b.BackgroundColor3 = COL.field end)
	b.MouseButton1Click:Connect(function()
		local g = firstSelectedGui()
		if not g then setStatus("Select a UI element first.", COL.err) return end
		record(label, function() fn(g) end)
		readFromElement()
	end)
	return b
end

qaBtn("Remove background", 1, function(g)
	g.BackgroundTransparency = 1
	setStatus("Background hidden — the element still holds its children.", COL.ok)
end)
qaBtn("Lock aspect ratio", 2, function(g)
	local c = g:FindFirstChildWhichIsA("UIAspectRatioConstraint")
	if not c then
		c = Instance.new("UIAspectRatioConstraint")
		c.Parent = g
	end
	local sz = g.AbsoluteSize
	c.AspectRatio = (sz.Y > 0) and (sz.X / sz.Y) or 1
	c.DominantAxis = Enum.DominantAxis.Width
	setStatus(("Locked at %.3f — it keeps this shape on every screen."):format(c.AspectRatio), COL.ok)
end)
qaBtn("Unlock aspect ratio", 3, function(g)
	local c = g:FindFirstChildWhichIsA("UIAspectRatioConstraint")
	if c then
		c:Destroy()
		setStatus("Aspect lock removed.", COL.ok)
	else
		setStatus("This element had no aspect lock.", COL.dim)
	end
end)
qaBtn("Text: fit the box (TextScaled)", 4, function(g)
	if not (g:IsA("TextLabel") or g:IsA("TextButton") or g:IsA("TextBox")) then
		setStatus("That works on text elements only.", COL.err)
		return
	end
	g.TextScaled = not g.TextScaled
	setStatus(g.TextScaled and "TextScaled on — the text fills its box." or "TextScaled off — TextSize is back in charge.", COL.ok)
end)
end)()

-- ---- IMAGE (ScaleType) -------------------------------------------------------
-- Figma fills in Fill mode arrive as ScaleType=Crop: when shrunk, Roblox cuts a
-- window out of the art instead of scaling it ("my image gets cropped"). This
-- fixes it in one click; undo with Ctrl+Z.
local imgCard = card("IMAGE")
imgCard.Visible = false
local imgHint = Instance.new("TextLabel")
imgHint.BackgroundTransparency = 1
imgHint.Font = Enum.Font.Gotham
imgHint.Text = "How the art fills its box. Fit scales it with the box, Crop windows into it, Stretch distorts."
imgHint.TextSize = 10.5
imgHint.TextWrapped = true
imgHint.TextColor3 = COL.dim
imgHint.TextXAlignment = Enum.TextXAlignment.Left
imgHint.Size = UDim2.new(1, 0, 0, 14)
imgHint.AutomaticSize = Enum.AutomaticSize.Y
imgHint.LayoutOrder = 1
imgHint.Parent = imgCard

local imgRow = Instance.new("Frame")
imgRow.BackgroundTransparency = 1
imgRow.Size = UDim2.new(1, 0, 0, 30)
imgRow.LayoutOrder = 2
imgRow.Parent = imgCard
local imgRowL = Instance.new("UIListLayout")
imgRowL.FillDirection = Enum.FillDirection.Horizontal
imgRowL.Padding = UDim.new(0, 8)
imgRowL.SortOrder = Enum.SortOrder.LayoutOrder
imgRowL.Parent = imgRow

local IMG_MODES = {
	{ label = "Fit", mode = Enum.ScaleType.Fit },
	{ label = "Crop", mode = Enum.ScaleType.Crop },
	{ label = "Stretch", mode = Enum.ScaleType.Stretch },
}
local imgBtns = {}
local function isImageGui(g)
	return g ~= nil and (g:IsA("ImageLabel") or g:IsA("ImageButton"))
end
local function refreshImgMode()
	local g = firstSelectedGui()
	local ok = isImageGui(g)
	imgCard.Visible = ok
	if not ok then return end
	for _, b in ipairs(imgBtns) do
		local on = g.ScaleType == b.mode
		b.btn:SetAttribute("on", on)
		b.btn.BackgroundColor3 = on and COL.accent or COL.field
	end
end
for i, m in ipairs(IMG_MODES) do
	local b = Instance.new("TextButton")
	b.Text = m.label
	b.Font = Enum.Font.Gotham
	b.TextSize = 12
	b.AutoButtonColor = false
	b.TextColor3 = COL.text
	b.BackgroundColor3 = COL.field
	b.Size = UDim2.new(1 / 3, -6, 1, 0)
	b.LayoutOrder = i
	b.Parent = imgRow
	corner(b, 7)
	b.BorderSizePixel = 0
	b.MouseEnter:Connect(function()
		if b:GetAttribute("on") ~= true then b.BackgroundColor3 = COL.stroke end
	end)
	b.MouseLeave:Connect(function()
		if b:GetAttribute("on") ~= true then b.BackgroundColor3 = COL.field end
	end)
	table.insert(imgBtns, { btn = b, mode = m.mode })
	b.MouseButton1Click:Connect(function()
		local g = firstSelectedGui()
		if not isImageGui(g) then return end
		record("Image scale mode", function() g.ScaleType = m.mode end)
		refreshImgMode()
		setStatus("Image scaling: " .. m.label .. ".", COL.ok)
	end)
end

local ccCard = card("Element type")
local ccGrid = Instance.new("Frame")
ccGrid.BackgroundTransparency = 1
ccGrid.Size = UDim2.new(1, 0, 0, 0)
ccGrid.AutomaticSize = Enum.AutomaticSize.Y
ccGrid.LayoutOrder = 1
ccGrid.Parent = ccCard
local ccLayout = Instance.new("UIGridLayout")
ccLayout.CellSize = UDim2.new(0.5, -4, 0, 34)
ccLayout.CellPadding = UDim2.fromOffset(8, 8)
ccLayout.SortOrder = Enum.SortOrder.LayoutOrder
ccLayout.Parent = ccGrid

for i, cls in ipairs(CONVERT_CLASSES) do
	local b = Instance.new("TextButton")
	b.Text = ""
	b.AutoButtonColor = false
	b.BackgroundColor3 = COL.field
	b.LayoutOrder = i
	b.Parent = ccGrid
	corner(b, 8)
	b.BorderSizePixel = 0
	local bl = Instance.new("UIListLayout")
	bl.FillDirection = Enum.FillDirection.Horizontal
	bl.VerticalAlignment = Enum.VerticalAlignment.Center
	bl.Padding = UDim.new(0, 6)
	bl.Parent = b
	local bp = Instance.new("UIPadding")
	bp.PaddingLeft = UDim.new(0, 8)
	bp.Parent = b
	local ic = Instance.new("ImageLabel")
	ic.BackgroundTransparency = 1
	ic.Size = UDim2.fromOffset(16, 16)
	classIcon(ic, cls)
	ic.Parent = b
	local nm = Instance.new("TextLabel")
	nm.BackgroundTransparency = 1
	nm.Font = Enum.Font.Gotham
	nm.Text = cls
	nm.TextSize = 10.5
	nm.TextColor3 = COL.text
	nm.TextXAlignment = Enum.TextXAlignment.Left
	nm.TextTruncate = Enum.TextTruncate.AtEnd
	nm.Size = UDim2.new(1, -26, 1, 0)
	nm.Parent = b
	b.MouseEnter:Connect(function() b.BackgroundColor3 = COL.stroke end)
	b.MouseLeave:Connect(function() b.BackgroundColor3 = COL.field end)
	b.MouseButton1Click:Connect(function()
		local g = firstSelectedGui()
		if not g then setStatus("Select a UI element first.", COL.err) return end
		if g.ClassName == cls then setStatus("Already a " .. cls .. ".", COL.dim) return end
		local from = g.ClassName
		local ok, err = record("Convert to " .. cls, function()
			local newInst = convertClass(g, cls)
			Selection:Set({ newInst })
		end)
		if ok then
			setStatus(from .. " to " .. cls, COL.ok)
		else
			setStatus("Convert failed: " .. tostring(err), COL.err)
		end
	end)
end

-- ---- status -----------------------------------------------------------------
tstatus = Instance.new("TextLabel")
tstatus.Text = "Drag the box to move it, pull the dots to resize. Everything is undo-able (Ctrl+Z)."
tstatus.Font = Enum.Font.Gotham
tstatus.TextSize = 11
tstatus.TextWrapped = true
tstatus.TextColor3 = COL.dim
tstatus.BackgroundTransparency = 1
tstatus.Size = UDim2.new(1, 0, 0, 28)
tstatus.AutomaticSize = Enum.AutomaticSize.Y
tstatus.TextYAlignment = Enum.TextYAlignment.Top
tstatus.TextXAlignment = Enum.TextXAlignment.Left
tstatus.LayoutOrder = ord()
tstatus.Parent = tcontent

local function refreshSel()
	local g = firstSelectedGui()
	if g then
		selText.Text = g.ClassName .. "  (" .. g.Name .. ")"
		selText.TextColor3 = COL.text
		classIcon(selIcon, g.ClassName)
		box.Visible = true
		UI.emptyStage.Visible = false
		readFromElement()
	else
		selText.Text = "Select a UI element to edit"
		selText.TextColor3 = COL.dim
		selIcon.Visible = false
		box.Visible = false
		UI.emptyStage.Visible = true
	end
	highlightAnchor()
	refreshImgMode()
	rebuildGuides()
end
Selection.SelectionChanged:Connect(refreshSel)
refreshSel()

toolsBtn.Click:Connect(function()
	toolsWidget.Enabled = not toolsWidget.Enabled
	if toolsWidget.Enabled then
		refreshSel()
	end
end)
