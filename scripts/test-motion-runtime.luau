-- Run through eval_client_runtime in an isolated Studio Play session.
local HttpService=game:GetService("HttpService")
local modules=game.ReplicatedStorage:FindFirstChild("FTB_Motion_TestModules")
local imported=game.Players.LocalPlayer:WaitForChild("PlayerGui"):FindFirstChild("Framewisp_Live_FigtoBlox_Motion_Test")
local Runtime=require(modules and modules.MotionRuntime or imported.FigtoBloxMotion.Runtime)
local gui=Instance.new("ScreenGui");gui.Name="FTB_Motion_Runtime_Test";gui.IgnoreGuiInset=true;gui:SetAttribute("BB_DesignH",360)
gui.Parent=game.Players.LocalPlayer:WaitForChild("PlayerGui")
local owner=Instance.new("LocalScript");owner.Name="TestOwner";owner.Enabled=false;owner.Parent=gui
local function node(class,name,parent,x,y,w,h)
 local n=Instance.new(class);n.Name=name;n.Size=UDim2.fromOffset(w,h);n.Position=UDim2.fromOffset(x,y);n.BackgroundTransparency=.2;n:SetAttribute("FigmaNodeId",name);n.Parent=parent;return n
end
local root=node("Frame","root",gui,20,20,640,360)
local modal=node("Frame","modal",root,10,10,240,180)
local button=node("TextButton","button",modal,20,60,180,50);button.Text="Motion test"
local float=node("Frame","float",root,280,20,40,40)
local spin=node("Frame","spin",root,360,20,40,40)
local drift=node("ImageLabel","drift",root,440,20,100,100);drift.Image="rbxasset://textures/ui/GuiImagePlaceholder.png"
local flow=node("Frame","flow",root,280,140,100,60);local gradient=Instance.new("UIGradient");gradient.Parent=flow
local beam=node("Frame","beam",root,400,140,100,60)
local slide=node("Frame","slide",root,280,240,140,60)
local specs={}
local function motion(id,preset,parameters,trigger,duration,repeatCount)
 specs[#specs+1]={id=preset,targetNodeId=id,preset=preset,parameters=parameters,trigger=trigger or "idle",durationMs=duration or 400,delayMs=0,repeatCount=repeatCount or 0,reverses=false,easing={style="Quad",direction="Out"}}
end
motion("modal","modal",{scaleFrom=.88},"show",100)
motion("button","buttonScale",{scaleTo=1.06,pressScale=.94},"hover",100)
motion("button","shine",{opacity=.32,width=.22},"idle",400,-1)
motion("float","float",{x=0,y=8,unit="designPx"},"idle",500,-1)
motion("spin","spin",{degrees=360},"idle",500,-1)
motion("drift","drift",{x=64,y=0,unit="designPx"},"idle",500,-1)
motion("flow","flow",{degrees=360},"idle",500,-1)
motion("beam","beam",{opacity=.22,width=.08,count=4},"idle",500,-1)
motion("slide","slide",{x=0,y=40,unit="designPx"},"show",100)
gui:SetAttribute("FTB_MotionSpec",HttpService:JSONEncode({version=1,motions=specs}))
local trove=Runtime.Start(gui,owner);task.wait(.25)
local checks={};local function check(key,value)checks[key]=value;assert(value,"Motion runtime regression: "..key)end
check("oneClock",gui:GetAttribute("FTB_MotionConnections")==1)
check("modalSettled",modal.BackgroundTransparency<.201)
check("floatMoves",math.abs(float.Position.Y.Offset-20)>.1)
check("spinMoves",math.abs(spin.Rotation)>.1)
check("flowMoves",math.abs(gradient.Rotation)>.1)
check("driftMoves",drift.ImageTransparency==1 and drift:FindFirstChild("FTB_DriftOverlay")~=nil)
check("beamBounded",#beam.FTB_MotionOverlay:GetChildren()==4)
local control=gui.FTB_MotionControl
control:Fire("Hover","button");task.wait(.2);check("hover",math.abs(button.FW_Scale.Scale-1.06)<.001)
control:Fire("Press","button");task.wait(.2);check("press",math.abs(button.FW_Scale.Scale-.94)<.001)
control:Fire("Release","button");task.wait(.2);check("release",math.abs(button.FW_Scale.Scale-1)<.001)
control:Fire("Hide","modal");task.wait(.05);check("fadeOverlay",button.FTB_MotionOverlay.GroupTransparency>0)
task.wait(.15);check("hide",modal.Visible==false)
control:Fire("Show","modal");task.wait(.2);check("show",modal.Visible and modal.BackgroundTransparency<.201)
gui:SetAttribute("FTB_ReducedMotion",true);task.wait(.1)
check("reducedPosition",float.Position==UDim2.fromOffset(280,20))
check("reducedRotation",spin.Rotation==0 and gradient.Rotation==0)
check("reducedOverlay",not beam.FTB_MotionOverlay.Visible and drift.ImageTransparency==0)
owner:Destroy();task.wait(.1)
check("cleanupClock",gui:GetAttribute("FTB_MotionConnections")==0)
check("cleanupOverlay",beam:FindFirstChild("FTB_MotionOverlay")==nil and drift:FindFirstChild("FTB_DriftOverlay")==nil)
check("cleanupControl",gui:FindFirstChild("FTB_MotionControl")==nil)
gui:Destroy();return checks
