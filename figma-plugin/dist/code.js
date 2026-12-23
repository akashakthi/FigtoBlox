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

/* Pure rules shared by the Figma sandbox, panel and offline fixtures. */
var FTBGuide = (() => {
  const version = v => /^\d+\.\d+\.\d+$/.test(v) ? v : 'unknown';
  function connection(state, doc, redact = false) {
    const p = state.panel;
    const exact = !!(p && doc && p.sessionId === doc.sessionId && p.documentKey === doc.documentKey);
    const devices = exact ? p.receivers || [] : [];
    const ready = devices.filter(d => d.ready).length;
    const missing = ['fflate','pngjs','sdk','ajv'].filter(k => version(p?.dependencies?.[k]) === 'unknown');
    const registered = state.enabled && state.polled && exact;
    const identity = registered && !redact ? ' · '+doc.fileName+' / …'+doc.sessionId.slice(-8) : '';
    const receiver = devices.map(d => (redact ? '' : 'Place '+(d.placeId || '?')+' · …'+String(d.receiverId).slice(-8)+' · ')+
      'Importer '+version(d.version)+(d.ready?' · ready':' · unavailable')).join('\n');
    const rows = [
      ['Exporter',version(state.exporter)],
      ['Bridge',!state.enabled?'Off':state.service?'Online · '+version(state.service.version):'Unavailable'],
      ['Local tools',exact?'Node '+version(p.node)+' · MCP '+version(p.connector):'Unknown'],
      ['Dependencies',!exact?'Unknown':missing.length?'Missing '+missing.join(', '):Number(p.node?.split('.')[0])>=20?'Packages present':'Check Node 20+'],
      ['Document',registered?'Registered'+identity:!state.enabled?'Off':state.polled?'Unverified':'Waiting for poll'],
      ['Last poll',state.at || 'None'],
      ['AI roundtrip',state.last || 'No acknowledged request'],
      ['Studio',receiver || (registered?'No online receiver':'Unknown')],
      ['Last receipt',state.receipt || 'No transfer in this panel']
    ];
    const advice = !state.enabled ? 'Turn Bridge on to connect. Local preview still works.' :
      !state.service ? 'Start the local bridge once, then reconnect.' :
      !registered ? 'Reopen this file’s exporter and reconnect. Restart an older bridge to load panel diagnostics.' :
      missing.length || !(Number(p.node?.split('.')[0])>=20) ? 'Check Node 20+ and run setup doctor for the active client.' :
      p.sameName>1 ? 'Several files have this name. Match the exact session in the document list.' :
      !ready ? 'Figma preview is available. For Studio, check Edit mode, HTTP permissions, Live Sync and Auto-Sync.' :
      ready>1 ? 'Several receivers are ready. Match the receiver ID before any transfer.' :
      'Verify the selected frame in Tree. Check warnings before sending.';
    return {rows,advice};
  }

  const known = new Set(('button btn img bake raster image scroll textbox input grid list exclude ignore gray uilist uigrid '+
    'scrollingframe scrollx scrolly imagebutton imagelabel textbutton viewportframe vpf canvasgroup canvas panel modal close exit tab '+
    'open toggle bind hover press active disabled 3d tilt shiny glint spin float pop pulse gleam billboard surface prompt').split(' '));
  function solid(n){
    if(!Array.isArray(n?.fills) || n.fills.length!==1) return null;
    const f=n.fills[0];
    return f.type==='SOLID' && f.visible!==false && (f.opacity??1)===1 && (n.opacity??1)===1 ? f : null;
  }
  function luminance(rgb){
    const c=[rgb.r,rgb.g,rgb.b].map(v=>v<=0.04045?v/12.92:Math.pow((v+0.055)/1.055,2.4));
    return c[0]*0.2126+c[1]*0.7152+c[2]*0.0722;
  }
  function lint(root, bp, missingMasters = new Set()){
    const issues=[], byId=new Map();
    function index(n){
      if(!n)return;
      byId.set(n.attributes?.FigmaNodeId,n);
      for(const c of n.children||[])index(c);
    }
    index(bp?.root);
    function walk(n,parent,insideBake){
      if(!n || n.visible===false)return;
      const name=String(n.name||''), out=byId.get(n.id);
      const addIssue=(code,message,suggestion=false,fix=null)=>{
        issues.push({id:n.id,name,code,message,suggestion,fix});
      };
      const children=Array.from(n.children||[]).filter(c=>c.visible!==false);
      const isButton=/Button$/.test(out?.className||'') || /_(?:btn|button|imagebutton|textbutton)\b(?=_|$)|_(?:button|btn)_/i.test(name);
      if(!name.trim() || /^(?:frame|group|rectangle|layer|text|component|instance|vector)(?:\s*\d+)?$/i.test(name)){
        const candidate=(n.type==='TEXT'?'Label':isButton?'Action':'Section')+' '+String(n.id).replace(/[^a-z0-9]+/gi,'-');
        addIssue('GENERIC_NAME','Use a name that explains the layer’s job.',true,candidate);
      }
      const names=new Set();
      for(const c of children){
        if(names.has(c.name)) issues.push({id:c.id,name:c.name,code:'DUPLICATE_NAME',message:'Repeated sibling name in '+name+'. Use distinct role names.'});
        names.add(c.name);
      }
      for(const part of name.split('_').slice(1)){
        const [tag,arg]=part.toLowerCase().split(':');
        if(!known.has(tag))addIssue('UNKNOWN_TAG','_'+tag+' has no exporter rule. Check spelling or use spaces for ordinary words.',true);
        if(['open','toggle','bind'].includes(tag)&&!arg)addIssue('MISSING_PROPERTY','Give _'+tag+' an explicit :target or :binding.');
      }
      if(n.type==='TEXT' && !String(n.characters||'').trim())addIssue('EMPTY_LABEL','Add copy or bind the empty label.',true);
      if(n.type==='INSTANCE' && missingMasters.has(n.id))addIssue('MISSING_COMPONENT','Source component unavailable. Check library access and relink the instance.');
      if(n.type==='FRAME' && (n.getPluginData?.('figtoblox_instance_source') || n.detachedInfo))
        addIssue('DETACHED_INSTANCE','A former instance is now a frame. Compare to the main component and restore the instance if appropriate.',true);
      if(n.type==='COMPONENT_SET'){
        const states=children.map(c=>c.name.toLowerCase()).join(' ');
        const missing=['default','hover','press','focus','disabled'].filter(s=>!states.includes(s));
        if(missing.length && /button|action/i.test(name))addIssue('MISSING_STATES','Review missing variants · '+missing.join(', '),true);
      }
      const fg=solid(n), bg=solid(parent);
      if(fg && !n.fillStyleId && !fg.boundVariables?.color && !n.boundVariables?.fills?.length)
        addIssue('LOCAL_COLOR','Consider a shared paint style or a color variable.',true);
      if(n.type==='TEXT' && fg && bg){
        const a=luminance(fg.color), b=luminance(bg.color);
        const ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
        if(ratio<(typeof n.fontSize==='number' && n.fontSize>=24?3:4.5))
          addIssue('CONTRAST','Estimated '+ratio.toFixed(2)+':1 on the parent fill. Check the actual backdrop and increase contrast.',true);
      }
      if(n.hasMissingFont)addIssue('MISSING_FONT','Install the missing font or choose an available family.');
      if(n.isTruncated===true)addIssue('TRUNCATED','Figma reports truncated text. Expand the text box or shorten the copy.');
      if(isButton && (n.width<44||n.height<44))addIssue('SMALL_TARGET','Check touch input. Target is '+Math.round(n.width)+' × '+Math.round(n.height)+' design units.',true);
      if(insideBake && (isButton||n.reactions?.length))addIssue('BAKED_CONTROL','Move this control outside '+insideBake+' or bake only its decoration.');
      if(n.layoutMode && n.layoutMode!=='NONE' && [n.itemSpacing,n.paddingTop,n.paddingLeft,n.paddingRight,n.paddingBottom]
        .some(v=>typeof v==='number' && v>=0 && v%4!==0))addIssue('SPACING','Check padding and gaps against your spacing scale. This check suggests multiples of four.',true);
      if((/_((ui)?grid)\b/i.test(name)||n.layoutMode==='GRID') && children.some(c=>Math.abs(c.width-children[0].width)>1 || Math.abs(c.height-children[0].height)>1))
        addIssue('IRREGULAR_GRID','Cells have different sizes. Normalize cells or review the free-position fallback.');
      if(parent && !n.rotation && !parent.rotation){
        const scroll=byId.get(parent.id)?.className==='ScrollingFrame'||/_scroll/i.test(parent.name)||/^(VERTICAL|HORIZONTAL|BOTH)/.test(parent.overflowDirection);
        const axis=/_scrollx/i.test(parent.name)?'HORIZONTAL':/^HORIZONTAL/.test(parent.overflowDirection)?'HORIZONTAL':
          /^BOTH/.test(parent.overflowDirection)?'BOTH':'VERTICAL';
        const horizontal=n.x<-.5||n.x+n.width>parent.width+.5;
        const vertical=n.y<-.5||n.y+n.height>parent.height+.5;
        if(scroll && (n.x<-.5||n.y<-.5||(axis==='VERTICAL'&&horizontal)||(axis==='HORIZONTAL'&&vertical)))
          addIssue('SCROLL_ITEM','Item extends outside the reachable axis. Check padding, canvas and scroll direction.');
        if(!scroll && parent.clipsContent && (horizontal||vertical))
          addIssue('CLIPPED','Layer extends beyond the clipping frame '+parent.name+'. Check size, wrapping and alignment.');
      }
      const bake=out?.attributes?.FTB_ExportDecision==='artwork'||/_(bake|img|image|raster)\b/i.test(name);
      for(const c of children)walk(c,n,insideBake||(bake?name:''));
    }
    walk(root,null,'');
    for(const w of bp?.warnings||[]) if(w.code==='FONT_FALLBACK')
      issues.push({id:w.nodeId||root.id,name:byId.get(w.nodeId)?.name||root.name,code:w.code,message:w.detail+' Check line wraps after substitution.'});
    return issues;
  }

  return {connection, lint};
})();

