import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import vm from 'node:vm';
import {makeHandoff} from '../../bridge-local/handoff.mjs';
import {createRequire} from 'node:module';
const {unzipSync}=createRequire(new URL('../../bridge-local/package.json',import.meta.url))('fflate');
const read = path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
const {collect}=vm.runInNewContext(read('figma-plugin/src/advanced.js')+'\nFTBAdvanced');
const spec = (id,className='Frame',children=[])=>({name:id,attributes:{FigmaNodeId:id},className,children,properties:{}});
const bp = root=>({root,schemaVersion:1,canvas:{w:800,h:400}});
const unpack = (blueprint,data)=>unzipSync(makeHandoff(blueprint,{},data));
const decode = data=>Buffer.from(data).toString('utf8');
const lune=process.env.FTB_LUNE || 'lune';
const runLuau = spawnSync(lune,['--version']).status===0 ? test : (name,fn)=>test(name,{skip:'Set FTB_LUNE to run Luau fixtures'},fn);
function execute(files,script) {
  const dir=mkdtempSync(join(tmpdir(),'ftb-check-'));
  try {
    const prelude=['AdvancedRuntime','Theme','Buttons','Routes'].map(name=>{
      const data=files['advanced/'+name+'.luau'];
      return data?'local '+name+' = (function()\n'+decode(data)+'\nend)()':'';
    }).join('\n');
    writeFileSync(join(dir,'check.luau'),'local Roblox = require("@lune/roblox")\nlocal Color3 = Roblox.Color3\n'+prelude+'\n'+script);
    const result=spawnSync(lune,['run','check.luau'],{cwd:dir,encoding:'utf8'});
    assert.equal(result.status,0,result.stderr+result.stdout);
  } finally {rmSync(dir,{recursive:true,force:true});}
}

const alias=id=>({type:'VARIABLE_ALIAS',id});
const variable=(resolvedType,value,c='core')=>({name:'A/B',variableCollectionId:c,resolvedType,valuesByMode:{base:value}});
const vars={
  title:variable('STRING','Play "now"\n雪\\end'), size:variable('FLOAT',24),
  shown:variable('BOOLEAN',false), ink:variable('COLOR',alias('black'),'semantic'),
  black:{...variable('COLOR',{r:0,g:0,b:0}),valuesByMode:{base:{r:0,g:0,b:0},dark:{r:1,g:0,b:0,a:1}}},
  loop:variable('BOOLEAN',alias('loop'))
};
const api={getVariableByIdAsync:async id=>vars[id],getVariableCollectionByIdAsync:async()=>({defaultModeId:'base'})};
const label={id:'a',type:'TEXT',resolvedVariableModes:{core:'dark'},fills:[{type:'SOLID',boundVariables:{color:alias('ink')}}],
  boundVariables:{characters:alias('title'),visible:alias('shown'),fontSize:alias('size')}};
const sample={...label,resolvedVariableModes:{},children:[{...label,id:'b',boundVariables:{visible:alias('loop'),characters:alias('missing')}}]};
const blueprint=bp(spec('a','TextLabel',[spec('b','TextLabel')]));
test('ZIP stays standard by default, reports cycles and missing bindings and separates mode aliases',async()=>{
  const base=unpack(blueprint);
  assert.ok(!Object.keys(base).some(path=>path.startsWith('advanced/')));
  const data=await collect(sample,blueprint,{theme:true},api);
  assert.equal(data.issues.length,2);
  assert.equal(Object.keys(data.Theme.tokens).length,7);
  assert.equal(data.Theme.tokens['ink@base/black@dark'].value.r,1);
  assert.equal(data.Theme.tokens['ink@base/black@base'].value.r,0);
  const zip=unpack(blueprint,data);
  assert.deepEqual(zip['blueprint.json'],base['blueprint.json']);
  assert.equal(zip['advanced/Buttons.luau'],undefined);
  assert.equal(JSON.parse(decode(zip['advanced/report.json'])).issues.length,2);
});
runLuau('actual ZIP theme round trip into a TextLabel',async()=>{
  const data=await collect(sample,blueprint,{theme:true},api);
  execute(unpack(blueprint,data),String.raw`
local target = Roblox.Instance.new("TextLabel")
target:SetAttribute("FigmaNodeId","a")
local skipped = AdvancedRuntime.applyTheme(target,Theme)
assert(#skipped == 1 and skipped[1].id == "b")
assert(target.Visible == false and target.TextSize == 24 and target.Text == 'Play "now"\n雪\\end')
assert(target.TextColor3.R == 0)
`);
});

