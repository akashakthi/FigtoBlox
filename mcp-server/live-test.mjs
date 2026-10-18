// Explicit opt-in live smoke test. Creates only its own named/marked Figma frame.
import fs from "node:fs";
import {fileURLToPath} from "node:url";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StdioClientTransport} from "@modelcontextprotocol/sdk/client/stdio.js";

const dataDir = new URL("../bridge-local/data/", import.meta.url);
const ledgerPath = new URL("mcp-live-test.json", dataDir);
fs.mkdirSync(dataDir, {recursive: true});
let ledger = fs.existsSync(ledgerPath) ? JSON.parse(fs.readFileSync(ledgerPath, "utf8")) : {};
const client = new Client({name: "figtoblox-live-test", version: "1.0.0"});
async function call(name, args) {
  const result = await client.callTool({name, arguments: args}, undefined, {timeout: 240000});
  if (result.isError) throw new Error(result.content.map(item => item.text || "").join("\n"));
  if (result.content[0].type === "image") return result.content[0];
  return JSON.parse(result.content[0].text);
}
function save() { fs.writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2)); }

try {
  await client.connect(new StdioClientTransport({command: process.execPath, args: [fileURLToPath(new URL("server.mjs", import.meta.url))], stderr: "pipe"}));
  const phase = process.argv[2] || "inspect";
  if (phase === "inspect") {
    console.log(JSON.stringify(await call("figtoblox_status", {probeFigma: true}), null, 2));
  } else if (phase === "prepare") {
    const documentKey = process.argv[3];
    if (!documentKey) throw new Error("prepare requires the exact documentKey verified by inspect");
    const created = await call("figtoblox_execute_figma", {documentKey, code: `
      const existing = figma.currentPage.children.find(n => n.name === 'FigtoBlox_MCP_Test' && n.getPluginData('figtoblox_mcp_test') === '1');
      if (existing) return {nodeId: existing.id, reused: true, children: existing.children.map(n => ({id: n.id, name: n.name}))};
      const fonts = await figma.listAvailableFontsAsync();
      const regular = fonts.find(f => f.fontName.family === 'Inter' && f.fontName.style === 'Regular');
      const bold = fonts.find(f => f.fontName.family === 'Inter' && f.fontName.style === 'Bold');
      if (!regular || !bold) throw new Error('Inter Regular/Bold required for this fixture');
      await figma.loadFontAsync(regular.fontName); await figma.loadFontAsync(bold.fontName);
      const frame = figma.createFrame(); frame.name = 'FigtoBlox_MCP_Test'; frame.setPluginData('figtoblox_mcp_test', '1');
      frame.resize(360, 220); frame.cornerRadius = 18;
      const peers = figma.currentPage.children.filter(n => n !== frame && 'x' in n);
      frame.x = peers.length ? Math.max(...peers.map(n => n.x + n.width)) + 200 : 0; frame.y = 0;
      frame.fills = [{type: 'SOLID', color: {r: 0.06, g: 0.1, b: 0.18}}];
      function label(parent, name, text, x, y, width, size, font) {
        const n = figma.createText(); n.name = name; n.fontName = font; n.fontSize = size; n.characters = text;
        n.fills = [{type: 'SOLID', color: {r: 1, g: 1, b: 1}}]; n.resize(width, size + 12);
        parent.appendChild(n); n.x = x; n.y = y; return n;
      }
      const title = label(frame, 'Title', 'Figma → Roblox MCP', 24, 24, 312, 24, bold.fontName);
      label(frame, 'Status', 'Local connector · revision 1', 24, 72, 312, 16, regular.fontName);
      const button = figma.createFrame(); button.name = 'Continue_button'; button.resize(312, 56); button.cornerRadius = 12;
      button.fills = [{type: 'SOLID', color: {r: 0.1, g: 0.42, b: 0.95}}]; frame.appendChild(button); button.x = 24; button.y = 136;
      const text = label(button, 'Label', 'CONTINUE', 0, 12, 312, 20, bold.fontName); text.textAlignHorizontal = 'CENTER';
      return {nodeId: frame.id, titleId: title.id, reused: false, children: frame.children.map(n => ({id: n.id, name: n.name}))};
    `});
    ledger = {documentKey, ...created, createdAt: new Date().toISOString()}; save();
    console.log(JSON.stringify(ledger, null, 2));
  } else {
    if (!ledger.nodeId || !ledger.documentKey) throw new Error("Run prepare first");
    const node = {documentKey: ledger.documentKey, nodeId: ledger.nodeId};
    if (phase === "preview") {
      const result = await call("figtoblox_preview", node);
      fs.writeFileSync(new URL("mcp-live-preview.json", dataDir), JSON.stringify(result, null, 2));
      console.log(JSON.stringify({stats: result.stats, warnings: result.warnings, root: result.blueprint.root.name}, null, 2));
    } else if (phase === "capture") {
      const image = await call("figtoblox_capture_figma", node);
      const output = new URL("mcp-live-figma.png", dataDir);
      fs.writeFileSync(output, Buffer.from(image.data, "base64"));
      console.log(fileURLToPath(output));
    } else if (phase === "send") {
      const receiverId = process.argv[3];
      if (!receiverId) throw new Error("send requires a verified Studio receiverId");
      const sent = await call("figtoblox_send_to_roblox", {...node, receiverId, uploadImages: false, code: "MCPTEST"});
      ledger.sent = sent; save(); console.log(JSON.stringify(sent, null, 2));
    } else if (phase === "receipt") {
      if (!ledger.sent) throw new Error("Run send first");
      const receipt = await call("figtoblox_transfer_status", {transferId: ledger.sent.transferId, seq: ledger.sent.seq});
      ledger.receipt = receipt; save(); console.log(JSON.stringify(receipt, null, 2));
    } else if (phase === "update") {
      const result = await call("figtoblox_execute_figma", {documentKey: ledger.documentKey, code: `
        const frame = await figma.getNodeByIdAsync(${JSON.stringify(ledger.nodeId)});
        if (!frame || frame.getPluginData('figtoblox_mcp_test') !== '1') throw new Error('Test ownership mismatch');
        const label = frame.children.find(n => n.name === 'Status' && n.type === 'TEXT');
        if (!label) throw new Error('Test label missing');
        for (const part of label.getStyledTextSegments(['fontName'])) await figma.loadFontAsync(part.fontName);
        label.characters = 'Local connector · revision 2';
        return {nodeId: frame.id, updatedLabelId: label.id, text: label.characters};
      `});
      ledger.updated = result; save(); console.log(JSON.stringify(result, null, 2));
    } else { throw new Error("Unknown live test phase: " + phase); }
  }
} finally { await client.close(); }
