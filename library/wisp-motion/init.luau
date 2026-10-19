--!strict
--[[
	WispMotion: Complete Animation & Micro-interaction Library for Roblox
	Reverse-engineered and rebuilt from Framewisp.
	
	Features:
	- Multi-channel scale & rotation composition (no property fighting)
	- UILayout isolation slots (safe transforms inside lists and grids)
	- Zero-allocation particle pooling
	- Ambient juice (Pulse, Jelly, Wiggle, Shake, Rays, Glow)
	- Heavyweight physics entrances (Pop, Cascade, Gravity Drop, Pendulum Swing)
	- Micro-interactions (ButtonFX, Spring Magnet, Particle Burst, Native Typewriter)
	- True 3D perspective projection for cards & menus
	- Shader-like gradient sweeps (Shiny, Glint, Gleam, Stroke, Flow, Spin)
	- Keyframe timelines with Newton-Raphson cubic-bezier easing
]]

local RunService = game:GetService("RunService")
local HttpService = game:GetService("HttpService")

local SpringMath = require(script.SpringMath)
local ChannelComposer = require(script.ChannelComposer)
local LayoutSlot = require(script.LayoutSlot)
local ParticlePool = require(script.ParticlePool)

local Juice = require(script.Presets.Juice)
local Entrances = require(script.Presets.Entrances)
local Interactions = require(script.Presets.Interactions)
local Shaders = require(script.Presets.Shaders)
local Card3D = require(script.Presets.Card3D)
local Timeline = require(script.Presets.Timeline)
local AnimationTemplates = require(script.AnimationTemplates)

local WispMotion = {
	SpringMath = SpringMath,
	ChannelComposer = ChannelComposer,
	LayoutSlot = LayoutSlot,
	ParticlePool = ParticlePool,
	Templates = AnimationTemplates,
}

-- Central loop running on RenderStepped
local isRunning = false
local function ensureLoop()
	if isRunning then return end
	isRunning = true
	RunService.RenderStepped:Connect(function(dt)
		Juice.Step(dt)
		Entrances.Step(dt)
		Interactions.Step(dt)
		Shaders.Step(dt)
		Card3D.Step(dt)
		Timeline.Step(dt)
	end)
end

-- ==================== Programmatic Public APIs ====================

-- Ambient Idle
function WispMotion.pulse(element: GuiObject, config: Juice.PulseConfig?)
	ensureLoop()
	return Juice.Pulse(element, config)
end

function WispMotion.jelly(element: GuiObject, config: Juice.JellyConfig?)
	ensureLoop()
	return Juice.Jelly(element, config)
end

function WispMotion.wiggle(element: GuiObject, config: Juice.WiggleConfig?)
	ensureLoop()
	return Juice.Wiggle(element, config)
end

function WispMotion.shake(element: GuiObject, config: Juice.ShakeConfig?)
	ensureLoop()
	return Juice.Shake(element, config)
end

function WispMotion.rays(element: GuiObject, config: Juice.RaysConfig?)
	ensureLoop()
	return Juice.Rays(element, config)
end

function WispMotion.glow(element: GuiObject, config: Juice.GlowConfig?)
	ensureLoop()
	return Juice.Glow(element, config)
end

-- Entrances
function WispMotion.pop(element: GuiObject, config: Entrances.PopConfig?)
	return Entrances.Pop(element, config)
end

function WispMotion.cascade(container: GuiObject, config: Entrances.CascadeConfig?)
	return Entrances.Cascade(container, config)
end

function WispMotion.drop(element: GuiObject, config: Entrances.DropConfig?)
	ensureLoop()
	return Entrances.Drop(element, config)
end

function WispMotion.swing(element: GuiObject, config: Entrances.SwingConfig?)
	ensureLoop()
	return Entrances.Swing(element, config)
end

-- Micro-interactions
function WispMotion.buttonFX(button: GuiButton, config: Interactions.ButtonFXConfig?)
	return Interactions.ButtonFX(button, config)
end

function WispMotion.magnet(button: GuiObject, config: Interactions.MagnetConfig?)
	ensureLoop()
	return Interactions.Magnet(button, config)
