import fs from'node:fs';import{fileURLToPath}from'node:url';import{Client}from'@modelcontextprotocol/sdk/client/index.js';import{StdioClientTransport}from'@modelcontextprotocol/sdk/client/stdio.js';
const out=new URL('../bridge-local/data/multifile-evidence.json',import.meta.url);const client=new Client({name:'ftb-multifile-live-test',version:'1'});
async function call(name,args){const r=await client.callTool({name,arguments:args},undefined,{timeout:70000});if(r.isError)throw Error(r.content.map(c=>c.text).join('\n'));return JSON.parse(r.content[0].text);}
try{
 await client.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('server.mjs',import.meta.url))],stderr:'pipe'}));
 const listed=(await call('figtoblox_list_documents',{})).documents;
 const docs=[...new Map(listed.sort((a,b)=>a.lastSeen-b.lastSeen).map(d=>[d.documentKey,d])).values()];
 if(process.argv[2]==='list'){console.log(JSON.stringify(docs,null,2));process.exitCode=0;}
 else{
  if(docs.length!==2||new Set(docs.map(d=>d.documentKey)).size!==2)throw Error('Require exactly two distinct verified test documents');
  const operations=docs.map((doc,i)=>({...doc,code:`
   const key=${JSON.stringify(doc.documentKey)};
   let f=figma.currentPage.children.find(n=>n.getPluginData('ftb_multifile_fixture')===key);
   if(!f){f=figma.createFrame();f.name='FigtoBlox_Multifile_Test';f.resize(320,160);f.x=Math.max(0,...figma.currentPage.children.filter(n=>n.id!==f.id&&'x'in n).map(n=>n.x+n.width))+200;f.y=0;f.setPluginData('ftb_multifile_fixture',key);}
   f.fills=[{type:'SOLID',color:${i===0?'{r:.12,g:.3,b:.62}':'{r:.65,g:.25,b:.12}'}}];f.setPluginData('ftb_test_revision','2');
   return {fileName:figma.root.name,nodeId:f.id,marker:f.getPluginData('ftb_multifile_fixture'),revision:f.getPluginData('ftb_test_revision'),color:f.fills[0].color};` })).map(({documentKey,sessionId,code})=>({documentKey,sessionId,code}));
  const edited=await call('figtoblox_execute_batch',{operations,timeoutMs:60000});
  const read=await call('figtoblox_execute_batch',{operations:docs.map(d=>({documentKey:d.documentKey,sessionId:d.sessionId,code:`return {fileName:figma.root.name,fixtures:figma.currentPage.children.filter(n=>n.getPluginData('ftb_multifile_fixture')).map(n=>({id:n.id,marker:n.getPluginData('ftb_multifile_fixture'),revision:n.getPluginData('ftb_test_revision')}))};`})),timeoutMs:60000});
  const result={documents:docs,edited,read};fs.writeFileSync(out,JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
  if(!edited.results.every(r=>r.ok)||!read.results.every(r=>r.ok&&r.result.fixtures.length===1&&r.result.fixtures[0].marker===r.documentKey))process.exitCode=1;
 }
}finally{await client.close();}
