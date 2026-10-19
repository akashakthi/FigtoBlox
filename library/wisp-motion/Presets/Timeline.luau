--!strict
--[[
	WispMotion: Presets.Timeline
	Keyframe timeline engine (fwtl v1) reverse-engineered from Framewisp:
	- Channels: scale, rot, x, y, op (opacity), pitch (3D angle)
	- Dual-lane: 'intro' (plays once upon visibility) + 'loop' (endless repetition)
	- Newton-Raphson cubic bezier solver for arbitrary bezier easing
]]

local SpringMath = require(script.Parent.Parent.SpringMath)
local ChannelComposer = require(script.Parent.Parent.ChannelComposer)

local Timeline = {}

export type Keyframe = {
	t: number, -- Normalized 0..1
	v: number, -- Channel value
	e: string?, -- Easing: "lin", "out", "inout", "back", "hold", or "c:x1,y1,x2,y2"
}

export type TimelineLane = {
	dur: number,
	ch: { [string]: { Keyframe } },
}

export type TimelineSpec = {
	fps: number?,
	intro: TimelineLane?,
	loop: TimelineLane?,
}

type ActiveTimeline = {
	element: GuiObject,
	spec: TimelineSpec,
	t: number,
	baseRot: number,
	fadeTargets: { { inst: GuiObject, prop: string, base: number } },
}

local activeTimelines: { ActiveTimeline } = {}

local DEFAULTS: { [string]: number } = {
	scale = 1.0,
	rot = 0.0,
	x = 0.0,
	y = 0.0,
	op = 1.0,
	pitch = 0.0,
}

-- Sample channel keyframes at normalized time t
local function sampleChannel(keys: { Keyframe }?, t: number, defaultVal: number): number
	if not keys or #keys == 0 then return defaultVal end
	if t <= keys[1].t then return keys[1].v end
	local last = keys[#keys]
	if t >= last.t then return last.v end

	for i = 2, #keys do
		if t <= keys[i].t then
			local k0, k1 = keys[i - 1], keys[i]
			local span = math.max(1e-6, k1.t - k0.t)
			local progress = (t - k0.t) / span
			local easing = k1.e or "lin"

			local easedProgress: number
			if easing:sub(1, 2) == "c:" then
				local coords = SpringMath.ParseBezier(easing)
				easedProgress = coords and SpringMath.SolveCubicBezier(coords, progress) or progress
			else
				easedProgress = SpringMath.Ease(easing, "Out", progress)
			end

			return k0.v + (k1.v - k0.v) * easedProgress
		end
	end
	return last.v
end

-- Collect descendant properties that respond to opacity (op)
local function collectFadeTargets(root: GuiObject): { { inst: GuiObject, prop: string, base: number } }
	local list = {}
	local function add(inst: Instance)
		if inst:IsA("GuiObject") then
			table.insert(list, { inst = inst, prop = "BackgroundTransparency", base = inst.BackgroundTransparency })
		end
		if inst:IsA("TextLabel") or inst:IsA("TextButton") then
			table.insert(list, { inst = inst, prop = "TextTransparency", base = inst.TextTransparency })
			table.insert(list, { inst = inst, prop = "TextStrokeTransparency", base = inst.TextStrokeTransparency })
		elseif inst:IsA("ImageLabel") or inst:IsA("ImageButton") then
			table.insert(list, { inst = inst, prop = "ImageTransparency", base = inst.ImageTransparency })
		end
		for _, child in ipairs(inst:GetChildren()) do add(child) end
	end
	add(root)
	return list
end

-- Play a multi-channel timeline on an element
function Timeline.Play(element: GuiObject, spec: TimelineSpec): () -> ()
	local entry: ActiveTimeline = {
		element = element,
		spec = spec,
		t = 0,
		baseRot = element.Rotation,
		fadeTargets = collectFadeTargets(element),
	}
	table.insert(activeTimelines, entry)

	return function()
		local idx = table.find(activeTimelines, entry)
		if idx then table.remove(activeTimelines, idx) end
		ChannelComposer.SetScale(element, "k_tl", 1.0)
		ChannelComposer.SetRotation(element, "r_tl", 0.0)
	end
end

-- Render loop step
function Timeline.Step(dt: number)
	for i = #activeTimelines, 1, -1 do
		local entry = activeTimelines[i]
		local el = entry.element
		if not el.Parent then
			table.remove(activeTimelines, i)
			continue
		end

		local spec = entry.spec
		local fpsFactor = ((spec.fps or 30) / 30)
		entry.t += dt * fpsFactor

		local introDur = (spec.intro and spec.intro.dur) or 0
		local currentLane: TimelineLane?
		local t01 = 0

		if spec.intro and entry.t < introDur then
			currentLane = spec.intro
			t01 = entry.t / math.max(0.05, introDur)
		elseif spec.loop then
			currentLane = spec.loop
			local loopDur = math.max(0.05, spec.loop.dur)
			t01 = ((entry.t - introDur) % loopDur) / loopDur
		else
			currentLane = spec.intro
			t01 = 1.0
		end

		if currentLane and currentLane.ch then
			local v: { [string]: number } = {}
			for name, def in pairs(DEFAULTS) do
				v[name] = sampleChannel(currentLane.ch[name], t01, def)
			end

			-- Apply Scale
			ChannelComposer.SetScale(el, "k_tl", v.scale)

			-- Apply Rotation
			ChannelComposer.SetRotation(el, "r_tl", v.rot)

			-- Apply Translation
			el.Position = UDim2.fromScale(0.5 + v.x, 0.5 + v.y)

			-- Apply Opacity
			local fadeFactor = 1 - math.clamp(v.op, 0, 1)
			for _, item in ipairs(entry.fadeTargets) do
				if item.inst.Parent then
					pcall(function()
						(item.inst :: any)[item.prop] = item.base + (1 - item.base) * fadeFactor
					end)
				end
			end
		end
	end
end

return Timeline
