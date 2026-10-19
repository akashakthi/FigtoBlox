--!strict
--[[
	WispMotion: LayoutSlot
	Layout isolation wrapper system.
	
	Problem: When an element resides inside a UIGridLayout, UIListLayout, UITableLayout,
	or UIPageLayout, Roblox's layout engine strictly controls the child's Position, Size,
	and pivot. Any script attempting to animate Position (e.g. hover lift, magnet pull,
	screen rumble, floating bob) will either be immediately overridden by the layout or
	will cause all neighboring grid/list cells to re-pack and visually jump.
	
	Solution:
	WispMotion creates an invisible proxy wrapper ("Slot") that occupies the element's
	original position and layout order in the container. The original element is placed
	inside the slot at 100% scale centered at (0.5, 0.5). Position nudges, scale, and
	rotations now execute safely without interfering with container geometry.
]]

local LayoutSlot = {}

-- Check if a container has an active layout manager
function LayoutSlot.HasLayout(parent: Instance?): boolean
	if not parent then return false end
	return parent:FindFirstChildWhichIsA("UIGridLayout") ~= nil
		or parent:FindFirstChildWhichIsA("UIListLayout") ~= nil
		or parent:FindFirstChildWhichIsA("UITableLayout") ~= nil
		or parent:FindFirstChildWhichIsA("UIPageLayout") ~= nil
end

--[[
	Wraps an element in an isolation slot if it resides under a layout,
	or if forceWrap is true.
	Returns the slot Frame, or nil if wrapping was unnecessary.
]]
function LayoutSlot.Wrap(element: GuiObject, forceWrap: boolean?): Frame?
	local parent = element.Parent
	if not parent or not parent:IsA("GuiObject") then
		return nil
	end

	-- If already slotted, return existing slot
	if parent:GetAttribute("FW_JuiceSlot") or parent:GetAttribute("FW_TLSlot") or parent:GetAttribute("FW_3DSlot") then
		return parent :: Frame
	end

	local hasLayout = LayoutSlot.HasLayout(parent)
	if not hasLayout and not forceWrap then
		return nil
	end

	local slot = Instance.new("Frame")
	slot.Name = element.Name .. "_MotionSlot"
	slot.BackgroundTransparency = 1
	slot.BorderSizePixel = 0
	slot.Size = element.Size
	slot.Position = element.Position
	slot.AnchorPoint = element.AnchorPoint
	slot.ZIndex = element.ZIndex
	slot.LayoutOrder = element.LayoutOrder
	slot.Visible = element.Visible
	slot:SetAttribute("FW_Owned", true)
	slot:SetAttribute("FW_JuiceSlot", true)

	-- Place slot where element was
	slot.Parent = parent

	-- Move element into slot with normalized center pivot
	element.Size = UDim2.fromScale(1, 1)
	element.Position = UDim2.fromScale(0.5, 0.5)
	element.AnchorPoint = Vector2.new(0.5, 0.5)
	element.Parent = slot

	return slot
end

return LayoutSlot
