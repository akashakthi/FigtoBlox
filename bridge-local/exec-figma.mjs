import { spawn } from 'node:child_process';
import fs from 'node:fs';

const MCP_SCRIPT = 'C:/Users/Administrator/.codex/tools/figma-console-mcp/node_modules/figma-console-mcp/dist/local.js';
const FILE_KEY = 'gkT5hX8kXC0C0XgQ3p0x5G';

const codeFile = process.argv[2];
const outFile = process.argv[3];

if (!codeFile) {
  console.error('Usage: node exec-figma.mjs <codeFile> [outFile]');
  process.exit(1);
}

const code = fs.readFileSync(codeFile, 'utf8');

const child = spawn(process.execPath, [MCP_SCRIPT], {
  stdio: ['pipe', 'pipe', 'pipe']
});

let buffer = '';
const pending = new Map();
let nextId = 1;

child.stdout.on('data', (chunk) => {
  buffer += chunk.toString('utf8');
  let idx;
  while ((idx = buffer.indexOf('\n')) >= 0) {
    const line = buffer.slice(0, idx).trim();
    buffer = buffer.slice(idx + 1);
    if (!line) continue;
    try {
      const msg = JSON.parse(line);
      if (msg.id && pending.has(msg.id)) {
        const { resolve, reject } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) reject(new Error(JSON.stringify(msg.error)));
        else resolve(msg.result);
      }
    } catch {
      // ignore non-json lines
    }
  }
});

function rpc(method, params = {}) {
  const id = nextId++;
  return new Promise((resolve, reject) => {
    pending.set(id, { resolve, reject });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
  });
}

async function callTool(name, args) {
  const res = await rpc('tools/call', { name, arguments: args });
  const text = res?.content?.find(c => c.type === 'text')?.text || '';
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

(async () => {
  try {
    await rpc('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'antigravity-exec-figma', version: '1.0.0' }
    });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');

    for (let attempt = 1; attempt <= 6; attempt++) {
      await new Promise(r => setTimeout(r, 1200));
      const status = await callTool('figma_get_status', { probe: true });
      const activePort = status?.transport?.websocket?.activePort || status?.activePort;
      const connected = status?.probe?.ok || status?.connected || Boolean(activePort);
      if (connected) break;
    }

    const res = await callTool('figma_execute', {
      fileKey: FILE_KEY,
      code,
      timeout: 30000
    });

    const data = res?.result !== undefined ? res.result : res;
    if (outFile) {
      fs.writeFileSync(outFile, JSON.stringify(data, null, 2), 'utf8');
      console.log(`Saved result to ${outFile}`);
    } else {
      console.log(JSON.stringify(data, null, 2));
    }
  } catch (err) {
    console.error('Error:', err);
  } finally {
    child.kill();
    process.exit(0);
  }
})();