end

function WispMotion.burst(button: GuiObject, config: Interactions.BurstConfig?)
	ensureLoop()
	return Interactions.Burst(button, config)
end

function WispMotion.typewriter(textLabel: TextLabel, config: Interactions.TypewriterConfig?)
	return Interactions.Typewriter(textLabel, config)
end

-- 3D Perspective Projection
function WispMotion.card3D(card: GuiObject, config: Card3DConfig?)
	ensureLoop()
	return Card3D.Attach(card, config)
end

-- Shaders & Gradient FX
function WispMotion.shiny(element: GuiObject, config: Shaders.ShinyConfig?)
	ensureLoop()
	return Shaders.Shiny(element, config)
end

function WispMotion.gleam(element: GuiObject, config: Shaders.GleamConfig?)
	ensureLoop()
	return Shaders.Gleam(element, config)
end

function WispMotion.stroke(stroke: UIStroke, config: Shaders.StrokeMotionConfig?)
	ensureLoop()
	return Shaders.Stroke(stroke, config)
end

function WispMotion.flow(element: GuiObject, config: Shaders.FlowConfig?)
	ensureLoop()
	return Shaders.Flow(element, config)
end

function WispMotion.spin(element: GuiObject, config: Shaders.SpinConfig?)
	ensureLoop()
	return Shaders.Spin(element, config)
end

-- Keyframe Timelines
function WispMotion.timeline(element: GuiObject, spec: Timeline.TimelineSpec)
	ensureLoop()
	return Timeline.Play(element, spec)
end

-- ==================== Declarative Auto-Binding ====================

local function attrNum(inst: Instance, name: string, defaultVal: number): number
	local v = inst:GetAttribute(name)
	if type(v) ~= "number" then v = inst:GetAttribute("Figma" .. name) end
	return if type(v) == "number" then v else defaultVal
end

