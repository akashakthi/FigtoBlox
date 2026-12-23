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
