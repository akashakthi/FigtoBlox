// Intent describes what the action means. State describes the current interaction.
const actionIntents=['Primary','Secondary','Success','Danger','Warning','Neutral'];
const actionStates=['Default','Hover','Pressed','Focused','Selected','Loading','Disabled'];
const actionDemo=['Equip','Back','Accept','Reject','Review','Cancel'];
const actionColors={
  Primary:['action/primary','text/primary'],Secondary:['action/secondary','text/primary'],
  Success:['action/success','surface/sheet'],Danger:['action/danger','surface/sheet'],
  Warning:['action/warning','text/primary'],Neutral:['action/neutral','text/primary']
};
function actionVariant(s){
  const intent=({Accept:'Success',Reject:'Danger',Cancel:'Neutral',Claim:'Success','Try shortage':'Warning'})[s.text]||
    (s.tone==='blue'?'Secondary':'Primary');
  const state=s.state==='Disabled'?'Disabled':!s.to&&['Low','High','On','Off'].includes(s.text)?'Selected':'Default';
  return 'Intent='+intent+', State='+state;
}
function actionEvents(state){
  if(['Loading','Disabled'].includes(state))return [];
  const events=[];
  if(state==='Default')events.push(['ON_HOVER','Hover']);
  if(['Default','Hover','Focused'].includes(state))events.push(['ON_PRESS','Pressed']);
  return events;
}
async function cwAtomic(f,register){
  const host=cwFind(f,'17').parent;
  const name='Atomic Design / Interactive buttons';
  if(host.children.some(n=>n.name===name))throw Error('Action matrix already exists.');
  const collection=(await f.variables.getLocalVariableCollectionsAsync()).find(v=>v.name==='City Watch');
  const vars={};
  for(const v of await f.variables.getLocalVariablesAsync())if(v.variableCollectionId===collection.id)vars[v.name]=v;
  const created=[];
  const styles=(await f.getLocalTextStylesAsync()).filter(t=>t.name.startsWith('City Watch / '));
  const faceStyle=styles.find(t=>t.name==='City Watch / Action');
  await f.loadFontAsync(faceStyle.fontName);
  await f.loadFontAsync({family:'Inter',style:'Bold'});
  const board=f.createFrame();host.appendChild(board);
  const undo=()=>{if(!board.removed)board.remove();for(const v of created.reverse())v.remove()};
  if(register)register(undo);
  try{
    for(const [key,value] of Object.entries(Object.assign({},cwPalette,cwRoles))){
      if(vars[key])continue;
      const v=f.variables.createVariable(key,collection,'COLOR');created.push(v);
      v.setValueForMode(collection.defaultModeId,value[0]==='#'?paint(value).color:f.variables.createVariableAlias(vars[value]));
      vars[key]=v;
    }
    const fill=key=>f.variables.setBoundVariableForPaint(paint(cwColor(key)),'color',vars[key]);
    board.name=name;board.resize(3200,1740);board.x=4820;board.y=80;board.fills=[fill('surface/canvas')];
    const put=(p,n,name,x,y,w,h,role)=>{
      p.appendChild(n);n.name=name;n.resize(w,h);n.x=x;n.y=y;n.fills=role?[fill(role)]:[];return n;
    };
    const rect=(p,name,x,y,w,h,role)=>put(p,f.createRectangle(),name,x,y,w,h,role);
    function caption(value,x,y,w,size,color='text/primary',align='LEFT'){
      const t=put(board,f.createText(),value,x,y,w,size*1.6,color);
      t.fontName=size>36?faceStyle.fontName:{family:'Inter',style:'Bold'};
      t.fontSize=size;t.textAutoResize='NONE';t.textAlignHorizontal=align;t.characters=value;return t;
    }
    rect(board,'Ink header',0,0,3200,172,'text/primary');
    rect(board,'Accent',0,164,3200,8,'action/primary');
    caption('BUTTONS    /    INTERACTION STATES',60,21,2130,72,'surface/sheet');
    caption('05    /    CITY WATCH',2450,65,658,32,'action/primary','RIGHT');
    caption('INTENT',68,255,292,26,'text/muted');
    const matrix=[];
    for(const [j,state] of actionStates.entries())caption(state,407+j*390,235,320,44,'text/primary','CENTER');
    for(const [i,intent] of actionIntents.entries()){
      const [role,ink]=actionColors[intent];
      const y=393+i*157;
      rect(board,'Swatch '+intent,65,y+3,13,66,role);
      caption(intent,101,y+5,238,40);
      for(const [j,state] of actionStates.entries()){
        const down=state==='Pressed',disabled=state==='Disabled',busy=state==='Loading';
        const top=down?5:state==='Hover'?-3:0;
        const main=put(board,f.createComponent(),'Intent='+intent+', State='+state,407+j*390,y,320,76);
        main.clipsContent=false;
        const ring=rect(main,'Focus ring',-7,-7,334,90);
        ring.strokes=[fill('action/focus')];ring.strokeWeight=4;ring.visible=state==='Focused';
        const face=rect(main,'Face',0,top,320,76,disabled||busy?'action/disabled':role);
        face.strokeWeight=3;face.strokes=[fill('text/primary')];face.strokeAlign='INSIDE';
        face.setBoundVariable('cornerRadius',vars['radius/3']);
        const inset=(offset,alpha,light)=>({type:'INNER_SHADOW',offset:{x:0,y:offset},color:{r:light,g:light,b:light,a:alpha},spread:0,radius:1,visible:true,blendMode:'NORMAL'});
        face.effects=[inset(state==='Hover'?9:5,.42,1),inset(down?-2:-8,.23,0),cwShadow(down?1:6,down?2:8,disabled?.08:.28)];
        const label=put(main,f.createText(),'Label',0,top-2,320,76,disabled||busy?'text/muted':ink);
        await label.setTextStyleIdAsync(faceStyle.id);label.textAutoResize='NONE';
        label.textAlignHorizontal='CENTER';label.textAlignVertical='CENTER';
        label.characters=busy?'Working…':disabled?'Unavailable':actionDemo[i];
        const selected=rect(main,'Selected mark',10,15,7,44,ink);selected.visible=state==='Selected';
        for(const n of [ring,face,label])n.constraints={horizontal:'STRETCH',vertical:'STRETCH'};
        selected.constraints={horizontal:'MIN',vertical:'CENTER'};
        matrix.push(main);
      }
    }
    const set=f.combineAsVariants(matrix,board);set.name='Button/Action';
    set.resizeWithoutConstraints(2760,988);set.x=364;set.y=346;set.fills=[fill('surface/sheet')];
    set.strokes=[];set.cornerRadius=14;
    const labelKey=set.addComponentProperty('Label','TEXT','Equip');
    for(const [index,c] of matrix.entries()){
      const i=Math.floor(index/7),j=index%7;c.x=43+j*390;c.y=47+i*157;
      const label=c.findOne(n=>n.name==='Label');
      if(j!==5)label.componentPropertyReferences={characters:labelKey};
      const events=actionEvents(actionStates[j]);
      if(events.length)await c.setReactionsAsync(events.map(([type,target])=>({trigger:{type},actions:[{
        type:'NODE',navigation:'CHANGE_TO',destinationId:matrix[i*7+actionStates.indexOf(target)].id,
        transition:{type:'SMART_ANIMATE',easing:{type:'EASE_OUT'},duration:type==='ON_PRESS'?.08:.12},preserveScrollPosition:false
      }]})));
    }
    caption('TRY IT IN PRESENT',65,1412,314,30);
    caption('Hover or hold',65,1467,305,26,'text/muted');
    for(const [i,intent] of actionIntents.entries()){
      const example=matrix[i*7].createInstance();board.appendChild(example);example.name='Try '+intent;
      example.setProperties({[labelKey]:actionDemo[i]});example.x=416+i*455;example.y=1430;
    }
    rect(board,'Rule',65,1562,3050,3,'action/disabled');
    caption('Atoms   /   color, type, depth     →     Button   /   intent + state     →     Pattern   /   confirm, retry, dismiss     →     Screens   /   06 + 07',65,1616,3050,32);
    return matrix.length;
  }catch(e){undo();throw e}
}
function cwActions(f){
  const root=cwFind(f,'17').parent.children.find(n=>n.name==='Atomic Design / Interactive buttons');
  const set=root&&root.children.find(n=>n.name==='Button/Action');
  if(!set)throw Error('Missing atomic buttons');
  return new Map(set.children.map(n=>[n.name,n]));
}
async function cwUseActions(f){
  const variants=cwActions(f),scenes=cwScenes(f),counts={};
  const example=variants.get('Intent=Primary, State=Default');
  await f.loadFontAsync(example.findOne(n=>n.name==='Label').fontName);
  for(const b of compose('full',defaults()).topics.flatMap(t=>t.boards)){
    if(!designSpec(b)&&!(b.id in menuScreens||b.id in states||b.id in filters))continue;
    const frame=scenes[b.id],layers=cwLayerList(frame);
    for(const [i,s] of b.nodes.entries()){
      if(!s.button)continue;
      const old=layers[i],key=actionVariant(s),master=variants.get(key);
      if(!master||old.name!==s.name)throw Error('Mismatch '+key+' on '+b.id);
      if(old.type==='INSTANCE'&&(await old.getMainComponentAsync()).id===master.id)continue;
      const n=master.createInstance();
      try{
        const labelKey=Object.keys(n.componentProperties).find(k=>k.startsWith('Label#'));
        n.setProperties({[labelKey]:s.text});
        n.name=s.name;n.resize(s.w,s.h);
        const label=n.findOne(c=>c.name==='Label');label.fontSize=s.size;
        label.lineHeight={unit:'PIXELS',value:Math.ceil(s.size*1.23)};
        const actions=old.reactions.filter(r=>r.trigger.type==='ON_CLICK');
        const parent=old.parent;
        parent.insertChild(parent.children.indexOf(old),n);n.x=old.x;n.y=old.y;
        if(actions.length)await n.setReactionsAsync(actions);
        old.remove();counts[key]=(counts[key]||0)+1;
      }catch(e){n.remove();throw Error(b.id+' '+s.name+' '+e.message)}
    }
  }
  return counts;
}


