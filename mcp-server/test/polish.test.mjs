import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import Policy from '../../shared/export-policy.cjs';
import {processArtwork} from '../../bridge-local/artwork.mjs';
import {makeHandoff} from '../../bridge-local/handoff.mjs';
import {createRequire} from 'node:module';
const require=createRequire(new URL('../../bridge-local/package.json',import.meta.url));
const {PNG}=require('pngjs'),{unzipSync,strFromU8}=require('fflate');
let counter=0;
function node(extra={}){return {id:'polish:'+(++counter),name:'Fixture',type:'FRAME',x:0,y:0,width:300,height:200,visible:true,opacity:1,fills:[],strokes:[],effects:[],children:[],getPluginData(){return ''},...extra};}
function exporter(root){
 const figma={mixed:Symbol('mixed'),showUI(){},on(){},ui:{},root:{name:'Test'},fileKey:'test-doc',currentPage:{selection:[root]},getNodeByIdAsync:async()=>root};
 const ctx=vm.createContext({figma,__html__:''});vm.runInContext(fs.readFileSync(new URL('../../figma-plugin/dist/code.js',import.meta.url),'utf8'),ctx);
 return async options=>{ctx.options=options||{};const value=await vm.runInContext('buildBlueprintFromSelection(options)',ctx);assert.equal(value.ok,true,value.error);return JSON.parse(JSON.stringify(value));};
}
test('overflow and regular row-major cards infer a dynamic grid; unequal/absolute cells do not',()=>{
 for(const [overflow,axis]of [['VERTICAL','Y'],['HORIZONTAL','X'],['BOTH','XY']]){const p=Policy.layout(node({overflowDirection:overflow}));assert.equal(p.scroll,true);assert.equal(p.scrollAxis,axis);}
 const cards=[0,1,2,3].map(i=>node({width:50,height:30,x:(i%2)*60,y:Math.floor(i/2)*40}));
 let plan=Policy.layout(node({children:cards,overflowDirection:'VERTICAL_SCROLLING'}));assert.equal(plan.grid.columns,2);assert.equal(plan.scrollAxis,'Y');
 cards[2].width=60;assert.equal(Policy.layout(node({children:cards,layoutMode:'GRID'})).grid,null);
 cards[2].layoutPositioning='ABSOLUTE';assert.ok(Policy.layout(node({children:cards,layoutMode:'VERTICAL'})).fallback);
});
test('exported scroll grows through a native layout and Scale Hug explicitly reports snapshot limits',async()=>{
 const root=node({overflowDirection:'VERTICAL_SCROLLING',layoutMode:'VERTICAL',layoutSizingVertical:'HUG',children:[node(),node()]});root.children.forEach(c=>c.parent=root);
 const run=exporter(root),scaled=await run({sizingMode:'scale'});assert.equal(scaled.blueprint.root.className,'ScrollingFrame');assert.equal(scaled.blueprint.root.properties.FTB_DynamicCanvas,true);assert.equal(scaled.blueprint.root.properties.CanvasSize,undefined);assert.ok(scaled.blueprint.warnings.some(w=>w.code==='HUG_SCALED_SNAPSHOT'));
 const offset=await run({sizingMode:'offset'});assert.equal(offset.blueprint.root.properties.AutomaticSize,'Y');
});
test('mixed RichText escapes markup and preserves case, decoration, color and font sizes',async()=>{
 const text=node({type:'TEXT',characters:'a<&B',fontName:{family:'Inter',style:'Regular'},fontSize:16,textAutoResize:'NONE',lineHeight:{unit:'PERCENT',value:150},textTruncation:'ENDING',getStyledTextSegments:()=>[
 {characters:'a<&',fontSize:16,fontName:{family:'Inter',style:'Regular'},textCase:'UPPER',textDecoration:'UNDERLINE',fills:[{type:'SOLID',color:{r:1,g:0,b:0}}]},
 {characters:'B',fontSize:24,fontName:{family:'Inter',style:'Bold'},fills:[]} ]});
 const p=(await exporter(text)()).blueprint.root.properties;assert.equal(p.RichText,true);assert.match(p.Text,/<u>A&lt;&amp;<\/u>/);assert.match(p.Text,/size="24"/);assert.match(p.Text,/weight="700"/);assert.equal(p.LineHeight,1.5);assert.equal(p.TextTruncate,'AtEnd');
});
test('explicit text image override works, excludes nodes, and does not duplicate raster effects',async()=>{
 const root=node({children:[node({type:'TEXT',name:'Decorative',getPluginData:k=>k==='figtoblox_override'?'image':''}),node({name:'Ignore_exclude'}),node({type:'ELLIPSE',width:40,height:40})]});
 const out=await exporter(root)();assert.equal(out.blueprint.root.children.length,2);assert.equal(out.blueprint.root.children[0].className,'ImageLabel');assert.equal(out.blueprint.root.children[0].modifiers.length,0);assert.equal(out.blueprint.root.children[1].modifiers[0].properties.CornerRadius.scale,.5);
});
test('layered native paints retain their order and every stroke',async()=>{
 const root=node({fills:[{type:'SOLID',color:{r:1,g:0,b:0},opacity:.5},{type:'SOLID',color:{r:0,g:0,b:1}}],strokeWeight:2,strokes:[{type:'SOLID',color:{r:1,g:1,b:1}},{type:'SOLID',color:{r:0,g:0,b:0}}]});
 const out=(await exporter(root)()).blueprint.root;assert.equal(out.children.length,3);assert.deepEqual(out.children[0].properties.BackgroundColor3,[255,0,0]);assert.deepEqual(out.children[1].properties.BackgroundColor3,[0,0,255]);assert.equal(out.children[2].modifiers.filter(m=>m.className==='UIStroke').length,2);
});
test('relative transform preserves local rotated center independently of ancestor bounding boxes',()=>{
 const g=Policy.geometry(node({width:100,height:40,relativeTransform:[[0,-1,200],[1,0,30]],absoluteBoundingBox:{x:999,y:999,width:1,height:1}}));assert.deepEqual(g.anchor,[.5,.5]);assert.equal(g.x,180);assert.equal(g.y,80);assert.equal(g.rotation,90);
});
test('complex masks flatten the group with a diagnostic; simple masks create an editable clip carrier',async()=>{
 const mask=node({type:'RECTANGLE',isMask:true,width:40,height:40,cornerRadius:5,fills:[{type:'SOLID',color:{r:1,g:1,b:1}}]});
 const root=node({children:[mask,node({x:10,y:10})]});let out=await exporter(root)();assert.equal(out.blueprint.root.children[0].className,'CanvasGroup');assert.equal(out.blueprint.root.children[0].children.length,1);
 mask.type='VECTOR';out=await exporter(root)();assert.equal(out.blueprint.root.className,'ImageLabel');assert.ok(out.blueprint.warnings.some(w=>w.code==='GROUP_APPEARANCE_IMAGE'));
});
test('transparent edge bleed and gray tint preserve alpha; ZIP embeds a deduplicated mapping manifest',()=>{
 const png=new PNG({width:2,height:1});png.data.set([200,50,10,255,0,0,0,0]);const original=PNG.sync.write(png);
 const edge=PNG.sync.read(processArtwork(original).bytes);assert.deepEqual([...edge.data],[200,50,10,255,200,50,10,0]);
 const mask=PNG.sync.read(processArtwork(original,{tintMask:true}).bytes);assert.deepEqual([...mask.data],[255,255,255,255,255,255,255,0]);
 const image={name:'Icon',nodeId:'i',base64:original.toString('base64')};const files=unzipSync(makeHandoff({root:{name:'Test'}},{one:image,two:image}));assert.equal(Object.keys(files).filter(k=>k.startsWith('images/')).length,1);
 const bp=JSON.parse(strFromU8(files['blueprint.json']));assert.equal(bp.imageManifest.length,2);assert.equal(bp.imageManifest[0].file,bp.imageManifest[1].file);
});
test('content shadows remain separate from editable text and keep padded artwork outside layout',async()=>{
 const root=node({type:'TEXT',characters:'Shadow',fontSize:16,fontName:{family:'Inter',style:'Regular'},effects:[{type:'DROP_SHADOW',radius:4,offset:{x:2,y:3},color:{r:0,g:0,b:0,a:.5}}]});
 const out=(await exporter(root)()).blueprint;assert.equal(out.root.className,'Frame');assert.equal(out.root.children[0].className,'ImageLabel');assert.equal(out.root.children[1].className,'TextLabel');assert.equal(out.root.children[1].properties.Text,'Shadow');assert.ok(out.root.children[0].properties.Position.x<0);assert.ok(!out.root.children[1].modifiers.some(m=>m.className==='UIShadow'));assert.ok(out.warnings.some(w=>w.code==='CONTENT_SHADOW_IMAGE'));
});
test('shadow extraction removes foreground without doubling its opacity',()=>{
 const fg=new PNG({width:2,height:1}),composite=new PNG({width:2,height:1});fg.data.set([255,255,255,255,0,0,0,0]);composite.data.set([255,255,255,255,10,20,30,128]);
 const result=PNG.sync.read(processArtwork(PNG.sync.write(composite),{shadowForegroundBase64:PNG.sync.write(fg).toString('base64'),cleanEdges:false}).bytes);assert.equal(result.data[3],0);assert.deepEqual([...result.data.slice(4)],[10,20,30,128]);
});
test('layered CanvasGroup opacity affects the composite once, including its separate fills',async()=>{
 const root=node({opacity:.5,fills:[{type:'SOLID',color:{r:1,g:0,b:0},opacity:.4},{type:'SOLID',color:{r:0,g:0,b:1}}],children:[node()]});
 const out=(await exporter(root)()).blueprint.root;assert.equal(out.className,'CanvasGroup');assert.equal(out.properties.GroupTransparency,.5);assert.equal(out.children[0].properties.BackgroundTransparency,.6);assert.equal(out.children.at(-1).properties.GroupTransparency,0);
});
test('baked controls are diagnosed and editable text override beats an image naming tag',async()=>{
 const child=node({name:'Buy_button'}),root=node({getPluginData:k=>k==='figtoblox_override'?'image':'',children:[child]});
 const result=(await exporter(root)()).blueprint;assert.ok(result.warnings.some(w=>w.code==='FLATTENED_CONTROLS'&&w.severity==='error'));assert.equal(result.root.attributes.FTB_ExportDecision,'artwork');
 const text=node({name:'Title_image',type:'TEXT',characters:'Live',fontName:{family:'Inter',style:'Regular'},fontSize:18,getPluginData:k=>k==='figtoblox_override'?'textlabel':''});
 const n=(await exporter(text)()).blueprint.root;assert.equal(n.className,'TextLabel');assert.equal(n.attributes.FTB_SourceOverride,'textlabel');assert.equal(n.attributes.FTB_ExportDecision,'native');
});

test('City Watch scroll bounds account for centered pivots and real overflow',async()=>{
  for(const centered of [true,false]){
    const child=(x,y,width,height)=>node({x,y,width,height,relativeTransform:centered?[[1,0,x],[0,1,y]]:undefined});
    const root=node({name:'Items_scroll',width:812,height:548,overflowDirection:'VERTICAL',
      children:[child(16,16,780,516),child(0,532,812,16)]});
    for(const c of root.children)c.parent=root;
    const run=exporter(root);
    const fit=(await run()).blueprint.root;
    assert.equal(fit.className,'ScrollingFrame');
    assert.equal(fit.properties.CanvasSize,undefined);
    assert.equal(fit.properties.AutomaticCanvasSize,'Y');
    root.height=480;
    assert.deepEqual((await run()).blueprint.root.properties.CanvasSize,{w:812,h:548});
  }
});
