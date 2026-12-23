import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import Motion from '../../shared/motion-core.cjs';
import {callTool} from '../tools.mjs';

const source=fs.readFileSync(new URL('../../figma-plugin/dist/code.js',import.meta.url),'utf8');
function exporter() {
  const data=new Map();
  const node={id:'test:1',name:'Buy_button',type:'FRAME',width:300,height:180,x:0,y:0,visible:true,opacity:1,children:[],fills:[],strokes:[],effects:[],absoluteTransform:[[1,0,0],[0,1,0]],getPluginData:key=>data.get(key)||'',setPluginData:(key,value)=>data.set(key,value)};
  const figma={showUI(){},on(){},ui:{},root:{name:'Test'},fileKey:'test-doc',currentPage:{selection:[node]},getNodeByIdAsync:async id=>id===node.id?node:null};
  const ctx=vm.createContext({figma,__html__:''});vm.runInContext(source,ctx);
  return {ctx,node,data,build:options=>{ctx.options=options;return vm.runInContext('buildBlueprintFromSelection(options)',ctx);}};
}
test('all twelve presets normalize, roundtrip and return finite bounded samples',()=>{
  assert.equal(Object.keys(Motion.presets).length,12);
  for(const preset of Object.keys(Motion.presets)) {
    const m=Motion.normalize({preset},'node');assert.deepEqual(Motion.normalize(JSON.parse(JSON.stringify(m))),m);
    for(const time of [0,25,100,500,4000,100000]) for(const value of Object.values(Motion.evaluate(m,time))) if(typeof value==='number')assert.ok(Number.isFinite(value));
  }
});
test('easing endpoints, reversed cycles and delays follow the timing contract',()=>{
  for(const s of ['Linear','Quad','Sine','Cubic','Back','Spring'])for(const d of ['In','Out','InOut']){assert.ok(Math.abs(Motion.ease(0,s,d))<1e-12);assert.ok(Math.abs(Motion.ease(1,s,d)-1)<1e-12);}
  const m=Motion.normalize({preset:'spin',durationMs:100,delayMs:20,repeatCount:0,reverses:true},'n');
  assert.equal(Motion.evaluate(m,10).rotation,0);assert.equal(Motion.evaluate(m,120).rotation,360);assert.equal(Motion.evaluate(m,220).rotation,0);assert.equal(Motion.timing(m,220).done,true);
});
test('invalid parameters, targets, state loops and conflicting writers are rejected',()=>{
  for(const input of [{preset:'beam',parameters:{count:9}},{preset:'spin',durationMs:NaN},{preset:'modal',repeatCount:-1},{preset:'modal',trigger:'idle'},{preset:'spin',parameters:{x:2}},{preset:'slide',parameters:{unit:'parentFraction',x:5}}])assert.throws(()=>Motion.normalize(input,'n'));
  assert.throws(()=>Motion.validateList([{preset:'modal'},{preset:'slide'}],'n'),/Conflicting/);
  assert.throws(()=>Motion.validateList([{preset:'shine'},{preset:'beam'}],'n'),/Conflicting/);
});
test('exporter preserves Scale/Offset, motion and artwork provenance without editing selection',async()=>{
  const e=exporter();e.data.set('figtoblox_motion',JSON.stringify([{preset:'buttonScale'}]));e.data.set('figtoblox_resource',JSON.stringify({sourceUrl:'https://example.com/icon',creator:'Fixture',usageNote:'Test only',fileName:'icon.png'}));
  for(const sizingMode of ['scale','offset']){const out=await e.build({sizingMode});assert.equal(out.ok,true);assert.equal(out.blueprint.sizingMode,sizingMode);assert.equal(out.blueprint.motions[0].targetNodeId,e.node.id);assert.equal(out.blueprint.resources[0].creator,'Fixture');assert.equal(out.stats.motionCount,1);}
  assert.equal(e.ctx.figma.currentPage.selection[0],e.node);assert.equal((await e.build({sizingMode:'wrong'})).ok,false);
});
test('bad stored motion fails export instead of silently stripping the effect',async()=>{
  const e=exporter();e.data.set('figtoblox_motion',JSON.stringify([{preset:'unknown'}]));const out=await e.build({});assert.equal(out.ok,false);assert.match(out.error,/Invalid motion/);
});
test('exporter carries resize policy and Figma constraints, padding and supported native layout',async()=>{
 const e=exporter();Object.assign(e.node,{layoutMode:'VERTICAL',layoutWrap:'NO_WRAP',primaryAxisAlignItems:'MIN',itemSpacing:16,paddingLeft:20,paddingRight:30,paddingTop:10,paddingBottom:20,constraints:{horizontal:'STRETCH',vertical:'CENTER'}});
 const out=await e.build({layoutPolicy:'constraints'});assert.equal(out.blueprint.layoutPolicy,'constraints');assert.equal(out.blueprint.root.properties.Constraints.x,'STRETCH');
 const mods=out.blueprint.root.modifiers,layout=mods.find(m=>m.className==='UIListLayout'),padding=mods.find(m=>m.className==='UIPadding');assert.equal(layout.properties.FigmaGapS,Math.round(16/150*1e6)/1e6);assert.equal(padding.properties.FigmaPadR,30);
 e.node.primaryAxisAlignItems='SPACE_BETWEEN';assert.equal((await e.build({layoutPolicy:'design'})).blueprint.root.modifiers.find(m=>m.className==='UIListLayout').properties.VerticalFlex,'SpaceBetween');
 assert.equal((await e.build({layoutPolicy:'unknown'})).ok,false);
});
test('MCP exposes presets and rejects malformed prepared motion before receiver access',async()=>{
  const bridge={readyReceiver(){throw Error('should not reach receiver');}};
  const presets=JSON.parse((await callTool(bridge,'figtoblox_motion_presets',{})).content[0].text);assert.equal(Object.keys(presets.presets).length,12);
  const blueprint={format:'figtoblox-blueprint',canvas:{w:300,h:180},root:{className:'Frame',name:'Fixture',properties:{},attributes:{FigmaNodeId:'n'}},motionVersion:1,motions:[Motion.normalize({preset:'spin'},'missing')]};
  await assert.rejects(callTool(bridge,'figtoblox_send_blueprint',{blueprint,receiverId:'x'}),/Unknown motion target/);
  blueprint.motions=[Motion.normalize({preset:'spin'},'n')];blueprint.motions[0].parameters.degrees=99999;
  await assert.rejects(callTool(bridge,'figtoblox_send_blueprint',{blueprint,receiverId:'x'}),/degrees/);
});
test('spring recipes compose distinct scale channels, stagger children and retain unrelated effects',()=>{
  const id='n',target={className:'TextButton',attributes:{FigmaNodeId:id},children:[{attributes:{FigmaNodeId:'a'}},{attributes:{FigmaNodeId:'b'}}]};
  const idle=Motion.normalize({preset:'pulse'},id),button=Motion.recipe('responsiveButton',target,[idle]);assert.equal(button.length,3);assert.equal(Motion.validateList(button,id).length,3);
  const cascade=Motion.recipe('cascade',target,button);assert.equal(cascade.find(m=>m.targetNodeId==='b').delayMs,65);assert.equal(cascade.filter(m=>m.targetNodeId===id).length,3);
  const pop=Motion.normalize({preset:'pop'},id);assert.ok(Motion.evaluate(pop,100).scale>1);assert.ok(Motion.evaluate(pop,100).alpha<=1);assert.throws(()=>Motion.validateList([pop,{preset:'slide'}],id),/Conflicting/);
  assert.throws(()=>Motion.recipe('responsiveButton',{className:'Frame',attributes:{FigmaNodeId:id}}),/Button/);
  assert.throws(()=>Motion.recipe('cascade',{attributes:{FigmaNodeId:id},children:Array.from({length:33},(_,i)=>({attributes:{FigmaNodeId:String(i)}}))}),/32/);
});
test('panel cascade recipe saves actual node metadata and rolls back a partial save failure',async()=>{
  const e=exporter(),messages=[],stores=[new Map(),new Map()];
  const children=stores.map((data,i)=>({...e.node,id:'child:'+i,name:'Card '+i,parent:e.node,children:[],getPluginData:key=>data.get(key)||'',setPluginData:(key,value)=>data.set(key,value)}));
  e.node.children=children;e.ctx.figma.getNodeByIdAsync=async id=>[e.node,...children].find(n=>n.id===id);e.ctx.figma.ui.postMessage=msg=>messages.push(msg);
  const request={type:'SET_MOTION_RECIPE',rootId:e.node.id,nodeId:e.node.id,recipe:'cascade',mode:'editable'};
  await e.ctx.figma.ui.onmessage(request);assert.equal(messages.find(m=>m.type==='MOTION_SCENE').ok,true);
  assert.equal(JSON.parse(stores[0].get('figtoblox_motion'))[0].preset,'pop');assert.equal(JSON.parse(stores[1].get('figtoblox_motion'))[0].delayMs,65);
  const before=stores.map(s=>s.get('figtoblox_motion'));let failOnce=true;
  children[1].setPluginData=(key,value)=>{if(failOnce){failOnce=false;throw Error('Fixture save failure');}stores[1].set(key,value);};
  await e.ctx.figma.ui.onmessage(request);assert.equal(messages.at(-1).type,'MOTION_ERROR');assert.deepEqual(stores.map(s=>s.get('figtoblox_motion')),before);
});

