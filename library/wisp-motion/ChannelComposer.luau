--!strict
--[[
	WispMotion: ChannelComposer
	Multi-channel scale and rotation compositor.
	
	Problem: Roblox engine allows only ONE UIScale per GuiObject, and Rotation
	is a single scalar property. When multiple independent animations (e.g. idle pulse,
	hover scale, entrance pop, and button press) run simultaneously on the same layer,
	direct assignment creates violent visual jitter and race conditions.
	
	Solution:
	- Scale is composed multiplicatively: TotalScale = k_pop * k_hover * k_juice * ...
	- Rotation is composed additively: TotalRotation = baseRot + r_hover + r_spin + r_juice + ...
]]

local ChannelComposer = {}

-- Ensure the element has a dedicated, owned UIScale host
function ChannelComposer.GetScaleHost(element: GuiObject): UIScale
	local host = element:FindFirstChild("FW_Scale")
	if not host then
		local existing = element:FindFirstChildWhichIsA("UIScale")
		if existing and existing:GetAttribute("FW_Owned") then
			existing.Name = "FW_Scale"
			host = existing
		else
			local created = Instance.new("UIScale")
			created.Name = "FW_Scale"
			created:SetAttribute("FW_Owned", true)
			created.Parent = element
			host = created
		end
	end
	return host :: UIScale
end

-- Re-compute total scale from all active channel NumberValues
local function applyTotalScale(host: UIScale)
	local product = 1
	for _, child in ipairs(host:GetChildren()) do
		if child:IsA("NumberValue") then
			product *= child.Value
		end
	end
	host.Scale = product
end

--[[
	Get or create a named scale channel (e.g., "k_juice", "k_pop", "k_hover").
	Returns the NumberValue instance.
]]
function ChannelComposer.GetScaleChannel(element: GuiObject, channelName: string): NumberValue
	local host = ChannelComposer.GetScaleHost(element)
	local ch = host:FindFirstChild(channelName)
	if not ch or not ch:IsA("NumberValue") then
		local newCh = Instance.new("NumberValue")
		newCh.Name = channelName
		newCh.Value = 1
		newCh:SetAttribute("FW_Owned", true)
		newCh.Changed:Connect(function()
			applyTotalScale(host)
		end)
		newCh.Parent = host
		ch = newCh
	end
	return ch :: NumberValue
end

-- Write a specific value to a scale channel
function ChannelComposer.SetScale(element: GuiObject, channelName: string, value: number)
	local channel = ChannelComposer.GetScaleChannel(element, channelName)
	channel.Value = value
end

--[[
	Set rotation on a named channel (e.g., "r_juice", "r_spin", "r_hover").
	Automatically preserves the element's authored base rotation.
]]
function ChannelComposer.SetRotation(element: GuiObject, channelName: string, degrees: number)
	local base = element:GetAttribute("FW_RotBase")
	if base == nil or type(base) ~= "number" then
		base = element.Rotation
		element:SetAttribute("FW_RotBase", base)
	end

	element:SetAttribute(channelName, degrees)

	-- Sum all active rotation channels
	local totalAdd = 0
	local knownChannels = { "r_juice", "r_spin", "r_tl", "r_hover", "r_shake", "r_custom" }
	for _, key in ipairs(knownChannels) do
		local val = element:GetAttribute(key)
		if type(val) == "number" then
			totalAdd += val
		end
	end

	element.Rotation = (base :: number) + totalAdd
end

-- Clean up channels on an element
function ChannelComposer.Reset(element: GuiObject)
	local host = element:FindFirstChild("FW_Scale")
	if host and host:IsA("UIScale") then
		for _, child in ipairs(host:GetChildren()) do
			if child:IsA("NumberValue") then
				child.Value = 1
			end
		end
		host.Scale = 1
	end

	local base = element:GetAttribute("FW_RotBase")
	if type(base) == "number" then
		element.Rotation = base
	end
	local knownChannels = { "r_juice", "r_spin", "r_tl", "r_hover", "r_shake", "r_custom" }
	for _, key in ipairs(knownChannels) do
		element:SetAttribute(key, nil)
	end
end

return ChannelComposer