const mock=String.raw`
local function signal()
	local subscribers = {}
	return {
		Connect = function(_,fn)
			subscribers[fn] = true
			return {Disconnect=function() subscribers[fn] = nil end}
		end,
		fire = function(_,...) for fn in subscribers do fn(...) end end,
		empty = function() return next(subscribers) == nil end
	}
end
local function node(id,kind,children)
	local n = {Active=true, Interactable=true, AutoButtonColor=true, Selectable=true, Visible=true, BackgroundColor3=Color3.new(0,0,0)}
	function n:GetAttribute(attr) if attr == "FigmaNodeId" then return id end end
	function n:IsA(k) return k=="GuiObject" or k==kind or (k=="GuiButton" and kind=="TextButton") end
	function n:GetDescendants() return children or {} end
	function n:IsDescendantOf(parent) return table.find(parent:GetDescendants(),self) ~= nil end
	for _, key in {"Activated","SelectionGained","SelectionLost","MouseEnter","MouseLeave","InputBegan","InputEnded","Destroying"} do n[key]=signal() end
	return n
end
local services={gui={},input={WindowFocusReleased=signal()}}
`;
const family={name:'Button/Primary',type:'COMPONENT_SET',children:['Rest','Hover','Pressed','Focused','Busy','Disabled','Selected'].map((State,i)=>({
  variantProperties:{State},children:[{name:'Face',fills:[{type:'SOLID',color:{r:i/10,g:0,b:1}}]}]
}))};
const primary={id:'btn',type:'INSTANCE',children:[{name:'Face',id:'face'}],getMainComponentAsync:async()=>({...family.children[0],parent:family})};
const buttonBP=bp(spec('btn','TextButton',[spec('face')]));
runLuau('Button/Primary guards activation, cancels and restores focus without stealing it', async()=>{
  const data=await collect(primary,buttonBP,{buttons:true});
  assert.equal(data.issues.length,0);
  execute(unpack(buttonBP,data),mock+String.raw`
local face=node("face","Frame")
local button=node("btn","TextButton",{face})
local gui=services.gui
local clicks=0
local h=AdvancedRuntime.bindButton(button,Buttons,"btn",function() clicks+=1 end,services)
local touch={UserInputType={Name="Touch"}, KeyCode={Name="Unknown"},UserInputState={Name="End"}}
button.MouseEnter:fire()
assert(h.visual=="hover")
button.InputBegan:fire(touch)
assert(h.visual=="press" and math.abs(face.BackgroundColor3.R-0.2)<0.001)
gui.SelectedObject=button
button.SelectionGained:fire()
h:setState("pending")
assert(not button.Active and not button.Selectable and not button.Interactable and gui.SelectedObject==nil)
button.Activated:fire()
h:setState("default")
assert(gui.SelectedObject==button and h.visual=="focus")
button.Activated:fire()
assert(clicks==0)
h:setState("disabled")
button.Activated:fire()
gui.SelectedObject=face
h:setState("selected")
assert(gui.SelectedObject==face and h.visual=="selected")
button.InputBegan:fire(touch)
services.input.WindowFocusReleased:fire()
button.Activated:fire()
assert(clicks==0)
button.InputBegan:fire(touch)
button.InputEnded:fire(touch)
button.Activated:fire()
assert(clicks==1)
h:destroy()
assert(button.Active and button.AutoButtonColor and button.Activated:empty() and services.input.WindowFocusReleased:empty())
`);
});

