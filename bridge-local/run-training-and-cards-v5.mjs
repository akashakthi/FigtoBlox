import fs from 'node:fs';

const ARTIFACT_DIR = 'C:/Users/Administrator/.gemini/antigravity/brain/7196744f-04b8-46db-9f94-7dfee07a12b6';
const RESULT_PATH = 'e:/SkillAgentShakthi/Figma/bridge-local/data/last-figma-exec-result.json';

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

  function setFlatBox(node, fillHex, strokeHex = '#8CC2E8', strokeW = 1.5, radius = null) {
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

  function set3DButton(node, topHex, midHex, botHex, lipHex, strokeW = 2.0, radius = 10, lipHeight = 3) {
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
          color: { ...rgb(DARK_OUTLINE), a: 0.3 },
          offset: { x: 0, y: lipHeight + 1.5 },
          radius: 3,
          spread: 0,
          visible: true,
          blendMode: 'NORMAL'
        }
      ];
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
    if (nm.includes('leatherback') || nm.includes('radiant')) return 'legendary';
    if (nm.includes('yangtze') || nm.includes('deepdisk')) return 'epic';
    if (nm.includes('arrau') || nm.includes('riverwing')) return 'rare';
    if (nm.includes('pignose') || nm.includes('pearlfin')) return 'uncommon';
    return 'common';
  }

  async function polishTurtleCardInstance(card, cardW, cardH, isCompact = false) {
    if (!card) return;
    const rKey = getCardRarityKey(card);
    const meta = RARITY_META[rKey] || RARITY_META.common;

    try { card.resize(cardW, cardH); } catch {}
    card.paddingTop = isCompact ? 10 : 18;
    card.paddingBottom = isCompact ? 6 : 9;
    card.paddingLeft = isCompact ? 8 : 10;
    card.paddingRight = isCompact ? 8 : 10;
    card.itemSpacing = isCompact ? 2 : 3;
    card.primaryAxisAlignItems = 'MAX';
    card.counterAxisAlignItems = 'CENTER';

    const deckH = isCompact ? 44 : 64;
    const deckY = cardH - deckH - (isCompact ? 5 : 8);
    const wellY = isCompact ? 10 : 14;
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
            const aw = Math.min(116, cardW - 36);
            const ah = Math.min(82, wellH - 10);
            ch.x = Math.round((cardW - aw) / 2);
            ch.y = wellY + Math.round((wellH - ah) / 2);
            ch.resize(aw, ah);
          } else if (ch.name === 'Aura orbit') {
            const aw = Math.min(102, cardW - 46);
            const ah = Math.min(74, wellH - 16);
            ch.x = Math.round((cardW - aw) / 2);
            ch.y = wellY + Math.round((wellH - ah) / 2);
            ch.resize(aw, ah);
          } else if (ch.name === 'Inner orbit') {
            const aw = Math.min(86, cardW - 58);
            const ah = Math.min(62, wellH - 24);
            ch.x = Math.round((cardW - aw) / 2);
            ch.y = wellY + Math.round((wellH - ah) / 2);
            ch.resize(aw, ah);
          } else if (ch.name === 'Ground glow') {
            const gw = Math.min(92, cardW - 50);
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
      tort.paddingTop = isCompact ? 2 : 6;
      try {
        tort.layoutSizingHorizontal = 'FILL';
        tort.layoutSizingVertical = 'FILL';
      } catch {}
      if ('children' in tort && tort.children[0]) {
        const tp = tort.children[0];
        try {
          const tpW = isCompact ? Math.min(88, cardW - 24) : Math.min(142, cardW - 28);
          const tpH = isCompact ? Math.min(44, wellH - 8) : Math.min(64, wellH - 14);
          tp.resize(tpW, tpH);
        } catch {}
      }
    }

    const nm = card.children.find(c => c.type === 'TEXT' && c.name === 'Name');
    if (nm) {
      await loadNodeFont(nm);
      nm.fontSize = isCompact ? 10 : 12;
      nm.textAlignHorizontal = 'CENTER';
      setTextStyle(nm, '#FFFFFF', DARK_OUTLINE, isCompact ? 1.5 : 1.8, true);
      try { nm.layoutSizingHorizontal = 'FILL'; } catch {}
    }

    const badge = card.children.find(c => RARITY_META[c.name.toLowerCase()]);
    if (badge) {
      badge.fills = [vGrad(meta.badgeStops)];
      badge.strokes = [solid(meta.badgeStroke)];
      badge.strokeWeight = 1.5;
      badge.cornerRadius = isCompact ? 6 : 8;
      badge.effects = [];
      try {
        badge.resize(cardW - 20, isCompact ? 16 : 20);
        badge.layoutSizingHorizontal = 'FILL';
      } catch {}
      if ('children' in badge) {
        for (const bc of badge.children) {
          if (bc.type === 'TEXT') {
            await loadNodeFont(bc);
            bc.fontSize = isCompact ? 9 : 10.5;
            setTextStyle(bc, '#FFFFFF', DARK_OUTLINE, 1.6, true);
          }
        }
      }
    }

    const st = card.children.find(c => c.type === 'TEXT' && c.name === 'Stats');
    if (st) {
      await loadNodeFont(st);
      st.characters = meta.statsText;
      st.fontSize = isCompact ? 9.5 : 11;
      st.textAlignHorizontal = 'CENTER';
      setTextStyle(st, meta.statsHex, DARK_OUTLINE, 1.6, true);
      try { st.layoutSizingHorizontal = 'FILL'; } catch {}
    }
  }
