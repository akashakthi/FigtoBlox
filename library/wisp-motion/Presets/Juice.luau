--!strict
--[[
	WispMotion: Presets.Juice
	Continuous ambient idle motions reverse-engineered from Framewisp:
	- Pulse: Smooth harmonic breathing scale
	- Jelly: Coupled squash, stretch, and rotational sway
	- Wiggle: Intermittent rotational twitch every N seconds
	- Shake: Non-repeating dual prime frequency screen rumble
	- Rays: Continuous spinning rotational aura + pulse
	- Glow: Breathing UIStroke thickness expansion
]]

local ChannelComposer = require(script.Parent.Parent.ChannelComposer)
local LayoutSlot = require(script.Parent.Parent.LayoutSlot)
local SpringMath = require(script.Parent.Parent.SpringMath)

local Juice = {}

export type PulseConfig = {
	speed: number?,
	amp: number?,
}

export type JellyConfig = {
	speed: number?,
	amp: number?,
}

export type WiggleConfig = {
	every: number?,
	angle: number?,
}

export type ShakeConfig = {
	every: number?,
	duration: number?,
	amplitude: number?,
}

export type RaysConfig = {
	speed: number?,
	pulse: number?,
}

export type GlowConfig = {
	speed: number?,
	size: number?,
	color: Color3?,
}

type ActiveEffect = {
	kind: string,
	element: GuiObject,
	config: any,
	t: number,
	basePos: UDim2?,
	baseStrokeThickness: number?,
	stroke: UIStroke?,
}

local activeEffects: { ActiveEffect } = {}

-- Pulse: Smooth harmonic breathing scale
function Juice.Pulse(element: GuiObject, config: PulseConfig?): () -> ()
	local cfg = {
		speed = (config and config.speed) or 1.0,
		amp = (config and config.amp) or 0.05,
	}

	local entry: ActiveEffect = {
		kind = "pulse",
		element = element,
		config = cfg,
		t = math.random() * 7, -- randomized phase offset
	}
	table.insert(activeEffects, entry)

	-- Return cancel handle
	return function()
		local idx = table.find(activeEffects, entry)
		if idx then table.remove(activeEffects, idx) end
		ChannelComposer.SetScale(element, "k_juice", 1)
	end
end

-- Jelly: Squash, stretch, and organic rotational sway
function Juice.Jelly(element: GuiObject, config: JellyConfig?): () -> ()
	local cfg = {
		speed = (config and config.speed) or 1.2,
		amp = (config and config.amp) or 3.0,
	}

	local entry: ActiveEffect = {
		kind = "jelly",
		element = element,
		config = cfg,
		t = math.random() * 7,
	}
	table.insert(activeEffects, entry)

	return function()
		local idx = table.find(activeEffects, entry)
		if idx then table.remove(activeEffects, idx) end
		ChannelComposer.SetScale(element, "k_juice", 1)
		ChannelComposer.SetRotation(element, "r_juice", 0)
	end
end

-- Wiggle: Intermittent rotational twitch
function Juice.Wiggle(element: GuiObject, config: WiggleConfig?): () -> ()
	local cfg = {
		every = (config and config.every) or 4.0,
		angle = (config and config.angle) or 12.0,
	}

	local entry: ActiveEffect = {
		kind = "wiggle",
		element = element,
		config = cfg,
		t = 0,
	}
	table.insert(activeEffects, entry)

	return function()
		local idx = table.find(activeEffects, entry)
		if idx then table.remove(activeEffects, idx) end
		ChannelComposer.SetRotation(element, "r_juice", 0)
	end
end

-- Shake: Non-repeating dual prime frequency rumble
function Juice.Shake(element: GuiObject, config: ShakeConfig?): () -> ()
	LayoutSlot.Wrap(element) -- ensure position animation is isolated from parent layouts
	local cfg = {
		every = (config and config.every) or 3.0,
		duration = (config and config.duration) or 0.5,
		amplitude = (config and config.amplitude) or 6.0,
	}

	local entry: ActiveEffect = {
		kind = "shake",
		element = element,
		config = cfg,
		t = 0,
		basePos = element.Position,
	}
	table.insert(activeEffects, entry)

	return function()
		local idx = table.find(activeEffects, entry)
		if idx then table.remove(activeEffects, idx) end
		if entry.basePos then
			element.Position = entry.basePos
		end
	end
end

