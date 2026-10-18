import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { CLEAN_HIERARCHY_RESTYLE_SCRIPT } from './clean-hierarchy-restyle-script.mjs';

const MCP_SCRIPT = 'C:/Users/Administrator/.codex/tools/figma-console-mcp/node_modules/figma-console-mcp/dist/local.js';
const ARTIFACT_DIR = 'C:/Users/Administrator/.gemini/antigravity/brain/7196744f-04b8-46db-9f94-7dfee07a12b6';
const FILE_KEY = 'gkT5hX8kXC0C0XgQ3p0x5G';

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
      clientInfo: { name: 'antigravity-bridge-runner', version: '1.0.0' }
    });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');

    // Wait 3.5s for Figma Desktop Bridge plugin to auto-connect to this server's WS port
    for (let attempt = 1; attempt <= 6; attempt++) {
      await new Promise(r => setTimeout(r, 1500));
      const status = await callTool('figma_get_status', { probe: true });
      const activePort = status?.transport?.websocket?.activePort || status?.activePort;
      const connected = status?.probe?.ok || status?.connected || Boolean(activePort);
      console.log(`[Attempt ${attempt}] status connected=${connected} activePort=${activePort}`);
      if (connected) break;
    }

    // Strip the 4 exportAsync calls from the end of CLEAN_HIERARCHY_RESTYLE_SCRIPT so mutation runs fast
    const mutationOnlyCode = CLEAN_HIERARCHY_RESTYLE_SCRIPT.replace(
      /await new Promise\(r => setTimeout\(r, 350\)\);[\s\S]*$/,
      'return { ok: true, mutatedCount: mutated.length };'
    );

    console.log('Executing Clean Hierarchy mutation...');
    const mutRes = await callTool('figma_execute', {
      fileKey: FILE_KEY,
      code: mutationOnlyCode,
      timeout: 30000
    });
    console.log('Mutation result:', JSON.stringify(mutRes).slice(0, 400));

    const exportsToRun = [
      { id: '14:12507', file: 'daily-rewards-clean-v3.png' },
      { id: '14:14574', file: 'raceprep-clean-v3.png' },
      { id: '14:12099', file: 'tasks-clean-v3.png' },
      { id: '14:10454', file: 'merger-clean-v3.png' },
      { id: '14:5166',  file: 'store-clean-v3.png' }
    ];

    for (const item of exportsToRun) {
      const expRes = await callTool('figma_execute', {
        fileKey: FILE_KEY,
        code: `
          const node = await figma.getNodeByIdAsync('${item.id}');
          if (!node) return { ok: false };
          const bytes = await node.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 1 } });
          return { ok: true, b64: figma.base64Encode(bytes) };
        `,
        timeout: 25000
      });
      const b64 = expRes?.result?.b64 || expRes?.b64;
      if (b64) {
        fs.writeFileSync(`${ARTIFACT_DIR}/${item.file}`, Buffer.from(b64, 'base64'));
        console.log(`Saved ${item.file} (${b64.length} base64 chars)`);
      } else {
        console.log(`Failed export for ${item.id}:`, JSON.stringify(expRes).slice(0, 250));
      }
    }
  } catch (err) {
    console.error('Error:', err);
  } finally {
    child.kill();
    process.exit(0);
  }
})();
