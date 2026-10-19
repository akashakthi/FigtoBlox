--!strict
--[[
	WispMotion: AnimationTemplates
	Production-ready high-level code templates and recipes for Roblox UI.
	Combines low-level WispMotion primitives into cohesive, plug-and-play UI behaviors:
	
	1. JuicyButton         - Complete tactile button (lift, tilt, dimming, click squash & burst)
	2. ModalWindow         - Heavyweight gravity drop entrance, impact squash, and clean exit
	3. HolographicCard3D   - 3D perspective tilt, shine sweep, and subtle ambient breathing
	4. StaggeredGrid       - Safe layout-isolated cascading items for inventory/shop lists
	5. AnnouncementBanner  - Damped pendulum swing entrance with breathing glow
	6. DialogueTypewriter  - Unicode-safe RichText typewriter with sound hook
	7. RewardCelebration   - Pop entrance with spinning rays aura and star particle burst
	8. HealthManaBar       - Low-value pulse warning and flowing energy gradient
]]

local TweenService = game:GetService("TweenService")
local SoundService = game:GetService("SoundService")

local ChannelComposer = require(script.Parent.ChannelComposer)
local LayoutSlot = require(script.Parent.LayoutSlot)
local ParticlePool = require(script.Parent.ParticlePool)
local SpringMath = require(script.Parent.SpringMath)

local Juice = require(script.Parent.Presets.Juice)
local Entrances = require(script.Parent.Presets.Entrances)
local Interactions = require(script.Parent.Presets.Interactions)
local Shaders = require(script.Parent.Presets.Shaders)
local Card3D = require(script.Parent.Presets.Card3D)

local AnimationTemplates = {}

-- ====================================================================
-- 1. JuicyButton Recipe
-- ====================================================================
export type JuicyButtonOptions = {
	liftPx: number?,
	turnDeg: number?,
	hoverDim: number?,
	pressDim: number?,
	burstCount: number?,
	burstDist: number?,
	burstColor: Color3?,
	enableMagnet: boolean?,
	magnetPull: number?,
	magnetRadius: number?,
	soundClickId: number?,
}

--[[
	Transforms any GuiButton into a high-polish, tactile game button with:
	- Hover elevation (lift) and angular tilt
	- Image color modulation (dual-tone dimming, protected text/badges)
	- Radial particle burst on click
	- Optional cursor spring magnetic attraction
]]
function AnimationTemplates.JuicyButton(button: GuiButton, options: JuicyButtonOptions?)
	local opt = options or {}
	local liftPx = opt.liftPx or 6
	local turnDeg = opt.turnDeg or -4
	local hoverDim = opt.hoverDim or 0.85
	local pressDim = opt.pressDim or 0.65
	local burstCount = opt.burstCount or 14
	local burstDist = opt.burstDist or 45
	local burstColor = opt.burstColor or Color3.fromRGB(255, 230, 100)
	local soundId = opt.soundClickId

	-- Apply ButtonFX (hover lift, tilt, dimming)
	Interactions.ButtonFX(button, {
		liftPx = liftPx,
		turnDeg = turnDeg,
		hoverDim = hoverDim,
		pressDim = pressDim,
	})

	-- Optional magnetic pull towards mouse
	if opt.enableMagnet then
		Interactions.Magnet(button, {
			pull = opt.magnetPull or 0.35,
			radius = opt.magnetRadius or 65,
		})
	end

	-- Click event: radial particle burst + sound
	button.Activated:Connect(function()
		Interactions.Burst(button, {
			count = burstCount,
			dist = burstDist,
			size = 12,
			color = burstColor,
		})

		if soundId and soundId > 0 then
			local s = Instance.new("Sound")
			s.SoundId = "rbxassetid://" .. tostring(soundId)
			s.Volume = 0.5
			s.Parent = SoundService
			s:Play()
			s.Ended:Once(function() s:Destroy() end)
		end
	end)
end

-- ====================================================================
-- 2. ModalWindow Recipe
-- ====================================================================
export type ModalWindowOptions = {
	heightPx: number?,
	duration: number?,
	bounce: number?,
	squash: number?,
	soundImpactId: number?,
	overlay: GuiObject?,
}

export type ModalController = {
	Open: () -> (),
	Close: (onComplete: (() -> ())?) -> (),
}

