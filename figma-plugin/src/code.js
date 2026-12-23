// ============================================================================
// FigtoBlox — Figma Exporter Plugin Core (runs in Figma Plugin Sandbox)
// Converts Figma Selection -> Normalized FigtoBlox/Framewisp Blueprint JSON
// + Exports PNG Artwork for Vector/Image/Baked Layers + Reconstructs Studio UI
// ============================================================================

figma.showUI(__html__, { width: 420, height: 640, themeColors: true });
let exportSizingMode = "scale";
let exportLayoutPolicy = "fit";
let exportBridgeEnabled = true;
let bridgeSettingTouched = false;
let bridgeSettingsWrite = Promise.resolve();
let exportSettingsWrite = Promise.resolve();
let layoutSettingsTouched = false;
const exporterSessionId='fs_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2)+Math.random().toString(36).slice(2);
function documentContext(){
  let localId=figma.root?.getPluginData?.('figtoblox_document_id');
  if(!figma.fileKey&&!localId){localId=Date.now().toString(36)+'_'+Math.random().toString(36).slice(2);figma.root?.setPluginData?.('figtoblox_document_id',localId);}
  return {sessionId:exporterSessionId,documentKey:figma.fileKey||(localId?'local:'+localId:figma.root.name),fileName:figma.root.name};
}
function verifyDocument(key){const c=documentContext();if(key&&key!==c.documentKey&&key!==c.fileName)throw Error('Figma document mismatch: '+c.documentKey);}
if(typeof setInterval==='function')setInterval(()=>figma.ui.postMessage({type:'BRIDGE_TICK'}),1500);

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
    exclude: overrideMode === "exclude",
    classOverride: ({frame:"Frame",canvas:"CanvasGroup",viewport:"ViewportFrame",textlabel:"TextLabel",imagebutton:"ImageButton",imagelabel:"ImageLabel",textbutton:"TextButton"})[overrideMode],
    gray: false,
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
    else if (tag === "exclude" || tag === "ignore") tags.exclude = true;
    else if (tag === "gray") tags.gray = true;
    else if (tag === "uilist") tags.isList = true;
    else if (tag === "uigrid") tags.isGrid = true;
    else if (["scrollingframe","scrollx","scrolly"].includes(tag)) {tags.isScroll=true;tags.scrollAxis=tag==='scrollx'?'X':'Y';}
    else if (tag === "imagebutton") {tags.isImage=true;tags.isButton=true;}
    else if (tag === "imagelabel") tags.isImage=true;
    else if (tag === "textbutton") tags.isButton=true;
    else if (tag === "viewportframe" || tag === "vpf") tags.classOverride="ViewportFrame";
    else if (tag === "canvasgroup" || tag === "canvas") tags.classOverride="CanvasGroup";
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

  if(overrideMode==='textlabel'){tags.isImage=false;tags.gray=false;}
  if(overrideMode==='imagebutton'){tags.isImage=true;tags.isButton=true;}
  if(overrideMode==='imagelabel')tags.isImage=true;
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
    for (const firstStroke of (isTextNode ? strokes.slice(0, 1) : strokes)) {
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

  modifiers.push(...ftbLayoutModifiers(node, tags));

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

// Figma clips a descendant export to its ancestors, including offscreen scroll rows.
// Isolate artwork on a temporary page-level clone; retain the source node and its ID.
async function exportArtworkPng(node,settings){
  if(typeof node.clone!=='function'||!figma.currentPage?.appendChild)return node.exportAsync(settings);
  const copy=node.clone();
  try{
    figma.currentPage.appendChild(copy);copy.rotation=0;copy.x=100000;copy.y=100000;copy.visible=true;
    if(settings.captureBounds&&copy.absoluteRenderBounds&&copy.absoluteBoundingBox){const r=copy.absoluteRenderBounds,b=copy.absoluteBoundingBox;Object.assign(settings.captureBounds,{x:r.x-b.x,y:r.y-b.y,w:r.width,h:r.height});}
    const options={...settings,useAbsoluteBounds:false};delete options.captureBounds;
    return await copy.exportAsync(options);
  }
  finally{copy.remove();}
}

// Convert a single Figma node (recursively) into a Blueprint node spec
async function convertBaseNode(node, parent, ctx, zIndexCounter) {
  const overrideMode = guideValue(node,ctx,'figtoblox_override') || "auto";
  const trialName=ctx.trial?.id===node.id && ctx.trial.key==='name' ? ctx.trial.value : node.name;
  const { displayName, tags } = parseLayerTags(trialName, overrideMode);
  if (FTBExportPolicy.layout(node,tags).scroll) tags.isScroll = true;
  if (overrideMode === "auto" && !tags.isButton && ((node.reactions || []).some(r=>r.trigger?.type==='ON_CLICK') || /(?:^|[ _-])(button|btn|claim|close|submit|confirm|cancel)(?:$|[ _-])/i.test(node.name))) tags.isButton = true;
  const geom = FTBExportPolicy.geometry(node);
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
    tags.isImage || tags.gray ||
    ftbRequiresGroupRaster(node) ||
    isVectorLikeNode(node) ||
    (Boolean(imgFill) && !(node.children || []).length) ||
    (node.type !== "TEXT" && ftbAppearance(node).length > 0 && !(node.children || []).length) ||
    (ctx.mode !== "editable" && childrenAllVectors);

  const attributes = {
    FigmaNodeId: node.id,
    FTB_SourceOverride: overrideMode,
    FTB_SourceType: node.type,
    ...tags.effects,
  };
  const motionData = node.getPluginData("figtoblox_motion");
  if (motionData) {
    try {
      const motions = FigtoBloxMotion.validateList(JSON.parse(motionData), node.id);
      ctx.motions = ctx.motions || [];
      ctx.motions.push(...motions);
      if (motions.length) {
        attributes.FTB_MotionOwned = true;
        for (const key of ["FigmaSpin", "FigmaFloat", "FigmaShiny", "FigmaGlint", "FigmaFlow", "FigmaDrift", "FigmaPulse", "FigmaPop", "FigmaGleam", "FigmaSmooth"]) delete attributes[key];
      }
    } catch (err) { ctx.warnings.push({code: "INVALID_MOTION", severity: "error", nodeId: node.id, detail: err.message}); }
  }
  const resourceData = node.getPluginData("figtoblox_resource");
  if (resourceData) {
    try { ctx.resources = ctx.resources || []; ctx.resources.push({nodeId: node.id, ...JSON.parse(resourceData)}); }
    catch { ctx.warnings.push({code: "INVALID_RESOURCE_METADATA", nodeId: node.id, detail: "Resource attribution is invalid."}); }
  }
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
  if (geom.anchor) properties.AnchorPoint=geom.anchor;
  properties.Constraints = {x: node.constraints?.horizontal || "MIN", y: node.constraints?.vertical || "MIN"};
  if (node.layoutSizingHorizontal === "FILL") properties.Constraints.x = "STRETCH";
  if (node.layoutSizingVertical === "FILL") properties.Constraints.y = "STRETCH";

  if (Math.abs(geom.rotation) > 0.01) {
    properties.Rotation = round2(geom.rotation);
  }

  // Case 1: Raster / Baked Image Node -> ImageLabel or ImageButton
  if (shouldBakeAsImage && (node.type !== "TEXT" || tags.isImage)) {
    const className = tags.isButton ? "ImageButton" : "ImageLabel";
    properties.BackgroundTransparency = 1;
    properties.ScaleType = "Fit";
    if (tags.isButton) properties.AutoButtonColor = false;

    const placeholderKey = `__FIGTOBLOX_IMG_${node.id.replace(/[^a-zA-Z0-9]/g, "_")}__`;
    properties.Image = placeholderKey;
    attributes.FTB_ExportDecision='artwork';
    const renderBounds=ftbRenderBounds(node);

    if (ctx.exportImages) {
      try {
        const pngBytes = await exportArtworkPng(node,{
          format: "PNG",
          constraint: { type: "SCALE", value: ctx.exportScale || 2 },
          captureBounds:renderBounds,
        });
        const hash = hashBytes(pngBytes);
        ctx.images[placeholderKey] = {
          nodeId: node.id,
          name: displayName,
          hash,
          tintMask: tags.gray,
          cleanEdges: true,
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
    if(tags.gray){const tint=solidFill?.color||getVisibleStrokes(node)[0]?.color;if(tint)properties.ImageColor3=rgb255(tint);}

    return ftbRasterHolder({
      name: displayName,
      className,
      properties,
      attributes,
      // Appearance is already in the PNG; duplicating strokes/shadows changes it.
      modifiers: ftbLayoutModifiers(node,tags).filter(m=>m.className==='UIFlexItem'),
    },node,renderBounds);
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
    // A fixed text box is not the glyph advance. Passing its width makes the
    // importer expand short labels to fill the box and clip vertically.
    // Zero also resets width metadata from earlier exports during Live Sync.
    attributes.FigmaTextW = 0;
    if (!rawText.includes("\n") && node.textAutoResize === "WIDTH_AND_HEIGHT") {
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
  let className = tags.classOverride || "Frame";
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
  if(className==='CanvasGroup')properties.GroupTransparency=round2(1-(node.opacity??1));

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
    const converted = await ftbConvertChildren(node, ctx);
    for (let i = 0; i < converted.length; i++) {
      const childSpec = converted[i];
      if (childSpec) {
        childSpec.properties.LayoutOrder = i + 1;
        childrenSpecs.push(childSpec);
        const cp = childSpec.properties.Position || { x: 0, y: 0 };
        const cs = childSpec.properties.Size || { w: 0, h: 0 };
        // Position is the anchor location. Figma transforms normally use a centered pivot.
        const anchor = childSpec.properties.AnchorPoint || [0, 0];
        const angle = (childSpec.properties.Rotation || 0) * Math.PI / 180;
        const cos = Math.abs(Math.cos(angle)), sin = Math.abs(Math.sin(angle));
        const centerX = cp.x + (0.5 - anchor[0]) * cs.w;
        const centerY = cp.y + (0.5 - anchor[1]) * cs.h;
        maxRight = Math.max(maxRight, centerX + (cos * cs.w + sin * cs.h) / 2);
        maxBottom = Math.max(maxBottom, centerY + (sin * cs.w + cos * cs.h) / 2);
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
  const layoutPolicy=options.layoutPolicy||exportLayoutPolicy;
  if (!["fit","design","constraints"].includes(layoutPolicy)) return {ok:false,error:"Unknown layout policy."};
  const sizingMode = options.sizingMode || exportSizingMode;
  if (sizingMode !== "scale" && sizingMode !== "offset") {
    return {ok: false, error: "Sizing mode harus scale atau offset."};
  }
  const selection = figma.currentPage.selection;
  if (!options.nodeId && (!selection || selection.length === 0)) {
    return {
      ok: false,
      error: "Pilih minimal satu Frame / Component / Group di kanvas Figma terlebih dahulu.",
    };
  }

  const target = options.nodeId ? await figma.getNodeByIdAsync(options.nodeId) : selection[0];
  if (!target || !("width" in target) || !("height" in target)) {
    return { ok: false, error: "Node tujuan tidak ditemukan atau bukan layer visual." };
  }
  const ctx = {
    trial: options.trial,
    sizingMode,
    layoutPolicy,
    mode: options.mode || "hybrid",
    exportImages: Boolean(options.exportImages),
    exportScale: Number(options.exportScale) || 2,
    images: {},
    motions: [],
    resources: [],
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
  if(!rootSpec)return {ok:false,error:"Selected root is excluded from export.",excludedNodeId:target.id};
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
    sizingMode,
    layoutPolicy,
    rev: 1,
    exporter: "figtoblox-1.2.0-reliability-motion",
    documentKey: documentContext().documentKey,
    canvas: {
      w: Math.max(1, Math.round(target.width || 100)),
      h: Math.max(1, Math.round(target.height || 100)),
    },
    warnings: ctx.warnings,
    root: rootSpec,
    motionVersion: 1,
    motions: ctx.motions,
    resources: ctx.resources,
  };
  if (ctx.motions.length > 128) return {ok: false, error: "Maksimal 128 motion per export."};
  const invalidMotion = ctx.warnings.find(w => w.code === "INVALID_MOTION");
  if (invalidMotion) return {ok: false, error: "Invalid motion on " + invalidMotion.nodeId + ": " + invalidMotion.detail};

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
      sizingMode,
      canvasW: blueprint.canvas.w,
      canvasH: blueprint.canvas.h,
      totalNodes,
      imageCount: Object.keys(ctx.images).length || ctx.imageCount,
      warningCount: ctx.warnings.length,
      motionCount: ctx.motions.length,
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
let exportMode = 'hybrid', selectionPreviewRevision = 0;
async function sendSelectionPreview(mode = exportMode) {
  exportMode = mode;
  const previewRevision = ++selectionPreviewRevision;
  const selected = figma.currentPage.selection[0];
  let res;
  try { res = await buildBlueprintFromSelection({
    mode,
    sizingMode: exportSizingMode,
    exportImages: false,
  }); } catch(error) { res = {ok:false,error:error.message || String(error)}; }
  if(previewRevision !== selectionPreviewRevision)return;
  if (res.ok && selected && selected.id === res.blueprint?.root?.attributes?.FigmaNodeId?.split('::')[0]) {
    try { res.checks = await guideChecks(selected,res.blueprint); }
    catch { res.checkError = 'Source checks incomplete. Reselect the frame and try again.'; }
  }
  if(previewRevision !== selectionPreviewRevision)return;
  figma.ui.postMessage({
    type: "SELECTION_PREVIEW",
    previewRevision,
    ...res,
  });
}

async function setNodeMotions(nodeId, motions) {
  const node = await figma.getNodeByIdAsync(nodeId);
  if (!node || !("width" in node)) throw new Error("Motion target tidak ditemukan.");
  const normalized = FigtoBloxMotion.validateList(motions, node.id);
  const override=node.getPluginData('figtoblox_override')||'auto';
  const inferred=override==='auto'&&((node.reactions||[]).some(r=>r.trigger?.type==='ON_CLICK')||/(?:^|[ _-])(button|btn|claim|close|submit|confirm|cancel)(?:$|[ _-])/i.test(node.name));
  if (normalized.some(m => ['buttonScale','buttonTilt'].includes(m.preset)) && !parseLayerTags(node.name, override).tags.isButton&&!inferred) {
    throw new Error("Button motion memerlukan layer _button atau override Button.");
  }
  if (normalized.some(m => m.preset === "flow") && !getVisibleFills(node).some(f => f.type === "GRADIENT_LINEAR")) throw new Error("Gradient flow memerlukan linear gradient pada layer.");
  if (normalized.some(m => m.preset === "drift") && !hasImageFill(node)) throw new Error("Drift memerlukan artwork/image fill.");
  if (normalized.some(m => ["slide", "float"].includes(m.preset)) && node.parent && ["HORIZONTAL", "VERTICAL"].includes(node.parent.layoutMode) && node.layoutPositioning !== "ABSOLUTE") {
    throw new Error("Gunakan inner content frame untuk position motion di dalam Auto Layout.");
  }
  node.setPluginData("figtoblox_motion", normalized.length ? JSON.stringify(normalized) : "");
  return normalized;
}

figma.on("selectionchange", () => {
  sendSelectionPreview();
});

figma.ui.onmessage = async (msg) => {
  if (!msg || typeof msg !== "object") return;
  if (msg.type === 'GUIDE_PLAN' || msg.type === 'GUIDE_APPLY') {
    const reply={type:'GUIDE_RESULT',id:msg.id,applied:msg.type==='GUIDE_APPLY'};
    try { reply.plan=await runStarter(msg,figma); }
    catch (error) { reply.error=String(error.message || error); }
    figma.ui.postMessage(reply);
    return;
  }

  if (msg.type === "INIT" || msg.type === "REFRESH_PREVIEW") {
    figma.ui.postMessage({type:'DOCUMENT_CONTEXT',...documentContext()});
    if (msg.type === "INIT") {
      try {
        const savedEnabled = await figma.clientStorage.getAsync('figtoblox_bridge_enabled:'+documentContext().documentKey);
        if(!bridgeSettingTouched){
          exportBridgeEnabled = savedEnabled !== false;
          figma.ui.postMessage({type:'BRIDGE_SETTINGS',enabled:exportBridgeEnabled});
        }
      } catch {
        if(!bridgeSettingTouched){
          exportBridgeEnabled=false;
          figma.ui.postMessage({type:'BRIDGE_SETTINGS',enabled:false,error:'Pengaturan tidak bisa dibaca. Bridge dimatikan; klik ON untuk mencoba lagi.'});
        }
      }
      try {
        const savedSizingMode = await figma.clientStorage.getAsync("figtoblox_sizing_mode");
        const savedPolicy = await figma.clientStorage.getAsync("figtoblox_layout_policy");
        if (!layoutSettingsTouched&&["fit","design","constraints"].includes(savedPolicy)) exportLayoutPolicy=savedPolicy;
        if (!layoutSettingsTouched&&(savedSizingMode === "scale" || savedSizingMode === "offset")) exportSizingMode = savedSizingMode;
      } catch { figma.ui.postMessage({type:'EXPORT_SETTING_ERROR',error:'Pengaturan layout tidak bisa dibaca; memakai Scale / Fit untuk panel ini.'}); }
      figma.ui.postMessage({type: "EXPORT_SETTINGS", sizingMode: exportSizingMode, layoutPolicy:exportLayoutPolicy});
    }
    await sendSelectionPreview(msg.type==='INIT'?exportMode:msg.mode || exportMode);
  } else if (msg.type === 'SET_BRIDGE_ENABLED') {
    if(typeof msg.enabled!=='boolean')return;
    bridgeSettingTouched=true;
    exportBridgeEnabled=msg.enabled;
    const key='figtoblox_bridge_enabled:'+documentContext().documentKey,value=exportBridgeEnabled;
    bridgeSettingsWrite=bridgeSettingsWrite.catch(()=>{}).then(()=>figma.clientStorage.setAsync(key,value));
    try{await bridgeSettingsWrite;figma.ui.postMessage({type:'BRIDGE_SETTING_SAVED',requestId:msg.requestId,enabled:value});}catch{figma.ui.postMessage({type:'BRIDGE_SETTING_ERROR',requestId:msg.requestId,error:'Pengaturan Bridge belum tersimpan. Toggle tetap berlaku untuk panel ini; coba lagi sebelum menutup plugin.'});}
  } else if (msg.type === "SET_SIZING_MODE") {
    if (msg.sizingMode !== "scale" && msg.sizingMode !== "offset") return;
    layoutSettingsTouched=true;
    exportSizingMode = msg.sizingMode;
    if (["fit","design","constraints"].includes(msg.layoutPolicy)) exportLayoutPolicy=msg.layoutPolicy;
    const mode=exportSizingMode,policy=exportLayoutPolicy;
    const preview=sendSelectionPreview(msg.mode || exportMode);
    exportSettingsWrite=exportSettingsWrite.catch(()=>{}).then(async()=>{await figma.clientStorage.setAsync('figtoblox_sizing_mode',mode);await figma.clientStorage.setAsync('figtoblox_layout_policy',policy);});
    await preview;
    try{await exportSettingsWrite;}catch{figma.ui.postMessage({type:'EXPORT_SETTING_ERROR',error:'Pengaturan layout belum tersimpan; pilihan panel tetap berlaku.'});}
  } else if (msg.type === "MOTION_PREVIEW" || msg.type === "SET_NODE_MOTIONS" || msg.type === "SET_MOTION_RECIPE" || msg.type === "IMPORT_RESOURCE") {
    const motionSelectionRevision=selectionPreviewRevision;
    try {
      const root = await figma.getNodeByIdAsync(msg.rootId);
      if (!root || !figma.currentPage.selection.includes(root)) throw new Error("Selection berubah. Pilih frame tujuan lalu refresh preview.");
      const target = msg.nodeId ? await figma.getNodeByIdAsync(msg.nodeId) : root;
      let parent = target;
      while (parent && parent !== root) parent = parent.parent;
      if (!parent) throw new Error("Target bukan bagian dari frame preview.");
      if(!figma.currentPage.selection.includes(root))throw Error('Selection berubah; operasi motion dibatalkan.');
      if (msg.type === "SET_NODE_MOTIONS") await setNodeMotions(target.id, msg.motions);
      if (msg.type === 'SET_MOTION_RECIPE') {
        const before=await buildBlueprintFromSelection({nodeId:root.id,mode:msg.mode||exportMode,exportImages:false});
        if(!before.ok)throw Error(before.error);
        let targetSpec;
        const find=n=>{if(n.attributes?.FigmaNodeId===target.id)targetSpec=n;for(const child of n.children||[])find(child);};find(before.blueprint.root);
        if(!targetSpec)throw Error('Target tidak tersedia sebagai layer terpisah; periksa mode artwork.');
        const next=FigtoBloxMotion.recipe(msg.recipe,targetSpec,before.blueprint.motions||[]);
        const changed=new Set([...next,...before.blueprint.motions].map(m=>m.targetNodeId)),rollback=[];
        try {
          for(const id of changed){const n=await figma.getNodeByIdAsync(id);if(!n)throw Error('Layer recipe tidak ditemukan: '+id);rollback.push([n,n.getPluginData('figtoblox_motion')]);await setNodeMotions(id,next.filter(m=>m.targetNodeId===id));}
        } catch(error){for(const [n,value]of rollback)n.setPluginData('figtoblox_motion',value);throw error;}
      }
      if (msg.type === "IMPORT_RESOURCE") {
        if (!("appendChild" in target)) throw new Error("Pilih Frame/Group untuk menambahkan artwork.");
        if (typeof msg.base64 !== "string" || msg.base64.length > 14000000) throw new Error("PNG/JPG maksimal 10 MB.");
        const image = figma.createImage(figma.base64Decode(msg.base64));
        const rect = figma.createRectangle(); rect.name = String(msg.name || "Resource artwork").slice(0, 100);
        const ratio = Math.min(1, (target.width || 512) / (msg.width || 128), (target.height || 512) / (msg.height || 128));
        target.appendChild(rect); rect.resize(Math.max(1, (msg.width || 128) * ratio), Math.max(1, (msg.height || 128) * ratio));
        rect.x = 0; rect.y = 0; rect.fills = [{type: "IMAGE", imageHash: image.hash, scaleMode: "FIT"}];
        rect.setPluginData("figtoblox_resource", JSON.stringify({sourceUrl: String(msg.sourceUrl || "").slice(0, 2048), creator: String(msg.creator || "").slice(0, 200), usageNote: String(msg.usageNote || "").slice(0, 1000), fileName: String(msg.name || "").slice(0, 200)}));
      }
      const result = await buildBlueprintFromSelection({nodeId: root.id, mode:msg.mode||exportMode, sizingMode: msg.sizingMode || exportSizingMode, layoutPolicy:msg.layoutPolicy||exportLayoutPolicy, exportImages: true, exportScale: 1});
      if(motionSelectionRevision!==selectionPreviewRevision||!figma.currentPage.selection.includes(root))return;
      figma.ui.postMessage({type: "MOTION_SCENE", ...result});
      await sendSelectionPreview(msg.mode || exportMode);
    } catch (err) { figma.ui.postMessage({type: "MOTION_ERROR", error: err.message || String(err)}); }
  } else if (msg.type === "OPEN_RESOURCE_LIBRARY") {
    figma.openExternal("https://ui-resources.com/");
  } else if (msg.type === "EXPORT_FOR_BRIDGE" || msg.type === "EXPORT_FOR_JSON" || msg.type === "EXPORT_HANDOFF") {
    const source = msg.type === "EXPORT_HANDOFF" && msg.advanced && figma.currentPage.selection[0];
    const res = await buildBlueprintFromSelection({
      mode: msg.mode || "hybrid",
      sizingMode: msg.sizingMode || exportSizingMode,
      layoutPolicy: msg.layoutPolicy || exportLayoutPolicy,
      exportImages: msg.type !== "EXPORT_FOR_JSON",
      exportScale: msg.exportScale || 2,
    });
    if (source && res.ok) {
      try {
        if (source.id !== res.stats.rootId) throw Error("Select one export root and retry.");
        res.advanced = await FTBAdvanced.collect(source, res.blueprint, msg.advanced, figma.variables);
        if (figma.currentPage.selection.length !== 1 || figma.currentPage.selection[0].id !== source.id)
          throw Error("Selection changed. Retry ZIP export.");
      } catch (err) {
        figma.ui.postMessage({type:"HANDOFF_PAYLOAD_READY", bridgeGeneration:msg.bridgeGeneration, ok:false, error:String(err)});
        return;
      }
    }
    figma.ui.postMessage({
      type: msg.type === "EXPORT_HANDOFF" ? "HANDOFF_PAYLOAD_READY" : msg.type === "EXPORT_FOR_BRIDGE" ? "BRIDGE_PAYLOAD_READY" : "JSON_PAYLOAD_READY",
      bridgeGeneration:msg.bridgeGeneration,
      ...res,
    });
  } else if (msg.type==='GUIDE_FIX_PLAN'||msg.type==='GUIDE_FIX_APPLY') {
    const reply={type:'GUIDE_FIX_RESULT',id:msg.id,applied:msg.type==='GUIDE_FIX_APPLY'};
    try { reply.summary=await guideFix(msg); }
    catch(error){ reply.error=String(error.message || error); }
    figma.ui.postMessage(reply);
    if(reply.applied&&!reply.error)await sendSelectionPreview();
  } else if (msg.type === "SELECT_NODE") {
    const node = await figma.getNodeByIdAsync(msg.nodeId);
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
  } else if (msg.type === "EXPORT_NODE_FOR_MCP") {
    try {
      if(!exportBridgeEnabled)throw Error('Figma Bridge is OFF. Turn it ON in the plugin panel.');
      verifyDocument(msg.documentKey);
      if(msg.sessionId&&msg.sessionId!==exporterSessionId)throw Error('Figma session mismatch');
      if (msg.options?.action === "setMotion") await setNodeMotions(msg.options.nodeId, msg.options.motions);
      const result = await buildBlueprintFromSelection(msg.options || {});
      figma.ui.postMessage({type: "EXECUTE_FIGMA_CODE_RESULT", reqId: msg.reqId, ok: result.ok, result, error: result.error});
    } catch (err) {
      figma.ui.postMessage({type: "EXECUTE_FIGMA_CODE_RESULT", reqId: msg.reqId, ok: false, error: err.message || String(err)});
    }
  } else if (msg.type === "EXECUTE_FIGMA_CODE") {
    try {
      if(!exportBridgeEnabled)throw Error('Figma Bridge is OFF. Turn it ON in the plugin panel.');
      verifyDocument(msg.documentKey);
      if(msg.sessionId&&msg.sessionId!==exporterSessionId)throw Error('Figma session mismatch');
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
      await sendSelectionPreview(msg.mode || exportMode);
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