`;

function makeTrainingFrameScript(frameId) {
  return `
    const f = await figma.getNodeByIdAsync('${frameId}');
    if (!f) return { ok: false, id: '${frameId}' };

    const fW = f.width;
    const fH = f.height;
    const isMobileLandscape = fH <= 420;
    const isMobilePortrait = fW <= 420;

    const modal = f.children.find(c => c.name === 'BubblyModalRoot');
    const shell = modal ? modal.children.find(c => c.name === 'ModalShell') : null;
    if (!modal || !shell) return { ok: false, id: '${frameId}', reason: 'no_shell' };

    setFlatBox(modal, '#B5E0F5', DARK_OUTLINE, 3, 22);
    modal.effects = [{
      type: 'DROP_SHADOW',
      color: { ...rgb(DARK_OUTLINE), a: 0.35 },
      offset: { x: 0, y: 6 },
      radius: 0,
      spread: 0,
      visible: true,
      blendMode: 'NORMAL'
    }];
    setFlatBox(shell, '#EBF7FC', '#8CC2E8', 1.5, 18);

    const header = shell.children.find(c => c.name === 'Header');
    if (header) {
      setFlatBox(header, '#0F65B8', DARK_OUTLINE, 2.2, 14);
      const hTitle = header.children.find(c => c.type === 'TEXT');
      if (hTitle) {
        await loadNodeFont(hTitle);
        setTextStyle(hTitle, '#FFFFFF', DARK_OUTLINE, 2.2, true);
      }
      const closeHit = header.children.find(c => c.name.includes('Close'));
      if (closeHit) {
        set3DButton(closeHit, '#FF6B7A', '#E6223B', '#A80B22', '#660311', 2.2, 10, 3);
        const innerClose = closeHit.children && closeHit.children[0];
        if (innerClose) {
          innerClose.strokes = [];
          innerClose.effects = [];
          if (closeImgFills) innerClose.fills = closeImgFills;
        }
      }
    }

    async function ensureRarityAndAffinityFilters(sc, sampleTextNode, isCompactMobile = false) {
      if (!sc || !sampleTextNode) return;
      const scW = Math.round(sc.width - (sc.paddingLeft || 0) - (sc.paddingRight || 0));

      for (const old of [...sc.children]) {
        if (old.name === 'RarityFilterRow' || old.name === 'AffinityFilterRow') {
          old.remove();
        }
      }

      const rowH = isCompactMobile ? 22 : 28;
      const fontSz = isCompactMobile ? 9 : 10.5;

      const rarityRow = figma.createFrame();
      rarityRow.name = 'RarityFilterRow';
      rarityRow.layoutMode = 'HORIZONTAL';
      rarityRow.itemSpacing = 5;
      rarityRow.fills = [];
      rarityRow.strokes = [];
      rarityRow.resize(scW, rowH);

      const RARITY_BTNS = [
        { label: '★ RARITY: TOP', top: '#FFF066', mid: '#FFA814', bot: '#E06600', lip: '#8F3800' },
        { label: 'Legendary',     top: '#FFD84D', mid: '#F79721', bot: '#9E4700', lip: '#5E2E0B' },
        { label: 'Epic',          top: '#DF8FFF', mid: '#9D39ED', bot: '#5210A3', lip: '#2B0859' },
        { label: 'Rare',          top: '#6EB8FF', mid: '#1D63D8', bot: '#0C2661', lip: '#07163B' },
        { label: 'All',           top: '#8AB8E6', mid: '#4B78B0', bot: '#2E5285', lip: '#1B3359' }
      ];

      for (const b of RARITY_BTNS) {
        const pill = figma.createFrame();
        pill.name = 'Filter / ' + b.label;
        pill.layoutMode = 'HORIZONTAL';
        pill.primaryAxisAlignItems = 'CENTER';
        pill.counterAxisAlignItems = 'CENTER';
        pill.resize(Math.floor((scW - 20) / 5), rowH);
        set3DButton(pill, b.top, b.mid, b.bot, b.lip, 1.6, 8, 2);

        const t = sampleTextNode.clone();
        await loadNodeFont(t);
        t.characters = b.label;
        t.fontSize = fontSz;
        t.textAlignHorizontal = 'CENTER';
        setTextStyle(t, '#FFFFFF', DARK_OUTLINE, 1.5, true);
        pill.appendChild(t);
        try {
          t.layoutSizingHorizontal = 'HUG';
          t.layoutSizingVertical = 'HUG';
        } catch {}
        rarityRow.appendChild(pill);
        try { pill.layoutGrow = 1; } catch {}
      }

      const affinityRow = figma.createFrame();
      affinityRow.name = 'AffinityFilterRow';
      affinityRow.layoutMode = 'HORIZONTAL';
      affinityRow.itemSpacing = 6;
      affinityRow.fills = [];
      affinityRow.strokes = [];
      affinityRow.resize(scW, rowH + 2);

      const AFFINITY_BTNS = [
        { label: 'All Affinity', top: '#8AB8E6', mid: '#4B78B0', bot: '#2E5285', lip: '#1B3359' },
        { label: 'Aquatic',      top: '#63ECFF', mid: '#1988F5', bot: '#0A52B8', lip: '#063580' },
        { label: 'Semi Aquatic', top: '#8AB8E6', mid: '#4B78B0', bot: '#2E5285', lip: '#1B3359' },
        { label: 'Land',         top: '#8AB8E6', mid: '#4B78B0', bot: '#2E5285', lip: '#1B3359' }
      ];

      for (const b of AFFINITY_BTNS) {
        const pill = figma.createFrame();
        pill.name = 'Affinity / ' + b.label;
        pill.layoutMode = 'HORIZONTAL';
        pill.primaryAxisAlignItems = 'CENTER';
        pill.counterAxisAlignItems = 'CENTER';
        pill.resize(Math.floor((scW - 18) / 4), rowH + 2);
        set3DButton(pill, b.top, b.mid, b.bot, b.lip, 1.8, 8, 2.5);

        const t = sampleTextNode.clone();
        await loadNodeFont(t);
        t.characters = b.label;
        t.fontSize = fontSz + 0.5;
        t.textAlignHorizontal = 'CENTER';
        setTextStyle(t, '#FFFFFF', DARK_OUTLINE, 1.5, true);
        pill.appendChild(t);
        try {
          t.layoutSizingHorizontal = 'HUG';
          t.layoutSizingVertical = 'HUG';
        } catch {}
        affinityRow.appendChild(pill);
        try { pill.layoutGrow = 1; } catch {}
      }

      sc.insertChild(1, rarityRow);
      sc.insertChild(2, affinityRow);
      try {
        rarityRow.layoutSizingHorizontal = 'FILL';
        affinityRow.layoutSizingHorizontal = 'FILL';
      } catch {}
    }

    async function sortAndPolishGridRows(sc, cardH, isCompact = false) {
      if (!sc) return;
      const rows = sc.children.filter(c => c.type === 'FRAME' && c.name === 'TurtleGridRow');
      if (rows.length === 0) return;

      const allCards = [];
      const perRowCounts = [];
      for (const r of rows) {
        const kids = r.children.filter(c => c.type === 'INSTANCE');
        perRowCounts.push(Math.max(2, kids.length));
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
        const count = perRowCounts[rIdx] || 2;
        const rowW = Math.round(row.width);
        const gap = row.itemSpacing || 10;
        const cardW = Math.floor((rowW - gap * (count - 1)) / count);
        try { row.resize(rowW, cardH); } catch {}

        for (let c = 0; c < count && idx < allCards.length; c++) {
          const card = allCards[idx++];
          row.appendChild(card);
          await polishTurtleCardInstance(card, cardW, cardH, isCompact);
        }
      }
    }

    const secTabs = shell.children.find(c => c.name === 'SectionTabs');
    if (secTabs) {
      const tabH = isMobileLandscape ? 26 : 34;
      try { secTabs.resize(secTabs.width, tabH); } catch {}
      const tKids = secTabs.children.filter(c => c.type === 'INSTANCE');
      for (let i = 0; i < tKids.length; i++) {
        const tk = tKids[i];
        try { tk.resize(tk.width, tabH); } catch {}
        if (i === 0) {
          set3DButton(tk, '#FFF066', '#FFA814', '#E06600', '#8F3800', 1.8, 10, 2.5);
        } else {
          set3DButton(tk, '#8AB8E6', '#4B78B0', '#2E5285', '#1B3359', 1.8, 10, 2.5);
        }
        for (const tc of tk.children || []) {
          if (tc.type === 'TEXT') {
            await loadNodeFont(tc);
            tc.fontSize = isMobileLandscape ? 11 : 12;
            setTextStyle(tc, '#FFFFFF', DARK_OUTLINE, 1.6, true);
          }
        }
      }
    }

    const content = shell.children.find(c => c.name === 'Content');
    if (content) {
      setFlatBox(content, '#D6ECF7', '#8CC2E8', 1.5, 14);
      const sc = content.children.find(c => c.name === 'ScrollContent');
      if (sc) {
        sc.itemSpacing = isMobileLandscape ? 4 : 8;
        sc.paddingTop = isMobileLandscape ? 5 : 8;
        sc.paddingBottom = isMobileLandscape ? 5 : 8;
        const titleNode = sc.children.find(c => c.type === 'TEXT');
        if (titleNode) {
          await loadNodeFont(titleNode);
          titleNode.fontSize = isMobileLandscape ? 11 : 13;
          setTextStyle(titleNode, '#FFFFFF', DARK_OUTLINE, 1.8, true);
          await ensureRarityAndAffinityFilters(sc, titleNode, true);
        }
        await sortAndPolishGridRows(sc, isMobileLandscape ? 92 : 182, isMobileLandscape);
      }
    }

    const footer = shell.children.find(c => c.name === 'ActionFooter');
    if (footer) {
      const ctaBtn = footer.children.find(c => c.type === 'INSTANCE');
      if (ctaBtn) {
        set3DButton(ctaBtn, '#FFE866', '#FFA814', '#E06600', '#8F3800', 2.2, 14, 3.5);
        for (const bc of ctaBtn.children || []) {
          if (bc.type === 'INSTANCE' && bc.name === 'Plus') {
            bc.visible = false;
          } else if (bc.type === 'TEXT') {
            await loadNodeFont(bc);
            bc.fontSize = isMobileLandscape ? 13 : 16;
            bc.textAlignHorizontal = 'CENTER';
            setTextStyle(bc, '#FFFFFF', DARK_OUTLINE, 2.2, true);
          }
        }
      }
    }

    return { ok: true, id: '${frameId}', name: f.name };
  `;
}

(async () => {
  const BATCH2_IDS = ['14:18390', '14:18454', '14:18519', '14:18584', '14:18649'];
  const combinedCode = `
    ${SHARED_HELPERS}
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
    const results = [];
    ${BATCH2_IDS.map((id, idx) => `
      const r${idx} = await (async () => { ${makeTrainingFrameScript(id)} })();
      results.push(r${idx});
    `).join('\n')}

    const desktopNode = await figma.getNodeByIdAsync('14:17795');
    const dBytes = desktopNode ? await desktopNode.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 1 } }) : null;
    const mobileNode = await figma.getNodeByIdAsync('14:18584');
    const mBytes = mobileNode ? await mobileNode.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 1 } }) : null;

    return {
      results,
      desktopB64: dBytes ? figma.base64Encode(dBytes) : null,
      mobileB64: mBytes ? figma.base64Encode(mBytes) : null
    };
  `;

  const res = await execFigma(combinedCode, 28000);
  console.log('Batch 2 results:', JSON.stringify(res?.results));
  if (res?.desktopB64) {
    fs.writeFileSync(`${ARTIFACT_DIR}/training-desktop-v5.png`, Buffer.from(res.desktopB64, 'base64'));
    console.log('Saved training-desktop-v5.png');
  }
  if (res?.mobileB64) {
    fs.writeFileSync(`${ARTIFACT_DIR}/training-mobile-portrait-v5.png`, Buffer.from(res.mobileB64, 'base64'));
    console.log('Saved training-mobile-portrait-v5.png');
  }
})();
