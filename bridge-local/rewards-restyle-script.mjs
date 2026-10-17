// Self-contained Figma Plugin API script that upgrades Daily Login ('Rewards / Existing / 1380×640'
// and all 9 'Rewards / Improved / *' frames) AND updates the Store Close icon with:
// 1. Vivid Ruby-Crimson 3D Glossy Close (X) icon (no faded pink)
// 2. High-contrast Dark Midnight Showcase Stage ('RewardIconPod') so Gold Coins & Cyan Pearls never clash with card colors
// 3. Progressive Rarity & Festivity from Day 1 (Common) -> Day 7 Grand Prize (Legendary Overflowing Treasure Chest!)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const closeIconPath = path.join(__dirname, 'data', 'images', 'TR_Toony_Icon_Close.png');
const chestIconPath = path.join(__dirname, 'data', 'images', 'TR_Toony_Icon_GrandPrizeChest.png');

const CLOSE_ICON_B64 = fs.existsSync(closeIconPath)
  ? fs.readFileSync(closeIconPath).toString('base64')
  : '';
const CHEST_ICON_B64 = fs.existsSync(chestIconPath)
  ? fs.readFileSync(chestIconPath).toString('base64')
  : '';

export const REWARDS_RESTYLE_SCRIPT = `
const CLOSE_ICON_B64 = '${CLOSE_ICON_B64}';
const CHEST_ICON_B64 = '${CHEST_ICON_B64}';
await figma.loadAllPagesAsync();
const page = figma.root.children.find(p => p.name === '02 Screens & Responsive QA') || figma.currentPage;
await figma.setCurrentPageAsync(page);

await Promise.all([
  { family: 'Fredoka One', style: 'Regular' },
  { family: 'Montserrat', style: 'Medium' },
  { family: 'Montserrat', style: 'Bold' },
  { family: 'Inter', style: 'Regular' },
  { family: 'Inter', style: 'Bold' }
].map(f => figma.loadFontAsync(f).catch(() => {})));

const mutated = [];
const rgb = h => ({
  r: parseInt(h.slice(1, 3), 16) / 255,
  g: parseInt(h.slice(3, 5), 16) / 255,
  b: parseInt(h.slice(5, 7), 16) / 255
});

function linearGrad(stops) {
  return [{
    type: 'GRADIENT_LINEAR',
    gradientTransform: [[0, 1, 0], [-1, 0, 1]],
    gradientStops: stops.map(([pos, hex, a = 1]) => ({
      position: pos,
      color: { ...rgb(hex), a }
    }))
  }];
}

const TR_OUTLINE = '#142E47';
const TR_SHADOW  = '#0D1D2D';

// 7-Day Rarity & Excitement Progression Palette (100% Authentic TurtleRace Rarity Hues)
const DAY_THEMES = {
  1: {
    label: 'DAY 1',
    cardPal: ['#F2FBFF', '#C4EBFA', '#7CC8EB', '#2D7BA6', '#FFFFFF'],
    ribbonPal: ['#66C7FF', '#1E88E5', '#0D56A6'],
    stageTop: '#1A3B63', stageBot: '#0E223B', stageRim: '#5CE6FF',
    amountColor: '#FFE23B'
  },
  2: {
    label: 'DAY 2',
    cardPal: ['#EDFFF2', '#B3F7C6', '#58DE82', '#19873E', '#FFFFFF'],
    ribbonPal: ['#6BFF8C', '#1FC74E', '#0E8530'],
    stageTop: '#144538', stageBot: '#0A2920', stageRim: '#6BFF8C',
    amountColor: '#75F5FF'
  },
  3: {
    label: '★ DAY 3 · TODAY!',
    cardPal: ['#E8FFFF', '#75F0FF', '#14B8F5', '#07689E', '#FFFFFF'],
    ribbonPal: ['#FFF066', '#FFA600', '#C45A00'],
    stageTop: '#1B3F6E', stageBot: '#0D2240', stageRim: '#FFE23B',
    amountColor: '#FFE23B'
  },
  4: {
    label: 'DAY 4 · RARE',
    cardPal: ['#EDF4FF', '#9EC2FF', '#3E7BE6', '#174496', '#FFFFFF'],
    ribbonPal: ['#70B5FF', '#2968DE', '#143D94'],
    stageTop: '#1A2E5E', stageBot: '#0D1836', stageRim: '#70B5FF',
    amountColor: '#FFE23B'
  },
  5: {
    label: '★ DAY 5 · EPIC',
    cardPal: ['#FAF0FF', '#DFA6FF', '#9838F5', '#4E0E9E', '#FFFFFF'],
    ribbonPal: ['#E580FF', '#9824EB', '#5A0B9E'],
    stageTop: '#33185C', stageBot: '#1B0B36', stageRim: '#E580FF',
    amountColor: '#FFE23B'
  },
  6: {
    label: '★ DAY 6 · EPIC+',
    cardPal: ['#FFF0FB', '#FFA6E6', '#DE32AD', '#850C62', '#FFFFFF'],
    ribbonPal: ['#FF73D9', '#CC1996', '#80085B'],
    stageTop: '#47154A', stageBot: '#240929', stageRim: '#FF80DF',
    amountColor: '#75F5FF'
  },
  7: {
    label: '👑 DAY 7 · GRAND PRIZE JACKPOT 👑',
    cardPal: ['#FFF8DC', '#FFD147', '#FF7B0F', '#A83200', '#FFFFCC'],
    ribbonPal: ['#FF7B52', '#E02819', '#941008'],
    stageTop: '#2E1654', stageBot: '#14082B', stageRim: '#FFE23B',
    amountColor: '#FFFFFF'
  }
};

const REWARDS_PALETTE = {
  ModalShell: ['#75F0FF', '#1E9FF5', '#0B63BD', '#063875', '#C7FAFF'],
  Header:     ['#5CE6FF', '#1478EB', '#08429C', '#04245C', '#C2F8FF'],
  BtnClaimed: ['#88FF2E', '#2BD130', '#109424', '#096116', '#DCFF9E'],
  BtnReady:   ['#FFF480', '#FFC72C', '#E69100', '#9E5800', '#FFFFCC'],
  BtnLocked:  ['#C2DCF2', '#87B0D1', '#5B86AB', '#385A7A', '#EBF5FF'],
  FooterCTA:  ['#88FF2E', '#2BD130', '#109424', '#096116', '#DCFF9E']
};

const loadedFonts = new Set();
async function ensureFont(fontName) {
  if (!fontName || !fontName.family) return;
  const key = fontName.family + '::' + fontName.style;
  if (loadedFonts.has(key)) return;
  await figma.loadFontAsync(fontName);
  loadedFonts.add(key);
}

async function styleTextNode(t, strokeHex = TR_OUTLINE, weight = 1.8, shadowY = 2, fillHex = '#FFFFFF') {
  for (const seg of t.getStyledTextSegments(['fontName'])) {
    await ensureFont(seg.fontName);
  }
  if (t.textStyleId) {
    await t.setTextStyleIdAsync('');
  }
  t.fills = [{ type: 'SOLID', color: rgb(fillHex) }];
  if (weight > 0) {
    t.strokes = [{ type: 'SOLID', color: rgb(strokeHex) }];
    t.strokeWeight = weight;
    t.strokeAlign = 'OUTSIDE';
  } else {
    t.strokes = [];
  }
  t.effects = shadowY > 0 ? [
    {
      type: 'DROP_SHADOW',
      color: { ...rgb(TR_OUTLINE), a: 0.88 },
      offset: { x: 0, y: shadowY },
      radius: 0,
      visible: true,
      blendMode: 'NORMAL'
    }
  ] : [];
  mutated.push(t.id);
}

function ensureJellyLayers(n, pal, radius = 16, bottomLip = 6, strokeW = 2.5, withDropShadow = true) {
  const [top, mid, bottom, lip, edge] = pal;
  n.cornerRadius = radius;
  n.fills = linearGrad([
    [0.00, mid],
    [0.60, bottom],
    [0.76, lip],
    [1.00, lip]
  ]);
  n.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
  n.strokeWeight = strokeW;
  n.strokeAlign = 'INSIDE';
  if (withDropShadow) {
    n.effects = [
      { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.88 }, offset: { x: 0, y: 3 }, radius: 0, visible: true, blendMode: 'NORMAL' },
      { type: 'DROP_SHADOW', color: { ...rgb(TR_SHADOW), a: 0.22 }, offset: { x: 0, y: 6 }, radius: 8, visible: true, blendMode: 'NORMAL' }
    ];
  }

  let rim = n.children.find(c => c.name === 'Inner white rim');
  if (!rim) {
    rim = figma.createFrame();
    rim.name = 'Inner white rim';
    n.insertChild(0, rim);
  }
  if (n.layoutMode && n.layoutMode !== 'NONE') {
    rim.layoutPositioning = 'ABSOLUTE';
  }
  const inset = Math.max(2.5, strokeW);
  rim.x = inset;
  rim.y = inset;
  rim.resize(Math.max(12, n.width - inset * 2), Math.max(12, n.height - inset - bottomLip));
  rim.cornerRadius = Math.max(6, radius - 2);
  rim.constraints = { horizontal: 'STRETCH', vertical: 'STRETCH' };
  rim.fills = linearGrad([
    [0.00, top],
    [0.48, mid],
    [1.00, bottom]
  ]);
  rim.strokes = [{ type: 'SOLID', color: rgb(edge), opacity: 0.85 }];
  rim.strokeWeight = 1.6;
  rim.strokeAlign = 'INSIDE';
  rim.effects = [
    {
      type: 'INNER_SHADOW',
      color: { r: 1, g: 1, b: 1, a: 0.60 },
      offset: { x: 0, y: 2 },
      radius: 0,
      visible: true,
      blendMode: 'NORMAL'
    }
  ];

  let gloss = n.children.find(c => c.name === 'Soft glossy cap');
  if (!gloss) {
    gloss = figma.createFrame();
    gloss.name = 'Soft glossy cap';
    const rimIdx = n.children.indexOf(rim);
    n.insertChild(rimIdx + 1, gloss);
  }
  if (n.layoutMode && n.layoutMode !== 'NONE') {
    gloss.layoutPositioning = 'ABSOLUTE';
  }
  gloss.x = inset + 3.5;
  gloss.y = inset + 2;
  gloss.resize(Math.max(8, n.width - (inset + 3.5) * 2), Math.max(6, Math.min(44, Math.round((n.height - bottomLip - inset) * 0.36))));
  gloss.cornerRadius = Math.max(5, radius - 5);
  gloss.constraints = { horizontal: 'STRETCH', vertical: 'MIN' };
  gloss.fills = linearGrad([
    [0.00, '#FFFFFF', 0.46],
    [0.75, '#FFFFFF', 0.12],
    [1.00, '#FFFFFF', 0.00]
  ]);
  gloss.strokes = [];
  mutated.push(n.id, rim.id, gloss.id);
  return { rim, gloss, inset };
}

function styleInstanceJelly(inst, pal, radius = 14, bottomLip = 5, strokeW = 2.5) {
  const [top, mid, bottom, lip] = pal;
  inst.cornerRadius = radius;
  inst.fills = linearGrad([
    [0.00, top],
    [0.45, mid],
    [0.82, bottom],
    [1.00, lip]
  ]);
  inst.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
  inst.strokeWeight = strokeW;
  inst.strokeAlign = 'INSIDE';
  inst.effects = [
    { type: 'INNER_SHADOW', color: { r: 1, g: 1, b: 1, a: 0.65 }, offset: { x: 0, y: 3 }, radius: 0, visible: true, blendMode: 'NORMAL' },
    { type: 'INNER_SHADOW', color: { ...rgb(lip), a: 0.92 }, offset: { x: 0, y: -bottomLip }, radius: 0, visible: true, blendMode: 'NORMAL' },
    { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.88 }, offset: { x: 0, y: 3 }, radius: 0, visible: true, blendMode: 'NORMAL' }
  ];
  mutated.push(inst.id);
}

const closeImg = CLOSE_ICON_B64 ? figma.createImage(figma.base64Decode(CLOSE_ICON_B64)) : null;
const chestImg = CHEST_ICON_B64 ? figma.createImage(figma.base64Decode(CHEST_ICON_B64)) : null;

// Also update the Store Header Close button & component so Store gets the vivid ruby Close button too!
const storeComps = await figma.getNodeByIdAsync('28:26637');
if (storeComps && closeImg) {
  const closeIconComp = storeComps.findOne(n => n.type === 'COMPONENT' && n.name === 'TR/Store/Icon/Close');
  if (closeIconComp) {
    closeIconComp.fills = [{ type: 'IMAGE', scaleMode: 'FIT', imageHash: closeImg.hash }];
  }
  const storeHeader = storeComps.findOne(n => n.type === 'COMPONENT' && n.name === 'TR/Store/Header');
  if (storeHeader) {
    const storeCloseBtn = storeHeader.children.find(n => (n.type === 'INSTANCE' || n.type === 'FRAME') && n.name !== 'Icon / Shop' && n.x > 200);
    if (storeCloseBtn) {
      storeCloseBtn.fills = [{ type: 'IMAGE', scaleMode: 'FIT', imageHash: closeImg.hash }];
    }
  }
}

const rewardFrameIds = [
  '14:12507', // Rewards / Existing / 1380x640
  '14:12602', // Rewards / Improved / 1440x900
  '14:12697', // Rewards / Improved / 1380x640
  '14:12792', // Rewards / Improved / 1280x720
  '14:12887', // Rewards / Improved / 1024x768
  '14:12982', // Rewards / Improved / 844x390
  '14:13061', // Rewards / Improved / 667x375
  '14:13140', // Rewards / Improved / 600x360
  '14:13219', // Rewards / Improved / 390x844
  '14:13316'  // Rewards / Improved / 360x640
];

for (const fid of rewardFrameIds) {
  const f = await figma.getNodeByIdAsync(fid);
  if (!f) continue;

  // 1. ModalShell -> Vibrant Sky-Azure 3D Glossy Jelly Cushion Frame
  const shell = f.findOne(n => n.name === 'ModalShell');
  if (shell) {
    ensureJellyLayers(shell, REWARDS_PALETTE.ModalShell, 24, 9, 3.5, true);
    shell.effects = [
      { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.94 }, offset: { x: 0, y: 7 }, radius: 0, visible: true, blendMode: 'NORMAL' },
      { type: 'DROP_SHADOW', color: { ...rgb(TR_SHADOW), a: 0.38 }, offset: { x: 0, y: 14 }, radius: 22, visible: true, blendMode: 'NORMAL' }
    ];
  }

  // 2. Header ('DAILY REWARDS') + Vivid Ruby-Crimson 3D Toony Close Icon
  const header = f.findOne(n => n.name === 'Header');
  if (header) {
    header.paddingLeft = 14;
    header.paddingRight = 8;
    header.counterAxisAlignItems = 'CENTER';
    styleInstanceJelly(header, REWARDS_PALETTE.Header, 16, 6, 2.5);
    const title = header.findOne(n => n.type === 'TEXT');
    if (title) {
      await styleTextNode(title, TR_OUTLINE, 2.2, 2, '#FFFFFF');
      title.fontName = { family: 'Fredoka One', style: 'Regular' };
    }
    const closeBtn = header.findOne(n => n.type === 'INSTANCE' && n.name.startsWith('Close'));
    if (closeBtn && closeImg) {
      closeBtn.resize(40, 40);
      closeBtn.cornerRadius = 12;
      closeBtn.fills = [{ type: 'IMAGE', scaleMode: 'FIT', imageHash: closeImg.hash }];
      closeBtn.strokes = [];
      closeBtn.effects = [
        { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.85 }, offset: { x: 0, y: 2 }, radius: 0, visible: true, blendMode: 'NORMAL' }
      ];
      for (const ch of closeBtn.children) {
        ch.visible = false;
      }
      mutated.push(closeBtn.id);
    }
  }

  // 3. Content / Scroll Well -> Bright Milky-Ice Recessed Well
  const contentWell = f.findOne(n => n.name === 'Content' || n.name === 'VerticalScroller' || n.name === 'RewardsScroller');
  if (contentWell) {
    contentWell.cornerRadius = 18;
    if ('paddingTop' in contentWell && contentWell.height >= 380) {
      contentWell.paddingTop = 8;
      contentWell.paddingBottom = 8;
    }
    contentWell.fills = linearGrad([
      [0.00, '#BCE8FA'],
      [0.10, '#DEF5FF'],
      [1.00, '#F5FCFF']
    ]);
    contentWell.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
    contentWell.strokeWeight = 2.5;
    contentWell.effects = [
      { type: 'INNER_SHADOW', color: { ...rgb('#1988F5'), a: 0.32 }, offset: { x: 0, y: 3 }, radius: 0, visible: true, blendMode: 'NORMAL' }
    ];
    mutated.push(contentWell.id);
  }

  const scrollContent = f.findOne(n => n.name === 'ScrollContent');
  const fitTwoRows = contentWell && contentWell.height >= 380 && contentWell.height <= 460;
  const targetCardH = fitTwoRows ? 192 : 212;
  if (scrollContent && fitTwoRows) {
    scrollContent.itemSpacing = 10;
    scrollContent.paddingTop = 2;
    scrollContent.paddingBottom = 4;
    scrollContent.resize(scrollContent.width, targetCardH * 2 + 16);
  }
  for (const row of f.findAll(n => n.type === 'FRAME' && n.name === 'RewardGridRow')) {
    if (row.layoutMode === 'HORIZONTAL') {
      row.resize(row.width, targetCardH);
    }
  }

  const foundCoin = f.findOne(n => n.type === 'INSTANCE' && n.name === 'Coin');
  const foundGem  = f.findOne(n => n.type === 'INSTANCE' && n.name === 'Gem');
  const coinMaster = foundCoin ? foundCoin.clone() : null;
  const gemMaster  = foundGem ? foundGem.clone() : null;

  // 4. Day 1 .. Day 7 Cards with Rarity Progression & High-Contrast Dark Stage
  const dayCards = f.findAll(n => n.type === 'FRAME' && /^Day [1-7]$/i.test(n.name));
  for (const card of dayCards) {
    const dayNum = parseInt(card.name.replace(/[^0-9]/g, ''), 10) || 1;
    const theme = DAY_THEMES[dayNum] || DAY_THEMES[1];

    card.resize(card.width, targetCardH);
    card.counterAxisAlignItems = 'CENTER';
    card.primaryAxisAlignItems = 'SPACE_BETWEEN';
    card.paddingTop = 8;
    card.paddingBottom = 11;
    card.paddingLeft = 10;
    card.paddingRight = 10;
    card.itemSpacing = 4;

    ensureJellyLayers(card, theme.cardPal, 18, 6.5, dayNum === 3 || dayNum === 7 ? 3 : 2.5, true);

    // 4A. Create or update a 3D Rarity Header Ribbon Pill ('DayHeaderRibbon') at the top of the card
    let dayTxt = card.children.find(c => c.type === 'TEXT' && /^DAY /i.test(c.characters));
    let ribbon = card.children.find(c => c.name === 'DayHeaderRibbon');
    if (!ribbon) {
      ribbon = figma.createFrame();
      ribbon.name = 'DayHeaderRibbon';
      ribbon.layoutMode = 'HORIZONTAL';
      ribbon.primaryAxisAlignItems = 'CENTER';
      ribbon.counterAxisAlignItems = 'CENTER';
      const insertPos = dayTxt ? card.children.indexOf(dayTxt) : 2;
      card.insertChild(insertPos, ribbon);
      if (dayTxt) {
        ribbon.appendChild(dayTxt);
      }
    }
    const ribbonW = Math.max(120, card.width - 24);
    ribbon.resize(ribbonW, 26);
    ribbon.cornerRadius = 10;
    ribbon.fills = linearGrad([
      [0.00, theme.ribbonPal[0]],
      [0.55, theme.ribbonPal[1]],
      [1.00, theme.ribbonPal[2]]
    ]);
    ribbon.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
    ribbon.strokeWeight = 2;
    ribbon.effects = [
      { type: 'INNER_SHADOW', color: { r: 1, g: 1, b: 1, a: 0.55 }, offset: { x: 0, y: 2 }, radius: 0, visible: true, blendMode: 'NORMAL' },
      { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.85 }, offset: { x: 0, y: 2 }, radius: 0, visible: true, blendMode: 'NORMAL' }
    ];

    const rTxt = ribbon.findOne(n => n.type === 'TEXT');
    if (rTxt) {
      await styleTextNode(rTxt, TR_OUTLINE, 1.8, 1.5, '#FFFFFF');
      rTxt.fontName = { family: 'Fredoka One', style: 'Regular' };
      rTxt.characters = theme.label;
      rTxt.fontSize = dayNum === 7 ? 14 : 13;
      rTxt.textAlignHorizontal = 'CENTER';
      rTxt.resize(ribbonW - 12, 18);
    }

    // 4B. High-Contrast Dark Midnight Stage ('RewardIconPod') with Progressive Rarity Icons!
    let pod = card.children.find(c => c.name === 'RewardIconPod');
    const rawIcon = card.children.find(c => c.type === 'INSTANCE' && (c.name === 'Coin' || c.name === 'Gem'));
    if (!pod) {
      pod = figma.createFrame();
      pod.name = 'RewardIconPod';
      const ribIdx = card.children.indexOf(ribbon);
      card.insertChild(ribIdx + 1, pod);
    }
    if (rawIcon && rawIcon.parent === card) {
      rawIcon.remove();
    }
    // Clear existing pod children so we can populate progressive rarity clusters cleanly
    for (const ch of [...pod.children]) {
      ch.remove();
    }

    pod.layoutMode = 'HORIZONTAL';
    pod.primaryAxisAlignItems = 'CENTER';
    pod.counterAxisAlignItems = 'CENTER';
    pod.clipsContent = false;

    const podW = dayNum === 7
      ? Math.min(288, card.width - 36)
      : (dayNum >= 4 ? Math.min(144, card.width - 32) : 88);
    pod.resize(podW, 58);
    pod.cornerRadius = 16;
    pod.fills = linearGrad([
      [0.00, theme.stageTop],
      [1.00, theme.stageBot]
    ]);
    pod.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
    pod.strokeWeight = 2.4;
    pod.effects = [
      { type: 'INNER_SHADOW', color: { ...rgb(theme.stageRim), a: 0.75 }, offset: { x: 0, y: 2 }, radius: 0, visible: true, blendMode: 'NORMAL' },
      { type: 'INNER_SHADOW', color: { ...rgb(theme.stageRim), a: 0.45 }, offset: { x: 0, y: -3 }, radius: 0, visible: true, blendMode: 'NORMAL' },
      { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.88 }, offset: { x: 0, y: 2 }, radius: 0, visible: true, blendMode: 'NORMAL' }
    ];

    // Populate progressive icons per day!
    if (dayNum === 1 && coinMaster) {
      pod.itemSpacing = 0;
      const c1 = coinMaster.clone();
      c1.resize(40, 40);
      pod.appendChild(c1);
    } else if (dayNum === 2 && gemMaster) {
      pod.itemSpacing = 0;
      const g1 = gemMaster.clone();
      g1.resize(42, 42);
      pod.appendChild(g1);
    } else if (dayNum === 3 && coinMaster) {
      // Day 3 (Today): 2x Stacked Gold Coins!
      pod.itemSpacing = -10;
      const c1 = coinMaster.clone();
      c1.resize(36, 36);
      const c2 = coinMaster.clone();
      c2.resize(44, 44);
      pod.appendChild(c1);
      pod.appendChild(c2);
    } else if (dayNum === 4 && coinMaster && gemMaster) {
      // Day 4 (Rare): 2x Coins + 1x Gem cluster!
      pod.itemSpacing = -6;
      const c1 = coinMaster.clone();
      c1.resize(34, 34);
      const c2 = coinMaster.clone();
      c2.resize(42, 42);
      const g1 = gemMaster.clone();
      g1.resize(38, 38);
      pod.appendChild(c1);
      pod.appendChild(c2);
      pod.appendChild(g1);
    } else if (dayNum === 5 && coinMaster) {
      // Day 5 (Epic): 3x Gold Coin Treasure Fan!
      pod.itemSpacing = -8;
      const c1 = coinMaster.clone();
      c1.resize(34, 34);
      const c2 = coinMaster.clone();
      c2.resize(46, 46);
      const c3 = coinMaster.clone();
      c3.resize(34, 34);
      pod.appendChild(c1);
      pod.appendChild(c2);
      pod.appendChild(c3);
    } else if (dayNum === 6 && gemMaster) {
      // Day 6 (Epic+): 3x Diamond Pearl Cluster!
      pod.itemSpacing = -8;
      const g1 = gemMaster.clone();
      g1.resize(34, 34);
      const g2 = gemMaster.clone();
      g2.resize(46, 46);
      const g3 = gemMaster.clone();
      g3.resize(34, 34);
      pod.appendChild(g1);
      pod.appendChild(g2);
      pod.appendChild(g3);
    } else if (dayNum === 7) {
      // Day 7 (Legendary Grand Prize): 2x Coins + Big Overflowing 3D Treasure Chest + 2x Gems!
      pod.itemSpacing = 2;
      if (coinMaster) {
        const c1 = coinMaster.clone();
        c1.resize(32, 32);
        const c2 = coinMaster.clone();
        c2.resize(42, 42);
        pod.appendChild(c1);
        pod.appendChild(c2);
      }
      if (chestImg) {
        const chestBox = figma.createFrame();
        chestBox.name = 'GrandPrizeChestArt';
        chestBox.resize(68, 56);
        chestBox.fills = [{ type: 'IMAGE', scaleMode: 'FIT', imageHash: chestImg.hash }];
        chestBox.strokes = [];
        pod.appendChild(chestBox);
      }
      if (gemMaster) {
        const g1 = gemMaster.clone();
        g1.resize(42, 42);
        const g2 = gemMaster.clone();
        g2.resize(32, 32);
        pod.appendChild(g1);
        pod.appendChild(g2);
      }
    }
    mutated.push(pod.id);

    // 4C. Style Reward Amount Text ('500 Coins', '10,000 Coins + 100 Pearls', etc.)
    const cardTexts = card.children.filter(c => c.type === 'TEXT');
    for (const tx of cardTexts) {
      await styleTextNode(tx, TR_OUTLINE, 2.0, 2, theme.amountColor);
      tx.fontName = { family: 'Fredoka One', style: 'Regular' };
      tx.fontSize = dayNum === 7 ? 16 : 14;
      tx.textAlignHorizontal = 'CENTER';
    }

    // 4D. Style Bottom Status Button ('✓ CLAIMED', 'CLAIM!', 'LOCKED')
    const actBtn = card.children.find(c => c.type === 'INSTANCE' && c.name.startsWith('HitTarget'));
    if (actBtn) {
      actBtn.resize(actBtn.width, 36);
      const btnPal = dayNum <= 2
        ? REWARDS_PALETTE.BtnClaimed
        : (dayNum === 3 ? REWARDS_PALETTE.BtnReady : REWARDS_PALETTE.BtnLocked);
      styleInstanceJelly(actBtn, btnPal, 12, 4.5, 2.2);
      const plusInst = actBtn.findOne(n => n.type === 'INSTANCE' && n.name === 'Plus');
      if (plusInst) {
        plusInst.visible = false;
      }
      const btnTxt = actBtn.findOne(n => n.type === 'TEXT');
      if (btnTxt) {
        await styleTextNode(btnTxt, TR_OUTLINE, 1.8, 1.5, '#FFFFFF');
        btnTxt.fontName = { family: 'Fredoka One', style: 'Regular' };
        btnTxt.fontSize = 13;
        btnTxt.textAlignHorizontal = 'CENTER';
        if (dayNum <= 2) {
          btnTxt.characters = '✓ CLAIMED';
        } else if (dayNum === 3) {
          btnTxt.characters = 'CLAIM!';
        } else {
          btnTxt.characters = 'LOCKED';
        }
      }
    }
  }

  if (coinMaster) coinMaster.remove();
  if (gemMaster) gemMaster.remove();

  // 5. Bottom Footer Button ('HitTarget / CLAIM TODAY\'S REWARD')
  const footer = f.findOne(n => n.name === 'ActionFooter');
  if (footer) {
    const ctaBtn = footer.findOne(n => n.type === 'INSTANCE');
    if (ctaBtn) {
      styleInstanceJelly(ctaBtn, REWARDS_PALETTE.FooterCTA, 16, 6, 2.5);
      const plusInst = ctaBtn.findOne(n => n.type === 'INSTANCE' && n.name === 'Plus');
      if (plusInst) {
        plusInst.visible = false;
      }
      const ctaTxt = ctaBtn.findOne(n => n.type === 'TEXT');
      if (ctaTxt) {
        await styleTextNode(ctaTxt, TR_OUTLINE, 2.0, 2, '#FFFFFF');
        ctaTxt.fontName = { family: 'Fredoka One', style: 'Regular' };
        ctaTxt.fontSize = 16;
        ctaTxt.textAlignHorizontal = 'CENTER';
      }
    }
  }
}

await new Promise(r => setTimeout(r, 350));
const targetFrame = await figma.getNodeByIdAsync('14:12507');
let previewBase64 = null;
if (targetFrame) {
  figma.currentPage.selection = [targetFrame];
  figma.viewport.scrollAndZoomIntoView([targetFrame]);
  const bytes = await targetFrame.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 1 } });
  previewBase64 = figma.base64Encode(bytes);
}

return {
  ok: true,
  mutatedCount: mutated.length,
  targetFrameId: targetFrame ? targetFrame.id : null,
  previewBase64
};
`;
