import {before, after, test} from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import vm from "node:vm";
import {spawn} from "node:child_process";
import {fileURLToPath} from "node:url";
import {Client} from "@modelcontextprotocol/sdk/client/index.js";
import {StdioClientTransport} from "@modelcontextprotocol/sdk/client/stdio.js";
import {BridgeClient} from "../bridge-client.mjs";
import {callTool} from "../tools.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const temp = fs.mkdtempSync(path.join(os.tmpdir(), "figtoblox-test-"));
let child, bridge, base;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
const fixture = () => ({format: "figtoblox-blueprint", schemaVersion: 1, canvas: {w: 300, h: 180}, documentKey: "test-doc", root: {name: "MCP_Test", className: "Frame", properties: {Size: {w: 300, h: 180}}, attributes: {FigmaNodeId: "test:1"}, children: []}});
const get = route => fetch(base + route).then(response => response.json());
const post = (route, body) => fetch(base + route, {method: "POST", headers: {"Content-Type": "application/json"}, body: JSON.stringify(body)});
const unpack = result => JSON.parse(result.content[0].text);
const presence = id => get(`/live/inbox?receiverId=${id}&active=1&liveSync=1&autoSync=1`);

before(async () => {
  const listener = net.createServer();
  await new Promise(resolve => listener.listen(0, "127.0.0.1", resolve));
  const port = listener.address().port;
  await new Promise(resolve => listener.close(resolve));
  base = `http://127.0.0.1:${port}`;
  bridge = new BridgeClient(base);
  child = spawn(process.execPath, [path.join(root, "bridge-local/server.mjs")], {
    windowsHide: true, stdio: "ignore",
    env: {...process.env, PORT: String(port), ROBLOX_API_KEY: "", ROBLOX_CREATOR_ID: "", FIGTOBLOX_DATA_DIR: path.join(temp, "data"), FIGTOBLOX_CACHE_DIR: path.join(temp, "cache")},
  });
  for (let i = 0; i < 80; i++) {
    try { await get("/api/mcp/status"); return; } catch { await delay(50); }
  }
  throw new Error("Test bridge did not start");
});
after(async () => {
  if (child && child.exitCode === null) {
    const exited = new Promise(resolve => child.once("exit", resolve));
    child.kill(); await exited;
  }
  assert.equal(path.dirname(path.resolve(temp)), path.resolve(os.tmpdir()));
  fs.rmSync(temp, {recursive: true, force: true});
});

test("startup is idle and MCP status omits credentials and executable code", async () => {
  const status = await get("/api/mcp/status");
  assert.equal(status.figmaRequestPending, false);
  assert.equal(status.openCloudConfigured, false);
  assert.equal((await get("/api/status")).pendingFigmaExec, null);
  assert.ok(!JSON.stringify(status).includes("apiKey"));
});

test("MCP SDK initialize/list/call works over real stdio", async () => {
  const client = new Client({name: "connector-test", version: "1"});
  try {
    await client.connect(new StdioClientTransport({command: process.execPath, args: [path.join(root, "mcp-server/server.mjs")], env: {...process.env, FIGTOBLOX_BRIDGE_URL: base}, stderr: "pipe"}));
    assert.equal((await client.listTools()).tools.length, 12);
    const result = await client.callTool({name: "figtoblox_status", arguments: {}});
    assert.equal(result.isError, undefined);
    assert.equal(unpack(result).service, "figtoblox-bridge-local");
    const bad = await client.callTool({name: "figtoblox_send_blueprint", arguments: {}});
    assert.equal(bad.isError, true);
  } finally { await client.close(); }
});

test("malformed dimensions, unsupported schema and export paths fail before queueing", async () => {
  const bp = fixture(); bp.canvas.w = -10;
  await assert.rejects(callTool(bridge, "figtoblox_send_blueprint", {blueprint: bp, receiverId: "studio-a"}), /Invalid blueprint/);
  const v2 = fixture(); v2.schemaVersion = 2;
  await assert.rejects(callTool(bridge, "figtoblox_send_blueprint", {blueprint: v2, receiverId: "studio-a"}), /Unsupported schemaVersion/);
  assert.equal((await post("/api/export", {blueprint: fixture(), code: "../escape"})).status, 400);
});

test("unavailable Studio cannot receive a new export", async () => {
  await assert.rejects(callTool(bridge, "figtoblox_send_blueprint", {blueprint: fixture(), receiverId: "missing"}), /not ready/);
});

test("local claim token satisfies the Studio hexadecimal parser", async () => {
  const response = await post("/live/claim", {pair: "L-LOCAL1"});
  assert.match((await response.json()).token, /^[0-9a-f]+$/i);
});