-- Scan and wire animations based on Figma / Framewisp attributes
function WispMotion.bind(container: Instance)
	ensureLoop()

	local function wireInstance(inst: Instance)
		if not inst:IsA("GuiObject") then return end

		-- 1. Ambient Juice
		if inst:GetAttribute("FigmaPulse") then
			WispMotion.pulse(inst, {
				speed = attrNum(inst, "PulseSpeed", 1.0),
				amp = attrNum(inst, "PulseAmp", 5.0) / 100,
			})
		end

		if inst:GetAttribute("FigmaJelly") then
			WispMotion.jelly(inst, {
				speed = attrNum(inst, "JellySpeed", 1.2),
				amp = attrNum(inst, "JellyAmp", 3.0),
			})
		end

		if inst:GetAttribute("FigmaWiggle") then
			WispMotion.wiggle(inst, {
				every = attrNum(inst, "WiggleEvery", 4.0),
				angle = attrNum(inst, "WiggleAngle", 12.0),
			})
		end

		if inst:GetAttribute("FigmaShake") then
			WispMotion.shake(inst, {
				every = attrNum(inst, "ShakeEvery", 3.0),
				duration = attrNum(inst, "ShakeTime", 0.5),
				amplitude = attrNum(inst, "ShakeAmp", 6.0),
			})
		end

		if inst:GetAttribute("FigmaRays") then
			WispMotion.rays(inst, {
				speed = attrNum(inst, "RaysSpeed", 25.0),
				pulse = attrNum(inst, "RaysPulse", 6.0),
			})
		end

		if inst:GetAttribute("FigmaGlow") then
			WispMotion.glow(inst, {
				speed = attrNum(inst, "GlowSpeed", 0.8),
				size = attrNum(inst, "GlowSize", 12.0),
			})
		end

		-- 2. Entrances
		if inst:GetAttribute("FigmaDrop") then
			WispMotion.drop(inst, {
				heightPx = attrNum(inst, "DropHeight", 160.0),
				duration = attrNum(inst, "DropTime", 0.6),
				bounce = attrNum(inst, "DropBounce", 12.0),
				squash = attrNum(inst, "DropSquash", 10.0),
				soundId = attrNum(inst, "DropSound", 0),
			})
		elseif inst:GetAttribute("FigmaPop") then
			WispMotion.pop(inst, {
				fromScale = attrNum(inst, "PopFrom", 0.8),
				duration = attrNum(inst, "PopTime", 0.35),
			})
		end

		if inst:GetAttribute("FigmaCascade") then
			WispMotion.cascade(inst, {
				gapMs = attrNum(inst, "CascadeGap", 70.0),
			})
		end

		if inst:GetAttribute("FigmaSwing") then
			WispMotion.swing(inst, {
				duration = attrNum(inst, "SwingTime", 1.2),
				amplitudeDeg = attrNum(inst, "SwingAngle", 20.0),
				oscillations = attrNum(inst, "SwingCount", 4.0),
				fromScale = attrNum(inst, "SwingFrom", 0.5),
			})
		end

		-- 3. Micro-interactions
		if inst:IsA("GuiButton") then
			WispMotion.buttonFX(inst, {
				liftPx = attrNum(inst, "UpDist", 6.0),
				turnDeg = attrNum(inst, "TurnAngle", -5.0),
			})
		end

		if inst:GetAttribute("FigmaMagnet") then
			WispMotion.magnet(inst, {
				pull = attrNum(inst, "MagnetPull", 0.35),
				radius = attrNum(inst, "MagnetRadius", 60.0),
			})
		end

		if inst:GetAttribute("FigmaBurst") then
			local function triggerBurst()
				WispMotion.burst(inst, {
					count = attrNum(inst, "BurstCount", 14),
					dist = attrNum(inst, "BurstDist", 48.0),
					size = attrNum(inst, "BurstSize", 12.0),
				})
			end

			if inst:IsA("GuiButton") then
				inst.Activated:Connect(triggerBurst)
			end
			inst:GetAttributeChangedSignal("Burst"):Connect(triggerBurst)
		end

		if inst:IsA("TextLabel") and inst:GetAttribute("FigmaType") then
			WispMotion.typewriter(inst, {
				rate = attrNum(inst, "TypeRate", 30.0),
				delay = attrNum(inst, "TypeDelay", 0.0),
				loop = attrNum(inst, "TypeMode", 0) == 1,
			})
		end

		-- 4. 3D Card
		if inst:GetAttribute("Figma3D") or inst:GetAttribute("FigmaTilt") then
			WispMotion.card3D(inst, {
				maxTilt = attrNum(inst, "TiltMax", 8.0),
				dist = attrNum(inst, "TiltPersp", 2.0),
			})
		end

		-- 5. Shaders & FX
		if inst:GetAttribute("FigmaShiny") then
			WispMotion.shiny(inst, {
				speed = attrNum(inst, "ShineSpeed", 1.2),
				cooldown = attrNum(inst, "ShineCooldown", 2.0),
			})
		end

		if inst:GetAttribute("FigmaGleam") then
			WispMotion.gleam(inst, {
				speed = attrNum(inst, "GleamSpeed", 0.8),
				cooldown = attrNum(inst, "GleamCooldown", 2.0),
			})
		end

		if inst:GetAttribute("FigmaSpin") then
			WispMotion.spin(inst, {
				degreesPerSec = attrNum(inst, "SpinSpeed", 90.0),
			})
		end

		if inst:GetAttribute("FigmaFlow") then
			WispMotion.flow(inst, {
				degreesPerSec = attrNum(inst, "FlowSpeed", 60.0),
			})
		end

		-- 6. Hand-authored Timelines
		local tlRaw = inst:GetAttribute("FigmaTimeline")
		if type(tlRaw) == "string" then
			local ok, spec = pcall(function() return HttpService:JSONDecode(tlRaw) end)
			if ok and type(spec) == "table" then
				WispMotion.timeline(inst, spec)
			end
		end
	end

	wireInstance(container)
	for _, desc in ipairs(container:GetDescendants()) do
		wireInstance(desc)
	end
	container.DescendantAdded:Connect(wireInstance)
end

return WispMotion