const click = action=>[{trigger:{type:'ON_CLICK'},actions:[action]}];
const link = (navigation,destinationId,transition=null)=>({type:'NODE',navigation,destinationId,transition,preserveScrollPosition:true});
const screens=[
  ['home','Frame',{open:link('OVERLAY','dialog',{type:'DISSOLVE',duration:0.18}),tab:link('NAVIGATE','page',{type:'SMART_ANIMATE'}),buy:{type:'URL'},bad:link('NAVIGATE','outside')}],
  ['dialog','CanvasGroup',{close:{type:'CLOSE'}}],
  ['page','ScrollingFrame',{back:{type:'BACK'}}]
];
async function navigationZip() {
  const root={id:'root',children:screens.map(([id,,actions])=>({id,children:Object.entries(actions).map(([key,a])=>({id:key,reactions:click(a)}))}))};
  const doc=bp(spec('root','Frame',screens.map(([id,kind,actions])=>spec(id,kind,Object.keys(actions).map(key=>spec(key,'TextButton'))))));
  const data=await collect(root,doc,{routes:true});
  assert.deepEqual(Object.keys(data.Routes.actions),['open','tab','close','back']);
  assert.deepEqual(Array.from(data.issues,x=>x.id),['tab','buy','bad']);
  return unpack(doc,data);
}
const layout=mock+String.raw`
local open,tab,close,back=node("open","TextButton"),node("tab","TextButton"),node("close","TextButton"),node("back","TextButton")
local home,dialog,page=node("home","Frame",{open,tab}),node("dialog","CanvasGroup",{close}),node("page","ScrollingFrame",{back})
local root=node("root","Frame",{home,dialog,page,open,tab,close,back})
page.CanvasPosition=45
dialog.GroupTransparency=0.15
services.gui.SelectedObject=open
`;
runLuau('click routes open, block underlying actions, close, navigate and back with focus and scroll', async()=>{
  execute(await navigationZip(),layout+String.raw`
services.reducedMotion=true
local h=AdvancedRuntime.mount(root,Routes,"home",services)
open.Activated:fire()
assert(home.Visible and dialog.Visible and not tab.Interactable and h:current()=="dialog")
tab.Activated:fire()
assert(h:current()=="dialog")
close.Activated:fire()
assert(not dialog.Visible and tab.Interactable and services.gui.SelectedObject==open)
tab.Activated:fire()
assert(h:current()=="page" and not home.Visible and page.CanvasPosition==45)
back.Activated:fire()
assert(home.Visible and not page.Visible and h:current()=="home")
h:destroy()
assert(open.Activated:empty() and page.Visible)
`);
});

import Review from '../../shared/review-core.cjs';
test('compare Fit, Design, Constraints and Offset at wide and portrait sizes',()=>{
  for(const [sizingMode,layoutPolicy,wide,portrait] of [
    ['scale','fit',[1600,800],[400,200]],
    ['scale','design',[800,400],[400,200]],
    ['scale','constraints',[1600,900],[400,800]],
    ['offset','fit',[800,400],[800,400]]
  ]){
    const result=Review.responsive({...bp(spec('root')),sizingMode,layoutPolicy},[[1600,900],[400,800]]);
    assert.deepEqual(result.estimates.map(e=>e.rootSize),[wide,portrait]);
    assert.equal(result.issues.some(i=>i.code==='ROOT_OVERFLOW'),sizingMode==='offset');
  }
});
runLuau('interrupted fade, reduced motion, idle cleanup and controller to touch handoff', async()=>{
  execute(await navigationZip(),layout+String.raw`
local jobs={}
services.tweenInfo=function(d) return d end
services.tweens={Create=function(_,panel,d,goal)
	assert(panel==dialog and d==0.18)
	local job={Completed=signal(),goal=goal}
	function job:Play() self.playing=true end
	function job:Cancel() self.playing=false self.Completed:fire() end
	table.insert(jobs,job)
	return job
end}
local h=AdvancedRuntime.mount(root,Routes,"home",services)
open.Activated:fire()
assert(jobs[1].playing and jobs[1].goal.GroupTransparency==0.15)
close.Activated:fire()
assert(not jobs[1].playing and jobs[1].Completed:empty() and jobs[2].goal.GroupTransparency==1)
open.Activated:fire()
jobs[2].Completed:fire()
assert(dialog.Visible and jobs[3].playing)
h:setReducedMotion(true)
assert(jobs[3].Completed:empty() and not jobs[3].playing and dialog.GroupTransparency==0.15)
close.Activated:fire()
assert(not dialog.Visible and #jobs==3)
h:setReducedMotion(false)
open.Activated:fire()
jobs[4].Completed:fire()
assert(jobs[4].Completed:empty() and dialog.GroupTransparency==0.15)
close.Activated:fire()
root.Destroying:fire()
assert(jobs[5].Completed:empty() and not jobs[5].playing and root.Destroying:empty())
`);
  const buttons=await collect(primary,buttonBP,{buttons:true});
  execute(unpack(buttonBP,buttons),mock+String.raw`
local button=node("btn","TextButton",{node("face","Frame")})
local count=0
local h=AdvancedRuntime.bindButton(button,Buttons,"btn",function() count+=1 end,services)
local function press(kind,key)
	local event={UserInputType={Name=kind},KeyCode={Name=key},UserInputState={Name="End"}}
	button.InputBegan:fire(event)
	assert(h.visual=="press")
	button.InputEnded:fire(event)
	button.Activated:fire()
end
button.SelectionGained:fire()
press("Gamepad1","ButtonA")
button.SelectionLost:fire()
press("Touch","Unknown")
press("MouseButton1","Unknown")
assert(count==3)
button.Destroying:fire()
assert(services.input.WindowFocusReleased:empty())
`);
});

