--!strict
--[[
	WispMotion: SpringMath
	Pure mathematical algorithms reverse-engineered from Framewisp:
	- Semi-implicit Euler damped harmonic oscillator (spring physics)
	- Newton-Raphson 8-iteration Cubic Bezier curve evaluator
	- Heavyweight gravity drop physics with impact squash & rebound
	- Exponentially damped pendulum oscillation (swing entrance)
	- Incommensurate dual-frequency screen shake rumble
	- Easing primitives (Linear, Quad, Sine, Back, In, Out, InOut)
]]

local SpringMath = {}

export type CubicBezierCoords = {
	x1: number,
	y1: number,
	x2: number,
	y2: number,
}

-- Clamp helper
function SpringMath.Clamp(value: number, minVal: number, maxVal: number): number
	if value < minVal then return minVal end
	if value > maxVal then return maxVal end
	return value
end

-- Standard Easing functions
function SpringMath.Ease(style: string, direction: string, t: number): number
	t = SpringMath.Clamp(t, 0, 1)
	local function base(x: number): number
		if style == "Linear" or style == "lin" then
			return x
		elseif style == "Sine" then
			return 1 - math.cos(x * math.pi * 0.5)
		elseif style == "Back" or style == "back" then
			local c = 2.2
			return (c + 1) * x * x * x - c * x * x
		elseif style == "Out" or style == "out" then
			return 1 - (1 - x) ^ 3
		end
		-- Default: Quad
		return x * x
	end

	if direction == "In" then
		return base(t)
	elseif direction == "InOut" or direction == "inout" then
		if t < 0.5 then
			return base(t * 2) * 0.5
		else
			return 1 - base((1 - t) * 2) * 0.5
		end
	else -- Out
		if style == "Back" or style == "back" then
			local c = 2.2
			local x = t - 1
			return 1 + (c + 1) * (x * x * x) + c * (x * x)
		end
		return 1 - base(1 - t)
	end
end

--[[
	Newton-Raphson 8-iteration Cubic Bezier solver.
	Solves parametric x(t) = progress for t, then evaluates y(t).
]]
function SpringMath.SolveCubicBezier(coords: CubicBezierCoords, p: number): number
	local x1, y1, x2, y2 = coords.x1, coords.y1, coords.x2, coords.y2
	local t = SpringMath.Clamp(p, 0, 1)

	-- 8 Newton-Raphson iterations
	for _ = 1, 8 do
		local omt = 1 - t
		-- x(t) = 3(1-t)^2 * t * x1 + 3(1-t) * t^2 * x2 + t^3
		local currentX = 3 * omt * omt * t * x1 + 3 * omt * t * t * x2 + t * t * t
		-- dx/dt = 3(1-t)^2 * x1 + 6(1-t) * t * (x2 - x1) + 3t^2 * (1 - x2)
		local dx = 3 * omt * omt * x1 + 6 * omt * t * (x2 - x1) + 3 * t * t * (1 - x2)
		if math.abs(dx) < 1e-6 then break end
		t = SpringMath.Clamp(t - (currentX - p) / dx, 0, 1)
	end

	local o = 1 - t
	-- y(t) = 3(1-t)^2 * t * y1 + 3(1-t) * t^2 * y2 + t^3
	return 3 * o * o * t * y1 + 3 * o * t * t * y2 + t * t * t
end

-- Parse string format "c:x1,y1,x2,y2"
function SpringMath.ParseBezier(spec: string): CubicBezierCoords?
	local x1Str, y1Str, x2Str, y2Str = spec:match("^c:([%-%d%.]+),([%-%d%.]+),([%-%d%.]+),([%-%d%.]+)$")
	if not x1Str then return nil end
	return {
		x1 = tonumber(x1Str) or 0,
		y1 = tonumber(y1Str) or 0,
		x2 = tonumber(x2Str) or 1,
		y2 = tonumber(y2Str) or 1,
	}
end

