import fs from "node:fs";
import Ajv2020 from "ajv/dist/2020.js";
import Motion from "../shared/motion-core.cjs";

const ajv = new Ajv2020({allErrors: true, strict: true});
const blueprintSchema = JSON.parse(fs.readFileSync(new URL("../schema/blueprint.schema.json", import.meta.url), "utf8"));
const validBlueprint = ajv.compile(blueprintSchema);
const textResult = value => ({content: [{type: "text", text: JSON.stringify(value)}]});
const string = {type: "string", minLength: 1, maxLength: 256};
const documentFields = {documentKey: {...string, description: "Exact documentKey from list_documents/inspect_figma. A unique file name is a compatibility alias."},sessionId:{...string,description:"Exact exporter session from list_documents; disambiguates duplicate file names/panels."}};
const nodeFields = {...documentFields, nodeId: {...string, description: "Figma node ID verified by inspection."}};
const modeField = {
  mode: {type: "string", enum: ["hybrid", "editable", "visual"], default: "hybrid"},
  sizingMode: {type: "string", enum: ["scale", "offset"], default: "scale", description: "Scale follows parent size; Offset keeps design pixel geometry."},
  layoutPolicy: {type:"string",enum:["fit","design","constraints"],default:"fit",description:"Fit enlarges/shrinks proportionally; Design caps at 1:1 and shrinks; Constraints uses Figma anchors/stretch with fixed pixel metrics. Applies to Scale."},
  importPolicy:{type:'string',enum:['merge','keepBoth','replace','cancel'],default:'merge',description:'Update managed UI, create a separate copy, replace managed properties, or cancel if the same source exists.'},
};
const schema = (properties, required = []) => ({type: "object", properties, required, additionalProperties: false});
const definitions = [
  ["figtoblox_list_documents", "List online Figma exporter sessions and exact documentKey/sessionId targets. Open the exporter in each intended file.",schema({}),true],
  ["figtoblox_execute_batch", "Execute scoped edits in up to eight distinct connected Figma documents concurrently. Results are independent; this is not an atomic transaction. Inspect each failed/timeout document before retrying.",schema({operations:{type:'array',minItems:1,maxItems:8,items:schema({...documentFields,code:{type:'string',minLength:1,maxLength:500000}},['documentKey','code'])},timeoutMs:{type:'integer',minimum:1000,maximum:60000,default:60000}},['operations']),false],
  ["figtoblox_motion_presets", "Read supported motion presets and defaults shared by the Figma preview and Roblox runtime.", schema({}), true],
  ["figtoblox_set_motions", "Save declarative motion metadata on one verified Figma node, then return its blueprint. Empty motions removes modern effects. Does not send to Studio.", schema({...nodeFields, motions: {type: "array", maxItems: 8, items: {type: "object"}}}, ["documentKey", "nodeId", "motions"]), false],
  ["figtoblox_status", "Inspect bridge, Figma sessions and Studio receivers. Optional Figma roundtrip targets one document.", schema({probeFigma: {type: "boolean", default: false},...documentFields}), true],
  ["figtoblox_inspect_figma", "Read the target Figma document, page and selected layers. With multiple sessions, specify documentKey/sessionId from list_documents.", schema(documentFields), true],
  ["figtoblox_preview", "Convert one verified Figma node to an editable Roblox blueprint and diagnostics without sending or uploading.", schema({...nodeFields, ...modeField}, ["documentKey", "nodeId"]), true],
  ["figtoblox_send_to_roblox", "Export a verified Figma node, optionally upload images, and queue it for one explicit Studio receiver. Queued is not applied; check transfer_status.", schema({
    ...nodeFields, ...modeField, receiverId: string,
    uploadImages: {type: "boolean", default: false, description: "True explicitly enables Roblox Open Cloud uploads using bridge-local credentials."},
    exportScale: {type: "number", minimum: 0.25, maximum: 4, default: 2},
    code: {type: "string", pattern: "^[A-Za-z0-9_-]{1,64}$"},
  }, ["documentKey", "nodeId", "receiverId"]), false],
  ["figtoblox_send_blueprint", "Validate a prepared blueprint and queue it for a verified Studio receiver. Use mapped Roblox image IDs; no image upload.", schema({blueprint: {type: "object"}, receiverId: string, code: {type: "string", pattern: "^[A-Za-z0-9_-]{1,64}$"}}, ["blueprint", "receiverId"]), false],
  ["figtoblox_transfer_status", "Read an exact transfer revision's receipt. Only Studio acknowledgement produces applied/failed; pending means waiting.", schema({transferId: {type: "string", pattern: "^lt_[0-9a-f]{48}$"}, seq: {type: "integer", minimum: 1}}, ["transferId", "seq"]), true],
  ["figtoblox_execute_figma", "Execute scoped Figma Plugin API JavaScript in the verified document. Can edit the canvas; use only for user-requested changes. Plain code with top-level return/await; inspect after a timeout before retrying.", schema({...documentFields, code: {type: "string", minLength: 1, maxLength: 500000}, timeoutMs: {type: "integer", minimum: 1000, maximum: 60000, default: 15000}}, ["documentKey", "code"]), false],
  ["figtoblox_capture_figma", "Capture a verified Figma node as PNG for visual QA. Does not verify Roblox rendering.", schema(nodeFields, ["documentKey", "nodeId"]), true],
];
export const toolDefinitions = definitions.map(([name, description, inputSchema, readOnlyHint]) => ({name, description, inputSchema, annotations: {readOnlyHint, destructiveHint: !readOnlyHint, openWorldHint: false}}));
const validators = new Map(toolDefinitions.map(tool => [tool.name, ajv.compile(tool.inputSchema)]));

