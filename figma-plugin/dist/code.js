// ============================================================================
// FigtoBlox — Figma Exporter Plugin Core (runs in Figma Plugin Sandbox)
// Converts Figma Selection -> Normalized FigtoBlox/Framewisp Blueprint JSON
// + Exports PNG Artwork for Vector/Image/Baked Layers + Reconstructs Studio UI
// ============================================================================

figma.showUI(__html__, { width: 420, height: 640, themeColors: true });

// 42 Roblox Bundled Font Mapping Table
const ROBLOX_FONT_MAP = {
  "accanthis adf std": "rbxasset://fonts/families/AccanthisADFStd.json",
  "amatic sc": "rbxasset://fonts/families/AmaticSC.json",
  "arimo": "rbxasset://fonts/families/Arimo.json",
  "arial": "rbxasset://fonts/families/Arimo.json",
  "balthazar": "rbxasset://fonts/families/Balthazar.json",
  "bangers": "rbxasset://fonts/families/Bangers.json",
  "builder extended": "rbxasset://fonts/families/BuilderExtended.json",
  "builder mono": "rbxasset://fonts/families/BuilderMono.json",
  "builder sans": "rbxasset://fonts/families/BuilderSans.json",
  "inter": "rbxasset://fonts/families/BuilderSans.json",
  "poppins": "rbxasset://fonts/families/Montserrat.json",
  "plus jakarta sans": "rbxasset://fonts/families/Montserrat.json",
  "dm sans": "rbxasset://fonts/families/BuilderSans.json",
  "gotham": "rbxasset://fonts/families/GothamSSm.json",
  "gotham ssm": "rbxasset://fonts/families/GothamSSm.json",
  "comic neue": "rbxasset://fonts/families/ComicNeueAngular.json",
  "comic neue angular": "rbxasset://fonts/families/ComicNeueAngular.json",
  "creepster": "rbxasset://fonts/families/Creepster.json",
  "denk one": "rbxasset://fonts/families/DenkOne.json",
  "fondamento": "rbxasset://fonts/families/Fondamento.json",
  "fredoka": "rbxasset://fonts/families/FredokaOne.json",
  "fredoka one": "rbxasset://fonts/families/FredokaOne.json",
  "grenze gotisch": "rbxasset://fonts/families/GrenzeGotisch.json",
  "guru": "rbxasset://fonts/families/Guru.json",
  "highway gothic": "rbxasset://fonts/families/HighwayGothic.json",
  "inconsolata": "rbxasset://fonts/families/Inconsolata.json",
  "indie flower": "rbxasset://fonts/families/IndieFlower.json",
  "josefin sans": "rbxasset://fonts/families/JosefinSans.json",
  "jura": "rbxasset://fonts/families/Jura.json",
  "kalam": "rbxasset://fonts/families/Kalam.json",
  "luckiest guy": "rbxasset://fonts/families/LuckiestGuy.json",
  "merriweather": "rbxasset://fonts/families/Merriweather.json",
  "michroma": "rbxasset://fonts/families/Michroma.json",
  "montserrat": "rbxasset://fonts/families/Montserrat.json",
  "nunito": "rbxasset://fonts/families/Nunito.json",
  "oswald": "rbxasset://fonts/families/Oswald.json",
  "patrick hand": "rbxasset://fonts/families/PatrickHand.json",
  "permanent marker": "rbxasset://fonts/families/PermanentMarker.json",
  "press start 2p": "rbxasset://fonts/families/PressStart2P.json",
  "roboto": "rbxasset://fonts/families/Roboto.json",
  "roboto condensed": "rbxasset://fonts/families/RobotoCondensed.json",
  "roboto mono": "rbxasset://fonts/families/RobotoMono.json",
  "roman antique": "rbxasset://fonts/families/RomanAntique.json",
  "sarpanch": "rbxasset://fonts/families/Sarpanch.json",
  "source sans pro": "rbxasset://fonts/families/SourceSansPro.json",
  "source sans 3": "rbxasset://fonts/families/SourceSansPro.json",
  "special elite": "rbxasset://fonts/families/SpecialElite.json",
  "titillium web": "rbxasset://fonts/families/TitilliumWeb.json",
  "ubuntu": "rbxasset://fonts/families/Ubuntu.json",
  "zekton": "rbxasset://fonts/families/Zekton.json",
};

function round2(n) {
  return Math.round((Number(n) || 0) * 100) / 100;
}

