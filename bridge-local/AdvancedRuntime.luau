-- Opt-in client presentation helpers. Rebind after replacing an imported tree.
local Runtime = {version = 1}
local function check(data)
	assert(data and data.version == 1, "Unsupported adapter data. Update AdvancedRuntime or re-export version 1.")
end

local function index(root)
	local nodes = {}
	local function add(node)
		local id = node:GetAttribute("FigmaNodeId")
		if id and node:IsA("GuiObject") then
			assert(not nodes[id], "Duplicate FigmaNodeId in mount root: " .. id)
			nodes[id] = node
		end
	end
	add(root)
	for _, node in root:GetDescendants() do add(node) end
	return nodes
end

local properties = {Visible="BOOLEAN", Text="STRING", TextSize="FLOAT", BackgroundColor3="COLOR", TextColor3="COLOR"}
function Runtime.applyTheme(root, theme)
	check(theme)
	local nodes, skipped = index(root), {}
	for _, binding in theme.bindings do
		local node, token = nodes[binding.id], theme.tokens[binding.key]
		local property = binding.property
		local ok = node and token and properties[property] and properties[property] == token.kind and pcall(function()
			local v = token.value
			if token.kind == "COLOR" then v = Color3.new(v.r, v.g, v.b) end
			node[property] = v
		end)
		if not ok then table.insert(skipped, binding) end
	end
	return skipped
end

local function listen(connections, signal, fn)
	table.insert(connections, signal:Connect(fn))
end
local function disconnect(connections)
	for _, connection in connections do connection:Disconnect() end
	table.clear(connections)
end

-- The caller owns application state and may supply the only activation handler.
function Runtime.bindButton(root, data, id, onActivate, services)
	check(data)
	local nodes, item = index(root), assert(data.items[id], "Missing button")
	local button, face = nodes[id], nodes[item.face]
	assert(button and button:IsA("GuiButton") and face and (face == button or face:IsDescendantOf(button)), "Check button and Face IDs")
	local gui = services and services.gui or game:GetService("GuiService")
	local input = services and services.input or game:GetService("UserInputService")
	local saved = {Active=button.Active, Selectable=button.Selectable, Interactable=button.Interactable, AutoButtonColor=button.AutoButtonColor}
	local original = face.BackgroundColor3
	local connections, handle = {}, {}
	local pressed, cancelled, hover, restore, destroyed = nil, false, false, false, false
	local focused = gui.SelectedObject == button
	local state = "default"
	local function blocked()
		return state == "disabled" or state == "pending" or not saved.Active or not saved.Interactable
	end
	handle.isBlocked = blocked
	local function draw()
		local visual = state
		if not blocked() then
			if pressed then visual = "press"
			elseif focused then visual = "focus"
			elseif hover then visual = "hover" end
		end
		local colors = item.colors
		local c = colors[visual] or (visual == "focus" and colors.hover) or colors.default
		face.BackgroundColor3 = Color3.new(c.r,c.g,c.b)
		handle.visual = visual
	end
	function handle:cancel()
		if destroyed then return end
		cancelled, pressed, hover = true, nil, false
		draw()
	end
	function handle:setState(nextState)
		assert(not destroyed and (nextState == "disabled" or nextState == "pending" or nextState == "selected" or nextState == "default"), "Invalid button state")
		state = nextState
		if blocked() then
			self:cancel()
			if gui.SelectedObject == button then
				restore, focused = true, false
				gui.SelectedObject = nil
			end
		end
		button.Active = not blocked() and saved.Active
		button.Interactable = not blocked() and saved.Interactable
		button.Selectable = not blocked() and saved.Selectable
		if not blocked() and restore then
			restore = false
			if not gui.SelectedObject and button.Selectable and button.Visible then gui.SelectedObject = button end
		end
		focused = gui.SelectedObject == button
		draw()
	end
	function handle:destroy()
		if destroyed then return end
		destroyed = true
		disconnect(connections)
		for key, value in saved do button[key] = value end
		face.BackgroundColor3 = original
	end
	button.AutoButtonColor = false
	listen(connections, button.SelectionGained, function() focused = true draw() end)
	listen(connections, button.SelectionLost, function() focused = false handle:cancel() end)
	listen(connections, button.MouseEnter, function() hover = true draw() end)
	listen(connections, button.MouseLeave, function() handle:cancel() end)
	listen(connections, button.InputBegan, function(event)
		local kind, key = event.UserInputType.Name, event.KeyCode.Name
		if blocked() or (kind ~= "Touch" and kind ~= "MouseButton1" and key ~= "ButtonA" and key ~= "Return" and key ~= "Space") then return end
		pressed, cancelled = event, false
		draw()
	end)
	listen(connections, button.InputEnded, function(event)
		if pressed ~= event then return end
		pressed = nil
		if event.UserInputState.Name == "Cancel" then cancelled = true end
		draw()
	end)
	listen(connections, input.WindowFocusReleased, function() handle:cancel() end)
	listen(connections, button.Activated, function(...)
		if not cancelled and not blocked() and button.Active and button.Interactable and onActivate then onActivate(...) end
	end)
	listen(connections, button.Destroying, function() handle:destroy() end)
	local initial = item.initial
	handle:setState((initial == "disabled" or initial == "selected" or initial == "pending") and initial or "default")
	return handle
