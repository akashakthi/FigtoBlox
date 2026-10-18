import { spawn } from 'node:child_process';
import fs from 'node:fs';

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
    } catch {}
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

const SHARED_HELPERS = `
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
  const rGrad = (stops) => ({
    type: 'GRADIENT_RADIAL',
    gradientTransform: [[0.5, 0, 0.25], [0, 0.5, 0.25]],
    gradientStops: stops.map(([pos, hex, opacity = 1]) => ({
      position: pos,
      color: { ...rgb(hex), a: opacity }
    }))
  });
  const DARK_OUTLINE = '#142E47';

  function setFlatBox(node, fillHex, strokeHex = '#C2DDF0', strokeW = 1.5, radius = null) {
    if (!node) return;
    try {
      node.fills = fillHex ? [solid(fillHex)] : [];
      node.strokes = strokeHex ? [solid(strokeHex)] : [];
      if (strokeHex) {
        node.strokeWeight = strokeW;
        try { node.strokeAlign = 'INSIDE'; } catch {}
      }
      if (radius !== null && 'cornerRadius' in node) {
        try { node.cornerRadius = radius; } catch {}
      }
      node.effects = [];
    } catch {}
  }

  function set3DButton(node, topHex, midHex, botHex, lipHex, strokeW = 2.2, radius = 12, lipHeight = 3) {
    if (!node) return;
    try {
      node.fills = [vGrad([[0, topHex], [0.5, midHex], [1, botHex]])];
      node.strokes = [solid(DARK_OUTLINE)];
      node.strokeWeight = strokeW;
      try { node.strokeAlign = 'INSIDE'; } catch {}
      if (radius !== null && 'cornerRadius' in node) {
        try { node.cornerRadius = radius; } catch {}
      }
      node.effects = [
        {
          type: 'DROP_SHADOW',
          color: { ...rgb(lipHex), a: 1 },
          offset: { x: 0, y: lipHeight },
          radius: 0,
          spread: 0,
          visible: true,
          blendMode: 'NORMAL'
        },
        {
          type: 'DROP_SHADOW',
          color: { ...rgb(DARK_OUTLINE), a: 0.32 },
          offset: { x: 0, y: lipHeight + 2 },
          radius: 4,
          spread: 0,
          visible: true,
          blendMode: 'NORMAL'
        }
      ];
    } catch {}
  }

  function setTextStyle(node, fillHex = '#FFFFFF', strokeHex = DARK_OUTLINE, strokeW = 1.5, dropShadow = false) {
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
            color: { ...rgb(DARK_OUTLINE), a: 0.5 },
            offset: { x: 0, y: 1.5 },
            radius: 0,
            spread: 0,
            visible: true,
            blendMode: 'NORMAL'
          }]
        : [];
    } catch {}
  }

  async function loadNodeFont(textNode) {
    if (!textNode || textNode.type !== 'TEXT') return;
    try {
      if (textNode.fontName && textNode.fontName !== figma.mixed) {
        await figma.loadFontAsync(textNode.fontName);
      }
    } catch {}
  }

  const RARITY_SHOWCASE = {
    Common: {
      soId: '8:515', tbId: '8:473', tcId: '14:23463', badgeCompId: '8:421',
      outerStops: [[0, '#5A7067'], [0.5, '#394943'], [1, '#1A2E27']],
      enamelStops: [[0, '#394943'], [1, '#142821']],
      wellHex: '#0D1917', auraHex: '#527A68', wellStroke: '#A0A99D', deckHex: '#0F221D', deckHighlight: '#A0A99D',
      badgeStops: [[0, '#F3F0DA'], [1, '#A0A99D']], badgeStroke: '#F3F0DA', statsHex: '#E2F2EC'
    },
    Uncommon: {
      soId: '8:516', tbId: '8:474', tcId: '14:23471', badgeCompId: '8:423',
      outerStops: [[0, '#34B853'], [0.5, '#1E7D36'], [1, '#0C3B18']],
      enamelStops: [[0, '#1E7D36'], [1, '#0C3B18']],
      wellHex: '#073423', auraHex: '#2CE070', wellStroke: '#72EF4D', deckHex: '#073423', deckHighlight: '#72EF4D',
      badgeStops: [[0, '#EBFFB9'], [1, '#72EF4D']], badgeStroke: '#EBFFB9', statsHex: '#D9FFE4'
    },
    Rare: {
      soId: '8:517', tbId: '8:475', tcId: '14:23479', badgeCompId: '8:425',
      outerStops: [[0, '#3685FA'], [0.5, '#1D63D8'], [1, '#0C2661']],
      enamelStops: [[0, '#1D63D8'], [1, '#0C2661']],
      wellHex: '#07224C', auraHex: '#2998F2', wellStroke: '#6FCDFF', deckHex: '#07224C', deckHighlight: '#6FCDFF',
      badgeStops: [[0, '#DDFBFF'], [1, '#6FCDFF']], badgeStroke: '#DDFBFF', statsHex: '#DDFBFF'
    },
    Epic: {
      soId: '8:518', tbId: '8:476', tcId: '14:23487', badgeCompId: '8:427',
      outerStops: [[0, '#B85CFF'], [0.5, '#9D39ED'], [1, '#3D155D']],
      enamelStops: [[0, '#9D39ED'], [1, '#3D155D']],
      wellHex: '#1F0A3D', auraHex: '#A842F8', wellStroke: '#E7A0FF', deckHex: '#250D49', deckHighlight: '#E7A0FF',
      badgeStops: [[0, '#FFE4FF'], [1, '#E7A0FF']], badgeStroke: '#FFE4FF', statsHex: '#F7D9FF'
    },
    Legendary: {
      soId: '8:519', tbId: '8:477', tcId: '14:23495', badgeCompId: '8:429',
      outerStops: [[0, '#FFBA38'], [0.5, '#F79721'], [1, '#5E2E0B']],
      enamelStops: [[0, '#F79721'], [1, '#5E2E0B']],
      wellHex: '#2B1306', auraHex: '#FFAE19', wellStroke: '#FFE27B', deckHex: '#331707', deckHighlight: '#FFE27B',
      badgeStops: [[0, '#FFFFD0'], [1, '#FFE27B']], badgeStroke: '#FFFFD0', statsHex: '#FFF5C0'
    }
  };

  function styleRarityBadge(badgeNode, cfg) {
    if (!badgeNode) return;
    try {
      badgeNode.fills = [vGrad(cfg.badgeStops)];
      badgeNode.strokes = [solid(cfg.badgeStroke)];
      badgeNode.strokeWeight = 1.5;
      try { badgeNode.strokeAlign = 'INSIDE'; } catch {}
      badgeNode.cornerRadius = 8;
      badgeNode.effects = [];
      if ('children' in badgeNode) {
        for (const c of badgeNode.children) {
          if (c.type === 'TEXT') setTextStyle(c, '#FFFFFF', DARK_OUTLINE, 1.5, false);
        }
      }
    } catch {}
  }
`;