const legacy=JSON.parse(read('fixtures/sample_shop_modal.json'));
test('old shop blueprint and independent v1 sidecars reject newer incompatible versions',()=>{
  assert.ok(unpack(legacy)['blueprint.json']);
  for(const key of ['motionVersion','schemaVersion'])
    assert.throws(()=>unpack({...legacy,[key]:2}),new RegExp('Unsupported '+key));
  assert.throws(()=>unpack(legacy,{version:2}),/Unsupported advanced/);
  assert.throws(()=>unpack(legacy,{version:1,issues:[],Routes:{version:2}}),/Unsupported Routes/);
});
const importer=read('studio-plugin/src/init.server.luau').replaceAll('\r','');
function section(from,to) {
  const start=importer.indexOf(from),end=importer.indexOf(to,start);
  assert.ok(start>=0&&end>start,from);
  return importer.slice(start,end);
}
runLuau('Studio contract accepts legacy input and rejects future versions before applying changes',()=>{
  execute({},`
local contract=(function()
${read('studio-plugin/src/ImportContract.luau')}
end)()
local bp=require("@lune/serde").decode("json",[==[${JSON.stringify(legacy)}]==])
assert(contract.Validate(bp))
bp.schemaVersion=nil
assert(contract.Validate(bp))
for _,field in {"schemaVersion","motionVersion"} do
  bp[field]=2
  local ok,msg=contract.Validate(bp)
  assert(not ok and string.find(msg,field) and string.find(msg,"version 1"))
  bp[field]=nil
end
`);
});
runLuau('reconcileChildren reuses IDs across rename and repeat import, preserves developer children on class change',()=>{
  execute({},`
local root=Roblox.Instance.new("Frame")
local stat={add=0,rem=0}
local function isModifier() return false end
local function isHelper() return false end
${section('local function isManaged(c)','-- Move a removed-but-referenceable')}
${section('local function adoptDeveloperChildren(old, new)','-- A generated wrapper')}
local function orphan(n) n.Parent=nil end
local function reconcileNode(s,n) n.Name=s.name end
local function build(s,parent)
  local n=Roblox.Instance.new(s.className)
  n:SetAttribute("FW_Owned",true)
  n:SetAttribute("FigmaNodeId",s.attributes.FigmaNodeId)
  n.Name=s.name
  n.Parent=parent
  return n
end
${section('local function reconcileChildren(spec, inst','\nfunction reconcileNode(spec, inst')}
local spec={name="Equip",attributes={FigmaNodeId="1:2"},className="Frame"}
local function update() reconcileChildren({children={spec}},root,nil,800,400,stat) end
update()
local old=root:GetChildren()[1]
local dev=Roblox.Instance.new("LocalScript")
dev.Parent=old
spec.name="Confirm"
update()
update()
assert(dev.Parent==old and old.Name=="Confirm" and #root:GetChildren()==1 and stat.add==1)
spec.className="TextButton"
update()
assert(dev.Parent==root:GetChildren()[1] and dev.Parent.ClassName=="TextButton" and stat.rem==1)
`);
});
runLuau('importByCode calls Commit and Cancel against simulated Undo history, no record on rollback',()=>{
  execute({},`
local state, previous, records=0,0,0
local history={}
function history:TryBeginRecording() previous=state return "record" end
function history:FinishRecording(id,op)
  assert(id=="record")
  self.operation=op
  if op=="cancel" then state=previous end
end
function history:Undo() assert(self.operation=="commit") state=previous end
local game={GetService=function() return history end}
local Enum={FinishRecordingOperation={Commit="commit",Cancel="cancel"}}
local FTBAssets={Record=function() records+=1 end}
local FTBImportBusy=false
local function importByCodeUnsafe(code,live,begin)
  begin({root={name="Kit"}})
  state+=1
  if code=="fault" then error("interrupted") end
  return code=="ok","result"
end
${section('local function importByCode(code, liveRequest)','\nFTBAssets.Setup')}
assert(importByCode("ok") and state==1 and records==1)
history:Undo()
assert(state==0)
for _,code in {"fault","reject"} do
  local ok,msg=importByCode(code)
  assert(not ok and string.find(msg,"rolled back") and history.operation=="cancel" and state==0 and records==1)
end
assert(importByCode("ok") and records==2)
`);
});
runLuau('asset panel maps duplicate image keys without mutating source',()=>{
  execute({},`
local serde=require("@lune/serde")
local game={GetService=function() return {
  JSONEncode=function(_,value) return serde.encode("json",value) end,
  JSONDecode=function(_,value) return serde.decode("json",value) end
} end}
${read('studio-plugin/src/AssetPanel.luau').split('function Panel.Setup')[0]}
local source={root={properties={Image="key"},children={{properties={Image="key"}}}},imageManifest={{key="key",file="images/key.png"}}}
Panel.Load(source)
assert(#state.rows==1 and state.rows[1].file=="images/key.png")
assert(not assign(state.rows[1],"bad") and assign(state.rows[1],"12345"))
local result=mapped()
assert(result.root.properties.Image=="rbxassetid://12345" and result.root.children[1].properties.Image=="rbxassetid://12345")
assert(source.root.properties.Image=="key")
`);
});

