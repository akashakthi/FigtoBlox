import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ARTIFACT_DIR = 'C:/Users/Administrator/.gemini/antigravity/brain/7196744f-04b8-46db-9f94-7dfee07a12b6';
const RESULT_PATH = 'e:/SkillAgentShakthi/Figma/bridge-local/data/last-figma-exec-result.json';
const closeIconPath = path.join(__dirname, 'data', 'images', 'TR_Toony_Icon_Close.png');
const CLOSE_ICON_B64 = fs.existsSync(closeIconPath) ? fs.readFileSync(closeIconPath).toString('base64') : '';

async function execFigma(code, timeoutMs = 28000) {
  const fullCode = `figma.currentPage.selection = [];\n` + code;
  const res = await fetch('http://localhost:8790/api/figma-exec', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code: fullCode, timeoutMs })
  });
  const data = await res.json();
  if (data.ok) return data.result;
  if (data.queued && data.reqId) {
    const start = Date.now();
    while (Date.now() - start < 35000) {
      await new Promise(r => setTimeout(r, 800));
      try {
        const saved = JSON.parse(fs.readFileSync(RESULT_PATH, 'utf8'));
        if (saved.reqId === data.reqId) {
          if (saved.ok) return saved.result;
          throw new Error(saved.error || 'Figma exec failed');
        }
      } catch (e) {
        if (e.message && !e.message.includes('JSON')) throw e;
      }
    }
  }
  throw new Error(JSON.stringify(data));
}

