--!strict
--[[
	WispMotion: Presets.Interactions
	Micro-interactions reverse-engineered from Framewisp:
	- ButtonFX: Clean texture dimming (Hover=0.8, Press=0.62) + Lift/Turn/Lean
	- Magnet: Spring physics (K=260, C=14) cursor attraction
	- Burst: Radial particle explosion on click/press with zero-allocation pooling
	- Typewriter: Unicode-safe native text reveal via MaxVisibleGraphemes
]]

local UserInputService = game:GetService("UserInputService")
local GuiService = game:GetService("GuiService")
local TweenService = game:GetService("TweenService")

local ChannelComposer = require(script.Parent.Parent.ChannelComposer)
local LayoutSlot = require(script.Parent.Parent.LayoutSlot)
local ParticlePool = require(script.Parent.Parent.ParticlePool)
local SpringMath = require(script.Parent.Parent.SpringMath)

local Interactions = {}

export type ButtonFXConfig = {
	hoverDim: number?,
	pressDim: number?,
	liftPx: number?,
	turnDeg: number?,
}

export type MagnetConfig = {
	pull: number?,
	radius: number?,
}

export type BurstConfig = {
	count: number?,
	life: number?,
	dist: number?,
	size: number?,
	color: Color3?,
	shrink: boolean?,
	spin: number?,
}

export type TypewriterConfig = {
	rate: number?,
	delay: number?,
	pause: number?,
	loop: boolean?,
}

type ActiveMagnet = {
	button: GuiObject,
	pull: number,
	radius: number,
	basePos: UDim2,
	ox: number,
	oy: number,
	vx: number,
	vy: number,
	lastX: number,
	lastY: number,
}

type ActiveParticle = {
	node: GuiObject,
	isImage: boolean,
	t: number,
	life: number,
	x0: number,
	y0: number,
	x1: number,
	y1: number,
	size: number,
	rot0: number,
	spin: number,
	shrink: boolean,
	layer: GuiObject,
}

local activeMagnets: { ActiveMagnet } = {}
local liveParticles: { ActiveParticle } = {}

-- ButtonFX: Smooth dimming & hover lift/turn feedback
function Interactions.ButtonFX(button: GuiButton, config: ButtonFXConfig?)
	LayoutSlot.Wrap(button)

	local hoverDim = (config and config.hoverDim) or 0.8
	local pressDim = (config and config.pressDim) or 0.62
	local liftPx = (config and config.liftPx) or 6.0
	local turnDeg = (config and config.turnDeg) or -5.0

	-- Collect images to dim, excluding _nodim layers
	local imageTargets: { { inst: GuiObject, prop: string, base: Color3 } } = {}
	local function scan(inst: Instance)
		if inst:GetAttribute("FigmaNoDim") or inst:GetAttribute("FW_NoDim") then return end
		if inst:IsA("ImageLabel") or inst:IsA("ImageButton") then
			table.insert(imageTargets, { inst = inst, prop = "ImageColor3", base = inst.ImageColor3 })
		end
		for _, child in ipairs(inst:GetChildren()) do scan(child) end
	end
	scan(button)

	local function setDim(factor: number)
		for _, target in ipairs(imageTargets) do
			local b = target.base
			target.inst.ImageColor3 = Color3.new(b.R * factor, b.G * factor, b.B * factor)
		end
	end

	local basePos = button.Position
	local isHovered = false

	button.MouseEnter:Connect(function()
		isHovered = true
		setDim(hoverDim)
		if liftPx ~= 0 then
			button.Position = basePos + UDim2.fromOffset(0, -liftPx)
		end
		if turnDeg ~= 0 then
			ChannelComposer.SetRotation(button, "r_hover", turnDeg)
		end
		ChannelComposer.SetScale(button, "k_hover", 1.04)
	end)

	button.MouseLeave:Connect(function()
		isHovered = false
		setDim(1.0)
		button.Position = basePos
		ChannelComposer.SetRotation(button, "r_hover", 0)
		ChannelComposer.SetScale(button, "k_hover", 1.0)
	end)

	button.InputBegan:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch then
			setDim(pressDim)
			ChannelComposer.SetScale(button, "k_hover", 0.94)
		end
	end)

	button.InputEnded:Connect(function(input)
		if input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch then
			setDim(isHovered and hoverDim or 1.0)
			ChannelComposer.SetScale(button, "k_hover", isHovered and 1.04 or 1.0)
		end
	end)
end

-- Magnet: Damped spring cursor attraction (K=260, C=14)
function Interactions.Magnet(button: GuiObject, config: MagnetConfig?)
	LayoutSlot.Wrap(button)

	local entry: ActiveMagnet = {
		button = button,
		pull = (config and config.pull) or 0.35,
		radius = (config and config.radius) or 60.0,
		basePos = button.Position,
		ox = 0,
		oy = 0,
		vx = 0,
		vy = 0,
		lastX = 0,
		lastY = 0,
	}
	table.insert(activeMagnets, entry)
end

