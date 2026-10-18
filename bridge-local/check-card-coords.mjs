const code = `
  const card = await figma.getNodeByIdAsync('14:17820');
  const tort = card ? card.children.find(c => c.name === 'Tortoise') : null;
  const preview = tort && tort.children ? tort.children[0] : null;
  return {
    card: card ? {
      w: card.width, h: card.height,
      paddingTop: card.paddingTop, paddingBottom: card.paddingBottom,
      itemSpacing: card.itemSpacing,
      primaryAxisAlignItems: card.primaryAxisAlignItems,
      children: card.children.filter(c => c.layoutPositioning !== 'ABSOLUTE' || c.name === 'Artwork well' || c.name === 'Title and rarity deck').map(c => ({
        id: c.id, name: c.name, type: c.type,
        x: Math.round(c.x), y: Math.round(c.y), w: Math.round(c.width), h: Math.round(c.height),
        layoutPositioning: c.layoutPositioning,
        layoutSizingVertical: c.layoutSizingVertical,
        primaryAxisAlignItems: c.primaryAxisAlignItems,
        counterAxisAlignItems: c.counterAxisAlignItems,
        fills: c.fills && c.fills[0] && c.fills[0].color ? c.fills[0].color : undefined,
        strokes: c.strokes && c.strokes[0] && c.strokes[0].color ? c.strokes[0].color : undefined
      }))
    } : null,
    previewKids: preview && preview.children ? preview.children.map(k => ({
      id: k.id, name: k.name, type: k.type, x: Math.round(k.x), y: Math.round(k.y), w: Math.round(k.width), h: Math.round(k.height),
      visible: k.visible, chars: k.type === 'TEXT' ? k.characters : undefined
    })) : null
  };
`;

const res = await fetch('http://localhost:8790/api/figma-exec', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ code, timeoutMs: 25000 })
});
const data = await res.json();
console.log(JSON.stringify(data, null, 2));
