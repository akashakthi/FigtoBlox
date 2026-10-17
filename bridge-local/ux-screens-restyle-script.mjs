// Self-contained Figma Plugin API script that overhauls the UX, layout, and 3D Glossy Jelly Cushion
// visuals across TurtleRace's core screens:
// 1. Global Design System Master Components (8:332 Header, 8:302 Close, 8:323..325 SectionTabs,
//    8:181..205 Action Buttons, 8:421..429 Rarity Badges, 8:473..519 Turtle Cards with Dark Showcase Stage)
// 2. RacePrep ('TURTLE RACE' 14:14574 & all responsive frames) -> Track-Matched 3-Leg Relay Board,
//    Terrain Match (+25% SPD) ribbons, compact 5-visible Stage Cards, and 100% visible Turtle Collection Grid
// 3. Daily Tasks ('DAILY TASKS' 14:12099 & all responsive frames) -> 3 zero-scroll 3D Jelly Quest Cards
//    with chunky progress bars, Trophy/Egg/Speed icons, and clear CLAIM! state
// 4. Duplicate Merger ('UPGRADE TURTLE' 14:10454) & Sell ('SELL' 14:3391) -> Horizontal 3D Fusion Stage
//    replacing developer math formulas with clear "+200 SPEED XP!" progression and unclipped inventory grid.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const closeIconPath = path.join(__dirname, 'data', 'images', 'TR_Toony_Icon_Close.png');
const CLOSE_ICON_B64 = fs.existsSync(closeIconPath)
  ? fs.readFileSync(closeIconPath).toString('base64')
  : '';

