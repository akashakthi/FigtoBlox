import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { FigmaSessions } from "./figma-sessions.mjs";
import { processArtwork } from "./artwork.mjs";
import { makeHandoff, checkVersions } from "./handoff.mjs";
import Review from '../shared/review-core.cjs';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, "..");
// Installed package metadata only. The bridge cannot attest to AI host discovery.
function installedVersion(name) {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT_DIR, name, 'package.json'), 'utf8')).version;
  } catch { return null; }
}
const panelRuntime = {
  node: process.versions.node,
  connector: installedVersion('mcp-server'),
  dependencies: Object.fromEntries(['bridge-local/node_modules/pngjs','bridge-local/node_modules/fflate',
    'mcp-server/node_modules/ajv','mcp-server/node_modules/@modelcontextprotocol/sdk']
    .map(name => [name.split('/').pop(), installedVersion(name)]))
};
const DATA_DIR = process.env.FIGTOBLOX_DATA_DIR || path.join(__dirname, "data");
const CACHE_DIR = process.env.FIGTOBLOX_CACHE_DIR || path.join(__dirname, "cache");
const IMAGES_DIR = path.join(DATA_DIR, "images");
const EXPORTS_DIR = path.join(DATA_DIR, "exports");
const CACHE_FILE = path.join(CACHE_DIR, "image-cache.json");