test('bundled Figma handler produces ZIP-only data from real blueprint IDs',async()=>{
  const scene=(id,name,children=[],extra={})=>({id,name,type:'FRAME',children,x:0,y:0,width:300,height:100,
    visible:true,opacity:1,fills:[],strokes:[],effects:[],getPluginData(){return ''},...extra});
  const face=scene('1:4','Face',[],{fills:[{type:'SOLID',opacity:1,color:{r:0,g:0,b:0},boundVariables:{color:alias('ink')}}]});
  const btn=scene('1:3','Play_button',[face],{type:'INSTANCE',getMainComponentAsync:primary.getMainComponentAsync,reactions:click(link('OVERLAY','1:5'))});
  const root=scene('1:1','Example',[scene('1:2','Main',[btn]),scene('1:5','Popup_canvas')]);
  const messages=[];
  const figma={mixed:Symbol('mixed'),variables:api,showUI(){},on(){},ui:{postMessage:m=>messages.push(m)},
    root:{name:'Test'},fileKey:'test-doc',currentPage:{selection:[root]},getNodeByIdAsync:async()=>root};
  vm.runInNewContext(read('figma-plugin/dist/code.js'),{figma,__html__:''});
  const advanced={theme:true,buttons:true,routes:true};
  await figma.ui.onmessage({type:'EXPORT_HANDOFF',mode:'editable',advanced,bridgeGeneration:5});
  const reply=messages.at(-1);
  assert.equal(reply.ok,true,reply.error);
  assert.equal(reply.bridgeGeneration,5);
  assert.equal(reply.advanced.Routes.actions['1:3'].target,'1:5');
  assert.equal(reply.advanced.Buttons.items['1:3'].face,'1:4');
  assert.equal(reply.advanced.Theme.bindings[0].id,'1:4');
  assert.ok(unpack(reply.blueprint,reply.advanced)['advanced/Routes.luau']);
  for(const type of ['EXPORT_FOR_JSON','EXPORT_FOR_BRIDGE','EXPORT_HANDOFF']){
    await figma.ui.onmessage({type,mode:'editable',advanced:type==='EXPORT_HANDOFF'?undefined:advanced});
    assert.equal(messages.at(-1).advanced,undefined);
    assert.equal(messages.at(-1).blueprint.advanced,undefined);
  }
});

test('Review options default off and send independent flags only via the ZIP button',()=>{
  const html=read('figma-plugin/dist/ui.html');
  const boxes={};
  for(const name of ['Theme','Buttons','Routes']){
    const id='zip'+name;
    const element=html.match(new RegExp('<input[^>]*id="'+id+'"[^>]*>'))?.[0];
    assert.ok(element && !element.includes('checked'));
    boxes[id]={checked:false};
  }
  const messages=[];
  const controls=[];
  const document={
    getElementById:id=>boxes[id] || {value:'fit'},
    querySelector:()=>({prepend(){}}),
    createElement:()=>({style:{},append(){},set id(name){controls[name]=this;}})
  };
  vm.runInNewContext(read('figma-plugin/src/polish-ui.js'),{document,window:{addEventListener(){}},parent:{postMessage:m=>messages.push(m.pluginMessage)},
    requireBridgeConnection:()=>true,syncBridgeControls(){},sizingMode:()=> 'scale',bridgeGeneration:1,modeSelect:{value:'editable'}});
  controls.btnExportZip.onclick();
  assert.equal(messages[0].advanced,undefined);
  for(const [key,box] of Object.entries(boxes)){
    box.checked=true;
    box.onchange();
    controls.btnExportZip.onclick();
    const msg=messages.at(-1);
    assert.equal(msg.type,'EXPORT_HANDOFF');
    assert.deepEqual(Object.keys(msg.advanced).filter(k=>msg.advanced[k]),[key.slice(3).toLowerCase()]);
    box.checked=false;
  }
});
