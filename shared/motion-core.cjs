/* Shared pure motion contract/evaluator. Embedded in Figma sandbox and preview. */
var FigtoBloxMotion = (() => {
  const presets = typeof FTB_MOTION_PRESETS !== "undefined" ? FTB_MOTION_PRESETS : require("./motion-presets.json");
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const finite = (x, name, a, b) => {
    if (typeof x !== "number" || !Number.isFinite(x) || x < a || x > b) throw new Error(`${name} must be ${a}..${b}`);
    return x;
  };
  function normalize(input, nodeId) {
    if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("Motion must be an object");
    const preset = Object.prototype.hasOwnProperty.call(presets,input.preset) && presets[input.preset];
    if (!preset) throw new Error("Unsupported motion preset: " + input.preset);
    const out = {
      id: String(input.id || input.preset).slice(0, 100), targetNodeId: String(nodeId || input.targetNodeId || ""),
      preset: input.preset, trigger: input.trigger || preset.trigger,
      durationMs: input.durationMs ?? preset.durationMs, delayMs: input.delayMs ?? 0,
      repeatCount: input.repeatCount ?? preset.repeatCount ?? 0, reverses: input.reverses ?? false,
      easing: {style: input.easing?.style || (preset.trigger === "idle" ? "Linear" : "Quad"), direction: input.easing?.direction || "Out"},
      parameters: {...preset.parameters, ...input.parameters},
    };
    if (!out.targetNodeId) throw new Error("Motion targetNodeId is required");
    if (!["hover", "press", "show", "hide", "idle"].includes(out.trigger)) throw new Error("Unsupported motion trigger");
    if (input.preset === "buttonScale" && !["hover", "press"].includes(out.trigger)) throw new Error("Button motion needs hover or press trigger");
    if (["float", "spin", "shine", "drift", "flow", "beam"].includes(out.preset) && out.trigger !== "idle") throw new Error("Loop preset needs idle trigger");
    if (["modal", "slide"].includes(out.preset) && !["show", "hide"].includes(out.trigger)) throw new Error("Visibility motion needs show or hide trigger");
    if (["modal", "slide", "buttonScale"].includes(out.preset) && (out.repeatCount !== 0 || out.reverses)) throw new Error("State transitions cannot repeat or reverse");
    finite(out.durationMs, "durationMs", 20, 60000); finite(out.delayMs, "delayMs", 0, 60000);
    finite(out.repeatCount, "repeatCount", -1, 100); if (!Number.isInteger(out.repeatCount)) throw new Error("repeatCount must be an integer");
    if (typeof out.reverses !== "boolean") throw new Error("reverses must be boolean");
    if (!["Linear", "Quad", "Sine"].includes(out.easing.style) || !["In", "Out", "InOut"].includes(out.easing.direction)) throw new Error("Unsupported easing");
    const ranges = {scaleTo:[0.5,2],pressScale:[0.5,1.5],scaleFrom:[0.05,2],x:[-4096,4096],y:[-4096,4096],degrees:[-3600,3600],opacity:[0,1],width:[0.01,1],count:[1,8]};
    for (const [key, value] of Object.entries(out.parameters)) {
      if (!(key in preset.parameters)) throw new Error("Parameter does not belong to preset: " + key);
      if (key === "unit") { if (!["designPx", "parentFraction"].includes(value)) throw new Error("Unknown translation unit"); }
      else { if (!ranges[key]) throw new Error("Unknown motion parameter: " + key); finite(value, key, ...ranges[key]); }
    }
    if (out.parameters.count !== undefined && !Number.isInteger(out.parameters.count)) throw new Error("Beam count must be an integer");
    if (out.parameters.unit === "parentFraction" && (Math.abs(out.parameters.x || 0) > 4 || Math.abs(out.parameters.y || 0) > 4)) throw new Error("Parent fraction must be -4..4");
    return out;
  }
  function validateList(list, nodeId) {
    if (!Array.isArray(list) || list.length > 8) throw new Error("Each node supports at most 8 motions");
    const result = list.map(m => normalize(m, nodeId));
    const seen = new Set();
    const channels = {buttonScale:"scale",modal:"visibility",slide:"visibility",float:"position",spin:"rotation",shine:"overlay",drift:"position",flow:"gradient",beam:"overlay"};
    for (const m of result) {
      const key = channels[m.preset];
      if (seen.has(key)) throw new Error("Conflicting motion channel: " + key);
      seen.add(key);
    }
    return result;
  }
  function ease(t, style = "Quad", direction = "Out") {
    t = clamp(t, 0, 1);
    const f = x => style === "Linear" ? x : style === "Sine" ? 1 - Math.cos(x * Math.PI / 2) : x * x;
    return direction === "In" ? f(t) : direction === "Out" ? 1 - f(1 - t) : t < 0.5 ? f(t * 2) / 2 : 1 - f((1 - t) * 2) / 2;
  }
  function timing(m, elapsedMs) {
    const t = Math.max(0, elapsedMs - m.delayMs), span = m.durationMs * (m.reverses ? 2 : 1);
    const done = m.repeatCount >= 0 && t >= span * (m.repeatCount + 1);
    let phase = done ? (m.reverses ? 0 : 1) : (t % span) / m.durationMs;
    if (phase > 1) phase = 2 - phase;
    return {phase, value: ease(phase, m.easing.style, m.easing.direction), done, waiting: elapsedMs < m.delayMs};
  }
  function evaluate(m, elapsedMs, state = "active") {
    const time = timing(m, elapsedMs), t = time.value, p = m.parameters;
    const out = {scale:1, x:0, y:0, rotation:0, alpha:1, phase:time.phase, done:time.done};
    if (m.preset === "buttonScale") out.scale = state === "rest" ? 1 : state === "press" ? p.pressScale : p.scaleTo;
    else if (m.preset === "modal") { out.scale = p.scaleFrom + (1-p.scaleFrom)*t; out.alpha = t; }
    else if (m.preset === "slide") { out.x=(p.x||0)*(1-t); out.y=(p.y||0)*(1-t); out.alpha=t; }
    else if (m.preset === "float") { out.x=(p.x||0)*Math.sin(time.phase*Math.PI*2); out.y=(p.y||0)*Math.sin(time.phase*Math.PI*2); }
    else if (m.preset === "spin" || m.preset === "flow") out.rotation=p.degrees*time.phase;
    else if (m.preset === "drift") { out.x=(p.x||0)*time.phase; out.y=(p.y||0)*time.phase; }
    return out;
  }
  return {version:1, presets, normalize, validateList, ease, timing, evaluate};
})();
if (typeof module !== "undefined") module.exports = FigtoBloxMotion;
