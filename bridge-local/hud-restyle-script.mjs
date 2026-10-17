// Self-contained Figma Plugin API script that restyles TR / HUD Toony Pop (27:25831)
// and TR / Toony Pop Components (27:25832) in 'Turtle Race Design' using 100% the
// TurtleRace Color Palette (Deep Navy #142E47 outlines + Turtle Turbo Pop / ReferenceSimulator hues)
// with the 3D Glossy Jelly Cushion Artstyle (thick 3D bottom lip + top specular rim + glossy dome cap).

export const HUD_RESTYLE_SCRIPT = `
await figma.loadAllPagesAsync();
const page = figma.root.children.find(p => p.name === '02 Screens & Responsive QA') || figma.currentPage;
await figma.setCurrentPageAsync(page);

const section = (await figma.getNodeByIdAsync('27:25831')) || page.findOne(n => n.type === 'SECTION' && n.name === 'TR / HUD Toony Pop');
const comps = (await figma.getNodeByIdAsync('27:25832')) || page.findOne(n => n.type === 'SECTION' && n.name === 'TR / Toony Pop Components');
if (!section || !comps) {
  throw new Error('Section TR / HUD Toony Pop (27:25831) atau TR / Toony Pop Components (27:25832) tidak ditemukan di file ini.');
}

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

// 100% TurtleRace Deep Navy Outline (#142E47) & Shadow (#0D1D2D)
const TR_OUTLINE = '#142E47';
const TR_SHADOW  = '#0D1D2D';

// Update local effect styles for crisp TurtleRace 3D navy drop shadow
const effects = await figma.getLocalEffectStylesAsync();
const raisedStyle = effects.find(e => e.name === 'TR/Toony/Raised');
if (raisedStyle) {
  raisedStyle.effects = [
    { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.88 }, offset: { x: 0, y: 4 }, radius: 0, visible: true, blendMode: 'NORMAL' },
    { type: 'DROP_SHADOW', color: { ...rgb(TR_SHADOW), a: 0.24 }, offset: { x: 0, y: 7 }, radius: 10, visible: true, blendMode: 'NORMAL' }
  ];
}
const pressedStyle = effects.find(e => e.name === 'TR/Toony/Pressed');
if (pressedStyle) {
  pressedStyle.effects = [
    { type: 'DROP_SHADOW', color: { ...rgb(TR_OUTLINE), a: 0.88 }, offset: { x: 0, y: 1 }, radius: 0, visible: true, blendMode: 'NORMAL' },
    { type: 'DROP_SHADOW', color: { ...rgb(TR_SHADOW), a: 0.14 }, offset: { x: 0, y: 3 }, radius: 4, visible: true, blendMode: 'NORMAL' }
  ];
}

// 100% Authentic TurtleRace Palette:
// [topBright, midMain, bottomRich, lip3D, specularEdge]
const TR_PALETTE = {
  Shop:     ['#FFD438', '#FF8800', '#E05500', '#9E3300', '#FFF39E'],
  Turtles:  ['#5CE6FF', '#149BF5', '#0960C4', '#063C85', '#C2F8FF'],
  Tasks:    ['#88FF2E', '#2BD130', '#109424', '#096116', '#DCFF9E'],
  Trade:    ['#52FFE4', '#10C9B0', '#06857A', '#045752', '#C4FFF5'],
  Reward:   ['#FFF04D', '#FFB300', '#D96B00', '#964300', '#FFFAB3'],
  Settings: ['#DF80FF', '#9830F5', '#5E12B8', '#3B087A', '#F5D6FF'],
  Home:     ['#88FF2E', '#2BD130', '#109424', '#096116', '#DCFF9E'],
  Track:    ['#FFE038', '#FF9400', '#D45200', '#913300', '#FFF5A6'],
  Upgrade:  ['#5CE6FF', '#1988F5', '#0A52B8', '#063580', '#C2F8FF'],
  Profile:  ['#5CE6FF', '#1988F5', '#0A52B8', '#063580', '#C2F8FF'],
  Coins:    ['#FFE44D', '#FFA600', '#D46200', '#8F3D00', '#FFF7AD'],
  Pearls:   ['#5CE6FF', '#1296F0', '#085EB8', '#053C7A', '#C2F8FF'],
  Streak:   ['#E878FF', '#A224EB', '#640FA8', '#3E076E', '#F7D6FF']
};

// Also sync the 'TR Proposal Toony HUD' variable collection to match clean TurtleRace colors
const vars = await figma.variables.getLocalVariablesAsync();
const collections = await figma.variables.getLocalVariableCollectionsAsync();
const collection = collections.find(c => c.name === 'TR Proposal Toony HUD');
if (collection) {
  const mode = collection.modes[0].modeId;
  for (const [toneName, [top, mid, bottom, lip, edge]] of Object.entries(TR_PALETTE)) {
    const map = { top, mid, bottom, edge };
    for (const [slot, hex] of Object.entries(map)) {
      const v = vars.find(x => x.variableCollectionId === collection.id && x.name === 'color/' + toneName.toLowerCase() + '/' + slot);
      if (v) {
        v.setValueForMode(mode, rgb(hex));
      }
    }
  }
}

async function styleTextNode(t, strokeHex = TR_OUTLINE, weight = 2.0, shadowY = 2, fillHex = '#FFFFFF') {
  for (const seg of t.getStyledTextSegments(['fontName'])) {
    await figma.loadFontAsync(seg.fontName);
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

// Applies the 3D Glossy Jelly Block artstyle (from reference image) using strictly TurtleRace's palette:
// - Outer node 'n' acts as the 3D extruded base + deep self-colored bottom lip + #142E47 navy contour
// - 'Inner white rim' acts as the raised glossy cushion face (inset 2px on sides/top, 6-7px at bottom for 3D lip!)
// - 'Soft glossy cap' acts as the curved upper-half specular highlight dome
async function style3DJellySurface(n, tone, state = 'Default') {
  const isCompact = n.width <= 72 || (n.height <= 52 && n.name.includes('State=') && !n.name.includes('Tone='));
  const [top, mid, bottom, lip, edge] = TR_PALETTE[tone] || TR_PALETTE.Turtles;
  const baseRadius = typeof n.cornerRadius === 'number' ? n.cornerRadius : (isCompact ? 14 : 20);

  // 1. Outer frame = 3D Base Extrusion Lip (dark shade of same hue at bottom) + Crisp #142E47 Navy Border
  n.fills = linearGrad([
    [0.00, mid],
    [0.60, bottom],
    [0.78, lip],
    [1.00, lip]
  ]);
  n.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
  n.strokeWeight = isCompact ? 2 : 2.5;
  n.strokeAlign = 'INSIDE';
  mutated.push(n.id);

  // 2. Raised Jelly Cushion Face ('Inner white rim')
  const rim = n.children.find(c => c.name === 'Inner white rim');
  if (rim) {
    const sideInset = isCompact ? 2 : 2.5;
    const topInset = isCompact ? 2 : 2.5;
    const bottomLipHeight = state === 'Pressed' ? (isCompact ? 3 : 4) : (isCompact ? 5.5 : 7.5);
    rim.x = sideInset;
    rim.y = topInset;
    rim.resize(
      Math.max(12, n.width - sideInset * 2),
      Math.max(12, n.height - topInset - bottomLipHeight)
    );
    rim.cornerRadius = Math.max(8, baseRadius - 2);
    rim.constraints = { horizontal: 'STRETCH', vertical: 'STRETCH' };
    rim.opacity = 1;
    rim.fills = linearGrad([
      [0.00, top],
      [0.48, mid],
      [1.00, bottom]
    ]);
    rim.strokes = [{ type: 'SOLID', color: rgb(edge), opacity: 0.72 }];
    rim.strokeWeight = isCompact ? 1.0 : 1.5;
    rim.strokeAlign = 'INSIDE';
    rim.effects = [
      {
        type: 'INNER_SHADOW',
        color: { r: 1, g: 1, b: 1, a: 0.55 },
        offset: { x: 0, y: 2 },
        radius: 0,
        visible: true,
        blendMode: 'NORMAL'
      },
      {
        type: 'DROP_SHADOW',
        color: { ...rgb(lip), a: 0.90 },
        offset: { x: 0, y: 2 },
        radius: 0,
        visible: true,
        blendMode: 'NORMAL'
      }
    ];
    mutated.push(rim.id);
  }

  // 3. Upper-Half Glossy Specular Dome ('Soft glossy cap')
  const gloss = n.children.find(c => c.name === 'Soft glossy cap');
  if (gloss) {
    const gx = isCompact ? 4.5 : 6;
    const gy = isCompact ? 3.5 : 4.5;
    const faceH = n.height - (isCompact ? 7.5 : 10);
    const gh = Math.round(faceH * 0.44);
    gloss.x = gx;
    gloss.y = gy;
    gloss.resize(Math.max(8, n.width - gx * 2), Math.max(5, gh));
    gloss.cornerRadius = Math.max(6, baseRadius - 5);
    gloss.constraints = { horizontal: 'STRETCH', vertical: 'MIN' };
    gloss.fills = linearGrad([
      [0.00, '#FFFFFF', state === 'Pressed' ? 0.22 : 0.48],
      [0.75, '#FFFFFF', state === 'Pressed' ? 0.05 : 0.12],
      [1.00, '#FFFFFF', 0.00]
    ]);
    mutated.push(gloss.id);
  }

  // 4. Text labels ('Caption', 'PlayerName', 'Value')
  const textNodes = n.findAll(ch => ch.type === 'TEXT');
  for (const t of textNodes) {
    await styleTextNode(t, TR_OUTLINE, isCompact ? 1.5 : 2.0, isCompact ? 1 : 2);
  }
}

async function styleCurrencyPill(n, currencyType) {
  await style3DJellySurface(n, currencyType || 'Coins', 'Default');

  // Style the '+' button inside Coins & Pearls pills using TurtleRace Green / White + #142E47 Navy border
  const hit = n.children.find(c => c.name === 'Add currency / 44px hit');
  if (hit && 'children' in hit) {
    const badge = hit.children.find(c => c.name === 'Plus badge');
    if (badge) {
      badge.cornerRadius = 14;
      badge.fills = linearGrad([
        [0.00, '#9EFF3B'],
        [0.50, '#2BD130'],
        [1.00, '#109424']
      ]);
      badge.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
      badge.strokeWeight = 2;
      badge.effects = [
        {
          type: 'DROP_SHADOW',
          color: { ...rgb(TR_OUTLINE), a: 0.85 },
          offset: { x: 0, y: 2 },
          radius: 0,
          visible: true,
          blendMode: 'NORMAL'
        },
        {
          type: 'INNER_SHADOW',
          color: { r: 1, g: 1, b: 1, a: 0.55 },
          offset: { x: 0, y: 2 },
          radius: 0,
          visible: true,
          blendMode: 'NORMAL'
        }
      ];
      mutated.push(badge.id);
    }
    const plusIcon = hit.children.find(c => c.name === 'Icon / Plus');
    if (plusIcon && 'findAll' in plusIcon) {
      for (const vec of plusIcon.findAll(v => 'strokes' in v || 'fills' in v)) {
        if (Array.isArray(vec.strokes) && vec.strokes.length > 0) {
          vec.strokes = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
          if ('strokeWeight' in vec) vec.strokeWeight = 2.6;
        }
        if (Array.isArray(vec.fills) && vec.fills.length > 0 && vec.type === 'VECTOR') {
          vec.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
        }
      }
      plusIcon.effects = [
        {
          type: 'DROP_SHADOW',
          color: { ...rgb(TR_OUTLINE), a: 0.9 },
          offset: { x: 0, y: 1 },
          radius: 0,
          visible: true,
          blendMode: 'NORMAL'
        }
      ];
      mutated.push(plusIcon.id);
    }
  }
}

// Restore Home & Track vector icon outlines to TurtleRace Deep Navy (#142E47)
for (const iconName of ['TR/Toony/Icon/Home', 'TR/Toony/Icon/Track']) {
  const ic = comps.findOne(n => n.type === 'COMPONENT' && n.name === iconName);
  if (ic) {
    for (const v of ic.findAll(ch => ch.type === 'VECTOR')) {
      if (Array.isArray(v.strokes) && v.strokes.length > 0) {
        v.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
      }
      if (Array.isArray(v.fills) && v.fills.length > 0 && v.fills[0].type === 'SOLID') {
        const c = v.fills[0].color;
        if (c.r < 0.4 && c.g < 0.3) {
          v.fills = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
        }
      }
    }
    mutated.push(ic.id);
  }
}

// Apply to all Component Sets in TR / Toony Pop Components
const sets = comps.findAll(n => n.type === 'COMPONENT_SET');
for (const set of sets) {
  for (const c of set.children) {
    const pr = c.variantProperties || {};
    if (set.name === 'TR/Toony/Currency' || pr.Currency) {
      await styleCurrencyPill(c, pr.Currency || 'Coins');
    } else {
      const tone = pr.Color || pr.Tone || 'Turtles';
      const state = pr.State || 'Default';
      await style3DJellySurface(c, tone, state);
    }
  }
}

// Apply to Profile / avatar fallback in HUD frames
const profiles = section.findAll(n => n.type === 'FRAME' && n.name === 'Profile / avatar fallback');
for (const p of profiles) {
  await style3DJellySurface(p, 'Profile', 'Default');
  const colBadge = p.findOne(n => n.name === 'Collection badge');
  if (colBadge) {
    colBadge.fills = linearGrad([
      [0.00, '#DF80FF'],
      [0.50, '#9830F5'],
      [1.00, '#5E12B8']
    ]);
    colBadge.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
    colBadge.strokeWeight = 2;
    mutated.push(colBadge.id);
  }
  const starVec = p.findOne(n => n.type === 'STAR');
  if (starVec) {
    starVec.fills = linearGrad([
      [0.00, '#FFF59E'],
      [1.00, '#FFD438']
    ]);
    starVec.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
    starVec.strokeWeight = 1.5;
    mutated.push(starVec.id);
  }
}

// Apply to AreaBanner in all 3 HUD frames (TurtleRace Ice-Cyan / White Pill + #142E47 Navy Border)
const banners = section.findAll(n => n.type === 'FRAME' && n.name === 'AreaBanner');
for (const b of banners) {
  b.fills = linearGrad([
    [0.00, '#FFFFFF'],
    [1.00, '#D5EDF5']
  ]);
  b.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
  b.strokeWeight = 2;
  b.effects = [
    {
      type: 'DROP_SHADOW',
      color: { ...rgb(TR_OUTLINE), a: 0.75 },
      offset: { x: 0, y: 2 },
      radius: 0,
      visible: true,
      blendMode: 'NORMAL'
    }
  ];
  mutated.push(b.id);
  const areaText = b.findOne(n => n.type === 'TEXT' && n.name === 'Area');
  if (areaText) {
    await styleTextNode(areaText, TR_OUTLINE, 0, 0, TR_OUTLINE);
  }
}

// Restore the interaction state board card to clean TurtleRace Ice-White + #142E47 border
const stateBoard = section.findOne(n => n.type === 'FRAME' && n.name === 'Toony / interaction states');
if (stateBoard) {
  stateBoard.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
  stateBoard.strokes = [{ type: 'SOLID', color: rgb(TR_OUTLINE) }];
  stateBoard.strokeWeight = 2;
  mutated.push(stateBoard.id);
}

// Update section summary text
const summary = section.findOne(n => n.type === 'TEXT' && n.name === 'Summary');
if (summary) {
  for (const s of summary.getStyledTextSegments(['fontName'])) {
    await figma.loadFontAsync(s.fontName);
  }
  summary.characters = '3D Glossy Jelly Cushion Artstyle · 100% TurtleRace Palette (#142E47 Navy Outlines) · Raised Cushion Face + 3D Bottom Lip + Specular Dome';
  mutated.push(summary.id);
}

const desktop = await figma.getNodeByIdAsync('27:26154');
let previewBase64 = null;
if (desktop) {
  figma.currentPage.selection = [desktop];
  figma.viewport.scrollAndZoomIntoView([desktop]);
  const bytes = await desktop.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 1 } });
  previewBase64 = figma.base64Encode(bytes);
}

return {
  ok: true,
  mutatedCount: mutated.length,
  componentVariants: sets.reduce((acc, s) => acc + s.children.length, 0),
  desktopId: desktop ? desktop.id : null,
  previewBase64
};
`;
