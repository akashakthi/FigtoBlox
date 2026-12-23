import {Server} from "@modelcontextprotocol/sdk/server/index.js";
import {StdioServerTransport} from "@modelcontextprotocol/sdk/server/stdio.js";
import {ListToolsRequestSchema, CallToolRequestSchema} from "@modelcontextprotocol/sdk/types.js";
import {BridgeClient} from "./bridge-client.mjs";
import {callTool, toolDefinitions} from "./tools.mjs";

import {localStarter} from "./local-bridge.mjs";

const bridge = new BridgeClient();
const ensureLocal = !process.env.FIGTOBLOX_BRIDGE_URL && process.env.FIGTOBLOX_AUTOSTART !== "0"
  ? localStarter() : null;
if (ensureLocal) void ensureLocal().catch(error => console.error(error.message));
const server = new Server({name: "figtoblox", version: "1.0.0"}, {capabilities: {tools: {}}});
server.setRequestHandler(ListToolsRequestSchema, async () => ({tools: toolDefinitions}));
server.setRequestHandler(CallToolRequestSchema, async ({params}) => {
  try {
    if (ensureLocal && params.name !== "figtoblox_motion_presets") await ensureLocal();
    return await callTool(bridge, params.name, params.arguments);
  }
  catch (error) { return {isError: true, content: [{type: "text", text: error.message}]}; }
});
await server.connect(new StdioServerTransport());
