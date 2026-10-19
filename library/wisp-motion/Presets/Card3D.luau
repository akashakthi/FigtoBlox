--!strict
--[[
	WispMotion: Presets.Card3D
	True 3D perspective projection reverse-engineered from Framewisp:
	
	How it works:
	1. The 2D GuiObject is mounted on an invisible Part anchored in front of the Camera.
	2. A SurfaceGui (AlwaysOnTop=true, Face=Back) renders the card in true 3D perspective.
	3. An invisible proxy slot maintains the card's original place in the 2D layout.
	4. On RenderStepped, the Part's CFrame is projected exactly onto the screen coordinates,
	   and dynamically pitches & yaws based on mouse cursor distance from the card center.
	5. Touch devices get smooth sinusoidal breathing sway.
]]

local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local GuiService = game:GetService("GuiService")
local Players = game:GetService("Players")

local Card3D = {}

export type Card3DConfig = {
	maxTilt: number?,
	smooth: number?,
	dist: number?,
	sway: number?,
	basePitch: number?,
	baseYaw: number?,
}

type TrackedCard = {
	card: GuiObject,
	slot: Frame,
	part: Part,
	sg: SurfaceGui,
	config: any,
	tiltX: number,
	tiltY: number,
}

local rig: Folder? = nil
local trackedCards: { TrackedCard } = {}
local isBound = false

local function ensureRig(): Folder
	if not rig or not rig.Parent then
		local found = workspace:FindFirstChild("WispCards3D")
		if found and found:IsA("Folder") then
			rig = found
		else
			rig = Instance.new("Folder")
			rig.Name = "WispCards3D"
			rig.Parent = workspace
		end
	end
	return rig :: Folder
end

-- Project 2D card into 3D world space
function Card3D.Attach(card: GuiObject, config: Card3DConfig?): () -> ()
	local player = Players.LocalPlayer
	if not player then return function() end end
	local playerGui = player:FindFirstChildOfClass("PlayerGui")
	if not playerGui then return function() end end

	local parent = card.Parent
	if not parent or not parent:IsA("GuiObject") then return function() end end

	local cfg = {
		maxTilt = (config and config.maxTilt) or 8.0,
		smooth = (config and config.smooth) or 10.0,
		dist = (config and config.dist) or 2.0,
		sway = (config and config.sway) or 2.0,
		basePitch = (config and config.basePitch) or 0.0,
		baseYaw = (config and config.baseYaw) or 0.0,
	}

	-- 1. Create 2D Layout Slot
	local slot = Instance.new("Frame")
	slot.Name = card.Name .. "_3DSlot"
	slot.BackgroundTransparency = 1
	slot.BorderSizePixel = 0
	slot.Size = card.Size
	slot.Position = card.Position
	slot.AnchorPoint = card.AnchorPoint
	slot.LayoutOrder = card.LayoutOrder
	slot.ZIndex = card.ZIndex
	slot:SetAttribute("FW_Owned", true)
	slot:SetAttribute("FW_3DSlot", true)
	slot.Parent = parent

	-- 2. Create invisible Part in Camera space
	local folder = ensureRig()
	local part = Instance.new("Part")
	part.Name = "Card3D_" .. card.Name
	part.Anchored = true
	part.CanCollide = false
	part.CanTouch = false
	part.CastShadow = false
	part.CanQuery = true -- Allows raycasting for SurfaceGui mouse clicks
	part.Transparency = 1
	part.Size = Vector3.new(1, 1, 0.001)
	part.Parent = folder

	-- 3. Create SurfaceGui
	local px = card.AbsoluteSize
	local sg = Instance.new("SurfaceGui")
	sg.Name = "Wisp_Surface3D_" .. card.Name
	sg.ResetOnSpawn = false
	sg.AlwaysOnTop = true
	sg.Face = Enum.NormalId.Back
	sg.SizingMode = Enum.SurfaceGuiSizingMode.FixedSize
	sg.CanvasSize = Vector2.new(math.max(px.X, 32), math.max(px.Y, 32))
	sg.ZIndexBehavior = Enum.ZIndexBehavior.Sibling
	sg.ZOffset = #trackedCards + 1
	sg.Adornee = part
	sg.Parent = playerGui

	-- 4. Move card into SurfaceGui
	card.AnchorPoint = Vector2.new(0.5, 0.5)
	card.Position = UDim2.fromScale(0.5, 0.5)
	card.Size = UDim2.fromScale(1, 1)
	card.Parent = sg

	local entry: TrackedCard = {
		card = card,
		slot = slot,
		part = part,
		sg = sg,
		config = cfg,
		tiltX = 0,
		tiltY = 0,
	}
	table.insert(trackedCards, entry)

	-- Return detach handle
	return function()
		local idx = table.find(trackedCards, entry)
		if idx then table.remove(trackedCards, idx) end
		card.Parent = slot.Parent
		card.Position = slot.Position
		card.Size = slot.Size
		card.AnchorPoint = slot.AnchorPoint
		slot:Destroy()
		sg:Destroy()
		part:Destroy()
	end