--[[
	Semi-implicit Euler step for damped harmonic oscillator (Spring).
	F = -K * (x - target) - C * v
]]
function SpringMath.StepSpring(
	pos: number,
	vel: number,
	target: number,
	k: number,
	c: number,
	dt: number
): (number, number)
	local clampedDt = math.min(dt, 0.05)
	local newVel = vel + (-k * (pos - target) - c * vel) * clampedDt
	local newPos = pos + newVel * clampedDt
	return newPos, newVel
end

--[[
	Heavyweight gravity drop trajectory calculation (Framewisp Drop physics).
	Simulates a real physical weight falling, landing with squashing impact,
	followed by an elastic bounce and return to rest.
	
	Returns: (yOffsetPx, scaleX, scaleY, alpha)
]]
function SpringMath.DropAt(
	t: number,
	height: number,
	duration: number,
	bounce: number,
	squash: number,
	hasFade: boolean
): (number, number, number, number)
	local Tf = 0.55 * duration
	local Tb = math.max(0.1, duration - Tf - 0.08)

	if t < 0 then
		return -height, 1, 1, hasFade and 0 or 1
	end

	local y = 0
	local q = 0

	if t < Tf then
		-- Phase 1: Free-fall under gravity (accelerates downward)
		local p = t / Tf
		y = -height * (1 - p * p)
	elseif t < Tf + 0.08 then
		-- Phase 2: Ground impact & squash
		local impactProgress = (t - Tf) / 0.08
		q = math.sin(impactProgress * math.pi * 0.5)
	else
		-- Phase 3: Elastic rebound bounce & settle
		local r = t - Tf - 0.08
		y = -height * bounce * math.sin(math.pi * math.min(1, r / Tb))
		local x = math.min(1, r / 0.2)
		-- Back.Out recovery curve
		q = 1 - (1 + 3.2 * (x - 1) ^ 3 + 2.2 * (x - 1) ^ 2)
	end

	local scaleX = 1 + 0.6 * squash * q
	local scaleY = 1 - squash * q
	local alpha = hasFade and math.min(1, t / (0.3 * Tf)) or 1

	return y, scaleX, scaleY, alpha
end

-- Total duration of drop animation including bounce & settle
function SpringMath.DropLength(duration: number): number
	local Tf = 0.55 * duration
	local Tb = math.max(0.1, duration - Tf - 0.08)
	return Tf + 0.08 + math.max(Tb, 0.2)
end

--[[
	Exponentially damped pendulum swing entrance (Framewisp Swing physics).
	Returns: (degrees, scale, pitchFactor, verticalNudge)
]]
function SpringMath.SwingAt(
	t: number,
	duration: number,
	amplitudeDeg: number,
	oscillations: number,
	fromScale: number
): (number, number, number, number)
	local p = math.min(1, t / duration)
	if p >= 1 then
		return 0, 1, 1, 0
	end

	-- Damped oscillation: A * e^(-4p) * cos(2pi * n * p)
	local deg = amplitudeDeg * math.exp(-4 * p) * math.cos(p * math.pi * 2 * oscillations)
	local th = math.rad(deg)

	-- Scale rise using Back.Out curve
	local rise = math.min(1, t / (duration * 0.3))
	local c = 2.2
	local sc = fromScale + (1 - fromScale) * (1 + (c + 1) * (rise - 1) ^ 3 + c * (rise - 1) ^ 2)

	local scaleX = sc
	local scaleY = sc * math.abs(math.cos(th))
	local nudgeY = -math.sin(th) * 0.09

	return deg, scaleX, scaleY, nudgeY
end

--[[
	Incommensurate dual-frequency rumble shake (Framewisp Shake physics).
	Uses prime harmonic multipliers (53 and 47) to guarantee non-repeating jitter.
	Returns: (dx, dy)
]]
function SpringMath.ShakeAt(
	t: number,
	duration: number,
	amplitude: number
): (number, number)
	local p = math.clamp(t / duration, 0, 1)
	local decay = 1 - p
	local amp = amplitude * decay
	local dx = math.sin(t * 53) * amp
	local dy = math.cos(t * 47) * amp
	return dx, dy
end

return SpringMath
