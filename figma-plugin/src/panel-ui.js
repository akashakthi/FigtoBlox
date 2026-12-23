(() => {
  const byId = id => document.getElementById(id);
  const post = pluginMessage => parent.postMessage({pluginMessage}, '*');
  function add(parent, tag, text, cls) {
    const element = document.createElement(tag);
    if (text != null) element.textContent = text;
    if (cls) element.className = cls;
    parent.append(element);
    return element;
  }
  function button(parent, title, action, cls) {
    const el = add(parent, 'button', title, cls);
    el.onclick = action;
    return el;
  }
  function copy(text, result) {
    try {
      if (!copyTextToClipboard(text)) throw Error();
      result.textContent = 'Copied to clipboard.';
    } catch {
      result.replaceChildren();
      const field = add(result, 'textarea');
      field.value = text;
      field.readOnly = true;
      field.select();
    }
  }
  const state = {exporter: FTB_EXPORTER_VERSION};
  const now = () => new Date().toISOString().slice(11,19)+' UTC';
  function draw() {
    const view = FTBGuide.connection(state,documentContext);
    const parent = byId('connectionRows');
    parent.replaceChildren();
    for(const [title,value] of view.rows){
      const pair = add(parent,'div',null,'pair');
      add(pair,'span',title);
      add(pair,'span',value).style.whiteSpace = 'pre-line';
    }
    byId('connectionAdvice').textContent = view.advice;
    byId('panelRetry').textContent = state.enabled?'Reconnect':'Turn Bridge on';
  }
  window.FTBPanel = {
    reset(enabled) { Object.assign(state,{enabled,service:null,panel:null,polled:false}); draw(); },
    service(data) { state.service=data && {version:data.version}; },
    poll(panel) { Object.assign(state,{polled:true,panel,at:now()}); draw(); },
    failed() { state.polled=false; state.panel=null; draw(); },
    roundtrip(ok) { state.last=now()+(ok?' · completed':' · request failed'); draw(); },
    receipt(status,rev) {
      if (['pending','applied','failed','superseded'].includes(status) && Number.isInteger(rev)) {
        state.receipt='Rev '+rev+' · '+status+' · '+now(); draw();
      }
    }
  };
  byId('panelRetry').onclick=()=>byId(bridgeEnabled?'bridgeReconnect':'bridgeToggle').click();
  byId('copyDiagnostics').onclick=()=>{
    const {rows,advice}=FTBGuide.connection(state,documentContext,true);
    copy(rows.map(r=>r.join(' · ')).join('\n')+'\n'+advice,byId('copyResult'));
  };
  draw();

  const starter = add(byId('firstProject'),'section',null,'card');
  add(starter,'h3','Start a project');
  add(starter,'p','Add editable examples to this page or one reusable starter page.');
  const sample=add(starter,'select');
  sample.setAttribute('aria-label','Sample');
  for(const value of ['Settings','Inventory']) add(sample,'option',value);
  const flags={};
  for(const [key,title] of [['cover','Cover'],['page','Dedicated page'],['devices','Device frames']]){
    const label=add(starter,'label');
    label.style.display='block';
    const box=add(label,'input');box.type='checkbox';flags[key]=box;
    label.append(title);
  }
  let job=0;
  function project(type) {
    apply.disabled=true;
    const options={sample:sample.value};
    for(const key in flags)options[key]=flags[key].checked;
    output.textContent=type==='GUIDE_PLAN'?'Checking this page…':'Creating missing items…';
    post({type,options,id:++job});
  }
  button(starter,'Preview setup',()=>project('GUIDE_PLAN'));
  const apply=button(starter,'Apply',()=>project('GUIDE_APPLY'),'primary');
  apply.disabled=true;
  const output=add(starter,'div');output.setAttribute('role','status');
  starter.onchange=()=>{job++;apply.disabled=true;output.replaceChildren();};
  window.addEventListener('message',event=>{
    const m=event.data?.pluginMessage;
    if(m?.type!=='GUIDE_RESULT'||m.id!==job)return;
    if(m.error){output.textContent=m.error;return;}
    const plan=m.plan;
    const count=plan.items.filter(i=>!i.existing).length;
    output.replaceChildren();
    add(output,'p',(plan.pageId?'Page · ':'New page · ')+plan.target);
    for(const i of plan.items)add(output,'div',(i.existing?'Keep':m.applied?'Added':'Add')+' · '+i.name+'   '+i.w+' × '+i.h);
    apply.disabled=!count||m.applied;
    add(output,'p',!count?'Already set up. Nothing to change.':m.applied?'Created. Use Figma Undo to revert.':'Preview only. Existing items will be kept.');
  });

  const checks=byId('sourceChecks');
  function showCheck(container,issue){
    const row=add(container,'div',null,'finding');
    add(row,'strong',issue.name+' · '+issue.code);
    add(row,'p',issue.message);
    button(row,'Show layer',()=>post({type:'SELECT_NODE',nodeId:issue.id}));
    if(issue.fix)offerFix(row,issue);
  }
  function reviewChecks(m){
    checks.replaceChildren();
    add(checks,'h3','Source checks');
    button(checks,'Recheck selection',()=>post({type:'REFRESH_PREVIEW',mode:modeSelect.value}));
    if(!m.ok||!m.checks){
      add(checks,'p',m.checkError || 'Select a frame to check it.');
      return;
    }
    for(const suggestions of [false,true]){
      const list=m.checks.filter(v=>!!v.suggestion===suggestions);
      const group=add(checks,'details');
      group.open=!suggestions;
      add(group,'summary',(suggestions?'Design suggestions':'Measured issues')+' · '+list.length);
      let count=0;
      function more(){
        for(const issue of list.slice(count,count+20)) showCheck(group,issue);
        count+=20;
        if(count<list.length){
          const load=button(group,'Show more',()=>{load.remove();more();});
        }
      }
      if(!list.length)add(group,'p','No findings in this group.');
      more();
    }
  }
  window.addEventListener('message',event=>{
    const m=event.data?.pluginMessage;
    if(m?.type==='SELECTION_PREVIEW')reviewChecks(m);
  });

  function offerFix(row,issue){
    const name=add(row,'input');
    name.type='text';name.maxLength=72;name.value=issue.fix;name.setAttribute('aria-label','New layer name');
    name.style.cssText='color:var(--text);background:var(--field);padding:6px;border:1px solid var(--stroke);border-radius:4px;margin-right:6px';
    button(row,'Preview rename',()=>requestFix({kind:'rename',nodeId:issue.id,value:name.value.trim(),original:issue.name}));
  }
  const previewBox=byId('fixPreview');
  let frame,revision,request,fixId=0;
  function closeFix(){ fixId++;previewBox.hidden=true;previewBox.replaceChildren(); }
  function requestFix(change){
    closeFix();
    request={...change,id:fixId,root:frame,revision};
    previewBox.hidden=false;
    previewBox.textContent='Previewing change…';
    post({...request,type:'GUIDE_FIX_PLAN'});
  }
  window.FTBPanel.fix=requestFix;
  window.addEventListener('message',event=>{
    const m=event.data?.pluginMessage;
    if(m?.type==='SELECTION_PREVIEW'){
      frame=m.blueprint?.root?.attributes?.FigmaNodeId?.split('::')[0]||m.excludedNodeId;
      revision=m.previewRevision;
      closeFix();
    }
    if(m?.type!=='GUIDE_FIX_RESULT'||m.id!==fixId)return;
    if(m.applied&&!m.error){closeFix();setStatus(m.summary,'var(--ok)');return;}
    previewBox.replaceChildren();
    add(previewBox,'strong',m.error?'Check the source':'Proposed change');
    add(previewBox,'div',m.error||m.summary).style.whiteSpace='pre-wrap';
    if(!m.error){
      const applyFix=button(previewBox,'Apply change',()=>{
        applyFix.disabled=true;
        post({...request,type:'GUIDE_FIX_APPLY'});
      },'primary');
    }
    button(previewBox,m.error?'Close':'Cancel',closeFix);
  });

  const reviewPane=byId('pane-review');
  const delivery=add(reviewPane,'section',null,'workbench');
  reviewPane.prepend(delivery);
  function renderDelivery(){
    delivery.replaceChildren();
    if(!currentBlueprint)return;
    const card=add(delivery,'div',null,'card');
    add(card,'h3','Developer handoff');
    try{
      const {report,text}=FigtoBloxReview.handoff({...currentBlueprint,importPolicy:byId('importPolicy').value});
      add(card,'p',report.hierarchy.length+(report.hierarchy.length===1?' node · ':' nodes · ')+report.assets.length+' image references · '+report.bindings.length+' bindings to check');
      add(card,'div',report.reimport);
      const detail=add(card,'details');
      add(detail,'summary','Inspect preview report');
      add(detail,'pre',text);
      const feedback=add(card,'p');feedback.setAttribute('role','status');
      button(card,'Copy report',()=>copy(text,feedback));
      add(card,'p','Review names before sharing. Export ZIP includes the generated report and image mappings with an updated bridge.');
    }catch(error){add(card,'p',error.message);}
  }
  byId('importPolicy').addEventListener('change',renderDelivery);
  window.addEventListener('message',event=>{
    if(event.data?.pluginMessage?.type==='SELECTION_PREVIEW')renderDelivery();
  });

})();
