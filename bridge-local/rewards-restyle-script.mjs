// Self-contained Figma Plugin API script that upgrades Daily Login ('Rewards / Existing / 1380×640'
// and all 9 'Rewards / Improved / *' frames) to the 3D Glossy Jelly Cushion artstyle
// using 100% the authentic TurtleRace color palette (#142E47 deep navy outlines, zero harsh red/brown).

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const closeIconPath = path.join(__dirname, 'data', 'images', 'TR_Toony_Icon_Close.png');
const CLOSE_ICON_B64 = fs.existsSync(closeIconPath)
  ? fs.readFileSync(closeIconPath).toString('base64')
  : '';

export const REWARDS_RESTYLE_SCRIPT = `
const CLOSE_ICON_B64 = '${CLOSE_ICON_B64}';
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

// 100% Authentic TurtleRace Daily Rewards Palette: [topBright, midMain, bottomRich, lip3D, specularEdge]
const REWARDS_PALETTE = {
  ModalShell:  ['#75F0FF', '#1E9FF5', '#0B63BD', '#063875', '#C7FAFF'],
  Header:      ['#5CE6FF', '#1478EB', '#08429C', '#04245C', '#C2F8FF'],
  CardClaimed: ['#F2FFF6', '#BDF7D0', '#6EE096', '#1B8A46', '#FFFFFF'],
  CardReady:   ['#FFFDF0', '#FFE266', '#FFA619', '#B85800', '#FFFFFF'],
  CardSky:     ['#F0FBFF', '#B5E8FF', '#58C4F5', '#0D6EB8', '#FFFFFF'],
  CardPurple:  ['#FAF0FF', '#E2B8FF', '#AC62F7', '#5812B0', '#FFFFFF'],
  CardGrand:   ['#FFF8DC', '#FFD44D', '#FF8819', '#AD3800', '#FFFFCC'],
  BtnClaimed:  ['#88FF2E', '#2BD130', '#109424', '#096116', '#DCFF9E'],
  BtnReady:    ['#FFF480', '#FFC72C', '#E69100', '#9E5800', '#FFFFCC'],
  BtnLocked:   ['#C2DCF2', '#87B0D1', '#5B86AB', '#385A7A', '#EBF5FF'],
  FooterCTA:   ['#88FF2E', '#2BD130', '#109424', '#096116', '#DCFF9E']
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
      color: { ...rgb(TR_OUTLINE), a: 0.85 },
      offset: { x: 0, y: shadowY },
      radius: 0,
      visible: true,
      blendMode: 'NORMAL'
    }
  ] : [];
  mutated.push(t.id);
}

// Helper for FRAME / COMPONENT nodes: injects 'Inner white rim' + 'Soft glossy cap'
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

// Helper for INSTANCE nodes (where insertChild is not allowed): uses 3D gradient + INNER_SHADOW bevels + DROP_SHADOW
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

  // 2. Header ('DAILY REWARDS') + New 3D Toony Close Icon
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
        { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.78 }, offset: { x: 0, y: 2 }, radius: 0, visible: true, blendMode: 'NORMAL' }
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

  // 4. Day 1 .. Day 7 Cards
  const dayCards = f.findAll(n => n.type === 'FRAME' && /^Day [1-7]$/i.test(n.name));
  for (const card of dayCards) {
    const dayNum = parseInt(card.name.replace(/[^0-9]/g, ''), 10) || 1;
    let cardPal = REWARDS_PALETTE.CardSky;
    if (dayNum <= 2) cardPal = REWARDS_PALETTE.CardClaimed;
    else if (dayNum === 3) cardPal = REWARDS_PALETTE.CardReady;
    else if (dayNum === 4) cardPal = REWARDS_PALETTE.CardSky;
    else if (dayNum === 5 || dayNum === 6) cardPal = REWARDS_PALETTE.CardPurple;
    else if (dayNum === 7) cardPal = REWARDS_PALETTE.CardGrand;

    card.resize(card.width, targetCardH);
    // Center-align card contents so icons, titles, and reward amounts look balanced & non-flat
    card.counterAxisAlignItems = 'CENTER';
    card.primaryAxisAlignItems = 'SPACE_BETWEEN';
    card.paddingTop = 10;
    card.paddingBottom = 12;
    card.paddingLeft = 12;
    card.paddingRight = 12;
    card.itemSpacing = 4;

    ensureJellyLayers(card, cardPal, 18, 6.5, 2.5, true);
    if (dayNum === 3 || dayNum === 7) {
      card.strokeWeight = 3;
      card.effects = [
        { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.92 }, offset: { x: 0, y: 4 }, radius: 0, visible: true, blendMode: 'NORMAL' },
        { type: 'DROP_SHADOW', color: { ...rgb('#FFB800'), a: 0.35 }, offset: { x: 0, y: 6 }, radius: 12, visible: true, blendMode: 'NORMAL' }
      ];
    }

    // Wrap or style the Coin/Gem icon inside a 3D Glossy Pedestal Pod ('RewardIconPod')
    let pod = card.children.find(c => c.name === 'RewardIconPod');
    const rawIcon = card.children.find(c => c.type === 'INSTANCE' && (c.name === 'Coin' || c.name === 'Gem'));
    const isDual = dayNum === 4 || dayNum === 7;
    if (!pod && rawIcon) {
      pod = figma.createFrame();
      pod.name = 'RewardIconPod';
      pod.layoutMode = 'HORIZONTAL';
      pod.primaryAxisAlignItems = 'CENTER';
      pod.counterAxisAlignItems = 'CENTER';
      pod.itemSpacing = 6;
      const rawIdx = card.children.indexOf(rawIcon);
      card.insertChild(rawIdx, pod);
      pod.appendChild(rawIcon);
      // For Day 4 ('3,000 Coins + 10 Pearls') and Day 7 ('10,000 Coins + 100 Pearls'), add a Gem icon next to Coin!
      if (isDual) {
        const gemSample = f.findOne(n => n.type === 'INSTANCE' && n.name === 'Gem');
        if (gemSample) {
          const gemClone = gemSample.clone();
          pod.appendChild(gemClone);
        }
      }
    }
    if (pod) {
      pod.resize(isDual ? 104 : 62, 54);
      for (const ic of pod.children) {
        if ('resize' in ic) ic.resize(40, 40);
      }
      pod.cornerRadius = 16;
      pod.fills = linearGrad([
        [0.00, '#FFFFFF'],
        [0.65, dayNum === 3 || dayNum === 7 ? '#FFF3B8' : '#E3F6FF'],
        [1.00, dayNum === 3 || dayNum === 7 ? '#FFDF75' : '#BCE8FA']
      ]);
      pod.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
      pod.strokeWeight = 2.2;
      pod.effects = [
        { type: 'INNER_SHADOW', color: { r: 1, g: 1, b: 1, a: 0.85 }, offset: { x: 0, y: 2 }, radius: 0, visible: true, blendMode: 'NORMAL' },
        { type: 'INNER_SHADOW', color: { ...rgb(cardPal[2]), a: 0.55 }, offset: { x: 0, y: -3 }, radius: 0, visible: true, blendMode: 'NORMAL' },
        { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.80 }, offset: { x: 0, y: 2 }, radius: 0, visible: true, blendMode: 'NORMAL' }
      ];
      mutated.push(pod.id);
    }

    // Style Day header text ('DAY 1' .. 'DAY 7 GRAND PRIZE') and Reward amount text ('500 Coins', etc.)
    const cardTexts = card.children.filter(c => c.type === 'TEXT');
    for (const tx of cardTexts) {
      const isDayHeader = /^DAY /i.test(tx.characters);
      const isPearlOnly = /Pearls/i.test(tx.characters) && !/Coins/i.test(tx.characters);
      const fillHex = isDayHeader ? '#FFFFFF' : (isPearlOnly ? '#80F5FF' : '#FFE23B');
      await styleTextNode(tx, TR_OUTLINE, isDayHeader ? 2.0 : 1.8, 2, fillHex);
      tx.fontName = { family: 'Fredoka One', style: 'Regular' };
      tx.fontSize = isDayHeader ? (dayNum === 7 ? 16 : 15) : (dayNum === 7 ? 15 : 13);
      tx.textAlignHorizontal = 'CENTER';
    }

    // Style the bottom status button inside the card ('HitTarget / ✓ CLAIMED', 'HitTarget / READY', 'HitTarget / LOCKED')
    const actBtn = card.children.find(c => c.type === 'INSTANCE' && c.name.startsWith('HitTarget'));
    if (actBtn) {
      actBtn.resize(actBtn.width, 38);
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
        btnTxt.fontSize = 14;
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
