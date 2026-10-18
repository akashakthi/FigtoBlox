// Anti-Slop Clean Hierarchy & White Space Restyle Script for TurtleRace Figma
// Principles (from user's Day 4 exemplar + game-art-2d + ui-ux-pro-max + baseline-ui):
// 1. 3D Tactile Cushion ONLY on interactive buttons & tabs (CLAIM, START RACE, MERGE, SectionTabs, Close).
// 2. Non-interactive containers, cards, and headers use CLEAN FLAT surfaces with generous white space
//    (NO 'Inner white rim', NO 'Soft glossy cap', NO 3D bottom lip on non-buttons).
// 3. Remove all non-interactive pill ribbons (DayHeaderRibbon, SlotHeaderRibbon, WorldHeaderRibbon,
//    RelayHeaderRibbon, ResetTimerRibbon) so titles are never confused with buttons.
// 4. Remove all dark sub-boxes behind icons/turtles (RewardIconPod, TurtlePreview, EggArt) so
//    Points of Interest (coins, gems, chest, turtles, eggs) float cleanly in white space.
// 5. Remove unnecessary rate/rarity text clutter and emoji slop.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const closeIconPath = path.join(__dirname, 'data', 'images', 'TR_Toony_Icon_Close.png');
const CLOSE_ICON_B64 = fs.existsSync(closeIconPath)
  ? fs.readFileSync(closeIconPath).toString('base64')
  : '';