--[[
	Configures a modal / dialog window with heavyweight physics entrance:
	- Heavy gravity fall with ground squash and elastic rebound
	- Backdrop overlay fade-in
	- Snappy pop exit transition
]]
function AnimationTemplates.ModalWindow(modalFrame: GuiObject, options: ModalWindowOptions?): ModalController
	local opt = options or {}
	local heightPx = opt.heightPx or 200
	local duration = opt.duration or 0.65
	local bounce = opt.bounce or 15
	local squash = opt.squash or 12
	local soundId = opt.soundImpactId
	local overlay = opt.overlay

	local controller = {}

	function controller.Open()
		modalFrame.Visible = true
		if overlay then
			overlay.Visible = true
			overlay.BackgroundTransparency = 1
			TweenService:Create(overlay, TweenInfo.new(0.3, Enum.EasingStyle.Quad, Enum.EasingDirection.Out), {
				BackgroundTransparency = 0.45,
			}):Play()
		end

		Entrances.Drop(modalFrame, {
			heightPx = heightPx,
			duration = duration,
			bounce = bounce,
			squash = squash,
			fade = true,
			soundId = soundId,
		})
	end

	function controller.Close(onComplete: (() -> ())?)
		if overlay then
			TweenService:Create(overlay, TweenInfo.new(0.2, Enum.EasingStyle.Quad, Enum.EasingDirection.In), {
				BackgroundTransparency = 1,
			}):Play()
		end

		local ch = ChannelComposer.GetScaleChannel(modalFrame, "k_pop")
		local closeTween = TweenService:Create(ch, TweenInfo.new(0.2, Enum.EasingStyle.Back, Enum.EasingDirection.In), {
			Value = 0.7,
		})
		closeTween:Play()
		closeTween.Completed:Once(function()
			modalFrame.Visible = false
			ch.Value = 1
			if overlay then overlay.Visible = false end
			if onComplete then onComplete() end
		end)
	end

	return controller
end

-- ====================================================================
-- 3. HolographicCard3D Recipe
-- ====================================================================
export type Card3DOptions = {
	maxTilt: number?,
	dist: number?,
	smooth: number?,
	enableShine: boolean?,
	enableBreathing: boolean?,
}

--[[
	Converts a 2D card or showcase element into an interactive 3D perspective display:
	- True 3D perspective projection in camera space
	- Mouse tracking or sinusoidal mobile breathing tilt
	- Diagonal specular shine sweep across surface
	- Gentle idle pulse breathing
]]
function AnimationTemplates.HolographicCard3D(card: GuiObject, options: Card3DOptions?): () -> ()
	local opt = options or {}
	local cleanups: { () -> () } = {}

	local detach3D = Card3D.Attach(card, {
		maxTilt = opt.maxTilt or 10,
		dist = opt.dist or 2.2,
		smooth = opt.smooth or 12,
	})
	table.insert(cleanups, detach3D)

	if opt.enableShine ~= false then
		local stopShine = Shaders.Shiny(card, {
			speed = 1.0,
			cooldown = 2.5,
			angleDeg = 45,
			width = 0.35,
		})
		table.insert(cleanups, stopShine)
	end

	if opt.enableBreathing then
		local stopPulse = Juice.Pulse(card, {
			speed = 0.8,
			amp = 0.03,
		})
		table.insert(cleanups, stopPulse)
	end

	-- Return full cleanup handler
	return function()
		for _, fn in ipairs(cleanups) do
			fn()
		end
	end
end

-- ====================================================================
-- 4. StaggeredGrid Recipe
-- ====================================================================
export type StaggeredGridOptions = {
	gapMs: number?,
	duration: number?,
	enableHoverFX: boolean?,
}

--[[
	Safely animates items inside UIListLayout or UIGridLayout containers:
	- Isolates elements via LayoutSlot wrappers to avoid layout jumps
	- Staggered cascade pop-in for all child cards/slots
	- Optional hover lift and micro-tilt
]]
function AnimationTemplates.StaggeredGrid(container: GuiObject, options: StaggeredGridOptions?)
	local opt = options or {}
	local gapMs = opt.gapMs or 60
	local duration = opt.duration or 0.32

	-- Wrap children in LayoutSlots if needed
	for _, child in ipairs(container:GetChildren()) do
		if child:IsA("GuiObject") and not child:GetAttribute("FW_Owned") then
			LayoutSlot.Wrap(child)
			if opt.enableHoverFX and child:IsA("GuiButton") then
				Interactions.ButtonFX(child, {
					liftPx = 4,
					turnDeg = -2,
				})
			end
		end
	end

	-- Play staggered cascade pop
	Entrances.Cascade(container, {
		gapMs = gapMs,
		duration = duration,
		fromScale = 0.01,
	})
end

-- ====================================================================
-- 5. AnnouncementBanner Recipe
-- ====================================================================
export type AnnouncementBannerOptions = {
	duration: number?,
	amplitudeDeg: number?,
	oscillations: number?,
	enableGlow: boolean?,
}

