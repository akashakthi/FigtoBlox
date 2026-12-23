// City Watch production examples. The navigation ink belongs to the separate starter.
const cwPalette={
  'ink/950':'#0B101A','navy/800':'#23324C','paper/0':'#FFFFFF','mist/100':'#E6E9EF',
  'steel/300':'#BFC8D7','blue/400':'#49ACFC','gold/500':'#FFDA25','amber/700':'#CB7906',
  'lemon/100':'#FFF47A','leaf/700':'#13722C','red/700':'#B82C25','slate/600':'#34425A','sky/300':'#72C1FF','amber/400':'#FFAA34','cloud/100':'#EBF0F9'
};
const cwRoles={
  'text/primary':'ink/950','surface/rail':'navy/800','surface/sheet':'paper/0','surface/canvas':'mist/100',
  'action/disabled':'steel/300','action/focus':'blue/400','action/primary':'gold/500','depth/edge':'amber/700',
  'depth/light':'lemon/100','stat/gain':'leaf/700','stat/loss':'red/700','text/muted':'slate/600',
  'button/face':'action/primary','action/secondary':'sky/300','action/success':'leaf/700',
  'action/danger':'red/700','action/warning':'amber/400','action/neutral':'cloud/100'
};
const cwType={Title:[36,48],Action:[28,40],Stat:[20,28],Caption:[16,24]};
const cwSpacing={'space/12':12,'space/16':16,'stroke/2':2,'radius/3':3};
function cwColor(role){return cwPalette[role]||cwColor(cwRoles[role]);}
function cwShadow(y,radius,alpha){
  return {type:'DROP_SHADOW',color:{r:.015,g:.04,b:.09,a:alpha},offset:{x:0,y},radius,spread:0,visible:true,blendMode:'NORMAL'};
}
function cwFind(f,id){
  const mode=kitValue(f.root,'ftbStarter');
  const page=mode==='compact'?f.root.children[0]:f.root.children.find(p=>p.name===pageFor(id));
  if(!page)throw Error('Missing starter page '+id);
  const parent=mode==='compact'?page.children.find(n=>n.name===pageFor(id)):page;
  return parent.children.find(n=>kitValue(n,'ftbBoard')===id);
}
async function cwBuild(f,expand,register){
  await f.loadAllPagesAsync();
  const target=cwFind(f,expand?'18':'17'), host=target.parent;
  const compact=host.type==='SECTION';
  const created=[], vars={}, styles={}, parts={};
  const prefix='City Watch / ';
  const collections=await f.variables.getLocalVariableCollectionsAsync();
  const existing=collections.find(v=>v.name==='City Watch');
  if(Boolean(existing)!==expand)throw Error('Check City Watch collections before creating components.');
  const prior=host.children.filter(n=>kitValue(n,'cwKey'));
  if(prior.some(n=>kitValue(n,'cwKey')==='Full'))throw Error('Patterns already exist.');
  const track=n=>{created.push(n);return n};
  const root=(n,key)=>{track(n);n.setPluginData('cwKey',key);return n};
  const baseX=1620, baseY=target.y;
  const oldSize=compact?[host.width,host.height]:null;
  function undo(){
    for(const n of created.slice().reverse())if(!n.removed)n.remove();
    if(compact)host.resizeWithoutConstraints(oldSize[0],oldSize[1]);
  }
  const fonts=[{family:'Inter',style:'Bold'},{family:'Oswald',style:'Bold'}];
  await f.loadFontAsync(fonts[0]);
  try{await f.loadFontAsync(fonts[1])}catch(_){fonts[1]=fonts[0]}
  try{
    if(compact)host.resizeWithoutConstraints(Math.max(host.width,baseX+3360),Math.max(host.height,baseY+1160));
    if(!expand){
      const collection=track(f.variables.createVariableCollection('City Watch'));
      function token(name,type,value){
        const v=f.variables.createVariable(name,collection,type);
        v.setValueForMode(collection.defaultModeId,value);
        vars[name]=v;
      }
      for(const key of Object.keys(cwPalette))token(key,'COLOR',paint(cwPalette[key]).color);
      for(const key of Object.keys(cwRoles))token(key,'COLOR',f.variables.createVariableAlias(vars[cwRoles[key]]));
      for(const key of Object.keys(cwSpacing))token(key,'FLOAT',cwSpacing[key]);
      for(const key of Object.keys(cwType)){
        const style=track(f.createTextStyle());
        style.name=prefix+key;
        style.fontName=fonts[key==='Title'||key==='Action'?1:0];
        style.fontSize=cwType[key][0];style.lineHeight={unit:'PIXELS',value:cwType[key][1]};
        styles[key]=style;
      }
    }else{
      for(const v of await f.variables.getLocalVariablesAsync())if(v.variableCollectionId===existing.id)vars[v.name]=v;
      for(const s of await f.getLocalTextStylesAsync())if(s.name.startsWith(prefix))styles[s.name.slice(prefix.length)]=s;
      for(const n of cwFind(f,'17').parent.children)if(kitValue(n,'cwKey'))parts[kitValue(n,'cwKey')]=n;
    }
    const fill=role=>f.variables.setBoundVariableForPaint(paint(cwColor(role)),'color',vars[role]);
    const inkRole='text/primary', white='surface/sheet', navy='surface/rail', gold='action/primary';
    function put(parent,n,name,x,y,w,h,role){
      parent.appendChild(n);n.name=name;n.resize(w,h);n.x=x;n.y=y;
      if(role!==undefined)n.fills=role?[fill(role)]:[];
      return n;
    }
    function box(p,name,x,y,w,h,color){return put(p,f.createRectangle(),name,x,y,w,h,color)}
    function frame(p,name,x,y,w,h,color){const n=put(p,f.createFrame(),name,x,y,w,h,color);n.clipsContent=false;return n}
    function border(n,role=inkRole,width=2){
      n.strokes=[fill(role)];n.strokeAlign='INSIDE';n.strokeWeight=width;
      if(width===2)n.setBoundVariable('strokeWeight',vars['stroke/2']);
    }
    async function label(p,name,value,x,y,w,h,style,color=inkRole,align='LEFT'){
      const n=put(p,f.createText(),name,x,y,w,h,color);
      await n.setTextStyleIdAsync(styles[style].id);
      n.textAutoResize='NONE';n.textAlignHorizontal=align;n.textAlignVertical='CENTER';n.characters=value;
      return n;
    }
    function prop(main,child,name,field,type,value){
      const key=main.addComponentProperty(name,type,value);
      const refs={};refs[field]=key;child.componentPropertyReferences=refs;
    }
    function instance(p,master,name,x,y,values){
      const n=put(p,master.createInstance(),name,x,y,master.width,master.height);
      for(const key of Object.keys(values||{})){
        const full=Object.keys(n.componentProperties).find(k=>k.split('#')[0]===key);
        if(!full)throw Error('Missing '+key+' on '+master.name);
        const overrides={};overrides[full]=values[key];n.setProperties(overrides);
      }
      return n;
    }
    const sample=f.root.children.find(p=>p.name===pageFor('40'))||f.root.children[0];
    const atlas=sample.findOne(n=>n.name==='Item3_img');
    if(!atlas)throw Error('Missing local item atlas');
    function tile(i){return {type:'IMAGE',imageHash:atlas.fills[0].imageHash,scaleMode:'CROP',imageTransform:[[1/6,0,(i%6)/6],[0,1/4,Math.floor(i/6)/4]]}}
    function master(key,name,x,y,w,h,role){return root(put(host,f.createComponent(),name,baseX+x,baseY+y,w,h,role),key)}
    function variants(key,name,nodes,x,y,w,h){
      const set=root(f.combineAsVariants(nodes,host),key);
      set.name=name;set.resize(w,h);set.x=baseX+x;set.y=baseY+y;
      set.fills=[fill('surface/canvas')];set.cornerRadius=12;
      for(const n of nodes)n.setPluginData('cwKey','');
      return set;
    }

    if(!expand){
      const buttons=[], cards=[];
      const glyph=master('Mark','Icon/Plus',0,820,24,24,null);
      box(glyph,'Horizontal',2,10,20,4,inkRole);box(glyph,'Vertical',10,2,4,20,inkRole);
      const arrow=master('Arrow','Icon/Next',60,820,24,24,null);
      for(const sign of [-1,1]){const a=box(arrow,sign<0?'Upper':'Lower',6,sign<0?2:18,14,4,inkRole);a.rotation=sign*38}
      for(const [i,state] of ['Rest','Hover','Pressed','Focused','Busy','Disabled'].entries()){
        const disabled=i>=4, down=i===2, y=down?4:i===1?-2:0;
        const btn=master('Draft','State='+state,0,0,310,76,null);
        btn.clipsContent=false;
        const glow=box(btn,'FocusRing',-6,-6,322,88,null);
        border(glow,'action/focus',4);glow.visible=i===3;
        const face=box(btn,'Face',0,y,310,76,disabled?'action/disabled':i===1?'depth/light':'button/face');
        border(face);face.setBoundVariable('cornerRadius',vars['radius/3']);
        const lip=box(btn,'Highlight',3,3+y,304,4,white);lip.opacity=.66;
        const bevel=box(btn,'LowerEdge',2,74+y-(down?2:6),306,down?2:6,disabled?'text/muted':'depth/edge');
        face.effects=[cwShadow(down?2:6,down?2:9,.32),{type:'INNER_SHADOW',color:{r:1,g:1,b:1,a:.45},offset:{x:0,y:5},radius:7,visible:true,spread:0,blendMode:'NORMAL'}];
        const icon=instance(btn,glyph,'Icon',18,25+y);
        icon.visible=false;
        const caption=await label(btn,'Label',i===4?'Equipping…':i===5?'Unavailable':'Equip',44,y-2,222,76,'Action',inkRole,'CENTER');
        for(const n of [glow,face,bevel,lip,caption])n.constraints={horizontal:'STRETCH',vertical:'CENTER'};
        buttons.push(btn);
      }
      const buttonSet=variants('Buttons','Button/Primary',buttons,0,0,750,404);
      const titleKey=buttonSet.addComponentProperty('Label','TEXT','Equip');
      const showKey=buttonSet.addComponentProperty('Show icon','BOOLEAN',false);
      const swapKey=buttonSet.addComponentProperty('Glyph','INSTANCE_SWAP',glyph.id);
      buttons.forEach((b,i)=>{
        b.x=40+(i%2)*360;b.y=40+Math.floor(i/2)*124;
        if(i<4){
          b.findOne(n=>n.name==='Label').componentPropertyReferences={characters:titleKey};
          b.findOne(n=>n.name==='Icon').componentPropertyReferences={visible:showKey,mainComponent:swapKey};
        }
      });
      const panel=master('Panel','Panel/Equipment',812,0,422,400,white);
      border(panel);panel.effects=[cwShadow(12,24,.24)];
      box(panel,'Header',2,2,418,92,navy);
      box(panel,'Rule',2,89,418,5,gold);
      prop(panel,await label(panel,'Title','Reef Blade',24,20,374,52,'Title',white),'Title','characters','TEXT','Reef Blade');
      for(const [i,state] of ['Rest','Selected','Locked','Equipped'].entries()){
        const c=master('Draft','State='+state,0,0,120,120,navy);
        const art=box(c,'Artwork_img',4,4,112,112,null);art.fills=[tile(i===2?3:2)];
        if(i===1){border(c,gold,4);box(c,'Selection',0,0,34,8,gold)}
        if(i===2){box(c,'Veil',4,4,112,112,inkRole).opacity=.7;await label(c,'Requirement','Lv. 12',4,38,112,44,'Stat',white,'CENTER')}
        if(i===3){box(c,'Ribbon',0,0,120,26,navy);await label(c,'Status','Equipped',0,0,120,26,'Caption',white,'CENTER')}
        box(c,'CounterPlate',54,88,62,28,inkRole);
        await label(c,'Quantity','1',55,89,54,26,'Caption',white,'RIGHT');
        cards.push(c);
      }
      const slots=variants('Slots','Item/Slot',cards,0,460,750,196);
      const count=slots.addComponentProperty('Count','TEXT','1');
      cards.forEach((c,i)=>{c.x=42+i*182;c.y=38;c.findOne(n=>n.name==='Quantity').componentPropertyReferences={characters:count}});
      const example=root(instance(host,buttons[0],'Equip_button',baseX+860,baseY+500),'Preview');
      const chips=root(frame(host,'City Watch / Color roles',baseX,baseY+916,1240,154,white),'Roles');
      for(const [i,role] of Object.keys(cwRoles).slice(0,12).entries()){
        const x=18+100*i;const chip=box(chips,'Swatch'+i,x,18,92,68,role);border(chip);
        await label(chips,'Role'+i,role.split('/')[1],x,92,92,40,'Caption',inkRole,'CENTER');
      }
      if(register)register(undo);
      return {button:example.id,panel:panel.id,buttons:buttonSet.id,slots:slots.id,roles:chips.id,tokens:Object.keys(vars).length,font:styles.Action.fontName};
    }

    const rows=master('Stats','Stat/Comparison',0,842,368,54,white);
    box(rows,'Divider',0,52,368,2,'surface/canvas');
    for(const [name,value,x,w] of [['Stat','ATK',0,72],['Current','18',76,78],['Next','24',176,78],['Delta','+6',262,106]]){
      const text=await label(rows,name,value,x,4,w,42,'Stat',name==='Delta'?'stat/gain':inkRole,name==='Stat'?'LEFT':'RIGHT');
      prop(rows,text,name,'characters','TEXT',value);
    }
    await label(rows,'To','›',158,4,20,42,'Stat','text/muted','CENTER');
    const screens=[];
    for(const [i,key] of ['Full','Empty'].entries()){
      const screen=root(frame(host,key==='Full'?'Equipment_panel':'Filtered_panel',baseX+1520*i,baseY,1440,754,'surface/canvas'),key);
      screens.push(screen);
      screen.clipsContent=true;
      box(screen,'Header',0,0,1440,102,navy);
      box(screen,'Signal',0,98,1440,4,gold);
      await label(screen,'Title','EQUIPMENT',48,23,384,54,'Title',white);
      await label(screen,'Balance','CREDITS     999,999,999',882,26,500,48,'Stat',gold,'RIGHT');
      const close=await label(screen,'Close_button_close','×',1368,19,64,64,'Title',white,'CENTER');
      await label(screen,'Category',i?'SEARCH    /    0 MATCHES':'ALL ITEMS     /     24',48,132,802,42,'Action',navy);
      if(!i){
        const scroll=frame(screen,'Items_scroll',32,188,824,512,white);
        scroll.clipsContent=true;scroll.overflowDirection='VERTICAL';
        const grid=frame(scroll,'ItemCards_grid',16,16,780,516,null);
        grid.layoutMode='HORIZONTAL';grid.layoutWrap='WRAP';grid.itemSpacing=12;grid.counterAxisSpacing=12;
        grid.primaryAxisSizingMode='FIXED';grid.counterAxisSizingMode='FIXED';grid.resize(780,516);
        grid.setBoundVariable('itemSpacing',vars['space/12']);
        for(let j=0;j<24;j++){
          const item=instance(grid,parts.Slots.children[j===2?1:j===3?2:j===0?3:0],'Item'+String(j+1).padStart(2,'0')+'_button',0,0,{Count:j===22?'9,999':'1'});
          item.findOne(n=>n.name==='Artwork_img').fills=[tile(j)];
        }
        box(scroll,'Tail',0,532,824,16,white);
        instance(screen,parts.Panel,'ItemDetails',922,188,{Title:'Reef Blade'});
        await label(screen,'Previous','CURRENT    /    Patrol Saber',949,303,360,42,'Caption','text/muted');
        const stats=frame(screen,'StatRows_list',949,363,368,120,null);
        stats.layoutMode='VERTICAL';stats.itemSpacing=12;stats.counterAxisSizingMode='FIXED';
        instance(stats,rows,'Attack',0,0);
        const speed=instance(stats,rows,'Speed',0,66,{Stat:'SPD',Current:'12',Next:'10',Delta:'−2'});
        speed.findOne(n=>n.name==='Delta').fills=[fill('stat/loss')];
        await label(screen,'Status','Rare   /   Slot 03',949,506,362,40,'Stat','text/muted');
        const action=instance(screen,parts.Buttons.children[0],'Equip_button',922,608);
        action.resize(422,76);
      }else{
        box(screen,'BlankSheet',48,188,1344,512,white);
        const illustration=box(screen,'EmptyArt_img',656,224,128,128,null);illustration.fills=[tile(5)];
        await label(screen,'EmptyTitle','No equipment found',218,366,1004,56,'Title',inkRole,'CENTER');
        await label(screen,'SearchTerm','No results for “Stormwatch ceremonial longsword of the eastern district”.',180,443,1080,66,'Stat','text/muted','CENTER');
        const reset=instance(screen,parts.Buttons.children[3],'Reset_button',512,552,{Label:'Clear all equipment filters'});
        reset.resize(416,76);
      }
    }
    const d=root(frame(host,'Confirmation_panel',baseX+510,baseY+826,850,260,white),'Dialog');
    border(d);d.effects=[cwShadow(16,32,.34)];
    box(d,'Heading',2,2,846,70,navy);
    await label(d,'Title','Equip Reef Blade?',32,8,760,56,'Title',white);
    await label(d,'Change','ATK   +6      /      SPD   −2      ·      Replaces Patrol Saber',36,81,772,48,'Stat');
    instance(d,parts.Buttons.children[0],'Confirm_button',490,151);
    await label(d,'Cancel_button_close','Cancel',48,151,310,76,'Action',navy,'CENTER');
    if(register)register(undo);
    return {full:screens[0].id,empty:screens[1].id,dialog:d.id,row:rows.id};

  }catch(error){
    undo();
    throw error;
  }
}

