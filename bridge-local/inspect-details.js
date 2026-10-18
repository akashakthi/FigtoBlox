return (async () => {
  const page2 = figma.root.children.find(p => p.id === '14:12505');
  const rewardFrames = page2 ? page2.children.filter(n => n.name.startsWith('Rewards /')).map(n => ({ id: n.id, name: n.name, w: Math.round(n.width), h: Math.round(n.height) })) : [];

  function dump(node, depth = 0, maxDepth = 6) {
    if (!node || depth > maxDepth) return null;
    const out = {
      id: node.id,
      name: node.name,
      type: node.type,
      w: Math.round(node.width || 0),
      h: Math.round(node.height || 0),
      layoutMode: node.layoutMode || 'NONE',
      layoutSizingHorizontal: node.layoutSizingHorizontal,
      layoutSizingVertical: node.layoutSizingVertical,
      itemSpacing: node.itemSpacing,
      paddingTop: node.paddingTop,
      paddingBottom: node.paddingBottom,
      paddingLeft: node.paddingLeft,
      paddingRight: node.paddingRight
    };
    if (node.type === 'TEXT') out.chars = node.characters;
    if ('children' in node && node.children && depth < maxDepth) {
      out.children = node.children.map(c => dump(c, depth + 1, maxDepth));
    }
    return out;
  }

  const stageScroll = await figma.getNodeByIdAsync('14:14594');
  const teamScroll = await figma.getNodeByIdAsync('14:14615');
  const stageRowSet = await figma.getNodeByIdAsync('8:623');
  const teamSlotSet = await figma.getNodeByIdAsync('8:627');
  const rarityBadgeCommon = await figma.getNodeByIdAsync('8:421');
  const rarityBadgeUncommon = await figma.getNodeByIdAsync('8:423');
  const rarityBadgeRare = await figma.getNodeByIdAsync('8:425');
  const rarityBadgeEpic = await figma.getNodeByIdAsync('8:427');
  const rarityBadgeLeg = await figma.getNodeByIdAsync('8:429');

  return {
    rewardFrames,
    stageScroll: dump(stageScroll, 0, 4),
    teamScroll: dump(teamScroll, 0, 4),
    stageRowSet: dump(stageRowSet, 0, 4),
    teamSlotSet: dump(teamSlotSet, 0, 4),
    rarityBadges: [rarityBadgeCommon, rarityBadgeUncommon, rarityBadgeRare, rarityBadgeEpic, rarityBadgeLeg].map(b => b ? { id: b.id, name: b.name, w: b.width, h: b.height } : null)
  };
})()
