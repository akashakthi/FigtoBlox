--!strict
--[[
	WispMotion: Presets.Shaders
	Shader-like visual effects and procedural gradients reverse-engineered from Framewisp:
	- Shiny / Glint: Sweeping specular light beam across card boundaries
	- Gleam: Silhouetted specular sheen on text and iconography
	- Stroke: Moving gradient animation inside UIStroke
	- Flow: Continuous rotating / translating gradient fill
	- Drift: Infinite texture coordinate scrolling
	- Spin: Constant angular velocity rotation
	- Blink: Safe opacity cycling without layout reflow
]]

local Shaders = {}

export type ShinyConfig = {
	speed: number?,
	cooldown: number?,
	width: number?,
	opacity: number?,
}

export type GleamConfig = {
	speed: number?,
	cooldown: number?,
	width: number?,
}

export type StrokeMotionConfig = {
	speed: number?,
	rotateSpeed: number?,
	mode: string?, -- "Rotate" or "Offset"
}

export type FlowConfig = {
	degreesPerSec: number?,
}

export type DriftConfig = {
	speedX: number?,
	speedY: number?,
}

export type SpinConfig = {
	degreesPerSec: number?,
}

type ActiveShader = {
	kind: string,
	element: GuiObject,
	t: number,
	config: any,
	gradient: UIGradient?,
	overlay: GuiObject?,
	initialOffset: Vector2?,
}

local activeShaders: { ActiveShader } = {}

-- Helper to generate smooth light beam sequence
local function createBeamSequence(width: number, peakAlpha: number?): NumberSequence
	local h = math.clamp(width * 0.5, 0.04, 0.46)
	local peak = peakAlpha or 0.0
	return NumberSequence.new({
		NumberSequenceKeypoint.new(0, 1),
		NumberSequenceKeypoint.new(math.max(0, 0.5 - h), 1),
		NumberSequenceKeypoint.new(0.5, peak),
		NumberSequenceKeypoint.new(math.min(1, 0.5 + h), 1),
		NumberSequenceKeypoint.new(1, 1),
	})
end

-- Shiny: Sweeping light beam
function Shaders.Shiny(element: GuiObject, config: ShinyConfig?): () -> ()
	local cfg = {
		speed = (config and config.speed) or 1.2,
		cooldown = (config and config.cooldown) or 2.0,
		width = (config and config.width) or 0.25,
		opacity = (config and config.opacity) or 0.35,
	}

	-- Create overlay beam frame
	local beam = Instance.new("Frame")
	beam.Name = "Wisp_ShinyBeam"
	beam.BorderSizePixel = 0
	beam.BackgroundColor3 = Color3.fromRGB(255, 255, 255)
	beam.BackgroundTransparency = 1 - cfg.opacity
	beam.Size = UDim2.fromScale(cfg.width * 2, 2)
	beam.AnchorPoint = Vector2.new(0.5, 0.5)
	beam.Position = UDim2.fromScale(-0.5, 0.5)
	beam.Rotation = 20
	beam.ZIndex = element.ZIndex + 1
	beam:SetAttribute("FW_Owned", true)

	local grad = Instance.new("UIGradient")
	grad.Transparency = createBeamSequence(cfg.width, 0.0)
	grad.Parent = beam
	beam.Parent = element

	local entry: ActiveShader = {
		kind = "shiny",
		element = element,
		t = 0,
		config = cfg,
		overlay = beam,
	}
	table.insert(activeShaders, entry)

	return function()
		local idx = table.find(activeShaders, entry)
		if idx then table.remove(activeShaders, idx) end
		beam:Destroy()
	end
end

-- Gleam: Specular sheen sweep over text or icons
function Shaders.Gleam(element: GuiObject, config: GleamConfig?): () -> ()
	local cfg = {
		speed = (config and config.speed) or 0.8,
		cooldown = (config and config.cooldown) or 2.0,
		width = (config and config.width) or 0.22,
	}

	-- Create white silhouette duplicate
	local sheen: GuiObject
	if element:IsA("TextLabel") or element:IsA("TextButton") then
		local lbl = Instance.new("TextLabel")
		lbl.Text = element.Text
		lbl.FontFace = element.FontFace
		lbl.TextSize = element.TextSize
		lbl.TextScaled = element.TextScaled
		lbl.TextColor3 = Color3.fromRGB(255, 255, 255)
		lbl.TextStrokeTransparency = 1
		sheen = lbl
	else
		local frm = Instance.new("Frame")
		frm.BackgroundColor3 = Color3.fromRGB(255, 255, 255)
		local corner = element:FindFirstChildWhichIsA("UICorner")
		if corner then corner:Clone().Parent = frm end
		sheen = frm
	end

	sheen.Name = "Wisp_GleamSheen"
	sheen.BackgroundTransparency = element:IsA("TextLabel") and 1 or 0
	sheen.Size = UDim2.fromScale(1, 1)
	sheen.Position = UDim2.fromScale(0.5, 0.5)
	sheen.AnchorPoint = Vector2.new(0.5, 0.5)
	sheen.ZIndex = element.ZIndex + 1
	sheen.Visible = false
	sheen:SetAttribute("FW_Owned", true)

	local grad = Instance.new("UIGradient")
	grad.Transparency = createBeamSequence(cfg.width, 0.0)
	grad.Rotation = -14
	grad.Offset = Vector2.new(-2, 0)
	grad.Parent = sheen
	sheen.Parent = element

	local entry: ActiveShader = {
		kind = "gleam",
		element = element,
		t = 0,
		config = cfg,
		gradient = grad,
		overlay = sheen,
	}
	table.insert(activeShaders, entry)

	return function()
		local idx = table.find(activeShaders, entry)
		if idx then table.remove(activeShaders, idx) end
		sheen:Destroy()
	end