export const CLEAN_HIERARCHY_RESTYLE_SCRIPT = `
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

function solid(hex, a = 1) {
  return [{ type: 'SOLID', color: rgb(hex), opacity: a }];
}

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

function safeResize(n, w, h) {
  if (!n || typeof n.resize !== 'function') return;
  try {
    n.resize(Math.max(4, w), Math.max(4, h));
  } catch (_) {}
}

const TR_OUTLINE = '#142E47';

// Remove decorative 3D child layers ('Inner white rim', 'Soft glossy cap') from non-button frames
function stripJellyDecor(n) {
  if (!n || !n.children) return;
  for (const ch of [...n.children]) {
    if (ch.name === 'Inner white rim' || ch.name === 'Soft glossy cap') {
      try { ch.remove(); } catch (_) { ch.visible = false; }
    }
  }
}

// Style a NON-INTERACTIVE card/container: clean flat color, crisp border, zero 3D bevels
function styleFlatSurface(n, bgHex = '#FFFFFF', radius = 16, strokeHex = TR_OUTLINE, strokeW = 2) {
  if (!n) return;
  stripJellyDecor(n);
  n.cornerRadius = radius;
  n.fills = solid(bgHex);
  n.strokes = strokeW > 0 ? solid(strokeHex) : [];
  if (strokeW > 0) {
    n.strokeWeight = strokeW;
    n.strokeAlign = 'INSIDE';
  }
  n.effects = [];
  mutated.push(n.id);
}

// Style an INTERACTIVE 3D Button (the ONLY elements with raised 3D tactile depth!)
function style3DButton(n, pal, radius = 12, bottomLip = 4, strokeW = 2.2) {
  if (!n) return;
  stripJellyDecor(n);
  const [top, mid, bottom, lip] = pal;
  n.cornerRadius = radius;
  n.fills = linearGrad([
    [0.00, top],
    [0.50, mid],
    [0.85, bottom],
    [1.00, lip]
  ]);
  n.strokes = solid(TR_OUTLINE);
  n.strokeWeight = strokeW;
  n.strokeAlign = 'INSIDE';
  n.effects = [
    { type: 'INNER_SHADOW', color: { r: 1, g: 1, b: 1, a: 0.55 }, offset: { x: 0, y: 2 }, radius: 0, visible: true, blendMode: 'NORMAL' },
    { type: 'INNER_SHADOW', color: { ...rgb(lip), a: 0.90 }, offset: { x: 0, y: -bottomLip }, radius: 0, visible: true, blendMode: 'NORMAL' },
    { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.85 }, offset: { x: 0, y: 2 }, radius: 0, visible: true, blendMode: 'NORMAL' }
  ];
  mutated.push(n.id);
}

async function styleCleanText(t, fillHex = '#FFFFFF', strokeHex = TR_OUTLINE, strokeW = 1.6, shadowY = 1.5) {
  if (!t || t.type !== 'TEXT') return;
  try {
    if (t.fontName && t.fontName !== figma.mixed) {
      await figma.loadFontAsync(t.fontName);
    }
  } catch (_) {}
  t.fontName = { family: 'Fredoka One', style: 'Regular' };
  t.fills = solid(fillHex);
  if (strokeW > 0) {
    t.strokes = solid(strokeHex);
    t.strokeWeight = strokeW;
    t.strokeJoin = 'ROUND';
    t.strokeAlign = 'OUTSIDE';
  } else {
    t.strokes = [];
  }
  t.effects = shadowY > 0 ? [
    { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.80 }, offset: { x: 0, y: shadowY }, radius: 0, visible: true, blendMode: 'NORMAL' }
  ] : [];
  mutated.push(t.id);
}

// Unwrap a text node from a wrapper ribbon frame and remove the ribbon frame
function unwrapRibbon(parentFrame, ribbonName) {
  if (!parentFrame || !parentFrame.children) return null;
  const ribbon = parentFrame.children.find(c => c.name === ribbonName);
  if (!ribbon) return null;
  const txt = ribbon.findOne ? ribbon.findOne(n => n.type === 'TEXT') : null;
  const idx = parentFrame.children.indexOf(ribbon);
  if (txt) {
    parentFrame.insertChild(idx, txt);
  }
  try { ribbon.remove(); } catch (_) { ribbon.visible = false; }
  return txt;
}

const BTN_PAL = {
  Gold:     ['#FFF078', '#FFC72C', '#E69100', '#9E5800'],
  Emerald:  ['#88FF2E', '#2BD130', '#109424', '#096116'],
  Azure:    ['#63ECFF', '#1988F5', '#0A52B8', '#063580'],
  Slate:    ['#9CC0E6', '#5A84B5', '#395C8C', '#213B5E'],
  Disabled: ['#C8DFF0', '#9BBAD4', '#7396B5', '#4E6E8C'],
  Danger:   ['#FF6678', '#E6223B', '#A80B22', '#6B0413']
};

const RARITY_FLAT = {
  common:    { cardBg: '#F2F9FF', cardBorder: '#6BA8D6', badgeFill: '#3B9EFF', textFill: '#FFFFFF' },
  uncommon:  { cardBg: '#F2FCEB', cardBorder: '#58B847', badgeFill: '#2EC436', textFill: '#FFFFFF' },
  rare:      { cardBg: '#EEF4FF', cardBorder: '#4A7FE0', badgeFill: '#266EE8', textFill: '#FFFFFF' },
  epic:      { cardBg: '#F8F0FF', cardBorder: '#9A5CE0', badgeFill: '#8F34E8', textFill: '#FFFFFF' },
  legendary: { cardBg: '#FFFDF0', cardBorder: '#E0A024', badgeFill: '#F59B00', textFill: '#FFFFFF' }
};

const closeImg = CLOSE_ICON_B64 ? figma.createImage(figma.base64Decode(CLOSE_ICON_B64)) : null;

// ============================================================================
// PART 1: GLOBAL MASTER COMPONENTS (8:*) -> 3D ONLY ON BUTTONS, FLAT ON CARDS/BADGES
// ============================================================================
const masterHeader = await figma.getNodeByIdAsync('8:332');
if (masterHeader) {
  // Header is NOT a button -> Clean flat cobalt bar
  styleFlatSurface(masterHeader, '#1470D6', 14, TR_OUTLINE, 2.2);
  const mhTitle = masterHeader.findOne(n => n.type === 'TEXT');
  if (mhTitle) await styleCleanText(mhTitle, '#FFFFFF', TR_OUTLINE, 2.0, 1.5);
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

// SectionTab Master Components (Interactive Tabs -> 3D Button)
for (const [tabId, pal] of [['8:323', BTN_PAL.Slate], ['8:324', BTN_PAL.Gold], ['8:325', BTN_PAL.Disabled]]) {
  const tc = await figma.getNodeByIdAsync(tabId);
  if (tc) {
    style3DButton(tc, pal, 12, 4, 2.2);
    const tt = tc.findOne(n => n.type === 'TEXT');
    if (tt) await styleCleanText(tt, '#FFFFFF', TR_OUTLINE, 1.6, 1.5);
  }
}

// Action Button Master Components (Interactive Buttons -> 3D Button)
const actionBtnMap = [
  ['8:181', BTN_PAL.Gold],    ['8:182', BTN_PAL.Gold],    ['8:183', BTN_PAL.Gold],    ['8:184', BTN_PAL.Disabled], ['8:185', BTN_PAL.Disabled],
  ['8:186', BTN_PAL.Emerald], ['8:187', BTN_PAL.Emerald], ['8:188', BTN_PAL.Emerald], ['8:189', BTN_PAL.Disabled], ['8:190', BTN_PAL.Disabled],
  ['8:191', BTN_PAL.Azure],   ['8:192', BTN_PAL.Azure],   ['8:193', BTN_PAL.Azure],   ['8:194', BTN_PAL.Disabled], ['8:195', BTN_PAL.Disabled],
  ['8:196', BTN_PAL.Danger],  ['8:197', BTN_PAL.Danger],  ['8:198', BTN_PAL.Danger],  ['8:199', BTN_PAL.Disabled], ['8:200', BTN_PAL.Disabled],
  ['8:201', BTN_PAL.Slate],   ['8:202', BTN_PAL.Slate],   ['8:203', BTN_PAL.Slate],   ['8:204', BTN_PAL.Disabled], ['8:205', BTN_PAL.Disabled]
];
for (const [bid, pal] of actionBtnMap) {
  const bc = await figma.getNodeByIdAsync(bid);
  if (bc) {
    style3DButton(bc, pal, 12, 4, 2.2);
    const bt = bc.findOne(n => n.type === 'TEXT');
    if (bt) await styleCleanText(bt, '#FFFFFF', TR_OUTLINE, 1.6, 1.5);
  }
}

// Rarity Badge Master Components (8:421..8:429) -> Non-interactive tag = FLAT pill (no 3D shadow/lip!)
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
    const rf = RARITY_FLAT[rKey];
    styleFlatSurface(rb, rf.badgeFill, 8, TR_OUTLINE, 1.5);
    const rbt = rb.findOne(n => n.type === 'TEXT');
    if (rbt) {
      await styleCleanText(rbt, '#FFFFFF', TR_OUTLINE, 1.4, 0);
      rbt.textAlignHorizontal = 'CENTER';
    }
  }
}

// TurtleBase (8:473..8:477) & StoreOutcome (8:515..8:519) -> Clean flat card + 100% transparent turtle preview!
const turtleCardIds = [
  ['8:473', 'common'], ['8:474', 'uncommon'], ['8:475', 'rare'], ['8:476', 'epic'], ['8:477', 'legendary'],
  ['8:515', 'common'], ['8:516', 'uncommon'], ['8:517', 'rare'], ['8:518', 'epic'], ['8:519', 'legendary']
];
for (const [tcId, rKey] of turtleCardIds) {
  const tc = await figma.getNodeByIdAsync(tcId);
  if (!tc || typeof tc.findOne !== 'function') continue;
  const rf = RARITY_FLAT[rKey];
  styleFlatSurface(tc, rf.cardBg, 14, TR_OUTLINE, 1.8);
  tc.counterAxisAlignItems = 'CENTER';
  tc.paddingTop = 8;
  tc.paddingBottom = 8;
  tc.itemSpacing = 4;

  const nameTxt = tc.children.find(c => c.type === 'TEXT' && c.name === 'Name');
  if (nameTxt) {
    await styleCleanText(nameTxt, '#FFFFFF', TR_OUTLINE, 1.6, 1);
    nameTxt.fontSize = 12;
    nameTxt.textAlignHorizontal = 'CENTER';
  }
  const statsTxt = tc.children.find(c => c.type === 'TEXT' && c.name === 'Stats');
  if (statsTxt) {
    await styleCleanText(statsTxt, '#142E47', TR_OUTLINE, 0, 0);
    statsTxt.fontSize = 11;
    statsTxt.textAlignHorizontal = 'CENTER';
  }
  for (const instChild of tc.children.filter(c => c.type === 'INSTANCE')) {
    const hasText = Boolean(instChild.findOne(n => n.type === 'TEXT'));
    if (!hasText) {
      if (tcId.startsWith('8:47')) {
        safeResize(instChild, tc.width - 18, 68);
      }
      instChild.fills = [];
      instChild.strokes = [];
      instChild.effects = [];
    } else {
      styleFlatSurface(instChild, rf.badgeFill, 8, TR_OUTLINE, 1.5);
    }
  }
}

// Helper for clean Modal Shell + Header + White Space Content Well
async function styleCleanModalChrome(f) {
  if (!f || typeof f.findOne !== 'function') return;
  const shell = f.findOne(n => n.name === 'ModalShell');
  if (shell) {
    stripJellyDecor(shell);
    shell.cornerRadius = 22;
    shell.fills = solid('#2B95EB');
    shell.strokes = solid(TR_OUTLINE);
    shell.strokeWeight = 3;
    shell.strokeAlign = 'INSIDE';
    shell.effects = [
      { type: 'DROP_SHADOW', color: { ...rgb('#0A1929'), a: 0.28 }, offset: { x: 0, y: 10 }, radius: 18, visible: true, blendMode: 'NORMAL' }
    ];
  }
  const header = f.findOne(n => n.name === 'Header');
  if (header) {
    stripJellyDecor(header);
    header.paddingLeft = 16;
    header.paddingRight = 8;
    header.counterAxisAlignItems = 'CENTER';
    styleFlatSurface(header, '#1470D6', 14, TR_OUTLINE, 2.2);
    const title = header.findOne(n => n.type === 'TEXT');
    if (title) await styleCleanText(title, '#FFFFFF', TR_OUTLINE, 2.0, 1.5);
    const closeBtn = header.findOne(n => n.type === 'INSTANCE' && n.name.startsWith('Close'));
    if (closeBtn && closeImg) {
      safeResize(closeBtn, 40, 40);
      closeBtn.cornerRadius = 12;
      closeBtn.fills = [{ type: 'IMAGE', scaleMode: 'FIT', imageHash: closeImg.hash }];
      closeBtn.strokes = [];
      for (const ch of closeBtn.children) ch.visible = false;
    }
  }
  for (const wellName of ['Content', 'StagePanel', 'TeamPanel', 'StoreScroller']) {
    const well = f.findOne(n => n.type === 'FRAME' && n.name === wellName);
    if (well) {
      styleFlatSurface(well, '#F4F9FD', 16, TR_OUTLINE, 2);
    }
  }
}

// ============================================================================
// PART 2: DAILY REWARDS (All Rewards / * frames) -> EXACT DAY 4 EXEMPLAR!
// ============================================================================
const rewardFrames = page.children.filter(n => n.type === 'FRAME' && n.name.startsWith('Rewards /'));

const DAY_CLEAN_CFG = {
  'Day 1': { bg: '#EAF6FF', title: 'DAY 1', reward: '500 Coins',              btnPal: BTN_PAL.Emerald,  btnText: 'CLAIMED' },
  'Day 2': { bg: '#EAF6FF', title: 'DAY 2', reward: '15 Pearls',              btnPal: BTN_PAL.Emerald,  btnText: 'CLAIMED' },
  'Day 3': { bg: '#FFFDF0', title: 'DAY 3', reward: '1,500 Coins',            btnPal: BTN_PAL.Gold,     btnText: 'CLAIM!'  },
  'Day 4': { bg: '#EAF6FF', title: 'DAY 4', reward: '3,000 Coins + 10 Pearls',btnPal: BTN_PAL.Disabled, btnText: 'LOCKED'  },
  'Day 5': { bg: '#F4EEFF', title: 'DAY 5', reward: '5,000 Coins',            btnPal: BTN_PAL.Disabled, btnText: 'LOCKED'  },
  'Day 6': { bg: '#F4EEFF', title: 'DAY 6', reward: '50 Pearls',              btnPal: BTN_PAL.Disabled, btnText: 'LOCKED'  },
  'Day 7': { bg: '#FFF8E0', title: 'DAY 7', reward: '10,000 Coins + 100 Pearls', btnPal: BTN_PAL.Disabled, btnText: 'LOCKED' }
};

for (const f of rewardFrames) {
  await styleCleanModalChrome(f);

  for (const [dayName, cfg] of Object.entries(DAY_CLEAN_CFG)) {
    const card = f.findOne(n => n.type === 'FRAME' && n.name === dayName);
    if (!card) continue;

    // 1. Remove DayHeaderRibbon and unwrap Title text back into card
    unwrapRibbon(card, 'DayHeaderRibbon');

    // 2. Clean flat card surface (lots of breathing room / white space, no 3D lip on card)
    styleFlatSurface(card, cfg.bg, 16, TR_OUTLINE, dayName === 'Day 3' || dayName === 'Day 7' ? 2.4 : 1.8);
    card.paddingTop = 12;
    card.paddingBottom = 12;
    card.paddingLeft = 12;
    card.paddingRight = 12;
    card.itemSpacing = 6;
    card.counterAxisAlignItems = 'CENTER';
    card.primaryAxisAlignItems = 'SPACE_BETWEEN';

    // 3. Clean 'DAY X' title (no rate/rarity text, no ribbon background)
    const titleNode = card.children.find(c => c.type === 'TEXT' && (c.name === 'Title' || c.characters.includes('DAY')));
    if (titleNode) {
      await styleCleanText(titleNode, '#FFFFFF', TR_OUTLINE, 1.8, 1.5);
      titleNode.characters = cfg.title;
      titleNode.fontSize = dayName === 'Day 7' ? 16 : 15;
      titleNode.textAlignHorizontal = 'CENTER';
    }

    // 4. Remove dark background box from RewardIconPod -> 100% transparent so icons float in white space!
    const pod = card.children.find(c => c.name === 'RewardIconPod');
    if (pod) {
      pod.fills = [];
      pod.strokes = [];
      pod.effects = [];
    }

    // 5. Clean reward amount text
    const descNode = card.children.find(c => c.type === 'TEXT' && c !== titleNode);
    if (descNode) {
      await styleCleanText(descNode, '#FFE23B', TR_OUTLINE, 1.8, 1.5);
      descNode.characters = cfg.reward;
      descNode.fontSize = dayName === 'Day 7' ? 15 : 14;
      descNode.textAlignHorizontal = 'CENTER';
    }

    // 6. ONLY the action button at the bottom of the card gets 3D raised depth!
    const actBtn = card.children.find(c => c.type === 'INSTANCE');
    if (actBtn) {
      style3DButton(actBtn, cfg.btnPal, 12, 4, 2);
      const bt = actBtn.findOne(n => n.type === 'TEXT');
      if (bt) {
        await styleCleanText(bt, '#FFFFFF', TR_OUTLINE, 1.6, 1.5);
        bt.characters = cfg.btnText;
        bt.fontSize = 13;
      }
    }
  }

  const footer = f.findOne(n => n.name === 'ActionFooter');
  if (footer) {
    const fBtn = footer.findOne(n => n.type === 'INSTANCE');
    if (fBtn) {
      style3DButton(fBtn, BTN_PAL.Emerald, 14, 5, 2.2);
      const ft = fBtn.findOne(n => n.type === 'TEXT');
      if (ft) {
        await styleCleanText(ft, '#FFFFFF', TR_OUTLINE, 1.8, 1.5);
        ft.characters = "CLAIM TODAY'S REWARD";
      }
    }
  }
}

// ============================================================================
// PART 3: TURTLE RACE (All RacePrep / * frames) -> CLEAN HIERARCHY & WHITE SPACE
// ============================================================================
const racePrepFrames = page.children.filter(n => n.type === 'FRAME' && n.name.startsWith('RacePrep /'));

const CLEAN_STAGE_META = {
  'Stage 1-1':    { bg: '#FFFFFF', border: '#6BA8D6', title: 'STAGE 1-1  ·  CLEARED',  desc: 'Land -> Water -> Semi  ·  Best 53.3s', descColor: '#2E5C8A' },
  'Stage 1-2':    { bg: '#FFFFFF', border: '#6BA8D6', title: 'STAGE 1-2  ·  CLEARED',  desc: 'Water -> Land -> Semi  ·  Best 53.3s', descColor: '#2E5C8A' },
  'Stage 1-3':    { bg: '#FFFFFF', border: '#6BA8D6', title: 'STAGE 1-3  ·  CLEARED',  desc: 'Land -> Semi -> Water  ·  Best 59.5s', descColor: '#2E5C8A' },
  'Stage 1-4':    { bg: '#FFF8D6', border: TR_OUTLINE, title: 'STAGE 1-4  ·  SELECTED', desc: 'Land -> Water -> Semi  ·  Rival 62.7s', descColor: '#142E47' },
  'Stage Boss 1': { bg: '#F4EEFF', border: '#8F5CE0', title: 'STAGE BOSS 1',           desc: 'Clear Stage 1-4 to Unlock Boss',       descColor: '#4E2A85' },
  'Stage 2-1':    { bg: '#E9F1F7', border: '#9BBAD4', title: 'STAGE 2-1  ·  LOCKED',   desc: 'Defeat Boss 1 to Enter World 2',       descColor: '#5B7A99' }
};

const CLEAN_SLOT_META = [
  { bg: '#F2FCEB', title: 'SLOT 1  ·  LAND',  stats: 'SPD 145  ·  STA 120' },
  { bg: '#EAF6FF', title: 'SLOT 2  ·  WATER', stats: 'SPD 138  ·  STA 115' },
  { bg: '#EAFAF6', title: 'SLOT 3  ·  SEMI',  stats: 'SPD 132  ·  STA 110' }
];

for (const f of racePrepFrames) {
  await styleCleanModalChrome(f);

  // 3A. Left StagePanel -> Unwrap WorldHeaderRibbon, clean flat stage cards
  const stagePanel = f.findOne(n => n.name === 'StagePanel');
  if (stagePanel) {
    const sc = stagePanel.findOne(n => n.name === 'ScrollContent');
    if (sc) {
      sc.itemSpacing = 8;
      sc.paddingTop = 10;
      sc.paddingBottom = 10;
      unwrapRibbon(sc, 'WorldHeaderRibbon');
      const worldTxt = sc.children.find(c => c.type === 'TEXT');
      if (worldTxt) {
        await styleCleanText(worldTxt, '#142E47', TR_OUTLINE, 0, 0);
        worldTxt.characters = 'WORLD 1';
        worldTxt.fontSize = 14;
        worldTxt.textAlignHorizontal = 'LEFT';
      }

      for (const stCard of sc.children.filter(c => c.type === 'FRAME' && c.name.startsWith('Stage '))) {
        const meta = CLEAN_STAGE_META[stCard.name] || CLEAN_STAGE_META['Stage 1-1'];
        safeResize(stCard, sc.width, 62);
        stCard.paddingTop = 8;
        stCard.paddingBottom = 8;
        stCard.paddingLeft = 12;
        stCard.paddingRight = 12;
        stCard.itemSpacing = 3;
        styleFlatSurface(stCard, meta.bg, 12, TR_OUTLINE, stCard.name === 'Stage 1-4' ? 2.4 : 1.6);

        const stTitle = stCard.children.find(c => c.type === 'TEXT' && c.name === 'Title');
        if (stTitle) {
          await styleCleanText(stTitle, '#FFFFFF', TR_OUTLINE, 1.6, 1);
          stTitle.characters = meta.title;
          stTitle.fontSize = 13;
        }
        const stDesc = stCard.children.find(c => c.type === 'TEXT' && c.name === 'Description');
        if (stDesc) {
          await styleCleanText(stDesc, meta.descColor, TR_OUTLINE, 0, 0);
          stDesc.characters = meta.desc;
          stDesc.fontSize = 11;
        }
      }
    }
  }

  // 3B. Right TeamPanel -> Unwrap RelayHeaderRibbon, clean flat Relay Slots, transparent turtle stages
  const teamPanel = f.findOne(n => n.name === 'TeamPanel');
  if (teamPanel) {
    const tc = teamPanel.findOne(n => n.name === 'ScrollContent');
    if (tc) {
      tc.itemSpacing = 8;
      tc.paddingTop = 8;
      tc.paddingBottom = 8;

      unwrapRibbon(tc, 'RelayHeaderRibbon');
      const relayTxt = tc.children.find(c => c.type === 'TEXT');
      if (relayTxt) {
        await styleCleanText(relayTxt, '#142E47', TR_OUTLINE, 0, 0);
        relayTxt.characters = 'RACE TEAM  (3 RELAY SLOTS)';
        relayTxt.fontSize = 13;
        relayTxt.textAlignHorizontal = 'LEFT';
      }

      const slotsRow = tc.findOne(n => n.name === 'OrderedTeamSlots');
      if (slotsRow && slotsRow.layoutMode === 'HORIZONTAL') {
        safeResize(slotsRow, slotsRow.width, 138);
        const slotCards = slotsRow.children.filter(c => c.type === 'FRAME');
        for (let i = 0; i < slotCards.length; i++) {
          const scard = slotCards[i];
          const sm = CLEAN_SLOT_META[i] || CLEAN_SLOT_META[0];
          unwrapRibbon(scard, 'SlotHeaderRibbon');
          safeResize(scard, scard.width, 138);
          scard.paddingTop = 8;
          scard.paddingBottom = 8;
          scard.paddingLeft = 10;
          scard.paddingRight = 10;
          scard.itemSpacing = 3;
          scard.counterAxisAlignItems = 'CENTER';
          scard.primaryAxisAlignItems = 'SPACE_BETWEEN';
          styleFlatSurface(scard, sm.bg, 14, TR_OUTLINE, 1.8);

          const sTitle = scard.children.find(c => c.type === 'TEXT' && (c.name === 'Title' || c.characters.includes('LEG') || c.characters.includes('SLOT')));
          if (sTitle) {
            await styleCleanText(sTitle, '#FFFFFF', TR_OUTLINE, 1.6, 1);
            sTitle.characters = sm.title;
            sTitle.fontSize = 12;
            sTitle.textAlignHorizontal = 'CENTER';
          }

          // Remove dark box behind turtle in Slot 1..3!
          const tInst = scard.children.find(c => c.type === 'INSTANCE');
          if (tInst) {
            safeResize(tInst, scard.width - 20, 56);
            tInst.fills = [];
            tInst.strokes = [];
            tInst.effects = [];
          }

          const descTxt = scard.children.find(c => c.type === 'TEXT' && c.name === 'Description');
          if (descTxt) {
            await styleCleanText(descTxt, '#FFFFFF', TR_OUTLINE, 1.6, 1);
            descTxt.fontSize = 13;
            descTxt.textAlignHorizontal = 'CENTER';
          }
          const stTxt = scard.children.find(c => c.type === 'TEXT' && c !== sTitle && c !== descTxt);
          if (stTxt) {
            await styleCleanText(stTxt, '#142E47', TR_OUTLINE, 0, 0);
            stTxt.characters = sm.stats;
            stTxt.fontSize = 11;
            stTxt.textAlignHorizontal = 'CENTER';
          }
        }
      }

      // Interactive Action Buttons ('AUTO BEST TEAM' & 'PRACTICE QTE' -> 3D Buttons!)
      const spRow = tc.findOne(n => n.name === 'StartingAndPractice');
      if (spRow) {
        safeResize(spRow, spRow.width, 36);
        const btns = spRow.children.filter(c => c.type === 'INSTANCE');
        if (btns[0]) {
          safeResize(btns[0], btns[0].width, 36);
          style3DButton(btns[0], BTN_PAL.Gold, 10, 3.5, 2);
          const t0 = btns[0].findOne(n => n.type === 'TEXT');
          if (t0) {
            await styleCleanText(t0, '#FFFFFF', TR_OUTLINE, 1.6, 1);
            t0.characters = 'AUTO BEST TEAM';
            t0.fontSize = 12;
          }
        }
        if (btns[1]) {
          safeResize(btns[1], btns[1].width, 36);
          style3DButton(btns[1], BTN_PAL.Azure, 10, 3.5, 2);
          const t1 = btns[1].findOne(n => n.type === 'TEXT');
          if (t1) {
            await styleCleanText(t1, '#FFFFFF', TR_OUTLINE, 1.6, 1);
            t1.characters = 'PRACTICE QTE';
            t1.fontSize = 12;
          }
        }
      }

      // Interactive Filter Tabs ('All | Land | Water | Semi' -> 3D Tabs!)
      const secTabs = tc.findOne(n => n.name === 'SectionTabs');
      if (secTabs) {
        safeResize(secTabs, secTabs.width, 34);
        const tabMeta = [
          ['All',   BTN_PAL.Gold],
          ['Land',  BTN_PAL.Slate],
          ['Water', BTN_PAL.Slate],
          ['Semi',  BTN_PAL.Slate]
        ];
        const tabKids = secTabs.children.filter(c => c.type === 'INSTANCE');
        for (let i = 0; i < tabKids.length; i++) {
          const tk = tabKids[i];
          const [lbl, pal] = tabMeta[i] || tabMeta[0];
          safeResize(tk, tk.width, 34);
          style3DButton(tk, pal, 10, 3.5, 2);
          const tt = tk.findOne(n => n.type === 'TEXT');
          if (tt) {
            await styleCleanText(tt, '#FFFFFF', TR_OUTLINE, 1.6, 1);
            tt.characters = lbl;
            tt.fontSize = 12;
          }
        }
      }

      // Clean flat TurtleGridRow cards with transparent turtle previews (White space!)
      for (const gridRow of tc.findAll(n => n.type === 'FRAME' && n.name === 'TurtleGridRow')) {
        safeResize(gridRow, gridRow.width, 164);
        for (const tCard of gridRow.children.filter(c => c.type === 'INSTANCE')) {
          safeResize(tCard, tCard.width, 164);
          const badgeChild = tCard.children.find(c => c.type === 'INSTANCE' && Boolean(c.findOne(n => n.type === 'TEXT')));
          const badgeTxt = badgeChild ? badgeChild.findOne(n => n.type === 'TEXT') : null;
          const rKey = (badgeTxt ? badgeTxt.characters : (badgeChild ? badgeChild.name : 'common')).toLowerCase().trim();
          const rf = RARITY_FLAT[rKey] || RARITY_FLAT.common;
          styleFlatSurface(tCard, rf.cardBg, 14, TR_OUTLINE, 1.8);
          tCard.paddingTop = 8;
          tCard.paddingBottom = 8;
          tCard.itemSpacing = 3;

          for (const instChild of tCard.children.filter(c => c.type === 'INSTANCE')) {
            const hasText = Boolean(instChild.findOne(n => n.type === 'TEXT'));
            if (!hasText) {
              instChild.fills = [];
              instChild.strokes = [];
              instChild.effects = [];
            } else {
              styleFlatSurface(instChild, rf.badgeFill, 8, TR_OUTLINE, 1.5);
            }
          }
          const nm = tCard.children.find(c => c.type === 'TEXT' && c.name === 'Name');
          if (nm) nm.fontSize = 12;
          const st = tCard.children.find(c => c.type === 'TEXT' && c.name === 'Stats');
          if (st) {
            await styleCleanText(st, '#142E47', TR_OUTLINE, 0, 0);
            st.characters = 'SPD 120 · STA 100';
            st.fontSize = 11;
          }
        }
      }
    }
  }

  // 3C. Bottom ActionFooter ('START RACE' -> 3D Emerald CTA Button)
  const footer = f.findOne(n => n.name === 'ActionFooter');
  if (footer) {
    const startBtn = footer.findOne(n => n.type === 'INSTANCE');
    if (startBtn) {
      style3DButton(startBtn, BTN_PAL.Emerald, 14, 5, 2.2);
      const stTxt = startBtn.findOne(n => n.type === 'TEXT');
      if (stTxt) {
        await styleCleanText(stTxt, '#FFFFFF', TR_OUTLINE, 1.8, 1.5);
        stTxt.characters = 'START RACE';
        stTxt.fontSize = 16;
      }
    }
  }
}

// ============================================================================
// PART 4: DAILY TASKS (All Tasks / * frames) -> CLEAN WHITE CARDS + 3D CLAIM BUTTONS
// ============================================================================
const taskFrames = page.children.filter(n => n.type === 'FRAME' && n.name.startsWith('Tasks /'));

const CLEAN_QUESTS = [
  {
    bg: '#FFFDF0',
    title: 'MENANGKAN 3 BALAPAN',
    desc: 'Menangkan 3 balapan melawan rival di lintasan.',
    reward: '+500 Coins  ·  +5 Pearls',
    pct: 1.0,
    barHex: '#2BD130',
    btnPal: BTN_PAL.Emerald,
    btnText: 'CLAIM!'
  },
  {
    bg: '#FFFFFF',
    title: 'TETASKAN 2 TELUR KURA-KURA',
    desc: 'Buka 2 telur di Egg Shop untuk memperluas koleksimu.',
    reward: '+600 Coins  ·  +6 Pearls',
    pct: 0.5,
    barHex: '#1988F5',
    btnPal: BTN_PAL.Azure,
    btnText: '1 / 2'
  },
  {
    bg: '#FFFFFF',
    title: 'TEMPUH JARAK 500 STUDS',
    desc: 'Berlari menempuh total jarak 500 studs di lintasan balap.',
    reward: '+350 Coins  ·  +4 Pearls',
    pct: 0.64,
    barHex: '#1988F5',
    btnPal: BTN_PAL.Slate,
    btnText: '320 / 500'
  }
];

for (const f of taskFrames) {
  await styleCleanModalChrome(f);

  const sc = f.findOne(n => n.name === 'ScrollContent');
  if (sc) {
    sc.itemSpacing = 10;
    sc.paddingTop = 8;
    sc.paddingBottom = 8;

    unwrapRibbon(sc, 'ResetTimerRibbon');
    const resetTxt = sc.children.find(c => c.type === 'TEXT');
    if (resetTxt) {
      await styleCleanText(resetTxt, '#142E47', TR_OUTLINE, 0, 0);
      resetTxt.characters = 'Daily reset in 17:39:38';
      resetTxt.fontSize = 12;
      resetTxt.textAlignHorizontal = 'LEFT';
    }

    const qCards = sc.children.filter(c => c.type === 'FRAME');
    for (let i = 0; i < qCards.length; i++) {
      const qc = qCards[i];
      const qt = CLEAN_QUESTS[i] || CLEAN_QUESTS[0];
      safeResize(qc, sc.width, 130);
      qc.paddingTop = 10;
      qc.paddingBottom = 10;
      qc.paddingLeft = 14;
      qc.paddingRight = 14;
      qc.itemSpacing = 4;
      styleFlatSurface(qc, qt.bg, 14, TR_OUTLINE, 1.8);

      const qTitle = qc.children.find(c => c.type === 'TEXT' && c.name === 'Title');
      if (qTitle) {
        await styleCleanText(qTitle, '#FFFFFF', TR_OUTLINE, 1.8, 1.5);
        qTitle.characters = qt.title;
        qTitle.fontSize = 14;
      }
      const qDesc = qc.children.find(c => c.type === 'TEXT' && c.name === 'Description');
      if (qDesc) {
        await styleCleanText(qDesc, '#2E5C8A', TR_OUTLINE, 0, 0);
        qDesc.characters = qt.desc;
        qDesc.fontSize = 12;
      }
      const qRew = qc.children.find(c => c.type === 'TEXT' && c !== qTitle && c !== qDesc);
      if (qRew) {
        await styleCleanText(qRew, '#FFE23B', TR_OUTLINE, 1.6, 1);
        qRew.characters = qt.reward;
        qRew.fontSize = 13;
      }
      const pTrack = qc.children.find(c => c.type === 'FRAME' && c.name === 'ProgressTrack');
      if (pTrack) {
        safeResize(pTrack, sc.width - 28, 12);
        styleFlatSurface(pTrack, '#D8EAF7', 6, TR_OUTLINE, 1.5);
        let pFill = pTrack.children.find(c => c.name === 'QuestProgressFill');
        if (!pFill) {
          pFill = figma.createFrame();
          pFill.name = 'QuestProgressFill';
          pTrack.appendChild(pFill);
        }
        safeResize(pFill, Math.max(20, Math.round((sc.width - 28) * qt.pct)), 12);
        styleFlatSurface(pFill, qt.barHex, 6, TR_OUTLINE, 1.2);
      }
      const qBtn = qc.children.find(c => c.type === 'INSTANCE');
      if (qBtn) {
        safeResize(qBtn, 156, 34);
        style3DButton(qBtn, qt.btnPal, 10, 3.5, 2);
        const qbt = qBtn.findOne(n => n.type === 'TEXT');
        if (qbt) {
          await styleCleanText(qbt, '#FFFFFF', TR_OUTLINE, 1.6, 1);
          qbt.characters = qt.btnText;
          qbt.fontSize = 12;
        }
      }
    }
    safeResize(sc, sc.width, 444);
  }
}

// ============================================================================
// PART 5: UPGRADE TURTLE (All Merger / * & Sell / * frames)
// ============================================================================
const mergerAndSellFrames = page.children.filter(n => n.type === 'FRAME' && (n.name.startsWith('Merger /') || n.name.startsWith('Sell /')));

for (const f of mergerAndSellFrames) {
  await styleCleanModalChrome(f);

  const sidebar = f.findOne(n => n.name === 'NavSidebar');
  if (sidebar) {
    const isMerger = f.name.startsWith('Merger');
    const sBtns = sidebar.children.filter(c => c.type === 'INSTANCE');
    const navPals = [
      isMerger ? BTN_PAL.Gold : BTN_PAL.Slate,
      BTN_PAL.Slate,
      !isMerger ? BTN_PAL.Gold : BTN_PAL.Slate,
      BTN_PAL.Emerald
    ];
    for (let i = 0; i < sBtns.length; i++) {
      style3DButton(sBtns[i], navPals[i] || BTN_PAL.Slate, 12, 4, 2);
      const st = sBtns[i].findOne(n => n.type === 'TEXT');
      if (st) await styleCleanText(st, '#FFFFFF', TR_OUTLINE, 1.6, 1);
    }
  }

  const topTabs = f.findOne(n => n.name === 'SectionTabs');
  if (topTabs) {
    const tKids = topTabs.children.filter(c => c.type === 'INSTANCE');
    const topMeta = [
      ['Land',         BTN_PAL.Slate],
      ['Semi Aquatic', BTN_PAL.Gold],
      ['Water',        BTN_PAL.Slate]
    ];
    for (let i = 0; i < tKids.length; i++) {
      const [lbl, pal] = topMeta[i] || topMeta[0];
      style3DButton(tKids[i], pal, 12, 4, 2);
      const tt = tKids[i].findOne(n => n.type === 'TEXT');
      if (tt) {
        await styleCleanText(tt, '#FFFFFF', TR_OUTLINE, 1.6, 1);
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
      const sKids = sortRow.children.filter(c => c.type === 'INSTANCE');
      if (sKids[0]) {
        safeResize(sKids[0], sKids[0].width, 34);
        style3DButton(sKids[0], BTN_PAL.Gold, 10, 3.5, 2);
      }
      if (sKids[1]) {
        safeResize(sKids[1], sKids[1].width, 34);
        style3DButton(sKids[1], BTN_PAL.Slate, 10, 3.5, 2);
      }
    }

    // DUPLICATE MERGE REVIEW -> Clean flat card + transparent turtle preview (white space!)
    const review = sc.findOne(n => n.name === 'DUPLICATE MERGE REVIEW');
    if (review) {
      safeResize(review, sc.width, 122);
      review.paddingTop = 8;
      review.paddingBottom = 8;
      review.paddingLeft = 14;
      review.paddingRight = 14;
      review.itemSpacing = 3;
      review.counterAxisAlignItems = 'CENTER';
      styleFlatSurface(review, '#FFFDF0', 14, TR_OUTLINE, 1.8);

      const rTitle = review.children.find(c => c.type === 'TEXT' && c.name === 'Title');
      if (rTitle) {
        await styleCleanText(rTitle, '#FFFFFF', TR_OUTLINE, 1.8, 1.5);
        rTitle.characters = 'DUPLICATE MERGE  ·  SOFTSHELL VELVETSKIMMER';
        rTitle.fontSize = 14;
        rTitle.textAlignHorizontal = 'CENTER';
      }
      const rDesc = review.children.find(c => c.type === 'TEXT' && c.name === 'Description');
      if (rDesc) {
        await styleCleanText(rDesc, '#142E47', TR_OUTLINE, 0, 0);
        rDesc.characters = 'Fuse 2 Duplicates  ->  +200 Speed XP  (Best Turtle Kept)';
        rDesc.fontSize = 12;
        rDesc.textAlignHorizontal = 'CENTER';
        safeResize(rDesc, sc.width - 32, 18);
      }
      const rPrev = review.children.find(c => c.type === 'INSTANCE');
      if (rPrev) {
        safeResize(rPrev, 136, 52);
        rPrev.fills = [];
        rPrev.strokes = [];
        rPrev.effects = [];
      }
    }

    // Clean flat TurtleGridRow inside Merger/Sell
    for (const gridRow of sc.findAll(n => n.type === 'FRAME' && n.name === 'TurtleGridRow')) {
      safeResize(gridRow, gridRow.width, 190);
      for (const tCard of gridRow.children.filter(c => c.type === 'INSTANCE')) {
        safeResize(tCard, tCard.width, 190);
        const badgeChild = tCard.children.find(c => c.type === 'INSTANCE' && Boolean(c.findOne(n => n.type === 'TEXT')));
        const badgeTxt = badgeChild ? badgeChild.findOne(n => n.type === 'TEXT') : null;
        const rKey = (badgeTxt ? badgeTxt.characters : (badgeChild ? badgeChild.name : 'common')).toLowerCase().trim();
        const rf = RARITY_FLAT[rKey] || RARITY_FLAT.common;
        styleFlatSurface(tCard, rf.cardBg, 14, TR_OUTLINE, 1.8);
        for (const instChild of tCard.children.filter(c => c.type === 'INSTANCE')) {
          const hasText = Boolean(instChild.findOne(n => n.type === 'TEXT'));
          if (!hasText) {
            instChild.fills = [];
            instChild.strokes = [];
            instChild.effects = [];
          } else {
            styleFlatSurface(instChild, rf.badgeFill, 8, TR_OUTLINE, 1.5);
          }
        }
        const st = tCard.children.find(c => c.type === 'TEXT' && c.name === 'Stats');
        if (st) {
          await styleCleanText(st, '#142E47', TR_OUTLINE, 0, 0);
          st.characters = 'SPD 120 · STA 100';
          st.fontSize = 11;
        }
      }
    }
  }

  const mFooter = f.findOne(n => n.name === 'ActionFooter');
  if (mFooter && f.name.startsWith('Merger')) {
    const fBtns = mFooter.children.filter(c => c.type === 'INSTANCE');
    const fMeta = [
      ['MERGE',     BTN_PAL.Emerald],
      ['ALL DUPES', BTN_PAL.Slate],
      ['REVIEW',    BTN_PAL.Gold]
    ];
    for (let i = 0; i < fBtns.length; i++) {
      const [lbl, pal] = fMeta[i] || fMeta[0];
      style3DButton(fBtns[i], pal, 12, 4, 2);
      const ft = fBtns[i].findOne(n => n.type === 'TEXT');
      if (ft) {
        await styleCleanText(ft, '#FFFFFF', TR_OUTLINE, 1.6, 1);
        ft.characters = lbl;
      }
    }
  }
}

// ============================================================================
// PART 6: STORE (All Store / * frames & 28:26637) -> CLEAN FLAT CARDS + 3D INTERACTIVE BUTTONS
// ============================================================================
const storeFrames = [
  ...page.children.filter(n => n.type === 'FRAME' && n.name.startsWith('Store /')),
  await figma.getNodeByIdAsync('28:26637')
].filter(n => n && typeof n.findAll === 'function');

for (const sf of storeFrames) {
  await styleCleanModalChrome(sf);

  for (const eggCard of sf.findAll(n => n.type === 'FRAME' && (n.name.startsWith('EggCard_') || n.name.startsWith('Outcome_')))) {
    styleFlatSurface(eggCard, '#FFFFFF', 14, TR_OUTLINE, 1.8);
    for (const pod of eggCard.findAll(n => n.name === 'EggArtPod' || n.name === 'TurtlePreview' || n.type === 'INSTANCE')) {
      const hasText = pod.findOne ? Boolean(pod.findOne(n => n.type === 'TEXT')) : false;
      if (pod.name === 'EggArtPod' || pod.name === 'TurtlePreview' || (pod.type === 'INSTANCE' && !hasText)) {
        pod.fills = [];
        pod.strokes = [];
        pod.effects = [];
      }
    }
  }
}

await new Promise(r => setTimeout(r, 350));
const rewardsNode = await figma.getNodeByIdAsync('14:12507');
const raceNode    = await figma.getNodeByIdAsync('14:14574');
const tasksNode   = await figma.getNodeByIdAsync('14:12099');
const mergerNode  = await figma.getNodeByIdAsync('14:10454');

let previewBase64 = null;
if (raceNode) {
  figma.currentPage.selection = [raceNode];
  figma.viewport.scrollAndZoomIntoView([raceNode]);
  previewBase64 = figma.base64Encode(await raceNode.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 1 } }));
}
const rewardsB64 = rewardsNode ? figma.base64Encode(await rewardsNode.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 1 } })) : null;
const tasksB64   = tasksNode   ? figma.base64Encode(await tasksNode.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 1 } })) : null;
const mergerB64  = mergerNode  ? figma.base64Encode(await mergerNode.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 1 } })) : null;

return {
  ok: true,
  mutatedCount: mutated.length,
  previewBase64,
  rewardsB64,
  tasksB64,
  mergerB64
};
`;