// Plans are scoped to the current page and the exact reviewed options.
const guideKey = 'figtoblox_starter_v1';
const guideFonts = [{family:'Inter',style:'Regular'},{family:'Inter',style:'Bold'}];
let pendingStarter = null;
function guidePlan(input, api) {
  if (!['Settings','Inventory'].includes(input.sample)) throw Error('Choose a sample.');
  const page = input.page ? api.root.children.find(p=>p.getPluginData(guideKey)==='starter') : api.currentPage;
  const all = page ? page.children : [];
  const specs = [
    ...(input.cover ? [['cover','00 · Cover',600,300]] : []),
    ['foundations','04 · Foundations',600,300],
    ['action','Primary_button',196,52],
    [input.sample,input.sample+'_panel',600,360],
    ...(input.devices ? [['mobile','Phone · Landscape',844,390],['desktop','Desktop',1440,900],['console','Console',1920,1080]] : [])
  ];
  // A name match without ownership is never sufficient to reuse or replace a user's work.
  const items = specs.map(([key,name,w,h])=>{
    const matches = all.filter(n=>n.getPluginData(guideKey)===key);
    if (matches.length>1) throw Error('Several generated copies of '+name+'. Resolve duplicates before continuing.');
    const existing=matches[0];
    if (existing && key==='action' && existing.type!=='COMPONENT') throw Error('Restore the original button component first.');
    if (!existing && all.some(n=>n.name===name)) throw Error(name+' already exists. Choose a dedicated page or rename the conflict.');
    return {key,name,w,h,existing:existing?.id || null};
  });
  const target=page?.name || 'FigtoBlox · Starter';
  if (!page && api.root.children.some(p=>p.name===target)) throw Error('A page already uses the starter name. Use the current page instead.');
  return {source:api.currentPage.id,pageId:page?.id||null,target,items};
}

async function runStarter(msg,api) {
  const input=msg.options;
  const destination=input.page ? api.root.children.find(p=>p.getPluginData(guideKey)==='starter') : api.currentPage;
  if(destination && destination!==api.currentPage) await destination.loadAsync();
  const plan=guidePlan(input,api);
  const signature=JSON.stringify([plan,input]);
  if(msg.type==='GUIDE_PLAN'){
    pendingStarter=signature;
    return plan;
  }
  if(!pendingStarter || pendingStarter!==signature) throw Error('The page or options changed. Preview again.');
  pendingStarter=null;
  const todo=plan.items.filter(s=>!s.existing);
  if(!todo.length) return plan;
  await Promise.all(guideFonts.map(f=>api.loadFontAsync(f)));
  if(JSON.stringify([guidePlan(input,api),input])!==signature)throw Error('The page changed. Preview again.');
  const created=[];
  const keep=node=>{created.push(node); return node;};
  const paint=hex=>[{type:'SOLID',color:{r:((hex>>16)&255)/255,g:((hex>>8)&255)/255,b:(hex&255)/255}}];
  const ink=0x17243c, paper=0xf3f6fb, gold=0xffda38, blue=0x2975e0;
  function place(parent,node,name,x,y,w,h,fill){
    parent.appendChild(node);
    node.name=name; node.x=x; node.y=y;
    node.resize(w,h); node.fills=paint(fill);
    return node;
  }
  function label(parent,name,content,x,y,size,color=ink){
    const node=keep(api.createText());
    parent.appendChild(node);
    node.name=name;node.fontName=guideFonts[size>=18?1:0];node.fontSize=size;
    node.characters=content;node.fills=paint(color);node.x=x;node.y=y;
    return node;
  }
  try {
    const page=destination || keep(api.createPage());
    if(!destination){page.name=plan.target;page.setPluginData(guideKey,'starter');}
    let x=page.children.reduce((right,n)=>Math.max(right,n.x+n.width+96),0);
    let action=page.children.find(n=>n.getPluginData(guideKey)==='action');
    for(const item of todo){
      const {key,name,w,h}=item;
      const node=place(page,keep(key==='action'?api.createComponent():api.createFrame()),name,x,0,w,h,
        key==='cover'?ink:key==='action'?gold:paper);
      node.setPluginData(guideKey,key);
      x+=w+96;
      if(key==='action'){
        action=node; label(node,'Label','Continue',56,14,18);
      }else if(key==='cover'){
        label(node,'Kicker','FIGTOBLOX    /    FIRST PROJECT',36,36,16,gold);
        label(node,'Title','Game UI study',36,118,48,0xffffff);
        label(node,'Brief','Review layout, input and handoff before export.',36,210,18,0xffffff);
      }else if(key==='foundations'){
        label(node,'Title','Type & color',32,24,32);
        label(node,'Body','Inter Regular 16     /     Inter Bold 24     /     Spacing 8, 16, 24',32,84,16);
        [ink,blue,gold].forEach((color,i)=>{
          const title=['Ink','Focus','Action'][i];
          place(node,keep(api.createRectangle()),title,32+i*180,144,160,72,color);
          label(node,title+' name',title,32+i*180,228,16);
        });
      }else if(key===input.sample){
        label(node,'Title',input.sample,32,24,32);
        const labels=key==='Settings'?['Music','Graphics','Reduced motion']:['Reef Blade','Patrol Saber','Training scroll'];
        const values=key==='Settings'?['On','High','Off']:['Selected','Equipped','12 left'];
        labels.forEach((text,i)=>{
          const row=place(node,keep(api.createFrame()),text+' row',32,88+i*56,536,48,0xffffff);
          label(row,'Name',text,16,12,18);
          label(row,'Value',values[i],416,14,16);
        });
        const button=keep(action.createInstance());
        node.appendChild(button);button.setPluginData?.('figtoblox_instance_source',action.id);button.x=368;button.y=284;
      }else{
        const margin=key==='console'?80:32;
        const safe=place(node,keep(api.createFrame()),'Safe area',margin,margin,w-margin*2,h-margin*2,0xffffff);
        label(safe,'Input',key==='console'?'Gamepad':key==='mobile'?'Touch':'Mouse & keyboard',24,24,24);
      }
    }
    if(page!==api.currentPage)await api.setCurrentPageAsync(page);
    const sample=page.children.find(n=>n.getPluginData(guideKey)===input.sample);
    if(sample){page.selection=[sample];api.viewport.scrollAndZoomIntoView([sample]);}
    api.commitUndo?.();
    return plan;
  } catch(error){
    for(const node of created.reverse())if(!node.removed)node.remove();
    throw error;
  }
}
async function guideChecks(root,bp) {
  const missing=new Set();
  // Dynamic-page documents require async component lookups. Skip hidden branches.
  const stack=[root], instances=[];
  while(stack.length){
    const n=stack.pop();
    if(n.visible===false)continue;
    if(n.type==='INSTANCE' && n.getMainComponentAsync)instances.push(n);
    for(const c of n.children||[])stack.push(c);
  }
  for(let i=0;i<instances.length;i+=16){
    await Promise.all(instances.slice(i,i+16).map(async n=>{
      try { if(!await n.getMainComponentAsync())missing.add(n.id); }
      catch { missing.add(n.id); }
    }));
  }
  return FTBGuide.lint(root,bp,missing);
}
function guideValue(node,ctx,key){
  const t=ctx.trial;
  return t && t.id===node.id && t.key===key ? t.value : node.getPluginData?.(key);
}

