import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const load = name => fs.readFileSync(new URL('../../figma-plugin/src/'+name+'.js',import.meta.url),'utf8');
const G = vm.runInNewContext(load('panel-core')+'; FTBGuide');
test('same names, stale sessions, unavailable Studio and redaction are independent',()=>{
  const doc={documentKey:'privateKey',sessionId:'fs_privateSession',fileName:'privateFile'};
  const state={service:{version:'1.2.0'},enabled:true,polled:true,panel:{...doc,node:'24.0.0',sameName:2,
    dependencies:{pngjs:'1.0.0',fflate:'1.0.0',ajv:'1.0.0',sdk:'1.0.0'},
    receivers:[{placeId:'123456789',receiverId:'hiddenReceiver',ready:false}],token:'secret'}};
  assert.match(G.connection(state,doc).advice,/exact session/);
  assert.doesNotMatch(JSON.stringify(G.connection(state,doc,true)),/private|123456789|Receiver|secret/);
  state.panel.sameName=1;
  assert.match(G.connection(state,doc).advice,/Live Sync/);
  assert.match(G.connection(state,{...doc,sessionId:'expired'}).advice,/reconnect/);
  assert.match(G.connection({...state,service:null},doc).advice,/Start/);
});

test('starter preview is read only, creates one component, refuses stale plans and preserves edits',async()=>{
  const run=vm.runInNewContext(load('panel-sandbox')+';runStarter');
  let id=0;
  function node(type){
    const data={};
    return {type,id:String(++id),children:[],name:'',x:0,width:0,
      getPluginData:k=>data[k],setPluginData:(k,v)=>data[k]=v,
      appendChild(n){this.children.push(n)},resize(w,h){this.width=w;this.height=h},
      createInstance(){return node('INSTANCE')},async loadAsync(){}};
  }
  const page=node('PAGE');
  const api={currentPage:page,root:{children:[page]},createPage(){const p=node('PAGE');this.root.children.push(p);return p},
    async setCurrentPageAsync(p){this.currentPage=p},loadFontAsync:async()=>{},createFrame:()=>node('FRAME'),
    createText:()=>node('TEXT'),createComponent:()=>node('COMPONENT'),createRectangle:()=>node('RECTANGLE'),
    viewport:{scrollAndZoomIntoView(){}}};
  const options={sample:'Settings',devices:true,page:true,cover:true};
  const preview=()=>run({type:'GUIDE_PLAN',options},api);
  const apply=()=>run({type:'GUIDE_APPLY',options},api);
  assert.equal((await preview()).items.length,7);
  assert.equal(id,1);
  options.sample='Inventory';
  await assert.rejects(apply(),/Preview again/);
  await preview();await apply();
  assert.equal(api.root.children.length,2);
  const items=api.currentPage.children;
  items[0].name='Edited cover';
  await preview();await apply();
  assert.equal(items.length,7);
  assert.equal(items[0].name,'Edited cover');
  options.sample='Settings';
  await preview();await apply();
  assert.equal(items.length,8);
  assert.equal(items.filter(n=>n.type==='COMPONENT').length,1);
});

