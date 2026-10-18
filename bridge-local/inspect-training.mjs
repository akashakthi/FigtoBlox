const code = `
  const page2 = figma.currentPage;
  const trainingFrames = page2.children.filter(n => n.name.includes('Training'));
  function dump(n, d=0, maxD=4) {
    if (!n || d > maxD) return null;
    return {
      id: n.id, name: n.name, type: n.type,
      x: Math.round(n.x), y: Math.round(n.y), w: Math.round(n.width), h: Math.round(n.height),
      layoutMode: n.layoutMode,
      layoutPositioning: n.layoutPositioning,
      primaryAxisAlignItems: n.primaryAxisAlignItems,
      counterAxisAlignItems: n.counterAxisAlignItems,
      itemSpacing: n.itemSpacing,
      paddingTop: n.paddingTop,
      paddingBottom: n.paddingBottom,
      fills: n.fills && n.fills[0] && n.fills[0].color ? n.fills[0].color : undefined,
      chars: n.type === 'TEXT' ? n.characters : undefined,
      children: n.children ? n.children.map(c => dump(c, d+1, maxD)).filter(Boolean) : undefined
    };
  }
  const c8473 = await figma.getNodeByIdAsync('8:473');
  const chooseScroll = await figma.getNodeByIdAsync('14:17815');
  const progScroll = await figma.getNodeByIdAsync('14:17817');
  return {
    trainingList: trainingFrames.map(f => ({ id: f.id, name: f.name, w: f.width, h: f.height })),
    card8473: c8473 ? dump(c8473, 0, 2) : null,
    chooseScroll: chooseScroll ? dump(chooseScroll, 0, 3) : null,
    progScroll: progScroll ? dump(progScroll, 0, 3) : null
  };
`;

const res = await fetch('http://localhost:8790/api/figma-exec', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ code, timeoutMs: 12000 })
});
const data = await res.json();
console.log(JSON.stringify(data, null, 2));