// Step 0: Tune Master Components (TurtleBase 176x186, TurtleCompact, Close icon, hide stray "0" inside TurtlePreview)
const STEP0_MASTER_COMPONENTS = `
return (async () => {
  ${SHARED_HELPERS}

  // Hide any stray "0" text inside TR/Preview/* components (8:444..8:472)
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

  // Get Close icon image fill from Daily Rewards Close button (14:12507) so all RacePrep Close buttons get the exact white "X" icon!
  const dailyFrame = await figma.getNodeByIdAsync('14:12507');
  let closeImageFills = null;
  if (dailyFrame) {
    const dHeader = dailyFrame.findOne(n => n.name === 'Header');
    const dClose = dHeader?.findOne(n => n.name === 'Close' && n.type === 'INSTANCE');
    if (dClose && dClose.fills && dClose.fills.length > 0 && dClose.fills[0].type === 'IMAGE') {
      closeImageFills = dClose.fills;
    } else if (dClose && 'children' in dClose) {
      for (const ch of dClose.findAll(n => n.fills && n.fills.length > 0 && n.fills[0].type === 'IMAGE')) {
        closeImageFills = ch.fills;
        break;
      }
    }
  }
  // Apply to master Close component (8:309 or 8:180)
  const closeMaster = await figma.getNodeByIdAsync('8:309');
  if (closeMaster && closeImageFills) {
    closeMaster.fills = closeImageFills;
  }

  // Tune TR/Card/TurtleBase (8:473..8:477) so its base height is 186px and Title and rarity deck is 68px tall
  for (const [rKey, cfg] of Object.entries(RARITY_SHOWCASE)) {
    const tbComp = await figma.getNodeByIdAsync(cfg.tbId);
    if (tbComp) {
      tbComp.resize(176, 186);
      tbComp.paddingTop = 14;
      tbComp.paddingBottom = 8;
      tbComp.paddingLeft = 10;
      tbComp.paddingRight = 10;
      tbComp.itemSpacing = 3;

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
        tortNode.resize(156, 88);
        try {
          tortNode.layoutSizingHorizontal = 'FILL';
          tortNode.layoutSizingVertical = 'FILL';
        } catch {}
      }
      if (nameNode) {
        nameNode.resize(156, 15);
        try { nameNode.layoutSizingHorizontal = 'FILL'; } catch {}
      }
      if (badgeNode) {
        badgeNode.resize(148, 20);
        try { badgeNode.layoutSizingHorizontal = 'FILL'; } catch {}
      }
      if (statsNode) {
        statsNode.resize(156, 13);
        try { statsNode.layoutSizingHorizontal = 'FILL'; } catch {}
      }
    }
  }

  return { ok: true, hiddenZeros, hasCloseImage: Boolean(closeImageFills) };
})()
`;