function layer(id,name,props={}){
  return {id,name,type:'FRAME',x:0,y:0,width:160,height:60,children:[],...props};
}
test('clean panel and valid vertical scrolling have no findings',()=>{
  const root=layer('root','Shop_panel',{children:[layer('a','Pay_button')]});
  assert.deepEqual(Array.from(G.lint(root)),[]);
  const scroll=layer('s','Items_scroll',{children:[layer('a','Pay_button',{y:120})]});
  assert.deepEqual(Array.from(G.lint(scroll)),[]);
});
test('source lint identifies affected hidden controls, bad fonts, grid, clipped text and unreachable items',()=>{
  const fills=[{type:'SOLID',color:{r:1,g:1,b:1}}];
  const root=layer('root','Shop_panel',{clipsContent:true,fills,children:[
    layer('a','Frame 1'),layer('b','Frame 1'),
    layer('c','Art_bake',{children:[layer('d','Buy_button',{height:20})]}),
    layer('e','Cards_grid',{children:[layer('g','Small',{width:32}),layer('h','Wide')]}),
    layer('f','Label',{type:'TEXT',characters:'A long label',width:320,fills,hasMissingFont:true}),
    layer('s','Cards_scroll',{children:[layer('j','Offscreen',{x:180})]}),
    layer('k','Action_weird_open',{layoutMode:'HORIZONTAL',itemSpacing:7}),
    layer('l','Icon',{type:'INSTANCE'}),layer('m','Button',{type:'COMPONENT_SET'}),
    layer('n','Former',{getPluginData:()=> 'original'})
  ]});
  const before=JSON.stringify(root);
  const issues=G.lint(root,{warnings:[{code:'FONT_FALLBACK',nodeId:'f',detail:'Font substituted.'}]},new Set(['l']));
  for(const [key,id] of Object.entries({GENERIC_NAME:'a',DUPLICATE_NAME:'b',BAKED_CONTROL:'d',SMALL_TARGET:'d',
    IRREGULAR_GRID:'e',CLIPPED:'f',CONTRAST:'f',LOCAL_COLOR:'f',MISSING_FONT:'f',FONT_FALLBACK:'f',SCROLL_ITEM:'j',
    MISSING_PROPERTY:'k',UNKNOWN_TAG:'k',SPACING:'k',MISSING_COMPONENT:'l',MISSING_STATES:'m',DETACHED_INSTANCE:'n'})){
    const issue=issues.find(i=>i.code===key&&i.id===id);
    assert.ok(issue?.message,key);
  }
  assert.equal(JSON.stringify(root),before);
});

test('fix preview stays read-only and apply checks the source and commits one undo group',async()=>{
  const root=layer('root','Frame 1'), outside=layer('outside','Frame 2');
  let commits=0;
  const api={currentPage:{selection:[root]},getNodeByIdAsync:async id=>id==='root'?root:outside,
    commitUndo(){commits++}};
  const ctx=vm.createContext({figma:api,selectionPreviewRevision:1,exportMode:'hybrid',
    buildBlueprintFromSelection:async ({trial})=>({ok:true,blueprint:{root:{attributes:{FigmaNodeId:'root'},className:'Frame',name:trial.value}}})});
  const fix=vm.runInContext(load('panel-sandbox')+';guideFix',ctx);
  const change={nodeId:'root',root:'root',original:'Frame 1',revision:1,kind:'rename',value:'Section 1'};
  await assert.rejects(fix({...change,nodeId:'outside'}),/Selection/);
  const plan=()=>fix({...change,type:'GUIDE_FIX_PLAN'});
  const apply=()=>fix({...change,type:'GUIDE_FIX_APPLY'});
  await assert.rejects(apply(),/Preview/);
  assert.match(await plan(),/Section 1/);
  assert.equal(root.name,'Frame 1');
  root.name='User edit';
  await assert.rejects(apply(),/Name changed/);
  root.name='Frame 1';
  await plan();await apply();
  assert.equal(root.name,'Section 1');
  assert.equal(commits,1);
  assert.equal(outside.name,'Frame 2');
});
test('review lists changed property keys and both classes',async()=>{
  const {default:R}=await import('../../shared/review-core.cjs');
  const bp={root:{name:'Action',attributes:{FigmaNodeId:'1'},properties:{Text:'ok',Size:{w:32}},className:'TextLabel'}};
  const next=structuredClone(bp);
  next.root.properties.Text='New';
  next.root.className='TextButton';
  const [change]=R.diff(bp,next).changed;
  assert.deepEqual(change.propertyKeys,['Text']);
  assert.equal(change.expectedClass,'TextButton');
  assert.equal(change.previousClass,'TextLabel');
});

