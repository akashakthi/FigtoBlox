-- Pure motion sampling. Engine easing is injected by the renderer.
local MotionMath = {}

function MotionMath.Ease(t, style, direction)
	t = math.clamp(t, 0, 1)
	local function f(x)
		if style == "Linear" then return x end
		if style == "Sine" then return 1 - math.cos(x * math.pi / 2) end
		if style == "Cubic" then return x * x * x end
		if style == "Back" then return x * x * ((1.70158 + 1) * x - 1.70158) end
		if style == "Spring" then
			local function springOut(v) return (1 - math.exp(-7 * v) * math.cos(11 * v)) / (1 - math.exp(-7) * math.cos(11)) end
			return 1 - springOut(1 - x)
		end
		return x * x
	end
	if direction == "In" then return f(t) end
	if direction == "InOut" then
		if t < 0.5 then return f(t * 2) / 2 end
		return 1 - f((1 - t) * 2) / 2
	end
	return 1 - f(1 - t)
end

function MotionMath.Visibility(m, progress)
	local p = m.parameters
	return {scale = (m.preset == "modal" or m.preset == "pop") and math.max(.01, p.scaleFrom + (1 - p.scaleFrom) * progress) or 1,
		x = m.preset == "slide" and (p.x or 0) * (1 - progress) or 0,
		y = m.preset == "slide" and (p.y or 0) * (1 - progress) or 0,
		rotation = 0, alpha = math.clamp(progress, 0, 1), phase = progress}
end

function MotionMath.Sample(m, elapsedMs, ease, state)
	local t = math.max(0, elapsedMs - m.delayMs)
	local span = m.durationMs * (m.reverses and 2 or 1)
	local done = m.repeatCount >= 0 and t >= span * (m.repeatCount + 1)
	local phase = done and (m.reverses and 0 or 1) or (t % span) / m.durationMs
	if phase > 1 then phase = 2 - phase end
	local value = (ease or MotionMath.Ease)(phase, m.easing.style, m.easing.direction)
	local p = m.parameters
	local out = {scale = 1, x = 0, y = 0, rotation = 0, alpha = 1, phase = phase, done = done}
	if m.preset == "modal" or m.preset == "pop" or m.preset == "slide" then local v=MotionMath.Visibility(m,value);v.phase=phase;v.done=done;return v
	elseif m.preset == "buttonScale" then out.scale = state == "rest" and 1 or state == "press" and p.pressScale or p.scaleTo
	elseif m.preset == "buttonTilt" then out.rotation = state == "rest" and 0 or state == "press" and p.pressDegrees or p.degrees
	elseif m.preset == "pulse" then out.scale = 1 + p.amplitude * (1 - math.cos(phase * math.pi * 2)) / 2
	elseif m.preset == "float" then out.x = (p.x or 0) * math.sin(phase * math.pi * 2); out.y = (p.y or 0) * math.sin(phase * math.pi * 2)
	elseif m.preset == "spin" or m.preset == "flow" then out.rotation = p.degrees * phase
	elseif m.preset == "drift" then out.x = (p.x or 0) * phase; out.y = (p.y or 0) * phase end
	return out
end

return MotionMath
