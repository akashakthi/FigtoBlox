local Layout={}
function Layout.Axis(position,size,parent,anchor,rule)
	if rule=="MAX" then return 1,position-parent,0,size end
	if rule=="CENTER" then return .5,position-parent/2,0,size end
	if rule=="STRETCH" then return anchor,position-anchor*parent,1,size-parent end
	if rule=="SCALE" then return position/parent,0,size/parent,0 end
	return 0,position,0,size
end
return Layout
