/* Read-only export review. Source diffs are not a merge with manual Studio edits. */
var FigtoBloxReview = (() => {
  const Layout = typeof FigtoBloxLayout !== 'undefined' ? FigtoBloxLayout : require('./layout-core.cjs');
  function index(bp) {
    const nodes=new Map();
    function walk(n,parentId=null) {
      if(!n||typeof n!=='object'||nodes.size>=10000)throw Error('Invalid or oversized blueprint');
      const id=n.attributes?.FigmaNodeId;
      if(!id||nodes.has(id))throw Error('Review needs unique FigmaNodeId values');
      const {children,...own}=n;
      // A preview has image placeholders; the stored export has mapped Roblox IDs.
      // Neither contains a comparable render hash, so do not report mapping as design edits.
      if(n.attributes?.FTB_ExportDecision==='artwork'&&own.properties?.Image)own.properties={...own.properties,Image:'@artwork-render-not-compared'};
      nodes.set(id,{...own,parentId,childIds:(children||[]).map(c=>c.attributes?.FigmaNodeId)});
      for(const child of children||[])walk(child,id);
    }
    walk(bp.root);return nodes;
  }
  function stable(value) {
    if(Array.isArray(value))return '['+value.map(stable).join(',')+']';
    if(value&&typeof value==='object')return '{'+Object.keys(value).sort().map(k=>JSON.stringify(k)+':'+stable(value[k])).join(',')+'}';
    return JSON.stringify(value);
  }
  function diff(before, after) {
    const next=index(after),previous=before?index(before):new Map(),added=[],removed=[],changed=[];
    for(const [id,n]of next){const old=previous.get(id);if(!old)added.push({id,name:n.name});else {
      const fields=['name','className','parentId','childIds','properties','attributes','modifiers'].filter(k=>stable(old[k])!==stable(n[k]));
      if(fields.length)changed.push({id,name:n.name,fields});
    }}
    for(const [id,n]of previous)if(!next.has(id))removed.push({id,name:n.name});
    const settings=['sizingMode','layoutPolicy','canvas','screen','place','motions'].filter(k=>stable(before?.[k])!==stable(after[k]));
    return {added,removed,changed,settings,baseline:before?'last-sent':'none',manualStudioEdits:'not-inspected'};
  }
  function appearance(bp) {
    const nodes=index(bp);let native=0,artwork=0;const decisions=[];
    for(const [id,n]of nodes){
      if(n.properties?.Image)artwork++;else native++;
      if(n.attributes?.FTB_ExportDecision)decisions.push({id,name:n.name,decision:n.attributes.FTB_ExportDecision,override:n.attributes.FTB_SourceOverride||'auto'});
    }
    return {native,artwork,decisions,warnings:bp.warnings||[]};
  }
  function responsive(bp, viewports=[[1920,1080],[844,390],[390,844]]) {
    index(bp);const issues=[],estimates=[];
    for(const [w,h]of viewports) {
      if(![w,h].every(v=>Number.isFinite(v)&&v>0&&v<=16384))throw Error('Invalid review viewport');
      const ref=bp.screen||bp.canvas,fluid=bp.sizingMode!=='offset'&&bp.layoutPolicy==='constraints';
      let k=bp.sizingMode==='offset'||fluid?1:Math.min(w/ref.w,h/ref.h);
      if(bp.layoutPolicy==='design')k=Math.min(1,k);
      const rw=fluid?w*bp.canvas.w/ref.w:bp.canvas.w*k,rh=fluid?h*bp.canvas.h/ref.h:bp.canvas.h*k;
      estimates.push({viewport:[w,h],scale:k,rootSize:[rw,rh]});
      const add=(n,code,detail)=>{if(issues.length<300)issues.push({nodeId:n.attributes?.FigmaNodeId,name:n.name,viewport:[w,h],code,detail});};
      if(rw>w+1||rh>h+1)add(bp.root,'ROOT_OVERFLOW','Root exceeds the viewport; use Scale/Fit or review anchors.');
      function walk(n,pw,ph,renderW,renderH,root=false) {
        const p=n.properties||{};if(p.Visible===false)return;
        if(n.attributes?.FigmaNodeId?.includes('::')){for(const c of n.children||[])walk(c,pw,ph,renderW,renderH);return;}
        let nw=root?rw:(p.Size?.w||0)*k,nh=root?rh:(p.Size?.h||0)*k;
        if(fluid&&!root){const anchor=p.AnchorPoint||[0,0],size=p.Size||{w:0,h:0},pos=p.Position||{x:0,y:0};nw=Layout.resolve(Layout.axis(pos.x,size.w,pw,anchor[0],p.Constraints?.x||'MIN'),renderW).size;nh=Layout.resolve(Layout.axis(pos.y,size.h,ph,anchor[1],p.Constraints?.y||'MIN'),renderH).size;}
        if(['TextButton','ImageButton','TextBox'].includes(n.className)&&(nw<32||nh<32))add(n,'SMALL_CONTROL','Estimated control is below 32 px on one axis. Review touch hit area in Play.');
        if(p.Text&&Number(p.TextSize)*k<12)add(n,'SMALL_TEXT','Estimated text is below 12 px. Review typography on this viewport.');
        if((p.Constraints?.x==='STRETCH'||p.Constraints?.y==='STRETCH')&&(nw<=0||nh<=0))add(n,'COLLAPSED_CONSTRAINT','Stretch margins leave no content space.');
        for(const child of n.children||[])walk(child,p.Size?.w||pw,p.Size?.h||ph,nw,nh);
      }
      walk(bp.root,bp.canvas.w,bp.canvas.h,rw,rh,true);
    }
    return {kind:'geometry-estimate',estimates,issues,limits:'No text measurement, native layout reflow or Studio rendering. Test long text, changing counters, added rows and real input in Play.'};
  }
  return {index,diff,appearance,responsive};
})();
if(typeof module!=='undefined')module.exports=FigtoBloxReview;
