--!strict
--[[
	WispMotion: Presets.Entrances
	Dynamic entrance animations reverse-engineered from Framewisp:
	- Pop: Snappy overshoot spring entrance (Back.Out)
	- Cascade: Staggered sequential pop entrance of child elements
	- Drop: Realistic gravity acceleration, impact squash, elastic rebound, and sound
	- Swing: Damped pendulum sway with rising scale
	- FadeIn: Smooth transparency reveal
]]

local TweenService = game:GetService("TweenService")
local SoundService = game:GetService("SoundService")

local ChannelComposer = require(script.Parent.Parent.ChannelComposer)
local LayoutSlot = require(script.Parent.Parent.LayoutSlot)
local SpringMath = require(script.Parent.Parent.SpringMath)

local Entrances = {}

export type PopConfig = {
	fromScale: number?,
	duration: number?,
}

export type CascadeConfig = {
	gapMs: number?,
	duration: number?,
	fromScale: number?,
}

export type DropConfig = {
	heightPx: number?,
	duration: number?,
	bounce: number?,
	squash: number?,
	fade: boolean?,
	soundId: number?,
}

export type SwingConfig = {
	duration: number?,
	amplitudeDeg: number?,
	oscillations: number?,
	fromScale: number?,
}

type ActiveEntrance = {
	kind: string,
	element: GuiObject,
	t: number,
	duration: number,
	config: any,
	basePos: UDim2,
	baseSize: UDim2,
	hasLanded: boolean,
}

local activeEntrances: { ActiveEntrance } = {}

-- Pop: Snappy spring entrance using Back.Out
function Entrances.Pop(element: GuiObject, config: PopConfig?)
	local from = (config and config.fromScale) or 0.8
	local dur = (config and config.duration) or 0.35

	local channel = ChannelComposer.GetScaleChannel(element, "k_pop")
	channel.Value = from

	local tweenInfo = TweenInfo.new(dur, Enum.EasingStyle.Back, Enum.EasingDirection.Out)
	local tween = TweenService:Create(channel, tweenInfo, { Value = 1 })
	tween:Play()
end

-- Cascade: Staggered sequential pop entrance of container children
function Entrances.Cascade(container: GuiObject, config: CascadeConfig?)
	local gap = ((config and config.gapMs) or 70) / 1000
	local dur = (config and config.duration) or 0.35
	local from = (config and config.fromScale) or 0.001

	local children: { GuiObject } = {}
	for _, child in ipairs(container:GetChildren()) do
		if child:IsA("GuiObject") and child.Visible and child:GetAttribute("FW_Owned") ~= false then
			table.insert(children, child)
		end
	end

	-- Sort by LayoutOrder if laid out
	local hasLayoutOrder = false
	for _, child in ipairs(children) do
		if child.LayoutOrder ~= 0 then hasLayoutOrder = true break end
	end
	if hasLayoutOrder then
		table.sort(children, function(a, b) return a.LayoutOrder < b.LayoutOrder end)
	end

	for i, child in ipairs(children) do
		local ch = ChannelComposer.GetScaleChannel(child, "k_pop")
		ch.Value = from
		task.delay((i - 1) * gap, function()
			if child.Parent then
				local tweenInfo = TweenInfo.new(dur, Enum.EasingStyle.Back, Enum.EasingDirection.Out)
				TweenService:Create(ch, tweenInfo, { Value = 1 }):Play()
			end
		end)
	end
end

--[[
	Drop: Realistic gravity acceleration, impact squash, elastic rebound & landing sound.
]]
function Entrances.Drop(element: GuiObject, config: DropConfig?)
	LayoutSlot.Wrap(element, true) -- Wrap in slot to isolate position/scale drop

	local dur = (config and config.duration) or 0.6
	local cfg = {
		height = (config and config.heightPx) or 160,
		duration = dur,
		bounce = ((config and config.bounce) or 12) / 100,
		squash = ((config and config.squash) or 10) / 100,
		fade = if config and config.fade ~= nil then config.fade else true,
		soundId = (config and config.soundId) or 0,
	}

	local totalDuration = SpringMath.DropLength(dur)

	local entry: ActiveEntrance = {
		kind = "drop",
		element = element,
		t = 0,
		duration = totalDuration,
		config = cfg,
		basePos = element.Position,
		baseSize = element.Size,
		hasLanded = false,
	}
	table.insert(activeEntrances, entry)
