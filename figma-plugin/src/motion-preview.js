/* A subtree renderer and one animation clock; no canvas mutations during playback. */
(() => {
  const M = FigtoBloxMotion, el = id => document.getElementById(id);
  let scene, imageCache = {}, nodes = new Map(), groups = new Map(), saved = [], draft = [], raf = null, elapsed = 0, previous = 0, playing = false, filling = false, scale = 1;
  const post = message => parent.postMessage({pluginMessage: message}, "*");
  const rgba = (rgb, alpha = 1) => `rgba(${(rgb || [255,255,255]).join(',')},${alpha})`;
  const targetId = () => el('motionTarget').value;
  function notice(message, error = false) { el('motionNotice').textContent = message; el('motionNotice').style.color = error ? 'var(--err)' : 'var(--dim)'; }
  function selectedSpec() {
    const parameters = {};
    el('motionParameters').querySelectorAll('[data-parameter]').forEach(input => parameters[input.dataset.parameter] = input.tagName === 'SELECT' ? input.value : Number(input.value));
    return M.normalize({preset:el('motionPreset').value, trigger:el('motionTrigger').value, durationMs:Number(el('motionDuration').value), delayMs:Number(el('motionDelay').value), repeatCount:Number(el('motionRepeat').value), reverses:el('motionReverse').checked, easing:{style:el('motionEase').value,direction:el('motionDirection').value}, parameters}, targetId());
  }
  function parameterFields(parameters) {
    el('motionParameters').replaceChildren();
    for (const [key, value] of Object.entries(parameters)) {
      const label = document.createElement('label'); label.textContent = key;
      const input = document.createElement(key === 'unit' ? 'select' : 'input');
      if (key === 'unit') for (const name of ['designPx','parentFraction']) { const option = document.createElement('option'); option.value = name; option.textContent = name; input.append(option); }
      else { input.type='number'; input.step=key === 'count' ? '1' : 'any'; }
      input.dataset.parameter=key; input.value=value; input.addEventListener('change', updateDraft); label.append(input); el('motionParameters').append(label);
    }
  }
  function loadEditor(useSaved = true) {
    filling = true;
    const matching = saved.filter(m => m.targetNodeId === targetId());
    const m = useSaved && matching.find(m => m.preset === el('motionPreset').value);
    const defaults = M.presets[el('motionPreset').value];
    el('motionTrigger').value=m?.trigger || defaults.trigger; el('motionDuration').value=m?.durationMs || defaults.durationMs;
    el('motionDelay').value=m?.delayMs || 0; el('motionRepeat').value=m?.repeatCount ?? defaults.repeatCount ?? 0;
    el('motionReverse').checked=m?.reverses || false; el('motionEase').value=m?.easing.style || defaults.easing?.style || (defaults.trigger === 'idle' ? 'Linear':'Quad');
    el('motionDirection').value=m?.easing.direction || 'Out'; parameterFields(m?.parameters || defaults.parameters);
    el('motionList').textContent=matching.length ? 'Saved: ' + matching.map(m=>M.presets[m.preset].label).join(', ') : 'Belum ada motion tersimpan pada target ini.';
    filling = false; draft = saved; rebuildGroups(); paint(0);
  }
  function updateDraft() {
    if (filling || !scene || !targetId()) return;
    try { const next = selectedSpec(); draft = [...saved.filter(m => !(m.targetNodeId === targetId() && m.preset === next.preset)), next]; M.validateList(draft.filter(m=>m.targetNodeId===targetId()),targetId()); rebuildGroups(); elapsed=0; paint(0); notice('Preview parameter belum disimpan. Klik Apply preset untuk ikut export.'); }
    catch(error) { notice(error.message,true); }
  }
  function drawNode(spec, parent, pw, ph) {
    const p=spec.properties || {}, size=p.Size || {w:1,h:1}, pos=p.Position || {x:0,y:0};
    const n=document.createElement('div'); n.className='motion-node'; n.dataset.nodeId=spec.attributes?.FigmaNodeId || '';
    const root=spec===scene.blueprint.root, anchor=p.AnchorPoint || [0,0];
    const s=root ? 1 : scale;
    let width=root?size.w*scale:size.w*s,height=root?size.h*scale:size.h*s,left=root?0:(pos.x-size.w*anchor[0])*s,top=root?0:(pos.y-size.h*anchor[1])*s;
    if(scene.blueprint.sizingMode!=='offset'&&scene.blueprint.layoutPolicy==='constraints') {
      if(root){width=parent.clientWidth;height=parent.clientHeight;}
      else {const x=FigtoBloxLayout.resolve(FigtoBloxLayout.axis(pos.x,size.w,pw,anchor[0],p.Constraints?.x||'MIN'),parent.clientWidth),y=FigtoBloxLayout.resolve(FigtoBloxLayout.axis(pos.y,size.h,ph,anchor[1],p.Constraints?.y||'MIN'),parent.clientHeight);width=x.size;height=y.size;left=x.position-width*anchor[0];top=y.position-height*anchor[1];}
    }
    Object.assign(n.style,{left:`${left}px`,top:`${top}px`,width:`${width}px`,height:`${height}px`,background:rgba(p.BackgroundColor3,1-(p.BackgroundTransparency??1)),display:p.Visible===false?'none':'block',overflow:p.ClipsDescendants?'hidden':'visible',zIndex:String(p.ZIndex||1),transform:`rotate(${p.Rotation||0}deg)`});
    for (const mod of spec.modifiers || []) {
      const v=mod.properties || {};
      if (mod.className==='UICorner') n.style.borderRadius=`${(v.CornerRadius?.offset||0)*scale+(v.CornerRadius?.scale||0)*Math.min(width,height)}px`;
      else if(mod.className==='UIStroke') n.style.border=`${v.Thickness*scale}px solid ${rgba(v.Color3,1-(v.Transparency||0))}`;
      else if(mod.className==='UIGradient') {
        const stops=(v.Color||[]).map((c,i)=>rgba(c.rgb,1-(v.Transparency?.[i]?.a||0))+' '+(c.p||0)*100+'%');
        if(stops.length)n.style.background=`linear-gradient(${(v.Rotation||0)+90}deg,${stops.join(',')})`;
      }
    }
    if(p.Text!==undefined && p.Text!=='') {
      n.textContent=p.Text; Object.assign(n.style,{fontSize:`${p.TextSize*scale}px`,fontFamily:'Inter, sans-serif',fontWeight:p.FontFace?.weight==='Bold'?'700':'400',color:rgba(p.TextColor3,1-(p.TextTransparency||0)),textAlign:(p.TextXAlignment||'Left').toLowerCase(),whiteSpace:p.TextWrapped?'pre-wrap':'pre'});
      if(p.TextYAlignment==='Center'){n.style.display='flex';n.style.alignItems='center';n.style.justifyContent=p.TextXAlignment==='Center'?'center':'flex-start';}
    }
    if(p.Image) {
      const source=imageCache[p.Image];
      if(source) Object.assign(n.style,{backgroundImage:`url(data:image/png;base64,${source.base64})`,backgroundSize:p.ScaleType==='Tile'?`${64*scale}px ${64*scale}px`:'contain',backgroundRepeat:p.ScaleType==='Tile'?'repeat':'no-repeat',backgroundPosition:'center'});
      else if(p.Image.startsWith('__FIGTOBLOX')) {n.style.background='repeating-linear-gradient(45deg,#35415b,#35415b 6px,#253047 6px,#253047 12px)';n.title='Klik Load artwork untuk PNG source';}
    }
    parent.append(n); if(n.dataset.nodeId)nodes.set(n.dataset.nodeId,{element:n,spec,baseRotation:p.Rotation||0,baseBackground:n.style.background,baseImage:{backgroundRepeat:n.style.backgroundRepeat,backgroundSize:n.style.backgroundSize,backgroundPosition:n.style.backgroundPosition}});
    for(const child of spec.children || []) drawNode(child,n,size.w,size.h);
    if(spec.className==='TextButton'||spec.className==='ImageButton') {
      n.style.cursor='pointer'; n.addEventListener('mouseenter',()=>trigger('hover',n.dataset.nodeId));n.addEventListener('mouseleave',()=>trigger('rest',n.dataset.nodeId));n.addEventListener('pointerdown',()=>trigger('press',n.dataset.nodeId));n.addEventListener('pointerup',()=>trigger('hover',n.dataset.nodeId));
    }
  }
  function renderScene() {
    if(!scene?.blueprint)return;
    const [w,h]=el('motionResolution').value.split(',').map(Number), bp=scene.blueprint, ref=bp.screen || bp.canvas;
    scale=bp.sizingMode==='offset'?1:Math.min(w/ref.w,h/ref.h);
    const fluid=bp.sizingMode!=='offset'&&bp.layoutPolicy==='constraints';
    if(bp.sizingMode!=='offset'&&bp.layoutPolicy==='design')scale=Math.min(1,scale);
    if(fluid)scale=1;
    const fit=Math.min((el('motionViewport').clientWidth||330)/w,230/h);
    el('motionViewport').style.height=`${h*fit}px`;
    Object.assign(el('motionDevice').style,{width:`${w}px`,height:`${h}px`,transform:`scale(${fit})`});
    const sw=fluid?w*bp.canvas.w/ref.w:bp.canvas.w*scale,sh=fluid?h*bp.canvas.h/ref.h:bp.canvas.h*scale;
    Object.assign(el('motionScene').style,{width:`${sw}px`,height:`${sh}px`,left:`${bp.sizingMode==='offset'?(ref.w-bp.canvas.w)/2:(w-sw)/2}px`,top:`${bp.sizingMode==='offset'?(ref.h-bp.canvas.h)/2:(h-sh)/2}px`});
    nodes.clear(); el('motionScene').replaceChildren(); drawNode(bp.root,el('motionScene'),bp.canvas.w,bp.canvas.h); rebuildGroups(); paint(0);
  }
  function rebuildGroups() {
    for(const node of nodes.values()){node.element.querySelectorAll(':scope > [data-motion-overlay]').forEach(n=>n.remove());node.element.style.background=node.baseBackground;Object.assign(node.element.style,node.baseImage);}
    groups.clear();
    for(const m of draft) {
      const node=nodes.get(m.targetNodeId); if(!node)continue;
      const g={...node,motion:m,elapsed:0,fromScale:1,currentScale:1,fromTilt:0,currentTilt:0,progress:0,fromProgress:0,state:'rest',hiding:el('motionEvent').value==='hide'};
      if(M.isVisibility(m)&&m.trigger==='hide'){g.progress=1;g.fromProgress=1;g.elapsed=m.delayMs+m.durationMs;}
      if(m.preset==='shine'||m.preset==='beam') {
        const overlay=document.createElement('div');overlay.dataset.motionOverlay='1'; Object.assign(overlay.style,{position:'absolute',inset:'0',overflow:'hidden',borderRadius:'inherit',pointerEvents:'none',zIndex:'2'});g.pieces=[];
        for(let i=0;i<(m.preset==='beam'?m.parameters.count:1);i++) {
          const piece=document.createElement('div');Object.assign(piece.style,{position:'absolute',width:`${m.parameters.width*100}%`,height:m.preset==='beam'?'70%':'200%',background:`linear-gradient(${m.preset==='beam'?'0':'90'}deg,transparent,rgba(255,255,255,${m.parameters.opacity}),transparent)`,transform:`rotate(${m.preset==='beam'?-14:18}deg)`});overlay.append(piece);g.pieces.push(piece);
        }node.element.append(overlay);g.overlay=overlay;
      }
      groups.set(m.targetNodeId+':'+m.preset,g);
    }
  }
  function paint(dt) {
    const transforms=new Map(), alphas=new Map(), reduced=el('motionReduced').checked;
    for(const g of groups.values()) {
      if(!reduced)g.elapsed+=dt;const m=g.motion;
      const sampleTime=g.hiding?m.delayMs+Math.max(0,m.durationMs-Math.max(0,g.elapsed-m.delayMs)):g.elapsed;
      let sample=M.evaluate(m,sampleTime,g.state);
      if(M.isVisibility(m)) {
        g.progress=g.fromProgress+((g.hiding?0:1)-g.fromProgress)*M.ease((g.elapsed-m.delayMs)/m.durationMs,m.easing.style,m.easing.direction);
        sample=M.visibility(m,g.progress);
      } else if(m.preset==='buttonScale') {
        const goal=g.state==='press'?m.parameters.pressScale:g.state==='hover'?m.parameters.scaleTo:1;
        g.currentScale=g.fromScale+(goal-g.fromScale)*M.ease((g.elapsed-m.delayMs)/m.durationMs,m.easing.style,m.easing.direction); sample.scale=g.currentScale;
      } else if(m.preset==='buttonTilt') {
        const goal=g.state==='press'?m.parameters.pressDegrees:g.state==='hover'?m.parameters.degrees:0;
        g.currentTilt=g.fromTilt+(goal-g.fromTilt)*M.ease((g.elapsed-m.delayMs)/m.durationMs,m.easing.style,m.easing.direction);sample.rotation=g.currentTilt;
      }
      if(reduced){g.currentScale=1;g.currentTilt=0;g.progress=g.hiding?0:1;sample={scale:1,x:0,y:0,rotation:0,alpha:g.progress,phase:0};}
      const t=transforms.get(g.element)||{scale:1,x:0,y:0,rotation:g.baseRotation};
      const parentSize=g.element.parentElement;
      const dx=sample.x*(m.parameters.unit==='parentFraction'?parentSize.clientWidth:scale),dy=sample.y*(m.parameters.unit==='parentFraction'?parentSize.clientHeight:scale);
      if(m.preset!=='drift'){t.x+=dx;t.y+=dy;}if(m.preset!=='flow')t.rotation+=sample.rotation;t.scale*=sample.scale;transforms.set(g.element,t);
      if(M.isVisibility(m))alphas.set(g.element,(alphas.get(g.element)||1)*sample.alpha);
      if(g.overlay){g.overlay.style.display=reduced?'none':'block';g.pieces.forEach((piece,i)=>{const phase=(sample.phase+i/g.pieces.length)%1;piece.style.left=`${m.preset==='beam'?(i+1)/(g.pieces.length+1)*100:(-m.parameters.width+phase*(1+m.parameters.width*2))*100}%`;piece.style.top=`${m.preset==='beam'?(1-phase*1.7)*100:-50}%`;});}
      if(m.preset==='drift') {if(reduced)Object.assign(g.element.style,g.baseImage);else{g.element.style.backgroundRepeat='repeat';g.element.style.backgroundSize=`${Math.max(64,Math.abs(m.parameters.x||0))*scale}px ${Math.max(64,Math.abs(m.parameters.y||0))*scale}px`;g.element.style.backgroundPosition=`${dx}px ${dy}px`;}}
      if(m.preset==='flow') {
        const mod=g.spec.modifiers?.find(m=>m.className==='UIGradient'), stops=mod?.properties?.Color||[];
        const colors=stops.map((c,i)=>rgba(c.rgb,1-(mod.properties.Transparency?.[i]?.a||0))+' '+(c.p||0)*100+'%');
        if(colors.length)g.element.style.background=`linear-gradient(${90+(mod.properties.Rotation||0)+sample.rotation}deg,${colors.join(',')})`;
      }
    }
    for(const node of nodes.values()) {const t=transforms.get(node.element)||{scale:1,x:0,y:0,rotation:node.baseRotation};node.element.style.transform=`translate(${t.x}px,${t.y}px) rotate(${t.rotation}deg) scale(${t.scale})`;node.element.style.opacity=String(alphas.get(node.element)??1);}
  }
  function frame(now) {
    if(!playing)return;const dt=previous?Math.min(now-previous,100):0;previous=now;elapsed+=dt;paint(dt);el('motionScrub').value=String(elapsed%6000);raf=requestAnimationFrame(frame);
  }
  function pause(){playing=false;if(raf!==null)cancelAnimationFrame(raf);raf=null;previous=0;}
  function trigger(state,nodeId) {
    for(const g of groups.values())if(!nodeId||g.motion.targetNodeId===nodeId){
      const visibility=M.isVisibility(g.motion),button=['buttonScale','buttonTilt'].includes(g.motion.preset);
      if(visibility&&!['show','hide'].includes(state)||button&&!['hover','press','rest'].includes(state)||!visibility&&!button&&['hover','press','rest'].includes(state))continue;
      g.fromScale=g.currentScale;g.fromTilt=g.currentTilt;g.fromProgress=g.progress;g.state=state;g.hiding=state==='hide';g.elapsed=0;
    }
    if(!playing){playing=true;raf=requestAnimationFrame(frame);}
  }
  function sceneMessage(payload) {
    if(!payload.ok||!payload.blueprint){pause();scene=null;saved=[];draft=[];nodes.clear();groups.clear();el('motionScene').replaceChildren();el('motionTarget').replaceChildren();notice(payload.error||'Pilih frame untuk preview.',true);return;}
    if(scene?.blueprint.root.attributes?.FigmaNodeId!==payload.blueprint.root.attributes?.FigmaNodeId)imageCache={};
    scene=payload;Object.assign(imageCache,payload.images||{});saved=payload.blueprint.motions||[];draft=saved;
    const current=targetId();el('motionTarget').replaceChildren();
    function walk(n){const id=n.attributes?.FigmaNodeId;if(id){const option=document.createElement('option');option.value=id;option.textContent=n.name;el('motionTarget').append(option);}for(const c of n.children||[])walk(c);}
    walk(payload.blueprint.root);if([...el('motionTarget').options].some(o=>o.value===current))el('motionTarget').value=current;
    renderScene();loadEditor();notice(`${saved.length} saved motion · ${payload.blueprint.sizingMode||'legacy scale'} · preview approksimasi renderer; verifikasi di Roblox Play.`);
  }
  for(const [key,preset] of Object.entries(M.presets)){const option=document.createElement('option');option.value=key;option.textContent=preset.label;el('motionPreset').append(option);}
  el('motionPreset').addEventListener('change',()=>{loadEditor(false);updateDraft();});el('motionTarget').addEventListener('change',()=>loadEditor());
  for(const id of ['motionTrigger','motionDuration','motionDelay','motionRepeat','motionReverse','motionEase','motionDirection'])el(id).addEventListener('change',updateDraft);
  el('motionResolution').addEventListener('change',renderScene);el('motionReduced').addEventListener('change',()=>paint(0));
  el('motionPlay').addEventListener('click',()=>trigger(el('motionEvent').value));el('motionPause').addEventListener('click',pause);
  el('motionReset').addEventListener('click',()=>{pause();elapsed=0;for(const g of groups.values()){g.elapsed=0;g.state='rest';g.currentScale=1;g.fromScale=1;g.currentTilt=0;g.fromTilt=0;g.progress=0;g.fromProgress=0;g.hiding=false;}el('motionScrub').value='0';for(const node of nodes.values()){node.element.style.transform=`rotate(${node.baseRotation}deg)`;node.element.style.opacity='1';node.element.style.background=node.baseBackground;Object.assign(node.element.style,node.baseImage);}for(const g of groups.values())if(g.overlay)g.overlay.style.display='none';});
  el('motionScrub').addEventListener('input',()=>{pause();elapsed=Number(el('motionScrub').value);for(const g of groups.values())g.elapsed=elapsed;paint(0);});
  const request=type=>({type,rootId:scene?.blueprint.root.attributes?.FigmaNodeId,nodeId:targetId(),mode:el('modeSelect').value,sizingMode:document.querySelector('input[name="sizingMode"]:checked').value,layoutPolicy:el('layoutPolicy').value});
  function recipePreview(){
    try{const target=nodes.get(targetId())?.spec;if(!target)throw Error('Pilih target layer.');draft=M.recipe(el('motionRecipe').value,target,saved);rebuildGroups();elapsed=0;paint(0);notice('Recipe preview belum disimpan. Klik Play lalu Apply recipe jika sesuai.');return true;}catch(error){notice(error.message,true);return false;}
  }
  el('motionRecipePreview').addEventListener('click',recipePreview);
  el('motionRecipeApply').addEventListener('click',()=>{if(recipePreview())post({...request('SET_MOTION_RECIPE'),recipe:el('motionRecipe').value});});
  el('motionLoad').addEventListener('click',()=>{post(request('MOTION_PREVIEW'));notice('Loading source artwork…');});
  el('motionApply').addEventListener('click',()=>{try{const next=selectedSpec();const motions=M.validateList([...saved.filter(m=>m.targetNodeId===targetId()&&m.preset!==next.preset),next],targetId());post({...request('SET_NODE_MOTIONS'),motions});}catch(error){notice(error.message,true);}});
  el('motionRemove').addEventListener('click',()=>post({...request('SET_NODE_MOTIONS'),motions:saved.filter(m=>m.targetNodeId===targetId()&&m.preset!==el('motionPreset').value)}));
  el('motionClear').addEventListener('click',()=>post({...request('SET_NODE_MOTIONS'),motions:[]}));
  el('resourceOpen').addEventListener('click',()=>post({type:'OPEN_RESOURCE_LIBRARY'}));
  el('resourceImport').addEventListener('click',async()=>{
    try {
      const file=el('resourceFile').files[0];if(!file||!['image/png','image/jpeg'].includes(file.type)||file.size>10*1024*1024)throw new Error('Pilih PNG/JPG maksimal 10 MB.');
      const data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file);});
      const image=await new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=data;});
      post({...request('IMPORT_RESOURCE'),name:file.name,base64:data.split(',')[1],width:image.naturalWidth,height:image.naturalHeight,sourceUrl:el('resourceUrl').value,creator:el('resourceCreator').value,usageNote:el('resourceUsage').value});
    }catch(error){notice(error.message,true);}
  });
  window.addEventListener('message',event=>{const msg=event.data?.pluginMessage;if(!msg)return;if(msg.type==='SELECTION_PREVIEW'||msg.type==='MOTION_SCENE')sceneMessage(msg);else if(msg.type==='MOTION_ERROR')notice(msg.error,true);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  document.querySelectorAll('.tab').forEach(tab=>tab.addEventListener('click',()=>{if(tab.dataset.tab!=='motion')pause();else renderScene();}));
  window.FigtoBloxPreview={setScene:sceneMessage,pause,trigger,sample:M.evaluate,getState:()=>({playing,elapsed,motionCount:groups.size,scale})};
  loadEditor();
})();