let pendingFix=null;
function prepareFix(node,msg,root){
  let cursor=node;
  while(cursor && cursor!==root){
    if(cursor.locked || cursor.type==='INSTANCE')throw Error('Edit the unlocked source component first.');
    cursor=cursor.parent;
  }
  if(!cursor || root.locked || root.type==='INSTANCE'&&node!==root)throw Error('Selection changed or locked. Recheck the source.');
  let key='figtoblox_override', value=msg.value;
  if(msg.kind==='rename'){
    key='name';
    if(node.name!==msg.original)throw Error('Name changed. Run Checks again.');
    if(typeof value!=='string' || !value.trim() || value.length>72 || /[_\u0000-\u001f]/.test(value))throw Error('Use 1–72 characters without tags or line breaks.');
    if(node.parent?.children?.some(n=>n!==node && n.name===value))throw Error('That name already exists.');
  }else if(msg.kind==='scroll-fix'||msg.kind==='scroll-reset'){
    key='figtoblox_scroll_fix';
    const {x,y,width,height,parent:p}=node;
    if(msg.kind==='scroll-fix'&&!(x>=0 && y>=0 && x<p.width && y<p.height))throw Error('Move this layer inside its parent first.');
    value=msg.kind==='scroll-reset'?'':JSON.stringify({sourceW:width,sourceH:height,w:Math.min(width,p.width-x),h:Math.min(height,p.height-y)});
  }else if(msg.kind!=='override'||!['auto','button','image','scroll','textbox','textlabel','frame','canvas','viewport','exclude'].includes(value)){
    throw Error('Unsupported change.');
  }
  const old=key==='name'?node.name:node.getPluginData(key);
  return {key,value,old,id:node.id,name:node.name,root:root.id};
}

async function guideFix(msg){
  const revision=selectionPreviewRevision;
  const node=await figma.getNodeByIdAsync(msg.nodeId);
  const root=figma.currentPage.selection[0];
  if(!node || !root || msg.root!==root.id || msg.revision!==revision)throw Error('Selection changed. Recheck the frame.');
  const change=prepareFix(node,msg,root);
  const result=await buildBlueprintFromSelection({mode:exportMode,exportImages:false,trial:change});
  if(!result.ok && result.excludedNodeId!==root.id)throw Error(result.error);
  if(revision!==selectionPreviewRevision || root!==figma.currentPage.selection[0] ||
      JSON.stringify(change)!==JSON.stringify(prepareFix(node,msg,root)))throw Error('Source changed. Preview again.');
  const ticket=JSON.stringify([revision,change,result.blueprint?.root,result.blueprint?.warnings]);
  if(msg.type==='GUIDE_FIX_PLAN'){
    pendingFix=ticket;
    const stack=result.ok?[result.blueprint.root]:[];
    let target;
    while(stack.length){
      const n=stack.pop();
      if(n.attributes?.FigmaNodeId===node.id){target=n;break;}
      for(const c of n.children||[])stack.push(c);
    }
    const size=target?.properties?.Size;
    const effect=target ? target.className+(size?' · '+size.w+' × '+size.h:'') : 'Excluded or inside artwork';
    const warnings=(result.blueprint?.warnings||[]).filter(w=>w.nodeId===node.id).map(w=>w.detail);
    return [change.name+' → '+(change.value||'Reset'),effect,...warnings].join('\n');
  }
  if(!pendingFix || ticket!==pendingFix)throw Error('Preview changed. Review this fix again.');
  pendingFix=null;
  if(change.key==='name')node.name=change.value;
  else node.setPluginData(change.key,change.value);
  figma.commitUndo?.();
  return 'Applied. Use Figma Undo to restore the previous value.';
}

