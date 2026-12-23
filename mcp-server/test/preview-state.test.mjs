import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
function sandbox(storage={getAsync:async()=>undefined,setAsync:async()=>{}}){
  const messages=[],events={};
  const figma={showUI(){},on:(name,fn)=>events[name]=fn,root:{name:'Fixture'},fileKey:'fixture',currentPage:{selection:[]},ui:{postMessage:msg=>messages.push(msg)},clientStorage:storage};
  const ctx=vm.createContext({figma,__html__:''});vm.runInContext(fs.readFileSync(new URL('../../figma-plugin/dist/code.js',import.meta.url),'utf8'),ctx);return {ctx,figma,messages,events};
}
test('late selection results are discarded and selection refresh retains visual mode',async()=>{
  const s=sandbox(),pending=[];
  s.ctx.buildBlueprintFromSelection=options=>new Promise(resolve=>pending.push({options,resolve}));
  const a=vm.runInContext('sendSelectionPreview("visual")',s.ctx),b=vm.runInContext('sendSelectionPreview()',s.ctx);
  pending[1].resolve({ok:true,blueprint:{name:'B'}});await b;pending[0].resolve({ok:true,blueprint:{name:'A'}});await a;
  assert.equal(s.messages.length,1);assert.equal(s.messages[0].blueprint.name,'B');assert.equal(pending[1].options.mode,'visual');
  s.events.selectionchange();assert.equal(pending[2].options.mode,'visual');pending[2].resolve({ok:false,error:'Nothing selected'});await new Promise(r=>setImmediate(r));assert.equal(s.messages.at(-1).ok,false);
});
test('storage failure starts OFF with a recoverable message and save acknowledgements retain request identity',async()=>{
  const s=sandbox({getAsync:async()=>{throw Error('storage');},setAsync:async()=>{throw Error('storage');}});
  await s.figma.ui.onmessage({type:'INIT'});
  const init=s.messages.find(m=>m.type==='BRIDGE_SETTINGS');assert.equal(init.enabled,false);assert.match(init.error,/Pengaturan/);
  await s.figma.ui.onmessage({type:'SET_BRIDGE_ENABLED',enabled:true,requestId:12});assert.equal(s.messages.at(-1).requestId,12);assert.equal(s.messages.at(-1).type,'BRIDGE_SETTING_ERROR');
});
test('preview build failures surface as a failed scene instead of an unhandled selection rejection',async()=>{
  const s=sandbox();s.ctx.buildBlueprintFromSelection=async()=>{throw Error('font unavailable');};await vm.runInContext('sendSelectionPreview()',s.ctx);assert.equal(s.messages[0].ok,false);assert.equal(s.messages[0].error,'font unavailable');
});
test('slow INIT cannot reset a newer mode or layout selection',async()=>{
 let release;const hold=new Promise(resolve=>release=resolve),s=sandbox({getAsync:async key=>{if(key.startsWith('figtoblox_bridge_enabled'))await hold;return key==='figtoblox_sizing_mode'?'scale':key==='figtoblox_layout_policy'?'fit':true;},setAsync:async()=>{}}),seen=[];
 s.ctx.buildBlueprintFromSelection=async options=>{seen.push(options);return {ok:false,error:'empty'};};
 const init=s.figma.ui.onmessage({type:'INIT',mode:'hybrid'});
 await s.figma.ui.onmessage({type:'REFRESH_PREVIEW',mode:'visual'});
 await s.figma.ui.onmessage({type:'SET_SIZING_MODE',sizingMode:'offset',layoutPolicy:'design',mode:'visual'});
 release();await init;assert.equal(seen.at(-1).mode,'visual');assert.equal(seen.at(-1).sizingMode,'offset');assert.equal(s.messages.find(m=>m.type==='EXPORT_SETTINGS').layoutPolicy,'design');
});

test('a late INIT cannot restore ON after a newer OFF',async()=>{
 let release;
 const hold=new Promise(r=>release=r);
 const s=sandbox({getAsync:async key=>{if(key.startsWith('figtoblox_bridge_enabled'))await hold;return true;},setAsync:async()=>{}});
 const init=s.figma.ui.onmessage({type:'INIT'});
 await s.figma.ui.onmessage({type:'SET_BRIDGE_ENABLED',enabled:false,requestId:9});
 release();await init;
 assert.equal(vm.runInContext('exportBridgeEnabled',s.ctx),false);
 assert.ok(!s.messages.some(m=>m.type==='BRIDGE_SETTINGS'&&m.enabled));
});