test("target routing hides exports from other Studios and only matching ACK applies", async () => {
  await presence("studio-a"); await presence("studio-b");
  const sent = unpack(await callTool(bridge, "figtoblox_send_blueprint", {blueprint: fixture(), receiverId: "studio-a", code: "MCPTEST"}));
  assert.equal(sent.state, "pending");
  assert.equal((await presence("studio-a")).items.length, 1);
  assert.equal((await presence("studio-b")).items.length, 0);
  assert.equal((await fetch(base + `/live/transfer/${sent.transferId}?receiverId=studio-b`)).status, 403);
  assert.equal((await post("/live/ack", {...sent, receiverId: "studio-b", status: "applied"})).status, 403);
  assert.equal(unpack(await callTool(bridge, "figtoblox_transfer_status", sentArgs(sent))).status, "pending");
  assert.equal((await post("/live/ack", {...sent, receiverId: "studio-a", status: "applied"})).status, 200);
  assert.equal(unpack(await callTool(bridge, "figtoblox_transfer_status", sentArgs(sent))).status, "applied");
});
const sentArgs = sent => ({transferId: sent.transferId, seq: sent.seq});
test('export review is read-only and compares the exact document/root with its last sent revision',async()=>{
  const before=fixture();before.documentKey='review-fixture';before.root.attributes.FigmaNodeId='review-root';
  const initial=await (await post('/api/export/preview',{blueprint:before})).json();assert.equal(initial.previous,null);
  await post('/api/export',{blueprint:before,code:'REVIEW',live:false,uploadImages:false});
  const next=structuredClone(before);next.root.name='Renamed';const review=await (await post('/api/export/preview',{blueprint:next})).json();assert.equal(review.ok,true);assert.equal(review.previous.code,'REVIEW');assert.ok(review.diff.changed[0].fields.includes('name'));
  assert.equal((await get('/import/REVIEW')).root.name,before.root.name);
  next.documentKey='different-file';assert.equal((await (await post('/api/export/preview',{blueprint:next})).json()).previous,null);
});

test("repeat sends retain source identity and supersede only the previous pending revision", async () => {
  await presence("studio-a");
  const args = {blueprint: fixture(), receiverId: "studio-a", code: "MCPTEST"};
  const first = unpack(await callTool(bridge, "figtoblox_send_blueprint", args));
  const second = unpack(await callTool(bridge, "figtoblox_send_blueprint", args));
  assert.equal(first.transferId, second.transferId);
  assert.equal(second.rev, first.rev + 1);
  assert.equal(unpack(await callTool(bridge, "figtoblox_transfer_status", sentArgs(first))).status, "superseded");
  assert.equal((await fetch(base + `/live/transfer/${first.transferId}?receiverId=studio-a&rev=${first.rev}`)).status, 409);
});

test("expired Figma work is removed instead of running after reconnect", async () => {
  const response = await post("/api/figma-exec", {code: "return 'expired';", timeoutMs: 100});
  const result = await response.json();
  assert.equal(result.timeout, true); assert.equal(result.queued, false);
  assert.equal((await get("/api/status")).pendingFigmaExec, null);
});

test("concurrent Figma calls are rejected without replacing the first request", async () => {
  const first = post("/api/figma-exec", {code: "return 'first';", timeoutMs: 1000});
  await delay(30);
  const current = (await get("/api/status")).pendingFigmaExec;
  assert.equal((await post("/api/figma-exec", {code: "return 'second';"})).status, 409);
  await post("/api/figma-exec/result", {reqId: current.reqId, ok: true, result: "first"});
  assert.equal((await (await first).json()).result, "first");
});

test("preview uses real exporter source with a simulated Plugin API and pins the document", async () => {
  const target = {id: "12:1", name: "Panel", type: "FRAME", width: 300, height: 180, x: 0, y: 0,
    visible: true, opacity: 1, children: [], fills: [], strokes: [], effects: [],
    absoluteTransform: [[1, 0, 0], [0, 1, 0]], getPluginData: () => ""};
  const figma = {showUI() {}, on() {}, ui: {}, fileKey: "test-doc", root: {name: "Test file"},
    currentPage: {id: "0:1", name: "Test", selection: []}, getNodeByIdAsync: async id => id === target.id ? target : null};
  const context = vm.createContext({figma, __html__: ""});
  vm.runInContext(fs.readFileSync(path.join(root, "figma-plugin/dist/code.js"), "utf8"), context);
  async function respond(promise) {
    let pending;
    for (let i = 0; i < 50 && !pending; i++) { pending = (await get("/api/status")).pendingFigmaExec; if (!pending) await delay(10); }
    assert.ok(pending);
    assert.equal(pending.operation, "export");
    let message;
    figma.ui.postMessage = value => { message = value; };
    await figma.ui.onmessage({type: "EXPORT_NODE_FOR_MCP", reqId: pending.reqId, options: pending.options, documentKey: pending.documentKey});
    await post("/api/figma-exec/result", message);
    return promise;
  }
  const args = {documentKey: "test-doc", nodeId: target.id};
  const preview = unpack(await respond(callTool(bridge, "figtoblox_preview", args)));
  assert.equal(preview.blueprint.root.name, "Panel");
  assert.equal(preview.blueprint.root.attributes.FigmaNodeId, target.id);
  assert.equal(preview.stats.totalNodes, 1);
  assert.equal(figma.currentPage.selection.length, 0);
  await assert.rejects(respond(callTool(bridge, "figtoblox_preview", {...args, documentKey: "wrong-doc"})), /document mismatch/);
});