const FTB_MOTION_PRESETS = {
  "buttonScale": {"label":"Button hover / press","trigger":"hover","durationMs":150,"parameters":{"scaleTo":1.06,"pressScale":0.94}},
  "buttonTilt": {"label":"Button hover tilt","trigger":"hover","durationMs":180,"easing":{"style":"Spring","direction":"Out"},"parameters":{"degrees":-3,"pressDegrees":0}},
  "pop": {"label":"Spring pop + fade","trigger":"show","durationMs":360,"easing":{"style":"Spring","direction":"Out"},"parameters":{"scaleFrom":0.82}},
  "pulse": {"label":"Gentle breathing scale","trigger":"idle","durationMs":2400,"repeatCount":-1,"parameters":{"amplitude":0.025}},
  "modal": {"label":"Modal pop + fade","trigger":"show","durationMs":280,"parameters":{"scaleFrom":0.88}},
  "slide": {"label":"Slide + fade","trigger":"show","durationMs":300,"parameters":{"x":0,"y":40,"unit":"designPx"}},
  "float": {"label":"Float","trigger":"idle","durationMs":2200,"repeatCount":-1,"parameters":{"x":0,"y":8,"unit":"designPx"}},
  "spin": {"label":"Spin","trigger":"idle","durationMs":4000,"repeatCount":-1,"parameters":{"degrees":360}},
  "shine": {"label":"Shine sweep","trigger":"idle","durationMs":2000,"repeatCount":-1,"parameters":{"opacity":0.32,"width":0.22}},
  "drift": {"label":"Drifting texture","trigger":"idle","durationMs":4000,"repeatCount":-1,"parameters":{"x":64,"y":0,"unit":"designPx"}},
  "flow": {"label":"Gradient flow","trigger":"idle","durationMs":3000,"repeatCount":-1,"parameters":{"degrees":360}},
  "beam": {"label":"Beam formation","trigger":"idle","durationMs":3000,"repeatCount":-1,"parameters":{"opacity":0.22,"width":0.08,"count":4}}
}
;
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
      easing: {style: input.easing?.style || preset.easing?.style || (preset.trigger === "idle" ? "Linear" : "Quad"), direction: input.easing?.direction || preset.easing?.direction || "Out"},
      parameters: {...preset.parameters, ...input.parameters},
    };
    if (!out.targetNodeId) throw new Error("Motion targetNodeId is required");
    if (!["hover", "press", "show", "hide", "idle"].includes(out.trigger)) throw new Error("Unsupported motion trigger");
    if (["buttonScale","buttonTilt"].includes(input.preset) && !["hover", "press"].includes(out.trigger)) throw new Error("Button motion needs hover or press trigger");
    if (["float", "spin", "shine", "drift", "flow", "beam","pulse"].includes(out.preset) && out.trigger !== "idle") throw new Error("Loop preset needs idle trigger");
    if (["modal", "slide","pop"].includes(out.preset) && !["show", "hide"].includes(out.trigger)) throw new Error("Visibility motion needs show or hide trigger");
    if (["modal", "slide", "pop","buttonScale","buttonTilt"].includes(out.preset) && (out.repeatCount !== 0 || out.reverses)) throw new Error("State transitions cannot repeat or reverse");
    finite(out.durationMs, "durationMs", 20, 60000); finite(out.delayMs, "delayMs", 0, 60000);
    finite(out.repeatCount, "repeatCount", -1, 100); if (!Number.isInteger(out.repeatCount)) throw new Error("repeatCount must be an integer");
    if (typeof out.reverses !== "boolean") throw new Error("reverses must be boolean");
    if (!["Linear", "Quad", "Sine","Cubic","Back","Spring"].includes(out.easing.style) || !["In", "Out", "InOut"].includes(out.easing.direction)) throw new Error("Unsupported easing");
    const ranges = {scaleTo:[0.5,2],pressScale:[0.5,1.5],scaleFrom:[0.05,2],x:[-4096,4096],y:[-4096,4096],degrees:[-3600,3600],pressDegrees:[-30,30],amplitude:[0,0.15],opacity:[0,1],width:[0.01,1],count:[1,8]};
    for (const [key, value] of Object.entries(out.parameters)) {
      if (!(key in preset.parameters)) throw new Error("Parameter does not belong to preset: " + key);
      if (key === "unit") { if (!["designPx", "parentFraction"].includes(value)) throw new Error("Unknown translation unit"); }
      else { if (!ranges[key]) throw new Error("Unknown motion parameter: " + key); finite(value, key, ...ranges[key]); }
    }
    if (out.parameters.count !== undefined && !Number.isInteger(out.parameters.count)) throw new Error("Beam count must be an integer");
    if(out.preset==='buttonTilt')finite(out.parameters.degrees,'buttonTilt degrees',-30,30);
    if (out.parameters.unit === "parentFraction" && (Math.abs(out.parameters.x || 0) > 4 || Math.abs(out.parameters.y || 0) > 4)) throw new Error("Parent fraction must be -4..4");
    return out;
  }
  function validateList(list, nodeId) {
    if (!Array.isArray(list) || list.length > 8) throw new Error("Each node supports at most 8 motions");
    const result = list.map(m => normalize(m, nodeId));
    const seen = new Set();
    const channels = {buttonScale:"interactionScale",buttonTilt:"rotation",pulse:"idleScale",pop:"visibility",modal:"visibility",slide:"visibility",float:"position",spin:"rotation",shine:"overlay",drift:"position",flow:"gradient",beam:"overlay"};
    for (const m of result) {
      const key = channels[m.preset];
      if (seen.has(key)) throw new Error("Conflicting motion channel: " + key);
      seen.add(key);
    }
    return result;
  }
  function ease(t, style = "Quad", direction = "Out") {
    t = clamp(t, 0, 1);
    const springOut = x => (1-Math.exp(-7*x)*Math.cos(11*x))/(1-Math.exp(-7)*Math.cos(11));
    const f = x => style === "Linear" ? x : style === "Sine" ? 1 - Math.cos(x * Math.PI / 2) : style === "Cubic" ? x*x*x : style === "Back" ? x*x*((1.70158+1)*x-1.70158) : style === "Spring" ? 1-springOut(1-x) : x * x;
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
    else if (isVisibility(m)) Object.assign(out,visibility(m,t),{phase:time.phase});
    else if (m.preset === "buttonTilt") out.rotation = state === "rest" ? 0 : state === "press" ? p.pressDegrees : p.degrees;
    else if (m.preset === "pulse") out.scale=1+p.amplitude*(1-Math.cos(time.phase*Math.PI*2))/2;
    else if (m.preset === "float") { out.x=(p.x||0)*Math.sin(time.phase*Math.PI*2); out.y=(p.y||0)*Math.sin(time.phase*Math.PI*2); }
    else if (m.preset === "spin" || m.preset === "flow") out.rotation=p.degrees*time.phase;
    else if (m.preset === "drift") { out.x=(p.x||0)*time.phase; out.y=(p.y||0)*time.phase; }
    return out;
  }
  const isVisibility = m => ['modal','slide','pop'].includes(m.preset);
  function visibility(m, progress) {
    return {scale:m.preset==='slide'?1:Math.max(.01,m.parameters.scaleFrom+(1-m.parameters.scaleFrom)*progress),x:m.preset==='slide'?(m.parameters.x||0)*(1-progress):0,y:m.preset==='slide'?(m.parameters.y||0)*(1-progress):0,rotation:0,alpha:clamp(progress,0,1),phase:progress};
  }
  function recipe(name, target, saved=[]) {
    const id=target.attributes?.FigmaNodeId;
    if(!id)throw Error('Choose a Figma layer');
    let additions=[];
    if(name==='responsiveButton') {
      if(!['TextButton','ImageButton'].includes(target.className))throw Error('Pilih layer Button untuk recipe ini.');
      additions=[normalize({preset:'buttonScale',durationMs:180,easing:{style:'Spring',direction:'Out'},parameters:{scaleTo:1.04,pressScale:.96}},id),normalize({preset:'buttonTilt'},id)];
    } else if(name==='panelPop') additions=[normalize({preset:'pop'},id)];
    else if(name==='cascade') {
      const sourceLayer=n=>!n.attributes?.FigmaNodeId?.includes('::')?n:(n.children||[]).map(sourceLayer).find(Boolean);
      const children=(target.children||[]).filter(n=>n.properties?.Visible!==false).map(sourceLayer).filter(n=>n?.properties?.Visible!==false&&n?.attributes?.FigmaNodeId);
      if(!children.length)throw Error('Target perlu child layer native yang terlihat.');
      if(children.length>32)throw Error('Cascade dibatasi 32 child. Pilih container lebih kecil.');
      additions=children.map((n,i)=>normalize({preset:'pop',delayMs:i*65,durationMs:320,parameters:{scaleFrom:.9}},n.attributes.FigmaNodeId));
    } else throw Error('Unknown motion recipe');
    const replaced=new Set(additions.map(m=>m.targetNodeId));
    const result=saved.filter(m=>!replaced.has(m.targetNodeId)||(name==='responsiveButton'?!['buttonScale','buttonTilt','spin'].includes(m.preset):!isVisibility(m))).concat(additions);
    if(result.length>128)throw Error('Maksimal 128 motion per export.');
    for(const targetId of new Set(result.map(m=>m.targetNodeId)))validateList(result.filter(m=>m.targetNodeId===targetId),targetId);
    return result;
  }
  return {version:1, presets, normalize, validateList, ease, timing, evaluate, isVisibility, visibility, recipe};
})();
if (typeof module !== "undefined") module.exports = FigtoBloxMotion;

