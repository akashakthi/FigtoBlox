-- Pure motion sampling. Engine easing is injected by the renderer.
local MotionMath = {}

function MotionMath.Ease(t, style, direction)
	t = math.clamp(t, 0, 1)
	local function f(x)
		if style == "Linear" then return x end
		if style == "Sine" then return 1 - math.cos(x * math.pi / 2) end
		return x * x
	end
	if direction == "In" then return f(t) end
	if direction == "InOut" then
		if t < 0.5 then return f(t * 2) / 2 end
		return 1 - f((1 - t) * 2) / 2
	end
	return 1 - f(1 - t)
end

function MotionMath.Sample(m, elapsedMs, ease)
	local t = math.max(0, elapsedMs - m.delayMs)
	local span = m.durationMs * (m.reverses and 2 or 1)
	local done = m.repeatCount >= 0 and t >= span * (m.repeatCount + 1)
	local phase = done and (m.reverses and 0 or 1) or (t % span) / m.durationMs
	if phase > 1 then phase = 2 - phase end
	local value = (ease or MotionMath.Ease)(phase, m.easing.style, m.easing.direction)
	local p = m.parameters
	local out = {scale = 1, x = 0, y = 0, rotation = 0, alpha = 1, phase = phase, done = done}
	if m.preset == "modal" then out.scale = p.scaleFrom + (1 - p.scaleFrom) * value; out.alpha = value
	elseif m.preset == "slide" then out.x = (p.x or 0) * (1 - value); out.y = (p.y or 0) * (1 - value); out.alpha = value
	elseif m.preset == "float" then out.x = (p.x or 0) * math.sin(phase * math.pi * 2); out.y = (p.y or 0) * math.sin(phase * math.pi * 2)
	elseif m.preset == "spin" or m.preset == "flow" then out.rotation = p.degrees * phase
	elseif m.preset == "drift" then out.x = (p.x or 0) * phase; out.y = (p.y or 0) * phase end
	return out
end

return MotionMath
