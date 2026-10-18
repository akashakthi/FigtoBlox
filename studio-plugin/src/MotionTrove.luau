-- Small self-contained resource owner for exported UI; no game-package dependency.
local Trove = {}
Trove.__index = Trove
function Trove.new() return setmetatable({_items = {}, _cleaned = false}, Trove) end
function Trove:Add(item)
	assert(not self._cleaned, "Cannot add to a cleaned motion trove")
	self._items[#self._items + 1] = item
	return item
end
function Trove:Clean()
	if self._cleaned then return end
	self._cleaned = true
	for i = #self._items, 1, -1 do
		local item = self._items[i]
		pcall(function()
			if type(item) == "function" then item()
			elseif typeof(item) == "RBXScriptConnection" then item:Disconnect()
			else item:Destroy() end
		end)
	end
	table.clear(self._items)
end
return Trove