end

-- Stroke: Animate UIGradient inside UIStroke
function Shaders.Stroke(stroke: UIStroke, config: StrokeMotionConfig?): () -> ()
	local grad = stroke:FindFirstChildWhichIsA("UIGradient")
	if not grad then
		grad = Instance.new("UIGradient")
		grad.Color = ColorSequence.new({
			ColorSequenceKeypoint.new(0, Color3.fromRGB(255, 255, 255)),
			ColorSequenceKeypoint.new(0.5, Color3.fromRGB(100, 200, 255)),
			ColorSequenceKeypoint.new(1, Color3.fromRGB(255, 255, 255)),
		})
		grad.Parent = stroke
	end

	local cfg = {
		rotateSpeed = (config and config.rotateSpeed) or 90.0,
		speed = (config and config.speed) or 0.5,
		mode = (config and config.mode) or "Rotate",
	}

	local entry: ActiveShader = {
		kind = "stroke",
		element = stroke.Parent :: GuiObject,
		t = 0,
		config = cfg,
		gradient = grad,
	}
	table.insert(activeShaders, entry)

	return function()
		local idx = table.find(activeShaders, entry)
		if idx then table.remove(activeShaders, idx) end
	end
end

-- Flow: Continuous rotating / moving gradient
function Shaders.Flow(element: GuiObject, config: FlowConfig?): () -> ()
	local grad = element:FindFirstChildWhichIsA("UIGradient")
	if not grad then return function() end end

	local cfg = {
		degreesPerSec = (config and config.degreesPerSec) or 60.0,
	}

	local entry: ActiveShader = {
		kind = "flow",
		element = element,
		t = 0,
		config = cfg,
		gradient = grad,
	}
	table.insert(activeShaders, entry)

	return function()
		local idx = table.find(activeShaders, entry)
		if idx then table.remove(activeShaders, idx) end
	end
end

-- Spin: Continuous constant angular rotation
function Shaders.Spin(element: GuiObject, config: SpinConfig?): () -> ()
	local speed = (config and config.degreesPerSec) or 90.0
	local entry: ActiveShader = {
		kind = "spin",
		element = element,
		t = 0,
		config = { speed = speed },
	}
	table.insert(activeShaders, entry)

	return function()
		local idx = table.find(activeShaders, entry)
		if idx then table.remove(activeShaders, idx) end
	end
end

-- Render loop step
function Shaders.Step(dt: number)
	for i = #activeShaders, 1, -1 do
		local entry = activeShaders[i]
		local el = entry.element
		if not el.Parent then
			table.remove(activeShaders, i)
			continue
		end

		entry.t += dt
		local t = entry.t
		local cfg = entry.config

		if entry.kind == "shiny" and entry.overlay then
			local dur = 1.0 / cfg.speed
			local cycle = dur + cfg.cooldown
			local tt = t % cycle
			if tt < dur then
				entry.overlay.Visible = true
				local progress = tt / dur
				entry.overlay.Position = UDim2.fromScale(-0.2 + progress * 1.4, 0.5)
			else
				entry.overlay.Visible = false
			end

		elseif entry.kind == "gleam" and entry.gradient and entry.overlay then
			local cycle = cfg.speed + cfg.cooldown
			local tt = t % cycle
			local live = tt < cfg.speed
			entry.overlay.Visible = live
			if live then
				local span = 0.5 + cfg.width
				local off = -span + (tt / cfg.speed) * span * 2
				entry.gradient.Offset = Vector2.new(off, 0)
			end

		elseif entry.kind == "stroke" and entry.gradient then
			if cfg.mode == "Rotate" then
				entry.gradient.Rotation = (entry.gradient.Rotation + cfg.rotateSpeed * dt) % 360
			else
				local off = (entry.gradient.Offset.X + cfg.speed * dt) % 1
				entry.gradient.Offset = Vector2.new(off, 0)
			end

		elseif entry.kind == "flow" and entry.gradient then
			entry.gradient.Rotation = (entry.gradient.Rotation + cfg.degreesPerSec * dt) % 360

		elseif entry.kind == "spin" then
			local curRot = el.Rotation
			el.Rotation = (curRot + cfg.speed * dt) % 360
		end
	end
end

return Shaders