for (const dir of [DATA_DIR, CACHE_DIR, IMAGES_DIR, EXPORTS_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

// ---------------------------------------------------------------------------
// Environment & Configuration Loader
// ---------------------------------------------------------------------------
function parseEnvFile(filePath) {
  const out = {};
  if (!fs.existsSync(filePath)) return out;
  const content = fs.readFileSync(filePath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    const val = line.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    out[key] = val;
  }
  return out;
}

const ENV_PATH = path.join(ROOT_DIR, ".env");
let envConfig = {
  PORT: "8790",
  ROBLOX_API_KEY: "",
  ROBLOX_CREATOR_TYPE: "User",
  ROBLOX_CREATOR_ID: "",
  ...parseEnvFile(ENV_PATH),
  ...parseEnvFile(path.join(__dirname, ".env")),
};
for (const key of Object.keys(envConfig)) {
  if (process.env[key] !== undefined) envConfig[key] = process.env[key];
}

function saveEnvConfig(updates) {
  envConfig = { ...envConfig, ...updates };
  const lines = [
    "# FigtoBlox Local Bridge Configuration",
    `PORT=${envConfig.PORT || "8790"}`,
    `ROBLOX_API_KEY=${envConfig.ROBLOX_API_KEY || ""}`,
    `ROBLOX_CREATOR_TYPE=${envConfig.ROBLOX_CREATOR_TYPE || "User"}`,
    `ROBLOX_CREATOR_ID=${envConfig.ROBLOX_CREATOR_ID || ""}`,
    "",
  ];
  fs.writeFileSync(ENV_PATH, lines.join("\n"), "utf8");
}

// ---------------------------------------------------------------------------
// Persistent Image Upload Cache (SHA-256 -> rbxassetid://<DecalId>)
// ---------------------------------------------------------------------------
let imageCache = {};
if (fs.existsSync(CACHE_FILE)) {
  try {
    imageCache = JSON.parse(fs.readFileSync(CACHE_FILE, "utf8"));
  } catch {
    imageCache = {};
  }
}

function saveImageCache() {
  fs.writeFileSync(CACHE_FILE, JSON.stringify(imageCache, null, 2), "utf8");
}

// ---------------------------------------------------------------------------
// In-Memory & Disk Blueprint Store + Live Sync Queue
// ---------------------------------------------------------------------------
const blueprintsByCode = new Map(); // code (e.g. "SHOP01") -> { code, rev, seq, transferId, blueprint, updatedAt }
const blueprintsByTransfer = new Map(); // transferId ("lt_<48hex>") -> same entry
// A bridge reload must not leave a still-open Studio ignoring every new low sequence.
let globalLiveSeq = Date.now();
const liveQueue = []; // [{ seq, rev, transferId, name, status, updatedAt }]
const studioReceivers = new Map(); // receiverId -> { lastSeen, active, liveSync, autoSync }

// Studio -> Figma capture state
const studioUploads = new Map(); // uploadId -> { name, chunks: [] }
let studioUpSeq = 0;
let latestStudioCapture = null; // { seq, state, payload, error, createdAt }

// Live Figma Plugin API script execution queue (via FigtoBlox plugin UI)
let figmaExecSeq = 0;
const figmaSessions = new FigmaSessions();


function makeTransferId(seed) {
  const hex = crypto.createHash("sha256").update(String(seed)).digest("hex").slice(0, 48);
  return `lt_${hex}`; // Exact 51 chars matching ^lt_[0-9a-f]+$
}

function makeShortCode(seed) {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const hash = crypto.createHash("md5").update(String(seed)).digest();
  let out = "";
  for (let i = 0; i < 6; i++) {
    out += chars[hash[i] % chars.length];
  }
  return out;
}

function registerBlueprint(bp, options = {}) {
  const rootId = bp?.root?.attributes?.FigmaNodeId || bp?.root?.name || "Root";
  const docKey = bp?.documentKey || "local";
  const identitySeed = `${docKey}:${rootId}`;
  const code = (options.code || bp.code || makeShortCode(identitySeed)).toUpperCase();
  if (!/^[A-Z0-9_-]{1,64}$/.test(code)) throw new Error("Invalid blueprint code");
  const transferId = options.transferId || bp.transferId || makeTransferId(identitySeed);

  const prev = blueprintsByCode.get(code) || blueprintsByTransfer.get(transferId);
  const rev = prev ? prev.rev + 1 : Number(bp.rev) || 1;
  globalLiveSeq += 1;
  const seq = globalLiveSeq;

  const storedBp = {
    ...bp,
    format: "framewisp-blueprint",
    exporter: bp.exporter || "figtoblox-1.0.0",
    code,
    transferId,
    rev,
    seq,
  };

  const entry = {
    code,
    transferId,
    rev,
    seq,
    name: bp?.root?.name || code,
    blueprint: storedBp,
    updatedAt: new Date().toISOString(),
  };

  blueprintsByCode.set(code, entry);
  blueprintsByTransfer.set(transferId, entry);

  // Save to disk under bridge-local/data/exports/<code>/blueprint.json
  const exportDir = path.join(EXPORTS_DIR, code);
  fs.mkdirSync(exportDir, { recursive: true });
  fs.writeFileSync(path.join(exportDir, "blueprint.json"), JSON.stringify(storedBp, null, 2), "utf8");

  if (options.enqueueLive !== false) {
    // Supersede older un-acknowledged items for the same transferId
    for (let i = liveQueue.length - 1; i >= 0; i--) {
      if (liveQueue[i].transferId === transferId && liveQueue[i].status === "pending") {
        liveQueue[i].status = "superseded";
      }
    }
    liveQueue.push({
      seq,
      rev,
      transferId,
      code,
      name: entry.name,
      status: "pending",
      receiverId: options.receiverId || null,
      updatedAt: entry.updatedAt,
    });
    if (liveQueue.length > 500) liveQueue.splice(0, liveQueue.length - 500);
  }

  return entry;
}

// Preload fixture sample_shop_modal.json so SHOP01 works immediately on startup
const sampleFixturePath = path.join(ROOT_DIR, "fixtures", "sample_shop_modal.json");
if (fs.existsSync(sampleFixturePath)) {
  try {
    const sampleBp = JSON.parse(fs.readFileSync(sampleFixturePath, "utf8"));
    registerBlueprint(sampleBp, { code: "SHOP01", enqueueLive: false });
  } catch (err) {
    console.warn("[FigtoBlox Bridge] Could not load sample fixture:", err.message);
  }
}

// ---------------------------------------------------------------------------
// Roblox Open Cloud Asset Uploader (PNG -> Decal Asset ID)
// ---------------------------------------------------------------------------
async function uploadPngToRobloxOpenCloud(pngBuffer, displayName, sha256Hash) {
  const apiKey = (envConfig.ROBLOX_API_KEY || "").trim();
  const creatorType = (envConfig.ROBLOX_CREATOR_TYPE || "User").trim();
  const creatorId = (envConfig.ROBLOX_CREATOR_ID || "").trim();

  if (!apiKey || !creatorId) {
    return {
      ok: false,
      reason: "missing_credentials",
      detail: "ROBLOX_API_KEY atau ROBLOX_CREATOR_ID belum diisi di Local Bridge.",
    };
  }

  const cacheKey = `${creatorType}:${creatorId}:${sha256Hash}`;
  if (imageCache[cacheKey]) {
    return {
      ok: true,
      cached: true,
      assetId: imageCache[cacheKey],
      rbxAssetUri: `rbxassetid://${imageCache[cacheKey]}`,
    };
  }

  const creationContext =
    creatorType.toLowerCase() === "group"
      ? { creator: { groupId: String(creatorId) } }
      : { creator: { userId: String(creatorId) } };

  const safeName = String(displayName || "FigtoBlox_Image")
    .replace(/[^A-Za-z0-9 _-]/g, "")
    .trim()
    .slice(0, 45) || "FigtoBlox_Image";

  const requestMetadata = {
    assetType: "Decal",
    displayName: safeName,
    description: "Uploaded by FigtoBlox private UI bridge",
    creationContext,
  };

  const form = new FormData();
  form.append("request", JSON.stringify(requestMetadata));
  form.append("fileContent", new Blob([pngBuffer], { type: "image/png" }), `${safeName}.png`);

  let res;
  try {
    res = await fetch("https://apis.roblox.com/assets/v1/assets", {
      method: "POST",
      headers: {
        "x-api-key": apiKey,
      },
      body: form,
    });
  } catch (err) {
    return { ok: false, reason: "network_error", detail: err.message };
  }

  const bodyText = await res.text();
  let data = {};
  try {
    data = JSON.parse(bodyText);
  } catch {
    data = { raw: bodyText };
  }

  if (!res.ok) {
    return {
      ok: false,
      reason: `http_${res.status}`,
      detail: data.message || bodyText.slice(0, 240),
    };
  }

  // Open Cloud returns an Operation object; either already done or needs polling
  let assetId = data?.response?.assetId;
  const opPath = data?.path || (data?.operationId ? `operations/${data.operationId}` : null);

  if (!assetId && opPath) {
    const opUrl = opPath.startsWith("http")
      ? opPath
      : `https://apis.roblox.com/assets/v1/${opPath.replace(/^\/+/, "")}`;

    for (let attempt = 0; attempt < 15; attempt++) {
      await new Promise((r) => setTimeout(r, 1500));
      try {
        const pollRes = await fetch(opUrl, {
          method: "GET",
          headers: { "x-api-key": apiKey },
        });
        if (pollRes.ok) {
          const pollData = await pollRes.json();
          if (pollData?.done && pollData?.response?.assetId) {
            assetId = pollData.response.assetId;
            break;
          }
          if (pollData?.error) {
            return {
              ok: false,
              reason: "operation_error",
              detail: pollData.error.message || JSON.stringify(pollData.error),
            };
          }
        }
      } catch {
        // Ignore transient poll error
      }
    }
  }

  if (!assetId) {
    return {
      ok: false,
      reason: "timeout_or_no_asset_id",
      detail: "Operasi upload Roblox belum mengembalikan assetId.",
    };
  }

  imageCache[cacheKey] = String(assetId);
  saveImageCache();

  return {
    ok: true,
    cached: false,
    assetId: String(assetId),
    rbxAssetUri: `rbxassetid://${assetId}`,
  };
}

// Helper to recursively replace image placeholders in blueprint tree
function injectResolvedImages(node, imageMap) {
  if (!node || typeof node !== "object") return;
  if (node.properties && typeof node.properties.Image === "string") {
    const key = node.properties.Image;
    if (imageMap[key]) {
      node.properties.Image = imageMap[key];
    }
  }
  if (Array.isArray(node.children)) {
    for (const child of node.children) {
      injectResolvedImages(child, imageMap);
    }
  }
}

// ---------------------------------------------------------------------------
// HTTP Server Utilities
// ---------------------------------------------------------------------------
function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, x-live-token",
    "Access-Control-Allow-Private-Network": "true",
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 50 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (err) {
        reject(new Error("Invalid JSON body"));
      }
    });
    req.on("error", reject);
  });
}

