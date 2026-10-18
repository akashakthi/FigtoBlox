import {Server} from "@modelcontextprotocol/sdk/server/index.js";
import {StdioServerTransport} from "@modelcontextprotocol/sdk/server/stdio.js";
import {ListToolsRequestSchema, CallToolRequestSchema} from "@modelcontextprotocol/sdk/types.js";
import {BridgeClient} from "./bridge-client.mjs";
import {callTool, toolDefinitions} from "./tools.mjs";

const bridge = new BridgeClient();
const server = new Server({name: "figtoblox", version: "1.0.0"}, {capabilities: {tools: {}}});
server.setRequestHandler(ListToolsRequestSchema, async () => ({tools: toolDefinitions}));
server.setRequestHandler(CallToolRequestSchema, async ({params}) => {
  try { return await callTool(bridge, params.name, params.arguments); }
  catch (error) { return {isError: true, content: [{type: "text", text: error.message}]}; }
});
await server.connect(new StdioServerTransport());
