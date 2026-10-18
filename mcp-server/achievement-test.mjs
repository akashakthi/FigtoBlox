import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
const native=process.argv.includes('--native'),prefix=native?'achievement-native':'achievement';
const dir=new URL('../bridge-local/data/',import.meta.url),file=new URL(prefix+'-ledger.json',dir);let ledger=JSON.parse(fs.readFileSync(file,'utf8'));
const client=new Client({name:'ftb-achievement-test',version:'1'});const save=()=>fs.writeFileSync(file,JSON.stringify(ledger,null,2));
const printSend=()=>{const {images=[],...sent}=ledger.sent;console.log(JSON.stringify({...sent,imageSummary:{count:images.length,uploaded:images.filter(i=>i.status==='uploaded').length,cached:images.filter(i=>i.status==='cached').length}},null,2));};
async function call(name,args){const result=await client.callTool({name,arguments:args},undefined,{timeout:240000});if(result.isError)throw Error(result.content.map(c=>c.text).join('\n'));return result.content[0].type==='image'?result.content[0]:JSON.parse(result.content[0].text);}
try{await client.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('server.mjs',import.meta.url))],stderr:'pipe'}));const phase=process.argv[2]||'preview';
 const documents=(await call('figtoblox_list_documents',{})).documents.filter(d=>d.documentKey===ledger.documentKey||d.fileName===ledger.documentKey);
 if(documents.length&&new Set(documents.map(d=>d.documentKey)).size!==1)throw Error('Ambiguous Figma document; choose the ledger target explicitly');
 const target=documents.sort((a,b)=>b.lastSeen-a.lastSeen)[0];
 const node={documentKey:target?.documentKey||ledger.documentKey,sessionId:target?.sessionId,nodeId:ledger.nodeId,sizingMode:'scale',layoutPolicy:'design',mode:native?'editable':'hybrid'};
 if(phase==='preview'){const result=await call('figtoblox_preview',node);fs.writeFileSync(new URL(prefix+'-preview.json',dir),JSON.stringify(result,null,2));console.log(JSON.stringify({stats:result.stats,warnings:result.warnings},null,2));}
 else if(phase==='capture'){const image=await call('figtoblox_capture_figma',{documentKey:node.documentKey,sessionId:node.sessionId,nodeId:ledger.nodeId});const out=new URL(prefix+'-figma.png',dir);fs.writeFileSync(out,Buffer.from(image.data,'base64'));console.log(fileURLToPath(out));}
 else if(phase==='send'){const status=await call('figtoblox_status',{}),ready=status.receivers.filter(r=>r.ready);if(ready.length!==1)throw Error('One ready receiver required in verified TesUIPlugin');ledger.sent=await call('figtoblox_send_to_roblox',{...node,receiverId:ready[0].receiverId,code:native?'NATIVE':'ACHIEVE',uploadImages:true,exportScale:1});save();printSend();}
 else if(phase==='receipt'){ledger.receipt=await call('figtoblox_transfer_status',{transferId:ledger.sent.transferId,seq:ledger.sent.seq});save();console.log(JSON.stringify(ledger.receipt,null,2));}
 else if(phase==='send-cached'){
  if(!native)throw Error('Cached recovery is scoped to the native fixture');
  const cached=JSON.parse(fs.readFileSync(new URL('last-figma-exec-result.json',dir),'utf8'));
  const payload=cached.result;if(!cached.ok||payload?.blueprint?.root?.attributes?.FigmaNodeId!==ledger.nodeId||payload.stats.imageCount!==0)throw Error('Cached response does not match verified native fixture');
  fs.writeFileSync(new URL(prefix+'-preview.json',dir),JSON.stringify(payload,null,2));
  const status=await call('figtoblox_status',{}),ready=status.receivers.filter(r=>r.ready);if(ready.length!==1)throw Error('One ready receiver required');
  ledger.sent=await call('figtoblox_send_blueprint',{blueprint:payload.blueprint,receiverId:ready[0].receiverId,code:'NATIVE'});ledger.sent.stats=payload.stats;save();console.log(JSON.stringify(ledger.sent,null,2));
 }
 else if(phase==='inspect-prototype'){const result=await call('figtoblox_execute_figma',{documentKey:ledger.documentKey,code:`const root=await figma.getNodeByIdAsync(${JSON.stringify(ledger.nodeId)});if(root.getPluginData('ftb_achievement_fixture')!=='default')throw Error('Ownership mismatch');return {canvas:{w:root.width,h:root.height},states:figma.currentPage.children.filter(n=>n.getPluginData('ftb_achievement_fixture')).map(n=>({id:n.id,name:n.name,interactions:n.findAll(c=>c.reactions?.length).map(c=>({id:c.id,name:c.name,reactions:c.reactions}))})),scroll:root.findAll(n=>n.name==='AchievementList_scroll').map(n=>({id:n.id,overflow:n.overflowDirection,clip:n.clipsContent,rows:n.children.length,height:n.height,contentBottom:Math.max(...n.children.map(c=>c.y+c.height))}))};`});fs.writeFileSync(new URL('achievement-prototype-evidence.json',dir),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));}
 else throw Error('Unknown phase');
}finally{await client.close();}
