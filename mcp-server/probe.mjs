import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StdioClientTransport} from "@modelcontextprotocol/sdk/client/stdio.js";
import {fileURLToPath} from "node:url";

const client = new Client({name: "figtoblox-probe", version: "1.0.0"});
const transport = new StdioClientTransport({
  command: process.execPath,
  env: {...process.env, FIGTOBLOX_AUTOSTART: "0"},
  args: [fileURLToPath(new URL("server.mjs", import.meta.url))],
  stderr: "pipe"
});

function option(name) {
  const i = process.argv.indexOf(name);
  if (i < 0) return undefined;
  const value = process.argv[i + 1];
  if (!value || value.startsWith("--")) throw new Error("Missing value for " + name);
  return value;
}

function parsed(response) {
  if (response.isError) throw new Error(response.content[0].text);
  return JSON.parse(response.content[0].text);
}

async function call(name, args) {
  return parsed(await client.callTool({name, arguments: args}, undefined, {timeout: 75000}));
}

async function verify(documents, target) {
  const receiver = option("--receiver");
  const match = documents.find(d => d.documentKey === target.documentKey && d.sessionId === target.sessionId);
  if (!match) throw new Error("Pass the current --document and --session from the same listed file.");
  const state = await call("figtoblox_status", {...target, probeFigma: true});
  if (!state.figma?.connected) throw new Error(state.figma?.error || "Figma probe failed");
  const {selection} = await call("figtoblox_inspect_figma", target);
  if (selection.length !== 1) throw new Error("Select exactly one target frame in the chosen file.");
  const {id: nodeId, name} = selection[0];
  const {stats, blueprint} = await call("figtoblox_preview", {
    ...target, nodeId, mode: "hybrid", sizingMode: "scale", layoutPolicy: "fit"
  });
  const receiverReady = receiver ? state.receivers.some(r => r.receiverId === receiver && r.ready) : null;
  if (receiverReady === false) process.exitCode = 1;
  return {file: match.fileName, name, nodeId, root: blueprint.root.name,
    stats, receiverReady, sent: false, uploaded: false};
}

try {
  await client.connect(transport);
  const {tools} = await client.listTools();
  const toolCount = tools.length;
  const target = {documentKey: option("--document"), sessionId: option("--session")};
  const documents = await client.callTool({name: "figtoblox_list_documents", arguments: {}});
  if (process.argv.includes("--verify")) {
    const summary = await verify(parsed(documents).documents, target);
    console.log(JSON.stringify({toolCount, ...summary}, null, 2));
  } else {
    const probeFigma = process.argv.includes("--figma");
    const status = await client.callTool({name: "figtoblox_status", arguments: {...target, probeFigma}});
    console.log(JSON.stringify({toolCount, documents, status}, null, 2));
    if (documents.isError || status.isError || (probeFigma && !parsed(status).figma?.connected)) process.exitCode = 1;
  }
} finally {
  await client.close();
}