function makeRaceFrameScript(frameId) {
  return `
return (async () => {
  ${SHARED_HELPERS}
  const SLOT_STYLES = [
    {
      outerStops: [[0, '#FFBA38'], [0.5, '#F79721'], [1, '#5E2E0B']],
      wellStops: [[0, '#6B350C'], [0.55, '#3D1B06'], [1, '#240E02']],
      wellStroke: '#FFE27B', titleHex: '#FFF59E', statsHex: '#FFE8A3',
      titleText: 'SLOT 1 · LAND'
    },
    {
      outerStops: [[0, '#B85CFF'], [0.5, '#9D39ED'], [1, '#3D155D']],
      wellStops: [[0, '#4F1882'], [0.55, '#2A0B4D'], [1, '#18052E']],
      wellStroke: '#E7A0FF', titleHex: '#F5D0FF', statsHex: '#EFC2FF',
      titleText: 'SLOT 2 · WATER'
    },
    {
      outerStops: [[0, '#3685FA'], [0.5, '#1D63D8'], [1, '#0C2661']],
      wellStops: [[0, '#14499E'], [0.55, '#092861'], [1, '#05173B']],
      wellStroke: '#6FCDFF', titleHex: '#B8F2FF', statsHex: '#BDEEFF',
      titleText: 'SLOT 3 · SEMI'
    }
  ];

  // Find Daily Rewards Close icon fills so we can apply the white "X" icon to RacePrep's Close button
  const dailyFrame = await figma.getNodeByIdAsync('14:12507');
  let closeImgFills = null;
  if (dailyFrame) {
    const dHeader = dailyFrame.findOne(n => n.name === 'Header');
    if (dHeader) {
      for (const ch of dHeader.findAll(n => n.fills && n.fills.length > 0 && n.fills[0].type === 'IMAGE')) {
        closeImgFills = ch.fills;
        break;
      }
    }
  }

  async function styleTeamSlotCard(slot, idx, slotW, slotH, isCompactLandscape = false, isPortraitMini = false) {
    if (!slot) return;
    const st = SLOT_STYLES[idx] || SLOT_STYLES[0];
    try {
      slot.resize(slotW, slotH);
      slot.layoutMode = 'VERTICAL';
      slot.primaryAxisAlignItems = 'SPACE_BETWEEN';
      slot.counterAxisAlignItems = 'CENTER';
      slot.paddingTop = isCompactLandscape ? 4 : 6;
      slot.paddingBottom = isCompactLandscape ? 4 : 6;
      slot.paddingLeft = isPortraitMini ? 5 : 8;
      slot.paddingRight = isPortraitMini ? 5 : 8;
      slot.itemSpacing = isCompactLandscape ? 1 : 2;
      try {
        slot.layoutSizingHorizontal = 'FILL';
        slot.layoutSizingVertical = 'FIXED';
      } catch {}

      slot.fills = [vGrad(st.outerStops)];
      slot.strokes = [solid(DARK_OUTLINE)];
      slot.strokeWeight = 2;
      try { slot.strokeAlign = 'INSIDE'; } catch {}
      slot.cornerRadius = isCompactLandscape ? 10 : 12;
      slot.effects = [
        {
          type: 'INNER_SHADOW',
          color: { ...rgb(st.wellStroke), a: 0.45 },
          offset: { x: 0, y: 1.5 },
          radius: 0,
          spread: 0,
          visible: true,
          blendMode: 'NORMAL'
        },
        {
          type: 'DROP_SHADOW',
          color: { ...rgb(DARK_OUTLINE), a: 0.25 },
          offset: { x: 0, y: 2 },
          radius: 4,
          spread: 0,
          visible: true,
          blendMode: 'NORMAL'
        }
      ];

      const titleNode = slot.children.find(c => c.name === 'Title' && c.type === 'TEXT');
      const descNode = slot.children.find(c => c.name === 'Description' && c.type === 'TEXT');
      const previewInst = slot.children.find(c => c.type === 'INSTANCE');
      const statsNode = slot.children.find(c => c.type === 'TEXT' && c !== titleNode && c !== descNode);

      if (titleNode) slot.appendChild(titleNode);
      if (previewInst) slot.appendChild(previewInst);
      if (descNode) slot.appendChild(descNode);
      if (statsNode) slot.appendChild(statsNode);

      const innerSlotW = Math.max(60, slotW - (isPortraitMini ? 10 : 16));
      const wellH = isCompactLandscape ? 28 : (isPortraitMini ? 44 : Math.max(46, slotH - 64));

      if (titleNode) {
        await loadNodeFont(titleNode);
        try {
          titleNode.characters = st.titleText;
          titleNode.fontSize = isPortraitMini ? 10 : (isCompactLandscape ? 10 : 11.5);
        } catch {}
        titleNode.textAlignHorizontal = 'CENTER';
        titleNode.resize(innerSlotW, isCompactLandscape ? 12 : 14);
        setTextStyle(titleNode, st.titleHex, DARK_OUTLINE, 1.4, false);
        try { titleNode.layoutSizingHorizontal = 'FILL'; } catch {}
      }

      if (previewInst) {
        previewInst.resize(innerSlotW, wellH);
        previewInst.fills = [vGrad(st.wellStops)];
        previewInst.strokes = [solid(st.wellStroke, 0.8)];
        previewInst.strokeWeight = 1.5;
        try { previewInst.strokeAlign = 'INSIDE'; } catch {}
        previewInst.cornerRadius = 8;
        try {
          previewInst.layoutSizingHorizontal = 'FILL';
          previewInst.layoutSizingVertical = 'FIXED';
        } catch {}
        const tp = previewInst.children?.[0];
        if (tp) {
          tp.resize(innerSlotW, wellH);
          try {
            tp.layoutSizingHorizontal = 'FILL';
            tp.layoutSizingVertical = 'FILL';
          } catch {}
          if ('children' in tp) {
            for (const z of tp.children) {
              if (z.type === 'TEXT') z.visible = false;
            }
          }
        }
      }

      if (descNode) {
        await loadNodeFont(descNode);
        try { descNode.fontSize = isPortraitMini ? 10 : (isCompactLandscape ? 10.5 : 12); } catch {}
        descNode.textAlignHorizontal = 'CENTER';
        descNode.resize(innerSlotW, isCompactLandscape ? 13 : 15);
        setTextStyle(descNode, '#FFFFFF', DARK_OUTLINE, 1.4, false);
        try {
          descNode.layoutSizingHorizontal = 'FILL';
          descNode.layoutSizingVertical = 'HUG';
        } catch {}
      }

      if (statsNode) {
        await loadNodeFont(statsNode);
        try { statsNode.fontSize = isPortraitMini ? 9.5 : (isCompactLandscape ? 9.5 : 11); } catch {}
        statsNode.textAlignHorizontal = 'CENTER';
        statsNode.resize(innerSlotW, isCompactLandscape ? 11 : 13);
        setTextStyle(statsNode, st.statsHex, DARK_OUTLINE, 1.2, false);
        try {
          statsNode.layoutSizingHorizontal = 'FILL';
          statsNode.layoutSizingVertical = 'HUG';
        } catch {}
      }
    } catch {}
  }

  async function styleStageCard(stageCard, cardW, cardH) {
    if (!stageCard) return;
    try {
      const nm = stageCard.name;
      const isSelected = nm.includes('1-4');
      const isBoss = nm.includes('Boss');
      const isLocked = nm.includes('2-1');

      stageCard.resize(cardW, cardH);
      stageCard.layoutMode = 'VERTICAL';
      stageCard.primaryAxisAlignItems = 'CENTER';
      stageCard.counterAxisAlignItems = 'MIN';
      stageCard.paddingTop = 7;
      stageCard.paddingBottom = 7;
      stageCard.paddingLeft = 12;
      stageCard.paddingRight = 12;
      stageCard.itemSpacing = 3;
      try {
        stageCard.layoutSizingHorizontal = 'FILL';
        stageCard.layoutSizingVertical = 'FIXED';
      } catch {}

      if (isSelected) {
        stageCard.fills = [vGrad([[0, '#FFF6B8'], [0.5, '#FFCC29'], [1, '#E08600']])];
        stageCard.strokes = [solid(DARK_OUTLINE)];
        stageCard.strokeWeight = 2.2;
        stageCard.cornerRadius = 12;
        stageCard.effects = [{
          type: 'INNER_SHADOW',
          color: { ...rgb('#FFFFE0'), a: 0.7 },
          offset: { x: 0, y: 2 },
          radius: 0,
          spread: 0,
          visible: true,
          blendMode: 'NORMAL'
        }];
      } else if (isBoss) {
        stageCard.fills = [vGrad([[0, '#D88AFF'], [0.5, '#8F2EE8'], [1, '#4C0F94']])];
        stageCard.strokes = [solid(DARK_OUTLINE)];
        stageCard.strokeWeight = 2;
        stageCard.cornerRadius = 12;
        stageCard.effects = [];
      } else if (isLocked) {
        setFlatBox(stageCard, '#DCE8F2', '#94B0C7', 1.5, 12);
      } else {
        stageCard.fills = [vGrad([[0, '#75F5A3'], [0.5, '#22CC62'], [1, '#0E873A']])];
        stageCard.strokes = [solid(DARK_OUTLINE)];
        stageCard.strokeWeight = 1.8;
        stageCard.cornerRadius = 12;
        stageCard.effects = [];
      }

      const statusRemove = stageCard.children.find(c => c.name === 'Status' && c.type === 'TEXT');
      if (statusRemove) statusRemove.remove();

      const t = stageCard.children.find(c => c.name === 'Title' && c.type === 'TEXT');
      const d = stageCard.children.find(c => c.name === 'Description' && c.type === 'TEXT');

      if (t) {
        t.resize(cardW - 24, 16);
        setTextStyle(t, isLocked ? '#5A7690' : '#FFFFFF', isLocked ? null : DARK_OUTLINE, isLocked ? 0 : 1.5, false);
        try { t.layoutSizingHorizontal = 'FILL'; } catch {}
      }
      if (d) {
        d.resize(cardW - 24, 14);
        setTextStyle(d, isLocked ? '#6E89A3' : (isSelected ? '#FFFDE6' : '#E8FFF0'), isLocked ? null : DARK_OUTLINE, isLocked ? 0 : 1.2, false);
        try { d.layoutSizingHorizontal = 'FILL'; } catch {}
      }
    } catch {}
  }

  function styleTeamControls(container, innerW, btnH = 34, tabH = 32) {
    const startPrac = container.children.find(n => n.name === 'StartingAndPractice' && n.type === 'FRAME');
    if (startPrac) {
      startPrac.resize(innerW, btnH);
      startPrac.itemSpacing = 8;
      try {
        startPrac.layoutSizingHorizontal = 'FILL';
        startPrac.layoutSizingVertical = 'FIXED';
      } catch {}
      const halfW = Math.floor((innerW - 8) / 2);
      const bestBtn = startPrac.children[0];
      const pracBtn = startPrac.children[1];
      if (bestBtn && 'children' in bestBtn) {
        bestBtn.resize(halfW, btnH);
        set3DButton(bestBtn, '#70D6FF', '#2492EB', '#0E66BA', '#084282', 2, 9, 2);
        try {
          bestBtn.layoutSizingHorizontal = 'FILL';
          bestBtn.layoutSizingVertical = 'FIXED';
        } catch {}
        const t = bestBtn.children.find(n => n.type === 'TEXT');
        if (t) setTextStyle(t, '#FFFFFF', DARK_OUTLINE, 1.4, false);
      }
      if (pracBtn && 'children' in pracBtn) {
        pracBtn.resize(halfW, btnH);
        set3DButton(pracBtn, '#FFE670', '#F5A614', '#C77200', '#854600', 2, 9, 2);
        try {
          pracBtn.layoutSizingHorizontal = 'FILL';
          pracBtn.layoutSizingVertical = 'FIXED';
        } catch {}
        const t = pracBtn.children.find(n => n.type === 'TEXT');
        if (t) setTextStyle(t, '#FFFFFF', DARK_OUTLINE, 1.4, false);
      }
    }

    const filterTabs = container.children.filter(n => n.name === 'SectionTabs' && n.type === 'FRAME');
    for (const tabs of filterTabs) {
      if (tabs.children.length === 4) {
        tabs.resize(innerW, tabH);
        tabs.itemSpacing = 6;
        try {
          tabs.layoutSizingHorizontal = 'FILL';
          tabs.layoutSizingVertical = 'FIXED';
        } catch {}
        const tabW = Math.floor((innerW - 18) / 4);
        tabs.children.forEach((tab, idx) => {
          tab.resize(tabW, tabH);
          try {
            tab.layoutSizingHorizontal = 'FILL';
            tab.layoutSizingVertical = 'FIXED';
          } catch {}
          const t = 'children' in tab ? tab.children.find(n => n.type === 'TEXT') : null;
          if (idx === 0) {
            set3DButton(tab, '#6EE0FF', '#2492EB', '#0E66BA', '#084282', 1.8, 8, 2);
            if (t) setTextStyle(t, '#FFFFFF', DARK_OUTLINE, 1.4, false);
          } else {
            setFlatBox(tab, '#DCEAF7', '#94B8D8', 1.5, 8);
            if (t) setTextStyle(t, '#1E3F5E', null, 0, false);
          }
        });
      }
    }
  }

  function styleTurtleCardInstance(card, cardW, cardH, isCompact = false) {
    if (!card) return;
    try {
      card.resize(cardW, cardH);
      if (!isCompact) {
        card.paddingTop = 14;
        card.paddingBottom = 8;
        card.paddingLeft = 10;
        card.paddingRight = 10;
        card.itemSpacing = 3;
      } else {
        card.paddingTop = 5;
        card.paddingBottom = 5;
        card.paddingLeft = 7;
        card.paddingRight = 7;
        card.itemSpacing = 7;
      }
      try {
        card.layoutSizingHorizontal = 'FILL';
        card.layoutSizingVertical = 'FIXED';
      } catch {}

      let rKey = 'Common';
      const factsNode = isCompact ? card.children.find(c => c.name === 'TurtleFacts') : null;
      const badgeSearchList = isCompact && factsNode ? factsNode.children : card.children;
      const badgeChild = badgeSearchList.find(n =>
        n.type === 'INSTANCE' &&
        ['common', 'uncommon', 'rare', 'epic', 'legendary'].includes(n.name.toLowerCase())
      );
      if (badgeChild) {
        const nm = badgeChild.name.toLowerCase();
        rKey = nm.charAt(0).toUpperCase() + nm.slice(1);
      }
      const cfg = RARITY_SHOWCASE[rKey] || RARITY_SHOWCASE.Common;

      card.fills = [vGrad(cfg.outerStops)];
      card.strokes = [solid(DARK_OUTLINE)];
      card.strokeWeight = 2;
      try { card.strokeAlign = 'INSIDE'; } catch {}
      card.cornerRadius = isCompact ? 11 : 14;
      if (badgeChild) {
        styleRarityBadge(badgeChild, cfg);
        badgeChild.resize(isCompact ? 120 : cardW - 24, isCompact ? 18 : 20);
        try { badgeChild.layoutSizingHorizontal = 'FILL'; } catch {}
      }

      if (!isCompact) {
        const tort = card.children.find(c => c.name === 'Tortoise');
        if (tort) {
          tort.fills = [];
          tort.strokes = [];
          const wellH = Math.max(72, cardH - 96);
          tort.resize(cardW - 20, wellH);
          try {
            tort.layoutSizingHorizontal = 'FILL';
            tort.layoutSizingVertical = 'FILL';
          } catch {}
          const tp = tort.children?.[0];
          if (tp) {
            tp.resize(cardW - 20, wellH);
            try {
              tp.layoutSizingHorizontal = 'FILL';
              tp.layoutSizingVertical = 'FILL';
            } catch {}
            if ('children' in tp) {
              for (const z of tp.children) {
                if (z.type === 'TEXT') z.visible = false;
              }
            }
          }
        }
        const nmNode = card.children.find(c => c.name === 'Name' && c.type === 'TEXT');
        if (nmNode) {
          nmNode.textAlignHorizontal = 'CENTER';
          setTextStyle(nmNode, '#FFFFFF', DARK_OUTLINE, 1.5, false);
          try { nmNode.layoutSizingHorizontal = 'FILL'; } catch {}
        }
        const stNode = card.children.find(c => c.name === 'Stats' && c.type === 'TEXT');
        if (stNode) {
          stNode.textAlignHorizontal = 'CENTER';
          setTextStyle(stNode, cfg.statsHex, DARK_OUTLINE, 1.3, false);
          try { stNode.layoutSizingHorizontal = 'FILL'; } catch {}
        }
      } else {
        const tort = card.children.find(c => c.name === 'Tortoise');
        if (tort) {
          tort.resize(58, cardH - 10);
          tort.fills = [solid(cfg.wellHex)];
          tort.strokes = [solid(cfg.wellStroke, 0.7)];
          tort.strokeWeight = 1.5;
          tort.cornerRadius = 8;
          const tp = tort.children?.[0];
          if (tp && 'children' in tp) {
            for (const z of tp.children) {
              if (z.type === 'TEXT') z.visible = false;
            }
          }
        }
        const facts = factsNode;
        if (facts) {
          facts.paddingTop = 3;
          facts.paddingBottom = 3;
          facts.paddingLeft = 6;
          facts.paddingRight = 6;
          facts.itemSpacing = 2;
          facts.fills = [solid(cfg.deckHex)];
          facts.strokes = [solid(cfg.wellStroke, 0.35)];
          facts.strokeWeight = 1;
          facts.cornerRadius = 7;
          try {
            facts.layoutSizingHorizontal = 'FILL';
            facts.layoutSizingVertical = 'FILL';
          } catch {}
          const nmNode = facts.children.find(c => c.name === 'Name' && c.type === 'TEXT');
          if (nmNode) {
            nmNode.resize(110, 14);
            setTextStyle(nmNode, '#FFFFFF', DARK_OUTLINE, 1.3, false);
            try { nmNode.layoutSizingVertical = 'HUG'; } catch {}
          }
          const stNode = facts.children.find(c => c.name === 'Stats' && c.type === 'TEXT');
          if (stNode) {
            stNode.resize(110, 12);
            setTextStyle(stNode, cfg.statsHex, DARK_OUTLINE, 1.1, false);
            try { stNode.layoutSizingVertical = 'HUG'; } catch {}
          }
        }
      }
    } catch {}
  }

  const rFrame = await figma.getNodeByIdAsync('${frameId}');
  if (!rFrame) return { ok: false, id: '${frameId}' };

  const root = rFrame.children.find(n => n.name === 'BubblyModalRoot');
  const shell = root?.children.find(n => n.name === 'ModalShell');
  if (shell) {
    setFlatBox(shell, '#2B95EB', DARK_OUTLINE, 3, 20);
    for (const ch of [...shell.children]) {
      if (ch.name === 'Inner white rim' || ch.name === 'Soft glossy cap') {
        try { ch.remove(); } catch {}
      }
    }
  }
  const header = shell?.children.find(n => n.name === 'Header');
  if (header && 'children' in header) {
    setFlatBox(header, '#1470D6', DARK_OUTLINE, 2, 12);
    const hTitle = header.children.find(n => n.name === 'Title' && n.type === 'TEXT');
    if (hTitle) setTextStyle(hTitle, '#FFFFFF', DARK_OUTLINE, 2, true);
    const closeHit = header.children.find(n => n.name.includes('Close /'));
    if (closeHit) {
      if (closeImgFills) {
        closeHit.fills = closeImgFills;
        closeHit.strokes = [];
        closeHit.effects = [];
        if ('children' in closeHit && closeHit.children[0]) {
          closeHit.children[0].fills = closeImgFills;
        }
      } else {
        set3DButton(closeHit, '#FF6B7A', '#E6223B', '#B80C24', '#7A0012', 2, 10, 2);
      }
    }
  }
  const footer = shell?.children.find(n => n.name === 'ActionFooter');
  const startBtn = footer?.children?.[0];
  if (startBtn && 'children' in startBtn) {
    set3DButton(startBtn, '#6EFF8C', '#24CC63', '#0D993F', '#076324', 2.2, 12, 3);
    const stTxt = startBtn.children.find(n => n.type === 'TEXT');
    if (stTxt) setTextStyle(stTxt, '#FFFFFF', DARK_OUTLINE, 1.8, true);
  }

  const body = shell?.children.find(n => n.name === 'Body' && n.type === 'FRAME');
  if (body) {
    // DESKTOP & TABLET 2-PANEL (1440x900, 1380x640, 1280x720, 1024x768)
    const stagePanel = body.children.find(c => c.name === 'StagePanel');
    const teamPanel = body.children.find(c => c.name === 'TeamPanel');

    if (stagePanel) {
      setFlatBox(stagePanel, '#F4F9FD', '#B8DCF2', 2, 16);
      const stageW = Math.round(stagePanel.width);
      const stageH = Math.round(stagePanel.height);
      const sScroll = stagePanel.children[0];
      if (sScroll) {
        const innerStageW = stageW - 20;
        sScroll.resize(innerStageW, stageH - 6);
        sScroll.paddingTop = 8;
        sScroll.paddingBottom = 8;
        sScroll.paddingLeft = 10;
        sScroll.paddingRight = 10;
        sScroll.itemSpacing = stageH <= 440 ? 6 : 8;
        try {
          sScroll.layoutSizingHorizontal = 'FILL';
          sScroll.layoutSizingVertical = 'HUG';
        } catch {}

        const stageCardH = stageH <= 440 ? 58 : 66;
        for (const child of sScroll.children) {
          if (child.type === 'TEXT') {
            await loadNodeFont(child);
            try { child.characters = 'WORLD 1  ·  STAGES'; } catch {}
            setTextStyle(child, '#184A78', null, 0, false);
          } else if (child.type === 'FRAME') {
            await styleStageCard(child, innerStageW, stageCardH);
          }
        }
      }
    }

    if (teamPanel) {
      setFlatBox(teamPanel, '#F4F9FD', '#B8DCF2', 2, 16);
      const teamW = Math.round(teamPanel.width);
      const teamH = Math.round(teamPanel.height);
      const isShortDesktop = teamH <= 440; // 1380x640
      const innerW = teamW - 20;
      const tScroll = teamPanel.children[0];
      if (tScroll) {
        tScroll.resize(innerW, Math.round(tScroll.height));
        tScroll.paddingTop = isShortDesktop ? 6 : 8;
        tScroll.paddingBottom = isShortDesktop ? 6 : 10;
        tScroll.paddingLeft = 10;
        tScroll.paddingRight = 10;
        tScroll.itemSpacing = isShortDesktop ? 6 : 8;
        try {
          tScroll.layoutSizingHorizontal = 'FILL';
          tScroll.layoutSizingVertical = 'HUG';
        } catch {}

        const hdrText = tScroll.children.find(c => c.type === 'TEXT');
        if (hdrText) {
          await loadNodeFont(hdrText);
          try { hdrText.characters = 'EQUIPPED RELAY TEAM  (3 SLOTS)'; } catch {}
          hdrText.resize(innerW, 15);
          setTextStyle(hdrText, '#184A78', null, 0, false);
        }

        const slotsRow = tScroll.children.find(c => c.name === 'OrderedTeamSlots');
        if (slotsRow) {
          const slotH = isShortDesktop ? 114 : 138;
          slotsRow.resize(innerW, slotH);
          slotsRow.layoutMode = 'HORIZONTAL';
          slotsRow.itemSpacing = 10;
          try {
            slotsRow.layoutSizingHorizontal = 'FILL';
            slotsRow.layoutSizingVertical = 'FIXED';
          } catch {}
          const slotW = Math.floor((innerW - 20) / 3);
          for (let i = 0; i < slotsRow.children.length; i++) {
            await styleTeamSlotCard(slotsRow.children[i], i, slotW, slotH, false, false);
          }
        }

        styleTeamControls(tScroll, innerW, isShortDesktop ? 32 : 36, isShortDesktop ? 30 : 34);

        const gridRows = tScroll.children.filter(c => c.name === 'TurtleGridRow');
        // On 1380x640 (teamH=432), cardH=186 fits 100% unclipped! On taller screens, cardH=200.
        const cardH = isShortDesktop ? 186 : 200;
        for (const row of gridRows) {
          const nCards = Math.max(1, row.children.length);
          row.resize(innerW, cardH);
          row.itemSpacing = 10;
          try {
            row.layoutSizingHorizontal = 'FILL';
            row.layoutSizingVertical = 'FIXED';
          } catch {}
          const cardW = Math.floor((innerW - (nCards - 1) * 10) / nCards);
          for (const card of row.children) {
            styleTurtleCardInstance(card, cardW, cardH, false);
          }
        }
      }
    }
  } else if (root && shell) {
    const isLandscape = rFrame.width > rFrame.height;
    const topTabs = shell.children.find(c => c.name === 'SectionTabs');
    const content = shell.children.find(c => c.name === 'Content');

    if (isLandscape) {
      // MOBILE LANDSCAPE (844x390, 667x375, 600x360)
      const modalW = rFrame.width - 24;
      const modalH = rFrame.height - 48;
      root.x = 12;
      root.y = 42;
      root.resize(modalW, modalH);
      shell.resize(modalW, modalH);
      shell.paddingTop = 6;
      shell.paddingBottom = 6;
      shell.paddingLeft = 10;
      shell.paddingRight = 10;
      shell.itemSpacing = 4;

      const innerModalW = modalW - 20;
      if (header) {
        header.resize(innerModalW, 34);
        try {
          header.layoutSizingHorizontal = 'FILL';
          header.layoutSizingVertical = 'FIXED';
        } catch {}
        const closeHit = header.children.find(n => n.name.includes('Close /'));
        if (closeHit) closeHit.resize(28, 28);
      }
      if (topTabs) {
        topTabs.resize(innerModalW, 26);
        topTabs.itemSpacing = 8;
        try {
          topTabs.layoutSizingHorizontal = 'FILL';
          topTabs.layoutSizingVertical = 'FIXED';
        } catch {}
        const tW = Math.floor((innerModalW - 8) / 2);
        topTabs.children.forEach((tab, idx) => {
          tab.resize(tW, 26);
          try {
            tab.layoutSizingHorizontal = 'FILL';
            tab.layoutSizingVertical = 'FIXED';
          } catch {}
          const t = 'children' in tab ? tab.children.find(n => n.type === 'TEXT') : null;
          if (idx === 1) {
            set3DButton(tab, '#6EE0FF', '#2492EB', '#0E66BA', '#084282', 1.8, 7, 2);
            if (t) setTextStyle(t, '#FFFFFF', DARK_OUTLINE, 1.4, false);
          } else {
            setFlatBox(tab, '#1A5FA8', '#0D3E78', 1.5, 7);
            if (t) setTextStyle(t, '#B8E2FF', null, 0, false);
          }
        });
      }
      if (footer) {
        footer.resize(innerModalW, 32);
        try {
          footer.layoutSizingHorizontal = 'FILL';
          footer.layoutSizingVertical = 'FIXED';
        } catch {}
        if (startBtn) {
          startBtn.resize(innerModalW, 32);
          try {
            startBtn.layoutSizingHorizontal = 'FILL';
            startBtn.layoutSizingVertical = 'FIXED';
          } catch {}
        }
      }
      if (content) {
        const contentH = modalH - 12 - 34 - 26 - 32 - 12;
        content.resize(innerModalW, contentH);
        setFlatBox(content, '#F4F9FD', '#B8DCF2', 2, 12);
        try {
          content.layoutSizingHorizontal = 'FILL';
          content.layoutSizingVertical = 'FILL';
        } catch {}

        const scroll = content.children[0];
        if (scroll) {
          const scrollW = innerModalW - 14;
          scroll.resize(scrollW, Math.round(scroll.height));
          scroll.paddingTop = 4;
          scroll.paddingBottom = 6;
          scroll.paddingLeft = 7;
          scroll.paddingRight = 7;
          scroll.itemSpacing = 4;
          try {
            scroll.layoutSizingHorizontal = 'FILL';
            scroll.layoutSizingVertical = 'HUG';
          } catch {}

          const hdrText = scroll.children.find(c => c.type === 'TEXT');
          if (hdrText) {
            await loadNodeFont(hdrText);
            try {
              hdrText.characters = 'EQUIPPED RELAY TEAM  (3 SLOTS)';
              hdrText.fontSize = 10;
            } catch {}
            hdrText.resize(scrollW, 12);
            setTextStyle(hdrText, '#184A78', null, 0, false);
          }

          const slotsRow = scroll.children.find(c => c.name === 'OrderedTeamSlots');
          if (slotsRow) {
            const slotH = 72;
            slotsRow.resize(scrollW, slotH);
            slotsRow.layoutMode = 'HORIZONTAL';
            slotsRow.itemSpacing = 6;
            try {
              slotsRow.layoutSizingHorizontal = 'FILL';
              slotsRow.layoutSizingVertical = 'FIXED';
            } catch {}
            const slotW = Math.floor((scrollW - 12) / 3);
            for (let i = 0; i < slotsRow.children.length; i++) {
              await styleTeamSlotCard(slotsRow.children[i], i, slotW, slotH, true, false);
            }
          }

          styleTeamControls(scroll, scrollW, 24, 24);

          const gridRows = scroll.children.filter(c => c.name === 'TurtleGridRow');
          const compactCardH = 72;
          for (const row of gridRows) {
            const nCards = Math.max(1, row.children.length);
            row.resize(scrollW, compactCardH);
            row.itemSpacing = 6;
            try {
              row.layoutSizingHorizontal = 'FILL';
              row.layoutSizingVertical = 'FIXED';
            } catch {}
            const cardW = Math.floor((scrollW - (nCards - 1) * 6) / nCards);
            for (const card of row.children) {
              styleTurtleCardInstance(card, cardW, compactCardH, true);
            }
          }
        }
      }
    } else {
      // MOBILE PORTRAIT (390x844 and 360x640)
      const isCompactPortrait = rFrame.height <= 640; // 360x640
      const modalW = rFrame.width - 16;
      const modalH = rFrame.height - 60;
      root.x = 8;
      root.y = 50;
      root.resize(modalW, modalH);
      shell.resize(modalW, modalH);
      shell.paddingTop = 8;
      shell.paddingBottom = 8;
      shell.paddingLeft = 10;
      shell.paddingRight = 10;
      shell.itemSpacing = 6;

      const innerModalW = modalW - 20;
      if (header) {
        header.resize(innerModalW, 40);
        try {
          header.layoutSizingHorizontal = 'FILL';
          header.layoutSizingVertical = 'FIXED';
        } catch {}
        const closeHit = header.children.find(n => n.name.includes('Close /'));
        if (closeHit) closeHit.resize(32, 32);
      }
      if (topTabs) {
        topTabs.resize(innerModalW, 30);
        topTabs.itemSpacing = 8;
        try {
          topTabs.layoutSizingHorizontal = 'FILL';
          topTabs.layoutSizingVertical = 'FIXED';
        } catch {}
        const tW = Math.floor((innerModalW - 8) / 2);
        topTabs.children.forEach((tab, idx) => {
          tab.resize(tW, 30);
          try {
            tab.layoutSizingHorizontal = 'FILL';
            tab.layoutSizingVertical = 'FIXED';
          } catch {}
          const t = 'children' in tab ? tab.children.find(n => n.type === 'TEXT') : null;
          if (idx === 1) {
            set3DButton(tab, '#6EE0FF', '#2492EB', '#0E66BA', '#084282', 1.8, 8, 2);
            if (t) setTextStyle(t, '#FFFFFF', DARK_OUTLINE, 1.4, false);
          } else {
            setFlatBox(tab, '#1A5FA8', '#0D3E78', 1.5, 8);
            if (t) setTextStyle(t, '#B8E2FF', null, 0, false);
          }
        });
      }
      if (footer) {
        footer.resize(innerModalW, 38);
        try {
          footer.layoutSizingHorizontal = 'FILL';
          footer.layoutSizingVertical = 'FIXED';
        } catch {}
        if (startBtn) {
          startBtn.resize(innerModalW, 38);
          try {
            startBtn.layoutSizingHorizontal = 'FILL';
            startBtn.layoutSizingVertical = 'FIXED';
          } catch {}
        }
      }
      if (content) {
        const contentH = modalH - 16 - 40 - 30 - 38 - 18;
        content.resize(innerModalW, contentH);
        setFlatBox(content, '#F4F9FD', '#B8DCF2', 2, 14);
        try {
          content.layoutSizingHorizontal = 'FILL';
          content.layoutSizingVertical = 'FILL';
        } catch {}

        const scroll = content.children[0];
        if (scroll) {
          const scrollW = innerModalW - 14;
          scroll.resize(scrollW, Math.round(scroll.height));
          scroll.paddingTop = 6;
          scroll.paddingBottom = 8;
          scroll.paddingLeft = 7;
          scroll.paddingRight = 7;
          scroll.itemSpacing = 6;
          try {
            scroll.layoutSizingHorizontal = 'FILL';
            scroll.layoutSizingVertical = 'HUG';
          } catch {}

          const hdrText = scroll.children.find(c => c.type === 'TEXT');
          if (hdrText) {
            await loadNodeFont(hdrText);
            try {
              hdrText.characters = 'EQUIPPED RELAY TEAM  (3 SLOTS)';
              hdrText.fontSize = 11;
            } catch {}
            hdrText.resize(scrollW, 14);
            setTextStyle(hdrText, '#184A78', null, 0, false);
          }

          const slotsRow = scroll.children.find(c => c.name === 'OrderedTeamSlots');
          if (slotsRow) {
            const slotH = isCompactPortrait ? 104 : 112;
            slotsRow.layoutMode = 'HORIZONTAL';
            slotsRow.resize(scrollW, slotH);
            slotsRow.itemSpacing = 6;
            try {
              slotsRow.layoutSizingHorizontal = 'FILL';
              slotsRow.layoutSizingVertical = 'FIXED';
            } catch {}
            const slotW = Math.floor((scrollW - 12) / 3);
            for (let i = 0; i < slotsRow.children.length; i++) {
              await styleTeamSlotCard(slotsRow.children[i], i, slotW, slotH, false, true);
            }
          }

          styleTeamControls(scroll, scrollW, 30, 28);

          const gridRows = scroll.children.filter(c => c.name === 'TurtleGridRow');
          const cardH = 184;
          for (const row of gridRows) {
            const nCards = Math.max(2, row.children.length);
            row.resize(scrollW, cardH);
            row.itemSpacing = 8;
            try {
              row.layoutSizingHorizontal = 'FILL';
              row.layoutSizingVertical = 'FIXED';
            } catch {}
            const cardW = Math.floor((scrollW - (nCards - 1) * 8) / nCards);
            for (const card of row.children) {
              styleTurtleCardInstance(card, cardW, cardH, false);
            }
          }
        }
      }
    }
  }
  return { ok: true, id: '${frameId}', name: rFrame.name };
})()
`;
}

