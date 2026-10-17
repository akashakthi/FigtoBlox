// Self-contained Figma Plugin API script that upgrades 'TR / Store Polished Components' (28:26637)
// and all 9 'Store / Improved / *' frames ('14:5166', '11:2', '14:6008', '14:6850', '14:7692',
// '14:1107', '14:8534', '14:9376', '14:1949') to match the 3D Glossy Jelly Cushion HUD style
// while preserving 100% the TurtleRace Store / ReferenceSimulator & Rarity color palettes.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const closeIconPath = path.join(__dirname, 'data', 'images', 'TR_Toony_Icon_Close.png');
const CLOSE_ICON_B64 = fs.existsSync(closeIconPath)
  ? fs.readFileSync(closeIconPath).toString('base64')
  : '';

export const STORE_RESTYLE_SCRIPT = `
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

const comps = await figma.getNodeByIdAsync('28:26637');
if (!comps) throw new Error('Section TR / Store Polished Components (28:26637) tidak ditemukan.');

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

// 100% Authentic TurtleRace Store Palette: [topBright, midMain, bottomRich, lip3D, specularEdge]
// Zero harsh neon red — Active tab uses Warm Honey-Gold (matching HUD Coins/Turtles), Close uses soft Coral-Rose + custom 3D icon
const STORE_PALETTE = {
  ModalShell:  ['#75F0FF', '#1E9FF5', '#0B63BD', '#063875', '#C7FAFF'],
  Header:      ['#5CE6FF', '#1478EB', '#08429C', '#04245C', '#C2F8FF'],
  Close:       ['#FFBAC4', '#F0657A', '#C43B52', '#821D30', '#FFE3E8'],
  TabActive:   ['#FFF480', '#FFC72C', '#E69100', '#9E5800', '#FFFFCC'],
  TabInactive: ['#78A8E8', '#416FB0', '#284A80', '#183059', '#BFE0FF'],
  ActionCoins: ['#88FF2E', '#2BD130', '#109424', '#096116', '#DCFF9E'],
  ActionRobux: ['#5CE6FF', '#1988F5', '#0A52B8', '#063580', '#C2F8FF'],
  ActionInfo:  ['#5CE6FF', '#1490EB', '#0958AD', '#063875', '#C2F8FF'],
  Disabled:    ['#DCE8F2', '#B8CCDE', '#96AFC7', '#6E879E', '#F5FAFF'],
  OutcomeCommon:    ['#70EDFF', '#14B8F5', '#0973BD', '#054A80', '#C7FAFF'],
  OutcomeUncommon:  ['#88FF2E', '#2BD130', '#109424', '#096116', '#DCFF9E'],
  OutcomeRare:      ['#DF80FF', '#9830F5', '#5E12B8', '#3B087A', '#F4CCFF'],
  OutcomeEpic:      ['#FFF04D', '#FFA600', '#D45A00', '#8F3500', '#FFFFB8'],
  OutcomeLegendary: ['#FFE066', '#FF8C24', '#CC4B00', '#852A00', '#FFF5B8']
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

// Helper that injects or updates 'Inner white rim' + 'Soft glossy cap' inside a component/frame
function ensureJellyLayers(n, pal, radius = 14, bottomLip = 6, strokeW = 2.5, withDropShadow = true) {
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
      { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.85 }, offset: { x: 0, y: 3 }, radius: 0, visible: true, blendMode: 'NORMAL' },
      { type: 'DROP_SHADOW', color: { ...rgb(TR_SHADOW), a: 0.20 }, offset: { x: 0, y: 6 }, radius: 8, visible: true, blendMode: 'NORMAL' }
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
  rim.strokes = [{ type: 'SOLID', color: rgb(edge), opacity: 0.82 }];
  rim.strokeWeight = 1.6;
  rim.strokeAlign = 'INSIDE';
  rim.effects = [
    {
      type: 'INNER_SHADOW',
      color: { r: 1, g: 1, b: 1, a: 0.58 },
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
  gloss.resize(Math.max(8, n.width - (inset + 3.5) * 2), Math.max(6, Math.min(44, Math.round((n.height - bottomLip - inset) * 0.38))));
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

// 1. Upgrade TR/Store/Header component
const headerComp = comps.findOne(n => n.type === 'COMPONENT' && n.name === 'TR/Store/Header');
if (headerComp) {
  ensureJellyLayers(headerComp, STORE_PALETTE.Header, 16, 6, 2.5, true);
  const title = headerComp.findOne(n => n.type === 'TEXT');
  if (title) {
    await styleTextNode(title, TR_OUTLINE, 2.2, 2, '#FFFFFF');
  }
  // Style the Close button inside TR/Store/Header with the generated 3D Toony Close icon
  const closeBtn = headerComp.children.find(n => (n.type === 'INSTANCE' || n.type === 'FRAME') && n.name !== 'Icon / Shop' && n.x > 200);
  if (closeBtn && CLOSE_ICON_B64) {
    const closeImg = figma.createImage(figma.base64Decode(CLOSE_ICON_B64));
    let closeIconComp = comps.findOne(n => n.type === 'COMPONENT' && n.name === 'TR/Store/Icon/Close');
    if (!closeIconComp) {
      closeIconComp = figma.createComponent();
      closeIconComp.name = 'TR/Store/Icon/Close';
      comps.appendChild(closeIconComp);
      closeIconComp.x = 1360;
      closeIconComp.y = 340;
    }
    closeIconComp.resize(40, 40);
    closeIconComp.fills = [{ type: 'IMAGE', scaleMode: 'FIT', imageHash: closeImg.hash }];
    closeIconComp.strokes = [];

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
    mutated.push(closeBtn.id, closeIconComp.id);
  }
}

// 2. Upgrade TR/Store/SectionTab variants (Active Red & Inactive Steel-Blue)
const tabSet = comps.findOne(n => n.type === 'COMPONENT_SET' && n.name === 'TR/Store/SectionTab');
if (tabSet) {
  for (const c of tabSet.children) {
    const isActive = c.name.includes('Active');
    ensureJellyLayers(c, isActive ? STORE_PALETTE.TabActive : STORE_PALETTE.TabInactive, 14, 5.5, 2.5, true);
    const t = c.findOne(n => n.type === 'TEXT');
    if (t) {
      await styleTextNode(t, TR_OUTLINE, 1.8, 2, '#FFFFFF');
    }
  }
}

// 3. Upgrade TR/Store/Action variants (Coins, Robux, Info)
const actionSet = comps.findOne(n => n.type === 'COMPONENT_SET' && n.name === 'TR/Store/Action');
if (actionSet) {
  for (const c of actionSet.children) {
    const pr = c.variantProperties || {};
    const kind = pr.Kind || 'Coins';
    const state = pr.State || 'Default';
    if (state === 'Disabled' || state === 'Pending') {
      ensureJellyLayers(c, STORE_PALETTE.Disabled, 14, 4.5, 2.2, false);
      const t = c.findOne(n => n.type === 'TEXT');
      if (t) {
        await styleTextNode(t, '#FFFFFF', 0, 0, '#142E47');
      }
    } else {
      const pal = kind === 'Coins' ? STORE_PALETTE.ActionCoins : (kind === 'Robux' ? STORE_PALETTE.ActionRobux : STORE_PALETTE.ActionInfo);
      ensureJellyLayers(c, pal, 14, 6, 2.5, true);
      const t = c.findOne(n => n.type === 'TEXT');
      if (t) {
        await styleTextNode(t, TR_OUTLINE, 1.8, 2, '#FFFFFF');
      }
    }
  }
}

// 4. Upgrade TR/Store/Outcome (5 Rarity turtle preview cards)
const outcomeSet = comps.findOne(n => n.type === 'COMPONENT_SET' && n.name === 'TR/Store/Outcome');
if (outcomeSet) {
  for (const c of outcomeSet.children) {
    const rName = (c.variantProperties && c.variantProperties.Rarity) || 'Common';
    const rPal = STORE_PALETTE['Outcome' + rName] || STORE_PALETTE.OutcomeCommon;
    // Clean up any index 0/1 layers behind the card's native artwork, and style the outer frame + badge + text
    for (const oldLayer of c.children.filter(ch => ch.name === 'Inner white rim' || ch.name === 'Soft glossy cap')) {
      oldLayer.remove();
    }
    c.cornerRadius = 16;
    c.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
    c.strokeWeight = 2.5;
    c.effects = [
      { type: 'INNER_SHADOW', color: { r: 1, g: 1, b: 1, a: 0.55 }, offset: { x: 0, y: 2 }, radius: 0, visible: true, blendMode: 'NORMAL' },
      { type: 'INNER_SHADOW', color: { ...rgb(rPal[3]), a: 0.85 }, offset: { x: 0, y: -5 }, radius: 0, visible: true, blendMode: 'NORMAL' },
      { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.88 }, offset: { x: 0, y: 3 }, radius: 0, visible: true, blendMode: 'NORMAL' }
    ];
    for (const tx of c.findAll(n => n.type === 'TEXT')) {
      await styleTextNode(tx, TR_OUTLINE, 1.5, 1.5, '#FFFFFF');
      tx.fontName = { family: 'Fredoka One', style: 'Regular' };
    }
    const badgeInst = c.children.find(n => n.type === 'INSTANCE' && /common|rare|epic|legendary/i.test(n.name));
    if (badgeInst) {
      badgeInst.cornerRadius = 8;
      badgeInst.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
      badgeInst.strokeWeight = 1.6;
      badgeInst.fills = linearGrad([
        [0.00, rPal[0]],
        [0.50, rPal[1]],
        [1.00, rPal[2]]
      ]);
    }
    mutated.push(c.id);
  }
}

// 5. Upgrade all 9 Store / Improved frames (ModalShell, StoreScroller, Banners, EggCards, Gamepass, MoneyPacks)
const storeFrameIds = ['14:5166', '11:2', '14:6008', '14:6850', '14:7692', '14:1107', '14:8534', '14:9376', '14:1949'];
const EGG_CARD_THEMES = {
  EggCard_MeadowShellEgg: {
    pal: ['#F2FFE8', '#C6F794', '#6EE038', '#148A22', '#FFFFFF'],
    thumbTop: '#FFFFFF', thumbBottom: '#C6F794', rim: '#2BD130',
    badgePal: ['#88FF2E', '#2BD130', '#109424', '#096116', '#DCFF9E']
  },
  EggCard_MysticShellEgg: {
    pal: ['#F8EBFF', '#DFA8FF', '#A654F7', '#5210A3', '#FFFFFF'],
    thumbTop: '#FFFFFF', thumbBottom: '#DFA8FF', rim: '#9830F5',
    badgePal: ['#DF80FF', '#9830F5', '#5E12B8', '#3B087A', '#F4CCFF']
  },
  EggCard_AncientCarapaceEgg: {
    pal: ['#FFF9DE', '#FFDF75', '#FFA819', '#B84D00', '#FFFFFF'],
    thumbTop: '#FFFFFF', thumbBottom: '#FFDF75', rim: '#FF9C00',
    badgePal: ['#FFF04D', '#FFA600', '#D45A00', '#8F3500', '#FFFFB8']
  },
  EggCard_TitanCrownEgg: {
    pal: ['#FFF2E2', '#FFC480', '#FF7824', '#A82900', '#FFFFFF'],
    thumbTop: '#FFFFFF', thumbBottom: '#FFC480', rim: '#FF7B00',
    badgePal: ['#FFD438', '#FF7B00', '#C43E00', '#802200', '#FFF2A6']
  }
};

const BANNER_THEMES = {
  Featured:  ['#5CE6FF', '#1988F5', '#0A52B8', '#063580', '#C2F8FF'],
  Gamepass:  ['#DF80FF', '#9830F5', '#5E12B8', '#3B087A', '#F4CCFF'],
  MoneyPack: ['#88FF2E', '#2BD130', '#109424', '#096116', '#DCFF9E']
};

for (const fid of storeFrameIds) {
  const f = await figma.getNodeByIdAsync(fid);
  if (!f) continue;

  // A. ModalShell -> Vibrant Sky-Azure 3D Jelly Outer Cushion Frame (Matches Toony HUD!)
  const shell = f.findOne(n => n.name === 'ModalShell');
  if (shell) {
    ensureJellyLayers(shell, STORE_PALETTE.ModalShell, 24, 9, 3.5, true);
    shell.effects = [
      { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.94 }, offset: { x: 0, y: 7 }, radius: 0, visible: true, blendMode: 'NORMAL' },
      { type: 'DROP_SHADOW', color: { ...rgb(TR_SHADOW), a: 0.38 }, offset: { x: 0, y: 14 }, radius: 22, visible: true, blendMode: 'NORMAL' }
    ];
    mutated.push(shell.id);
  }

  // B. StoreScroller -> Bright Milky-Ice Recessed Content Well with #142E47 Navy Border
  const sc = f.findOne(n => n.name === 'StoreScroller');
  if (sc) {
    sc.cornerRadius = 18;
    sc.fills = linearGrad([
      [0.00, '#BCE8FA'],
      [0.08, '#DEF5FF'],
      [1.00, '#F5FCFF']
    ]);
    sc.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
    sc.strokeWeight = 2.5;
    sc.effects = [
      { type: 'INNER_SHADOW', color: { ...rgb('#1988F5'), a: 0.32 }, offset: { x: 0, y: 3 }, radius: 0, visible: true, blendMode: 'NORMAL' }
    ];
    mutated.push(sc.id);
  }

  // C. Category Banners ('Featured', 'Gamepass', 'MoneyPack') -> Full 3D Jelly Banners with Fitted Artwork
  for (const [bName, bPal] of Object.entries(BANNER_THEMES)) {
    const b = f.findOne(n => n.type === 'FRAME' && n.name === bName);
    if (!b) continue;
    const { rim, gloss, inset } = ensureJellyLayers(b, bPal, 16, 5.5, 2.5, true);
    const art = b.children.find(c => c.name.startsWith('TurboArt /'));
    if (art) {
      art.x = inset;
      art.y = inset;
      art.resize(Math.max(12, b.width - inset * 2), Math.max(12, b.height - inset - 5.5));
      art.cornerRadius = 14;
      // Place art right above 'Inner white rim' and below 'Soft glossy cap'
      const rimIdx = b.children.indexOf(rim);
      b.insertChild(rimIdx + 1, art);
      const artIdx = b.children.indexOf(art);
      b.insertChild(artIdx + 1, gloss);
    }
    const texts = b.children.filter(c => c.type === 'TEXT');
    if (texts[0]) {
      await styleTextNode(texts[0], TR_OUTLINE, 2.0, 2, '#FFFFFF');
    }
    if (texts[1]) {
      await styleTextNode(texts[1], TR_OUTLINE, 1.5, 1.5, '#FFFFFF');
    }
    mutated.push(b.id);
  }

  // D. Egg Cards ('EggCard_MeadowShellEgg', 'EggCard_MysticShellEgg', 'EggCard_AncientCarapaceEgg', 'EggCard_TitanCrownEgg')
  for (const [cardName, theme] of Object.entries(EGG_CARD_THEMES)) {
    const card = f.findOne(n => n.type === 'FRAME' && n.name === cardName);
    if (!card) continue;
    ensureJellyLayers(card, theme.pal, 18, 6.5, 2.5, true);

    // Egg Thumbnail Frame -> 3D Glossy Squircle Pod
    const thumb = card.findOne(n => n.type === 'FRAME' && n.name.startsWith('EggThumbnail'));
    if (thumb) {
      thumb.cornerRadius = 16;
      thumb.fills = linearGrad([
        [0.00, theme.thumbTop],
        [1.00, theme.thumbBottom]
      ]);
      thumb.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
      thumb.strokeWeight = 2.5;
      thumb.effects = [
        { type: 'INNER_SHADOW', color: { r: 1, g: 1, b: 1, a: 0.80 }, offset: { x: 0, y: 2 }, radius: 0, visible: true, blendMode: 'NORMAL' },
        { type: 'INNER_SHADOW', color: { ...rgb(theme.rim), a: 0.65 }, offset: { x: 0, y: -4 }, radius: 0, visible: true, blendMode: 'NORMAL' },
        { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.85 }, offset: { x: 0, y: 2 }, radius: 0, visible: true, blendMode: 'NORMAL' }
      ];
      mutated.push(thumb.id);
    }

    // EggName -> Bold White with #142E47 Navy Outline so it pops like the HUD!
    const eggName = card.findOne(n => n.type === 'TEXT' && n.name === 'EggName');
    if (eggName) {
      await styleTextNode(eggName, TR_OUTLINE, 2.0, 2, '#FFFFFF');
    }

    // EggStatus, OddsSummary, and Pity -> Crisp Outlined White + Gold Toony Typography
    const eggStatus = card.findOne(n => n.type === 'TEXT' && n.name === 'EggStatus');
    if (eggStatus) {
      await styleTextNode(eggStatus, TR_OUTLINE, 1.5, 1.5, '#FFFFFF');
      eggStatus.fontName = { family: 'Montserrat', style: 'Bold' };
    }
    const oddsSummary = card.findOne(n => n.type === 'TEXT' && n.name === 'OddsSummary');
    if (oddsSummary) {
      await styleTextNode(oddsSummary, TR_OUTLINE, 1.6, 1.5, '#FFE23B');
      oddsSummary.fontName = { family: 'Fredoka One', style: 'Regular' };
    }
    const pityTxt = card.findOne(n => n.type === 'TEXT' && n.name.startsWith('Pity'));
    if (pityTxt) {
      await styleTextNode(pityTxt, TR_OUTLINE, 1.5, 1.5, '#FFFFFF');
      pityTxt.fontName = { family: 'Fredoka One', style: 'Regular' };
    }

    // RarityBadge ('UP TO UNCOMMON', etc.) -> 3D Jelly Pill
    const badge = card.findOne(n => n.type === 'FRAME' && n.name === 'RarityBadge');
    if (badge) {
      ensureJellyLayers(badge, theme.badgePal, 10, 3.5, 1.8, true);
      const bt = badge.findOne(n => n.type === 'TEXT');
      if (bt) {
        await styleTextNode(bt, TR_OUTLINE, 1.4, 1, '#FFFFFF');
      }
      mutated.push(badge.id);
    }

    mutated.push(card.id);
  }

  // E. GamepassCard_1 & MoneyPackCard_1..4 -> Full 3D Jelly Cards
  const packCards = f.findAll(n => n.type === 'FRAME' && (n.name === 'GamepassCard_1' || n.name.startsWith('MoneyPackCard_')));
  for (const pc of packCards) {
    const isGp = pc.name === 'GamepassCard_1';
    const pcPal = isGp
      ? ['#FAF0FF', '#E5C2FF', '#B878FF', '#5E12B8', '#FFFFFF']
      : ['#F0FCFF', '#B8ECFF', '#6FD2F7', '#0A52B8', '#FFFFFF'];
    ensureJellyLayers(pc, pcPal, 16, 6, 2.5, true);
    for (const tx of pc.children.filter(c => c.type === 'TEXT')) {
      await styleTextNode(tx, TR_OUTLINE, 1.8, 2, '#FFFFFF');
    }
    const gpInfo = pc.findOne(n => n.type === 'FRAME' && n.name === 'GamepassInfo');
    if (gpInfo) {
      for (const tx of gpInfo.children.filter(c => c.type === 'TEXT')) {
        await styleTextNode(tx, TR_OUTLINE, 1.6, 1.5, '#FFFFFF');
      }
    }
    mutated.push(pc.id);
  }
}

const targetFrame = await figma.getNodeByIdAsync('14:5166');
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