--[[
	Displays a hanging banner or notification with damped pendulum swing:
	- Damped harmonic oscillation swinging from top anchor
	- Growing scale entrance
	- Optional UIStroke breathing glow
]]
function AnimationTemplates.AnnouncementBanner(banner: GuiObject, options: AnnouncementBannerOptions?)
	local opt = options or {}
	local duration = opt.duration or 1.4
	local amplitudeDeg = opt.amplitudeDeg or 22
	local oscillations = opt.oscillations or 4

	banner.Visible = true
	Entrances.Swing(banner, {
		duration = duration,
		amplitudeDeg = amplitudeDeg,
		oscillations = oscillations,
		fromScale = 0.6,
	})

	if opt.enableGlow then
		Juice.Glow(banner, {
			speed = 1.0,
			size = 10,
		})
	end
end

-- ====================================================================
-- 6. DialogueTypewriter Recipe
-- ====================================================================
export type DialogueTypewriterOptions = {
	rate: number?,
	delay: number?,
	soundBeepId: number?,
	onComplete: (() -> ())?,
}

--[[
	Unicode-safe dialogue typewriter using MaxVisibleGraphemes:
	- Leaves RichText tags (<font>, <b>, etc.) and layout intact
	- Audio blip per grapheme / syllable
	- Callback on completion
]]
function AnimationTemplates.DialogueTypewriter(textLabel: TextLabel, options: DialogueTypewriterOptions?)
	local opt = options or {}
	local rate = opt.rate or 32
	local delayTime = opt.delay or 0
	local soundId = opt.soundBeepId
	local onComplete = opt.onComplete

	Interactions.Typewriter(textLabel, {
		rate = rate,
		delay = delayTime,
		loop = false,
	})

	-- Play optional blip sounds periodically
	if soundId and soundId > 0 then
		local lastGrapheme = 0
		local conn
		conn = textLabel:GetPropertyChangedSignal("MaxVisibleGraphemes"):Connect(function()
			local cur = textLabel.MaxVisibleGraphemes
			if cur > lastGrapheme and cur % 2 == 0 then
				lastGrapheme = cur
				local s = Instance.new("Sound")
				s.SoundId = "rbxassetid://" .. tostring(soundId)
				s.Volume = 0.3
				s.Pitch = 1.0 + (math.random() - 0.5) * 0.1
				s.Parent = SoundService
				s:Play()
				s.Ended:Once(function() s:Destroy() end)
			end
			if cur == -1 then
				conn:Disconnect()
				if onComplete then onComplete() end
			end
		end)
	end
end

-- ====================================================================
-- 7. RewardCelebration Recipe
-- ====================================================================
export type RewardCelebrationOptions = {
	starCount: number?,
	raysSpeed: number?,
	raysAura: GuiObject?,
}

--[[
	Spectacular reward or loot reveal celebration:
	- Snappy center pop-in with overshoot
	- Spinning background sunburst rays
	- Multiple star bursts from center
]]
function AnimationTemplates.RewardCelebration(rewardIcon: GuiObject, options: RewardCelebrationOptions?)
	local opt = options or {}
	local starCount = opt.starCount or 24
	local raysAura = opt.raysAura

	rewardIcon.Visible = true
	Entrances.Pop(rewardIcon, {
		fromScale = 0.2,
		duration = 0.45,
	})

	if raysAura then
		raysAura.Visible = true
		Juice.Rays(raysAura, {
			speed = opt.raysSpeed or 30,
			pulse = 8,
		})
	end

	-- Trigger multi-wave particle star burst
	task.delay(0.15, function()
		Interactions.Burst(rewardIcon, {
			count = starCount,
			dist = 70,
			size = 16,
			color = Color3.fromRGB(255, 220, 80),
			spin = 360,
		})
	end)
end

-- ====================================================================
-- 8. EnergyHealthBar Recipe
-- ====================================================================
export type EnergyHealthBarOptions = {
	lowThreshold: number?,
	pulseAmp: number?,
	flowSpeed: number?,
}

--[[
	Energy, Mana, or Health bar dynamic animation:
	- Ambient linear gradient flow along the fill bar
	- Automatic rhythmic pulse warning when value drops below threshold
]]
function AnimationTemplates.EnergyHealthBar(fillBar: GuiObject, options: EnergyHealthBarOptions?)
	local opt = options or {}
	local flowSpeed = opt.flowSpeed or 50

	-- Ambient gradient flow
	Shaders.Flow(fillBar, {
		degreesPerSec = flowSpeed,
	})

	-- Helper to update bar percent and toggle warning pulse
	local cancelPulse: (() -> ())? = nil
	return {
		SetPercent = function(pct: number)
			local threshold = opt.lowThreshold or 0.25
			if pct <= threshold and not cancelPulse then
				cancelPulse = Juice.Pulse(fillBar, {
					speed = 2.0,
					amp = opt.pulseAmp or 0.08,
				})
			elseif pct > threshold and cancelPulse then
				cancelPulse()
				cancelPulse = nil
			end
		end,
	}
end

return AnimationTemplates
