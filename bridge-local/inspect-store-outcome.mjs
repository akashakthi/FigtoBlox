import { spawn } from 'node:child_process';
import fs from 'node:fs';

const child = spawn(process.execPath, ['C:/Users/Administrator/.codex/tools/figma-console-mcp/node_modules/figma-console-mcp/dist/local.js'], { stdio: ['pipe', 'pipe', 'pipe'] });
let buf = '';
const pend = new Map();
let id = 1;

child.stdout.on('data', c => {
  buf += c.toString();
  let i;
  while ((i = buf.indexOf('\n')) >= 0) {
    const l = buf.slice(0, i).trim();
    buf = buf.slice(i + 1);
    try {
      const m = JSON.parse(l);
      if (m.id && pend.has(m.id)) {
        pend.get(m.id)(m.result);
        pend.delete(m.id);
      }
    } catch {}
  }
});

const rpc = (method, params = {}) => new Promise(r => {
  const k = id++;
  pend.set(k, r);
  child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id: k, method, params }) + '\n');
});

const call = async (name, args) => {
  const r = await rpc('tools/call', { name, arguments: args });
  return JSON.parse(r.content[0].text);
};

(async () => {
  await rpc('initialize', { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 'inspect2', version: '1.0' } });
  await new Promise(r => setTimeout(r, 2500));
  const res = await call('figma_execute', {
    fileKey: 'gkT5hX8kXC0C0XgQ3p0x5G',
    code: `
      await figma.loadAllPagesAsync();
      function dumpTree(n, d = 0, maxD = 5) {
        if (!n || d > maxD) return null;
        return {
          id: n.id,
          name: n.name,
          type: n.type,
          x: Math.round(n.x || 0),
          y: Math.round(n.y || 0),
          w: Math.round(n.width || 0),
          h: Math.round(n.height || 0),
          layoutMode: n.layoutMode,
          chars: n.type === 'TEXT' ? n.characters : undefined,
          children: n.children ? n.children.map(c => dumpTree(c, d + 1, maxD)) : undefined
        };
      }
      const p2 = figma.root.children.find(p => p.name === '02 Screens & Responsive QA');
      const raceFrames = p2.children.filter(n => n.name.startsWith('RacePrep')).map(f => dumpTree(f, 0, 5));
      const soKids = [];
      for (const cid of ['8:515', '8:516', '8:517', '8:518', '8:519']) {
        const c = await figma.getNodeByIdAsync(cid);
        if (c) soKids.push(dumpTree(c, 0, 2));
      }
      return { raceFrames, soKids };
    `
  });
  fs.writeFileSync('bridge-local/data/raceprep-all-responsive.json', JSON.stringify(res.result, null, 2), 'utf8');
  console.log('Saved raceprep-all-responsive.json');
  child.kill();
  process.exit(0);
})();
