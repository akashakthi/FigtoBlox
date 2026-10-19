--!strict
--[[
	Test suite for WispMotion SpringMath using Lune
]]

local SpringMath = require("../library/wisp-motion/SpringMath")

print("=== Running WispMotion SpringMath Test Suite ===")

-- 1. Test Easing functions
do
	local quadOut0 = SpringMath.Ease("Quad", "Out", 0)
	local quadOutHalf = SpringMath.Ease("Quad", "Out", 0.5)
	local quadOut1 = SpringMath.Ease("Quad", "Out", 1)
	assert(math.abs(quadOut0 - 0) < 1e-5, "Quad Out at 0 failed")
	assert(math.abs(quadOutHalf - 0.75) < 1e-5, "Quad Out at 0.5 failed")
	assert(math.abs(quadOut1 - 1) < 1e-5, "Quad Out at 1 failed")

	local linearHalf = SpringMath.Ease("Linear", "Out", 0.5)
	assert(math.abs(linearHalf - 0.5) < 1e-5, "Linear Out at 0.5 failed")
	print("✓ Standard Easing passed")
end

-- 2. Test Newton-Raphson Cubic Bezier solver
do
	local spec = "c:0.25,0.1,0.25,1" -- CSS ease
	local coords = SpringMath.ParseBezier(spec)
	assert(coords ~= nil, "Failed to parse bezier string")
	assert(coords.x1 == 0.25 and coords.y1 == 0.1, "Parsed coordinates mismatch")

	local y0 = SpringMath.SolveCubicBezier(coords, 0)
	local y1 = SpringMath.SolveCubicBezier(coords, 1)
	local yMid = SpringMath.SolveCubicBezier(coords, 0.5)

	assert(math.abs(y0 - 0) < 1e-4, "Cubic bezier at 0 failed: " .. tostring(y0))
	assert(math.abs(y1 - 1) < 1e-4, "Cubic bezier at 1 failed: " .. tostring(y1))
	assert(yMid > 0 and yMid < 1, "Cubic bezier at mid out of bounds: " .. tostring(yMid))
	print("✓ Newton-Raphson Cubic Bezier solver passed")
end

-- 3. Test Semi-Implicit Euler Damped Harmonic Oscillator (Spring)
do
	local pos, vel = 0, 0
	local target = 100
	local k, c = 260, 14
	local dt = 1 / 60

	-- Step 120 frames (2 seconds)
	for _ = 1, 120 do
		pos, vel = SpringMath.StepSpring(pos, vel, target, k, c, dt)
	end

	-- After 2 seconds with K=260 and C=14, the spring should have settled very close to target (100)
	assert(math.abs(pos - target) < 1.0, "Spring failed to settle. Final pos: " .. tostring(pos))
	assert(math.abs(vel) < 5.0, "Spring velocity still high: " .. tostring(vel))
	print("✓ Damped Harmonic Spring simulation passed (settled to " .. string.format("%.2f", pos) .. ")")
end

-- 4. Test Heavyweight Gravity Drop Physics
do
	local height = 160
	local dur = 0.6
	local bounce = 0.12
	local squash = 0.10
	local fade = true

	-- Initial state: t=0
	local y0, sx0, sy0, a0 = SpringMath.DropAt(0, height, dur, bounce, squash, fade)
	assert(y0 == -height, "Drop at t=0 should be -height")
	assert(sx0 == 1 and sy0 == 1, "Drop at t=0 scale should be 1")

	-- Mid fall: t = 0.55 * dur (ground impact)
	local tf = 0.55 * dur
	local yImpact, sxImpact, syImpact, aImpact = SpringMath.DropAt(tf, height, dur, bounce, squash, fade)
	assert(math.abs(yImpact) < 1.0, "Ground impact Y should be ~0: " .. tostring(yImpact))
	assert(aImpact >= 1.0, "Fade at impact should be fully opaque: " .. tostring(aImpact))

	-- Squash phase: tf + 0.04
	local ySquash, sxSquash, sySquash, _ = SpringMath.DropAt(tf + 0.04, height, dur, bounce, squash, fade)
	assert(sxSquash > 1.0, "ScaleX during squash should expand > 1: " .. tostring(sxSquash))
	assert(sySquash < 1.0, "ScaleY during squash should compress < 1: " .. tostring(sySquash))

	-- Settle length
	local len = SpringMath.DropLength(dur)
	assert(len > dur, "Total drop duration should include settle time")
	print("✓ Heavyweight Gravity Drop physics passed")
end

-- 5. Test Damped Pendulum Swing Physics
do
	local dur = 1.2
	local amp = 20
	local n = 4
	local from = 0.5

	local deg0, sx0, sy0, nudge0 = SpringMath.SwingAt(0, dur, amp, n, from)
	assert(math.abs(deg0 - amp) < 1e-4, "Initial angle should be amplitude: " .. tostring(deg0))
	assert(sx0 == from, "Initial scale should be fromScale: " .. tostring(sx0))

	-- At finish: t = dur
	local degEnd, sxEnd, syEnd, nudgeEnd = SpringMath.SwingAt(dur, dur, amp, n, from)
	assert(degEnd == 0, "Final angle should be 0")
	assert(sxEnd == 1 and syEnd == 1, "Final scale should be 1")
	assert(nudgeEnd == 0, "Final nudge should be 0")
	print("✓ Damped Pendulum Swing physics passed")
end

-- 6. Test Dual-Frequency Shake Rumble
do
	local dur = 0.5
	local amp = 6.0
	local dx0, dy0 = SpringMath.ShakeAt(0, dur, amp)
	local dxMid, dyMid = SpringMath.ShakeAt(0.25, dur, amp)
	local dxEnd, dyEnd = SpringMath.ShakeAt(dur, dur, amp)

	assert(dx0 == 0, "dx at t=0 should be sin(0) = 0")
	assert(dy0 == amp, "dy at t=0 should be cos(0)*amp = amp")
	assert(dxEnd == 0 and dyEnd == 0, "Shake at t=dur should be decayed to 0")
	print("✓ Incommensurate Dual-Frequency Shake passed")
end

print("=== ALL WISPMOTION SPRINGMATH TESTS PASSED! ===")