(async () => {
  try {
    await rpc('initialize', {
      protocolVersion: '2024-11-05',
      capabilities: {},
      clientInfo: { name: 'antigravity-v4-pipeline', version: '1.0.0' }
    });
    child.stdin.write(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }) + '\n');

    for (let attempt = 1; attempt <= 12; attempt++) {
      await new Promise(r => setTimeout(r, 1200));
      const status = await callTool('figma_get_status', { probe: true });
      const wsConnected = Boolean(status?.transport?.websocket?.connected || status?.probe?.ok);
      if (wsConnected) break;
    }

    console.log('--- Step 0: Master Components & Close Icon ---');
    const s0 = await callTool('figma_execute', { fileKey: FILE_KEY, code: STEP0_MASTER_COMPONENTS, timeout: 20000 });
    console.log('Step 0:', JSON.stringify(s0?.result || s0));

    const RACE_IDS = [
      '14:14156', '14:14365', '14:14574', '14:14783', '14:14992',
      '14:15203', '14:15394', '14:15586', '14:15778', '14:15973'
    ];
    for (const rId of RACE_IDS) {
      const rRes = await callTool('figma_execute', { fileKey: FILE_KEY, code: makeRaceFrameScript(rId), timeout: 20000 });
      console.log(`RaceFrame ${rId}:`, JSON.stringify(rRes?.result || rRes));
    }

    const exportsToRun = [
      { id: '14:14574', file: 'raceprep-desktop-v4.png' },
      { id: '14:14992', file: 'raceprep-tablet-v4.png' },
      { id: '14:15203', file: 'raceprep-mobile-landscape-v4.png' },
      { id: '14:15778', file: 'raceprep-mobile-portrait-v4.png' },
      { id: '14:15973', file: 'raceprep-mobile-360x640-v4.png' }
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
