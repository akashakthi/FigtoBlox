import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {writeFileSync,appendFileSync,readFileSync} from 'node:fs';
import {createInterface} from 'node:readline';
import {fileURLToPath} from 'node:url';
const base=fileURLToPath(new URL('.',import.meta.url));
const transport=new StdioClientTransport({command:process.execPath,args:[base+'node_modules/figma-console-mcp/dist/local.js'],stderr:'pipe'});
transport.stderr?.on('data',data=>appendFileSync(base+'server-session.log',data));
const client=new Client({name:'TurtleRace-Figma-Setup',version:'1.0.0'},{capabilities:{}});
await client.connect(transport);
const {tools}=await client.listTools();
writeFileSync(base+'tool-schemas.json',JSON.stringify(tools,null,2));
console.log(JSON.stringify({ready:true,tools:tools.length,writeTool:tools.some(t=>t.name==='figma_execute')}));
const status=await client.callTool({name:'figma_get_status',arguments:{}});
console.log(JSON.stringify({status}));
const lines=createInterface({input:process.stdin});
for await (const line of lines){
 try{let request=JSON.parse(line);if(request.path)request=JSON.parse(readFileSync(request.path,'utf8'));if(request.codePath)request.arguments.code=readFileSync(request.codePath,'utf8');if(request.name==='exit')break;const result=await client.callTool({name:request.name,arguments:request.arguments||{}},undefined,{timeout:request.timeout||60000});if(request.out){writeFileSync(request.out,JSON.stringify(result));console.log(JSON.stringify({id:request.id,saved:request.out,isError:result.isError}));}else console.log(JSON.stringify({id:request.id,result}));}
 catch(error){console.log(JSON.stringify({error:String(error)}));}
}
await client.close();