function rgb255(c) {
  if (!c) return [255, 255, 255];
  return [
    Math.round(Math.min(1, Math.max(0, c.r || 0)) * 255),
    Math.round(Math.min(1, Math.max(0, c.g || 0)) * 255),
    Math.round(Math.min(1, Math.max(0, c.b || 0)) * 255),
  ];
}

function mapFontWeight(styleStr) {
  const s = String(styleStr || "Regular").toLowerCase();
  if (s.includes("black") || s.includes("heavy")) return "Heavy";
  if (s.includes("extrabold") || s.includes("ultrabold")) return "ExtraBold";
  if (s.includes("semibold") || s.includes("demibold")) return "SemiBold";
  if (s.includes("bold")) return "Bold";
  if (s.includes("medium")) return "Medium";
  if (s.includes("extralight") || s.includes("ultralight")) return "ExtraLight";
  if (s.includes("light")) return "Light";
  if (s.includes("thin") || s.includes("hairline")) return "Thin";
  return "Regular";
}

function resolveRobloxFont(family, style, warnings, nodeId) {
  const famRaw = String(family || "Builder Sans").trim();
  const key = famRaw.toLowerCase();
  let asset = ROBLOX_FONT_MAP[key];
  if (!asset) {
    asset = "rbxasset://fonts/families/BuilderSans.json";
    warnings.push({
      code: "FONT_FALLBACK",
      severity: "warning",
      nodeId,
      detail: `Font '${famRaw}' tidak ada di standar Roblox -> dialihkan ke 'BuilderSans'.`,
    });
  }
  return {
    asset,
    weight: mapFontWeight(style),
    style: String(style || "").toLowerCase().includes("italic") ? "Italic" : "Normal",
  };
}

// Parse layer name tags: e.g. "BuyBtn_button", "Shop_panel", "OpenShop_open:Shop", "Coins_bind:Player.Coins"
function parseLayerTags(rawName, overrideMode) {
  let cleanName = String(rawName || "Layer").trim();
  const tags = {
    isButton: overrideMode === "button",
    isImage: overrideMode === "image",
    isScroll: overrideMode === "scroll",
    isTextBox: overrideMode === "textbox",
    isGrid: false,
    isList: false,
    action: null,
    target: null,
    bind: null,
    state: null,
    effects: {},
  };

  const tagRegex = /_([a-zA-Z0-9]+)(?::([A-Za-z0-9_.-]+))?/g;
  let match;
  while ((match = tagRegex.exec(cleanName)) !== null) {
    const tag = match[1].toLowerCase();
    const arg = match[2] || null;
    if (tag === "button" || tag === "btn") tags.isButton = true;
    else if (tag === "img" || tag === "bake" || tag === "raster" || tag === "image") tags.isImage = true;
    else if (tag === "scroll") tags.isScroll = true;
    else if (tag === "textbox" || tag === "input") tags.isTextBox = true;
    else if (tag === "grid") tags.isGrid = true;
    else if (tag === "list") tags.isList = true;
    else if (tag === "panel" || tag === "modal") tags.action = "panel";
    else if (tag === "close" || tag === "exit") tags.action = "close";
    else if (tag === "tab") tags.action = "tab";
    else if (tag === "open") {
      tags.action = "open";
      tags.target = arg;
    } else if (tag === "toggle") {
      tags.action = "toggle";
      tags.target = arg;
    } else if (tag === "bind") {
      tags.bind = arg || "Value";
    } else if (tag === "hover" || tag === "press" || tag === "active" || tag === "disabled") {
      tags.state = tag;
    } else if (tag === "3d") tags.effects.Figma3D = 1;
    else if (tag === "tilt") tags.effects.FigmaTilt = 1;
    else if (tag === "shiny") tags.effects.FigmaShiny = 1;
    else if (tag === "glint") tags.effects.FigmaGlint = 1;
    else if (tag === "spin") tags.effects.FigmaSpin = Number(arg) || 1;
    else if (tag === "float") tags.effects.FigmaFloat = 1;
    else if (tag === "pop") tags.effects.FigmaPop = 1;
    else if (tag === "pulse") tags.effects.FigmaPulse = 1;
    else if (tag === "gleam") tags.effects.FigmaGleam = 1;
    else if (tag === "billboard") tags.effects.FigmaBillboard = 1;
    else if (tag === "surface") tags.effects.FigmaSurface = 1;
    else if (tag === "prompt") tags.effects.FigmaPrompt = 1;
  }

  // Strip known operational tags for clean Roblox Instance names
  const stripped = cleanName
    .replace(/_(button|btn|img|bake|raster|image|scroll|textbox|input|grid|list|panel|modal|close|exit|tab|3d|tilt|shiny|glint|spin|float|pop|pulse|gleam|billboard|surface|prompt)(:[A-Za-z0-9_.-]+)?/gi, "")
    .replace(/_(open|toggle|bind):[A-Za-z0-9_.-]+/gi, "")
    .trim();

  return {
    displayName: stripped || cleanName,
    tags,
  };
}

