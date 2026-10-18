return (async () => {
  const mutated = [];

  const rgb = (hex) => {
    const h = hex.replace('#', '');
    return {
      r: parseInt(h.slice(0, 2), 16) / 255,
      g: parseInt(h.slice(2, 4), 16) / 255,
      b: parseInt(h.slice(4, 6), 16) / 255
    };
  };

  const solid = (hex, opacity = 1) => ({
    type: 'SOLID',
    color: rgb(hex),
    opacity
  });

  const vGrad = (stops) => ({
    type: 'GRADIENT_LINEAR',
    gradientTransform: [
      [0, 1, 0],
      [-1, 0, 1]
    ],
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
      mutated.push(node.id);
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
      mutated.push(node.id);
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
        ? [
            {
              type: 'DROP_SHADOW',
              color: { ...rgb(DARK_OUTLINE), a: 0.5 },
              offset: { x: 0, y: 1.5 },
              radius: 0,
              spread: 0,
              visible: true,
              blendMode: 'NORMAL'
            }
          ]
        : [];
      mutated.push(node.id);
    } catch {}
  }

  // Load fonts used across Daily Rewards & RacePrep
  const fontsToLoad = [
    { family: 'Inter', style: 'Regular' },
    { family: 'Inter', style: 'Medium' },
    { family: 'Inter', style: 'Semi Bold' },
    { family: 'Inter', style: 'Bold' },
    { family: 'Inter', style: 'Extra Bold' },
    { family: 'Inter', style: 'Black' },
    { family: 'Fredoka', style: 'Bold' },
    { family: 'Fredoka', style: 'SemiBold' },
    { family: 'Nunito', style: 'Bold' },
    { family: 'Nunito', style: 'ExtraBold' },
    { family: 'Nunito', style: 'Black' }
  ];
  for (const f of fontsToLoad) {
    try { await figma.loadFontAsync(f); } catch {}
  }

  async function loadNodeFont(textNode) {
    if (!textNode || textNode.type !== 'TEXT') return;
    try {
      if (textNode.fontName && textNode.fontName !== figma.mixed) {
        await figma.loadFontAsync(textNode.fontName);
      }
    } catch {}
  }

  // =========================================================================
  // 1. DAILY REWARDS: CLEAN HIERARCHY + RICH VALUE GRADIENTS PER DAY (DAY 1..7)
  // =========================================================================
  const DAY_GRADIENTS = {
    'Day 1': {
      stops: [[0, '#70DAFF'], [0.52, '#2998F2'], [1, '#0F5EB8']],
      rimHex: '#C2F0FF',
      lipHex: '#0A3E80',
      title: 'DAY 1'
    },
    'Day 2': {
      stops: [[0, '#75F5A3'], [0.52, '#22CC62'], [1, '#0D8538']],
      rimHex: '#C7FFDA',
      lipHex: '#075722',
      title: 'DAY 2'
    },
    'Day 3': {
      stops: [[0, '#85FFFF'], [0.5, '#17C8EB'], [1, '#0976B0']],
      rimHex: '#FFF078',
      lipHex: '#064E78',
      activeStroke: '#FFE14D',
      title: 'DAY 3'
    },
    'Day 4': {
      // Matches user's manual Day 4 benchmark: Royal Sapphire-Cobalt gradient
      stops: [[0, '#6EB8FF'], [0.52, '#266DE8'], [1, '#0D3899']],
      rimHex: '#B8DEFF',
      lipHex: '#082466',
      title: 'DAY 4'
    },
    'Day 5': {
      stops: [[0, '#DF8FFF'], [0.52, '#9130EB'], [1, '#4E1096']],
      rimHex: '#F2CCFF',
      lipHex: '#310863',
      title: 'DAY 5'
    },
    'Day 6': {
      stops: [[0, '#FF8AD4'], [0.52, '#E3268D'], [1, '#8A0A4B']],
      rimHex: '#FFCCE8',
      lipHex: '#59042E',
      title: 'DAY 6'
    },
    'Day 7': {
      stops: [[0, '#FFF275'], [0.48, '#FFAE19'], [1, '#CC5A00']],
      rimHex: '#FFFFB8',
      lipHex: '#873800',
      activeStroke: '#FFF066',
      title: 'DAY 7  ·  GRAND PRIZE!'
    }
  };

  const baseRewardFrame = await figma.getNodeByIdAsync('14:12507');
  const frameContainer = baseRewardFrame ? baseRewardFrame.parent : figma.currentPage;
  const dailyFrames = frameContainer && 'children' in frameContainer
    ? frameContainer.children.filter(n => n.type === 'FRAME' && (n.name.startsWith('Rewards /') || n.name.startsWith('DailyRewards /') || n.id === '14:12507'))
    : (baseRewardFrame ? [baseRewardFrame] : []);

  for (const dFrame of dailyFrames) {
    const content = dFrame.findOne(n => n.name === 'Content' && n.type === 'FRAME');
    if (content) {
      setFlatBox(content, '#F4F9FD', '#B8DCF2', 2, 18);
    }
    for (const [dayName, cfg] of Object.entries(DAY_GRADIENTS)) {
      const dayCards = dFrame.findAll(n => n.name === dayName && n.type === 'FRAME');
      for (const card of dayCards) {
        try {
          card.fills = [vGrad(cfg.stops)];
          card.strokes = [solid(DARK_OUTLINE)];
          card.strokeWeight = dayName === 'Day 3' || dayName === 'Day 7' ? 2.5 : 2;
          try { card.strokeAlign = 'INSIDE'; } catch {}
          card.cornerRadius = 16;
          // Crisp inner top specular highlight + subtle card shadow (no thick 3D button lip so cards don't compete with buttons)
          card.effects = [
            {
              type: 'INNER_SHADOW',
              color: { ...rgb(cfg.rimHex), a: 0.65 },
              offset: { x: 0, y: 2 },
              radius: 0,
              spread: 0,
              visible: true,
              blendMode: 'NORMAL'
            },
            {
              type: 'DROP_SHADOW',
              color: { ...rgb(DARK_OUTLINE), a: 0.22 },
              offset: { x: 0, y: 3 },
              radius: 6,
              spread: 0,
              visible: true,
              blendMode: 'NORMAL'
            }
          ];

          // Remove any leftover DayHeaderRibbon or dark RewardIconPod background
          const ribbon = card.children.find(c => c.name === 'DayHeaderRibbon');
          if (ribbon && 'children' in ribbon) {
            const t = ribbon.children.find(c => c.type === 'TEXT');
            if (t) card.insertChild(0, t);
            ribbon.remove();
          }
          const pod = card.children.find(c => c.name === 'RewardIconPod' || c.name.includes('RewardPreview'));
          if (pod) {
            pod.fills = [];
            pod.strokes = [];
            pod.effects = [];
          }

          // Style Title & Description in pure white with crisp dark outline (matching Day 4 benchmark)
          const titleNode = card.children.find(c => c.name === 'Title' && c.type === 'TEXT');
          if (titleNode) {
            await loadNodeFont(titleNode);
            try { titleNode.characters = cfg.title; } catch {}
            setTextStyle(titleNode, '#FFFFFF', DARK_OUTLINE, 1.8, true);
          }
          const descNode = card.children.find(c => c.name === 'Description' && c.type === 'TEXT');
          if (descNode) {
            await loadNodeFont(descNode);
            setTextStyle(descNode, '#FFFFFF', DARK_OUTLINE, 1.6, true);
          }
          mutated.push(card.id);
        } catch {}
      }
    }
  }

  // =========================================================================
  // 2. RESTORE & SYNC STORE OUTCOME (8:515..8:519), TURTLE BASE (8:473..8:477),
  //    AND TURTLE COMPACT (14:23463..14:23495) TO STORE SHOWCASE AESTHETIC
  // =========================================================================
  const RARITY_SHOWCASE = {
    Common: {
      soId: '8:515',
      tbId: '8:473',
      tcId: '14:23463',
      badgeCompId: '8:421',
      outerStops: [[0, '#5A7067'], [0.5, '#394943'], [1, '#1A2E27']],
      enamelStops: [[0, '#394943'], [1, '#142821']],
      wellHex: '#0D1917',
      wellStroke: '#A0A99D',
      deckHex: '#0F221D',
      deckHighlight: '#A0A99D',
      badgeStops: [[0, '#F3F0DA'], [1, '#A0A99D']],
      badgeStroke: '#F3F0DA',
      statsHex: '#E2F2EC'
    },
    Uncommon: {
      soId: '8:516',
      tbId: '8:474',
      tcId: '14:23471',
      badgeCompId: '8:423',
      outerStops: [[0, '#34B853'], [0.5, '#1E7D36'], [1, '#0C3B18']],
      enamelStops: [[0, '#1E7D36'], [1, '#0C3B18']],
      wellHex: '#073423',
      wellStroke: '#72EF4D',
      deckHex: '#073423',
      deckHighlight: '#72EF4D',
      badgeStops: [[0, '#EBFFB9'], [1, '#72EF4D']],
      badgeStroke: '#EBFFB9',
      statsHex: '#D9FFE4'
    },
    Rare: {
      soId: '8:517',
      tbId: '8:475',
      tcId: '14:23479',
      badgeCompId: '8:425',
      outerStops: [[0, '#3685FA'], [0.5, '#1D63D8'], [1, '#0C2661']],
      enamelStops: [[0, '#1D63D8'], [1, '#0C2661']],
      wellHex: '#07224C',
      wellStroke: '#6FCDFF',
      deckHex: '#07224C',
      deckHighlight: '#6FCDFF',
      badgeStops: [[0, '#DDFBFF'], [1, '#6FCDFF']],
      badgeStroke: '#DDFBFF',
      statsHex: '#DDFBFF'
    },
    Epic: {
      soId: '8:518',
      tbId: '8:476',
      tcId: '14:23487',
      badgeCompId: '8:427',
      outerStops: [[0, '#B85CFF'], [0.5, '#9D39ED'], [1, '#3D155D']],
      enamelStops: [[0, '#9D39ED'], [1, '#3D155D']],
      wellHex: '#1F0A3D',
      wellStroke: '#E7A0FF',
      deckHex: '#250D49',
      deckHighlight: '#E7A0FF',
      badgeStops: [[0, '#FFE4FF'], [1, '#E7A0FF']],
      badgeStroke: '#FFE4FF',
      statsHex: '#F7D9FF'
    },
    Legendary: {
      soId: '8:519',
      tbId: '8:477',
      tcId: '14:23495',
      badgeCompId: '8:429',
      outerStops: [[0, '#FFBA38'], [0.5, '#F79721'], [1, '#5E2E0B']],
      enamelStops: [[0, '#F79721'], [1, '#5E2E0B']],
      wellHex: '#2B1306',
      wellStroke: '#FFE27B',
      deckHex: '#331707',
      deckHighlight: '#FFE27B',
      badgeStops: [[0, '#FFFFD0'], [1, '#FFE27B']],
      badgeStroke: '#FFFFD0',
      statsHex: '#FFF5C0'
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
          if (c.type === 'TEXT') {
            setTextStyle(c, '#FFFFFF', DARK_OUTLINE, 1.5, false);
          }
        }
      }
      mutated.push(badgeNode.id);
    } catch {}
  }

  for (const [rKey, cfg] of Object.entries(RARITY_SHOWCASE)) {
    // 2a. Style master Rarity Badge component
    const badgeComp = await figma.getNodeByIdAsync(cfg.badgeCompId);
    styleRarityBadge(badgeComp, cfg);

    // 2b. Restore StoreOutcome (8:515..8:519) outer frame & badge
    const soComp = await figma.getNodeByIdAsync(cfg.soId);
    if (soComp) {
      soComp.fills = [vGrad(cfg.outerStops)];
      soComp.strokes = [solid(DARK_OUTLINE)];
      soComp.strokeWeight = 2;
      try { soComp.strokeAlign = 'INSIDE'; } catch {}
      soComp.cornerRadius = 14;
      soComp.effects = [
        {
          type: 'DROP_SHADOW',
          color: { ...rgb(DARK_OUTLINE), a: 0.28 },
          offset: { x: 0, y: 3 },
          radius: 6,
          spread: 0,
          visible: true,
          blendMode: 'NORMAL'
        }
      ];
      const soBadge = soComp.children.find(c => c.type === 'INSTANCE' && c.name.toLowerCase() === rKey.toLowerCase());
      styleRarityBadge(soBadge, cfg);
      const soName = soComp.children.find(c => c.name === 'Name' && c.type === 'TEXT');
      if (soName) setTextStyle(soName, '#FFFFFF', DARK_OUTLINE, 1.6, false);
      const soTort = soComp.children.find(c => c.name.includes('Tortoise'));
      if (soTort) {
        soTort.fills = [];
        soTort.strokes = [];
      }
      mutated.push(soComp.id);
    }

    // 2c. Upgrade TR/Card/TurtleBase (8:473..8:477) to match StoreOutcome!
    const tbComp = await figma.getNodeByIdAsync(cfg.tbId);
    if (tbComp && soComp) {
      tbComp.resize(176, 208);
      tbComp.layoutMode = 'VERTICAL';
      tbComp.primaryAxisAlignItems = 'MIN';
      tbComp.counterAxisAlignItems = 'CENTER';
      tbComp.paddingTop = 18;
      tbComp.paddingBottom = 10;
      tbComp.paddingLeft = 10;
      tbComp.paddingRight = 10;
      tbComp.itemSpacing = 4;
      tbComp.fills = [vGrad(cfg.outerStops)];
      tbComp.strokes = [solid(DARK_OUTLINE)];
      tbComp.strokeWeight = 2;
      try { tbComp.strokeAlign = 'INSIDE'; } catch {}
      tbComp.cornerRadius = 14;
      tbComp.clipsContent = false;
      tbComp.effects = [
        {
          type: 'DROP_SHADOW',
          color: { ...rgb(DARK_OUTLINE), a: 0.25 },
          offset: { x: 0, y: 3 },
          radius: 5,
          spread: 0,
          visible: true,
          blendMode: 'NORMAL'
        }
      ];

      // Remove any previously cloned decorative layers in tbComp so idempotent
      const semanticTypes = new Set(['Name', 'Tortoise', 'Stats', 'common', 'uncommon', 'rare', 'epic', 'legendary']);
      for (const ch of [...tbComp.children]) {
        if (!semanticTypes.has(ch.name)) {
          try { ch.remove(); } catch {}
        }
      }

      // Reorder the 4 semantic Auto Layout children so Tortoise is FIRST (in top Artwork well),
      // followed by Name, Rarity badge, and Stats (in bottom Title and rarity deck)!
      const tortNode = tbComp.children.find(c => c.name === 'Tortoise');
      const nameNode = tbComp.children.find(c => c.name === 'Name');
      const badgeNode = tbComp.children.find(c => c.name.toLowerCase() === rKey.toLowerCase());
      const statsNode = tbComp.children.find(c => c.name === 'Stats');

      if (tortNode) tbComp.appendChild(tortNode);
      if (nameNode) tbComp.appendChild(nameNode);
      if (badgeNode) tbComp.appendChild(badgeNode);
      if (statsNode) tbComp.appendChild(statsNode);

      // Clone decorative showcase layers from StoreOutcome (soComp) and make them ABSOLUTE behind the semantic children!
      const decoLayers = soComp.children.filter(c => c.type !== 'INSTANCE' && c.type !== 'TEXT');
      let insertIdx = 0;
      for (const srcDeco of decoLayers) {
        try {
          const clone = srcDeco.clone();
          tbComp.insertChild(insertIdx++, clone);
          clone.layoutPositioning = 'ABSOLUTE';
          clone.x = srcDeco.x;
          clone.y = srcDeco.y;

          // Adjust vertical geometry slightly for 208px card with 3 bottom items (Name + Rarity + Stats)
          if (clone.name === 'Inset enamel') {
            clone.x = 4; clone.y = 4; clone.resize(168, 200);
            clone.constraints = { horizontal: 'STRETCH', vertical: 'STRETCH' };
          } else if (clone.name === 'Inner light lip') {
            clone.x = 7; clone.y = 7; clone.resize(162, 1);
            clone.constraints = { horizontal: 'STRETCH', vertical: 'MIN' };
          } else if (clone.name === 'Artwork well') {
            clone.x = 9; clone.y = 16; clone.resize(158, 106);
            clone.constraints = { horizontal: 'STRETCH', vertical: 'STRETCH' };
          } else if (clone.name === 'Rarity aura') {
            clone.x = 27; clone.y = 20; clone.resize(122, 96);
            clone.constraints = { horizontal: 'CENTER', vertical: 'MIN' };
          } else if (clone.name === 'Aura orbit') {
            clone.x = 33; clone.y = 24; clone.resize(110, 88);
            clone.constraints = { horizontal: 'CENTER', vertical: 'MIN' };
          } else if (clone.name === 'Inner orbit') {
            clone.x = 42; clone.y = 31; clone.resize(92, 74);
            clone.constraints = { horizontal: 'CENTER', vertical: 'MIN' };
          } else if (clone.name === 'Ground glow') {
            clone.x = 42; clone.y = 106; clone.resize(92, 12);
            clone.constraints = { horizontal: 'CENTER', vertical: 'MIN' };
          } else if (clone.name === 'Title and rarity deck') {
            clone.x = 9; clone.y = 126; clone.resize(158, 74);
            clone.constraints = { horizontal: 'STRETCH', vertical: 'MAX' };
          } else if (clone.name === 'Deck highlight') {
            clone.x = 16; clone.y = 126; clone.resize(144, 1);
            clone.constraints = { horizontal: 'STRETCH', vertical: 'MAX' };
          } else if (clone.name.startsWith('Tier pip') || clone.name.startsWith('Crest')) {
            clone.constraints = { horizontal: 'CENTER', vertical: 'MIN' };
          } else if (clone.name === 'Side energy rail') {
            clone.y = 38;
            clone.constraints = { horizontal: srcDeco.x < 88 ? 'MIN' : 'MAX', vertical: 'MIN' };
          } else if (clone.name.startsWith('Forged corner')) {
            if (srcDeco.y > 80) clone.y = srcDeco.y - 22;
            else clone.y = srcDeco.y - 4;
            clone.constraints = { horizontal: srcDeco.x < 88 ? 'MIN' : 'MAX', vertical: 'MIN' };
          } else if (clone.name === 'Side crystal') {
            clone.y = 104;
            clone.constraints = { horizontal: srcDeco.x < 88 ? 'MIN' : 'MAX', vertical: 'MIN' };
          } else if (clone.name === 'Golden foot') {
            clone.y = 187;
            clone.constraints = { horizontal: srcDeco.x < 88 ? 'MIN' : 'MAX', vertical: 'MAX' };
          } else if (clone.name === 'Golden shoulder') {
            clone.constraints = { horizontal: srcDeco.x < 88 ? 'MIN' : 'MAX', vertical: 'MIN' };
          } else {
            clone.constraints = { horizontal: 'SCALE', vertical: 'MIN' };
          }
        } catch {}
      }

      // Style semantic children inside TurtleBase
      if (tortNode) {
        tortNode.fills = [];
        tortNode.strokes = [];
        tortNode.effects = [];
        tortNode.resize(156, 102);
        try {
          tortNode.layoutSizingHorizontal = 'FILL';
          tortNode.layoutSizingVertical = 'FILL';
        } catch {}
        const tp = tortNode.children?.[0];
        if (tp) {
          tp.resize(156, 102);
          try {
            tp.layoutSizingHorizontal = 'FILL';
            tp.layoutSizingVertical = 'FILL';
          } catch {}
        }
      }
      if (nameNode) {
        await loadNodeFont(nameNode);
        nameNode.textAlignHorizontal = 'CENTER';
        setTextStyle(nameNode, '#FFFFFF', DARK_OUTLINE, 1.5, false);
        try { nameNode.layoutSizingHorizontal = 'FILL'; } catch {}
      }
      if (badgeNode) {
        styleRarityBadge(badgeNode, cfg);
        badgeNode.resize(148, 22);
        try { badgeNode.layoutSizingHorizontal = 'FILL'; } catch {}
      }
      if (statsNode) {
        await loadNodeFont(statsNode);
        statsNode.textAlignHorizontal = 'CENTER';
        setTextStyle(statsNode, cfg.statsHex, DARK_OUTLINE, 1.3, false);
        try { statsNode.layoutSizingHorizontal = 'FILL'; } catch {}
      }
      mutated.push(tbComp.id);
    }

    // 2d. Upgrade TR/Card/TurtleCompact (14:23463..14:23495) for Mobile Landscape!
    const tcComp = await figma.getNodeByIdAsync(cfg.tcId);
    if (tcComp) {
      tcComp.resize(240, 96);
      tcComp.layoutMode = 'HORIZONTAL';
      tcComp.primaryAxisAlignItems = 'MIN';
      tcComp.counterAxisAlignItems = 'CENTER';
      tcComp.paddingTop = 8;
      tcComp.paddingBottom = 8;
      tcComp.paddingLeft = 8;
      tcComp.paddingRight = 8;
      tcComp.itemSpacing = 8;
      tcComp.fills = [vGrad(cfg.outerStops)];
      tcComp.strokes = [solid(DARK_OUTLINE)];
      tcComp.strokeWeight = 2;
      try { tcComp.strokeAlign = 'INSIDE'; } catch {}
      tcComp.cornerRadius = 12;
      tcComp.effects = [
        {
          type: 'INNER_SHADOW',
          color: { ...rgb(cfg.wellStroke), a: 0.35 },
          offset: { x: 0, y: 1.5 },
          radius: 0,
          spread: 0,
          visible: true,
          blendMode: 'NORMAL'
        },
        {
          type: 'DROP_SHADOW',
          color: { ...rgb(DARK_OUTLINE), a: 0.24 },
          offset: { x: 0, y: 2 },
          radius: 4,
          spread: 0,
          visible: true,
          blendMode: 'NORMAL'
        }
      ];

      const tcTort = tcComp.children.find(c => c.name === 'Tortoise');
      if (tcTort) {
        tcTort.resize(68, 80);
        tcTort.fills = [solid(cfg.wellHex)];
        tcTort.strokes = [solid(cfg.wellStroke, 0.65)];
        tcTort.strokeWeight = 1.5;
        try { tcTort.strokeAlign = 'INSIDE'; } catch {}
        tcTort.cornerRadius = 10;
        const tp = tcTort.children?.[0];
        if (tp) {
          tp.resize(68, 80);
          try {
            tp.layoutSizingHorizontal = 'FILL';
            tp.layoutSizingVertical = 'FILL';
          } catch {}
        }
      }

      const tcFacts = tcComp.children.find(c => c.name === 'TurtleFacts');
      if (tcFacts) {
        tcFacts.resize(148, 80);
        tcFacts.layoutMode = 'VERTICAL';
        tcFacts.primaryAxisAlignItems = 'CENTER';
        tcFacts.counterAxisAlignItems = 'MIN';
        tcFacts.paddingTop = 5;
        tcFacts.paddingBottom = 5;
        tcFacts.paddingLeft = 8;
        tcFacts.paddingRight = 8;
        tcFacts.itemSpacing = 3;
        tcFacts.fills = [solid(cfg.deckHex)];
        tcFacts.strokes = [solid(cfg.wellStroke, 0.35)];
        tcFacts.strokeWeight = 1;
        tcFacts.cornerRadius = 8;
        try {
          tcFacts.layoutSizingHorizontal = 'FILL';
          tcFacts.layoutSizingVertical = 'FILL';
        } catch {}

        const tcName = tcFacts.children.find(c => c.name === 'Name');
        const tcBadge = tcFacts.children.find(c => c.type === 'INSTANCE');
        const tcStats = tcFacts.children.find(c => c.name === 'Stats');

        if (tcName) {
          await loadNodeFont(tcName);
          tcName.resize(132, 18);
          setTextStyle(tcName, '#FFFFFF', DARK_OUTLINE, 1.4, false);
          try {
            tcName.layoutSizingHorizontal = 'FILL';
            tcName.layoutSizingVertical = 'HUG';
          } catch {}
        }
        if (tcBadge) {
          styleRarityBadge(tcBadge, cfg);
          tcBadge.resize(132, 20);
          try { tcBadge.layoutSizingHorizontal = 'FILL'; } catch {}
        }
        if (tcStats) {
          await loadNodeFont(tcStats);
          tcStats.resize(132, 14);
          setTextStyle(tcStats, cfg.statsHex, DARK_OUTLINE, 1.2, false);
          try {
            tcStats.layoutSizingHorizontal = 'FILL';
            tcStats.layoutSizingVertical = 'HUG';
          } catch {}
        }
      }
      mutated.push(tcComp.id);
    }
  }

  // Also style master TR/Race/TeamSlot (8:627) and TR/Race/StageRow (8:623)
  const teamSlotComp = await figma.getNodeByIdAsync('8:627');
  if (teamSlotComp) {
    teamSlotComp.fills = [vGrad(RARITY_SHOWCASE.Rare.outerStops)];
    teamSlotComp.strokes = [solid(DARK_OUTLINE)];
    teamSlotComp.strokeWeight = 2;
    teamSlotComp.cornerRadius = 14;
  }

  // =========================================================================
  // 3. OVERHAUL ALL 10 RACEPREP FRAMES (DESKTOP, TABLET, MOBILE LANDSCAPE & PORTRAIT)
  // =========================================================================
  const SLOT_STYLES = [
    // Slot 1: LAND (Galapagos Crownreach - Legendary Gold Showcase)
    {
      outerStops: [[0, '#FFBA38'], [0.5, '#F79721'], [1, '#5E2E0B']],
      wellHex: '#2B1306',
      wellStroke: '#FFE27B',
      titleHex: '#FFF59E',
      statsHex: '#FFE8A3',
      titleText: 'SLOT 1 · LAND'
    },
    // Slot 2: WATER (Yangtze Deepdisk - Epic Amethyst Showcase)
    {
      outerStops: [[0, '#B85CFF'], [0.5, '#9D39ED'], [1, '#3D155D']],
      wellHex: '#1F0A3D',
      wellStroke: '#E7A0FF',
      titleHex: '#F5D0FF',
      statsHex: '#EFC2FF',
      titleText: 'SLOT 2 · WATER'
    },
    // Slot 3: SEMI (Softshell Velvetskimmer - Rare Sapphire Showcase)
    {
      outerStops: [[0, '#3685FA'], [0.5, '#1D63D8'], [1, '#0C2661']],
      wellHex: '#07224C',
      wellStroke: '#6FCDFF',
      titleHex: '#B8F2FF',
      statsHex: '#BDEEFF',
      titleText: 'SLOT 3 · SEMI'
    }
  ];

  async function styleTeamSlotCard(slot, idx, slotW, slotH, isCompactLandscape = false, isPortraitMini = false) {
    if (!slot) return;
    const st = SLOT_STYLES[idx] || SLOT_STYLES[0];
    try {
      slot.resize(slotW, slotH);
      slot.layoutMode = 'VERTICAL';
      slot.primaryAxisAlignItems = 'SPACE_BETWEEN';
      slot.counterAxisAlignItems = 'CENTER';
      slot.paddingTop = isCompactLandscape ? 5 : 7;
      slot.paddingBottom = isCompactLandscape ? 5 : 7;
      slot.paddingLeft = isPortraitMini ? 5 : 8;
      slot.paddingRight = isPortraitMini ? 5 : 8;
      slot.itemSpacing = isCompactLandscape ? 2 : 3;
      try {
        slot.layoutSizingHorizontal = 'FILL';
        slot.layoutSizingVertical = 'FIXED';
      } catch {}

      slot.fills = [vGrad(st.outerStops)];
      slot.strokes = [solid(DARK_OUTLINE)];
      slot.strokeWeight = 2;
      try { slot.strokeAlign = 'INSIDE'; } catch {}
      slot.cornerRadius = 12;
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

      // Find children: Title, Description (turtle name), turtle preview instance, and SPD/STA text
      const titleNode = slot.children.find(c => c.name === 'Title' && c.type === 'TEXT');
      const descNode = slot.children.find(c => c.name === 'Description' && c.type === 'TEXT');
      const previewInst = slot.children.find(c => c.type === 'INSTANCE');
      const statsNode = slot.children.find(c => c.type === 'TEXT' && c !== titleNode && c !== descNode);

      // Reorder so Title is at top, Preview well is in the middle, Name + Stats are at the bottom (matching StoreOutcome!)
      if (titleNode) slot.appendChild(titleNode);
      if (previewInst) slot.appendChild(previewInst);
      if (descNode) slot.appendChild(descNode);
      if (statsNode) slot.appendChild(statsNode);

      const innerSlotW = Math.max(60, slotW - (isPortraitMini ? 10 : 16));
      const wellH = isCompactLandscape ? 38 : (isPortraitMini ? 52 : 66);

      if (titleNode) {
        await loadNodeFont(titleNode);
        try {
          titleNode.characters = st.titleText;
          titleNode.fontSize = isPortraitMini ? 10 : (isCompactLandscape ? 11 : 12);
        } catch {}
        titleNode.textAlignHorizontal = 'CENTER';
        titleNode.resize(innerSlotW, isCompactLandscape ? 13 : 15);
        setTextStyle(titleNode, st.titleHex, DARK_OUTLINE, 1.4, false);
        try { titleNode.layoutSizingHorizontal = 'FILL'; } catch {}
      }

      if (previewInst) {
        previewInst.resize(innerSlotW, wellH);
        previewInst.fills = [solid(st.wellHex)];
        previewInst.strokes = [solid(st.wellStroke, 0.7)];
        previewInst.strokeWeight = 1.5;
        try { previewInst.strokeAlign = 'INSIDE'; } catch {}
        previewInst.cornerRadius = 9;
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
        }
      }

      if (descNode) {
        await loadNodeFont(descNode);
        try {
          descNode.fontSize = isPortraitMini ? 10 : (isCompactLandscape ? 11 : 12);
        } catch {}
        descNode.textAlignHorizontal = 'CENTER';
        descNode.resize(innerSlotW, isCompactLandscape ? 14 : 15);
        setTextStyle(descNode, '#FFFFFF', DARK_OUTLINE, 1.4, false);
        try {
          descNode.layoutSizingHorizontal = 'FILL';
          descNode.layoutSizingVertical = 'HUG';
        } catch {}
      }

      if (statsNode) {
        await loadNodeFont(statsNode);
        try {
          statsNode.fontSize = isPortraitMini ? 9.5 : (isCompactLandscape ? 10 : 11);
        } catch {}
        statsNode.textAlignHorizontal = 'CENTER';
        statsNode.resize(innerSlotW, 13);
        setTextStyle(statsNode, st.statsHex, DARK_OUTLINE, 1.2, false);
        try {
          statsNode.layoutSizingHorizontal = 'FILL';
          statsNode.layoutSizingVertical = 'HUG';
        } catch {}
      }
      mutated.push(slot.id);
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
        stageCard.effects = [
          {
            type: 'INNER_SHADOW',
            color: { ...rgb('#FFFFE0'), a: 0.7 },
            offset: { x: 0, y: 2 },
            radius: 0,
            spread: 0,
            visible: true,
            blendMode: 'NORMAL'
          }
        ];
      } else if (isBoss) {
        stageCard.fills = [vGrad([[0, '#D88AFF'], [0.5, '#8F2EE8'], [1, '#4C0F94']])];
        stageCard.strokes = [solid(DARK_OUTLINE)];
        stageCard.strokeWeight = 2;
        stageCard.cornerRadius = 12;
        stageCard.effects = [];
      } else if (isLocked) {
        setFlatBox(stageCard, '#DCE8F2', '#94B0C7', 1.5, 12);
      } else {
        // Cleared stages: crisp emerald-mint gradient card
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
        await loadNodeFont(t);
        t.resize(cardW - 24, 16);
        setTextStyle(t, isLocked ? '#5A7690' : '#FFFFFF', isLocked ? null : DARK_OUTLINE, isLocked ? 0 : 1.5, false);
        try { t.layoutSizingHorizontal = 'FILL'; } catch {}
      }
      if (d) {
        await loadNodeFont(d);
        d.resize(cardW - 24, 14);
        setTextStyle(d, isLocked ? '#6E89A3' : (isSelected ? '#FFFDE6' : '#E8FFF0'), isLocked ? null : DARK_OUTLINE, isLocked ? 0 : 1.2, false);
        try { d.layoutSizingHorizontal = 'FILL'; } catch {}
      }
      mutated.push(stageCard.id);
    } catch {}
  }

  function styleModalChrome(rFrame) {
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
        set3DButton(closeHit, '#FF6B7A', '#E6223B', '#B80C24', '#7A0012', 2, 10, 2);
      }
    }
    const footer = shell?.children.find(n => n.name === 'ActionFooter');
    const startBtn = footer?.children?.[0];
    if (startBtn && 'children' in startBtn) {
      set3DButton(startBtn, '#6EFF8C', '#24CC63', '#0D993F', '#076324', 2.2, 12, 3);
      const stTxt = startBtn.children.find(n => n.type === 'TEXT');
      if (stTxt) setTextStyle(stTxt, '#FFFFFF', DARK_OUTLINE, 1.8, true);
    }
  }

  function styleTeamControls(container, innerW, btnH = 36, tabH = 34) {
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
        set3DButton(bestBtn, '#70D6FF', '#2492EB', '#0E66BA', '#084282', 2, 10, 2.5);
        try {
          bestBtn.layoutSizingHorizontal = 'FILL';
          bestBtn.layoutSizingVertical = 'FIXED';
        } catch {}
        const t = bestBtn.children.find(n => n.type === 'TEXT');
        if (t) setTextStyle(t, '#FFFFFF', DARK_OUTLINE, 1.4, false);
      }
      if (pracBtn && 'children' in pracBtn) {
        pracBtn.resize(halfW, btnH);
        set3DButton(pracBtn, '#FFE670', '#F5A614', '#C77200', '#854600', 2, 10, 2.5);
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
            set3DButton(tab, '#6EE0FF', '#2492EB', '#0E66BA', '#084282', 1.8, 9, 2);
            if (t) setTextStyle(t, '#FFFFFF', DARK_OUTLINE, 1.4, false);
          } else {
            setFlatBox(tab, '#DCEAF7', '#94B8D8', 1.5, 9);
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
        card.paddingTop = 18;
        card.paddingBottom = 10;
        card.paddingLeft = 10;
        card.paddingRight = 10;
        card.itemSpacing = 4;
      } else {
        card.paddingTop = 7;
        card.paddingBottom = 7;
        card.paddingLeft = 8;
        card.paddingRight = 8;
        card.itemSpacing = 8;
      }
      try {
        card.layoutSizingHorizontal = 'FILL';
        card.layoutSizingVertical = 'FIXED';
      } catch {}

      // Determine rarity from badge child inside card without deep findOne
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
      card.cornerRadius = isCompact ? 12 : 14;
      if (badgeChild) {
        styleRarityBadge(badgeChild, cfg);
        try { badgeChild.layoutSizingHorizontal = 'FILL'; } catch {}
      }

      if (!isCompact) {
        const tort = card.children.find(c => c.name === 'Tortoise');
        if (tort) {
          tort.fills = [];
          tort.strokes = [];
          const wellH = Math.max(76, cardH - 104);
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
        // Compact card (Mobile Landscape)
        const tort = card.children.find(c => c.name === 'Tortoise');
        if (tort) {
          tort.resize(64, cardH - 14);
          tort.fills = [solid(cfg.wellHex)];
          tort.strokes = [solid(cfg.wellStroke, 0.65)];
          tort.strokeWeight = 1.5;
          tort.cornerRadius = 9;
        }
        const facts = factsNode;
        if (facts) {
          facts.fills = [solid(cfg.deckHex)];
          facts.strokes = [solid(cfg.wellStroke, 0.35)];
          facts.strokeWeight = 1;
          facts.cornerRadius = 8;
          try {
            facts.layoutSizingHorizontal = 'FILL';
            facts.layoutSizingVertical = 'FILL';
          } catch {}
          const nmNode = facts.children.find(c => c.name === 'Name' && c.type === 'TEXT');
          if (nmNode) setTextStyle(nmNode, '#FFFFFF', DARK_OUTLINE, 1.4, false);
          const stNode = facts.children.find(c => c.name === 'Stats' && c.type === 'TEXT');
          if (stNode) setTextStyle(stNode, cfg.statsHex, DARK_OUTLINE, 1.2, false);
        }
      }
      mutated.push(card.id);
    } catch {}
  }

  const RACE_FRAME_IDS = [
    '14:14156', '14:14365', '14:14574', '14:14783', '14:14992',
    '14:15203', '14:15394', '14:15586', '14:15778', '14:15973'
  ];
  const raceFrames = (await Promise.all(RACE_FRAME_IDS.map(id => figma.getNodeByIdAsync(id)))).filter(Boolean);

  for (const rFrame of raceFrames) {
    styleModalChrome(rFrame);

    const root = rFrame.children.find(n => n.name === 'BubblyModalRoot');
    const shell = root?.children.find(n => n.name === 'ModalShell');
    const body = shell?.children.find(n => n.name === 'Body' && n.type === 'FRAME');
    if (body) {
      // ---------------------------------------------------------------------
      // DESKTOP & TABLET 2-PANEL LAYOUT (1440x900, 1380x640, 1280x720, 1024x768)
      // ---------------------------------------------------------------------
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
        const innerW = teamW - 20;
        const tScroll = teamPanel.children[0];
        if (tScroll) {
          tScroll.resize(innerW, Math.round(tScroll.height));
          tScroll.paddingTop = 8;
          tScroll.paddingBottom = 10;
          tScroll.paddingLeft = 10;
          tScroll.paddingRight = 10;
          tScroll.itemSpacing = 8;
          try {
            tScroll.layoutSizingHorizontal = 'FILL';
            tScroll.layoutSizingVertical = 'HUG';
          } catch {}

          const hdrText = tScroll.children.find(c => c.type === 'TEXT');
          if (hdrText) {
            await loadNodeFont(hdrText);
            try { hdrText.characters = 'EQUIPPED RELAY TEAM  (3 SLOTS)'; } catch {}
            setTextStyle(hdrText, '#184A78', null, 0, false);
          }

          const slotsRow = tScroll.children.find(c => c.name === 'OrderedTeamSlots');
          if (slotsRow) {
            const slotH = rFrame.height <= 640 ? 136 : 146;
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

          styleTeamControls(tScroll, innerW, 36, 34);

          const gridRows = tScroll.children.filter(c => c.name === 'TurtleGridRow');
          const cardH = 204;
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
    } else {
      // ---------------------------------------------------------------------
      // MOBILE LANDSCAPE (844x390, 667x375, 600x360) & MOBILE PORTRAIT (390x844, 360x640)
      // ---------------------------------------------------------------------
      const isLandscape = rFrame.width > rFrame.height;
      const header = shell?.children.find(c => c.name === 'Header');
      const topTabs = shell?.children.find(c => c.name === 'SectionTabs');
      const content = shell?.children.find(c => c.name === 'Content');
      const footer = shell?.children.find(c => c.name === 'ActionFooter');

      if (root && shell) {
        if (isLandscape) {
          // Maximize vertical viewport on Mobile Landscape (390 / 375 / 360 height)
          const modalW = rFrame.width - 28;
          const modalH = rFrame.height - 52;
          root.x = 14;
          root.y = 46;
          root.resize(modalW, modalH);
          shell.resize(modalW, modalH);
          shell.paddingTop = 8;
          shell.paddingBottom = 8;
          shell.paddingLeft = 10;
          shell.paddingRight = 10;
          shell.itemSpacing = 6;

          const innerModalW = modalW - 20;
          if (header) {
            header.resize(innerModalW, 38);
            try {
              header.layoutSizingHorizontal = 'FILL';
              header.layoutSizingVertical = 'FIXED';
            } catch {}
            const closeHit = header.findOne(n => n.name.includes('Close /'));
            if (closeHit) closeHit.resize(30, 30);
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
              if (idx === 1) {
                set3DButton(tab, '#6EE0FF', '#2492EB', '#0E66BA', '#084282', 1.8, 8, 2);
                const t = tab.findOne(n => n.type === 'TEXT');
                if (t) setTextStyle(t, '#FFFFFF', DARK_OUTLINE, 1.4, false);
              } else {
                setFlatBox(tab, '#1A5FA8', '#0D3E78', 1.5, 8);
                const t = tab.findOne(n => n.type === 'TEXT');
                if (t) setTextStyle(t, '#B8E2FF', null, 0, false);
              }
            });
          }
          if (footer) {
            footer.resize(innerModalW, 36);
            try {
              footer.layoutSizingHorizontal = 'FILL';
              footer.layoutSizingVertical = 'FIXED';
            } catch {}
            const stBtn = footer.children[0];
            if (stBtn) {
              stBtn.resize(innerModalW, 36);
              try {
                stBtn.layoutSizingHorizontal = 'FILL';
                stBtn.layoutSizingVertical = 'FIXED';
              } catch {}
            }
          }
          if (content) {
            const contentH = modalH - 16 - 38 - 30 - 36 - 18;
            content.resize(innerModalW, contentH);
            setFlatBox(content, '#F4F9FD', '#B8DCF2', 2, 12);
            try {
              content.layoutSizingHorizontal = 'FILL';
              content.layoutSizingVertical = 'FILL';
            } catch {}

            const scroll = content.children[0];
            if (scroll) {
              const scrollW = innerModalW - 16;
              scroll.resize(scrollW, Math.round(scroll.height));
              scroll.paddingTop = 6;
              scroll.paddingBottom = 8;
              scroll.paddingLeft = 8;
              scroll.paddingRight = 8;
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
                const slotH = 92;
                slotsRow.resize(scrollW, slotH);
                slotsRow.layoutMode = 'HORIZONTAL';
                slotsRow.itemSpacing = 8;
                try {
                  slotsRow.layoutSizingHorizontal = 'FILL';
                  slotsRow.layoutSizingVertical = 'FIXED';
                } catch {}
                const slotW = Math.floor((scrollW - 16) / 3);
                for (let i = 0; i < slotsRow.children.length; i++) {
                  await styleTeamSlotCard(slotsRow.children[i], i, slotW, slotH, true, false);
                }
              }

              styleTeamControls(scroll, scrollW, 30, 28);

              const gridRows = scroll.children.filter(c => c.name === 'TurtleGridRow');
              for (const row of gridRows) {
                const nCards = Math.max(1, row.children.length);
                row.resize(scrollW, 92);
                row.itemSpacing = 8;
                try {
                  row.layoutSizingHorizontal = 'FILL';
                  row.layoutSizingVertical = 'FIXED';
                } catch {}
                const cardW = Math.floor((scrollW - (nCards - 1) * 8) / nCards);
                for (const card of row.children) {
                  styleTurtleCardInstance(card, cardW, 92, true);
                }
              }
            }
          }
        } else {
          // MOBILE PORTRAIT (390x844 and 360x640)
          const modalW = rFrame.width - 16;
          const modalH = rFrame.height - 64;
          root.x = 8;
          root.y = 52;
          root.resize(modalW, modalH);
          shell.resize(modalW, modalH);
          shell.paddingTop = 10;
          shell.paddingBottom = 10;
          shell.paddingLeft = 10;
          shell.paddingRight = 10;
          shell.itemSpacing = 8;

          const innerModalW = modalW - 20;
          if (header) {
            header.resize(innerModalW, 44);
            try {
              header.layoutSizingHorizontal = 'FILL';
              header.layoutSizingVertical = 'FIXED';
            } catch {}
          }
          if (topTabs) {
            topTabs.resize(innerModalW, 34);
            topTabs.itemSpacing = 8;
            try {
              topTabs.layoutSizingHorizontal = 'FILL';
              topTabs.layoutSizingVertical = 'FIXED';
            } catch {}
            const tW = Math.floor((innerModalW - 8) / 2);
            topTabs.children.forEach((tab, idx) => {
              tab.resize(tW, 34);
              try {
                tab.layoutSizingHorizontal = 'FILL';
                tab.layoutSizingVertical = 'FIXED';
              } catch {}
              if (idx === 1) {
                set3DButton(tab, '#6EE0FF', '#2492EB', '#0E66BA', '#084282', 1.8, 9, 2);
                const t = tab.findOne(n => n.type === 'TEXT');
                if (t) setTextStyle(t, '#FFFFFF', DARK_OUTLINE, 1.4, false);
              } else {
                setFlatBox(tab, '#1A5FA8', '#0D3E78', 1.5, 9);
                const t = tab.findOne(n => n.type === 'TEXT');
                if (t) setTextStyle(t, '#B8E2FF', null, 0, false);
              }
            });
          }
          if (footer) {
            footer.resize(innerModalW, 42);
            try {
              footer.layoutSizingHorizontal = 'FILL';
              footer.layoutSizingVertical = 'FIXED';
            } catch {}
            const stBtn = footer.children[0];
            if (stBtn) {
              stBtn.resize(innerModalW, 42);
              try {
                stBtn.layoutSizingHorizontal = 'FILL';
                stBtn.layoutSizingVertical = 'FIXED';
              } catch {}
            }
          }
          if (content) {
            const contentH = modalH - 20 - 44 - 34 - 42 - 24;
            content.resize(innerModalW, contentH);
            setFlatBox(content, '#F4F9FD', '#B8DCF2', 2, 14);
            try {
              content.layoutSizingHorizontal = 'FILL';
              content.layoutSizingVertical = 'FILL';
            } catch {}

            const scroll = content.children[0];
            if (scroll) {
              const scrollW = innerModalW - 16;
              scroll.resize(scrollW, Math.round(scroll.height));
              scroll.paddingTop = 8;
              scroll.paddingBottom = 10;
              scroll.paddingLeft = 8;
              scroll.paddingRight = 8;
              scroll.itemSpacing = 8;
              try {
                scroll.layoutSizingHorizontal = 'FILL';
                scroll.layoutSizingVertical = 'HUG';
              } catch {}

              const hdrText = scroll.children.find(c => c.type === 'TEXT');
              if (hdrText) {
                await loadNodeFont(hdrText);
                try {
                  hdrText.characters = 'EQUIPPED RELAY TEAM  (3 SLOTS)';
                  hdrText.fontSize = 12;
                } catch {}
                hdrText.resize(scrollW, 15);
                setTextStyle(hdrText, '#184A78', null, 0, false);
              }

              // Switch OrderedTeamSlots from VERTICAL (556px!) to HORIZONTAL (122px) on Mobile Portrait!
              const slotsRow = scroll.children.find(c => c.name === 'OrderedTeamSlots');
              if (slotsRow) {
                const slotH = 122;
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

              styleTeamControls(scroll, scrollW, 34, 32);

              // On 360x640, pair single-card TurtleGridRows into 2 cards per row so there's no empty right column!
              let gridRows = scroll.children.filter(c => c.name === 'TurtleGridRow');
              if (gridRows.length > 8 && gridRows[0]?.children.length === 1) {
                const allCards = [];
                for (const r of gridRows) {
                  for (const c of [...r.children]) allCards.push(c);
                }
                for (let i = 0; i < gridRows.length; i++) {
                  const r = gridRows[i];
                  const c1 = allCards[i * 2];
                  const c2 = allCards[i * 2 + 1];
                  if (c1) {
                    r.appendChild(c1);
                    if (c2) r.appendChild(c2);
                  } else {
                    try { r.remove(); } catch {}
                  }
                }
                gridRows = scroll.children.filter(c => c.name === 'TurtleGridRow');
              }

              const cardH = 196;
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
    }
  }

  return {
    ok: true,
    mutatedCount: mutated.length,
    dailyFramesCount: dailyFrames.length,
    raceFramesCount: raceFrames.length
  };
})()