test('portable UI recipes survive MCP validation, plugin storage and blueprint export', async () => {
  const recipes = JSON.parse(fs.readFileSync(new URL('../../skills/figtoblox-ui/references/roblox/motion.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(recipes).sort(), ['button','compactButton','drawer','panel','reward']);
  for (const [role, motions] of Object.entries(recipes)) {
    const e = exporter();
    const isButton = /button/i.test(role);
    if (!isButton) e.node.name = 'Shop_panel';
    const bridge = {async exportNode(options, documentKey) {
      assert.equal(documentKey, 'test-doc');
      assert.equal(options.action, 'setMotion');
      e.ctx.options = options;
      await vm.runInContext('setNodeMotions(options.nodeId, options.motions)', e.ctx);
      return e.build({sizingMode:'scale', layoutPolicy:'fit'});
    }};
    const response = await callTool(bridge, 'figtoblox_set_motions', {documentKey:'test-doc',nodeId:e.node.id,motions});
    const {blueprint} = JSON.parse(response.content[0].text);
    assert.deepEqual(blueprint.motions, Motion.validateList(motions,e.node.id), role);
    if (isButton) {
      assert.match(blueprint.root.className, /Button$/);
      const {scaleTo, pressScale} = blueprint.motions[0].parameters;
      assert.ok(scaleTo > 1 && pressScale < 1);
      const m = blueprint.motions[0];
      assert.equal(Motion.evaluate(m, m.durationMs, 'hover').scale, scaleTo);
      assert.equal(Motion.evaluate(m, m.durationMs, 'press').scale, pressScale);
      assert.equal(Motion.evaluate(m, m.durationMs, 'rest').scale, 1);
    }
  }
});