const inspectCode = `return {
  documentKey: figma.fileKey || (figma.root.getPluginData?.('figtoblox_document_id')?'local:'+figma.root.getPluginData('figtoblox_document_id'):figma.root.name), fileName: figma.root.name,
  page: {id: figma.currentPage.id, name: figma.currentPage.name},
  selection: figma.currentPage.selection.map(n => ({id: n.id, name: n.name, type: n.type, width: n.width, height: n.height,
    children: ('children' in n ? n.children.slice(0, 100).map(c => ({id: c.id, name: c.name, type: c.type})) : [])}))
};`;

function validateBlueprint(blueprint) {
  if (!validBlueprint(blueprint)) throw new Error("Invalid blueprint: " + ajv.errorsText(validBlueprint.errors));
  if (blueprint.schemaVersion !== undefined && blueprint.schemaVersion !== 1) throw new Error("Unsupported schemaVersion; expected 1");
  if (blueprint.motionVersion !== undefined && blueprint.motionVersion !== 1) throw new Error("Unsupported motionVersion");
  const ids = new Set(), grouped = new Map();
  const walk = n => { if (n.attributes?.FigmaNodeId) ids.add(n.attributes.FigmaNodeId); (n.children || []).forEach(walk); }; walk(blueprint.root);
  for (const m of blueprint.motions || []) {
    if (!ids.has(m.targetNodeId)) throw new Error("Unknown motion target: " + m.targetNodeId);
    const list = grouped.get(m.targetNodeId) || []; list.push(m); grouped.set(m.targetNodeId, list);
  }
  for (const [id, list] of grouped) {
    const normalized=Motion.validateList(list, id);
    normalized.forEach((m,i)=>{for(const [key,value] of Object.entries(m.parameters)) if(list[i].parameters[key]!==value) throw new Error("Missing canonical motion parameter: "+key);});
  }
}

function summarizeExport(result, stats) {
  return {
    state: "pending", code: result.code, transferId: result.transferId, seq: result.seq, rev: result.rev,
    stats, warnings: result.blueprint?.warnings || [], images: result.images || [],
    next: "Call figtoblox_transfer_status with this transferId and seq; only applied confirms Studio import.",
  };
}

