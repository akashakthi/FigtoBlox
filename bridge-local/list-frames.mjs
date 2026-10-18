const code = `
  const page = figma.currentPage;
  return page.children.map(c => ({
    id: c.id, name: c.name, type: c.type,
    x: Math.round(c.x), y: Math.round(c.y),
    w: Math.round(c.width), h: Math.round(c.height)
  }));
`;
const res = await fetch('http://localhost:8790/api/figma-exec', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ code, timeoutMs: 12000 })
});
const data = await res.json();
console.log(JSON.stringify(data, null, 2));
