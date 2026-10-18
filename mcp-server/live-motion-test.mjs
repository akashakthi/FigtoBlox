// Explicit live fixture workflow; edits only its owned, isolated test frame.
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import Motion from '../shared/motion-core.cjs';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
const dir=new URL('../bridge-local/data/',import.meta.url),file=new URL('motion-live-ledger.json',dir);
fs.mkdirSync(dir,{recursive:true});let ledger=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):{};
const client=new Client({name:'ftb-motion-live-test',version:'1'});
const save=()=>fs.writeFileSync(file,JSON.stringify(ledger,null,2));
async function call(name,args){const result=await client.callTool({name,arguments:args},undefined,{timeout:240000});if(result.isError)throw Error(result.content.map(c=>c.text).join('\n'));return result.content[0].type==='image'?result.content[0]:JSON.parse(result.content[0].text);}
try{
 await client.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('server.mjs',import.meta.url))],stderr:'pipe'}));
 const phase=process.argv[2]||'inspect';
 if(phase==='prepare'){
  const documentKey=process.argv[3];if(!documentKey)throw Error('Exact documentKey required');
  const fixture=await call('figtoblox_execute_figma',{documentKey,code:`
   let root=figma.currentPage.children.find(n=>n.getPluginData('ftb_motion_fixture')==='1');
   if(root){figma.currentPage.selection=[root];return {nodeId:root.id,targets:JSON.parse(root.getPluginData('ftb_fixture_targets')),reused:true};}
   await figma.loadFontAsync({family:'Inter',style:'Regular'});await figma.loadFontAsync({family:'Inter',style:'Bold'});
   root=figma.createFrame();root.name='FigtoBlox_Motion_Test';root.resize(640,360);root.cornerRadius=20;root.fills=[{type:'SOLID',color:{r:.035,g:.055,b:.11}}];root.setPluginData('ftb_motion_fixture','1');
   const peers=figma.currentPage.children.filter(n=>n!==root&&'x'in n);root.x=peers.length?Math.max(...peers.map(n=>n.x+n.width))+200:0;root.y=0;
   const targets={};
   function box(name,parent,x,y,w,h,color){const n=figma.createFrame();n.name=name;n.resize(w,h);n.fills=[{type:'SOLID',color:{r:color[0],g:color[1],b:color[2]}}];n.cornerRadius=12;parent.appendChild(n);n.x=x;n.y=y;return n;}
   function label(parent,text,x,y,w,size,bold=false){const n=figma.createText();n.name=text;n.fontName={family:'Inter',style:bold?'Bold':'Regular'};n.fontSize=size;n.characters=text;n.fills=[{type:'SOLID',color:{r:.92,g:.96,b:1}}];n.resize(w,size+8);parent.appendChild(n);n.x=x;n.y=y;return n;}
   label(root,'MOTION / FIGTOBLOX',24,18,450,24,true);label(root,'Same motion spec · panel preview → Roblox Play',24,53,560,14);
   const modal=box('Modal',root,24,95,250,236,[.07,.12,.22]);targets.modal=modal.id;label(modal,'MODAL + FADE',18,16,220,18,true);label(modal,'Hover / press the button',18,48,220,13);
   const button=box('Continue_button',modal,18,168,214,48,[.23,.36,.92]);targets.buttonScale=button.id;targets.shine=button.id;const bt=label(button,'CONTINUE',0,12,214,18,true);bt.textAlignHorizontal='CENTER';
   const positions={float:[304,98],spin:[412,98],flow:[520,98],beam:[304,215],slide:[412,215],drift:[520,215]};
   for(const [preset,[x,y]]of Object.entries(positions)){const n=box(preset.toUpperCase(),root,x,y,88,74,[.12,.23,.4]);targets[preset]=n.id;label(root,preset.toUpperCase(),x,y+80,100,11);
    if(preset==='flow')n.fills=[{type:'GRADIENT_LINEAR',gradientTransform:[[1,0,0],[0,1,0]],gradientStops:[{position:0,color:{r:.2,g:.8,b:1,a:1}},{position:1,color:{r:.7,g:.2,b:1,a:1}}]}];
    if(preset==='drift'){const tile=box('Fixture tile',root,0,0,32,32,[.1,.25,.5]);const dot=figma.createEllipse();tile.appendChild(dot);dot.resize(10,10);dot.x=10;dot.y=10;dot.fills=[{type:'SOLID',color:{r:.4,g:.9,b:1}}];const bytes=await tile.exportAsync({format:'PNG'});const image=figma.createImage(bytes);tile.remove();n.fills=[{type:'IMAGE',imageHash:image.hash,scaleMode:'TILE',scalingFactor:1}];n.setPluginData('figtoblox_resource',JSON.stringify({sourceUrl:'',creator:'FigtoBlox test fixture',usageNote:'Locally authored test texture',fileName:'fixture-tile.png'}));}
   }
   root.setPluginData('ftb_fixture_targets',JSON.stringify(targets));figma.currentPage.selection=[root];figma.viewport.scrollAndZoomIntoView([root]);return {nodeId:root.id,targets};
  `});
  ledger={documentKey,...fixture,preparedAt:new Date().toISOString()};save();
  const byId=new Map();for(const[preset,id]of Object.entries(ledger.targets)){const list=byId.get(id)||[];list.push(Motion.normalize({preset},id));byId.set(id,list);}
  for(const[nodeId,motions]of byId)await call('figtoblox_set_motions',{documentKey,nodeId,motions});
  console.log(JSON.stringify(ledger,null,2));
 }else if(phase==='inspect')console.log(JSON.stringify(await call('figtoblox_status',{probeFigma:true}),null,2));
 else{
  if(!ledger.nodeId)throw Error('prepare first');const node={documentKey:ledger.documentKey,nodeId:ledger.nodeId};
  if(phase==='preview'){const result=await call('figtoblox_preview',{...node,sizingMode:process.argv[3]||'scale'});fs.writeFileSync(new URL('motion-live-preview.json',dir),JSON.stringify(result,null,2));console.log(JSON.stringify({stats:result.stats,warnings:result.warnings},null,2));}
  else if(phase==='resend'){
   const status=await call('figtoblox_status',{}),ready=status.receivers.filter(r=>r.ready);if(ready.length!==1)throw Error('Exactly one ready receiver required in the verified test place');
   const result=await fetch('http://127.0.0.1:8790/import/MOTIONTEST');if(!result.ok)throw Error('Missing cached live fixture');const blueprint=await result.json();if(blueprint.root.attributes.FigmaNodeId!==ledger.nodeId)throw Error('Fixture identity mismatch');
   blueprint.sizingMode=process.argv[3]||'scale';blueprint.layoutPolicy=process.argv[4]||'fit';
   if(process.argv.includes('--no-motion')){blueprint.motions=[];const clear=n=>{if(n.attributes)delete n.attributes.FTB_MotionOwned;(n.children||[]).forEach(clear);};clear(blueprint.root);}
   const sent=await call('figtoblox_send_blueprint',{blueprint,receiverId:ready[0].receiverId,code:'MOTIONTEST'});ledger.sent=sent;ledger.sends.push({sizingMode:blueprint.sizingMode,layoutPolicy:blueprint.layoutPolicy,...sent});save();console.log(JSON.stringify(sent,null,2));
  }
  else if(phase==='send'){let receiverId=process.argv[3];const sizingMode=process.argv[4]||'scale';if(receiverId==='auto'){const ready=(await call('figtoblox_status',{})).receivers.filter(r=>r.ready);if(ready.length!==1)throw Error('Auto requires exactly one ready receiver in the verified test place');receiverId=ready[0].receiverId;}if(!receiverId)throw Error('verified receiver required');const sent=await call('figtoblox_send_to_roblox',{...node,receiverId,sizingMode,uploadImages:process.argv.includes('--upload'),code:'MOTIONTEST',exportScale:1});ledger.sent=sent;ledger.sends=ledger.sends||[];ledger.sends.push({sizingMode,...sent});save();console.log(JSON.stringify(sent,null,2));}
  else if(phase==='receipt'){const receipt=await call('figtoblox_transfer_status',{transferId:ledger.sent.transferId,seq:ledger.sent.seq});ledger.receipts=ledger.receipts||[];ledger.receipts.push(receipt);save();console.log(JSON.stringify(receipt,null,2));}
  else if(phase==='capture'){const image=await call('figtoblox_capture_figma',node);const out=new URL('motion-live-figma.png',dir);fs.writeFileSync(out,Buffer.from(image.data,'base64'));console.log(fileURLToPath(out));}
  else throw Error('Unknown phase');
 }
}finally{await client.close();}
