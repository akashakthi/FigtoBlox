--!strict
--[[
	WispMotion: ParticlePool
	Zero-allocation recycling pool for GUI particle effects:
	- Radial burst particles (circular dots and textured image quads)
	- Procedural four-point diamond sparkle stars
	- Twinkling pixel mosaic cells
]]

local ParticlePool = {}

type Pool<T> = {
	free: { T },
	active: { T },
	maxCapacity: number,
}

local dotPool: Pool<Frame> = { free = {}, active = {}, maxCapacity = 240 }
local imgPool: Pool<ImageLabel> = { free = {}, active = {}, maxCapacity = 240 }
local starPool: Pool<Frame> = { free = {}, active = {}, maxCapacity = 96 }

-- Acquire a circular Frame dot
function ParticlePool.GetDot(): Frame
	local dot = table.remove(dotPool.free)
	if not dot then
		dot = Instance.new("Frame")
		dot.BorderSizePixel = 0
		dot.AnchorPoint = Vector2.new(0.5, 0.5)
		dot.Active = false
		dot:SetAttribute("FW_Owned", true)
		local round = Instance.new("UICorner")
		round.CornerRadius = UDim.new(0.5, 0)
		round.Parent = dot
	end
	table.insert(dotPool.active, dot)
	return dot
end

-- Recycle a circular Frame dot
function ParticlePool.ReleaseDot(dot: Frame)
	dot.Parent = nil
	local idx = table.find(dotPool.active, dot)
	if idx then table.remove(dotPool.active, idx) end
	if #dotPool.free < dotPool.maxCapacity then
		table.insert(dotPool.free, dot)
	else
		dot:Destroy()
	end
end

-- Acquire a textured ImageLabel particle
function ParticlePool.GetImage(): ImageLabel
	local img = table.remove(imgPool.free)
	if not img then
		img = Instance.new("ImageLabel")
		img.BackgroundTransparency = 1
		img.ScaleType = Enum.ScaleType.Fit
		img.AnchorPoint = Vector2.new(0.5, 0.5)
		img.Active = false
		img:SetAttribute("FW_Owned", true)
	end
	table.insert(imgPool.active, img)
	return img
end

-- Recycle a textured ImageLabel particle
function ParticlePool.ReleaseImage(img: ImageLabel)
	img.Parent = nil
	local idx = table.find(imgPool.active, img)
	if idx then table.remove(imgPool.active, idx) end
	if #imgPool.free < imgPool.maxCapacity then
		table.insert(imgPool.free, img)
	else
		img:Destroy()
	end
end

--[[
	Acquire a procedural 4-point diamond star (No texture asset required!).
	Built using two crossed diamond/rotated frames with UICorners.
]]
function ParticlePool.GetStar(): Frame
	local star = table.remove(starPool.free)
	if not star then
		star = Instance.new("Frame")
		star.Name = "FW_SparkleStar"
		star.BackgroundTransparency = 1
		star.BorderSizePixel = 0
		star.AnchorPoint = Vector2.new(0.5, 0.5)
		star.Active = false
		star:SetAttribute("FW_Owned", true)

		-- Horizontal ray
		local rayH = Instance.new("Frame")
		rayH.Name = "RayH"
		rayH.BorderSizePixel = 0
		rayH.AnchorPoint = Vector2.new(0.5, 0.5)
		rayH.Position = UDim2.fromScale(0.5, 0.5)
		rayH.Size = UDim2.fromScale(1, 0.3)
		rayH.Parent = star

		-- Vertical ray
		local rayV = Instance.new("Frame")
		rayV.Name = "RayV"
		rayV.BorderSizePixel = 0
		rayV.AnchorPoint = Vector2.new(0.5, 0.5)
		rayV.Position = UDim2.fromScale(0.5, 0.5)
		rayV.Size = UDim2.fromScale(0.3, 1)
		rayV.Parent = star

		local c1 = Instance.new("UICorner")
		c1.CornerRadius = UDim.new(0.5, 0)
		c1.Parent = rayH
		local c2 = Instance.new("UICorner")
		c2.CornerRadius = UDim.new(0.5, 0)
		c2.Parent = rayV
	end
	table.insert(starPool.active, star)
	return star
end

-- Recycle a star particle
function ParticlePool.ReleaseStar(star: Frame)
	star.Parent = nil
	local idx = table.find(starPool.active, star)
	if idx then table.remove(starPool.active, idx) end
	if #starPool.free < starPool.maxCapacity then
		table.insert(starPool.free, star)
	else
		star:Destroy()
	end
end

-- Flush all pools
function ParticlePool.Clear()
	for _, obj in ipairs(dotPool.free) do obj:Destroy() end
	for _, obj in ipairs(dotPool.active) do obj:Destroy() end
	table.clear(dotPool.free); table.clear(dotPool.active)

	for _, obj in ipairs(imgPool.free) do obj:Destroy() end
	for _, obj in ipairs(imgPool.active) do obj:Destroy() end
	table.clear(imgPool.free); table.clear(imgPool.active)

	for _, obj in ipairs(starPool.free) do obj:Destroy() end
	for _, obj in ipairs(starPool.active) do obj:Destroy() end
	table.clear(starPool.free); table.clear(starPool.active)
end

return ParticlePool