const CODE = `
  const CLOSE_ICON_B64 = '${CLOSE_ICON_B64}';
  const closeImg = CLOSE_ICON_B64 ? figma.createImage(figma.base64Decode(CLOSE_ICON_B64)) : null;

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
  const loadedFonts = new Set();

  async function loadNodeFont(textNode) {
    if (!textNode || textNode.type !== 'TEXT') return;
    try {
      if (textNode.fontName && textNode.fontName !== figma.mixed) {
        const key = textNode.fontName.family + '::' + textNode.fontName.style;
        if (!loadedFonts.has(key)) {
          await figma.loadFontAsync(textNode.fontName);
          loadedFonts.add(key);
        }
      }
    } catch {}
  }

  function setTextStyle(node, fillHex = '#FFFFFF', strokeHex = DARK_OUTLINE, strokeW = 1.6, dropShadow = true) {
    if (!node || node.type !== 'TEXT') return;
    try {
      node.fills = [solid(fillHex)];
      if (strokeHex && strokeW > 0) {
        node.strokes = [solid(strokeHex)];
        node.strokeWeight = strokeW;
        try { node.strokeAlign = 'OUTSIDE'; } catch {}
        try { node.strokeJoin = 'ROUND'; } catch {}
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

  function applyCloseIcon(header) {
    if (!header || !closeImg) return;
    const closeBtn = header.findOne(n => n.type === 'INSTANCE' && n.name.startsWith('Close'));
    if (closeBtn) {
      closeBtn.cornerRadius = 12;
      closeBtn.fills = [{ type: 'IMAGE', scaleMode: 'FIT', imageHash: closeImg.hash }];
      closeBtn.strokes = [];
      closeBtn.effects = [];
      for (const ch of closeBtn.children || []) {
        try { ch.visible = false; } catch {}
      }
    }
  }

  const RARITY_META = {
    legendary: {
      rank: 5,
      badgeStops: [[0, '#FFE84D'], [1, '#E67E00']],
      badgeStroke: '#FFFFCC',
      statsHex: '#FFF6B8',
      statsText: 'SPD 165 · STA 140'
    },
    epic: {
      rank: 4,
      badgeStops: [[0, '#E580FF'], [1, '#8C1EE0']],
      badgeStroke: '#F5C2FF',
      statsHex: '#FFFFFF',
      statsText: 'SPD 148 · STA 125'
    },
    rare: {
      rank: 3,
      badgeStops: [[0, '#63B8FF'], [1, '#1968E6']],
      badgeStroke: '#B8E2FF',
      statsHex: '#FFFFFF',
      statsText: 'SPD 132 · STA 115'
    },
    uncommon: {
      rank: 2,
      badgeStops: [[0, '#88FF2E'], [1, '#18A828']],
      badgeStroke: '#DCFF9E',
      statsHex: '#FFFFFF',
      statsText: 'SPD 118 · STA 105'
    },
    common: {
      rank: 1,
      badgeStops: [[0, '#63D8FF'], [1, '#1E90FF']],
      badgeStroke: '#B8F2FF',
      statsHex: '#FFFFFF',
      statsText: 'SPD 105 · STA 95'
    }
  };

  function getCardRarityKey(card) {
    if (!card || !('children' in card)) return 'common';
    for (const ch of card.children) {
      const n = ch.name.toLowerCase();
      if (RARITY_META[n]) return n;
    }
    const nm = card.name.toLowerCase();
    if (nm.includes('leatherback') || nm.includes('radiant') || nm.includes('galapagos') || nm.includes('alligator')) return 'legendary';
    if (nm.includes('yangtze') || nm.includes('deepdisk') || nm.includes('angonoka') || nm.includes('softshell')) return 'epic';
    if (nm.includes('arrau') || nm.includes('riverwing') || nm.includes('mata')) return 'rare';
    if (nm.includes('pignose') || nm.includes('pearlfin')) return 'uncommon';
    return 'common';
  }

  async function polishTurtleCardInstance(card, cardW, cardH, isCompact = false) {
    if (!card) return;
    const rKey = getCardRarityKey(card);
    const meta = RARITY_META[rKey] || RARITY_META.common;
    const isNarrow = cardW < 185;
    const isVeryNarrow = cardW < 150;

    try { card.resize(cardW, cardH); } catch {}

    if (isCompact) {
      // TurtleCompact (Horizontal layout: Tortoise on left, Info on right)
      card.paddingTop = 8;
      card.paddingBottom = 8;
      card.paddingLeft = 8;
      card.paddingRight = 8;
      card.itemSpacing = 8;
      card.counterAxisAlignItems = 'CENTER';

      const wellX = 8;
      const wellY = 10;
      const wellW = 82;
      const wellH = Math.max(48, cardH - 18);
      const deckX = 94;
      const deckY = 10;
      const deckW = Math.max(80, cardW - deckX - 8);
      const deckH = wellH;

      if ('children' in card) {
        for (const ch of card.children) {
          try {
            if (ch.name === 'Inset enamel') {
              ch.x = 3; ch.y = 3; ch.resize(cardW - 6, cardH - 6);
            } else if (ch.name === 'Inner light lip') {
              ch.x = 6; ch.y = 6; ch.resize(cardW - 12, 1);
            } else if (ch.name === 'Artwork well') {
              ch.x = wellX; ch.y = wellY; ch.resize(wellW, wellH);
            } else if (ch.name === 'Rarity aura') {
              ch.x = wellX + 8; ch.y = wellY + 6; ch.resize(wellW - 16, wellH - 12);
            } else if (ch.name === 'Aura orbit') {
              ch.x = wellX + 12; ch.y = wellY + 10; ch.resize(wellW - 24, wellH - 20);
            } else if (ch.name === 'Inner orbit') {
              ch.x = wellX + 18; ch.y = wellY + 14; ch.resize(wellW - 36, wellH - 28);
            } else if (ch.name === 'Ground glow') {
              ch.x = wellX + 14; ch.y = wellY + wellH - 10; ch.resize(wellW - 28, 8);
            } else if (ch.name === 'Title and rarity deck') {
              ch.x = deckX; ch.y = deckY; ch.resize(deckW, deckH);
            } else if (ch.name === 'Deck highlight') {
              ch.x = deckX + 6; ch.y = deckY; ch.resize(deckW - 12, 1);
            }
          } catch {}
        }
      }

      const tort = card.children.find(c => c.name === 'Tortoise');
      if (tort) {
        tort.fills = [];
        tort.strokes = [];
        tort.effects = [];
        tort.primaryAxisAlignItems = 'CENTER';
        tort.counterAxisAlignItems = 'CENTER';
        try {
          tort.resize(80, wellH - 4);
          tort.layoutSizingHorizontal = 'FIXED';
          tort.layoutSizingVertical = 'FIXED';
        } catch {}
        if ('children' in tort && tort.children[0]) {
          try { tort.children[0].resize(74, Math.min(46, wellH - 8)); } catch {}
        }
      }

      const info = card.children.find(c => c.name === 'Info');
      if (info && 'children' in info) {
        info.itemSpacing = 3;
        info.primaryAxisAlignItems = 'CENTER';
        for (const ic of info.children) {
          if (ic.type === 'TEXT' && ic.name === 'Name') {
            await loadNodeFont(ic);
            ic.fontSize = 10;
            setTextStyle(ic, '#FFFFFF', DARK_OUTLINE, 1.5, true);
          } else if (RARITY_META[ic.name.toLowerCase()]) {
            ic.fills = [vGrad(meta.badgeStops)];
            ic.strokes = [solid(meta.badgeStroke)];
            ic.strokeWeight = 1.5;
            ic.cornerRadius = 6;
            try { ic.resize(deckW - 12, 16); } catch {}
            for (const bc of ic.children || []) {
              if (bc.type === 'TEXT') {
                await loadNodeFont(bc);
                bc.fontSize = 8.5;
                setTextStyle(bc, '#FFFFFF', DARK_OUTLINE, 1.5, true);
              }
            }
          } else if (ic.type === 'TEXT' && ic.name === 'Stats') {
            await loadNodeFont(ic);
            ic.characters = meta.statsText;
            ic.fontSize = 9;
            setTextStyle(ic, meta.statsHex, DARK_OUTLINE, 1.5, true);
          }
        }
      }
      return;
    }

    // TurtleBase (Vertical layout)
    card.paddingTop = 14;
    card.paddingBottom = 8;
    card.paddingLeft = isVeryNarrow ? 6 : 8;
    card.paddingRight = isVeryNarrow ? 6 : 8;
    card.itemSpacing = 3;
    card.primaryAxisAlignItems = 'MAX';
    card.counterAxisAlignItems = 'CENTER';

    const deckH = isVeryNarrow ? 58 : 64;
    const deckY = cardH - deckH - 7;
    const wellY = 14;
    const wellH = Math.max(40, deckY - wellY - 4);

    if ('children' in card) {
      for (const ch of card.children) {
        try {
          if (ch.name === 'Inset enamel') {
            ch.x = 4; ch.y = 4; ch.resize(cardW - 8, cardH - 8);
          } else if (ch.name === 'Inner light lip') {
            ch.x = 7; ch.y = 7; ch.resize(cardW - 14, 1);
          } else if (ch.name === 'Artwork well') {
            ch.x = 9; ch.y = wellY; ch.resize(cardW - 18, wellH);
          } else if (ch.name === 'Rarity aura') {
            const aw = Math.min(116, cardW - 28);
            const ah = Math.min(82, wellH - 10);
            ch.x = Math.round((cardW - aw) / 2);
            ch.y = wellY + Math.round((wellH - ah) / 2);
            ch.resize(aw, ah);
          } else if (ch.name === 'Aura orbit') {
            const aw = Math.min(102, cardW - 36);
            const ah = Math.min(74, wellH - 16);
            ch.x = Math.round((cardW - aw) / 2);
            ch.y = wellY + Math.round((wellH - ah) / 2);
            ch.resize(aw, ah);
          } else if (ch.name === 'Inner orbit') {
            const aw = Math.min(86, cardW - 46);
            const ah = Math.min(62, wellH - 24);
            ch.x = Math.round((cardW - aw) / 2);
            ch.y = wellY + Math.round((wellH - ah) / 2);
            ch.resize(aw, ah);
          } else if (ch.name === 'Ground glow') {
            const gw = Math.min(92, cardW - 40);
            ch.x = Math.round((cardW - gw) / 2);
            ch.y = wellY + wellH - 12;
            ch.resize(gw, 10);
          } else if (ch.name === 'Title and rarity deck') {
            ch.x = 9; ch.y = deckY; ch.resize(cardW - 18, deckH);
          } else if (ch.name === 'Deck highlight') {
            ch.x = 16; ch.y = deckY; ch.resize(cardW - 32, 1);
          }
        } catch {}
      }
    }

    const tort = card.children.find(c => c.name === 'Tortoise');
    if (tort) {
      tort.fills = [];
      tort.strokes = [];
      tort.effects = [];
      tort.primaryAxisAlignItems = 'CENTER';
      tort.counterAxisAlignItems = 'CENTER';
      tort.paddingTop = 4;
      try {
        tort.layoutSizingHorizontal = 'FILL';
        tort.layoutSizingVertical = 'FILL';
      } catch {}
      if ('children' in tort && tort.children[0]) {
        try {
          const tpW = Math.min(142, cardW - 22);
          const tpH = Math.min(62, wellH - 12);
          tort.children[0].resize(tpW, tpH);
        } catch {}
      }
    }

    const nm = card.children.find(c => c.type === 'TEXT' && c.name === 'Name');
    if (nm) {
      await loadNodeFont(nm);
      nm.fontSize = isVeryNarrow ? 9 : (isNarrow ? 10 : 12);
      nm.textAlignHorizontal = 'CENTER';
      setTextStyle(nm, '#FFFFFF', DARK_OUTLINE, isVeryNarrow ? 1.5 : 1.8, true);
      try { nm.layoutSizingHorizontal = 'FILL'; } catch {}
    }

    const badge = card.children.find(c => RARITY_META[c.name.toLowerCase()]);
    if (badge) {
      badge.fills = [vGrad(meta.badgeStops)];
      badge.strokes = [solid(meta.badgeStroke)];
      badge.strokeWeight = 1.5;
      badge.cornerRadius = 7;
      badge.effects = [];
      try {
        badge.resize(cardW - 16, isVeryNarrow ? 18 : 20);
        badge.layoutSizingHorizontal = 'FILL';
      } catch {}
      if ('children' in badge) {
        for (const bc of badge.children) {
          if (bc.type === 'TEXT') {
            await loadNodeFont(bc);
            bc.fontSize = isVeryNarrow ? 9.5 : 10.5;
            setTextStyle(bc, '#FFFFFF', DARK_OUTLINE, 1.6, true);
          }
        }
      }
    }

    const st = card.children.find(c => c.type === 'TEXT' && c.name === 'Stats');
    if (st) {
      await loadNodeFont(st);
      st.characters = meta.statsText;
      st.fontSize = isVeryNarrow ? 9.5 : (isNarrow ? 10 : 11);
      st.textAlignHorizontal = 'CENTER';
      setTextStyle(st, meta.statsHex, DARK_OUTLINE, 1.6, true);
      try { st.layoutSizingHorizontal = 'FILL'; } catch {}
    }
  }

  // 1. Polish all 10 Training frames (Close icon + Mobile Landscape compact height + TurtleCompact horizontal layout)
  const TRAINING_IDS = [
    '14:17795', '14:17914', '14:18033', '14:18152', '14:18271',
    '14:18390', '14:18454', '14:18519', '14:18584', '14:18649'
  ];
  for (const tId of TRAINING_IDS) {
    const f = await figma.getNodeByIdAsync(tId);
    if (!f) continue;
    const isMob = f.width <= 420 || f.height <= 420;
    const isMobLand = f.height <= 420;

    const modal = f.children.find(c => c.name === 'BubblyModalRoot');
    const shell = modal ? modal.children.find(c => c.name === 'ModalShell') : null;
    const header = shell ? shell.children.find(c => c.name === 'Header') : null;
    if (header) applyCloseIcon(header);

    if (isMobLand && shell) {
      shell.itemSpacing = 5;
      shell.paddingTop = 8;
      shell.paddingBottom = 8;
      if (header) {
        try { header.resize(header.width, 36); } catch {}
        const hTitle = header.children.find(c => c.type === 'TEXT');
        if (hTitle) {
          await loadNodeFont(hTitle);
          hTitle.fontSize = 16;
        }
        const closeBtn = header.findOne(n => n.type === 'INSTANCE' && n.name.startsWith('Close'));
        if (closeBtn) { try { closeBtn.resize(28, 28); } catch {} }
      }
      const secTabs = shell.children.find(c => c.name === 'SectionTabs');
      if (secTabs) {
        try { secTabs.resize(secTabs.width, 24); } catch {}
        for (const tk of secTabs.children.filter(c => c.type === 'INSTANCE')) {
          try { tk.resize(tk.width, 24); } catch {}
        }
      }
      const footer = shell.children.find(c => c.name === 'ActionFooter');
      if (footer) {
        try { footer.resize(footer.width, 34); } catch {}
        const cta = footer.children.find(c => c.type === 'INSTANCE');
        if (cta) { try { cta.resize(cta.width, 34); } catch {} }
      }
      const content = shell.children.find(c => c.name === 'Content');
      if (content) {
        const availH = modal.height - 16 - 36 - 24 - 34 - 15;
        try { content.resize(content.width, Math.max(156, availH)); } catch {}
      }
    }

    const rows = f.findAll(n => n.type === 'FRAME' && n.name === 'TurtleGridRow');
    for (const row of rows) {
      const kids = row.children.filter(c => c.type === 'INSTANCE');
      const count = Math.max(2, kids.length);
      const gap = row.itemSpacing || 10;
      const cardW = Math.floor((row.width - gap * (count - 1)) / count);
      const cardH = isMobLand ? 84 : (isMob ? 182 : 192);
      try { row.resize(row.width, cardH); } catch {}
      for (const card of kids) {
        await polishTurtleCardInstance(card, cardW, cardH, isMobLand);
      }
    }
  }

  // 2. Polish all 10 RacePrep frames (Close icon + equal card widths + unclipped 174px height on 1380x640)
  const RACE_IDS = [
    '14:14156', '14:14365', '14:14574', '14:14783', '14:14992',
    '14:15203', '14:15394', '14:15586', '14:15778', '14:15973'
  ];
  for (const rId of RACE_IDS) {
    const rf = await figma.getNodeByIdAsync(rId);
    if (!rf) continue;
    const isMobLand = rf.height <= 420;
    const isMobPort = rf.width <= 420;
    const isDesk = !isMobLand && !isMobPort;

    const modal = rf.children.find(c => c.name === 'BubblyModalRoot');
    const shell = modal ? modal.children.find(c => c.name === 'ModalShell') : null;
    const header = shell ? shell.children.find(c => c.name === 'Header') : null;
    if (header) applyCloseIcon(header);

    // Compact OrderedTeamSlots slightly on 640px height Desktop so Row 1 of 5 cards fits 100% unclipped!
    const slotsRow = rf.findOne(n => n.name === 'OrderedTeamSlots');
    if (slotsRow && isDesk && rf.height <= 660) {
      try { slotsRow.resize(slotsRow.width, 108); } catch {}
      for (const sl of slotsRow.children.filter(c => c.type === 'FRAME')) {
        try { sl.resize(sl.width, 108); } catch {}
        const well = sl.children.find(c => c.name === 'TurtleShowcaseWell');
        if (well) { try { well.resize(well.width, 46); } catch {} }
      }
    }

    const rows = rf.findAll(n => n.type === 'FRAME' && n.name === 'TurtleGridRow');
    const allCards = [];
    const perRowCounts = [];
    for (const r of rows) {
      const kids = r.children.filter(c => c.type === 'INSTANCE');
      perRowCounts.push(Math.max(1, kids.length));
      for (const k of kids) allCards.push(k);
    }
    allCards.sort((a, b) => {
      const ra = (RARITY_META[getCardRarityKey(a)] || RARITY_META.common).rank;
      const rb = (RARITY_META[getCardRarityKey(b)] || RARITY_META.common).rank;
      return rb - ra;
    });

    let idx = 0;
    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const row = rows[rIdx];
      const count = isDesk ? 5 : (isMobLand ? 3 : 2);
      const gap = row.itemSpacing || 8;
      const rowW = Math.round(row.width);
      const cardW = Math.floor((rowW - gap * (count - 1)) / count);
      const cardH = isMobLand ? 84 : (isDesk && rf.height <= 660 ? 172 : 184);
      try { row.resize(rowW, cardH); } catch {}
      for (let c = 0; c < perRowCounts[rIdx] && idx < allCards.length; c++) {
        const card = allCards[idx++];
        row.appendChild(card);
        await polishTurtleCardInstance(card, cardW, cardH, isMobLand);
      }
    }
  }

  const nTrainDesk = await figma.getNodeByIdAsync('14:17795');
  const nTrainPort = await figma.getNodeByIdAsync('14:18584');
  const nTrainLand = await figma.getNodeByIdAsync('14:18390');
  const nRaceDesk  = await figma.getNodeByIdAsync('14:14574');

  const bTrainDesk = nTrainDesk ? figma.base64Encode(await nTrainDesk.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 1 } })) : null;
  const bTrainPort = nTrainPort ? figma.base64Encode(await nTrainPort.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 1 } })) : null;
  const bTrainLand = nTrainLand ? figma.base64Encode(await nTrainLand.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 1 } })) : null;
  const bRaceDesk  = nRaceDesk  ? figma.base64Encode(await nRaceDesk.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 1 } })) : null;

  return {
    ok: true,
    bTrainDesk,
    bTrainPort,
    bTrainLand,
    bRaceDesk
  };
`;

(async () => {
  const res = await execFigma(CODE, 28000);
  if (res?.bTrainDesk) {
    fs.writeFileSync(`${ARTIFACT_DIR}/training-desktop-v5.png`, Buffer.from(res.bTrainDesk, 'base64'));
    console.log('Saved training-desktop-v5.png');
  }
  if (res?.bTrainPort) {
    fs.writeFileSync(`${ARTIFACT_DIR}/training-mobile-portrait-v5.png`, Buffer.from(res.bTrainPort, 'base64'));
    console.log('Saved training-mobile-portrait-v5.png');
  }
  if (res?.bTrainLand) {
    fs.writeFileSync(`${ARTIFACT_DIR}/training-mobile-landscape-v5.png`, Buffer.from(res.bTrainLand, 'base64'));
    console.log('Saved training-mobile-landscape-v5.png');
  }
  if (res?.bRaceDesk) {
    fs.writeFileSync(`${ARTIFACT_DIR}/raceprep-desktop-v4.png`, Buffer.from(res.bRaceDesk, 'base64'));
    console.log('Saved raceprep-desktop-v4.png');
  }
})();