-- Burst: Radial particle explosion on button press
function Interactions.Burst(button: GuiObject, config: BurstConfig?)
	local count = (config and config.count) or 14
	local life = (config and config.life) or 0.45
	local dist = (config and config.dist) or 48.0
	local size = (config and config.size) or 12.0
	local col = (config and config.color) or Color3.fromRGB(255, 220, 100)
	local shrink = if config and config.shrink ~= nil then config.shrink else true
	local spin = (config and config.spin) or 120.0

	local parent = button.Parent
	if not parent or not parent:IsA("GuiObject") then return end

	-- Find or create burst container layer behind the button
	local layer = parent:FindFirstChild(button.Name .. "_BurstHost") :: Frame?
	if not layer then
		layer = Instance.new("Frame")
		layer.Name = button.Name .. "_BurstHost"
		layer.BackgroundTransparency = 1
		layer.BorderSizePixel = 0
		layer.Size = button.Size
		layer.Position = button.Position
		layer.AnchorPoint = button.AnchorPoint
		layer.ZIndex = math.max(1, button.ZIndex - 1)
		layer:SetAttribute("FW_Owned", true)
		layer.Parent = parent
	end

	local w, h = layer.AbsoluteSize.X, layer.AbsoluteSize.Y
	if w < 1 then w = 1 end
	if h < 1 then h = 1 end

	for i = 1, count do
		local node = ParticlePool.GetDot()
		node.BackgroundColor3 = col
		node.Parent = layer

		local angle = (i / count) * math.pi * 2 + (math.random() - 0.5) * 0.4
		local radius = dist * (0.6 + 0.4 * math.random())

		local cx = w * 0.5
		local cy = h * 0.5
		local tx = cx + math.cos(angle) * radius
		local ty = cy + math.sin(angle) * radius

		local pEntry: ActiveParticle = {
			node = node,
			isImage = false,
			t = 0,
			life = life * (0.8 + 0.4 * math.random()),
			x0 = cx,
			y0 = cy,
			x1 = tx,
			y1 = ty,
			size = size * (0.7 + 0.6 * math.random()),
			rot0 = math.random() * 360,
			spin = (math.random() - 0.5) * spin * 2,
			shrink = shrink,
			layer = layer,
		}
		table.insert(liveParticles, pEntry)
	end
end

-- Typewriter: Native MaxVisibleGraphemes reveal
function Interactions.Typewriter(textLabel: TextLabel, config: TypewriterConfig?)
	local rate = (config and config.rate) or 30.0
	local delayTime = (config and config.delay) or 0.0
	local loop = if config and config.loop ~= nil then config.loop else false
	local pause = (config and config.pause) or 2.0

	task.spawn(function()
		if delayTime > 0 then task.wait(delayTime) end
		while textLabel.Parent do
			local total = utf8.len(textLabel.ContentText) or #textLabel.ContentText
			textLabel.MaxVisibleGraphemes = 0

			local current = 0
			while current < total do
				local dt = task.wait(1 / rate)
				current = math.min(total, current + math.max(1, math.floor(rate * dt)))
				textLabel.MaxVisibleGraphemes = current
			end

			if not loop then break end
			task.wait(pause)
		end
	end)
end

-- RenderStepped update loop for interactions
function Interactions.Step(dt: number)
	-- 1. Step Magnets
	if #activeMagnets > 0 then
		local mouse = UserInputService:GetMouseLocation()
		local inset = GuiService:GetGuiInset()
		local mx, my = mouse.X - inset.X, mouse.Y - inset.Y

		for _, m in ipairs(activeMagnets) do
			local b = m.button
			if b.Parent then
				local p = b.AbsolutePosition
				local sz = b.AbsoluteSize
				local cx = p.X + sz.X * 0.5 - m.ox
				local cy = p.Y + sz.Y * 0.5 - m.oy

				local dx, dy = mx - cx, my - cy
				local nearX = math.abs(dx) - sz.X * 0.5
				local nearY = math.abs(dy) - sz.Y * 0.5

				local tx, ty = 0, 0
				if math.max(nearX, nearY) < m.radius then
					tx = dx * m.pull
					ty = dy * m.pull
					local len = math.sqrt(tx * tx + ty * ty)
					if len > m.radius then
						tx = tx / len * m.radius
						ty = ty / len * m.radius
					end
				end

				-- Damped spring integration (K=260, C=14)
				local K, C = 260, 14
				m.vx += (-K * (m.ox - tx) - C * m.vx) * dt
				m.vy += (-K * (m.oy - ty) - C * m.vy) * dt
				m.ox += m.vx * dt
				m.oy += m.vy * dt

				local px = math.floor(m.ox + 0.5)
				local py = math.floor(m.oy + 0.5)
				if px ~= m.lastX or py ~= m.lastY then
					m.lastX, m.lastY = px, py
					b.Position = m.basePos + UDim2.fromOffset(px, py)
				end
			end
		end
	end

	-- 2. Step Particles
	for i = #liveParticles, 1, -1 do
		local b = liveParticles[i]
		b.t += dt
		if b.t >= b.life or not b.node.Parent then
			ParticlePool.ReleaseDot(b.node :: Frame)
			table.remove(liveParticles, i)
		else
			local p = math.clamp(b.t / b.life, 0, 1)
			-- Cubic ease-out: out fast, lands soft
			local e = 1 - (1 - p) ^ 3
			local x = b.x0 + (b.x1 - b.x0) * e
			local y = b.y0 + (b.y1 - b.y0) * e

			-- Pop-in
			local g = p < 0.12 and (0.35 + 0.65 * (p / 0.12)) or 1.0
			-- Shrink
			if b.shrink and p > 0.12 then
				g = math.max(0, 1 - ((p - 0.12) / 0.88) ^ 2)
			end
			-- Fade out
			local tr = p <= 0.4 and 0 or ((p - 0.4) / 0.6) ^ 1.5
			local s = b.size * g

			local lw = b.layer.AbsoluteSize.X
			local lh = b.layer.AbsoluteSize.Y
			if lw < 1 then lw = 1 end
			if lh < 1 then lh = 1 end

			b.node.Position = UDim2.fromScale(x / lw, y / lh)
			b.node.Size = UDim2.fromScale(s / lw, s / lh)
			b.node.Rotation = b.rot0 + b.spin * b.t
			b.node.BackgroundTransparency = tr
		end
	end
end

return Interactions