// ---------------------------------------------------------------------------
// Request Router
// ---------------------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type, Authorization, x-live-token",
      "Access-Control-Allow-Private-Network": "true",
    });
    return res.end();
  }

  const parsedUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost:8790"}`);
  const pathname = parsedUrl.pathname;

  try {
    // Project fixture artwork only; never expose arbitrary paths or configuration.
    const achievementAsset=pathname.match(/^\/assets\/achievement\/(medal-v1|icons-v1|book-frame-v1|backdrop-v1)\.png$/);
    if(req.method==='GET'&&achievementAsset){
      const asset=path.join(ROOT_DIR,'fixtures','achievement','generated',achievementAsset[1]+'.png');
      if(!fs.existsSync(asset))return sendJson(res,404,{error:'asset_not_found'});
      res.writeHead(200,{'Content-Type':'image/png','Access-Control-Allow-Origin':'*','Cache-Control':'public, max-age=3600'});return res.end(fs.readFileSync(asset));
    }
    // 1. Health & Bridge Status (for Figma Plugin UI & CLI)
    if (req.method === "GET" && pathname === "/api/mcp/status") {
      const now = Date.now();
      return sendJson(res, 200, {
        ok: true, service: "figtoblox-bridge-local", mcpProtocol: 1,
        openCloudConfigured: Boolean(envConfig.ROBLOX_API_KEY && envConfig.ROBLOX_CREATOR_ID),
        figmaRequestPending: figmaSessions.requests.size > 0,
        figmaDocuments: figmaSessions.list(),
        receivers: Array.from(studioReceivers, ([receiverId, rec]) => ({
          receiverId, active: rec.active, liveSync: rec.liveSync, autoSync: rec.autoSync,
          online: now - rec.lastSeen < 15000,
          ready: now - rec.lastSeen < 15000 && rec.active && rec.liveSync && rec.autoSync,
        })),
        exports: Array.from(blueprintsByCode.values(), ({code, name, rev, seq, transferId}) => ({code, name, rev, seq, transferId})),
      });
    }
    const receiptMatch = pathname.match(/^\/api\/mcp\/transfers\/(lt_[0-9a-f]{48})$/);
    if (req.method === "GET" && receiptMatch) {
      const seq = Number(parsedUrl.searchParams.get("seq"));
      const item = liveQueue.find(item => item.transferId === receiptMatch[1] && item.seq === seq);
      if (!item) return sendJson(res, 404, {ok: false, error: "transfer_receipt_not_found"});
      return sendJson(res, 200, {ok: true, ...item});
    }
    if (req.method === "GET" && (pathname === "/" || pathname === "/health" || pathname === "/api/status")) {
      const now = Date.now();
      let activeStudioCount = 0;
      for (const [, rec] of studioReceivers) {
        if (now - rec.lastSeen < 15000 && rec.active) activeStudioCount++;
      }
      return sendJson(res, 200, {
        ok: true,
        service: "figtoblox-bridge-local",
        version: "1.2.0",
        capabilities: {exportReview:true,documentConnection:true},
        openCloudConfigured: Boolean(envConfig.ROBLOX_API_KEY && envConfig.ROBLOX_CREATOR_ID),
        creatorType: envConfig.ROBLOX_CREATOR_TYPE || "User",
        creatorId: envConfig.ROBLOX_CREATOR_ID || "",
        apiKeyMasked: envConfig.ROBLOX_API_KEY
          ? `${envConfig.ROBLOX_API_KEY.slice(0, 6)}...${envConfig.ROBLOX_API_KEY.slice(-4)}`
          : "",
        activeStudioCount,
        cachedImagesCount: Object.keys(imageCache).length,
        pendingFigmaExec: figmaSessions.online().length ? null : figmaSessions.peek('legacy'),
        exports: Array.from(blueprintsByCode.values()).map((e) => ({
          code: e.code,
          transferId: e.transferId,
          name: e.name,
          rev: e.rev,
          updatedAt: e.updatedAt,
        })),
      });
    }

    // 2. Update Open Cloud Config from Figma Plugin UI
    if (req.method === "POST" && pathname === "/api/config") {
      const body = await readJsonBody(req);
      const updates = {};
      if (typeof body.apiKey === "string" && body.apiKey.trim() !== "") {
        updates.ROBLOX_API_KEY = body.apiKey.trim();
      }
      if (typeof body.creatorType === "string" && ["User", "Group"].includes(body.creatorType)) {
        updates.ROBLOX_CREATOR_TYPE = body.creatorType;
      }
      if (typeof body.creatorId === "string") {
        updates.ROBLOX_CREATOR_ID = body.creatorId.trim();
      }
      saveEnvConfig(updates);
      return sendJson(res, 200, {
        ok: true,
        openCloudConfigured: Boolean(envConfig.ROBLOX_API_KEY && envConfig.ROBLOX_CREATOR_ID),
        creatorType: envConfig.ROBLOX_CREATOR_TYPE,
        creatorId: envConfig.ROBLOX_CREATOR_ID,
      });
    }

    if(req.method === "POST" && pathname === "/api/handoff") {
      const body=await readJsonBody(req);
      if(!body.blueprint?.root||!body.blueprint?.canvas)return sendJson(res,400,{error:"Blueprint required"});
      let bytes;
      try { bytes=makeHandoff(body.blueprint,body.images,body.advanced); }
      catch(error){return sendJson(res,400,{error:error.message});}
      if(body.advanced){
        res.setHeader("X-FigtoBlox-Advanced","1");
        res.setHeader("Access-Control-Expose-Headers","X-FigtoBlox-Advanced");
      }
      res.writeHead(200,{"Content-Type":"application/zip","Content-Disposition":"attachment; filename=FigtoBlox-handoff.zip"});res.end(Buffer.from(bytes));return;
    }
    // Read-only source review: no uploads, queues or Studio changes.
    if(req.method==='POST'&&pathname==='/api/export/preview'){
      const {blueprint}=await readJsonBody(req);
      try{
        if(!blueprint?.canvas||!blueprint?.documentKey)throw Error('Review needs canvas and document identity');
        checkVersions(blueprint);
        Review.index(blueprint);
        const rootId=blueprint.root.attributes.FigmaNodeId;
        const previous=[...blueprintsByTransfer.values()].filter(e=>e.blueprint.documentKey===blueprint.documentKey&&e.blueprint.root?.attributes?.FigmaNodeId===rootId).sort((a,b)=>b.seq-a.seq)[0];
        const receipt=previous&&liveQueue.find(item=>item.transferId===previous.transferId&&item.seq===previous.seq);
        return sendJson(res,200,{ok:true,diff:Review.diff(previous?.blueprint,blueprint),previous:previous?{code:previous.code,rev:previous.rev,status:receipt?.status||'stored'}:null});
      }catch(error){return sendJson(res,400,{ok:false,error:error.message});}
    }
    // 3. Receive Export from Figma Plugin (Blueprint + Optional Base64 Images)
    if (req.method === "POST" && pathname === "/api/export") {
      const body = await readJsonBody(req);
      if (body.code !== undefined && (typeof body.code !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(body.code))) {
        return sendJson(res, 400, {error: "Invalid export code"});
      }
      if (body.receiverId) {
        const receiver = studioReceivers.get(body.receiverId);
        if (!receiver || Date.now() - receiver.lastSeen >= 15000 || !receiver.active || !receiver.liveSync || !receiver.autoSync) {
          return sendJson(res, 409, {error: "studio_receiver_not_ready"});
        }
      }
      const bp = body.blueprint;
      if (!bp || typeof bp !== "object" || !bp.root || !bp.canvas) {
        return sendJson(res, 400, { error: "Blueprint tidak valid (root/canvas wajib ada)." });
      }

      try {checkVersions(bp);} catch(error){return sendJson(res,400,{error:error.message});}
      bp.warnings = Array.isArray(bp.warnings) ? bp.warnings : [];
      const images = body.images && typeof body.images === "object" ? body.images : {};
      const resolvedMap = {};
      const imageResults = [];

      for (const [placeholderKey, imgItem] of Object.entries(images)) {
        if (!imgItem || typeof imgItem.base64 !== "string") continue;
        let buf = Buffer.from(imgItem.base64, "base64");
        if(imgItem.cleanEdges || imgItem.tintMask)buf=processArtwork(buf,imgItem).bytes;
        const hash = crypto.createHash("sha256").update(buf).digest("hex");
        const localPngPath = path.join(IMAGES_DIR, `${hash}.png`);
        if (!fs.existsSync(localPngPath)) {
          fs.writeFileSync(localPngPath, buf);
        }

        if (body.uploadImages !== false && envConfig.ROBLOX_API_KEY && envConfig.ROBLOX_CREATOR_ID) {
          const uploadRes = await uploadPngToRobloxOpenCloud(buf, imgItem.name || placeholderKey, hash);
          if (uploadRes.ok) {
            resolvedMap[placeholderKey] = uploadRes.rbxAssetUri;
            imageResults.push({
              key: placeholderKey,
              name: imgItem.name,
              status: uploadRes.cached ? "cached" : "uploaded",
              assetId: uploadRes.assetId,
              uri: uploadRes.rbxAssetUri,
              localPath: localPngPath,
            });
          } else {
            resolvedMap[placeholderKey] = "";
            bp.warnings.push({
              code: "IMAGE_UPLOAD_FAILED",
              detail: `Gagal upload gambar '${imgItem.name || placeholderKey}': ${uploadRes.detail} (PNG disimpan di ${localPngPath})`,
            });
            imageResults.push({
              key: placeholderKey,
              name: imgItem.name,
              status: "failed",
              detail: uploadRes.detail,
              localPath: localPngPath,
            });
          }
        } else {
          resolvedMap[placeholderKey] = imgItem.manualAssetId || "";
          if (!imgItem.manualAssetId) {
            bp.warnings.push({
              code: "IMAGE_LOCAL_SAVED",
              detail: `Gambar '${imgItem.name || placeholderKey}' disimpan di ${localPngPath} (Isi Open Cloud API Key untuk auto-upload).`,
            });
          }
          imageResults.push({
            key: placeholderKey,
            name: imgItem.name,
            status: "saved_local",
            localPath: localPngPath,
          });
        }
      }

      if (Object.keys(resolvedMap).length > 0) {
        injectResolvedImages(bp.root, resolvedMap);
      }

      const entry = registerBlueprint(bp, {
        code: body.code,
        enqueueLive: body.live !== false,
        receiverId: body.receiverId,
      });

      // Save manifest of images for this export
      if (imageResults.length > 0) {
        const exportDir = path.join(EXPORTS_DIR, entry.code);
        fs.writeFileSync(
          path.join(exportDir, "images-manifest.json"),
          JSON.stringify(imageResults, null, 2),
          "utf8"
        );
      }

      console.log(
        `[FigtoBlox Bridge] Exported '${entry.name}' -> Code: ${entry.code} (rev ${entry.rev}, images: ${imageResults.length})`
      );

      return sendJson(res, 200, {
        ok: true,
        code: entry.code,
        transferId: entry.transferId,
        rev: entry.rev,
        seq: entry.seq,
        images: imageResults,
        blueprint: entry.blueprint,
      });
    }

    // 4. Studio Importer: GET /import/:code/version
    const verMatch = pathname.match(/^\/import\/([^/]+)\/version$/);
    if (req.method === "GET" && verMatch) {
      const code = decodeURIComponent(verMatch[1]).toUpperCase();
      const entry = blueprintsByCode.get(code);
      if (!entry) return sendJson(res, 404, { error: `Kode '${code}' tidak ditemukan di Local Bridge.` });
      return sendJson(res, 200, { rev: entry.rev, pollMs: 2000 });
    }

    // 5. Studio Importer: POST /import/:code/diag
    const diagMatch = pathname.match(/^\/import\/([^/]+)\/diag$/);
    if (req.method === "POST" && diagMatch) {
      const code = decodeURIComponent(diagMatch[1]).toUpperCase();
      const diagBody = await readJsonBody(req);
      const exportDir = path.join(EXPORTS_DIR, code);
      if (fs.existsSync(exportDir)) {
        fs.writeFileSync(path.join(exportDir, "studio-diag.json"), JSON.stringify(diagBody, null, 2), "utf8");
      }
      return sendJson(res, 200, { ok: true });
    }

    // 6. Studio Importer: GET /import/:code
    const impMatch = pathname.match(/^\/import\/([^/]+)$/);
    if (req.method === "GET" && impMatch) {
      const rawKey = decodeURIComponent(impMatch[1]);
      const entry = blueprintsByCode.get(rawKey.toUpperCase()) || blueprintsByTransfer.get(rawKey);
      if (!entry) {
        return sendJson(res, 404, {
          error: `Kode '${rawKey}' belum ada di Local Bridge. Klik 'Send to Studio' dari plugin Figma terlebih dahulu.`,
        });
      }
      return sendJson(res, 200, entry.blueprint);
    }

    // 7. Studio Live Sync: POST /live/claim
    if (req.method === "POST" && pathname === "/live/claim") {
      await readJsonBody(req);
      // Local bridge accepts any L-XXXXXX code and returns a valid hex token
      return sendJson(res, 200, {
        token: "f1670b10000000000000000000000000",
      });
    }

    // 8. Studio Live Sync: GET /live/inbox
    if (req.method === "GET" && pathname === "/live/inbox") {
      const receiverId = parsedUrl.searchParams.get("receiverId") || "default";
      const active = parsedUrl.searchParams.get("active") === "1";
      const liveSync = parsedUrl.searchParams.get("liveSync") === "1";
      const autoSync = parsedUrl.searchParams.get("autoSync") === "1";

      const version = parsedUrl.searchParams.get("importerVersion");
      const place = parsedUrl.searchParams.get("placeId");
      studioReceivers.set(receiverId, {
        importerVersion: /^\d+\.\d+\.\d+$/.test(version) ? version : null,
        placeId: /^\d{1,20}$/.test(place) ? place : null,
        lastSeen: Date.now(),
        active,
        liveSync,
        autoSync,
      });

      const pendingItems = liveQueue
        .filter((item) => item.status === "pending" && (!item.receiverId || item.receiverId === receiverId))
        .map((item) => ({
          seq: item.seq,
          rev: item.rev,
          transferId: item.transferId,
          name: item.name,
        }));

      const upStatus = latestStudioCapture
        ? {
            seq: latestStudioCapture.seq,
            state: latestStudioCapture.state,
            error: latestStudioCapture.error,
          }
        : undefined;

      return sendJson(res, 200, {
        protocol: 2,
        ready: active && liveSync && autoSync,
        pollMs: 1200,
        items: pendingItems,
        up: upStatus,
      });
    }

    // 9. Studio Live Sync: GET /live/transfer/:transferId
    const transferMatch = pathname.match(/^\/live\/transfer\/([^/]+)$/);
    if (req.method === "GET" && transferMatch) {
      const transferId = decodeURIComponent(transferMatch[1]);
      const entry = blueprintsByTransfer.get(transferId);
      if (!entry) {
        return sendJson(res, 404, { error: "live_transfer_not_found" });
      }
      const item = liveQueue.find(item => item.transferId === transferId && item.seq === entry.seq);
      if (item?.receiverId && item.receiverId !== parsedUrl.searchParams.get("receiverId")) {
        return sendJson(res, 403, {error: "wrong_studio_receiver"});
      }
      const requestedRev = parsedUrl.searchParams.get("rev");
      if (requestedRev && Number(requestedRev) !== entry.rev) {
        return sendJson(res, 409, {error: "live_superseded"});
      }
      return sendJson(res, 200, entry.blueprint);
    }

    // 10. Studio Live Sync: POST /live/ack
    if (req.method === "POST" && pathname === "/live/ack") {
      const body = await readJsonBody(req);
      const receipt = liveQueue.find(item => item.transferId === body.transferId && item.seq === body.seq);
      if (receipt?.receiverId && receipt.receiverId !== body.receiverId) {
        return sendJson(res, 403, {error: "wrong_studio_receiver"});
      }
      if (receipt?.status === "superseded") return sendJson(res, 409, {error: "live_superseded"});
      if (!["applied", "failed"].includes(body.status)) return sendJson(res, 400, {error: "invalid_ack_status"});
      for (const item of liveQueue) {
        if (item.transferId === body.transferId && item.seq === body.seq) {
          item.status = body.status || "applied";
          item.error = body.error;
        }
      }
      console.log(
        `[FigtoBlox Bridge] Studio acknowledged live transfer ${body.transferId} (seq ${body.seq}): ${body.status}`
      );
      return sendJson(res, 200, { ok: true });
    }

    // 11. Studio -> Figma Capture: /live/up/begin, /live/up/chunk, /live/up/commit
    if (req.method === "POST" && pathname === "/live/up/begin") {
      const body = await readJsonBody(req);
      const uploadId = `up_${crypto.randomBytes(8).toString("hex")}`;
      studioUploads.set(uploadId, { name: body.name || "StudioUI", chunks: [] });
      return sendJson(res, 200, { uploadId });
    }

    if (req.method === "POST" && pathname === "/live/up/chunk") {
      const body = await readJsonBody(req);
      const up = studioUploads.get(body.uploadId);
      if (!up) return sendJson(res, 404, { error: "upload_not_found" });
      up.chunks[Number(body.index) || 0] = String(body.data || "");
      return sendJson(res, 200, { ok: true });
    }

    if (req.method === "POST" && pathname === "/live/up/commit") {
      const body = await readJsonBody(req);
      const up = studioUploads.get(body.uploadId);
      if (!up) return sendJson(res, 404, { error: "upload_not_found" });
      studioUploads.delete(body.uploadId);
      const rawJson = up.chunks.join("");
      let parsedCapture = null;
      try {
        parsedCapture = JSON.parse(rawJson);
      } catch (err) {
        return sendJson(res, 400, { error: "Invalid capture JSON" });
      }
      studioUpSeq += 1;
      latestStudioCapture = {
        seq: studioUpSeq,
        name: up.name,
        state: "pending",
        payload: parsedCapture,
        createdAt: new Date().toISOString(),
      };
      fs.writeFileSync(
        path.join(DATA_DIR, "latest-studio-capture.json"),
        JSON.stringify(parsedCapture, null, 2),
        "utf8"
      );
      console.log(`[FigtoBlox Bridge] Received Studio -> Figma capture '${up.name}' (seq ${studioUpSeq})`);
      return sendJson(res, 200, { seq: studioUpSeq, figma: false });
    }

    // 12. Figma Plugin fetches pending Studio -> Figma capture
    if (req.method === "GET" && pathname === "/api/studio-capture") {
      if (!latestStudioCapture) {
        return sendJson(res, 200, { hasCapture: false });
      }
      return sendJson(res, 200, {
        hasCapture: true,
        seq: latestStudioCapture.seq,
        name: latestStudioCapture.name,
        state: latestStudioCapture.state,
        capture: latestStudioCapture.payload,
      });
    }

    if (req.method === "POST" && pathname === "/api/studio-capture/ack") {
      const body = await readJsonBody(req);
      if (latestStudioCapture && latestStudioCapture.seq === body.seq) {
        latestStudioCapture.state = body.state || "applied";
        latestStudioCapture.error = body.error;
      }
      return sendJson(res, 200, { ok: true });
    }

    if(req.method==='POST'&&pathname==='/api/figma/connection'){
      const body=await readJsonBody(req);
      const session=figmaSessions.setEnabled(body,body.enabled,body.revision);
      return sendJson(res,200,{ok:true,enabled:session.enabled});
    }
    // Registered panels receive only their own request, once. Legacy health never broadcasts it.
    if (req.method === "POST" && pathname === "/api/figma/poll") {
      const session=figmaSessions.register(await readJsonBody(req));
      const panel = {
        ...panelRuntime, sessionId: session.sessionId, documentKey: session.documentKey,
        sameName: figmaSessions.online().filter(s => s.fileName === session.fileName).length,
        receivers: Array.from(studioReceivers, ([receiverId, r]) => ({
          receiverId, placeId:r.placeId, version:r.importerVersion,
          online: Date.now()-r.lastSeen < 15000,
          ready: Boolean(r.active && r.liveSync && r.autoSync && Date.now()-r.lastSeen < 15000)
        })).filter(r => r.online)
      };
      return sendJson(res,200,{ok:true,enabled:session.enabled,panel,pendingFigmaExec:figmaSessions.poll(session.sessionId)});
    }

    // 13. Live Figma Plugin API Execution
    // The project-specific HUD recipe is optional in the portable bridge.
    const restyle = (req.method === "GET" && pathname === "/api/restyle-hud-script") ||
      (req.method === "POST" && pathname === "/api/restyle-hud");
    let hudRecipe;
    if (restyle) {
      if (!fs.existsSync(path.join(__dirname, "hud-restyle-script.mjs"))) {
        return sendJson(res, 404, { ok: false, error: "Optional HUD recipe is not installed" });
      }
      hudRecipe = (await import("./hud-restyle-script.mjs")).HUD_RESTYLE_SCRIPT;
    }
    if (req.method === "GET" && pathname === "/api/restyle-hud-script") {
      return sendJson(res, 200, { ok: true, code: hudRecipe });
    }

    if (req.method === "POST" && ["/api/figma-exec", "/api/figma-export", "/api/restyle-hud"].includes(pathname)) {
      const body = await readJsonBody(req);
      const isExport = pathname === "/api/figma-export";
      const code = restyle ? hudRecipe : String(body.code || "");
      if (!isExport && !code.trim()) {
        return sendJson(res, 400, { ok: false, error: "Code parameter is required" });
      }
      if (isExport && (typeof body.documentKey !== "string" || !body.options || typeof body.options.nodeId !== "string")) {
        return sendJson(res, 400, {ok: false, error: "Export requires documentKey and options.nodeId"});
      }
      const target=figmaSessions.target(body.documentKey,body.sessionId);
      if(figmaSessions.pending(target.sessionId))return sendJson(res,409,{ok:false,error:"figma_busy",detail:"Wait for this document request; other documents can proceed."});
      figmaExecSeq += 1;
      const reqId = `fexec_${figmaExecSeq}_${Date.now()}`;

      const execPromise = new Promise((resolve) => {
        const timer = setTimeout(() => {
          // Expired requests must never run later when someone opens the plugin.
          const expired=figmaSessions.expire(target.sessionId,reqId);
          resolve({
            ok: false,
            timeout: true,
            queued: false,
            reqId,
            executionMayHaveStarted: Boolean(expired?.dispatched),
            error: "Figma request expired. Open Figma Desktop and run the FigtoBlox exporter plugin; inspect before retrying a write.",
          });
        }, Math.max(100, Math.min(Number(body.timeoutMs) || 15000, 60000)));

        figmaSessions.enqueue(target,{
          reqId,
          code,
          operation: isExport ? "export" : "execute",
          options: isExport ? body.options : undefined,
          documentKey: body.documentKey,
          createdAt: Date.now(),
          resolve,
          timer,
        });
      });

      const execResult = await execPromise;
      return sendJson(res, 200, execResult);
    }

    if (req.method === "POST" && pathname === "/api/figma-exec/result") {
      const body = await readJsonBody(req);
      const request=figmaSessions.complete(body.reqId,body.sessionId);
      clearTimeout(request.timer);
      if (body?.result?.previewBase64) {
        const previewPath = path.join(DATA_DIR, "hud-preview.png");
        fs.writeFileSync(previewPath, Buffer.from(body.result.previewBase64, "base64"));
        delete body.result.previewBase64;
        body.result.previewSavedTo = previewPath;
        console.log(`[FigtoBlox Bridge] Saved HUD preview PNG to ${previewPath}`);
      }
      fs.writeFileSync(
        path.join(DATA_DIR, "last-figma-exec-result.json"),
        JSON.stringify(body, null, 2),
        "utf8"
      );
      if (request.resolve) {
          request.resolve({
            ok: Boolean(body.ok),
            reqId: body.reqId,
            result: body.result,
            error: body.error,
          });
      }
      console.log(`[FigtoBlox Bridge] Figma code execution completed (${body.reqId}): ok=${body.ok}`);
      return sendJson(res, 200, { ok: true });
    }

    return sendJson(res, 404, { error: `Endpoint tidak ditemukan: ${req.method} ${pathname}` });
  } catch (err) {
    console.error("[FigtoBlox Bridge] Internal error:", err);
    return sendJson(res, err.status || 500, { error: err.message || "Internal server error" });
  }
});

const PORT = Number(envConfig.PORT) || 8790;
server.listen(PORT, "127.0.0.1", () => {
  console.log("============================================================");
  console.log(`🚀 FigtoBlox Local Bridge aktif di http://localhost:${PORT}`);
  console.log(
    `🔑 Roblox Open Cloud Auto-Upload: ${
      envConfig.ROBLOX_API_KEY && envConfig.ROBLOX_CREATOR_ID
        ? `AKTIF (${envConfig.ROBLOX_CREATOR_TYPE} ${envConfig.ROBLOX_CREATOR_ID})`
        : "BELUM DIISI (Mode Lokal / Manual Asset ID)"
    }`
  );
  console.log("📦 Contoh kode siap uji di Studio: SHOP01");
  console.log("============================================================");
});

