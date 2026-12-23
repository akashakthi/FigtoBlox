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