-- Rays: Continuous rotation + pulsing aura
function Juice.Rays(element: GuiObject, config: RaysConfig?): () -> ()
	local cfg = {
		speed = (config and config.speed) or 25.0,
		pulse = (config and config.pulse) or 6.0,
	}

	local entry: ActiveEffect = {
		kind = "rays",
		element = element,
		config = cfg,
		t = math.random() * 7,
	}
	table.insert(activeEffects, entry)

	return function()
		local idx = table.find(activeEffects, entry)
		if idx then table.remove(activeEffects, idx) end
		ChannelComposer.SetScale(element, "k_juice", 1)
		ChannelComposer.SetRotation(element, "r_juice", 0)
	end
end

-- Glow: Breathing UIStroke thickness expansion
function Juice.Glow(element: GuiObject, config: GlowConfig?): () -> ()
	local cfg = {
		speed = (config and config.speed) or 0.8,
		size = (config and config.size) or 12.0,
		color = (config and config.color) or Color3.fromRGB(255, 255, 255),
	}

	local stroke = element:FindFirstChildWhichIsA("UIStroke")
	local baseThickness = 1
	if not stroke then
		stroke = Instance.new("UIStroke")
		stroke.ApplyStrokeMode = Enum.ApplyStrokeMode.Border
		stroke.Color = cfg.color
		stroke.Thickness = 0
		stroke:SetAttribute("FW_Owned", true)
		stroke.Parent = element
	else
		baseThickness = stroke.Thickness
	end

	local entry: ActiveEffect = {
		kind = "glow",
		element = element,
		config = cfg,
		t = math.random() * 7,
		stroke = stroke,
		baseStrokeThickness = baseThickness,
	}
	table.insert(activeEffects, entry)

	return function()
		local idx = table.find(activeEffects, entry)
		if idx then table.remove(activeEffects, idx) end
		if entry.stroke and entry.baseStrokeThickness then
			entry.stroke.Thickness = entry.baseStrokeThickness
		end
	end
end

-- Main step function called on RunService.RenderStepped
function Juice.Step(dt: number)
	for i = #activeEffects, 1, -1 do
		local effect = activeEffects[i]
		local el = effect.element

		if not el.Parent then
			table.remove(activeEffects, i)
			continue
		end

		effect.t += dt
		local t = effect.t
		local cfg = effect.config

		if effect.kind == "pulse" then
			local w = (1 - math.cos(t * math.pi * 2 * cfg.speed)) * 0.5
			local scale = 1 + cfg.amp * w
			ChannelComposer.SetScale(el, "k_juice", scale)

		elseif effect.kind == "jelly" then
			local rot = math.sin(t * math.pi * 2 * cfg.speed) * cfg.amp
			local scale = 1 + 0.01 * math.sin(t * math.pi * 4 * cfg.speed + 1)
			ChannelComposer.SetRotation(el, "r_juice", rot)
			ChannelComposer.SetScale(el, "k_juice", scale)

		elseif effect.kind == "wiggle" then
			local cycle = cfg.every + 0.7
			local tt = t % cycle
			if tt < 0.7 then
				local p = tt / 0.7
				local rot = math.sin(p * math.pi * 6) * cfg.angle * (1 - p)
				ChannelComposer.SetRotation(el, "r_juice", rot)
			else
				ChannelComposer.SetRotation(el, "r_juice", 0)
			end

		elseif effect.kind == "shake" then
			local cycle = cfg.every + cfg.duration
			local tt = t % cycle
			if tt < cfg.duration then
				local dx, dy = SpringMath.ShakeAt(tt, cfg.duration, cfg.amplitude)
				if not effect.basePos then effect.basePos = el.Position end
				el.Position = effect.basePos + UDim2.fromOffset(dx, dy)
			else
				if effect.basePos then
					el.Position = effect.basePos
				end
			end

		elseif effect.kind == "rays" then
			local rot = (cfg.speed * t) % 360
			local scale = 1 + (cfg.pulse / 100) * (0.5 + 0.5 * math.sin(t * 2))
			ChannelComposer.SetRotation(el, "r_juice", rot)
			ChannelComposer.SetScale(el, "k_juice", scale)

		elseif effect.kind == "glow" then
			local breathe = 0.5 + 0.5 * math.sin(t * math.pi * 2 * cfg.speed)
			if effect.stroke and effect.baseStrokeThickness then
				effect.stroke.Thickness = math.max(effect.baseStrokeThickness + cfg.size * 0.5 * breathe, 1.0)
				effect.stroke.Transparency = 0.15
			end
		end
	end
end

return Juice