// Compute simple FNV-1a / DJB2 hex hash for Uint8Array bytes
function hashBytes(bytes) {
  let h1 = 0xdeadbeef ^ bytes.length;
  let h2 = 0x41c6ce57 ^ bytes.length;
  for (let i = 0; i < bytes.length; i++) {
    const ch = bytes[i];
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0");
}

function isVectorLikeNode(node) {
  return (
    node.type === "VECTOR" ||
    node.type === "BOOLEAN_OPERATION" ||
    node.type === "STAR" ||
    node.type === "POLYGON" ||
    node.type === "LINE"
  );
}

function hasImageFill(node) {
  if (!("fills" in node) || !Array.isArray(node.fills)) return false;
  return node.fills.some((f) => f && f.visible !== false && f.type === "IMAGE");
}

function getVisibleFills(node) {
  if (!("fills" in node) || !Array.isArray(node.fills)) return [];
  return node.fills.filter((f) => f && f.visible !== false);
}

function getVisibleStrokes(node) {
  if (!("strokes" in node) || !Array.isArray(node.strokes)) return [];
  return node.strokes.filter((s) => s && s.visible !== false);
}

function getVisibleEffects(node) {
  if (!("effects" in node) || !Array.isArray(node.effects)) return [];
  return node.effects.filter((e) => e && e.visible !== false);
}

function extractGradientModifier(gradientFill) {
  const stops = gradientFill.gradientStops || [];
  if (stops.length < 2) return null;
  const colorPoints = stops.map((st) => ({
    p: round2(st.position),
    rgb: rgb255(st.color),
  }));
  const alphaPoints = stops.map((st) => ({
    p: round2(st.position),
    a: round2(1 - (st.color?.a ?? 1) * (gradientFill.opacity ?? 1)),
  }));

  // Compute rotation in degrees from Figma 2x3 gradientTransform
  let rotation = 0;
  const gt = gradientFill.gradientTransform;
  if (Array.isArray(gt) && gt.length === 2) {
    const dx = gt[0][0];
    const dy = gt[1][0];
    rotation = round2((Math.atan2(dy, dx) * 180) / Math.PI);
  }

  return {
    className: "UIGradient",
    properties: {
      Color: colorPoints,
      Transparency: alphaPoints,
      Rotation: rotation,
    },
  };
}

function extractModifiers(node, tags, isTextNode) {
  const modifiers = [];

  // 1. UICorner
  if ("cornerRadius" in node) {
    if (typeof node.cornerRadius === "number" && node.cornerRadius > 0) {
      modifiers.push({
        className: "UICorner",
        properties: {
          CornerRadius: { scale: 0, offset: Math.round(node.cornerRadius) },
        },
      });
    } else if (node.cornerRadius === figma.mixed) {
      const tl = Math.round(node.topLeftRadius || 0);
      const tr = Math.round(node.topRightRadius || 0);
      const br = Math.round(node.bottomRightRadius || 0);
      const bl = Math.round(node.bottomLeftRadius || 0);
      const common = Math.round((tl + tr + br + bl) / 4);
      modifiers.push({
        className: "UICorner",
        properties: {
          CornerRadius: { scale: 0, offset: common },
          per: {
            TopLeft: { scale: 0, offset: tl },
            TopRight: { scale: 0, offset: tr },
            BottomRight: { scale: 0, offset: br },
            BottomLeft: { scale: 0, offset: bl },
          },
        },
      });
    }
  }

  // 2. UIGradient (from first linear gradient fill on non-text or text)
  const fills = getVisibleFills(node);
  const gradFill = fills.find((f) => f.type === "GRADIENT_LINEAR");
  if (gradFill) {
    const gradMod = extractGradientModifier(gradFill);
    if (gradMod) modifiers.push(gradMod);
  }

  // 3. UIStroke
  const strokes = getVisibleStrokes(node);
  const strokeWeight = typeof node.strokeWeight === "number" ? node.strokeWeight : 0;
  if (strokes.length > 0 && strokeWeight > 0) {
    const firstStroke = strokes[0];
    const strokeAlign = node.strokeAlign || "INSIDE";
    const borderPos =
      strokeAlign === "INSIDE" ? "Inner" : strokeAlign === "OUTSIDE" ? "Outer" : "Center";
    const strokeProps = {
      Color3: firstStroke.type === "SOLID" ? rgb255(firstStroke.color) : [255, 255, 255],
      Thickness: round2(strokeWeight),
      Transparency: round2(1 - (firstStroke.opacity ?? 1)),
      BorderStrokePosition: borderPos,
    };
    if (isTextNode) {
      strokeProps.FigmaTextStrokeW = round2(strokeWeight);
    } else {
      strokeProps.FigmaStrokeW = round2(strokeWeight);
    }
    const strokeMod = {
      className: "UIStroke",
      properties: strokeProps,
    };
    if (firstStroke.type === "GRADIENT_LINEAR") {
      const sGrad = extractGradientModifier(firstStroke);
      if (sGrad) strokeMod.modifiers = [sGrad];
    }
    modifiers.push(strokeMod);
  }

  // 4. UIShadow (from DROP_SHADOW or INNER_SHADOW effect)
  const effects = getVisibleEffects(node);
  let shadowOrder = 1;
  for (const eff of effects) {
    if (eff.type === "DROP_SHADOW" || eff.type === "INNER_SHADOW") {
      const w = Math.max(1, node.width || 1);
      const h = Math.max(1, node.height || 1);
      const short = Math.max(1, Math.min(w, h));
      const ox = eff.offset?.x || 0;
      const oy = eff.offset?.y || 0;
      const blur = eff.radius || 0;
      const spread = eff.spread || 0;
      modifiers.push({
        className: "UIShadow",
        properties: {
          Color3: rgb255(eff.color),
          Transparency: round2(1 - (eff.color?.a ?? 0.4)),
          Offset: { x: round2(ox), y: round2(oy) },
          Blur: round2(blur),
          Spread: round2(spread),
          BlurS: round2(blur / short),
          OffsetS: { x: round2(ox / w), y: round2(oy / h) },
          SpreadS: { x: round2(spread / w), y: round2(spread / h) },
          Inset: eff.type === "INNER_SHADOW",
          Order: shadowOrder++,
        },
      });
    }
  }

  // 5. Auto Layout / List / Grid Modifiers
  if (tags.isList || ("layoutMode" in node && (node.layoutMode === "HORIZONTAL" || node.layoutMode === "VERTICAL") && tags.useNativeLayout)) {
    const isH = node.layoutMode === "HORIZONTAL";
    const gap = node.itemSpacing || 0;
    const axisLen = Math.max(1, isH ? node.width : node.height);
    modifiers.push({
      className: "UIListLayout",
      properties: {
        FigmaListDir: isH ? "H" : "V",
        FigmaListAlign:
          node.counterAxisAlignItems === "CENTER"
            ? "Center"
            : node.counterAxisAlignItems === "MAX"
            ? "End"
            : "Start",
        FigmaGap: round2(gap),
        FigmaGapS: round2(gap / axisLen),
      },
    });
  }

  if (tags.isGrid) {
    const kids = "children" in node ? node.children.filter((c) => c.visible !== false) : [];
    const firstKid = kids[0];
    const cellW = firstKid ? Math.round(firstKid.width) : 100;
    const cellH = firstKid ? Math.round(firstKid.height) : 100;
    const gap = node.itemSpacing || 12;
    const cols = Math.max(1, Math.floor((node.width + gap) / Math.max(1, cellW + gap)));
    modifiers.push({
      className: "UIGridLayout",
      properties: {
        Cols: cols,
        FigmaCellW: cellW,
        FigmaCellH: cellH,
        FigmaGapX: gap,
        FigmaGapY: gap,
        FigmaWinW: Math.round(node.width),
      },
    });
  }

  if (
    (tags.isList || tags.isGrid) &&
    ("paddingLeft" in node) &&
    (node.paddingLeft > 0 || node.paddingTop > 0 || node.paddingBottom > 0)
  ) {
    modifiers.push({
      className: "UIPadding",
      properties: {
        FigmaPadL: Math.round(node.paddingLeft || 0),
        FigmaPadT: Math.round(node.paddingTop || 0),
        FigmaPadB: Math.round(node.paddingBottom || 0),
      },
    });
  }

  return modifiers;
}

// Measure relative bounding box of child inside parent
function getRelativeGeometry(node, parent) {
  const w = round2(node.width || 0);
  const h = round2(node.height || 0);
  if (!parent || !node.absoluteBoundingBox || !parent.absoluteBoundingBox) {
    return {
      x: round2(node.x || 0),
      y: round2(node.y || 0),
      w,
      h,
    };
  }
  return {
    x: round2(node.absoluteBoundingBox.x - parent.absoluteBoundingBox.x),
    y: round2(node.absoluteBoundingBox.y - parent.absoluteBoundingBox.y),
    w,
    h,
  };
}

// Convert a single Figma node (recursively) into a Blueprint node spec
async function convertNode(node, parent, ctx, zIndexCounter) {
  const overrideMode = node.getPluginData("figtoblox_override") || "auto";
  const { displayName, tags } = parseLayerTags(node.name, overrideMode);
  const geom = getRelativeGeometry(node, parent);
  const fills = getVisibleFills(node);
  const solidFill = fills.find((f) => f.type === "SOLID");
  const gradFill = fills.find((f) => f.type === "GRADIENT_LINEAR");
  const imgFill = fills.find((f) => f.type === "IMAGE");

  // Decide whether this node should be exported/baked as a PNG image
  const childrenAllVectors =
    "children" in node &&
    node.children.length > 0 &&
    node.children.every((c) => isVectorLikeNode(c));

  const shouldBakeAsImage =
    tags.isImage ||
    isVectorLikeNode(node) ||
    Boolean(imgFill) ||
    (ctx.mode !== "editable" && childrenAllVectors);

  const attributes = {
    FigmaNodeId: node.id,
    ...tags.effects,
  };
  if (tags.action) attributes.FigmaAction = tags.action;
  if (tags.target) attributes.FigmaTarget = tags.target;
  if (tags.bind) attributes.FigmaBind = tags.bind;
  if (tags.state) attributes.FigmaState = tags.state;

  const properties = {
    Size: { w: geom.w, h: geom.h },
    Position: { x: geom.x, y: geom.y },
    Visible: node.visible !== false,
    ZIndex: zIndexCounter,
  };

  if ("rotation" in node && Math.abs(node.rotation) > 0.01) {
    properties.Rotation = round2(-node.rotation); // Roblox rotation is clockwise, Figma is counter-clockwise
  }

  // Case 1: Raster / Baked Image Node -> ImageLabel or ImageButton
  if (shouldBakeAsImage && node.type !== "TEXT") {
    const className = tags.isButton ? "ImageButton" : "ImageLabel";
    properties.BackgroundTransparency = 1;
    properties.ScaleType = "Fit";
    if (tags.isButton) properties.AutoButtonColor = false;

    const placeholderKey = `__FIGTOBLOX_IMG_${node.id.replace(/[^a-zA-Z0-9]/g, "_")}__`;
    properties.Image = placeholderKey;

    if (ctx.exportImages) {
      try {
        const pngBytes = await node.exportAsync({
          format: "PNG",
          constraint: { type: "SCALE", value: ctx.exportScale || 2 },
        });
        const hash = hashBytes(pngBytes);
        ctx.images[placeholderKey] = {
          nodeId: node.id,
          name: displayName,
          hash,
          base64: figma.base64Encode(pngBytes),
        };
      } catch (err) {
        ctx.warnings.push({
          code: "EXPORT_PNG_FAILED",
          severity: "warning",
          nodeId: node.id,
          detail: `Gagal mengekspor PNG untuk layer '${displayName}': ${err.message || err}`,
        });
        properties.Image = "";
      }
    } else {
      ctx.imageCount += 1;
    }

    return {
      name: displayName,
      className,
      properties,
      attributes,
      modifiers: tags.isImage ? [] : extractModifiers(node, tags, false),
    };
  }

  // Case 2: Text Node -> TextLabel, TextButton, or TextBox
  if (node.type === "TEXT") {
    const className = tags.isTextBox
      ? "TextBox"
      : tags.isButton
      ? "TextButton"
      : "TextLabel";

    const rawText = String(node.characters || "");
    const fontSize = typeof node.fontSize === "number" ? node.fontSize : 16;
    const fontName =
      node.fontName && typeof node.fontName === "object"
        ? node.fontName
        : { family: "Builder Sans", style: "Regular" };

    const fontFace = resolveRobloxFont(
      fontName.family,
      fontName.style,
      ctx.warnings,
      node.id
    );

    properties.BackgroundTransparency = 1;
    properties.TextSize = Math.round(fontSize);
    properties.FontFace = fontFace;
    properties.TextWrapped = node.textAutoResize !== "WIDTH_AND_HEIGHT";

    if (tags.isTextBox) {
      properties.Text = "";
      properties.PlaceholderText = rawText;
      properties.PlaceholderColor3 = solidFill ? rgb255(solidFill.color) : [180, 180, 195];
      properties.TextColor3 = solidFill ? rgb255(solidFill.color) : [255, 255, 255];
      properties.ClearTextOnFocus = false;
    } else {
      properties.Text = rawText;
      properties.TextColor3 = solidFill ? rgb255(solidFill.color) : [255, 255, 255];
    }

    const textOpacity = (solidFill?.opacity ?? 1) * (node.opacity ?? 1);
    properties.TextTransparency = round2(1 - textOpacity);

    const hAlign = node.textAlignHorizontal || "LEFT";
    properties.TextXAlignment =
      hAlign === "CENTER" ? "Center" : hAlign === "RIGHT" ? "Right" : "Left";

    const vAlign = node.textAlignVertical || "TOP";
    properties.TextYAlignment =
      vAlign === "CENTER" ? "Center" : vAlign === "BOTTOM" ? "Bottom" : "Top";

    // Auto-detect {Binding} syntax inside text
    const bindMatch = rawText.match(/\{([A-Za-z0-9_.-]+)\}/);
    if (bindMatch && !attributes.FigmaBind) {
      attributes.FigmaBind = bindMatch[1];
    }

    attributes.FigmaFontSize = round2(fontSize);
    if (!rawText.includes("\n")) {
      attributes.FigmaTextW = round2(geom.w);
    }

    return {
      name: displayName,
      className,
      properties,
      attributes,
      modifiers: extractModifiers(node, tags, true),
    };
  }

  // Case 3: Container / Frame / Group / Component / Shape -> Frame, ScrollingFrame, CanvasGroup, TextButton
  let className = "Frame";
  if (tags.isScroll) {
    className = "ScrollingFrame";
  } else if (tags.isButton) {
    className = "TextButton";
    properties.Text = "";
    properties.AutoButtonColor = false;
  } else if (typeof node.opacity === "number" && node.opacity < 0.99 && "children" in node && node.children.length > 0) {
    className = "CanvasGroup";
    properties.GroupTransparency = round2(1 - node.opacity);
  }

  if (solidFill) {
    properties.BackgroundColor3 = rgb255(solidFill.color);
    const fillAlpha = (solidFill.opacity ?? 1) * (className === "CanvasGroup" ? 1 : node.opacity ?? 1);
    properties.BackgroundTransparency = round2(1 - fillAlpha);
  } else if (gradFill) {
    properties.BackgroundColor3 = [255, 255, 255];
    properties.BackgroundTransparency = 0;
  } else {
    properties.BackgroundColor3 = [255, 255, 255];
    properties.BackgroundTransparency = 1;
  }

  if ("clipsContent" in node && node.clipsContent) {
    properties.ClipsDescendants = true;
  }

  const childrenSpecs = [];
  if ("children" in node && Array.isArray(node.children)) {
    let childZ = 1;
    let maxRight = geom.w;
    let maxBottom = geom.h;
    for (let i = 0; i < node.children.length; i++) {
      const child = node.children[i];
      const childSpec = await convertNode(child, node, ctx, childZ++);
      if (childSpec) {
        childSpec.properties.LayoutOrder = i + 1;
        childrenSpecs.push(childSpec);
        const cp = childSpec.properties.Position || { x: 0, y: 0 };
        const cs = childSpec.properties.Size || { w: 0, h: 0 };
        maxRight = Math.max(maxRight, cp.x + cs.w);
        maxBottom = Math.max(maxBottom, cp.y + cs.h);
      }
    }

    if (className === "ScrollingFrame") {
      if (maxBottom > geom.h + 4 || maxRight > geom.w + 4) {
        properties.CanvasSize = { w: round2(maxRight), h: round2(maxBottom) };
        properties.ScrollingDirection = maxRight > geom.w + 4 && maxBottom <= geom.h + 4 ? "X" : "Y";
      } else {
        properties.AutomaticCanvasSize = "Y";
      }
      properties.ScrollBarThickness = 6;
    }
  }

  return {
    name: displayName,
    className,
    properties,
    attributes,
    modifiers: extractModifiers(node, tags, false),
    children: childrenSpecs,
  };
}

// Build complete Blueprint from current Figma selection
async function buildBlueprintFromSelection(options = {}) {
  const selection = figma.currentPage.selection;
  if (!selection || selection.length === 0) {
    return {
      ok: false,
      error: "Pilih minimal satu Frame / Component / Group di kanvas Figma terlebih dahulu.",
    };
  }

  const target = selection[0];
  const ctx = {
    mode: options.mode || "hybrid",
    exportImages: Boolean(options.exportImages),
    exportScale: Number(options.exportScale) || 2,
    images: {},
    imageCount: 0,
    warnings: [],
    nodeCount: 0,
  };

  // Determine parent artboard ("screen") if target is inside a top-level frame
  let artboard = null;
  let p = target.parent;
  while (p && p.type !== "PAGE" && p.type !== "DOCUMENT") {
    if (p.type === "FRAME" || p.type === "SECTION") artboard = p;
    p = p.parent;
  }

  const rootSpec = await convertNode(target, null, ctx, 1);
  // Root position normalized to (0,0) inside its own canvas; placement handled by screen/place
  rootSpec.properties.Position = { x: 0, y: 0 };

  let countNodes = (n) => {
    let c = 1;
    if (Array.isArray(n.children)) {
      for (const ch of n.children) c += countNodes(ch);
    }
    return c;
  };
  const totalNodes = countNodes(rootSpec);

  const blueprint = {
    format: "framewisp-blueprint",
    schemaVersion: 1,
    rev: 1,
    exporter: "figtoblox-1.0.0",
    documentKey: figma.fileKey || figma.root.name || "local-figma",
    canvas: {
      w: Math.max(1, Math.round(target.width || 100)),
      h: Math.max(1, Math.round(target.height || 100)),
    },
    warnings: ctx.warnings,
    root: rootSpec,
  };

  if (artboard && artboard.absoluteBoundingBox && target.absoluteBoundingBox) {
    const relCenterX =
      target.absoluteBoundingBox.x - artboard.absoluteBoundingBox.x + target.width / 2;
    const relCenterY =
      target.absoluteBoundingBox.y - artboard.absoluteBoundingBox.y + target.height / 2;
    blueprint.screen = {
      w: Math.round(artboard.width),
      h: Math.round(artboard.height),
    };
    blueprint.place = {
      x: round2(relCenterX),
      y: round2(relCenterY),
    };
  }

  return {
    ok: true,
    blueprint,
    images: ctx.images,
    stats: {
      rootName: rootSpec.name,
      rootId: target.id,
      canvasW: blueprint.canvas.w,
      canvasH: blueprint.canvas.h,
      totalNodes,
      imageCount: Object.keys(ctx.images).length || ctx.imageCount,
      warningCount: ctx.warnings.length,
    },
  };
}

// Reconstruct a Roblox Studio capture inside Figma (Studio -> Figma)
async function buildFigmaFromStudioCapture(capture) {
  if (!capture || !capture.root) {
    throw new Error("Data capture Studio kosong.");
  }
  const vpW = capture.viewport?.w || 1920;
  const vpH = capture.viewport?.h || 1080;

  await figma.loadFontAsync({ family: "Inter", style: "Regular" });
  await figma.loadFontAsync({ family: "Inter", style: "Bold" });

  const artboard = figma.createFrame();
  artboard.name = `Studio_${capture.name || "Import"}`;
  artboard.resize(vpW, vpH);
  artboard.fills = [{ type: "SOLID", color: { r: 0.09, g: 0.09, b: 0.12 } }];

  async function buildCaptureNode(item, parentFrame, parentX, parentY) {
    const w = Math.max(1, item.w || 10);
    const h = Math.max(1, item.h || 10);
    const rx = (item.x || 0) - parentX;
    const ry = (item.y || 0) - parentY;

    const frame = figma.createFrame();
    frame.name = item.n || item.c || "GuiObject";
    frame.resize(w, h);
    frame.x = rx;
    frame.y = ry;
    frame.clipsContent = Boolean(item.clip);

    if (Array.isArray(item.bg)) {
      frame.fills = [
        {
          type: "SOLID",
          color: { r: item.bg[0] / 255, g: item.bg[1] / 255, b: item.bg[2] / 255 },
          opacity: item.ba ?? 1,
        },
      ];
    } else {
      frame.fills = [];
    }

    if (typeof item.cr === "number" && item.cr > 0) {
      frame.cornerRadius = item.cr;
    }

    if (item.st && Array.isArray(item.st.c)) {
      frame.strokes = [
        {
          type: "SOLID",
          color: { r: item.st.c[0] / 255, g: item.st.c[1] / 255, b: item.st.c[2] / 255 },
          opacity: item.st.a ?? 1,
        },
      ];
      frame.strokeWeight = Math.max(1, item.st.t || 1);
    }

    if (item.tx && item.tx.s) {
      const txt = figma.createText();
      txt.name = `${frame.name}_Text`;
      txt.fontName = {
        family: "Inter",
        style: item.tx.wt === "Bold" || item.tx.wt === "Heavy" ? "Bold" : "Regular",
      };
      txt.characters = String(item.tx.s);
      txt.fontSize = Math.max(8, Math.round(item.tx.rs || item.tx.sz || 14));
      if (Array.isArray(item.tx.c)) {
        txt.fills = [
          {
            type: "SOLID",
            color: {
              r: item.tx.c[0] / 255,
              g: item.tx.c[1] / 255,
              b: item.tx.c[2] / 255,
            },
            opacity: item.tx.a ?? 1,
          },
        ];
      }
      txt.resize(w, h);
      txt.x = 0;
      txt.y = 0;
      frame.appendChild(txt);
    }

    parentFrame.appendChild(frame);

    if (Array.isArray(item.k)) {
      for (const child of item.k) {
        await buildCaptureNode(child, frame, item.x || 0, item.y || 0);
      }
    }
  }

  if (capture.root.screen && Array.isArray(capture.root.k)) {
    for (const child of capture.root.k) {
      await buildCaptureNode(child, artboard, 0, 0);
    }
  } else {
    await buildCaptureNode(capture.root, artboard, 0, 0);
  }

  figma.currentPage.selection = [artboard];
  figma.viewport.scrollAndZoomIntoView([artboard]);
}

// Refresh preview whenever Figma selection changes
async function sendSelectionPreview(mode = "hybrid") {
  const res = await buildBlueprintFromSelection({
    mode,
    exportImages: false,
  });
  figma.ui.postMessage({
    type: "SELECTION_PREVIEW",
    ...res,
  });
}

figma.on("selectionchange", () => {
  sendSelectionPreview();
});

figma.ui.onmessage = async (msg) => {
  if (!msg || typeof msg !== "object") return;

  if (msg.type === "INIT" || msg.type === "REFRESH_PREVIEW") {
    await sendSelectionPreview(msg.mode || "hybrid");
  } else if (msg.type === "EXPORT_FOR_BRIDGE" || msg.type === "EXPORT_FOR_JSON") {
    const res = await buildBlueprintFromSelection({
      mode: msg.mode || "hybrid",
      exportImages: msg.type === "EXPORT_FOR_BRIDGE",
      exportScale: msg.exportScale || 2,
    });
    figma.ui.postMessage({
      type: msg.type === "EXPORT_FOR_BRIDGE" ? "BRIDGE_PAYLOAD_READY" : "JSON_PAYLOAD_READY",
      ...res,
    });
  } else if (msg.type === "SET_LAYER_OVERRIDE") {
    const node = figma.getNodeById(msg.nodeId);
    if (node) {
      node.setPluginData("figtoblox_override", msg.override || "auto");
      await sendSelectionPreview(msg.mode || "hybrid");
    }
  } else if (msg.type === "SELECT_NODE") {
    const node = figma.getNodeById(msg.nodeId);
    if (node && "x" in node) {
      figma.currentPage.selection = [node];
      figma.viewport.scrollAndZoomIntoView([node]);
    }
  } else if (msg.type === "BUILD_STUDIO_CAPTURE") {
    try {
      await buildFigmaFromStudioCapture(msg.capture);
      figma.ui.postMessage({ type: "STUDIO_CAPTURE_BUILT", ok: true });
    } catch (err) {
      figma.ui.postMessage({
        type: "STUDIO_CAPTURE_BUILT",
        ok: false,
        error: err.message || String(err),
      });
    }
  } else if (msg.type === "EXECUTE_FIGMA_CODE") {
    try {
      const wrapped = "(async function() {\n" + msg.code + "\n})()";
      const result = await eval(wrapped);
      let safeResult = result;
      try {
        safeResult = JSON.parse(JSON.stringify(result));
      } catch {
        safeResult = String(result);
      }
      figma.ui.postMessage({
        type: "EXECUTE_FIGMA_CODE_RESULT",
        reqId: msg.reqId,
        ok: true,
        result: safeResult,
      });
      await sendSelectionPreview(msg.mode || "hybrid");
    } catch (err) {
      figma.ui.postMessage({
        type: "EXECUTE_FIGMA_CODE_RESULT",
        reqId: msg.reqId,
        ok: false,
        error: err && err.message ? err.message : String(err),
      });
    }
  }
};
