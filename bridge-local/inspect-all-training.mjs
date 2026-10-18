const code = `
  const IDS = [
    '14:17795', '14:17914', '14:18033', '14:18152', '14:18271',
    '14:18390', '14:18454', '14:18519', '14:18584', '14:18649'
  ];
  const out = [];
  for (const id of IDS) {
    const f = await figma.getNodeByIdAsync(id);
    if (!f) continue;
    const modal = f.children.find(c => c.name === 'BubblyModalRoot');
    const shell = modal ? modal.children.find(c => c.name === 'ModalShell') : null;
    const body = shell ? shell.children.find(c => c.name === 'TrainingBody') : null;
    const choose = body ? body.children.find(c => c.name === 'ChooseTurtle') : null;
    const chooseSc = choose ? choose.children.find(c => c.name === 'ScrollContent') : null;
    out.push({
      id: f.id,
      name: f.name,
      w: f.width,
      h: f.height,
      modalW: modal ? modal.width : null,
      modalH: modal ? modal.height : null,
      bodyLayout: body ? body.layoutMode : null,
      bodyKids: body ? body.children.map(c => ({ id: c.id, name: c.name, type: c.type, w: c.width, h: c.height })) : null,
      chooseScKids: chooseSc ? chooseSc.children.map(c => ({
        id: c.id, name: c.name, type: c.type, w: c.width, h: c.height,
        kids: c.children ? c.children.map(k => ({ id: k.id, name: k.name, type: k.type, w: k.width, h: k.height })) : undefined
      })) : null
    });
  }
  return out;
`;

const res = await fetch('http://localhost:8790/api/figma-exec', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ code, timeoutMs: 15000 })
});
const data = await res.json();
console.log(JSON.stringify(data, null, 2));
