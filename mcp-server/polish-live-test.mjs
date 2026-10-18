// Explicit live QA. Creates only the frame marked ftb_polish_fixture in an exact session.
import fs from 'node:fs';
import {BridgeClient} from './bridge-client.mjs';
import {makeHandoff} from '../bridge-local/handoff.mjs';
const bridge=new BridgeClient(),dir=new URL('../bridge-local/data/',import.meta.url),ledgerFile=new URL('polish-ledger.json',dir);
const phase=process.argv[2],documentKey=process.argv[3],sessionId=process.argv[4];
if(!documentKey||!sessionId)throw Error('Pass exact documentKey and sessionId from list_documents');
const setup=`
 let root=figma.currentPage.children.find(n=>n.getPluginData('ftb_polish_fixture')==='1');
 if(root&&root.getPluginData('ftb_polish_complete')!=='1'){root.remove();root=null;}
 if(!root){
  await figma.loadFontAsync({family:'Inter',style:'Regular'});await figma.loadFontAsync({family:'Inter',style:'Bold'});
  root=figma.createFrame();root.name='FigtoBlox_Polish_Test';root.resize(640,480);root.fills=[{type:'SOLID',color:{r:.035,g:.05,b:.1}}];root.setPluginData('ftb_polish_fixture','1');
  const peers=figma.currentPage.children.filter(n=>n!==root&&'x'in n);root.x=peers.length?Math.max(...peers.map(n=>n.x+n.width))+200:0;root.y=0;
  function frame(parent,name,x,y,w,h){const n=figma.createFrame();n.name=name;parent.appendChild(n);n.resize(w,h);n.x=x;n.y=y;n.fills=[{type:'SOLID',color:{r:.1,g:.18,b:.3}}];return n;}
  function text(parent,value,x,y,size){const n=figma.createText();parent.appendChild(n);n.fontName={family:'Inter',style:'Regular'};n.fontSize=size;n.characters=value;n.x=x;n.y=y;n.fills=[{type:'SOLID',color:{r:.95,g:.96,b:1}}];return n;}
  const title=text(root,'POLISH / Native + artwork',24,20,20);title.setRangeFontName(0,6,{family:'Inter',style:'Bold'});title.setRangeFontSize(0,6,28);title.effects=[{type:'DROP_SHADOW',color:{r:0,g:0,b:0,a:.65},offset:{x:3,y:4},radius:5,spread:0,visible:true,blendMode:'NORMAL'}];
  const scroll=frame(root,'Prototype Scroll',24,80,280,180);scroll.layoutMode='VERTICAL';scroll.primaryAxisSizingMode='FIXED';scroll.counterAxisSizingMode='FIXED';scroll.itemSpacing=12;scroll.paddingTop=8;scroll.paddingBottom=8;scroll.paddingLeft=8;scroll.paddingRight=8;scroll.overflowDirection='VERTICAL';
  for(let i=0;i<5;i++){const row=frame(scroll,'Row '+i,0,0,264,52);row.cornerRadius=8;text(row,'Editable row '+(i+1),12,16,16);}
  const grid=frame(root,'Wrapped Grid',330,80,280,180);grid.layoutMode='HORIZONTAL';grid.layoutWrap='WRAP';grid.primaryAxisSizingMode='FIXED';grid.counterAxisSizingMode='FIXED';grid.itemSpacing=10;grid.counterAxisSpacing=10;grid.paddingTop=8;grid.paddingLeft=8;grid.paddingRight=8;grid.paddingBottom=8;grid.overflowDirection='VERTICAL';for(let i=0;i<8;i++)frame(grid,'Cell '+i,0,0,76,48);
  const paints=frame(root,'Layered fills',24,292,130,80);paints.cornerRadius=12;paints.fills=[{type:'SOLID',color:{r:1,g:.2,b:.2},opacity:.4},{type:'SOLID',color:{r:.1,g:.3,b:1}}];paints.strokeWeight=2;paints.strokes=[{type:'SOLID',color:{r:1,g:.9,b:.3},opacity:.5},{type:'SOLID',color:{r:1,g:1,b:1}}];
  const arc=figma.createEllipse();root.appendChild(arc);arc.name='Arc';arc.resize(90,60);arc.x=180;arc.y=300;arc.arcData={startingAngle:0,endingAngle:4.4,innerRadius:.5};arc.fills=[{type:'SOLID',color:{r:.3,g:.8,b:1}}];
  const masks=frame(root,'Complex mask',330,292,100,100);masks.fills=[];const star=figma.createStar();masks.appendChild(star);star.resize(90,90);star.isMask=true;frame(masks,'Masked artwork',0,0,100,100);
  const rotated=frame(root,'Rotated',470,292,100,80);rotated.rotation=15;const child=frame(rotated,'Nested',14,14,50,30);child.rotation=-20;
  const button=frame(root,'Confirm button',24,405,200,50);button.cornerRadius=12;text(button,'Confirm',60,15,16);button.setPluginData('figtoblox_motion',JSON.stringify([{preset:'buttonScale'}]));
  root.setPluginData('ftb_polish_complete','1');
 }
`;
let result;
if(phase==='source-check'){
 let source=fs.readFileSync(new URL('../figma-plugin/dist/code.js',import.meta.url),'utf8');source=source.slice(0,source.indexOf('figma.on("selectionchange"')).replace(/^figma.showUI.*$/m,'').replace(/^if\(typeof setInterval.*$/m,'');
 result=await bridge.execute(source+'\n'+setup+'\nconst result=await buildBlueprintFromSelection({nodeId:root.id,mode:"editable",sizingMode:"scale",layoutPolicy:"design",exportImages:true,exportScale:1});return {nodeId:root.id,...result};',documentKey,60000,sessionId);
 fs.writeFileSync(ledgerFile,JSON.stringify({nodeId:result.nodeId,documentKey},null,2));
}else{
 const ledger=JSON.parse(fs.readFileSync(ledgerFile,'utf8'));if(ledger.documentKey!==documentKey)throw Error('Ledger document mismatch');
 result=await bridge.exportNode({nodeId:ledger.nodeId,mode:'editable',sizingMode:'scale',layoutPolicy:'design',exportImages:true,exportScale:1},documentKey,60000,sessionId);
}
if(!result.ok)throw Error(result.error);
fs.writeFileSync(new URL('polish-export.json',dir),JSON.stringify(result,null,2));
fs.writeFileSync(new URL('polish-handoff.zip',dir),Buffer.from(makeHandoff(result.blueprint,result.images)));
console.log(JSON.stringify({nodeId:result.nodeId,exporter:result.blueprint.exporter,stats:result.stats,warnings:result.blueprint.warnings,images:Object.keys(result.images||{}).length},null,2));
