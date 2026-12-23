// Runs in the Figma sandbox only for explicitly requested ZIP sidecars.
const FTBAdvanced = (() => {
  function valid(kind, value) {
    if (kind === "COLOR") return value && ["r","g","b","a"].every(k =>
      (k === "a" && value[k] === undefined) || (Number.isFinite(value[k]) && value[k] >= 0 && value[k] <= 1));
    if (kind === "FLOAT") return Number.isFinite(value);
    return (kind === "STRING" && typeof value === "string") || (kind === "BOOLEAN" && typeof value === "boolean");
  }

  function themeReader(api, theme, issue) {
    const vars = new Map(), collections = new Map();
    async function resolve(id, modes, kind, seen) {
      if (seen.has(id) || seen.size >= 32) throw Error("Cyclic or deep variable alias");
      seen.add(id);
      if (!vars.has(id)) vars.set(id, await api.getVariableByIdAsync(id));
      const v = vars.get(id);
      if (!v || v.resolvedType !== kind) throw Error("Missing or incompatible variable");
      const cid = v.variableCollectionId;
      if (!collections.has(cid)) collections.set(cid, await api.getVariableCollectionByIdAsync(cid));
      const collection = collections.get(cid);
      if (!collection) throw Error("Missing collection");
      const mode = modes[cid] || collection.defaultModeId;
      let value = v.valuesByMode[mode], alias;
      if (value && value.type === "VARIABLE_ALIAS") {
        alias = await resolve(value.id, modes, kind, seen);
        value = theme.tokens[alias].value;
      }
      if (!valid(kind,value)) throw Error("Missing or invalid value for mode " + mode);
      const token = {name:v.name, kind, mode, value};
      if (alias) token.alias = alias;
      // A semantic token can resolve differently in nested frames with a different primitive mode.
      const key = encodeURIComponent(v.key || id) + "@" + encodeURIComponent(mode) + (alias ? "/" + alias : "");
      if (theme.tokens[key] && JSON.stringify(theme.tokens[key]) !== JSON.stringify(token))
        throw Error("Conflicting variable identity");
      theme.tokens[key] = token;
      return key;
    }
    return async (node,spec) => {
      const text = /^Text/.test(spec.className), image = /^Image/.test(spec.className);
      const binds = node.boundVariables || {};
      async function add(binding, property, kind) {
        if (!binding) return;
        try {
          if (!property || !binding.id) throw Error("Unsupported binding");
          const key = await resolve(binding.id,node.resolvedVariableModes || {},kind,new Set());
          theme.bindings.push({id:node.id,property,key});
        } catch (e) { issue(node,property || "binding",String(e)); }
      }
      for (const field of Object.keys(binds)) {
        if (field === "visible") await add(binds[field],"Visible","BOOLEAN");
        else if (field === "characters" && text) await add(binds[field],"Text","STRING");
        else if (field === "fontSize" && text) await add(binds[field],"TextSize","FLOAT");
        else if (field !== "fills") issue(node,field,"Unsupported binding");
      }
      const paints = Array.isArray(node.fills) ? node.fills.filter(p => p.visible !== false) : [];
      const color = paints.length === 1 && paints[0].type === "SOLID" && paints[0].boundVariables && paints[0].boundVariables.color;
      if (color && !image) await add(color,text ? "TextColor3" : "BackgroundColor3","COLOR");
      else if (binds.fills || color) issue(node,"fills","Keep baked or mixed paint");
    };
  }

  const isButton = spec => spec && /^(Image|Text)Button$/.test(spec.className);
  function stateName(node) {
    const names = {Default:"default",Rest:"default",Hover:"hover",Focused:"focus",Focus:"focus",
      Press:"press",Pressed:"press",Selected:"selected",Disabled:"disabled",Busy:"pending",Loading:"pending",Pending:"pending"};
    const raw = (node.variantProperties || {}).State;
    return Object.prototype.hasOwnProperty.call(names,raw) ? names[raw] : null;
  }
  async function button(node,spec,specs,data,issue) {
    if (node.type !== "INSTANCE" || !spec) return;
    let main;
    try { main = await node.getMainComponentAsync(); }
    catch { return issue(node,"button","Unavailable main component"); }
    const family = main && main.parent;
    if (!family || family.type !== "COMPONENT_SET" || family.name !== "Button/Primary") return;
    if (!isButton(spec)) return issue(node,"button","Export as an editable _button");
    const face = n => (n.children || []).find(child => child.name === "Face") || n;
    const target = face(node);
    if (!specs.has(target.id)) return issue(node,"button","Face is baked or missing");
    const colors = {};
    for (const variant of family.children) {
      const state = stateName(variant);
      if (!state) continue;
      if (colors[state]) return issue(node,"button","Ambiguous State variants");
      const fills = face(variant).fills;
      const paint = Array.isArray(fills) && fills.length === 1 && fills[0];
      if (paint && paint.type === "SOLID" && paint.visible !== false && valid("COLOR",paint.color))
        colors[state] = paint.color;
      else issue(node,state,"Expected a solid Face");
    }
    if (!colors.default) return issue(node,"button","Missing default color");
    for (const state of ["focus","press","disabled","selected","pending"])
      if (!colors[state]) issue(node,state,"Fallback to default face or hover");
    data.items[node.id] = {face:target.id,colors,initial:stateName(main) || "default"};
  }
  function navigation(root, specs, data, issue) {
    const panels = new Set();
    for (const child of root.children || []) {
      const spec = specs.get(child.id);
      if (spec && /^(Frame|CanvasGroup|ScrollingFrame)$/.test(spec.className) && !spec.attributes.FigmaAction) {
        panels.add(child.id);
        data.panels.push(child.id);
      }
    }
    if (!panels.size) issue(root,"navigation","Expected direct editable panel children");
    return (node,spec,panel) => {
      const reactions = node.reactions || [];
      if (!reactions.length) return;
      const reject = reason => issue(node,"custom",reason + " · wire in developer code");
      if (!isButton(spec) || !panels.has(panel)) return reject("Expected a GuiButton inside a panel");
      if (spec.attributes.FigmaAction) return reject("Existing action tag owns button");
      const reaction = reactions[0];
      const actions = reaction.actions || (reaction.action ? [reaction.action] : []);
      if (reactions.length !== 1 || !reaction.trigger || reaction.trigger.type !== "ON_CLICK" || actions.length !== 1)
        return reject("Expected one click with one action");
      const action = actions[0];
      const route = {panel};
      if (action.type === "CLOSE" || action.type === "BACK") route.kind = action.type.toLowerCase();
      else if (action.type === "NODE" && ["OVERLAY","NAVIGATE","SWAP"].includes(action.navigation)) {
        if (!panels.has(action.destinationId) || action.destinationId === panel) return reject("Invalid or external destination");
        route.target = action.destinationId;
        route.kind = action.navigation === "OVERLAY" ? "open" : "tab";
        route.replace = action.navigation === "SWAP";
        route.keepScroll = action.preserveScrollPosition === true;
        const t = action.transition;
        if (t && t.type === "DISSOLVE" && specs.get(route.target).className === "CanvasGroup" && Number.isFinite(t.duration)) {
          route.fade = Math.max(0,Math.min(1,t.duration));
        } else if (t && t.type !== "INSTANT") issue(node,"transition","Unsupported transition or missing CanvasGroup. Using instant");
      } else return reject("Unsupported action " + action.type);
      data.actions[node.id] = route;
    };
  }
  async function collect(root, blueprint, options, api) {
    const specs = new Map(), out = {version:1,issues:[]};
    const issue = (node,field,reason) => out.issues.push({id:node.id,field,reason});
    function index(spec) {
      if (spec.attributes && spec.attributes.FigmaNodeId) specs.set(spec.attributes.FigmaNodeId,spec);
      for (const child of spec.children || []) index(child);
    }
    index(blueprint.root);
    if (options.buttons) out.Buttons = {version:1,items:{}};
    const theme = options.theme && themeReader(api,out.Theme = {version:1,tokens:{},bindings:[]},issue);
    const route = options.routes && navigation(root,specs,out.Routes = {version:1,panels:[],actions:{}},issue);
    async function visit(node,panel) {
      const spec = specs.get(node.id);
      if (route) route(node,spec,panel);
      if (spec && theme) await theme(node,spec);
      else if (theme && node.boundVariables && Object.keys(node.boundVariables).length)
        issue(node,"binding","Layer was excluded or flattened");
      if (options.buttons) await button(node,spec,specs,out.Buttons,issue);
      for (const child of node.children || []) await visit(child,node === root ? child.id : panel);
    }
    await visit(root);
    return out;
  }
  return {collect};
})();
