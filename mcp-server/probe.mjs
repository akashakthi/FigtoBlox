import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StdioClientTransport} from "@modelcontextprotocol/sdk/client/stdio.js";
import {fileURLToPath} from "node:url";

const client = new Client({name: "figtoblox-probe", version: "1.0.0"});
const transport = new StdioClientTransport({command: process.execPath, env: {...process.env, FIGTOBLOX_AUTOSTART: "0"}, args: [fileURLToPath(new URL("server.mjs", import.meta.url))], stderr: "pipe"});
try {
  await client.connect(transport);
  const {tools} = await client.listTools();
  const option=name=>{const i=process.argv.indexOf(name);return i<0?undefined:process.argv[i+1];};
  const documents=await client.callTool({name:'figtoblox_list_documents',arguments:{}});
  const status = await client.callTool({name: "figtoblox_status", arguments: {probeFigma: process.argv.includes("--figma"),documentKey:option('--document'),sessionId:option('--session')}});
  console.log(JSON.stringify({toolCount: tools.length, documents, status}, null, 2));
  if (status.isError) process.exitCode = 1;
} finally { await client.close(); }