end

-- Render loop to step 3D CFrame
function Card3D.Step(dt: number)
	if #trackedCards == 0 then return end

	local cam = workspace.CurrentCamera
	if not cam then return end
	local vp = cam.ViewportSize
	if vp.Y <= 0 then return end

	local tanHalf = math.tan(math.rad(cam.FieldOfView) * 0.5)
	local mouse = UserInputService:GetMouseLocation()
	local inset = GuiService:GetGuiInset()
	local isTouch = UserInputService.TouchEnabled and not UserInputService.MouseEnabled

	for i = #trackedCards, 1, -1 do
		local tc = trackedCards[i]
		if not tc.slot.Parent then
			tc.part:Destroy()
			tc.sg:Destroy()
			table.remove(trackedCards, i)
			continue
		end

		local slot = tc.slot
		local cfg = tc.config
		local dist = cfg.dist

		local spp = (2 * dist * tanHalf) / vp.Y
		local rp = slot.AbsolutePosition + inset
		local rs = slot.AbsoluteSize

		-- Keep SurfaceGui canvas size in sync
		local wantW = math.floor(rs.X + 0.5)
		local wantH = math.floor(rs.Y + 0.5)
		if math.abs(tc.sg.CanvasSize.X - wantW) > 2 or math.abs(tc.sg.CanvasSize.Y - wantH) > 2 then
			tc.sg.CanvasSize = Vector2.new(math.max(wantW, 16), math.max(wantH, 16))
		end

		local cx = rp.X + rs.X * 0.5
		local cy = rp.Y + rs.Y * 0.5

		local targetPitch = cfg.basePitch
		local targetYaw = cfg.baseYaw

		if isTouch then
			local t = os.clock()
			targetPitch += math.sin(t * 1.0 + i) * cfg.sway
			targetYaw += math.cos(t * 0.8 + i) * cfg.sway
		else
			local nx = (mouse.X - cx) / math.max(rs.X * 0.5, 1)
			local ny = (mouse.Y - cy) / math.max(rs.Y * 0.5, 1)
			if math.abs(nx) <= 1.2 and math.abs(ny) <= 1.2 then
				targetPitch += -ny * cfg.maxTilt
				targetYaw += nx * cfg.maxTilt
			end
		end

		local alpha = 1 - math.exp(-dt * cfg.smooth)
		tc.tiltX += (targetPitch - tc.tiltX) * alpha
		tc.tiltY += (targetYaw - tc.tiltY) * alpha

		local sz = Vector3.new(math.max(rs.X * spp, 0.001), math.max(rs.Y * spp, 0.001), 0.001)
		local offX = (cx - vp.X * 0.5) * spp
		local offY = -(cy - vp.Y * 0.5) * spp

		tc.part.Size = sz
		tc.part.CFrame = cam.CFrame
			* CFrame.new(offX, offY, -(dist + sz.Z * 0.5))
			* CFrame.Angles(math.rad(tc.tiltX), math.rad(tc.tiltY), 0)

		-- Match visibility to slot visibility
		tc.sg.Enabled = slot.Visible
	end
end

return Card3D