// Six interactive practice instances. Their click stays local to this sample.
async function cwFeedback(f){
  const variants=cwActions(f),host=cwFind(f,'17').parent;
  const board=host.children.find(n=>n.name==='Atomic Design / Interactive buttons');
  if(host.children.some(n=>n.name==='Action feedback / States'))throw Error('Existing feedback states');
  const collection=(await f.variables.getLocalVariableCollectionsAsync()).find(v=>v.name==='City Watch');
  const colors=(await f.variables.getLocalVariablesAsync('COLOR')).filter(v=>v.variableCollectionId===collection.id);
  const fill=key=>f.variables.setBoundVariableForPaint(paint(cwColor(key)),'color',colors.find(v=>v.name===key));
  const first=variants.get('Intent=Primary, State=Default');
  await f.loadFontAsync(first.findOne(n=>n.name==='Label').fontName);
  await f.loadFontAsync({family:'Inter',style:'Bold'});
  const set=first.parent;
  const prop=Object.keys(set.componentPropertyDefinitions).find(k=>k.startsWith('Label#'));
  set.editComponentProperty(prop,{defaultValue:'Action'});
  for(const [key,c] of variants){
    const face=c.findOne(n=>n.name==='Face');
    if(key.endsWith('Hover')){
      face.strokeWeight=4;face.strokes=[fill('action/focus')];
      face.effects=face.effects.concat([cwShadow(9,16,.32)]);
    }
    if(key.endsWith('Pressed')){
      face.fills=[fill('text/primary')];
      c.findOne(n=>n.name==='Label').fills=[fill('surface/sheet')];
    }
  }
  const existing=actionIntents.map(intent=>board.children.find(n=>n.name==='Try '+intent));
  const all=[];
  for(const [i,intent] of actionIntents.entries()){
    for(const [j,phase] of ['Ready','Result'].entries()){
      const c=f.createComponent();host.appendChild(c);c.name='Intent='+intent+', Phase='+phase;
      c.resize(320,76);c.fills=[];c.clipsContent=false;c.x=4910+i*502;c.y=2220+j*154;
      const action=variants.get('Intent='+intent+', State='+(j?'Selected':'Default')).createInstance();
      c.appendChild(action);action.name='Action';action.x=0;action.y=0;
      action.setProperties({[prop]:j?['Equipped','Returned','Accepted','Rejected','Reviewed','Cancelled'][i]:actionDemo[i]});
      all.push(c);
    }
  }
  const demo=f.combineAsVariants(all,host);demo.name='Action feedback / States';demo.resizeWithoutConstraints(3200,420);
  demo.x=4820;demo.y=2080;demo.fills=[fill('surface/sheet')];demo.strokes=[];
  for(const [i,c] of all.entries()){
    c.x=155+Math.floor(i/2)*502;c.y=90+(i%2)*154;
    await c.setReactionsAsync([{trigger:{type:'ON_CLICK'},actions:[{type:'NODE',navigation:'CHANGE_TO',
      destinationId:all[i^1].id,transition:fadeTransition(),preserveScrollPosition:false}]}]);
  }
  for(const [i,old] of existing.entries()){
    const replacement=all[i*2].createInstance();board.appendChild(replacement);replacement.name=old.name;
    replacement.x=old.x;replacement.y=old.y;old.remove();
  }
  const cue=board.children.find(n=>n.name==='Hover or hold');
  cue.characters='Hover, hold, click';cue.fontSize=25;
  const title=f.createText();host.appendChild(title);title.name='Feedback instructions';
  title.fontName={family:'Inter',style:'Bold'};title.fontSize=32;title.characters='Click any sample in Present. Click again to reset.';title.fills=[fill('text/primary')];
  title.x=4820;title.y=1998;
  return {matrix:board.id,set:set.id,demo:demo.id};
}
async function cwActionAudit(f){
  const variants=cwActions(f),issues=[];
  if(variants.size!==42)issues.push('Expected 42 button variants');
  for(const intent of actionIntents)for(const state of actionStates){
    const name='Intent='+intent+', State='+state,master=variants.get(name);
    if(!master){issues.push('Missing '+name);continue}
    const events=actionEvents(state);
    if(master.reactions.length!==events.length)issues.push('Event count '+name);
    for(const [trigger,target] of events){
      const expected=variants.get('Intent='+intent+', State='+target);
      if(!expected||!master.reactions.some(r=>r.trigger.type===trigger&&r.actions.some(a=>a.navigation==='CHANGE_TO'&&a.destinationId===expected.id)))issues.push('Reaction '+name);
    }
    for(const layer of master.children)if(!layer.fills.concat(layer.strokes).every(p=>p.type!=='SOLID'||p.boundVariables&&p.boundVariables.color))issues.push('Unbound '+name+' / '+layer.name);
  }
  const demo=cwFind(f,'17').parent.children.find(n=>n.name==='Action feedback / States');
  if(!demo||demo.children.length!==12)issues.push('Missing six click pairs');
  else for(const [i,n] of demo.children.entries()){
    if(!n.reactions.some(r=>r.trigger.type==='ON_CLICK'&&r.actions.some(a=>a.navigation==='CHANGE_TO'&&a.destinationId===demo.children[i^1].id&&a.transition.type==='DISSOLVE')))issues.push('Demo toggle '+n.name);
  }
  return issues;
}