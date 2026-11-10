local RunService = game:GetService("RunService")
local GuiService = game:GetService("GuiService")
local HttpService = game:GetService("HttpService")
local Math = require(script.Parent.Math)
local Trove = require(script.Parent.Trove)
local Runtime = {}

local function ease(t, style, direction)
	return Math.Ease(t, style, direction)
end
local function visibilityMotion(m) return m.preset == "modal" or m.preset == "slide" or m.preset == "pop" end
local function buttonMotion(m) return m.preset == "buttonScale" or m.preset == "buttonTilt" end
local function visible(n, screen)
	local p = n
	while p and p ~= screen do
		if p:IsA("GuiObject") and not p.Visible then return false end
		p = p.Parent
	end
	return screen.Enabled ~= false
end
local function scaleHost(node, trove)
	local host = node:FindFirstChildOfClass("UIScale")
	if host and host.Name ~= "FW_Scale" and not host:GetAttribute("FW_Owned") then return nil end
	if not host then host = Instance.new("UIScale"); host.Name = "FW_Scale"; host:SetAttribute("FW_Owned", true); host.Parent = node; trove:Add(host) end
	local factor = Instance.new("NumberValue"); factor.Name = "k_motion"; factor.Value = 1; factor.Parent = host
	trove:Add(factor)
	return {host = host, factor = factor}
end
local function applyScale(binding, value)
	if not binding or not binding.host.Parent then return end
	binding.factor.Value = value
	local total = 1
	for _, child in ipairs(binding.host:GetChildren()) do if child:IsA("NumberValue") then total *= child.Value end end
	binding.host.Scale = total