/* Figma constraint axis -> Roblox mixed UDim. Source pixels remain fixed. */
var FigtoBloxLayout=(()=>{
 function axis(position,size,parent,anchor,rule='MIN') {
  if(![position,size,parent,anchor].every(Number.isFinite)||parent<=0)throw Error('Invalid layout axis');
  if(rule==='MAX')return {ps:1,po:position-parent,ss:0,so:size};
  if(rule==='CENTER')return {ps:.5,po:position-parent/2,ss:0,so:size};
  if(rule==='STRETCH')return {ps:anchor,po:position-anchor*parent,ss:1,so:size-parent};
  if(rule==='SCALE')return {ps:position/parent,po:0,ss:size/parent,so:0};
  if(rule!=='MIN')throw Error('Unsupported constraint '+rule);
  return {ps:0,po:position,ss:0,so:size};
 }
 const resolve=(a,parent)=>({position:a.ps*parent+a.po,size:Math.max(0,a.ss*parent+a.so)});
 return {axis,resolve};
})();
if(typeof module!=='undefined')module.exports=FigtoBloxLayout;

/* Pure conversion decisions. No Figma/Roblox objects are mutated here. */
const FTBExportPolicy = (() => {
  const near = (a, b, epsilon = 0.75) => Math.abs(a - b) <= epsilon;
  const visible = node => (node.children || []).filter(c => c.visible !== false && c.getPluginData?.('figtoblox_override')!=='exclude' && !/_(exclude|ignore)(?:_|$)/i.test(c.name || ''));
  function inferGrid(children) {
    if (children.length < 3 || children.some(c => Math.abs(c.rotation || 0) > 0.01)) return null;
    const first = children[0];
    if (!first.width || !first.height || children.some(c => !near(c.width, first.width) || !near(c.height, first.height))) return null;
    const coordinates = axis => [...children.map(c => c[axis] || 0)].sort((a,b) => a-b).filter((v,i,a) => !i || !near(v,a[i-1]));
    const xs = coordinates('x'), ys = coordinates('y');
    const step = values => values.length < 2 ? 0 : values[1]-values[0];
    if (xs.some((v,i) => i && !near(v-xs[i-1], step(xs))) || ys.some((v,i) => i && !near(v-ys[i-1], step(ys)))) return null;
    if ((xs.length > 1 && step(xs) < first.width) || (ys.length > 1 && step(ys) < first.height)) return null;
    // Source order must already be row-major. Do not reorder semantic children.
    for (let i=0;i<children.length;i++) {
      if (!near(children[i].x || 0, xs[i%xs.length]) || !near(children[i].y || 0, ys[Math.floor(i/xs.length)])) return null;
    }
    return {columns: xs.length, width:first.width, height:first.height, gapX:Math.max(0,step(xs)-first.width), gapY:Math.max(0,step(ys)-first.height), left:xs[0],top:ys[0]};
  }
  function layout(node, tags = {}) {
    const children = visible(node), direction = node.layoutMode === 'HORIZONTAL' ? 'H' : 'V';
    const overflow = node.overflowDirection || 'NONE';
    const scroll = tags.isScroll || ['HORIZONTAL','VERTICAL','BOTH'].includes(overflow) || /SCROLLING/.test(overflow);
    const scrollAxis = tags.scrollAxis || (['HORIZONTAL','HORIZONTAL_SCROLLING'].includes(overflow) ? 'X' : ['BOTH','HORIZONTAL_AND_VERTICAL_SCROLLING'].includes(overflow) ? 'XY' : 'Y');
    const auto = ['HORIZONTAL','VERTICAL','GRID'].includes(node.layoutMode);
    const absolute = children.some(c => c.layoutPositioning === 'ABSOLUTE');
    const rotated = children.some(c => Math.abs(c.rotation || 0) > 0.01);
    const mask = children.some(c => c.isMask);
    const fallback = auto && (absolute || rotated || mask);
    const inferred = scroll && !auto && !mask ? inferGrid(children) : null;
    const wantGrid = tags.isGrid || node.layoutMode === 'GRID' || (node.layoutWrap === 'WRAP' && inferGrid(children));
    let grid = null;
    if (!fallback && (wantGrid || inferred)) {
      const first=children[0];
      grid=inferred || inferGrid(children);
      if (!grid && first && children.every(c=>near(c.width,first.width)&&near(c.height,first.height))) {
        const gx=Number(node.itemSpacing)||0,gy=Number(node.counterAxisSpacing??gx)||0;
        grid={columns:Math.max(1,Number(node.gridColumnCount)||Math.floor(((node.width||1)-(node.paddingLeft||0)-(node.paddingRight||0)+gx)/(first.width+gx))),width:first.width,height:first.height,gapX:gx,gapY:gy,left:node.paddingLeft||0,top:node.paddingTop||0};
      }
    }
    const list = !fallback && !grid && (tags.isList || ['HORIZONTAL','VERTICAL'].includes(node.layoutMode));
    return {scroll,scrollAxis,grid,list,direction,wrap:list&&node.layoutWrap==='WRAP',spaceBetween:node.primaryAxisAlignItems==='SPACE_BETWEEN',fallback: fallback ? 'absolute, rotated or masked children' : wantGrid&&!grid ? 'unequal grid cells' : null,children};
  }
  function geometry(node) {
    const w=Number(node.width)||0,h=Number(node.height)||0,t=node.relativeTransform;
    if (Array.isArray(t)&&t.length===2) {
      const [a,c,x]=t[0],[b,d,y]=t[1],sx=Math.hypot(a,b),sy=Math.hypot(c,d);
      return {x:x+a*w/2+c*h/2,y:y+b*w/2+d*h/2,w:w*sx,h:h*sy,rotation:Math.atan2(b,a)*180/Math.PI,anchor:[.5,.5],reflected:a*d-b*c<0,skew:Math.abs(a*c+b*d)>0.001};
    }
    return {x:Number(node.x)||0,y:Number(node.y)||0,w,h,rotation:-(Number(node.rotation)||0)};
  }
  function textCase(text, mode) {
    if(mode==='UPPER')return text.toUpperCase();
    if(mode==='LOWER')return text.toLowerCase();
    if(mode==='TITLE')return text.replace(/\b\p{L}/gu,c=>c.toUpperCase());
    return text;
  }
  const escape = text => String(text).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  function richText(segments, resolveFont) {
    return segments.map(s=>{
      const font=resolveFont(s.fontName?.family,s.fontName?.style),fill=(s.fills||[]).find(f=>f.visible!==false&&f.type==='SOLID');
      let text=escape(textCase(s.characters,s.textCase));
      if(s.textDecoration==='UNDERLINE')text='<u>'+text+'</u>';
      if(s.textDecoration==='STRIKETHROUGH')text='<s>'+text+'</s>';
      if(font.style==='Italic')text='<i>'+text+'</i>';
      const weight={Thin:100,ExtraLight:200,Light:300,Regular:400,Medium:500,SemiBold:600,Bold:700,ExtraBold:800,Heavy:900}[font.weight]||400;
      const color=fill?' color="rgb('+[fill.color.r,fill.color.g,fill.color.b].map(v=>Math.round(v*255)).join(',')+')"':'';
      return '<font family="'+escape(font.asset)+'" weight="'+weight+'" size="'+Math.max(1,Math.round(s.fontSize||16))+'"'+color+'>'+text+'</font>';
    }).join('');
  }
  return {visible,inferGrid,layout,geometry,textCase,escape,richText};
})();
if(typeof module!=='undefined')module.exports=FTBExportPolicy;