export async function callTool(bridge, name, args = {}) {
  const validate = validators.get(name);
  if (!validate) throw new Error(`Unknown tool: ${name}`);
  if (!validate(args)) throw new Error("Invalid arguments: " + ajv.errorsText(validate.errors));
  if(name==='figtoblox_list_documents'){const status=await bridge.request('/api/mcp/status');return textResult({documents:status.figmaDocuments||[],ttlMs:120000});}
  if(name==='figtoblox_execute_batch'){
    const keys=args.operations.map(o=>o.sessionId||o.documentKey);if(new Set(keys).size!==keys.length)throw Error('Batch requires distinct document/session targets; combine ordered edits for one file in one operation.');
    const settled=await Promise.allSettled(args.operations.map(o=>bridge.execute(o.code,o.documentKey,args.timeoutMs||60000,o.sessionId)));
    return textResult({atomic:false,results:settled.map((r,i)=>({documentKey:args.operations[i].documentKey,sessionId:args.operations[i].sessionId,ok:r.status==='fulfilled',...(r.status==='fulfilled'?{result:r.value}:{error:r.reason.message})}))});
  }
  if (name === "figtoblox_motion_presets") return textResult({motionVersion:1, presets:Motion.presets, maxMotionsPerNode:8, maxMotionsPerUI:128});
  if (name === "figtoblox_set_motions") {
    const motions = Motion.validateList(args.motions, args.nodeId);
    const payload = await bridge.exportNode({nodeId:args.nodeId, action:"setMotion", motions, exportImages:false}, args.documentKey, 60000,args.sessionId);
    validateBlueprint(payload.blueprint);
    return textResult({stats:payload.stats, blueprint:payload.blueprint});
  }
  if (name === "figtoblox_status") {
    const status = await bridge.request("/api/mcp/status");
    if (args.probeFigma) {
      try { status.figma = {connected: true, ...await bridge.execute(inspectCode, args.documentKey, 15000, args.sessionId)}; }
      catch (error) {
        status.figma = {connected: false, error: error.message};
        if (/expired|timeout|timed out/i.test(error.message))
          status.figma.recovery = "Bring the target Figma tab and exporter panel to the foreground. Check Bridge ON, refresh session IDs and retry this read-only probe before editing.";
      }
    }
    return textResult(status);
  }
  if (name === "figtoblox_inspect_figma") return textResult(await bridge.execute(inspectCode,args.documentKey,60000,args.sessionId));
  if (name === "figtoblox_execute_figma") return textResult(await bridge.execute(args.code, args.documentKey, args.timeoutMs,args.sessionId));
  if (name === "figtoblox_transfer_status") return textResult(await bridge.request(`/api/mcp/transfers/${args.transferId}?seq=${args.seq}`));
  if (name === "figtoblox_capture_figma") {
    const result = await bridge.execute(`
      const node = await figma.getNodeByIdAsync(${JSON.stringify(args.nodeId)});
      if (!node || !('exportAsync' in node)) throw new Error('Node cannot be captured');
      const bytes = await node.exportAsync({format: 'PNG', constraint: {type: 'SCALE', value: 1}});
      return {pngBase64: figma.base64Encode(bytes)};
    `, args.documentKey, 60000,args.sessionId);
    return {content: [{type: "image", mimeType: "image/png", data: result.pngBase64}]};
  }
  if (name === "figtoblox_send_blueprint") {
    validateBlueprint(args.blueprint);
    if (JSON.stringify(args.blueprint).includes("__FIGTOBLOX_IMG_")) throw new Error("Blueprint has unmapped image placeholders; export via send_to_roblox or map image IDs first.");
    await bridge.readyReceiver(args.receiverId);
    const result = await bridge.request("/api/export", {blueprint: args.blueprint, receiverId: args.receiverId, code: args.code, uploadImages: false, live: true});
    return textResult(summarizeExport(result));
  }
  const send = name === "figtoblox_send_to_roblox";
  if (send) await bridge.readyReceiver(args.receiverId);
  const options = {nodeId: args.nodeId, mode: args.mode || "hybrid", sizingMode: args.sizingMode || "scale", layoutPolicy:args.layoutPolicy||"fit", exportImages: send, exportScale: args.exportScale || 2};
  const payload = await bridge.exportNode(options, args.documentKey, 60000,args.sessionId);
  payload.blueprint.importPolicy=args.importPolicy||'merge';
  validateBlueprint(payload.blueprint);
  if (!send) return textResult({stats: payload.stats, warnings: payload.blueprint.warnings, blueprint: payload.blueprint});
  const result = await bridge.request("/api/export", {...payload, code: args.code, receiverId: args.receiverId, live: true, uploadImages: args.uploadImages === true}, 180000);
  return textResult(summarizeExport(result, payload.stats));
}
