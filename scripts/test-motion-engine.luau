-- Isolated engine simulation. Sources are passed by the validation runner.
-- No place objects, Play session or existing UI are changed.
return function(sources)
	local Math = assert(loadstring(sources.MotionMath))()
	local Trove = assert(loadstring(sources.MotionTrove))()
	local body = sources.MotionRuntime:gsub('local Math = require%(script.Parent.Math%)', ''):gsub('local Trove = require%(script.Parent.Trove%)', '')
	local Runtime = assert(loadstring('local Math,Trove=...\n' .. body))(Math, Trove)
	local checks = {}
	local function check(name, condition) assert(condition, name); checks[#checks+1]=name end
	local gui = Instance.new('ScreenGui'); gui.Name='FTB_Isolated_Motion_Test'; gui:SetAttribute('FTB_LayoutPolicy','constraints')
	local ok, result = pcall(function()
		local owner=Instance.new('LocalScript');owner.Enabled=false;owner.Parent=gui
		local root=Instance.new('Frame');root.Name='root';root.Size=UDim2.fromOffset(640,360);root:SetAttribute('FigmaNodeId','root');root.Parent=gui
		local button=Instance.new('TextButton');button.Size=UDim2.fromOffset(100,40);button:SetAttribute('FigmaNodeId','button');button.Parent=root
		local modal=Instance.new('Frame');modal.Size=UDim2.fromOffset(200,120);modal:SetAttribute('FigmaNodeId','modal');modal.BackgroundTransparency=.2;modal.Parent=root
		local motions={
			{id='scale',targetNodeId='button',preset='buttonScale',trigger='hover',durationMs=180,delayMs=0,repeatCount=0,reverses=false,easing={style='Spring',direction='Out'},parameters={scaleTo=1.04,pressScale=.96}},
			{id='tilt',targetNodeId='button',preset='buttonTilt',trigger='hover',durationMs=180,delayMs=0,repeatCount=0,reverses=false,easing={style='Spring',direction='Out'},parameters={degrees=-3,pressDegrees=0}},
			{id='pulse',targetNodeId='button',preset='pulse',trigger='idle',durationMs=2400,delayMs=0,repeatCount=-1,reverses=false,easing={style='Linear',direction='Out'},parameters={amplitude=.025}},
			{id='pop',targetNodeId='modal',preset='pop',trigger='show',durationMs=360,delayMs=0,repeatCount=0,reverses=false,easing={style='Spring',direction='Out'},parameters={scaleFrom=.82}},
		}
		gui:SetAttribute('FTB_MotionSpec',game:GetService('HttpService'):JSONEncode({version=1,motions=motions}))
		local callback, connected
		local clock={Connect=function(_,fn)callback=fn;connected=true;return function()connected=false;callback=nil end end}
		local trove=Runtime.Start(gui,owner,clock)
		local function tick(dt) assert(callback,'clock missing');callback(dt) end
		check('single injected clock',connected and gui:GetAttribute('FTB_MotionConnections')==1)
		tick(.1);check('spring pop overshoot',modal.FW_Scale.Scale>1 and modal.BackgroundTransparency>=.1999)
		tick(.3);check('pop settles',math.abs(modal.FW_Scale.Scale-1)<1e-6)
		gui.FTB_MotionControl:Fire('Hover','button');task.wait();tick(.06)
		local hoverScale=button.FW_Scale.Scale;local tilt=button.Rotation
		check('hover has tilt and scale',tilt<0 and hoverScale>1)
		gui.FTB_MotionControl:Fire('Press','button');task.wait();tick(0)
		check('press retarget preserves pose',math.abs(button.FW_Scale.Scale-hoverScale)<1e-6 and math.abs(button.Rotation-tilt)<1e-6)
		tick(.18);check('press settles without blocking',button.FW_Scale.Scale<1 and math.abs(button.Rotation)<1e-6)
		gui.FTB_MotionControl:Fire('Release','button');task.wait();tick(.18)
		check('release returns tilt',math.abs(button.Rotation)<1e-6)
		gui.FTB_MotionControl:Fire('Hide','modal');task.wait();tick(.03)
		local midAlpha=modal.BackgroundTransparency;local midScale=modal.FW_Scale.Scale
		gui.FTB_MotionControl:Fire('Show','modal');task.wait();tick(0)
		check('hide show interruption preserves pose',math.abs(modal.BackgroundTransparency-midAlpha)<1e-6 and math.abs(modal.FW_Scale.Scale-midScale)<1e-6)
		tick(.4);check('new show defeats stale hide',modal.Visible and math.abs(modal.BackgroundTransparency-.2)<1e-6)
		root.Visible=false;tick(0);root.Visible=true;tick(0)
		check('ancestor reopen restarts entrance',math.abs(modal.FW_Scale.Scale-.82)<1e-6 and modal.BackgroundTransparency==1)
		tick(.4)
		gui:SetAttribute('FTB_ReducedMotion',true);tick(0)
		check('reduced motion restores scale rotation',button.FW_Scale.Scale==1 and button.Rotation==0)
		gui.FTB_MotionControl:Fire('Hide','modal');task.wait();tick(0);check('reduced hide resolves instantly',not modal.Visible)
		trove:Clean();check('cleanup releases clock and controls',not connected and gui:FindFirstChild('FTB_MotionControl')==nil)
		check('cleanup restores rotation',button.Rotation==0)
		return checks
	end)
	gui:Destroy()
	assert(ok,result)
	return result
end