test("connector rejects nonlocal bridge URLs", () => {
  assert.throws(() => new BridgeClient("https://example.com"), /local HTTP/);
});

test("fixed-width text uses font size rather than box width for importer calibration", async () => {
  const figma = {showUI() {}, on() {}, ui: {}};
  const context = vm.createContext({figma, __html__: ""});
  vm.runInContext(fs.readFileSync(path.join(root, "figma-plugin/dist/code.js"), "utf8"), context);
  context.text = {id: "text:1", name: "Label", type: "TEXT", characters: "GO", fontSize: 20,
    fontName: {family: "Inter", style: "Bold"}, width: 312, height: 32, x: 0, y: 0,
    textAutoResize: "NONE", fills: [], strokes: [], effects: [], getPluginData: () => ""};
  const convert = () => vm.runInContext("convertNode(text, null, {mode: 'hybrid', warnings: [], images: {}}, 1)", context);
  assert.equal((await convert()).attributes.FigmaTextW, 0);
  context.text.textAutoResize = "WIDTH_AND_HEIGHT"; context.text.width = 35;
  assert.equal((await convert()).attributes.FigmaTextW, 35);
});

test('two Figma files route independently, reject wrong-session results and never broadcast work',async()=>{
  const a={sessionId:'fs_test_session_alpha_1',documentKey:'doc-alpha',fileName:'Alpha'};
  const b={sessionId:'fs_test_session_beta_2',documentKey:'doc-beta',fileName:'Beta'};
  await post('/api/figma/poll',a);await post('/api/figma/poll',b);
  assert.equal(unpack(await callTool(bridge,'figtoblox_list_documents',{})).documents.length,2);
  const first=bridge.execute("return 'alpha'",a.documentKey,1000,a.sessionId);
  const second=bridge.execute("return 'beta'",b.documentKey,1000,b.sessionId);
  await delay(25);
  assert.equal((await get('/api/status')).pendingFigmaExec,null);
  const qa=(await(await post('/api/figma/poll',a)).json()).pendingFigmaExec;
  const qb=(await(await post('/api/figma/poll',b)).json()).pendingFigmaExec;
  assert.equal(qa.documentKey,a.documentKey);assert.equal(qb.documentKey,b.documentKey);
  assert.notEqual(qa.reqId,qb.reqId);
  assert.equal((await(await post('/api/figma/poll',a)).json()).pendingFigmaExec,null);
  assert.equal((await post('/api/figma-exec/result',{reqId:qa.reqId,sessionId:b.sessionId,ok:true,result:'wrong'})).status,403);
  await assert.rejects(bridge.execute('return 2',a.documentKey,1000,a.sessionId),/figma_busy/);
  await post('/api/figma-exec/result',{reqId:qb.reqId,sessionId:b.sessionId,ok:true,result:'beta'});
  await post('/api/figma-exec/result',{reqId:qa.reqId,sessionId:a.sessionId,ok:true,result:'alpha'});
  assert.equal(await first,'alpha');assert.equal(await second,'beta');
  await assert.rejects(bridge.execute('return 3','not-open',1000),/not_connected/);
});

