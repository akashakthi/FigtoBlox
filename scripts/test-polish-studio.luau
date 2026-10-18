-- Isolated engine checks; all fixtures are destroyed even on a failed assertion.
local Http=game:GetService("HttpService")
local source=Http:GetAsync("http://127.0.0.1:8792/init.server")
local function extract(name)return assert(source:match("(local function "..name.."%b().-)\nend"),name).."\nend\n"end
FTBLayoutMath=assert(loadstring(Http:GetAsync("http://127.0.0.1:8792/LayoutMath")))()
local api=assert(loadstring("local useScale=false;FTB_ExplicitSizing=true;FTB_LayoutPolicy='fit';\n"..extract("udim2")..extract("color3")..extract("applyModifier")..extract("applyProps").."return {apply=applyProps,modifier=applyModifier,mode=function(v)useScale=v end}"))()
local Runtime=assert(loadstring(Http:GetAsync("http://127.0.0.1:8792/PolishRuntime")))()
local Contract=assert(loadstring(Http:GetAsync("http://127.0.0.1:8792/ImportContract")))()
local gui=Instance.new("ScreenGui");gui.Name="FTB_Polish_Engine_Test";gui.IgnoreGuiInset=true;gui:SetAttribute("FTB_SizingMode","offset");gui.Parent=game.StarterGui
local stop
local ok,result=pcall(function()
 local checks={}
 local root=Instance.new("Frame");root.Size=UDim2.fromOffset(640,360);root:SetAttribute("FTB_DesignW",640);root.Parent=gui
 local list=Instance.new("ScrollingFrame");list.Parent=root;api.apply(list,{Size={w=300,h=120},Position={x=0,y=0},ScrollingDirection="Y",AutomaticCanvasSize="Y",FTB_DynamicCanvas=true},640,360)
 api.modifier({className="UIListLayout",properties={FigmaListDir="V",FigmaGap=10,FTB_NativeLayout=true}},list)
 api.modifier({className="UIPadding",properties={FigmaPadT=5,FigmaPadB=7}},list)
 local function row()
  local child=Instance.new("Frame");child.Parent=list;child:SetAttribute("FW_Owned",true);api.apply(child,{Size={w=100,h=40},Position={x=0,y=0}},300,120);return child
 end
 local a,b=row(),row();stop=Runtime.Start(gui,root);task.wait(.15)
 assert(math.abs(list.CanvasSize.Y.Offset-102)<1,"List canvas initial: "..list.CanvasSize.Y.Offset)
 local c=row();task.wait(.15);assert(math.abs(list.CanvasSize.Y.Offset-152)<1,"List did not grow")
 c:Destroy();task.wait(.15);assert(math.abs(list.CanvasSize.Y.Offset-102)<1,"List did not shrink");checks.dynamicList=true
 local grid=Instance.new("ScrollingFrame");grid.Parent=root;api.apply(grid,{Size={w=250,h=100},Position={x=320,y=0},ScrollingDirection="Y",AutomaticCanvasSize="Y",FTB_DynamicCanvas=true},640,360)
 api.modifier({className="UIGridLayout",properties={Cols=2,FigmaCellW=100,FigmaCellH=40,FigmaGapX=10,FigmaGapY=10,FTB_DynamicLayout=true}},grid)
 for i=1,5 do local child=Instance.new("Frame");child.Parent=grid end
 task.wait(.15);assert(math.abs(grid.CanvasSize.Y.Offset-140)<1,"Grid canvas did not include third row: "..grid.CanvasSize.Y.Offset);checks.dynamicGrid=true
 local hug=Instance.new("Frame");hug.Parent=root;api.apply(hug,{Size={w=120,h=80},Position={x=0,y=150},AutomaticSize="Y"},640,360)
 api.modifier({className="UIListLayout",properties={FigmaListDir="V",FigmaGap=10}},hug)
 for i=1,2 do local child=Instance.new("Frame");child.Parent=hug;api.apply(child,{Size={w=100,h=30},Position={x=0,y=0}},120,80)end
 task.wait(.15);assert(math.abs(hug.AbsoluteSize.Y-70)<1,"Hug height: "..hug.AbsoluteSize.Y);checks.hug=true
 local fill=Instance.new("Frame");fill.Size=UDim2.fromOffset(300,50);fill.Parent=root
 api.modifier({className="UIListLayout",properties={FigmaListDir="H",FigmaGap=0}},fill)
 local fixed=Instance.new("Frame");fixed.Size=UDim2.fromOffset(100,50);fixed.Parent=fill
 local fluid=Instance.new("Frame");fluid.Parent=fill;api.apply(fluid,{Size={w=200,h=50},Position={x=100,y=0},FTB_SizingX="FILL"},300,50)
 api.modifier({className="UIFlexItem",properties={FlexMode="Fill"}},fluid)
 task.wait(.15);assert(math.abs(fluid.AbsoluteSize.X-200)<1,"Fill did not take remaining space: "..fluid.AbsoluteSize.X);checks.fill=true
 local text=Instance.new("TextLabel");text.RichText=true;text.Text='<font size="16">Small</font><font size="24">Big</font>';text:SetAttribute("FTB_RichTextSource",text.Text);text.Parent=root
 gui:SetAttribute("FTB_SizingMode","scale");root.Size=UDim2.fromOffset(1280,720);task.wait(.15)
 assert(text.Text:find('size="32"',1,true) and text.Text:find('size="48"',1,true),"RichText did not resize")
 assert(math.abs(grid:FindFirstChildOfClass("UIGridLayout").CellSize.X.Offset-200)<1,"Grid cells did not resize");checks.richTextResize=true;checks.gridResize=true
 local valid=Contract.Validate({root={className="Frame",properties={Size={w=0/0,h=5}}}});assert(not valid,"NaN accepted")
 valid=Contract.Validate({root={className="Frame",attributes={FigmaNodeId="a"},children={{className="Frame",attributes={FigmaNodeId="a"}}}}});assert(not valid,"Duplicate node accepted");checks.preflight=true
 return checks
end)
if stop then stop()end;gui:Destroy();assert(ok,result);return result
