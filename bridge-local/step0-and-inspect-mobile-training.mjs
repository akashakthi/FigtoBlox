const code = `
  const rgb = (hex) => {
    const h = hex.replace('#', '');
    return {
      r: parseInt(h.slice(0, 2), 16) / 255,
      g: parseInt(h.slice(2, 4), 16) / 255,
      b: parseInt(h.slice(4, 6), 16) / 255
    };
  };
  const solid = (hex, opacity = 1) => ({ type: 'SOLID', color: rgb(hex), opacity });
  const vGrad = (stops) => ({
    type: 'GRADIENT_LINEAR',
    gradientTransform: [[0, 1, 0], [-1, 0, 1]],
    gradientStops: stops.map(([pos, hex, opacity = 1]) => ({
      position: pos,
      color: { ...rgb(hex), a: opacity }
    }))
  });
  const DARK_OUTLINE = '#142E47';

  function setTextStyle(node, fillHex = '#FFFFFF', strokeHex = DARK_OUTLINE, strokeW = 1.5, dropShadow = true) {
    if (!node || node.type !== 'TEXT') return;
    try {
      node.fills = [solid(fillHex)];
      if (strokeHex && strokeW > 0) {
        node.strokes = [solid(strokeHex)];
        node.strokeWeight = strokeW;
        try { node.strokeAlign = 'OUTSIDE'; } catch {}
      } else {
        node.strokes = [];
      }
      node.effects = dropShadow
        ? [{
            type: 'DROP_SHADOW',
            color: { ...rgb(DARK_OUTLINE), a: 0.55 },
            offset: { x: 0, y: 1.5 },
            radius: 0,
            spread: 0,
            visible: true,
            blendMode: 'NORMAL'
          }]
        : [];
    } catch {}
  }

  // 1. Hide stray "0" text inside TR/Preview/* components (8:471)
  const previewSet = await figma.getNodeByIdAsync('8:471');
  let hiddenZeros = 0;
  if (previewSet && 'children' in previewSet) {
    for (const comp of previewSet.children) {
      if ('children' in comp) {
        for (const ch of comp.findAll(n => n.type === 'TEXT')) {
          ch.visible = false;
          hiddenZeros++;
        }
      }
    }
  }

  // 2. Copy white "X" Close icon image fill from 14:12507 onto master 8:309
  const dailyFrame = await figma.getNodeByIdAsync('14:12507');
  let closeImageFills = null;
  if (dailyFrame) {
    const dHeader = dailyFrame.findOne(n => n.name === 'Header');
    if (dHeader) {
      for (const ch of dHeader.findAll(n => n.fills && n.fills.length > 0 && n.fills[0].type === 'IMAGE')) {
        closeImageFills = ch.fills;
        break;
      }
    }
  }
  const closeMaster = await figma.getNodeByIdAsync('8:309');
  if (closeMaster && closeImageFills) {
    closeMaster.fills = closeImageFills;
  }

  // 3. Fix TR/Card/TurtleBase (8:473..8:477) & TR/Card/TurtleCompact (14:23463..14:23495)
  // Center Tortoise in Artwork well (slightly lower, below tier pips) and place Name + Rarity + Stats inside Title and rarity deck with high-contrast text!
  const RARITY_CFG = {
    Common:    { tbId: '8:473', tcId: '14:23463', statsHex: '#FFFFFF', badgeStops: [[0, '#63D8FF'], [1, '#1E90FF']], badgeStroke: '#B8F2FF' },
    Uncommon:  { tbId: '8:474', tcId: '14:23471', statsHex: '#FFFFFF', badgeStops: [[0, '#88FF2E'], [1, '#18A828']], badgeStroke: '#DCFF9E' },
    Rare:      { tbId: '8:475', tcId: '14:23479', statsHex: '#FFFFFF', badgeStops: [[0, '#63B8FF'], [1, '#1968E6']], badgeStroke: '#B8E2FF' },
    Epic:      { tbId: '8:476', tcId: '14:23487', statsHex: '#FFFFFF', badgeStops: [[0, '#E580FF'], [1, '#8C1EE0']], badgeStroke: '#F5C2FF' },
    Legendary: { tbId: '8:477', tcId: '14:23495', statsHex: '#FFF6B8', badgeStops: [[0, '#FFE84D'], [1, '#E67E00']], badgeStroke: '#FFFFCC' }
  };

  for (const [rKey, cfg] of Object.entries(RARITY_CFG)) {
    const tbComp = await figma.getNodeByIdAsync(cfg.tbId);
    if (tbComp) {
      tbComp.resize(176, 186);
      tbComp.paddingTop = 16;
      tbComp.paddingBottom = 10;
      tbComp.paddingLeft = 10;
      tbComp.paddingRight = 10;
      tbComp.itemSpacing = 4;
      tbComp.primaryAxisAlignItems = 'MAX';
      tbComp.counterAxisAlignItems = 'CENTER';

      for (const ch of tbComp.children) {
        if (ch.name === 'Inset enamel') {
          ch.x = 4; ch.y = 4; ch.resize(168, 178);
          ch.constraints = { horizontal: 'STRETCH', vertical: 'STRETCH' };
        } else if (ch.name === 'Inner light lip') {
          ch.x = 7; ch.y = 7; ch.resize(162, 1);
          ch.constraints = { horizontal: 'STRETCH', vertical: 'MIN' };
        } else if (ch.name === 'Artwork well') {
          ch.x = 9; ch.y = 14; ch.resize(158, 92);
          ch.constraints = { horizontal: 'STRETCH', vertical: 'STRETCH' };
        } else if (ch.name === 'Rarity aura') {
          ch.x = 31; ch.y = 18; ch.resize(114, 84);
          ch.constraints = { horizontal: 'CENTER', vertical: 'MIN' };
        } else if (ch.name === 'Aura orbit') {
          ch.x = 37; ch.y = 22; ch.resize(102, 76);
          ch.constraints = { horizontal: 'CENTER', vertical: 'MIN' };
        } else if (ch.name === 'Inner orbit') {
          ch.x = 45; ch.y = 28; ch.resize(86, 64);
          ch.constraints = { horizontal: 'CENTER', vertical: 'MIN' };
        } else if (ch.name === 'Ground glow') {
          ch.x = 42; ch.y = 92; ch.resize(92, 10);
          ch.constraints = { horizontal: 'CENTER', vertical: 'MIN' };
        } else if (ch.name === 'Title and rarity deck') {
          ch.x = 9; ch.y = 110; ch.resize(158, 68);
          ch.constraints = { horizontal: 'STRETCH', vertical: 'MAX' };
        } else if (ch.name === 'Deck highlight') {
          ch.x = 16; ch.y = 110; ch.resize(144, 1);
          ch.constraints = { horizontal: 'STRETCH', vertical: 'MAX' };
        } else if (ch.name === 'Golden foot') {
          ch.y = 167;
          ch.constraints = { horizontal: ch.x < 88 ? 'MIN' : 'MAX', vertical: 'MAX' };
        }
      }

      const tortNode = tbComp.children.find(c => c.name === 'Tortoise');
      const nameNode = tbComp.children.find(c => c.name === 'Name');
      const badgeNode = tbComp.children.find(c => c.name.toLowerCase() === rKey.toLowerCase());
      const statsNode = tbComp.children.find(c => c.name === 'Stats');

      if (tortNode) {
        tortNode.primaryAxisAlignItems = 'CENTER';
        tortNode.counterAxisAlignItems = 'CENTER';
        tortNode.paddingTop = 6;
        try {
          tortNode.layoutSizingHorizontal = 'FILL';
          tortNode.layoutSizingVertical = 'FILL';
        } catch {}
      }
      if (nameNode) {
        setTextStyle(nameNode, '#FFFFFF', DARK_OUTLINE, 1.8, true);
        try { nameNode.layoutSizingHorizontal = 'FILL'; } catch {}
      }
      if (badgeNode) {
        badgeNode.fills = [vGrad(cfg.badgeStops)];
        badgeNode.strokes = [solid(cfg.badgeStroke)];
        badgeNode.strokeWeight = 1.5;
        badgeNode.cornerRadius = 8;
        try { badgeNode.layoutSizingHorizontal = 'FILL'; } catch {}
        for (const bc of badgeNode.children || []) {
          if (bc.type === 'TEXT') setTextStyle(bc, '#FFFFFF', DARK_OUTLINE, 1.6, true);
        }
      }
      if (statsNode) {
        setTextStyle(statsNode, cfg.statsHex, DARK_OUTLINE, 1.6, true);
        try { statsNode.layoutSizingHorizontal = 'FILL'; } catch {}
      }
    }

    const tcComp = await figma.getNodeByIdAsync(cfg.tcId);
    if (tcComp) {
      const tortNode = tcComp.children.find(c => c.name === 'Tortoise');
      const nameNode = tcComp.children.find(c => c.name === 'Name');
      const badgeNode = tcComp.children.find(c => c.name.toLowerCase() === rKey.toLowerCase());
      const statsNode = tcComp.children.find(c => c.name === 'Stats');
      if (tortNode) {
        tortNode.primaryAxisAlignItems = 'CENTER';
        tortNode.counterAxisAlignItems = 'CENTER';
        try {
          tortNode.layoutSizingHorizontal = 'FILL';
          tortNode.layoutSizingVertical = 'FILL';
        } catch {}
      }
      if (nameNode) setTextStyle(nameNode, '#FFFFFF', DARK_OUTLINE, 1.6, true);
      if (badgeNode) {
        badgeNode.fills = [vGrad(cfg.badgeStops)];
        badgeNode.strokes = [solid(cfg.badgeStroke)];
        badgeNode.strokeWeight = 1.5;
        badgeNode.cornerRadius = 7;
        for (const bc of badgeNode.children || []) {
          if (bc.type === 'TEXT') setTextStyle(bc, '#FFFFFF', DARK_OUTLINE, 1.5, true);
        }
      }
      if (statsNode) setTextStyle(statsNode, cfg.statsHex, DARK_OUTLINE, 1.5, true);
    }
  }

  // 4. Inspect mobile Training frames (14:18390 and 14:18584)
  function dump(n, d = 0, maxD = 4) {
    if (!n || d > maxD) return null;
    return {
      id: n.id, name: n.name, type: n.type,
      w: Math.round(n.width), h: Math.round(n.height),
      layoutMode: n.layoutMode,
      chars: n.type === 'TEXT' ? n.characters : undefined,
      children: n.children ? n.children.map(c => dump(c, d + 1, maxD)).filter(Boolean) : undefined
    };
  }
  const mLand = await figma.getNodeByIdAsync('14:18390');
  const mPort = await figma.getNodeByIdAsync('14:18584');
  return {
    ok: true,
    hiddenZeros,
    hasCloseImage: Boolean(closeImageFills),
    mLand: dump(mLand, 0, 5),
    mPort: dump(mPort, 0, 5)
  };
`;

const res = await fetch('http://localhost:8790/api/figma-exec', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ code, timeoutMs: 25000 })
});
const data = await res.json();
console.log(JSON.stringify(data, null, 2));