end
-- Direct sibling panels. Only the top panel accepts input.
function Runtime.mount(root, routes, start, options)
	check(routes)
	options = options or {}
	if options.buttons then check(options.buttons) end
	local nodes = index(root)
	local gui = options.gui or game:GetService("GuiService")
	local panels, originals, connections, handles = {}, {}, {}, {}
	for _, id in routes.panels do
		local panel = assert(nodes[id], "Missing route panel: " .. id)
		panels[id] = panel
		for _, child in panel:GetDescendants() do
			if child:IsA("GuiObject") and not originals[child] then
				originals[child] = {Interactable=child.Interactable, Selectable=child.Selectable}
			end
		end
		originals[panel] = {Visible=panel.Visible, Interactable=panel.Interactable, Selectable=panel.Selectable,
			GroupTransparency=panel:IsA("CanvasGroup") and panel.GroupTransparency or nil}
	end
	assert(panels[start], "Choose an exported start panel")
	for id, route in routes.actions do
		assert(nodes[id] and nodes[id]:IsA("GuiButton") and panels[route.panel] and nodes[id]:IsDescendantOf(panels[route.panel]), "Missing route button: " .. id)
		assert(not nodes[id]:GetAttribute("FigmaAction"), "Existing tag owns " .. id)
		assert(not route.target or panels[route.target], "Missing destination")
	end
	local stack = {{id=start}}
	local pending, destroyed, reduced = nil, false, options.reducedMotion == true
	local handle = {buttons=handles}
	local function settle()
		if not pending then return end
		local job = pending
		pending = nil
		job.connection:Disconnect()
		job.tween:Cancel()
		job.finish()
	end
	local function fade(panel, duration, closing)
		local opacity = originals[panel].GroupTransparency
		if reduced or not duration or duration <= 0 or opacity == nil then
			panel.Visible = not closing
			return
		end
		local tweenService = options.tweens or game:GetService("TweenService")
		panel.Visible = true
		panel.GroupTransparency = closing and opacity or 1
		local info = options.tweenInfo and options.tweenInfo(duration) or TweenInfo.new(duration)
		local tween = tweenService:Create(panel,info,{GroupTransparency=closing and 1 or opacity})
		local job = {tween=tween}
		function job.finish()
			panel.Visible = not closing
			panel.GroupTransparency = opacity
		end
		pending = job
		job.connection = tween.Completed:Connect(function()
			if pending ~= job then return end
			pending = nil
			job.connection:Disconnect()
			job.finish()
		end)
		tween:Play()
	end
	local suspended = {}
	local function render()
		local visible = {}
		for i=#stack,1,-1 do
			local entry = stack[i]
			visible[entry.id] = true
			if not entry.overlay then break end
		end
		for id, panel in panels do
			local active = id == stack[#stack].id
			panel.Visible = visible[id] == true
			panel.Interactable = active and originals[panel].Interactable
			for _, child in panel:GetDescendants() do
				if originals[child] and child:IsA("GuiButton") then
					local bound = handles[child:GetAttribute("FigmaNodeId")]
					if not active then
						if suspended[child] == nil then
							suspended[child] = child.Interactable
							if bound then bound:cancel() end
						end
						child.Interactable = false
					elseif suspended[child] ~= nil then
						if bound then child.Interactable = not bound.isBlocked()
						else child.Interactable = suspended[child] end
						suspended[child] = nil
					end
				end
			end
		end
	end
	function handle:setReducedMotion(enabled)
		reduced = enabled == true
		if reduced then settle() end
	end
	function handle:current() return stack[#stack].id end
	function handle:activate(id)
		local route, top = routes.actions[id], stack[#stack]
		if destroyed or not route or top.id ~= route.panel or not nodes[id].Interactable or not nodes[id].Active then return false end
		settle()
		if route.target then
			for i, previous in stack do
				if previous.id == route.target then
					if route.kind ~= "tab" then return false end
					while #stack > i do table.remove(stack) end
					gui.SelectedObject = nil
					render()
					return true
				end
			end
			local entry = {id=route.target,overlay=route.kind=="open",fade=route.fade,focus=gui.SelectedObject}
			if route.replace then
				entry.focus, entry.overlay = top.focus, top.overlay
				stack[#stack] = entry
			else
				table.insert(stack,entry)
			end
			gui.SelectedObject = nil
			local panel = panels[entry.id]
			render()
			if not route.keepScroll then
				if panel:IsA("ScrollingFrame") then panel.CanvasPosition = Vector2.zero end
				for _, child in panel:GetDescendants() do
					if child:IsA("ScrollingFrame") then child.CanvasPosition = Vector2.zero end
				end
			end
			fade(panel,route.fade,false)
		else
			if #stack == 1 or (route.kind == "close" and not top.overlay) then return false end
			table.remove(stack)
			render()
			fade(panels[top.id],top.fade,true)
			gui.SelectedObject = nil
			if top.focus and top.focus:IsDescendantOf(panels[self:current()]) and top.focus.Selectable and top.focus.Interactable then
				gui.SelectedObject = top.focus
			end
		end
		return true
	end
	function handle:destroy()
		if destroyed then return end
		destroyed = true
		settle()
		disconnect(connections)
		for _, button in handles do button:destroy() end
		for node, saved in originals do
			for key, value in saved do node[key] = value end
		end
	end
	for id in routes.actions do
		local function activate() handle:activate(id) end
		if options.buttons and options.buttons.items[id] then
			handles[id] = Runtime.bindButton(root,options.buttons,id,activate,options)
		else
			listen(connections,nodes[id].Activated,activate)
		end
	end
	listen(connections, root.Destroying, function() handle:destroy() end)
	render()
	return handle
end
return Runtime