// Exporter helpers: appearance decisions and diagnostics live beside conversion.
function ftbWarn(ctx,node,code,detail,extra={}) {
  ctx.warnings ||= [];
  if(!ctx.warnings.some(w=>w.nodeId===node.id&&w.code===code))ctx.warnings.push({code,nodeId:node.id,severity:'warning',detail,...extra});
}
function ftbLayoutModifiers(node,tags) {
  const plan=FTBExportPolicy.layout(node,tags),mods=[];
  if(plan.grid){
    const g=plan.grid;
    mods.push({className:'UIGridLayout',properties:{Cols:g.columns,FigmaCellW:g.width,FigmaCellH:g.height,FigmaGapX:g.gapX,FigmaGapY:g.gapY,FigmaWinW:node.width,FTB_DynamicLayout:true}});
  } else if(plan.list){
    const horizontal=plan.direction==='H',axis=Math.max(1,horizontal?node.width-(node.paddingLeft||0)-(node.paddingRight||0):node.height-(node.paddingTop||0)-(node.paddingBottom||0));
    mods.push({className:'UIListLayout',properties:{FigmaListDir:plan.direction,FTB_NativeLayout:true,FigmaListMainAlign:node.primaryAxisAlignItems==='CENTER'?'Center':node.primaryAxisAlignItems==='MAX'?'End':'Start',FigmaListAlign:node.counterAxisAlignItems==='CENTER'?'Center':node.counterAxisAlignItems==='MAX'?'End':'Start',FigmaGap:node.itemSpacing||0,FigmaGapS:Math.round((node.itemSpacing||0)/axis*1e6)/1e6,Wraps:plan.wrap,HorizontalFlex:horizontal&&plan.spaceBetween?'SpaceBetween':'None',VerticalFlex:!horizontal&&plan.spaceBetween?'SpaceBetween':'None'}});
  }
  if(plan.list||plan.grid){
    const p={FigmaPadL:plan.grid?.left??node.paddingLeft??0,FigmaPadR:node.paddingRight||0,FigmaPadT:plan.grid?.top??node.paddingTop??0,FigmaPadB:node.paddingBottom||0};
    if(Object.values(p).some(v=>v))mods.push({className:'UIPadding',properties:p});
  }
  const parentPlan=node.parent?FTBExportPolicy.layout(node.parent):null;
  if(parentPlan?.list&&((parentPlan.direction==='H'&&node.layoutSizingHorizontal==='FILL')||(parentPlan.direction==='V'&&node.layoutSizingVertical==='FILL')))mods.push({className:'UIFlexItem',properties:{FlexMode:'Fill'}});
  return mods;
}
function ftbAppearance(node){
  const reasons=[],fills=getVisibleFills(node),effects=getVisibleEffects(node);
  if(fills.some(f=>!['SOLID','GRADIENT_LINEAR','IMAGE'].includes(f.type)))reasons.push('non-linear gradient');
  if(fills.some(f=>f.blendMode&&!['NORMAL','PASS_THROUGH'].includes(f.blendMode))||(node.blendMode&&!['NORMAL','PASS_THROUGH'].includes(node.blendMode)))reasons.push('blend mode');
  if(effects.some(e=>e.type.includes('BLUR')||e.type==='NOISE'||e.type==='TEXTURE'))reasons.push('blur/texture');
  const g=FTBExportPolicy.geometry(node);if(g.skew||g.reflected)reasons.push('skew/reflection');
  if(node.type==='ELLIPSE'&&((node.arcData?.innerRadius||0)>0||Math.abs((node.arcData?.endingAngle??Math.PI*2)-(node.arcData?.startingAngle||0)-Math.PI*2)>.001||Math.abs(node.width-node.height)>.1))reasons.push('ellipse/arc');
  if((node.cornerSmoothing||0)>0)reasons.push('smoothed corner');
  return reasons;
}
function ftbSimpleMask(child){
  return (child.type==='RECTANGLE'&&child.cornerRadius!==figma.mixed||child.type==='ELLIPSE'&&Math.abs(child.width-child.height)<.1)&&!child.rotation&&(child.opacity??1)===1&&getVisibleFills(child).some(f=>f.type==='SOLID'&&(f.opacity??1)===1)&&child.maskType!=='LUMINANCE';
}
function ftbRequiresGroupRaster(node){
  if((node.children||[]).some(c=>c.visible!==false&&c.isMask&&!ftbSimpleMask(c)))return true;
  // Backdrop blending is only reproducible with its sibling context present.
  return (node.children||[]).some(c=>c.visible!==false&&ftbAppearance(c).some(r=>r==='blend mode'));
}
function ftbRenderBounds(node){
  const w=node.width||1,h=node.height||1;
  let left=0,top=0,right=w,bottom=h;
  for(const e of getVisibleEffects(node))if(e.type==='DROP_SHADOW'){
    const pad=Math.ceil((e.radius||0)*2+Math.max(0,e.spread||0));
    left=Math.min(left,(e.offset?.x||0)-pad);top=Math.min(top,(e.offset?.y||0)-pad);
    right=Math.max(right,w+(e.offset?.x||0)+pad);bottom=Math.max(bottom,h+(e.offset?.y||0)+pad);
  }
  return {x:left,y:top,w:right-left,h:bottom-top};
}
function ftbRasterHolder(spec,node,b){
  if(Math.abs(b.x)<.01&&Math.abs(b.y)<.01&&Math.abs(b.w-node.width)<.01&&Math.abs(b.h-node.height)<.01)return spec;
  const outer={...spec.properties};delete outer.Image;delete outer.ScaleType;delete outer.ImageColor3;
  const modifiers=spec.modifiers||[];spec.modifiers=[];
  spec.properties={...spec.properties,Size:{w:b.w,h:b.h},Position:{x:b.x,y:b.y},AnchorPoint:[0,0],Rotation:0,ScaleType:'Stretch'};
  return {name:spec.name+' Bounds',className:'Frame',properties:outer,attributes:{FigmaNodeId:node.id+'::bounds',FTB_RasterHolder:true},modifiers,children:[spec]};
}
async function ftbContentShadow(node,spec,ctx){
  if(spec.properties.Image||spec.attributes?.FigmaNodeId?.endsWith('::bounds')||!getVisibleEffects(node).some(e=>e.type==='DROP_SHADOW'))return spec;
  const b=ftbRenderBounds(node),key='__FIGTOBLOX_IMG_'+node.id.replace(/[^a-zA-Z0-9]/g,'_')+'_shadow__';
  if(ctx.exportImages){
    let frame,copy;
    try{
      frame=figma.createFrame();frame.resize(b.w,b.h);frame.fills=[];frame.clipsContent=true;frame.x=100000;frame.y=100000;
      copy=node.clone();frame.appendChild(copy);copy.rotation=0;copy.x=-b.x;copy.y=-b.y;copy.visible=true;
      if(spec.className==='CanvasGroup')copy.opacity=1;
      const settings={format:'PNG',constraint:{type:'SCALE',value:ctx.exportScale||2},useAbsoluteBounds:true};
      const composite=await frame.exportAsync(settings);
      copy.effects=copy.effects.filter(e=>e.type!=='DROP_SHADOW');
      const foreground=await frame.exportAsync(settings);
      ctx.images[key]={nodeId:node.id,name:node.name+' Shadow',base64:figma.base64Encode(composite),shadowForegroundBase64:figma.base64Encode(foreground),hash:hashBytes(composite),cleanEdges:true};
    }finally{if(frame)frame.remove();else if(copy)copy.remove();}
  }else ctx.imageCount=(ctx.imageCount||0)+1;
  const foreground=spec.attributes?.FTB_VisualCarrier?spec.children[spec.children.length-1]:spec;
  foreground.modifiers=foreground.modifiers.filter(m=>m.className!=='UIShadow'||m.properties.Inset);
  const layer={name:'Content Shadow',className:'ImageLabel',properties:{Size:{w:b.w,h:b.h},Position:{x:b.x,y:b.y},AnchorPoint:[0,0],BackgroundTransparency:1,Image:key,ScaleType:'Stretch',ZIndex:1},attributes:{FigmaNodeId:node.id+'::shadow'},modifiers:[],children:[]};
  ftbWarn(ctx,node,'CONTENT_SHADOW_IMAGE','Shadow silhouette is baked separately; foreground text and controls stay editable. Re-export after changing their silhouette.');
  if(spec.attributes?.FTB_VisualCarrier){for(const c of spec.children)c.properties.ZIndex=(c.properties.ZIndex||1)+1;spec.children.unshift(layer);return spec;}
  return ftbCarrier(spec,[layer]);
}
function ftbTextProperties(node,properties,ctx){
  let segments=[];
  if(typeof node.getStyledTextSegments==='function'){
    try{segments=node.getStyledTextSegments(['fontName','fontSize','fills','textCase','textDecoration']);}
    catch(err){ftbWarn(ctx,node,'TEXT_RUNS_UNAVAILABLE','Text styles could not be read: '+err.message);}
  }
  if(segments.length>1||node.textDecoration&&node.textDecoration!=='NONE'){
    if(!segments.length)segments=[{characters:node.characters,fontSize:node.fontSize,fontName:node.fontName,fills:getVisibleFills(node),textDecoration:node.textDecoration,textCase:node.textCase}];
    if(properties.PlaceholderText!==undefined)ftbWarn(ctx,node,'TEXTBOX_PLAIN_PLACEHOLDER','TextBox placeholder uses plain text; mixed styling is omitted.');
    else {properties.Text=FTBExportPolicy.richText(segments,(family,style)=>resolveRobloxFont(family,style,ctx.warnings,node.id));properties.RichText=true;}
    if(segments.some(s=>(s.fills||[]).some(f=>f.type!=='SOLID'||(f.opacity??1)<1)))ftbWarn(ctx,node,'TEXT_RUN_FILL_APPROXIMATION','RichText runs retain solid colors; gradient or partial-opacity runs use the label appearance.');
  } else if(properties.Text!==undefined)properties.Text=FTBExportPolicy.textCase(properties.Text,node.textCase);
  if(properties.PlaceholderText!==undefined)properties.PlaceholderText=FTBExportPolicy.textCase(properties.PlaceholderText,node.textCase);
  const size=typeof node.fontSize==='number'?node.fontSize:segments[0]?.fontSize||16;
  if(node.lineHeight?.unit==='PIXELS')properties.LineHeight=Math.max(1,Math.min(3,node.lineHeight.value/size));
  if(node.lineHeight?.unit==='PERCENT')properties.LineHeight=Math.max(1,Math.min(3,node.lineHeight.value/100));
  if(node.textTruncation==='ENDING')properties.TextTruncate='AtEnd';
  if(node.letterSpacing&&node.letterSpacing.value)ftbWarn(ctx,node,'LETTER_SPACING_APPROXIMATION','Roblox native text does not retain custom letter spacing. Use Image override for exact decorative text.');
}
function ftbSizing(node,plan,spec,ctx){
  const p=spec.properties;
  const x=node.layoutSizingHorizontal||(node.layoutMode==='HORIZONTAL'&&node.primaryAxisSizingMode==='AUTO'?'HUG':'FIXED');
  const y=node.layoutSizingVertical||(node.layoutMode==='VERTICAL'&&node.primaryAxisSizingMode==='AUTO'?'HUG':'FIXED');
  p.FTB_SizingX=x;p.FTB_SizingY=y;
  const hugX=x==='HUG'||node.type==='TEXT'&&node.textAutoResize==='WIDTH_AND_HEIGHT';
  const hugY=y==='HUG'||node.type==='TEXT'&&['WIDTH_AND_HEIGHT','HEIGHT'].includes(node.textAutoResize);
  if(hugX||hugY){
    // Uniform Scale preserves the resolved design; pixel/constraint modes may reflow.
    if(ctx.sizingMode==='offset'||ctx.layoutPolicy==='constraints'){
      p.AutomaticSize=hugX&&hugY?'XY':hugX?'X':'Y';
      if(p.AnchorPoint){p.Position.x-=p.Size.w*p.AnchorPoint[0];p.Position.y-=p.Size.h*p.AnchorPoint[1];}p.AnchorPoint=[0,0];
    }
    else ftbWarn(ctx,node,'HUG_SCALED_SNAPSHOT','Hug uses its measured design size in proportional Scale. Choose Offset or Figma constraints for dynamic Hug.');
  }
  if(plan.fallback)ftbWarn(ctx,node,'LAYOUT_MEASURED','Layout uses measured positions because of '+plan.fallback+'; new items will need placement.');
  if(plan.wrap&&node.counterAxisSpacing!==undefined&&node.counterAxisSpacing!==node.itemSpacing)ftbWarn(ctx,node,'WRAP_GAP_APPROXIMATION','Unequal-size wrapped items use native flex wrapping; independent row gap is approximated.');
  if(plan.scroll){
    p.ScrollingDirection=plan.scrollAxis;
    if(plan.list||plan.grid){
      delete p.CanvasSize;p.AutomaticCanvasSize=plan.scrollAxis;p.FTB_DynamicCanvas=true;
      if(plan.grid){p.FWGridScroll=true;p.FTB_GridAxis=plan.scrollAxis;}
    }
    const saved=guideValue(node,ctx,'figtoblox_scroll_fix');
    if(saved){try{const fix=JSON.parse(saved);if(fix.sourceW===node.width&&fix.sourceH===node.height){p.Size={w:fix.w,h:fix.h};ftbWarn(ctx,node,'SCROLL_FIX_APPLIED','Exported scroll window is limited to its parent. Reset restores the authored window.',{action:'scroll-reset',severity:'info'});}else ftbWarn(ctx,node,'SCROLL_FIX_STALE','Scroll fix no longer matches the source size. Reset or apply Fix again.',{action:'scroll-reset'});}catch{}}
    if(!saved&&node.parent?.width&&node.parent?.height&&(node.x+node.width>node.parent.width+1||node.y+node.height>node.parent.height+1)&&node.x>=0&&node.y>=0)ftbWarn(ctx,node,'SCROLL_OUTSIDE_PARENT','Scroll window extends past its parent. Fix limits the exported window to the parent bounds.',{action:'scroll-fix'});
  }
}
function ftbCarrier(spec, layers) {
  if(!layers.length)return spec;
  const properties={...spec.properties,BackgroundTransparency:1,ClipsDescendants:false};
  const grouped=spec.className==='CanvasGroup';
  delete properties.Image;delete properties.Text;if(!grouped)delete properties.GroupTransparency;
  // A FillParent child cannot drive an AutomaticSize parent: keep the measured
  // visual holder and let its content retain its native intrinsic-size contract.
  delete properties.AutomaticSize;
  const flex=(spec.modifiers||[]).filter(m=>m.className==='UIFlexItem');
  spec.modifiers=(spec.modifiers||[]).filter(m=>m.className!=='UIFlexItem');
  spec.properties={...spec.properties,Position:{x:0,y:0},AnchorPoint:[0,0],Rotation:0,FTB_FillParent:true,ZIndex:layers.length+1};
  if(grouped)spec.properties.GroupTransparency=0;
  return {name:spec.name+' Visual',className:grouped?'CanvasGroup':'Frame',properties,attributes:{FigmaNodeId:spec.attributes.FigmaNodeId+'::visual',FTB_VisualCarrier:true},modifiers:flex,children:[...layers,spec]};
}
async function ftbRaster(node,ctx,suffix,configure){
  const key='__FIGTOBLOX_IMG_'+(node.id+'_'+suffix).replace(/[^a-zA-Z0-9]/g,'_')+'__';
  if(ctx.exportImages){
    let copy;
    try{
      copy=node.clone();figma.currentPage.appendChild(copy);copy.x=100000;copy.y=100000;copy.visible=true;
      if(configure)await configure(copy);
      const data=await copy.exportAsync({format:'PNG',constraint:{type:'SCALE',value:ctx.exportScale||2}});
      ctx.images[key]={nodeId:node.id,name:node.name+' '+suffix,base64:figma.base64Encode(data),hash:hashBytes(data),cleanEdges:true};
    }catch(err){throw new Error('Artwork render failed for '+node.name+': '+err.message);}
    finally{if(copy)copy.remove();}
  }else ctx.imageCount=(ctx.imageCount||0)+1;
  return key;
}
async function ftbPaintLayers(node,spec,ctx){
  const fills=getVisibleFills(node),reasons=ftbAppearance(node),layers=[];
  if(node.type==='TEXT'||spec.properties.Image||spec.attributes?.FTB_RasterHolder)return spec;
  const complex=reasons.length>0||fills.some(f=>f.type==='IMAGE');
  if(fills.length<2&&!complex)return spec;
  const make=(name,i)=>({name,className:'Frame',properties:{Size:{w:node.width,h:node.height},Position:{x:0,y:0},AnchorPoint:[0,0],FTB_FillParent:true,BackgroundTransparency:1,ZIndex:i+1},attributes:{FigmaNodeId:node.id+'::paint:'+i},modifiers:(spec.modifiers||[]).filter(m=>m.className==='UICorner'),children:[]});
  if(complex){
    const layer=make('Artwork',0);layer.className='ImageLabel';
    layer.properties.Image=await ftbRaster(node,ctx,'appearance',copy=>{
      for(const c of [...(copy.children||[])])c.remove();
      copy.effects=[];copy.strokes=[];copy.rotation=0;if(spec.className==='CanvasGroup')copy.opacity=1;
    });layer.properties.ScaleType='Stretch';layers.push(layer);
    ftbWarn(ctx,node,'APPEARANCE_LAYER','The layer appearance uses an image; child controls remain editable. Blend colors depend on the original backdrop and may need an explicit grouped image.');
  }else{
    // Figma paints and Roblox siblings are both applied back-to-front.
    for(const [i,fill]of fills.entries()){
      const layer=make('Fill '+(i+1),i);
      layer.properties.BackgroundTransparency=1-(fill.opacity??1)*(spec.className==='CanvasGroup'?1:node.opacity??1);
      if(fill.type==='SOLID')layer.properties.BackgroundColor3=rgb255(fill.color);
      else{layer.properties.BackgroundColor3=[255,255,255];layer.modifiers=[...layer.modifiers,extractGradientModifier({...fill,opacity:1})].filter(Boolean);}
      layers.push(layer);
    }
  }
  spec.properties.BackgroundTransparency=1;
  spec.modifiers=spec.modifiers.filter(m=>m.className!=='UIGradient');
  return ftbCarrier(spec,layers);
}
async function ftbConvertChildren(node,ctx){
  const output=[];let carrier=null,mask=null;
  for(const [index,child]of (node.children||[]).entries()){
    if(child.isMask&&child.visible!==false){
      mask=child;
      const radius=typeof child.cornerRadius==='number'?child.cornerRadius:0;
      const simple=ftbSimpleMask(child);
      if(simple){
        carrier={name:child.name+' Clip',className:'CanvasGroup',properties:{Size:{w:child.width,h:child.height},Position:{x:child.x,y:child.y},AnchorPoint:[0,0],BackgroundTransparency:1,GroupTransparency:0,ClipsDescendants:true,ZIndex:index+1,LayoutOrder:index+1},attributes:{FigmaNodeId:child.id+'::clip'},modifiers:radius||child.type==='ELLIPSE'?[{className:'UICorner',properties:{CornerRadius:{scale:child.type==='ELLIPSE'?.5:0,offset:radius}}}]:[],children:[]};
        output.push(carrier);
      }else{
        carrier=null;ftbWarn(ctx,child,'MASK_RASTER_REQUIRED','Complex mask cannot clip editable controls natively. Use Image override on the masked group for exact clipping.');
      }
      continue;
    }
    const spec=await convertNode(child,node,ctx,index+1);if(!spec)continue;
    spec.properties.LayoutOrder=index+1;
    if(carrier){spec.properties.Position.x-=mask.x;spec.properties.Position.y-=mask.y;carrier.children.push(spec);}else output.push(spec);
  }
  return output;
}
async function convertNode(node,parent,ctx,zIndex){
  const parsed=parseLayerTags(node.name,guideValue(node,ctx,'figtoblox_override')||'auto');
  if(parsed.tags.exclude){ftbWarn(ctx,node,'EXCLUDED_LAYER','Layer excluded from export. Remove the _exclude/_ignore tag or reset its override to include it.',{severity:'info',...(node.getPluginData('figtoblox_override')==='exclude'?{action:'include-layer'}:{})});return null;}
  let spec=await convertBaseNode(node,parent,ctx,zIndex);
  if(!spec)return null;
  const raster=Boolean(spec.properties.Image||spec.attributes?.FTB_RasterHolder);
  spec.attributes.FTB_ExportDecision=raster?'artwork':'native';
  if(raster&&(node.children||[]).length){
    const controls=[];
    const collect=n=>{if(n!==node&&n.visible!==false){const t=parseLayerTags(n.name,n.getPluginData('figtoblox_override')||'auto').tags;const inferred=/(?:^|[ _-])(button|btn|claim|close|submit|confirm|cancel)(?:$|[ _-])/i.test(n.name);if(t.isButton||t.isTextBox||t.isScroll||t.action||t.bind||inferred||(n.reactions||[]).length)controls.push(n.name);}for(const c of n.children||[])if(c.visible!==false)collect(c);};collect(node);
    if(controls.length)ftbWarn(ctx,node,'FLATTENED_CONTROLS',controls.length+' interactive layer(s) become artwork: '+controls.slice(0,5).join(', ')+'. Keep them outside this baked group.',{severity:'error'});
  }
  const tags=parsed.tags,plan=FTBExportPolicy.layout(node,tags);
  if(!spec.properties.Image){
    ftbSizing(node,plan,spec,ctx);
    if(node.type==='TEXT'&&!spec.attributes?.FTB_RasterHolder)ftbTextProperties(node,spec.properties,ctx);
  }
  if(node.type==='ELLIPSE'&&!raster){spec.modifiers=spec.modifiers.filter(m=>m.className!=='UICorner');spec.modifiers.push({className:'UICorner',properties:{CornerRadius:{scale:.5,offset:0}}});}
  for(const reason of ftbAppearance(node))ftbWarn(ctx,node,'APPEARANCE_'+reason.replace(/[^a-z]/gi,'_').toUpperCase(),raster?'Artwork uses an image for '+reason+'.':'Native approximation for '+reason+'; use Image override for exact artwork.');
  if(node.type==='TEXT'&&raster)ftbWarn(ctx,node,'TEXT_AS_IMAGE','Decorative text is exported as an image by explicit override.');
  if(ftbRequiresGroupRaster(node))ftbWarn(ctx,node,'GROUP_APPEARANCE_IMAGE','Complex masks or backdrop blend modes are flattened with their sibling context. Controls inside this group are artwork; move interactive controls outside it to keep them native.');
  spec=await ftbPaintLayers(node,spec,ctx);
  return ftbContentShadow(node,spec,ctx);
}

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