test('handoff ZIP marks generated files, missing image, asset mapping, class counts, source owners and reimport',async()=>{
  const {makeHandoff}=await import('../../bridge-local/handoff.mjs');
  const {createRequire}=await import('node:module');
  const require=createRequire(new URL('../../bridge-local/handoff.mjs',import.meta.url));
  const {unzipSync,strFromU8}=require('fflate');
  const bp={importPolicy:'keepBoth',root:{name:'Shop',className:'Frame',children:[
    {name:'Buy',className:'TextButton',attributes:{FigmaAction:'open',FigmaTarget:'Details'}},
    {name:'Gold',className:'TextLabel',attributes:{FigmaBind:'Balance'}},
    {name:'Art',className:'ImageLabel',properties:{Image:'absent'}}]}};
  const files=unzipSync(makeHandoff(bp));
  const report=JSON.parse(strFromU8(files['handoff.json']));
  assert.equal(report.hierarchy.length,4);
  assert.equal(report.assets[0].status,'Missing PNG');
  assert.equal(report.bindings[0].target,'Details');
  assert.equal(report.bindings[1].binding,'Balance');
  assert.equal(report.classes.TextButton,1);
  assert.equal(report.generated,true);
  assert.match(report.reimport,/separate copy/);
  const text=strFromU8(files['HANDOFF.txt']);
  for(const s of ['Designer','Developer','Compare real captures','Play','[ ] Shop / Buy'])assert.ok(text.includes(s));
});

test('built panel has fix controls inside the body and valid scripts',()=>{
  const html=fs.readFileSync(new URL('../../figma-plugin/dist/ui.html',import.meta.url),'utf8');
  const body=html.split('<body>')[1].replace(/<script>[\s\S]*?<\/script>/g,'');
  for(const id of ['fixPreview','sourceChecks','pane-setup','connectionRows','firstProject','pane-review'])
    assert.equal(body.split('id="'+id+'"').length,2,id);
  for(const [,source] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) new vm.Script(source);
});
test('built exporter roundtrip previews and corrects a deliberate warning without touching a sibling',async()=>{
  const messages=[], values=new Map();
  const n=(id,name)=>layer(id,name,{visible:true,opacity:1,fills:[],strokes:[],effects:[],
    getPluginData:k=>values.get(id+k)||'', setPluginData:(k,v)=>values.set(id+k,v)});
  const root=n('5:1','Settings_panel'), child=n('5:2','Frame 1'), other=n('5:3','Details');
  root.children.push(child,other);child.parent=root;other.parent=root;
  const figma={mixed:Symbol('mixed'),showUI(){},on(){},root:{name:'Demo'},fileKey:'demo',
    currentPage:{selection:[root]},ui:{postMessage:m=>messages.push(m)},getNodeByIdAsync:async()=>child};
  const ctx=vm.createContext({figma,__html__:''});
  vm.runInContext(fs.readFileSync(new URL('../../figma-plugin/dist/code.js',import.meta.url),'utf8'),ctx);
  await ctx.sendSelectionPreview();
  const first=messages.at(-1);
  const warning=first.checks.find(i=>i.code==='GENERIC_NAME');
  const msg={nodeId:warning.id,original:warning.name,root:root.id,revision:first.previewRevision,kind:'rename',value:warning.fix};
  await figma.ui.onmessage({...msg,type:'GUIDE_FIX_PLAN'});
  assert.match(messages.at(-1).summary,/Frame/);
  assert.equal(child.name,'Frame 1');
  await figma.ui.onmessage({...msg,type:'GUIDE_FIX_APPLY'});
  assert.equal(child.name,warning.fix);
  assert.equal(other.name,'Details');
  assert.equal(messages.at(-1).checks.length,0);
  const override={...msg,kind:'override',value:'button',revision:messages.at(-1).previewRevision};
  await figma.ui.onmessage({...override,type:'GUIDE_FIX_PLAN'});
  assert.match(messages.at(-1).summary,/TextButton/);
  assert.equal(values.size,0);
  await figma.ui.onmessage({...override,type:'GUIDE_FIX_APPLY'});
  assert.equal(values.get('5:2figtoblox_override'),'button');
  assert.equal(values.size,1);
});