test('duplicate Figma names require an exact session; batch returns independent successes/errors',async()=>{
  const a={sessionId:'fs_test_session_duplicate_1',documentKey:'local:a',fileName:'Same name'};
  const b={sessionId:'fs_test_session_duplicate_2',documentKey:'local:b',fileName:'Same name'};
  await post('/api/figma/poll',a);await post('/api/figma/poll',b);
  await assert.rejects(bridge.execute('return 1','Same name',1000),/ambiguous/);
  await assert.rejects(callTool(bridge,'figtoblox_execute_batch',{operations:[{documentKey:'local:a',code:'return 1'},{documentKey:'local:a',code:'return 2'}]}),/distinct/);
  const batch=callTool(bridge,'figtoblox_execute_batch',{operations:[{documentKey:a.documentKey,sessionId:a.sessionId,code:'return 1'},{documentKey:b.documentKey,sessionId:b.sessionId,code:'throw Error("fixture")'}],timeoutMs:1000});
  await delay(25);
  for(const s of [a,b]){const q=(await(await post('/api/figma/poll',s)).json()).pendingFigmaExec;assert.ok(q);await post('/api/figma-exec/result',{reqId:q.reqId,sessionId:s.sessionId,ok:s===a,result:s===a?1:undefined,error:s===b?'fixture failure':undefined});}
  const result=unpack(await batch);assert.equal(result.atomic,false);assert.deepEqual(result.results.map(r=>r.ok),[true,false]);assert.match(result.results[1].error,/fixture failure/);
});

test('scroll artwork is exported outside clipped ancestors and temporary copies always clean up',async()=>{
 let sourceExports=0,removed=0,appended=0;
 const copy={x:0,y:0,visible:false,exportAsync:async()=>{assert.equal(copy.x,100000);assert.equal(copy.visible,true);return new Uint8Array([1,2,3]);},remove(){removed++;}};
 const node={clone:()=>copy,exportAsync(){sourceExports++;}};
 const figma={showUI(){},on(){},ui:{},currentPage:{appendChild(n){assert.equal(n,copy);appended++;}}};
 const context=vm.createContext({figma,__html__:'',node});vm.runInContext(fs.readFileSync(path.join(root,'figma-plugin/dist/code.js'),'utf8'),context);
 assert.deepEqual(Array.from(await vm.runInContext('exportArtworkPng(node,{format:"PNG"})',context)),[1,2,3]);
 copy.exportAsync=async()=>{throw Error('export failure')};await assert.rejects(vm.runInContext('exportArtworkPng(node,{format:"PNG"})',context),/export failure/);
 assert.equal(sourceExports,0);assert.equal(appended,2);assert.equal(removed,2);
});

test('connection endpoint pauses only its Figma session and permits reconnect',async()=>{
 const session={sessionId:'fs_bridge_toggle_http',documentKey:'local:toggle-http',fileName:'Toggle HTTP'};
 assert.equal((await post('/api/figma/connection',{...session,enabled:false,revision:1})).status,200);
 assert.ok(!(await get('/api/mcp/status')).figmaDocuments.some(d=>d.sessionId===session.sessionId));
 const rejected=await post('/api/figma-exec',{documentKey:session.documentKey,sessionId:session.sessionId,code:'return 1'});
 assert.equal(rejected.status,409);assert.match((await rejected.json()).error,/bridge_disabled/);
 await post('/api/figma/connection',{...session,enabled:true,revision:2});
 assert.ok((await get('/api/mcp/status')).figmaDocuments.some(d=>d.sessionId===session.sessionId));
 await post('/api/figma/connection',{...session,enabled:false,revision:3});
});

test("a slow exporter gets a read-only probe window and an expired session stays unverified", async () => {
  const slow = {
    request: async () => ({ok:true}),
    execute: async (_code, key, timeout, session) => {
      assert.equal(key, "test-doc");
      assert.equal(session, "fixture-session");
      assert.equal(timeout, 15000);
      throw Error("Figma request expired.");
    }
  };
  const status = unpack(await callTool(slow, "figtoblox_status", {
    probeFigma:true, documentKey:"test-doc", sessionId:"fixture-session"
  }));
  assert.equal(status.figma.connected, false);
  assert.match(status.figma.recovery, /foreground/);
});

test("panel poll distinguishes duplicate file names and reports inactive Studio without creator settings", async () => {
  const poll = async id => (await post('/api/figma/poll', {
    fileName:'Same panel fixture', documentKey:'doc-'+id, sessionId:'fs_panel_fixture_'+id
  })).json();
  await get('/live/inbox?receiverId=fixture-off&active=1&liveSync=0&autoSync=0&placeId=321&importerVersion=1.2.0');
  await poll('A');
  const {panel} = await poll('B');
  assert.equal(panel.documentKey,'doc-B');
  assert.equal(panel.sessionId,'fs_panel_fixture_B');
  assert.equal(panel.sameName,2);
  const receiver = panel.receivers.find(r=>r.receiverId==='fixture-off');
  assert.equal(receiver.ready,false);
  assert.equal(receiver.version,'1.2.0');
  assert.equal(receiver.placeId,'321');
  assert.ok(panel.dependencies.sdk && panel.dependencies.pngjs && panel.dependencies.fflate && panel.dependencies.ajv);
  assert.doesNotMatch(JSON.stringify(panel),/creatorId|apiKey|password|fileName/i);
});
