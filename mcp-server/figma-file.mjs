import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
const [documentKey,input,output,sessionId]=process.argv.slice(2);if(!documentKey||!input)throw Error('Usage: figma-file.mjs exact-documentKey script.js [result.json] [sessionId]');
let code=fs.readFileSync(input,'utf8');
if(code.includes('__FTB_REFERENCE_BASE64__'))code=code.replace('__FTB_REFERENCE_BASE64__',fs.readFileSync(new URL('../fixtures/achievement/reference.png',import.meta.url)).toString('base64'));
// Compile only: catches local syntax errors before touching the live document.
new (Object.getPrototypeOf(async function(){}).constructor)(code);
const client=new Client({name:'ftb-scoped-figma-file',version:'1'});
try{await client.connect(new StdioClientTransport({command:process.execPath,args:[fileURLToPath(new URL('server.mjs',import.meta.url))],stderr:'pipe'}));const result=await client.callTool({name:'figtoblox_execute_figma',arguments:{documentKey,sessionId,code,timeoutMs:60000}},undefined,{timeout:70000});if(result.isError)throw Error(result.content.map(c=>c.text).join('\n'));const data=JSON.parse(result.content[0].text);if(output)fs.writeFileSync(output,JSON.stringify(data,null,2));console.log(JSON.stringify(data,null,2));}finally{await client.close();}