end

--[[
	Swing: Pendulum sway with decaying oscillation & rising scale.
]]
function Entrances.Swing(element: GuiObject, config: SwingConfig?)
	LayoutSlot.Wrap(element, true)

	local dur = (config and config.duration) or 1.2
	local cfg = {
		duration = dur,
		amplitude = (config and config.amplitudeDeg) or 20,
		oscillations = (config and config.oscillations) or 4,
		fromScale = (config and config.fromScale) or 0.5,
	}

	local entry: ActiveEntrance = {
		kind = "swing",
		element = element,
		t = 0,
		duration = dur,
		config = cfg,
		basePos = element.Position,
		baseSize = element.Size,
		hasLanded = false,
	}
	table.insert(activeEntrances, entry)
end

-- Step loop for complex physics-based entrances
function Entrances.Step(dt: number)
	for i = #activeEntrances, 1, -1 do
		local entry = activeEntrances[i]
		local el = entry.element

		if not el.Parent then
			table.remove(activeEntrances, i)
			continue
		end

		entry.t += dt
		local t = entry.t
		local cfg = entry.config

		if entry.kind == "drop" then
			local yPx, sx, sy, alpha = SpringMath.DropAt(t, cfg.height, cfg.duration, cfg.bounce, cfg.squash, cfg.fade)
			local parent = el.Parent
			local parentH = (parent and parent:IsA("GuiObject") and parent.AbsoluteSize.Y) or 1
			if parentH < 1 then parentH = 1 end

			-- Apply scale and vertical offset
			local sz = entry.baseSize
			local po = entry.basePos
			el.Size = UDim2.new(sz.X.Scale * sx, sz.X.Offset * sx, sz.Y.Scale * sy, sz.Y.Offset * sy)
			el.Position = UDim2.new(po.X.Scale, po.X.Offset, po.Y.Scale + (yPx / parentH) + (1 - sy) * 0.5, po.Y.Offset)

			-- Impact sound trigger
			if not entry.hasLanded and t >= 0.55 * cfg.duration then
				entry.hasLanded = true
				if cfg.soundId > 0 then
					local snd = el:FindFirstChild("Wisp_DropSound") :: Sound?
					if not snd then
						snd = Instance.new("Sound")
						snd.Name = "Wisp_DropSound"
						snd.SoundId = "rbxassetid://" .. tostring(cfg.soundId)
						snd.Parent = el
					end
					pcall(function() SoundService:PlayLocalSound(snd) end)
				end
			end

			-- Finish
			if t >= entry.duration then
				el.Size = entry.baseSize
				el.Position = entry.basePos
				table.remove(activeEntrances, i)
			end

		elseif entry.kind == "swing" then
			local deg, scX, scY, nudgeY = SpringMath.SwingAt(t, cfg.duration, cfg.amplitude, cfg.oscillations, cfg.fromScale)
			local sz = entry.baseSize
			local po = entry.basePos

			el.Size = UDim2.new(sz.X.Scale * scX, sz.X.Offset * scX, sz.Y.Scale * scY, sz.Y.Offset * scY)
			el.Position = UDim2.new(po.X.Scale, po.X.Offset, po.Y.Scale + nudgeY, po.Y.Offset)
			ChannelComposer.SetRotation(el, "r_juice", deg)

			if t >= entry.duration then
				el.Size = entry.baseSize
				el.Position = entry.basePos
				ChannelComposer.SetRotation(el, "r_juice", 0)
				table.remove(activeEntrances, i)
			end
		end
	end
end

return Entrances