end
local function overlay(node, m, trove)
	local mask = Instance.new("CanvasGroup"); mask.Name = "FTB_MotionOverlay"; mask.BackgroundTransparency = 1
	mask.Size = UDim2.fromScale(1, 1); mask.ZIndex = node.ZIndex + 1; mask.ClipsDescendants = true
	mask:SetAttribute("FTB_EffectOwned", true); mask.Parent = node; trove:Add(mask)
	local corner = node:FindFirstChildOfClass("UICorner"); if corner then corner:Clone().Parent = mask end
	local pieces = {}
	for i = 1, (m.preset == "beam" and m.parameters.count or 1) do
		local piece = Instance.new("Frame"); piece.BorderSizePixel = 0; piece.BackgroundColor3 = Color3.new(1, 1, 1)
		piece.BackgroundTransparency = 1 - m.parameters.opacity; piece.ZIndex = mask.ZIndex
		piece.Size = m.preset == "beam" and UDim2.fromScale(m.parameters.width, 0.7) or UDim2.fromScale(m.parameters.width, 2)
		piece.Rotation = m.preset == "beam" and -14 or 18; piece.Parent = mask
		local gradient = Instance.new("UIGradient"); gradient.Rotation = m.preset == "beam" and 90 or 0
		gradient.Transparency = NumberSequence.new({NumberSequenceKeypoint.new(0, 1), NumberSequenceKeypoint.new(0.5, 0), NumberSequenceKeypoint.new(1, 1)})
		gradient.Parent = piece; pieces[#pieces + 1] = piece
	end
	return {mask = mask, pieces = pieces}
end

function Runtime.Start(screen, owner, clock)
	local trove = Trove.new()
	local ok, spec = pcall(function() return HttpService:JSONDecode(screen:GetAttribute("FTB_MotionSpec") or "{}") end)
	if not ok or spec.version ~= 1 then return trove end
	local targets, groups, alphaBase = {}, {}, {}
	for _, n in ipairs(screen:GetDescendants()) do if n:IsA("GuiObject") and n:GetAttribute("FigmaNodeId") then targets[n:GetAttribute("FigmaNodeId")] = n end end
	local root = screen:FindFirstChildWhichIsA("GuiObject")
	local function note(message) warn("[FigtoBlox Motion] " .. message) end
	local function captureAlpha(node)
		if alphaBase[node] then return end
		local ancestor = node
		while ancestor and ancestor ~= screen do
			if ancestor:GetAttribute("FTB_EffectOwned") then return end
			ancestor = ancestor.Parent
		end
		local base = {}
		if node:IsA("GuiObject") then base.BackgroundTransparency = node.BackgroundTransparency end
		if node:IsA("TextLabel") or node:IsA("TextButton") or node:IsA("TextBox") then base.TextTransparency = node.TextTransparency; base.TextStrokeTransparency = node.TextStrokeTransparency end
		if node:IsA("ImageLabel") or node:IsA("ImageButton") then base.ImageTransparency = node.ImageTransparency end
		if node:IsA("UIStroke") then base.Transparency = node.Transparency end
		if next(base) then alphaBase[node] = base end
	end
	for _, m in ipairs(spec.motions or {}) do
		local node = targets[m.targetNodeId]
		if not node then note("Missing target " .. tostring(m.targetNodeId)); continue end
		local group = groups[node]
		if not group then
			group = {node = node, basePosition = node.Position, baseRotation = node.Rotation, entries = {}, desiredVisible = node.Visible, hover = false, pressed = false}
			groups[node] = group
		end
		local entry = {motion = m, elapsed = 0, hiding = false, active = true, currentScale = 1, fromScale = 1, currentTilt = 0, fromTilt = 0, buttonState = "rest", progress = 0, fromProgress = 0}
		if m.preset == "buttonScale" or m.preset == "modal" or m.preset == "pop" or m.preset == "pulse" then
			group.scale = group.scale or scaleHost(node, trove)
			if not group.scale then note("Scale motion skipped on a manually owned UIScale: " .. node.Name); continue end
		end
		if m.preset == "slide" or m.preset == "float" then
			local parent = node.Parent
			if parent:FindFirstChildOfClass("UIListLayout") or parent:FindFirstChildOfClass("UIGridLayout") then note("Position motion needs an inner content frame under a layout: " .. node.Name); continue end
			group.writePosition = true
		end
		if m.preset == "spin" or m.preset == "buttonTilt" then group.writeRotation = true end
		if visibilityMotion(m) then
			group.visibility = true; entry.alphaNodes = {node}; captureAlpha(node)
			local descendants = node:GetDescendants()
			if #descendants > 512 then note("Fade target exceeds 512 descendants: " .. node.Name); continue end
			for _, d in ipairs(descendants) do captureAlpha(d); entry.alphaNodes[#entry.alphaNodes + 1] = d end
			if m.trigger == "hide" then entry.elapsed = m.delayMs + m.durationMs; entry.progress = 1; entry.fromProgress = 1 end
		elseif m.preset == "shine" or m.preset == "beam" then entry.overlay = overlay(node, m, trove)
		elseif m.preset == "flow" then
			entry.gradient = node:FindFirstChildOfClass("UIGradient")
			if not entry.gradient then note("Gradient flow requires a linear gradient: " .. node.Name); continue end
			entry.baseGradientRotation = entry.gradient.Rotation
		elseif m.preset == "drift" then
			if not node:IsA("ImageLabel") and not node:IsA("ImageButton") then note("Drift requires image artwork: " .. node.Name); continue end
			entry.originalImageAlpha = node.ImageTransparency
			local mask = Instance.new("CanvasGroup"); mask.Name = "FTB_DriftOverlay"; mask.BackgroundTransparency = 1; mask.ClipsDescendants = true
			mask.Size = UDim2.fromScale(1, 1); mask.ZIndex = node.ZIndex; mask:SetAttribute("FTB_EffectOwned", true); mask.Parent = node; trove:Add(mask)
			local corner = node:FindFirstChildOfClass("UICorner"); if corner then corner:Clone().Parent = mask end
			local image = Instance.new("ImageLabel"); image.BackgroundTransparency = 1; image.Image = node.Image; image.ImageColor3 = node.ImageColor3
			image.ImageTransparency = entry.originalImageAlpha; image.ScaleType = Enum.ScaleType.Tile; image.ZIndex = mask.ZIndex
			image.Size = UDim2.new(1, math.abs(m.parameters.x or 0) * 2 + 128, 1, math.abs(m.parameters.y or 0) * 2 + 128)
			image.Parent = mask; entry.drift = image
		end
		group.entries[#group.entries + 1] = entry
	end

	local function startVisibility(group, show)
		group.desiredVisible = show
		group.hiding = not show
		group.internalVisibility = true
		if show or group.visibility then group.node.Visible = true end
		group.internalVisibility = false
		for _, e in ipairs(group.entries) do
			if visibilityMotion(e.motion) then e.fromProgress = e.progress; e.elapsed = 0; e.hiding = not show; e.active = true end
		end
	end
	for node, group in pairs(groups) do
		local function state()
			local wanted = group.pressed and "press" or group.hover and "hover" or "rest"
			for _, e in ipairs(group.entries) do if buttonMotion(e.motion) and e.buttonState ~= wanted then e.fromScale = e.currentScale; e.fromTilt = e.currentTilt; e.elapsed = 0; e.buttonState = wanted end end
		end
		if node:IsA("GuiButton") then
			trove:Add(node.MouseEnter:Connect(function() group.hover = true; state() end))
			trove:Add(node.MouseLeave:Connect(function() group.hover = false; group.pressed = false; state() end))
			trove:Add(node.SelectionGained:Connect(function() group.hover = true; state() end))
			trove:Add(node.SelectionLost:Connect(function() group.hover = false; group.pressed = false; state() end))
			trove:Add(node.InputBegan:Connect(function(input) if input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch or input.KeyCode == Enum.KeyCode.ButtonA then group.pressed = true; state() end end))
			trove:Add(node.InputEnded:Connect(function(input) if input.UserInputType == Enum.UserInputType.MouseButton1 or input.UserInputType == Enum.UserInputType.Touch or input.KeyCode == Enum.KeyCode.ButtonA then group.pressed = false; state() end end))
		end
		if group.visibility then trove:Add(node:GetPropertyChangedSignal("Visible"):Connect(function()
			if group.internalVisibility then return end
			if group.hiding and node.Visible then return end
			if not node.Visible and not group.desiredVisible then return end
			startVisibility(group, node.Visible)
		end)) end
	end
	local control = Instance.new("BindableEvent"); control.Name = "FTB_MotionControl"; control:SetAttribute("FTB_EffectOwned", true); control.Parent = screen; trove:Add(control)
	trove:Add(control.Event:Connect(function(action, nodeId)
		local group = groups[targets[nodeId]]
		if not group then return end
		if action == "Show" then startVisibility(group, true)
		elseif action == "Hide" then if group.visibility then startVisibility(group, false) else group.node.Visible = false end
		elseif action == "Hover" or action == "Press" or action == "Release" then
			for _, e in ipairs(group.entries) do if buttonMotion(e.motion) then e.fromScale = e.currentScale; e.fromTilt = e.currentTilt; e.elapsed = 0; e.buttonState = action == "Press" and "press" or action == "Hover" and "hover" or "rest" end end
		end
	end))
	local frameCount = 0
	local function step(dt)
		local reduced = screen:GetAttribute("FTB_ReducedMotion") == true or GuiService.ReducedMotionEnabled
		local multipliers = {}
		local designH = screen:GetAttribute("BB_DesignH") or 1
		local rootHost = root and root:FindFirstChild("FW_Scale")
		local rootFactor = rootHost and rootHost:IsA("UIScale") and math.max(.001,rootHost.Scale) or 1
		local k = screen:GetAttribute("FTB_LayoutPolicy")=="constraints" and 1 or (root and root.AbsoluteSize.Y / designH / rootFactor or 1)
		for node, group in pairs(groups) do
			if not node:IsDescendantOf(screen) then continue end
			local active = visible(node, screen)
			if active and group.wasActive == false and group.desiredVisible and not group.hiding then
				for _, e in ipairs(group.entries) do
					if visibilityMotion(e.motion) and e.motion.trigger == "show" then e.progress=0; e.fromProgress=0; e.elapsed=0; e.hiding=false end
				end
			end
			group.wasActive=active
			local x, y, rotation, scale, hideDone = 0, 0, 0, 1, true
			for _, e in ipairs(group.entries) do
				local m = e.motion
				if active and not reduced then e.elapsed += dt * 1000 end
        local sampleTime = e.hiding and (m.delayMs + math.max(0, m.durationMs - math.max(0, e.elapsed - m.delayMs))) or e.elapsed
				local sample = Math.Sample(m, sampleTime, ease)
				if visibilityMotion(m) then
					local goal = e.hiding and 0 or 1
					e.progress = e.fromProgress + (goal - e.fromProgress) * ease((e.elapsed - m.delayMs) / m.durationMs, m.easing.style, m.easing.direction)
					sample = Math.Visibility(m, e.progress)
				elseif m.preset == "buttonScale" then
					local goal = e.buttonState == "press" and m.parameters.pressScale or e.buttonState == "hover" and m.parameters.scaleTo or 1
					e.currentScale = e.fromScale + (goal - e.fromScale) * ease(math.clamp((e.elapsed - m.delayMs) / m.durationMs, 0, 1), m.easing.style, m.easing.direction)
					sample.scale = e.currentScale
				elseif m.preset == "buttonTilt" then
					local goal = e.buttonState == "press" and m.parameters.pressDegrees or e.buttonState == "hover" and m.parameters.degrees or 0
					e.currentTilt = e.fromTilt + (goal - e.fromTilt) * ease((e.elapsed - m.delayMs) / m.durationMs, m.easing.style, m.easing.direction)
					sample.rotation = e.currentTilt
				end
				if reduced then e.currentScale = 1; e.currentTilt = 0; e.progress = e.hiding and 0 or 1; sample = {scale = 1, x = 0, y = 0, rotation = 0, alpha = e.progress, phase = 0} end
				local px, py = sample.x, sample.y
				if m.parameters.unit == "parentFraction" then px *= node.Parent.AbsoluteSize.X; py *= node.Parent.AbsoluteSize.Y else px *= k; py *= k end
				if m.preset ~= "drift" then x += px; y += py end
				if m.preset ~= "flow" then rotation += sample.rotation end
				scale *= sample.scale
				if e.alphaNodes then
					for _, target in ipairs(e.alphaNodes) do multipliers[target] = (multipliers[target] or 1) * sample.alpha end
					if e.elapsed < m.durationMs + m.delayMs and not reduced then hideDone = false end
				end
				if e.overlay then
					e.overlay.mask.Visible = active and not reduced
					for i, piece in ipairs(e.overlay.pieces) do
						local phase = (sample.phase + (i - 1) / #e.overlay.pieces) % 1
						piece.Position = m.preset == "beam" and UDim2.fromScale(i / (#e.overlay.pieces + 1), 1 - phase * 1.7) or UDim2.fromScale(-m.parameters.width + phase * (1 + m.parameters.width * 2), -0.5)
					end
				elseif e.gradient and e.gradient.Parent then e.gradient.Rotation = e.baseGradientRotation + (reduced and 0 or sample.rotation)
				elseif e.drift then
					node.ImageTransparency = active and not reduced and 1 or e.originalImageAlpha
					e.drift.Parent.Visible = active and not reduced
					e.drift.TileSize = UDim2.fromOffset(math.max(1, math.abs(m.parameters.x or 0) * k, 64 * k), math.max(1, math.abs(m.parameters.y or 0) * k, 64 * k))
					e.drift.Position = UDim2.fromOffset(-64 * k + px, -64 * k + py)
				end
			end
			if active then
				if group.writePosition then node.Position = group.basePosition + UDim2.fromOffset(x, y) end
				if group.writeRotation then node.Rotation = group.baseRotation + rotation end
				applyScale(group.scale, scale)
			end
			if group.hiding and hideDone then group.hiding = false; group.internalVisibility = true; node.Visible = false; group.internalVisibility = false end
		end
		for node, props in pairs(alphaBase) do
			if node.Parent then for property, base in pairs(props) do node[property] = 1 - (1 - base) * (multipliers[node] or 1) end end
		end
		for node, group in pairs(groups) do
			if not node:IsDescendantOf(screen) then groups[node] = nil; targets[node:GetAttribute("FigmaNodeId")] = nil; continue end
			for _, e in ipairs(group.entries) do
				if e.overlay then e.overlay.mask.GroupTransparency = 1 - (multipliers[node] or 1) end
				if e.drift then
					e.drift.Parent.GroupTransparency = 1 - (multipliers[node] or 1)
					if visible(node, screen) and not reduced then node.ImageTransparency = 1 end
				end
			end
		end
		frameCount += 1
		if frameCount % 30 == 0 then screen:SetAttribute("FTB_MotionFrames", frameCount) end
	end
	trove:Add(function()
		for node, group in pairs(groups) do if node.Parent then if group.writePosition then node.Position = group.basePosition end; if group.writeRotation then node.Rotation = group.baseRotation end; applyScale(group.scale, 1) end
			for _, e in ipairs(group.entries) do if e.gradient and e.gradient.Parent then e.gradient.Rotation = e.baseGradientRotation end; if e.drift and node.Parent then node.ImageTransparency = e.originalImageAlpha end end
		end
		for node, props in pairs(alphaBase) do if node.Parent then for key, base in pairs(props) do node[key] = base end end end
		screen:SetAttribute("FTB_MotionConnections", 0)
	end)
	step(0)
	trove:Add((clock or RunService.RenderStepped):Connect(step))
	trove:Add(owner.Destroying:Connect(function() trove:Clean() end))
	trove:Add(screen.AncestryChanged:Connect(function(_, parent) if not parent then trove:Clean() end end))
	screen:SetAttribute("FTB_MotionRuntimeVersion", 2)
	screen:SetAttribute("FTB_MotionConnections", 1)
	return trove
end
return Runtime