export const UX_SCREENS_RESTYLE_SCRIPT = `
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
const TR_SHADOW  = '#0A1929';

const PAL = {
  ModalShell: ['#75F0FF', '#1E9FF5', '#0B63BD', '#063875', '#C7FAFF'],
  Header:     ['#5CE6FF', '#1478EB', '#08429C', '#04245C', '#C2F8FF'],
  TabActive:  ['#FFF480', '#FFC72C', '#E69100', '#9E5800', '#FFFFCC'],
  TabInact:   ['#78A8E8', '#416FB0', '#284A80', '#183059', '#BFE0FF'],
  BtnPrimary: ['#FFE866', '#FFA814', '#E06600', '#8F3800', '#FFF8B8'],
  BtnEmerald: ['#88FF2E', '#2BD130', '#109424', '#096116', '#DCFF9E'],
  BtnRobux:   ['#63ECFF', '#1988F5', '#0A52B8', '#063580', '#B8F7FF'],
  BtnSecond:  ['#8AB8E6', '#4B78B0', '#2E5285', '#1B3359', '#C7E0FF'],
  BtnDanger:  ['#FF6678', '#E6223B', '#A80B22', '#6B0413', '#FFC2C9'],
  BtnDisable: ['#C2DCF2', '#87B0D1', '#5B86AB', '#3A5E82', '#E3F2FF'],

  // Terrain / Affinity Semantic Palettes
  TerrainLand:  ['#F2FFE8', '#BDF788', '#5CE024', '#168A1E', '#FFFFFF'],
  RibbonLand:   ['#88FF2E', '#24C92B', '#0D7A18'],
  StageLandTop: '#163B24',
  StageLandBot: '#0B2113',
  StageLandRim: '#5CE024',

  TerrainWater: ['#E8FBFF', '#85E8FF', '#19A8F5', '#0852A8', '#FFFFFF'],
  RibbonWater:  ['#5CE6FF', '#1988F5', '#0A47A1'],
  StageWaterTop:'#12345E',
  StageWaterBot:'#091C36',
  StageWaterRim:'#5CE6FF',

  TerrainSemi:  ['#EAFFF8', '#85FFE0', '#14C9A8', '#086B5E', '#FFFFFF'],
  RibbonSemi:   ['#5CFFE0', '#0FB89A', '#066E5C'],
  StageSemiTop: '#103D3D',
  StageSemiBot: '#072224',
  StageSemiRim: '#4DFFD2',

  // Rarity Card & Badge Palettes
  Rarity: {
    common:    { card: ['#F0FAFF', '#B5E6FF', '#58C0F5', '#0F6AB5', '#FFFFFF'], badge: ['#63D8FF', '#1E90FF', '#0B4FA8'], stageTop: '#1A3B63', stageBot: '#0E223B', rim: '#58C0F5' },
    uncommon:  { card: ['#F2FFE8', '#BDF794', '#5CE038', '#148A22', '#FFFFFF'], badge: ['#88FF2E', '#2BD130', '#0F801C'], stageTop: '#163D26', stageBot: '#0B2415', rim: '#5CE038' },
    rare:      { card: ['#EDF4FF', '#A8CCFF', '#4788F5', '#0F40A8', '#FFFFFF'], badge: ['#63B8FF', '#1968E6', '#0A358A'], stageTop: '#162F63', stageBot: '#0B1A3B', rim: '#63B8FF' },
    epic:      { card: ['#FAF0FF', '#DFA8FF', '#A64DF7', '#5210A3', '#FFFFFF'], badge: ['#E580FF', '#9B26E6', '#52098A'], stageTop: '#2B1452', stageBot: '#15072E', rim: '#D475FF' },
    legendary: { card: ['#FFFCE0', '#FFD84D', '#FF8C19', '#B33B00', '#FFFFCC'], badge: ['#FFF066', '#FFA600', '#B85000'], stageTop: '#2E1654', stageBot: '#14082B', rim: '#FFD438' }
  }
};

async function styleTextNode(t, strokeHex = TR_OUTLINE, strokeW = 1.8, shadowY = 2, fillHex = '#FFFFFF') {
  if (!t || t.type !== 'TEXT') return;
  try {
    if (t.fontName && t.fontName !== figma.mixed) {
      await figma.loadFontAsync(t.fontName);
    }
  } catch (_) {}
  t.fills = [{ type: 'SOLID', color: rgb(fillHex) }];
  if (strokeW > 0) {
    t.strokes = [{ type: 'SOLID', color: rgb(strokeHex) }];
    t.strokeWeight = strokeW;
    t.strokeJoin = 'ROUND';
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
  const inset = Math.max(2.2, strokeW);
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
  rim.strokes = [{ type: 'SOLID', color: rgb(edge || '#FFFFFF'), opacity: 0.85 }];
  rim.strokeWeight = 1.5;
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
  gloss.x = inset + 3;
  gloss.y = inset + 2;
  gloss.resize(Math.max(8, n.width - (inset + 3) * 2), Math.max(6, Math.min(36, Math.round((n.height - bottomLip - inset) * 0.35))));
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

function styleInstanceJelly(inst, pal, radius = 14, bottomLip = 5, strokeW = 2.4) {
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
    { type: 'INNER_SHADOW', color: { r: 1, g: 1, b: 1, a: 0.65 }, offset: { x: 0, y: 2.5 }, radius: 0, visible: true, blendMode: 'NORMAL' },
    { type: 'INNER_SHADOW', color: { ...rgb(lip), a: 0.92 }, offset: { x: 0, y: -bottomLip }, radius: 0, visible: true, blendMode: 'NORMAL' },
    { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.88 }, offset: { x: 0, y: 2.5 }, radius: 0, visible: true, blendMode: 'NORMAL' }
  ];
  mutated.push(inst.id);
}

function safeResize(n, w, h) {
  if (!n || typeof n.resize !== 'function') return;
  try {
    n.resize(Math.max(4, w), Math.max(4, h));
  } catch (_) {}
}

const closeImg = CLOSE_ICON_B64 ? figma.createImage(figma.base64Decode(CLOSE_ICON_B64)) : null;

// ============================================================================
// PART 1: UPGRADE GLOBAL DESIGN SYSTEM MASTER COMPONENTS (8:*)
// ============================================================================
const masterHeader = await figma.getNodeByIdAsync('8:332');
if (masterHeader) {
  styleInstanceJelly(masterHeader, PAL.Header, 16, 6, 2.5);
  const mhTitle = masterHeader.findOne(n => n.type === 'TEXT');
  if (mhTitle) {
    await styleTextNode(mhTitle, TR_OUTLINE, 2.2, 2, '#FFFFFF');
    mhTitle.fontName = { family: 'Fredoka One', style: 'Regular' };
  }
  const mhClose = masterHeader.findOne(n => n.type === 'INSTANCE');
  if (mhClose && closeImg) {
    safeResize(mhClose, 40, 40);
    mhClose.cornerRadius = 12;
    mhClose.fills = [{ type: 'IMAGE', scaleMode: 'FIT', imageHash: closeImg.hash }];
    mhClose.strokes = [];
    for (const ch of mhClose.children) ch.visible = false;
  }
}

for (const closeCompId of ['8:302', '8:303']) {
  const cc = await figma.getNodeByIdAsync(closeCompId);
  if (cc && closeImg) {
    cc.cornerRadius = 12;
    cc.fills = [{ type: 'IMAGE', scaleMode: 'FIT', imageHash: closeImg.hash }];
    cc.strokes = [];
    for (const ch of cc.children) ch.visible = false;
  }
}

// SectionTab Master Components (8:323 Inactive, 8:324 Active, 8:325 Disabled)
for (const [tabId, pal] of [['8:323', PAL.TabInact], ['8:324', PAL.TabActive], ['8:325', PAL.BtnDisable]]) {
  const tc = await figma.getNodeByIdAsync(tabId);
  if (tc) {
    styleInstanceJelly(tc, pal, 14, 5, 2.4);
    const tt = tc.findOne(n => n.type === 'TEXT');
    if (tt) {
      await styleTextNode(tt, TR_OUTLINE, 1.8, 1.5, '#FFFFFF');
      tt.fontName = { family: 'Fredoka One', style: 'Regular' };
    }
  }
}

// Action Button Master Components (8:181..8:205)
const actionBtnMap = [
  ['8:181', PAL.BtnPrimary], ['8:182', PAL.BtnPrimary], ['8:183', PAL.BtnPrimary], ['8:184', PAL.BtnDisable], ['8:185', PAL.BtnDisable],
  ['8:186', PAL.BtnEmerald], ['8:187', PAL.BtnEmerald], ['8:188', PAL.BtnEmerald], ['8:189', PAL.BtnDisable], ['8:190', PAL.BtnDisable],
  ['8:191', PAL.BtnRobux],   ['8:192', PAL.BtnRobux],   ['8:193', PAL.BtnRobux],   ['8:194', PAL.BtnDisable], ['8:195', PAL.BtnDisable],
  ['8:196', PAL.BtnDanger],  ['8:197', PAL.BtnDanger],  ['8:198', PAL.BtnDanger],  ['8:199', PAL.BtnDisable], ['8:200', PAL.BtnDisable],
  ['8:201', PAL.BtnSecond],  ['8:202', PAL.BtnSecond],  ['8:203', PAL.BtnSecond],  ['8:204', PAL.BtnDisable], ['8:205', PAL.BtnDisable]
];
for (const [bid, pal] of actionBtnMap) {
  const bc = await figma.getNodeByIdAsync(bid);
  if (bc) {
    styleInstanceJelly(bc, pal, 14, 5, 2.4);
    const bt = bc.findOne(n => n.type === 'TEXT');
    if (bt) {
      await styleTextNode(bt, TR_OUTLINE, 1.8, 1.5, '#FFFFFF');
      bt.fontName = { family: 'Fredoka One', style: 'Regular' };
    }
  }
}

// Rarity Badge Master Components (8:421..8:429)
const rarityBadgeIds = [
  ['8:421', 'common'],
  ['8:423', 'uncommon'],
  ['8:425', 'rare'],
  ['8:427', 'epic'],
  ['8:429', 'legendary']
];
for (const [rbId, rKey] of rarityBadgeIds) {
  const rb = await figma.getNodeByIdAsync(rbId);
  if (rb) {
    const rp = PAL.Rarity[rKey];
    rb.cornerRadius = 10;
    rb.fills = linearGrad([
      [0.00, rp.badge[0]],
      [0.55, rp.badge[1]],
      [1.00, rp.badge[2]]
    ]);
    rb.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
    rb.strokeWeight = 1.8;
    rb.effects = [
      { type: 'INNER_SHADOW', color: { r: 1, g: 1, b: 1, a: 0.55 }, offset: { x: 0, y: 1.5 }, radius: 0, visible: true, blendMode: 'NORMAL' },
      { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.85 }, offset: { x: 0, y: 1.5 }, radius: 0, visible: true, blendMode: 'NORMAL' }
    ];
    const rbt = rb.findOne(n => n.type === 'TEXT');
    if (rbt) {
      await styleTextNode(rbt, TR_OUTLINE, 1.5, 1, '#FFFFFF');
      rbt.fontName = { family: 'Fredoka One', style: 'Regular' };
      rbt.textAlignHorizontal = 'CENTER';
    }
  }
}

// TurtleBase (8:473..8:477) & StoreOutcome (8:515..8:519) Master Components -> 3D Jelly + Dark Showcase Stage!
const turtleCardIds = [
  ['8:473', 'common'], ['8:474', 'uncommon'], ['8:475', 'rare'], ['8:476', 'epic'], ['8:477', 'legendary'],
  ['8:515', 'common'], ['8:516', 'uncommon'], ['8:517', 'rare'], ['8:518', 'epic'], ['8:519', 'legendary']
];
for (const [tcId, rKey] of turtleCardIds) {
  const tc = await figma.getNodeByIdAsync(tcId);
  if (!tc) continue;
  const rp = PAL.Rarity[rKey];
  styleInstanceJelly(tc, rp.card, 16, 5.5, 2.4);
  tc.counterAxisAlignItems = 'CENTER';
  tc.paddingTop = 6;
  tc.paddingBottom = 8;
  tc.itemSpacing = 3;
  const nameTxt = tc.children.find(c => c.type === 'TEXT' && c.name === 'Name');
  if (nameTxt) {
    await styleTextNode(nameTxt, TR_OUTLINE, 1.8, 1.5, '#FFFFFF');
    nameTxt.fontName = { family: 'Fredoka One', style: 'Regular' };
    nameTxt.fontSize = 12;
    nameTxt.textAlignHorizontal = 'CENTER';
  }
  const statsTxt = tc.children.find(c => c.type === 'TEXT' && c.name === 'Stats');
  if (statsTxt) {
    await styleTextNode(statsTxt, TR_OUTLINE, 1.6, 1.5, '#FFE23B');
    statsTxt.fontName = { family: 'Fredoka One', style: 'Regular' };
    statsTxt.fontSize = 11;
    statsTxt.textAlignHorizontal = 'CENTER';
  }
  const previewHolder = tc.children.find(c => c.type === 'INSTANCE' && !['common', 'uncommon', 'rare', 'epic', 'legendary'].includes(c.name.toLowerCase()));
  if (previewHolder) {
    if (tcId.startsWith('8:47')) {
      safeResize(previewHolder, tc.width - 18, 68);
    }
    previewHolder.cornerRadius = 14;
    previewHolder.fills = linearGrad([
      [0.00, rp.stageTop],
      [1.00, rp.stageBot]
    ]);
    previewHolder.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
    previewHolder.strokeWeight = 2;
    previewHolder.effects = [
      { type: 'INNER_SHADOW', color: { ...rgb(rp.rim), a: 0.65 }, offset: { x: 0, y: 2 }, radius: 0, visible: true, blendMode: 'NORMAL' },
      { type: 'INNER_SHADOW', color: { ...rgb(rp.rim), a: 0.40 }, offset: { x: 0, y: -2 }, radius: 0, visible: true, blendMode: 'NORMAL' }
    ];
  }
}

// Helper to style modal shell, header, and recessed wells on any screen
async function styleModalChrome(f) {
  const shell = f.findOne(n => n.name === 'ModalShell');
  if (shell) {
    ensureJellyLayers(shell, PAL.ModalShell, 24, 9, 3.5, true);
    shell.effects = [
      { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.94 }, offset: { x: 0, y: 7 }, radius: 0, visible: true, blendMode: 'NORMAL' },
      { type: 'DROP_SHADOW', color: { ...rgb(TR_SHADOW), a: 0.38 }, offset: { x: 0, y: 14 }, radius: 22, visible: true, blendMode: 'NORMAL' }
    ];
  }
  const header = f.findOne(n => n.name === 'Header');
  if (header) {
    header.paddingLeft = 14;
    header.paddingRight = 8;
    header.counterAxisAlignItems = 'CENTER';
    styleInstanceJelly(header, PAL.Header, 16, 6, 2.5);
    const title = header.findOne(n => n.type === 'TEXT');
    if (title) {
      await styleTextNode(title, TR_OUTLINE, 2.2, 2, '#FFFFFF');
      title.fontName = { family: 'Fredoka One', style: 'Regular' };
    }
    const closeBtn = header.findOne(n => n.type === 'INSTANCE' && n.name.startsWith('Close'));
    if (closeBtn && closeImg) {
      safeResize(closeBtn, 40, 40);
      closeBtn.cornerRadius = 12;
      closeBtn.fills = [{ type: 'IMAGE', scaleMode: 'FIT', imageHash: closeImg.hash }];
      closeBtn.strokes = [];
      for (const ch of closeBtn.children) ch.visible = false;
    }
  }
  for (const wellName of ['Content', 'StagePanel', 'TeamPanel']) {
    const well = f.findOne(n => n.type === 'FRAME' && n.name === wellName);
    if (well) {
      well.cornerRadius = 18;
      well.fills = linearGrad([
        [0.00, '#BCE8FA'],
        [0.10, '#DEF5FF'],
        [1.00, '#F5FCFF']
      ]);
      well.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
      well.strokeWeight = 2.5;
      well.effects = [
        { type: 'INNER_SHADOW', color: { ...rgb('#1988F5'), a: 0.30 }, offset: { x: 0, y: 3 }, radius: 0, visible: true, blendMode: 'NORMAL' }
      ];
    }
  }
}

// ============================================================================
// PART 2: REDESIGN 'TURTLE RACE' (RacePrep — Track-Matched Relay UX & Layout)
// ============================================================================
const racePrepIds = [
  '14:14574', // RacePrep / Improved / 1380x640 (Primary Showcase)
  '14:14156', // RacePrep / Existing / 1380x640
  '14:14365', // RacePrep / Improved / 1440x900
  '14:14783', // RacePrep / Improved / 1280x720
  '14:14992'  // RacePrep / Improved / 1024x768
];

const STAGE_META = {
  'Stage 1-1':    { pal: PAL.TerrainLand,  title: '✓ STAGE 1-1  ·  ★★★', desc: '🌿 Land ➔ 🌊 Water ➔ 🐸 Semi  ·  Best 53.3s', descColor: '#FFE23B' },
  'Stage 1-2':    { pal: PAL.TerrainLand,  title: '✓ STAGE 1-2  ·  ★★★', desc: '🌊 Water ➔ 🌿 Land ➔ 🐸 Semi  ·  Best 53.3s', descColor: '#FFE23B' },
  'Stage 1-3':    { pal: PAL.TerrainLand,  title: '✓ STAGE 1-3  ·  ★★☆', desc: '🌿 Land ➔ 🐸 Semi ➔ 🌊 Water  ·  Best 59.5s', descColor: '#FFE23B' },
  'Stage 1-4':    { pal: PAL.Rarity.legendary.card, title: '★ STAGE 1-4  ·  SELECTED', desc: '🌿 Land ➔ 🌊 Water ➔ 🐸 Semi  ·  Rival 62.7s', descColor: '#FFFFFF' },
  'Stage Boss 1': { pal: PAL.Rarity.epic.card,      title: '👑 STAGE BOSS 1', desc: '🔒 Clear Stage 1-4 to Unlock Boss!', descColor: '#FFE23B' },
  'Stage 2-1':    { pal: PAL.BtnDisable,            title: '🔒 STAGE 2-1',    desc: '🔒 Defeat Boss 1 to Enter World 2', descColor: '#E3F2FF' }
};

const SLOT_META = [
  {
    cardPal: PAL.TerrainLand,
    ribbonPal: PAL.RibbonLand,
    ribbonLabel: '🌿 LEG 1 · LAND  [✓ +25% SPD]',
    stageTop: PAL.StageLandTop,
    stageBot: PAL.StageLandBot,
    stageRim: PAL.StageLandRim,
    statsText: '⚡ SPD 145  ·  ❤ STA 120'
  },
  {
    cardPal: PAL.TerrainWater,
    ribbonPal: PAL.RibbonWater,
    ribbonLabel: '🌊 LEG 2 · WATER  [✓ +25% SPD]',
    stageTop: PAL.StageWaterTop,
    stageBot: PAL.StageWaterBot,
    stageRim: PAL.StageWaterRim,
    statsText: '⚡ SPD 138  ·  ❤ STA 115'
  },
  {
    cardPal: PAL.TerrainSemi,
    ribbonPal: PAL.RibbonSemi,
    ribbonLabel: '🐸 LEG 3 · SEMI  [✓ +25% SPD]',
    stageTop: PAL.StageSemiTop,
    stageBot: PAL.StageSemiBot,
    stageRim: PAL.StageSemiRim,
    statsText: '⚡ SPD 132  ·  ❤ STA 110'
  }
];

for (const fid of racePrepIds) {
  const f = await figma.getNodeByIdAsync(fid);
  if (!f) continue;
  await styleModalChrome(f);

  // 2A. Left StagePanel -> Compact 62px 3D Jelly Stage Cards + Golden World Header Ribbon
  const stagePanel = f.findOne(n => n.name === 'StagePanel');
  if (stagePanel) {
    const sc = stagePanel.findOne(n => n.name === 'ScrollContent');
    if (sc) {
      sc.itemSpacing = 7;
      sc.paddingTop = 8;
      sc.paddingBottom = 8;
      const worldTxt = sc.children.find(c => c.type === 'TEXT' && c.characters.includes('WORLD'));
      let worldRibbon = sc.children.find(c => c.name === 'WorldHeaderRibbon');
      if (!worldRibbon && worldTxt) {
        worldRibbon = figma.createFrame();
        worldRibbon.name = 'WorldHeaderRibbon';
        worldRibbon.layoutMode = 'HORIZONTAL';
        worldRibbon.primaryAxisAlignItems = 'CENTER';
        worldRibbon.counterAxisAlignItems = 'CENTER';
        sc.insertChild(0, worldRibbon);
        worldRibbon.appendChild(worldTxt);
      }
      if (worldRibbon) {
        safeResize(worldRibbon, sc.width, 30);
        styleInstanceJelly(worldRibbon, PAL.TabActive, 10, 3.5, 2);
        const wt = worldRibbon.findOne(n => n.type === 'TEXT');
        if (wt) {
          await styleTextNode(wt, TR_OUTLINE, 1.8, 1.5, '#FFFFFF');
          wt.fontName = { family: 'Fredoka One', style: 'Regular' };
          wt.characters = '🏆 WORLD 1  ·  ★ 9 / 15 MEDALS';
          wt.fontSize = 13;
          wt.textAlignHorizontal = 'CENTER';
          safeResize(wt, sc.width - 12, 18);
        }
      }

      for (const stCard of sc.children.filter(c => c.type === 'FRAME' && c.name.startsWith('Stage '))) {
        const meta = STAGE_META[stCard.name] || STAGE_META['Stage 1-1'];
        safeResize(stCard, sc.width, 62);
        stCard.paddingTop = 7;
        stCard.paddingBottom = 9;
        stCard.paddingLeft = 10;
        stCard.paddingRight = 10;
        stCard.itemSpacing = 2;
        stCard.primaryAxisAlignItems = 'CENTER';
        ensureJellyLayers(stCard, meta.pal, 14, 5, stCard.name === 'Stage 1-4' ? 2.8 : 2.2, true);

        const stTitle = stCard.children.find(c => c.type === 'TEXT' && c.name === 'Title');
        if (stTitle) {
          await styleTextNode(stTitle, TR_OUTLINE, 1.8, 1.5, '#FFFFFF');
          stTitle.fontName = { family: 'Fredoka One', style: 'Regular' };
          stTitle.characters = meta.title;
          stTitle.fontSize = 13;
        }
        const stDesc = stCard.children.find(c => c.type === 'TEXT' && c.name === 'Description');
        if (stDesc) {
          await styleTextNode(stDesc, TR_OUTLINE, 1.5, 1, meta.descColor);
          stDesc.fontName = { family: 'Fredoka One', style: 'Regular' };
          stDesc.characters = meta.desc;
          stDesc.fontSize = 11;
        }
      }
    }
  }

  // 2B. Right TeamPanel -> Relay Track Order Banner + 3 Track-Matched Slots (144px) + Unclipped Turtle Roster!
  const teamPanel = f.findOne(n => n.name === 'TeamPanel');
  if (teamPanel) {
    const tc = teamPanel.findOne(n => n.name === 'ScrollContent');
    if (tc) {
      tc.itemSpacing = 6;
      tc.paddingTop = 6;
      tc.paddingBottom = 8;

      const relayTxt = tc.children.find(c => c.type === 'TEXT' && c.characters.includes('RACE TEAM'));
      let relayRibbon = tc.children.find(c => c.name === 'RelayHeaderRibbon');
      if (!relayRibbon && relayTxt) {
        relayRibbon = figma.createFrame();
        relayRibbon.name = 'RelayHeaderRibbon';
        relayRibbon.layoutMode = 'HORIZONTAL';
        relayRibbon.primaryAxisAlignItems = 'CENTER';
        relayRibbon.counterAxisAlignItems = 'CENTER';
        tc.insertChild(0, relayRibbon);
        relayRibbon.appendChild(relayTxt);
      }
      if (relayRibbon) {
        safeResize(relayRibbon, tc.width, 28);
        relayRibbon.cornerRadius = 10;
        relayRibbon.fills = linearGrad([
          [0.00, '#1A3B63'],
          [1.00, '#0E223B']
        ]);
        relayRibbon.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
        relayRibbon.strokeWeight = 2;
        relayRibbon.effects = [
          { type: 'INNER_SHADOW', color: { ...rgb('#FFD438'), a: 0.65 }, offset: { x: 0, y: 1.5 }, radius: 0, visible: true, blendMode: 'NORMAL' }
        ];
        const rt = relayRibbon.findOne(n => n.type === 'TEXT');
        if (rt) {
          await styleTextNode(rt, TR_OUTLINE, 1.6, 1.5, '#FFE23B');
          rt.fontName = { family: 'Fredoka One', style: 'Regular' };
          rt.characters = '🏁 STAGE 1-4 RELAY TRACK:    [1] 🌿 LAND START   ➔   ⚡ QTE   ➔   [2] 🌊 WATER   ➔   ⚡ QTE   ➔   [3] 🐸 SEMI FINISH';
          rt.fontSize = 12;
          rt.textAlignHorizontal = 'CENTER';
          safeResize(rt, tc.width - 16, 16);
        }
      }

      // 3 Ordered Team Slots -> Compact 144px Track-Matched Relay Cards!
      const slotsRow = tc.findOne(n => n.name === 'OrderedTeamSlots');
      if (slotsRow && slotsRow.layoutMode === 'HORIZONTAL') {
        safeResize(slotsRow, slotsRow.width, 144);
        const slotCards = slotsRow.children.filter(c => c.type === 'FRAME');
        for (let i = 0; i < slotCards.length; i++) {
          const scard = slotCards[i];
          const sm = SLOT_META[i] || SLOT_META[0];
          safeResize(scard, scard.width, 144);
          scard.paddingTop = 6;
          scard.paddingBottom = 8;
          scard.paddingLeft = 8;
          scard.paddingRight = 8;
          scard.itemSpacing = 3;
          scard.counterAxisAlignItems = 'CENTER';
          scard.primaryAxisAlignItems = 'SPACE_BETWEEN';
          ensureJellyLayers(scard, sm.cardPal, 16, 5.5, 2.5, true);

          // Slot Header Ribbon ('🌿 LEG 1 · LAND  [✓ +25% SPD]')
          let sTitle = scard.children.find(c => c.type === 'TEXT' && c.name === 'Title');
          let sRibbon = scard.children.find(c => c.name === 'SlotHeaderRibbon');
          if (!sRibbon) {
            sRibbon = figma.createFrame();
            sRibbon.name = 'SlotHeaderRibbon';
            sRibbon.layoutMode = 'HORIZONTAL';
            sRibbon.primaryAxisAlignItems = 'CENTER';
            sRibbon.counterAxisAlignItems = 'CENTER';
            const insIdx = sTitle ? scard.children.indexOf(sTitle) : 2;
            scard.insertChild(insIdx, sRibbon);
            if (sTitle) sRibbon.appendChild(sTitle);
          }
          const srW = Math.max(120, scard.width - 18);
          safeResize(sRibbon, srW, 22);
          sRibbon.cornerRadius = 8;
          sRibbon.fills = linearGrad([
            [0.00, sm.ribbonPal[0]],
            [0.55, sm.ribbonPal[1]],
            [1.00, sm.ribbonPal[2]]
          ]);
          sRibbon.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
          sRibbon.strokeWeight = 1.8;
          const srt = sRibbon.findOne(n => n.type === 'TEXT');
          if (srt) {
            await styleTextNode(srt, TR_OUTLINE, 1.6, 1, '#FFFFFF');
            srt.fontName = { family: 'Fredoka One', style: 'Regular' };
            srt.characters = sm.ribbonLabel;
            srt.fontSize = 11;
            srt.textAlignHorizontal = 'CENTER';
            safeResize(srt, srW - 8, 15);
          }

          // Dark Midnight Showcase Stage for the Turtle Preview
          const tInst = scard.children.find(c => c.type === 'INSTANCE');
          if (tInst) {
            safeResize(tInst, scard.width - 20, 56);
            tInst.cornerRadius = 12;
            tInst.fills = linearGrad([
              [0.00, sm.stageTop],
              [1.00, sm.stageBot]
            ]);
            tInst.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
            tInst.strokeWeight = 2;
            tInst.effects = [
              { type: 'INNER_SHADOW', color: { ...rgb(sm.stageRim), a: 0.70 }, offset: { x: 0, y: 2 }, radius: 0, visible: true, blendMode: 'NORMAL' }
            ];
          }

          const descTxt = scard.children.find(c => c.type === 'TEXT' && c.name === 'Description');
          if (descTxt) {
            await styleTextNode(descTxt, TR_OUTLINE, 1.8, 1.5, '#FFFFFF');
            descTxt.fontName = { family: 'Fredoka One', style: 'Regular' };
            descTxt.fontSize = 13;
            descTxt.textAlignHorizontal = 'CENTER';
          }
          const stTxt = scard.children.find(c => c.type === 'TEXT' && c.name !== 'Title' && c.name !== 'Description');
          if (stTxt) {
            await styleTextNode(stTxt, TR_OUTLINE, 1.6, 1.5, '#FFE23B');
            stTxt.fontName = { family: 'Fredoka One', style: 'Regular' };
            stTxt.characters = sm.statsText;
            stTxt.fontSize = 12;
            stTxt.textAlignHorizontal = 'CENTER';
          }
        }
      }

      // Action row ('StartingAndPractice' -> 36px height)
      const spRow = tc.findOne(n => n.name === 'StartingAndPractice');
      if (spRow) {
        safeResize(spRow, spRow.width, 36);
        const btns = spRow.children.filter(c => c.type === 'INSTANCE');
        if (btns[0]) {
          safeResize(btns[0], btns[0].width, 36);
          styleInstanceJelly(btns[0], PAL.TabActive, 12, 4, 2.2);
          const t0 = btns[0].findOne(n => n.type === 'TEXT');
          if (t0) {
            await styleTextNode(t0, TR_OUTLINE, 1.8, 1.5, '#FFFFFF');
            t0.fontName = { family: 'Fredoka One', style: 'Regular' };
            t0.characters = '⚡ AUTO BEST TEAM';
            t0.fontSize = 13;
          }
        }
        if (btns[1]) {
          safeResize(btns[1], btns[1].width, 36);
          styleInstanceJelly(btns[1], PAL.BtnRobux, 12, 4, 2.2);
          const t1 = btns[1].findOne(n => n.type === 'TEXT');
          if (t1) {
            await styleTextNode(t1, TR_OUTLINE, 1.8, 1.5, '#FFFFFF');
            t1.fontName = { family: 'Fredoka One', style: 'Regular' };
            t1.characters = '🎯 PRACTICE QTE';
            t1.fontSize = 13;
          }
        }
      }

      // Filter Tabs ('SectionTabs' -> 34px height with Semantic Terrain Colors!)
      const secTabs = tc.findOne(n => n.name === 'SectionTabs');
      if (secTabs) {
        safeResize(secTabs, secTabs.width, 34);
        const tabMeta = [
          ['★ ALL TURTLES', PAL.TabActive],
          ['🌿 LAND',       PAL.RibbonLand.concat(['#094D10'])],
          ['🌊 WATER',      PAL.RibbonWater.concat(['#062B66'])],
          ['🐸 SEMI',       PAL.RibbonSemi.concat(['#044237'])]
        ];
        const tabKids = secTabs.children.filter(c => c.type === 'INSTANCE');
        for (let i = 0; i < tabKids.length; i++) {
          const tk = tabKids[i];
          const [lbl, pal] = tabMeta[i] || tabMeta[0];
          safeResize(tk, tk.width, 34);
          styleInstanceJelly(tk, pal, 10, 4, 2);
          const tt = tk.findOne(n => n.type === 'TEXT');
          if (tt) {
            await styleTextNode(tt, TR_OUTLINE, 1.6, 1.5, '#FFFFFF');
            tt.fontName = { family: 'Fredoka One', style: 'Regular' };
            tt.characters = lbl;
            tt.fontSize = 12;
          }
        }
      }

      // Compact TurtleGridRow to 164px height so the first row of 5 turtles is 100% visible!
      for (const gridRow of tc.findAll(n => n.type === 'FRAME' && n.name === 'TurtleGridRow')) {
        safeResize(gridRow, gridRow.width, 164);
        for (const tCard of gridRow.children.filter(c => c.type === 'INSTANCE')) {
          safeResize(tCard, tCard.width, 164);
          tCard.paddingTop = 6;
          tCard.paddingBottom = 8;
          tCard.itemSpacing = 3;
          const badgeChild = tCard.children.find(c => c.type === 'INSTANCE' && ['common', 'uncommon', 'rare', 'epic', 'legendary'].includes(c.name.toLowerCase()));
          const rKey = badgeChild ? badgeChild.name.toLowerCase() : 'common';
          const rp = PAL.Rarity[rKey] || PAL.Rarity.common;
          const prev = tCard.children.find(c => c.type === 'INSTANCE' && !['common', 'uncommon', 'rare', 'epic', 'legendary'].includes(c.name.toLowerCase()));
          if (prev) {
            prev.cornerRadius = 12;
            prev.fills = linearGrad([
              [0.00, rp.stageTop],
              [1.00, rp.stageBot]
            ]);
            prev.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
            prev.strokeWeight = 2;
            prev.effects = [
              { type: 'INNER_SHADOW', color: { ...rgb(rp.rim), a: 0.65 }, offset: { x: 0, y: 2 }, radius: 0, visible: true, blendMode: 'NORMAL' }
            ];
          }
          const nm = tCard.children.find(c => c.type === 'TEXT' && c.name === 'Name');
          if (nm) {
            nm.fontSize = 12;
          }
          const st = tCard.children.find(c => c.type === 'TEXT' && c.name === 'Stats');
          if (st) {
            st.characters = '⚡ SPD 120  ·  ❤ STA 100';
            st.fontSize = 11;
          }
        }
      }
    }
  }

  // 2C. Bottom ActionFooter ('START RACE') -> Vibrant Emerald-Lime 3D Jelly CTA!
  const footer = f.findOne(n => n.name === 'ActionFooter');
  if (footer) {
    const startBtn = footer.findOne(n => n.type === 'INSTANCE');
    if (startBtn) {
      styleInstanceJelly(startBtn, PAL.BtnEmerald, 16, 6, 2.5);
      const stTxt = startBtn.findOne(n => n.type === 'TEXT');
      if (stTxt) {
        await styleTextNode(stTxt, TR_OUTLINE, 2.0, 2, '#FFFFFF');
        stTxt.fontName = { family: 'Fredoka One', style: 'Regular' };
        stTxt.characters = '🏁 START RACE!';
        stTxt.fontSize = 17;
      }
    }
  }
}

// ============================================================================
// PART 3: REDESIGN 'DAILY TASKS' (Tasks — 3 Zero-Scroll 3D Jelly Quest Strips)
// ============================================================================
const taskFrameIds = [
  '14:12099', // Tasks / Improved / 1380x640
  '14:11997', // Tasks / Existing / 1380x640
  '14:12048', // Tasks / Improved / 1440x900
  '14:12150', // Tasks / Improved / 1280x720
  '14:12201'  // Tasks / Improved / 1024x768
];

const QUEST_THEMES = [
  {
    cardPal: PAL.Rarity.legendary.card,
    title: '🏆 MENANGKAN 3 BALAPAN',
    desc: 'Menangkan 3 balapan melawan rival di lintasan.',
    reward: '💰 +500 Coins   ·   💎 +5 Pearls',
    pct: 1.0,
    barPal: PAL.RibbonLand,
    btnPal: PAL.BtnEmerald,
    btnText: '✓ CLAIM!'
  },
  {
    cardPal: PAL.TerrainWater,
    title: '🥚 TETASKAN 2 TELUR KURA-KURA',
    desc: 'Buka 2 telur di Egg Shop untuk memperluas koleksimu.',
    reward: '💰 +600 Coins   ·   💎 +6 Pearls',
    pct: 0.5,
    barPal: PAL.RibbonWater,
    btnPal: PAL.BtnRobux,
    btnText: '1 / 2  ·  GO!'
  },
  {
    cardPal: PAL.Rarity.epic.card,
    title: '⚡ TEMPUH JARAK 500 STUDS',
    desc: 'Berlari menempuh total jarak 500 studs di lintasan balap.',
    reward: '💰 +350 Coins   ·   💎 +4 Pearls',
    pct: 0.64,
    barPal: ['#E580FF', '#9B26E6', '#52098A'],
    btnPal: PAL.BtnPrimary,
    btnText: '320 / 500'
  }
];

for (const fid of taskFrameIds) {
  const f = await figma.getNodeByIdAsync(fid);
  if (!f) continue;
  await styleModalChrome(f);

  const sc = f.findOne(n => n.name === 'ScrollContent');
  if (sc) {
    sc.itemSpacing = 8;
    sc.paddingTop = 8;
    sc.paddingBottom = 8;

    const resetTxt = sc.children.find(c => c.type === 'TEXT' && c.characters.includes('RESET'));
    let resetRibbon = sc.children.find(c => c.name === 'ResetTimerRibbon');
    if (!resetRibbon && resetTxt) {
      resetRibbon = figma.createFrame();
      resetRibbon.name = 'ResetTimerRibbon';
      resetRibbon.layoutMode = 'HORIZONTAL';
      resetRibbon.primaryAxisAlignItems = 'CENTER';
      resetRibbon.counterAxisAlignItems = 'CENTER';
      sc.insertChild(0, resetRibbon);
      resetRibbon.appendChild(resetTxt);
    }
    if (resetRibbon) {
      safeResize(resetRibbon, sc.width, 28);
      resetRibbon.cornerRadius = 10;
      resetRibbon.fills = linearGrad([
        [0.00, '#1A3B63'],
        [1.00, '#0E223B']
      ]);
      resetRibbon.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
      resetRibbon.strokeWeight = 2;
      const rt = resetRibbon.findOne(n => n.type === 'TEXT');
      if (rt) {
        await styleTextNode(rt, TR_OUTLINE, 1.6, 1.5, '#FFE23B');
        rt.fontName = { family: 'Fredoka One', style: 'Regular' };
        rt.characters = '⏱ DAILY RESET IN 17:39:38    ·    ★ 1 / 3 QUESTS READY TO CLAIM!';
        rt.fontSize = 12;
        rt.textAlignHorizontal = 'CENTER';
        safeResize(rt, sc.width - 16, 16);
      }
    }

    const qCards = sc.children.filter(c => c.type === 'FRAME' && c.name !== 'ResetTimerRibbon');
    for (let i = 0; i < qCards.length; i++) {
      const qc = qCards[i];
      const qt = QUEST_THEMES[i] || QUEST_THEMES[0];
      safeResize(qc, sc.width, 132);
      qc.paddingTop = 8;
      qc.paddingBottom = 10;
      qc.paddingLeft = 14;
      qc.paddingRight = 14;
      qc.itemSpacing = 4;
      ensureJellyLayers(qc, qt.cardPal, 16, 5.5, 2.5, true);

      const qTitle = qc.children.find(c => c.type === 'TEXT' && c.name === 'Title');
      if (qTitle) {
        await styleTextNode(qTitle, TR_OUTLINE, 2.0, 2, '#FFFFFF');
        qTitle.fontName = { family: 'Fredoka One', style: 'Regular' };
        qTitle.characters = qt.title;
        qTitle.fontSize = 15;
      }
      const qDesc = qc.children.find(c => c.type === 'TEXT' && c.name === 'Description');
      if (qDesc) {
        await styleTextNode(qDesc, TR_OUTLINE, 1.6, 1.5, '#FFFFFF');
        qDesc.fontName = { family: 'Fredoka One', style: 'Regular' };
        qDesc.characters = qt.desc;
        qDesc.fontSize = 12;
      }
      const qRew = qc.children.find(c => c.type === 'TEXT' && c.name !== 'Title' && c.name !== 'Description');
      if (qRew) {
        await styleTextNode(qRew, TR_OUTLINE, 1.8, 1.5, '#FFE23B');
        qRew.fontName = { family: 'Fredoka One', style: 'Regular' };
        qRew.characters = qt.reward;
        qRew.fontSize = 13;
      }
      const pTrack = qc.children.find(c => c.type === 'FRAME' && c.name === 'ProgressTrack');
      if (pTrack) {
        safeResize(pTrack, sc.width - 28, 14);
        pTrack.cornerRadius = 7;
        pTrack.fills = linearGrad([
          [0.00, '#0E223B'],
          [1.00, '#1A3B63']
        ]);
        pTrack.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
        pTrack.strokeWeight = 1.8;
        let pFill = pTrack.children.find(c => c.name === 'QuestProgressFill');
        if (!pFill) {
          pFill = figma.createFrame();
          pFill.name = 'QuestProgressFill';
          pTrack.appendChild(pFill);
        }
        safeResize(pFill, Math.max(24, Math.round((sc.width - 28) * qt.pct)), 14);
        pFill.cornerRadius = 7;
        pFill.fills = linearGrad([
          [0.00, qt.barPal[0]],
          [0.55, qt.barPal[1]],
          [1.00, qt.barPal[2]]
        ]);
        pFill.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
        pFill.strokeWeight = 1.5;
      }
      const qBtn = qc.children.find(c => c.type === 'INSTANCE');
      if (qBtn) {
        safeResize(qBtn, 168, 34);
        styleInstanceJelly(qBtn, qt.btnPal, 12, 4, 2.2);
        const qbt = qBtn.findOne(n => n.type === 'TEXT');
        if (qbt) {
          await styleTextNode(qbt, TR_OUTLINE, 1.8, 1.5, '#FFFFFF');
          qbt.fontName = { family: 'Fredoka One', style: 'Regular' };
          qbt.characters = qt.btnText;
          qbt.fontSize = 13;
        }
      }
    }
    safeResize(sc, sc.width, 444);
  }
}

// ============================================================================
// PART 4: REDESIGN 'UPGRADE TURTLE' (Merger) & 'SELL' (Inventory)
// ============================================================================
const mergerAndSellIds = [
  '14:10454', // Merger / Improved / 1380x640
  '14:10219', // Merger / Existing / 1380x640
  '14:3391',  // Sell / Improved / 1380x640
  '14:3161'   // Sell / Existing / 1380x640
];

for (const fid of mergerAndSellIds) {
  const f = await figma.getNodeByIdAsync(fid);
  if (!f) continue;
  await styleModalChrome(f);

  // Style Left NavSidebar ('Upgrade | Decor | Turtles | Store')
  const sidebar = f.findOne(n => n.name === 'NavSidebar');
  if (sidebar) {
    const isMerger = f.name.startsWith('Merger');
    const sBtns = sidebar.children.filter(c => c.type === 'INSTANCE');
    const navPals = [
      isMerger ? PAL.TabActive : PAL.BtnSecond,
      PAL.TerrainSemi,
      !isMerger ? PAL.TabActive : PAL.BtnRobux,
      PAL.BtnEmerald
    ];
    for (let i = 0; i < sBtns.length; i++) {
      styleInstanceJelly(sBtns[i], navPals[i] || PAL.BtnSecond, 14, 5, 2.4);
      const st = sBtns[i].findOne(n => n.type === 'TEXT');
      if (st) {
        await styleTextNode(st, TR_OUTLINE, 1.8, 1.5, '#FFFFFF');
        st.fontName = { family: 'Fredoka One', style: 'Regular' };
      }
    }
  }

  // Style top SectionTabs on Merger/Sell ('🌿 LAND | 🐸 SEMI AQUATIC | 🌊 WATER')
  const topTabs = f.findOne(n => n.name === 'SectionTabs');
  if (topTabs) {
    const tKids = topTabs.children.filter(c => c.type === 'INSTANCE');
    const topMeta = [
      ['🌿 LAND',         PAL.RibbonLand.concat(['#094D10'])],
      ['🐸 SEMI AQUATIC', PAL.TabActive],
      ['🌊 WATER',        PAL.RibbonWater.concat(['#062B66'])]
    ];
    for (let i = 0; i < tKids.length; i++) {
      const [lbl, pal] = topMeta[i] || topMeta[0];
      styleInstanceJelly(tKids[i], pal, 14, 5, 2.4);
      const tt = tKids[i].findOne(n => n.type === 'TEXT');
      if (tt) {
        await styleTextNode(tt, TR_OUTLINE, 1.8, 1.5, '#FFFFFF');
        tt.fontName = { family: 'Fredoka One', style: 'Regular' };
        tt.characters = lbl;
      }
    }
  }

  const sc = f.findOne(n => n.name === 'ScrollContent');
  if (sc) {
    sc.itemSpacing = 8;
    sc.paddingTop = 8;
    sc.paddingBottom = 8;

    const sortRow = sc.findOne(n => n.name === 'SortAndScope');
    if (sortRow) {
      safeResize(sortRow, sortRow.width, 34);
      for (const ch of sortRow.children.filter(c => c.type === 'INSTANCE')) {
        safeResize(ch, ch.width, 34);
      }
    }

    // Transform 'DUPLICATE MERGE REVIEW' from a 240px math-formula box into a 124px 3D Fusion Pedestal!
    const review = sc.findOne(n => n.name === 'DUPLICATE MERGE REVIEW');
    if (review) {
      safeResize(review, sc.width, 124);
      review.paddingTop = 8;
      review.paddingBottom = 10;
      review.paddingLeft = 14;
      review.paddingRight = 14;
      review.itemSpacing = 4;
      review.counterAxisAlignItems = 'CENTER';
      ensureJellyLayers(review, PAL.Rarity.legendary.card, 16, 5.5, 2.5, true);

      const rTitle = review.children.find(c => c.type === 'TEXT' && c.name === 'Title');
      if (rTitle) {
        await styleTextNode(rTitle, TR_OUTLINE, 2.0, 2, '#FFFFFF');
        rTitle.fontName = { family: 'Fredoka One', style: 'Regular' };
        rTitle.characters = '⚡ FUSION UPGRADE READY  ·  SOFTSHELL VELVETSKIMMER';
        rTitle.fontSize = 15;
        rTitle.textAlignHorizontal = 'CENTER';
      }
      const rDesc = review.children.find(c => c.type === 'TEXT' && c.name === 'Description');
      if (rDesc) {
        await styleTextNode(rDesc, TR_OUTLINE, 1.8, 1.5, '#FFE23B');
        rDesc.fontName = { family: 'Fredoka One', style: 'Regular' };
        rDesc.characters = '🔥 Fuse ×2 Duplicates   ➔   ⚡ +200 SPEED XP!   (SPD Lv.1 ➔ Lv.3 · Best Turtle Kept)';
        rDesc.fontSize = 13;
        rDesc.textAlignHorizontal = 'CENTER';
        safeResize(rDesc, sc.width - 32, 20);
      }
      const rPrev = review.children.find(c => c.type === 'INSTANCE');
      if (rPrev) {
        safeResize(rPrev, 136, 52);
        rPrev.cornerRadius = 12;
        rPrev.fills = linearGrad([
          [0.00, '#2E1654'],
          [1.00, '#14082B']
        ]);
        rPrev.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
        rPrev.strokeWeight = 2;
      }
    }

    // Compact TurtleGridRow inside Merger/Sell so all 6 turtles are 100% visible + Dark Showcase Stage!
    for (const gridRow of sc.findAll(n => n.type === 'FRAME' && n.name === 'TurtleGridRow')) {
      safeResize(gridRow, gridRow.width, 192);
      for (const tCard of gridRow.children.filter(c => c.type === 'INSTANCE')) {
        safeResize(tCard, tCard.width, 192);
        const badgeChild = tCard.children.find(c => c.type === 'INSTANCE' && ['common', 'uncommon', 'rare', 'epic', 'legendary'].includes(c.name.toLowerCase()));
        const rKey = badgeChild ? badgeChild.name.toLowerCase() : 'common';
        const rp = PAL.Rarity[rKey] || PAL.Rarity.common;
        const prev = tCard.children.find(c => c.type === 'INSTANCE' && !['common', 'uncommon', 'rare', 'epic', 'legendary'].includes(c.name.toLowerCase()));
        if (prev) {
          prev.cornerRadius = 12;
          prev.fills = linearGrad([
            [0.00, rp.stageTop],
            [1.00, rp.stageBot]
          ]);
          prev.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
          prev.strokeWeight = 2;
          prev.effects = [
            { type: 'INNER_SHADOW', color: { ...rgb(rp.rim), a: 0.65 }, offset: { x: 0, y: 2 }, radius: 0, visible: true, blendMode: 'NORMAL' }
          ];
        }
        const st = tCard.children.find(c => c.type === 'TEXT' && c.name === 'Stats');
        if (st) {
          st.characters = '⚡ SPD 120  ·  ❤ STA 100';
          st.fontSize = 11;
        }
      }
    }
  }

  const mFooter = f.findOne(n => n.name === 'ActionFooter');
  if (mFooter && f.name.startsWith('Merger')) {
    const fBtns = mFooter.children.filter(c => c.type === 'INSTANCE');
    const fMeta = [
      ['🔥 FUSE DUPLICATES!', PAL.BtnEmerald],
      ['✓ SELECT ALL DUPES',  PAL.BtnRobux],
      ['⚡ AUTO FUSE BEST',   PAL.BtnPrimary]
    ];
    for (let i = 0; i < fBtns.length; i++) {
      const [lbl, pal] = fMeta[i] || fMeta[0];
      styleInstanceJelly(fBtns[i], pal, 14, 5, 2.4);
      const ft = fBtns[i].findOne(n => n.type === 'TEXT');
      if (ft) {
        await styleTextNode(ft, TR_OUTLINE, 1.8, 1.5, '#FFFFFF');
        ft.fontName = { family: 'Fredoka One', style: 'Regular' };
        ft.characters = lbl;
      }
    }
  }
}

await new Promise(r => setTimeout(r, 350));
const raceTarget = await figma.getNodeByIdAsync('14:14574');
let previewBase64 = null;
if (raceTarget) {
  figma.currentPage.selection = [raceTarget];
  figma.viewport.scrollAndZoomIntoView([raceTarget]);
  const bytes = await raceTarget.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 1 } });
  previewBase64 = figma.base64Encode(bytes);
}

return {
  ok: true,
  mutatedCount: mutated.length,
  previewBase64
};
`;
