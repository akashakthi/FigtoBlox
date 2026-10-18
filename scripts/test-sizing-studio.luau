-- Edit-mode geometry checks using the production importer functions verbatim.
local source=game:GetService("HttpService"):GetAsync("http://127.0.0.1:8792/init.server")
local function extract(name)
 local value=source:match("(local function "..name.."%b().-)\nend")
 assert(value,"Missing production function "..name);return value.."\nend\n"
end
FTBLayoutMath=assert(loadstring(game:GetService("HttpService"):GetAsync("http://127.0.0.1:8792/LayoutMath")))()
local factory=assert(loadstring("local useScale=true;local placementMode='fit';FTB_ExplicitSizing=true;FTB_LayoutPolicy='fit';\n"..extract("udim2")..extract("applyModifier")..extract("applyProps")..extract("placeRoot").."return {apply=applyProps,place=placeRoot,modifier=applyModifier,mode=function(value)useScale=value end,policy=function(value)FTB_LayoutPolicy=value end}"))
local api=factory();local gui=Instance.new("ScreenGui");gui.Name="FTB_Sizing_Geometry_Test";gui.IgnoreGuiInset=true;gui.Parent=game.StarterGui
local measurements={};local worst=0
for _,size in ipairs({{1920,1080},{1440,900},{960,540},{640,360},{844,390},{390,844}})do
 for _,mode in ipairs({"scale","offset"})do
  api.mode(mode=="scale")
  local parent=Instance.new("Frame");parent.Size=UDim2.fromOffset(size[1],size[2]);parent.Parent=gui
  local root=Instance.new("Frame");root.Parent=parent;api.place(root,{canvas={w=640,h=360},sizingMode=mode})
  local child=Instance.new("Frame");child.Parent=root;api.apply(child,{Size={w=200,h=100},Position={x=40,y=30}},640,360)
  local scroll=Instance.new("ScrollingFrame");scroll.Parent=root;api.apply(scroll,{Size={w=300,h=180},Position={x=0,y=170},CanvasSize={w=600,h=720}},640,360)
  local item=Instance.new("Frame");item.Parent=scroll;api.apply(item,{Size={w=120,h=80},Position={x=20,y=300}},600,720)
  task.wait(.04)
  local k=mode=="scale" and math.min(size[1]/640,size[2]/360) or 1
  local error=math.max(math.abs(child.AbsoluteSize.X-200*k),math.abs(child.AbsoluteSize.Y-100*k),math.abs(scroll.AbsoluteCanvasSize.X-600*k),math.abs(item.AbsoluteSize.X-120*k))
  worst=math.max(worst,error);assert(error<=1.01,"Geometry mismatch "..mode.." "..size[1].."x"..size[2]..": "..error)
  local cornerCount=0;api.place(root,{canvas={w=640,h=360},sizingMode=mode});for _,c in ipairs(root:GetChildren())do if c:IsA("UIAspectRatioConstraint")then cornerCount+=1 end end
  assert(cornerCount==(mode=="scale" and 1 or 0),"Aspect constraints duplicated")
  measurements[#measurements+1]={mode=mode,viewport=size,k=k,errorPx=error};parent:Destroy()
 end
end
local checks={}
for _,size in ipairs({{1280,720},{320,180}})do
 local parent=Instance.new("Frame");parent.Size=UDim2.fromOffset(size[1],size[2]);parent.Parent=gui
 local root=Instance.new("Frame");root.Parent=parent;api.mode(true);api.policy("design");api.place(root,{canvas={w=640,h=360},sizingMode="scale",layoutPolicy="design"});task.wait(.05)
 local expected=math.min(1,size[1]/640,size[2]/360);assert(math.abs(root.AbsoluteSize.X-640*expected)<1,"Design cap failed");checks["design"..size[1]]=true;parent:Destroy()
end
local parent=Instance.new("Frame");parent.Size=UDim2.fromOffset(1000,600);parent.Parent=gui
local root=Instance.new("Frame");root.Parent=parent;api.policy("constraints");api.place(root,{canvas={w=640,h=360},sizingMode="scale",layoutPolicy="constraints"});task.wait(.05)
assert(root.AbsoluteSize==Vector2.new(1000,600),"Fluid root did not fill parent")
for _,case in ipairs({{"MIN",20,100,20,100},{"MAX",520,100,880,100},{"CENTER",270,100,450,100},{"STRETCH",20,600,20,960},{"SCALE",100,100,156.25,156.25}})do
 local child=Instance.new("Frame");child.Parent=root
 api.apply(child,{Size={w=case[3],h=30},Position={x=case[2],y=20},Constraints={x=case[1],y="MIN"}},640,360);task.wait(.03)
 assert(math.abs(child.AbsoluteSize.X-case[5])<1 and math.abs(child.AbsolutePosition.X-root.AbsolutePosition.X-case[4])<1,"Constraint failed "..case[1]);checks[case[1]]=true;child:Destroy()
end
parent:Destroy();api.policy("fit")
local frame=Instance.new("Frame");frame.Size=UDim2.fromOffset(640,360);frame.Parent=gui
api.modifier({className="UIListLayout",properties={FTB_NativeLayout=true,FigmaListDir="V",FigmaGap=16,FigmaGapS=16/330}},frame)
api.modifier({className="UIPadding",properties={FigmaPadL=20,FigmaPadR=30,FigmaPadT=10,FigmaPadB=20}},frame)
local a=Instance.new("Frame");local b=Instance.new("Frame");api.apply(a,{Size={w=100,h=30},Position={x=20,y=10}},640,360,frame);api.apply(b,{Size={w=100,h=30},Position={x=20,y=56}},640,360,frame);a.Parent=frame;b.Parent=frame;task.wait(.05)
assert(math.abs(a.AbsoluteSize.X-100)<1 and math.abs(a.AbsoluteSize.Y-30)<1,"Padded list child denominator failed")
assert(math.abs(b.AbsolutePosition.Y-a.AbsolutePosition.Y-46)<1,"Padded list gap denominator failed");checks.paddedList=true
gui:Destroy();return {measurements=measurements,maxErrorPx=worst,layoutPolicies=checks}