async function cwEnhance(f){
  const page=kitValue(f.root,'ftbStarter')==='compact'?f.root.children[0]:f.root.children.find(p=>p.name===pageFor('30'));
  const boards={};
  for(const n of page.findAll(n=>n.type==='FRAME'&&!!kitValue(n,'ftbBoard')))boards[kitValue(n,'ftbBoard')]=n;
  const overlays=['confirmBuy','confirmUpgrade','reward','funds','short'];
  let linked=0;
  for(const id of overlays){
    const modal=boards[id];
    const scene=modal.children.find(c=>c.name==='Skyline');
    const scrim=modal.children.find(c=>c.name==='Dim');
    if(!scene||!scrim)throw Error('Missing dialog '+id);
    for(const key of Object.keys(boards)){
      for(const n of boards[key].children){
        if(!n.reactions||!n.reactions.some(r=>r.actions.some(a=>a.destinationId===modal.id)))continue;
        await n.setReactionsAsync([{trigger:{type:'ON_CLICK'},actions:[{type:'NODE',destinationId:modal.id,navigation:'OVERLAY',transition:fadeTransition(),preserveScrollPosition:false}]}]);
        linked++;
      }
    }
    modal.fills=[];scene.visible=false;
    scrim.fills=[Object.assign({},paint('#071426'),{opacity:.62})];
    scrim.effects=[{type:'BACKGROUND_BLUR',radius:14,visible:true}];
    const band=modal.children.find(n=>n.name==='Band');
    if(id!=='reward')band.fills=[{type:'GRADIENT_LINEAR',gradientTransform:[[1,0,0],[0,1,0]],gradientStops:[{position:0,color:{r:.1,g:.17,b:.3,a:1}},{position:1,color:{r:.18,g:.36,b:.6,a:1}}]}];
    const edge=modal.children.find(n=>n.name==='Edge');
    edge.effects=[cwShadow(16,36,.48)];
    // Cancel and Back keep their explicit dissolved return to the exact parent.
  }
  return linked;
}
async function cwAudit(f){
  await f.loadAllPagesAsync();
  const fonts=await f.getLocalTextStylesAsync();
  await Promise.all(fonts.filter(s=>s.name.startsWith('City Watch / ')).map(s=>f.loadFontAsync(s.fontName)));
  const issues=[], roots={}, counts={controls:0,items:0,instances:0,bindings:0,labels:0};
  const variables=await f.variables.getLocalVariablesAsync();
  const local=(await f.variables.getLocalVariableCollectionsAsync()).find(c=>c.name==='City Watch');
  const tokens=variables.filter(v=>local&&v.variableCollectionId===local.id);
  for(const [role,primitive] of Object.entries(cwRoles)){
    const a=tokens.find(v=>v.name===role),b=tokens.find(v=>v.name===primitive);
    if(!a||!b||!a.valuesByMode[local.defaultModeId]||a.valuesByMode[local.defaultModeId].id!==b.id)issues.push('Alias '+role);
  }
  for(const k of ['17','18'])for(const n of cwFind(f,k).parent.children){
    const key=kitValue(n,'cwKey');if(key)roots[key]=n;
  }
  for(const key of ['Preview','Buttons','Slots','Panel','Full','Empty','Dialog','Stats']){
    if(!roots[key]){issues.push('Missing '+key);continue}
    const all=[roots[key]].concat(roots[key].findAll(()=>true));
    for(const n of all){
      const tag=key+'/'+n.name;
      if(n.children&&new Set(n.children.map(c=>c.name)).size!==n.children.length)issues.push('Sibling names '+tag);
      if(/^(Rectangle|Text|Group|Vector|Frame|Instance|Component) *\d*$/i.test(n.name))issues.push('Generic '+tag);
      if(n.name.includes('_')&&!/^[A-Z][A-Za-z0-9]*_(button(_close)?|panel|img|grid|list|scroll)$/.test(n.name))issues.push('Tag '+tag);
      if(n.type==='INSTANCE'){
        counts.instances++;
        const main=await n.getMainComponentAsync();
        if(!main||main.remote)issues.push('Missing local component '+tag);
      }
      if(n.name.includes('_button')){
        counts.controls++;
        if(!['INSTANCE','TEXT','FRAME','COMPONENT'].includes(n.type))issues.push('Flattened '+tag);
      }
      if(/^Item\d+_button$/.test(n.name)){
        counts.items++;if(n.type!=='INSTANCE')issues.push('Detached '+tag);
      }
      if(n.type==='TEXT'){
        counts.labels++;
        if(n.hasMissingFont||!n.textStyleId||!['Inter','Oswald'].includes(n.fontName.family))issues.push('Font '+tag);
      }
      for(const p of (n.fills||[]).concat(n.strokes||[]))if(p.type==='SOLID'){
        if(!p.boundVariables||!p.boundVariables.color||!tokens.some(v=>v.id===p.boundVariables.color.id))issues.push('Literal '+tag);
        else counts.bindings++;
      }
    }
  }
  if(roots.Full&&roots.Empty){
    const scroll=roots.Full.findOne(n=>n.name==='Items_scroll'),grid=roots.Full.findOne(n=>n.name==='ItemCards_grid');
    if(!scroll||!scroll.clipsContent||scroll.overflowDirection!=='VERTICAL'||scroll.height>roots.Full.height-scroll.y)issues.push('Scroll bounds');
    if(!grid||grid.children.length!==24||grid.children[0].x!==0||grid.children[23].y!==396||grid.children[23].x!==660||grid.width!==780)issues.push('Grid geometry');
    if(roots.Empty.findOne(n=>/^Item\d+_button$/.test(n.name)))issues.push('Empty grid');
    for(const key of ['Full','Empty','Dialog','Preview'])if(roots[key]){
      for(const n of roots[key].findAll(n=>n.type==='TEXT')){
        const t=f.createText();try{t.visible=false;t.fontName=n.fontName;t.fontSize=n.fontSize;t.lineHeight=n.lineHeight;t.characters=n.characters;t.textAutoResize='WIDTH_AND_HEIGHT';
          if(t.width>n.width+1||t.height>n.height+1)issues.push('Overflow '+n.characters);
        }finally{t.remove()}
      }
    }
  }
  return {issues,counts};
}
async function cwPolish(f){
  const parts={};
  for(const id of ['17','18'])for(const n of cwFind(f,id).parent.children)parts[kitValue(n,'cwKey')]=n;
  const collection=(await f.variables.getLocalVariableCollectionsAsync()).find(c=>c.name==='City Watch');
  const vars=(await f.variables.getLocalVariablesAsync('COLOR')).filter(v=>v.variableCollectionId===collection.id);
  const fill=role=>f.variables.setBoundVariableForPaint(paint(cwColor(role)),'color',vars.find(v=>v.name===role));
  function stripe(parent,name,x,y,w,h,angle,color,index){
    const r=f.createRectangle();
    parent.insertChild(index,r);r.name=name;r.resize(w,h);r.rotation=angle;r.x=x;r.y=y;r.fills=[fill(color)];
    return r;
  }
  for(const screen of [parts.Full,parts.Empty]){
    if(screen.children.some(n=>n.name==='TitlePlate'))continue;
    const get=name=>screen.children.find(c=>c.name===name);
    get('Balance').x=808;
    get('Title').x=56;
    stripe(screen,'TitlePlate',0,0,300,98,0,'text/primary',1);
    stripe(screen,'Flash',309,-12,16,110,-12,'action/primary',2);
    stripe(screen,'SpeedLine',336,-12,6,110,-12,'action/primary',3);
    stripe(screen,'Inset',870,24,470,54,0,'text/primary',4);
    stripe(screen,'WalletEdge',870,73,470,5,0,'action/focus',5);
    const close=get('Close_button_close');
    const cross=stripe(screen,'ClosePlate',1368,19,64,64,0,'stat/loss',6);
    cross.strokes=[fill('text/primary')];cross.strokeWeight=3;cross.effects=[cwShadow(4,2,.48)];
    close.x=1368;close.y=16;
    const category=get('Category');category.x=64;
    stripe(screen,'Marker',34,136,12,38,-10,'action/focus',6);
  }
  const scroll=parts.Full.children.find(n=>n.name==='Items_scroll');
  scroll.resize(812,548);
  scroll.children.find(n=>n.name==='Tail').resize(812,16);
  const stats=parts.Full.children.find(n=>n.name==='StatRows_list');
  stats.primaryAxisSizingMode='FIXED';stats.resize(368,120);
  if(!parts.Panel.children.some(n=>n.name==='Trim')){
    parts.Panel.clipsContent=true;
    stripe(parts.Panel,'Trim',355,-28,34,112,-24,'action/focus',1).opacity=.48;
    stripe(parts.Panel,'Shine',392,-28,12,112,-24,'action/focus',1);
    const mark=stripe(parts.Panel,'InsetShadow',2,94,418,7,0,'text/muted',1);
    mark.opacity=.15;
  }
  const b=parts.Buttons.children;
  const change=(type,destinationId)=>({trigger:{type},actions:[{type:'NODE',navigation:'CHANGE_TO',destinationId,transition:{type:'SMART_ANIMATE',easing:{type:'EASE_OUT'},duration:.12},preserveScrollPosition:false}]});
  await b[0].setReactionsAsync([change('ON_HOVER',b[1].id),change('ON_PRESS',b[2].id)]);
  await b[1].setReactionsAsync([change('ON_PRESS',b[2].id)]);
  await b[3].setReactionsAsync([change('ON_PRESS',b[2].id)]);

}
async function cwShare(f){
  f.root.setSharedPluginData('figtoblox','ftbStarter',kitValue(f.root,'ftbStarter'));
  for(const p of f.root.children){
    const nodes=[];
    for(const n of p.children)if(n.type==='SECTION')nodes.push(...n.children);else nodes.push(n);
    for(const n of nodes)for(const key of ['ftbBoard','cwKey'])if(n.getPluginData(key))n.setSharedPluginData('figtoblox',key,n.getPluginData(key));
  }
}
