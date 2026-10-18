import { spawn } from 'node:child_process';

const MCP_SCRIPT = 'C:/Users/Administrator/.codex/tools/figma-console-mcp/node_modules/figma-console-mcp/dist/local.js';
const child = spawn(process.execPath, [MCP_SCRIPT], { stdio: ['pipe', 'pipe', 'pipe'] });

child.stdout.on('data', (d) => {
  const s = d.toString();
  if (s.includes('"id":2')) {
    console.log(s.trim());
    child.kill();
    process.exit(0);
  }
});

child.stdin.write(JSON.stringify({
  jsonrpc: '2.0', id: 1, method: 'initialize',
  params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'check', version: '1.0' } }
}) + '\n');

setTimeout(() => {
  child.stdin.write(JSON.stringify({
    jsonrpc: '2.0', id: 2, method: 'tools/call',
    params: { name: 'figma_get_status', arguments: { probe: true } }
  }) + '\n');
}, 3500);

setTimeout(() => {
  console.log('Timeout');
  child.kill();
  process.exit(0);
}, 6000);
