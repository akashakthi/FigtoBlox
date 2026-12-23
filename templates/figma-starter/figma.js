function kitPainter(f,fonts,images,links,runs,solid=paint){
    let component=null;
    function attach(parent,n,spec){
      parent.appendChild(n);
      n.name=spec.name;
      n.resize(spec.w,spec.h);
      n.x=spec.x;
      n.y=spec.y;
      return n;
    }
    function draw(parent,s){
      let node;
      if(s.button)node=drawRaised(f,parent,s,fonts,attach);
      else if(s.mark && component)node=attach(parent,component.createInstance(),s);
      else if(s.mark){
        component=attach(parent,f.createComponent(),s);
        node=component;
        node.fills=[solid(blue)];
        node.cornerRadius=8;
        for(const [x,y,w,h] of [[9,9,20,6],[9,19,12,10]]){
          const bar=attach(node,f.createRectangle(),{name:'Mark',x,y,w,h});
          bar.fills=[paint('#FFFFFF')];
        }
      }else if(s.text!==undefined){
        node=attach(parent,f.createText(),s);
        node.fontName=s.display&&fonts[2]?fonts[2]:fonts[s.weight===700?1:0];
        node.fontSize=s.size;
        node.lineHeight={unit:'PIXELS',value:Math.ceil(s.size*1.24)};
        node.textAutoResize='HEIGHT';
        node.characters=s.text;
        node.textAlignHorizontal=s.align||'LEFT';
        node.fills=[solid(s.color)];
        if(s.link)links.push({node,target:s.link});
      }else{
        if(s.poly||s.dots){
          node=attach(parent,f.createVector(),s);
          const points=(s.poly||[]).map(p=>[p[0]*s.w/100,p[1]*s.h/100].join(' '));
          node.vectorPaths=[{windingRule:'NONZERO',data:s.dots?tonePath(s):'M '+points.join(' L ')+' Z'}];
          node.strokes=[];
          node.x=s.x;node.y=s.y;
        }else node=attach(parent,f.createRectangle(),s);
        if(s.image){
          const img={type:'IMAGE',imageHash:images[s.image],scaleMode:s.crop?'FILL':'FIT'};
          if(s.topCrop){
            img.scaleMode='CROP';
            img.imageTransform=[[1,0,0],[0,(s.h/s.w)*(1672/941),0]];
          }
          if(s.victory){img.scaleMode='CROP';img.imageTransform=[[.68,0,.32],[0,.821,0]]}
          if(s.portrait){img.scaleMode='CROP';img.imageTransform=[[.149,0,.656],[0,.265,.038]]}
          if(s.grey)img.filters={saturation:-1};
          if(s.tile!==undefined){
            img.scaleMode='CROP';
            img.imageTransform=s.image==='menu'?[[.25,0,(s.tile%4)/4],[0,1/3,Math.floor(s.tile/4)/3]]:[[1/6,0,(s.tile%6)/6],[0,1/4,Math.floor(s.tile/6)/4]];
          }
          node.fills=[img];
        }else node.fills=[solid(s.fill)];
        if(s.name==='Dim'||s.name==='Scrim'){
          node.fills=[Object.assign({},solid(s.fill),{opacity:s.opacity})];
          node.effects=[{type:'BACKGROUND_BLUR',radius:12,visible:true}];
        }else if(s.opacity!==undefined)node.opacity=s.opacity;
        if(s.name==='Window'||s.name==='Sheet')node.effects=[{type:'DROP_SHADOW',color:{r:0,g:.04,b:.13,a:.32},offset:{x:0,y:14},radius:26,spread:0,visible:true,blendMode:'NORMAL'}];
        if(!s.poly&&!s.dots)node.cornerRadius=s.r;
      }
      applyFinish(node,s);
      if(s.to) runs.push({node,target:s.to});
    }
    return {attach,draw};
}
// Figma development plugin adapter. No network, client secrets or external libraries.
function paint(hex) {
  const n=parseInt(hex.substring(1),16);
  return {type:'SOLID',color:{r:(n>>16)/255,g:((n>>8)&255)/255,b:(n&255)/255}};
}
function defaults() {
  return {owner:'Design team',version:'v0.1',status:'Draft',date:new Date().toISOString().slice(0,10)};
}
function arrange(section){
  const placements=[];
  const page=pageNumber(section.topics[0].id);
  const wide=section.topics.some(t=>t.boards.some(b=>b.width));
  const columns=page==='05'?1:page==='06'||page==='00'?2:page==='07'?4:3;
  const row=page==='05'?1280:wide?1200:1000;
  let width=0,height=0,pos=0;
  for(const topic of section.topics){
    for(const board of topic.boards){
      const col=pos%columns;
      const gallery=board.id.startsWith("final-");
      const x=gallery?80+(pos-10)%4*2040:80+col*(wide?2020:1540)-(col&&(page==='06')?440:0);
      const y=gallery?6220+Math.floor((pos-10)/4)*1080:80+Math.floor(pos/columns)*row;
      placements.push({board,x,y});
      width=Math.max(width,x+(board.width||1440)+80);
      height=Math.max(height,y+(board.height||900)+80);
      pos++;
    }
  }
  return {placements,width:page==='05'?4700:width,height:page==='05'?4520:height};
}
function kitValue(node,key){
  return node.getPluginData(key)||(node.getSharedPluginData&&node.getSharedPluginData('figtoblox',key))||'';
}
async function createKit(f,mode,art,extend) {
  const rollback=[];
  if(f.root.children.length!==1 || f.currentPage.children.length || kitValue(f.root,'ftbStarter'))
    throw Error('Open a new empty Figma Design file. Existing content was left untouched.');
  const plan=compose(mode,defaults());
  const fonts=[{family:'Inter',style:'Regular'},{family:'Inter',style:'Bold'}];
  const available=await f.listAvailableFontsAsync();
  const display=available.find(a=>a.fontName.family==='Oswald'&&a.fontName.style==='Bold');
  if(display)fonts.push(display.fontName);
  await Promise.all(fonts.map(font=>f.loadFontAsync(font)));
  const images={};
  for(const key of Object.keys(art))images[key]=f.createImage(f.base64Decode(art[key])).hash;
  if(f.root.children.length!==1 || f.currentPage.children.length)throw Error('File changed. Use an empty draft.');
  const page=f.currentPage, original=page.name, created=[], pages=[], frames={}, links=[], runs=[];
  let collection=null, accent=null;
  try {
    collection=f.variables.createVariableCollection('FigtoBlox / Documentation');
    accent=f.variables.createVariable('Kit / Navigation',collection,'COLOR');
    accent.setValueForMode(collection.defaultModeId,paint(blue).color);
    const solid=color=>color===blue?f.variables.setBoundVariableForPaint(paint(color),'color',accent):paint(color);
    const {attach,draw}=kitPainter(f,fonts,images,links,runs,solid);
    for(let i=0;i<plan.pages.length;i++){
      const data=plan.pages[i],p=i===0?page:f.createPage();
      pages.push(p);
      p.name=data.name;
      // Append directly so the editor stays on the cover while other pages populate.
      let y=0;
      for(const section of data.sections){
        const layout=arrange(section);
        let parent=p;
        if(mode==='compact'){
          parent=f.createSection();
          created.push(parent);
          parent.name=section.name;
          parent.resizeWithoutConstraints(layout.width,layout.height);
          parent.x=0; parent.y=y;
          parent.fills=[paint('#DDDFE6')];
          y+=layout.height+280;
        }
        for(const {board:b,x,y:top} of layout.placements) {
          const frame=f.createFrame();
          if(mode==='full'&&p===page)created.push(frame);
          attach(parent,frame,{name:b.name,w:b.width||1440,h:b.height||900,x,y:top});
          frame.fills=[paint(b.background)];
          frame.setPluginData('ftbBoard',b.id);
          frames[b.id]=frame;
          for(const node of b.nodes)draw(frame,node);
        }
      }
    }
    for(const {node,target} of links)node.hyperlink={type:'NODE',value:frames[target].id};
    for(const {node,target} of runs)await node.setReactionsAsync([{
      trigger:{type:'ON_CLICK'},actions:[{type:'NODE',destinationId:frames[target].id,
        navigation:'NAVIGATE',transition:fadeTransition(),preserveScrollPosition:true}]
    }]);
    const flowPage=mode==='compact'?page:pages.find(p=>p.name===pageFor('30'));

    flowPage.flowStartingPoints=[{nodeId:frames.hud.id,name:'City Watch / Main HUD'},{nodeId:frames.browse.id,name:'INV-01 / Equipment'}];
    await f.setCurrentPageAsync(page);
    await f.setFileThumbnailNodeAsync(frames['00']);
    f.root.setPluginData('ftbStarter',mode);
    if(extend)await extend(fn=>rollback.push(fn));
    f.viewport.scrollAndZoomIntoView([frames['00']]);
    return {mode,pages:pages.length,boards:Object.keys(frames).length,root:frames.sample.id};
  } catch(error) {
    // Remove only objects created during this invocation.
    await f.setCurrentPageAsync(page);
    for(const revert of rollback.reverse())revert();
    if(f.root.setSharedPluginData)f.root.setSharedPluginData('figtoblox','ftbStarter','');
    for(const p of pages.slice(1).reverse())if(!p.removed)p.remove();
    for(const node of created.reverse())if(!node.removed)node.remove();
    if(accent)accent.remove();
    if(collection)collection.remove();
    page.name=original;
    f.root.setPluginData('ftbStarter','');
    throw error;
  }
}

// Resolve every destination against the current copy. No original file IDs are embedded.
async function checkKit(f){
  const mode=kitValue(f.root,'ftbStarter');
  if(!mode)throw Error('Run Check this copy in a generated starter or its duplicate.');
  await f.loadAllPagesAsync();
  const plan=compose(mode,defaults()), issues=[], boards={}, pages=f.root.children;
  const vars=await f.variables.getLocalVariablesAsync('COLOR');
  const accent=vars.find(v=>v.name==='Kit / Navigation'&&!v.remote);
  if(!accent)issues.push('Missing local navigation variable');
  if(pages.length!==plan.pages.length)issues.push('Unexpected page count');
  for(const entry of plan.pages){
    const page=pages.find(p=>p.name===entry.name);
    if(!page){issues.push('Missing page '+entry.name);continue;}
    for(const section of entry.sections){
      const host=mode==='full'?page:page.children.find(c=>c.type==='SECTION'&&c.name===section.name);
      if(!host){issues.push('Missing section '+section.name);continue;}
      for(const topic of section.topics)for(const spec of topic.boards){
        const frame=host.children.find(n=>kitValue(n,'ftbBoard')===spec.id);
        if(!frame)issues.push('Missing '+spec.name);
        else boards[spec.id]=frame;
      }
    }
  }
  const cover=boards['00'], logo=cover&&cover.children.find(n=>n.type==='COMPONENT');
  if(!logo||logo.remote)issues.push('Missing local kit mark');
  const thumb=f.getFileThumbnailNodeAsync?await f.getFileThumbnailNodeAsync():f.getFileThumbnailNode();
  if(!thumb||!cover||thumb.id!==cover.id)issues.push('Cover thumbnail');
  const flow=mode==='compact'?pages[0]:pages.find(p=>p.name===pageFor('30'));
  if(!flow||!boards.browse||!flow.flowStartingPoints.some(s=>s.nodeId===boards.browse.id))issues.push('Browse flow start');
  if(!flow||!boards.hud||!flow.flowStartingPoints.some(s=>s.nodeId===boards.hud.id))issues.push('HUD flow start');
  for(const topic of plan.topics)for(const spec of topic.boards){
    const frame=boards[spec.id];
    if(!frame)continue;
    const layers=frame.children.flatMap(n=>n.name==="Items_scroll"?n.children:[n]);
    for(const [i,model] of spec.nodes.entries()){
      const node=layers[i];
      const key=spec.id+' / '+model.name;
      if(!node || node.name!==model.name){issues.push('Layer order or name '+key);continue;}
      if(model.button&&node.type!=='INSTANCE'&&(!node.children||node.children[0].effects.length<3||node.children[1].hasMissingFont))issues.push('Button face or label '+key);
      if(node.type==='TEXT'&&node.hasMissingFont)issues.push('Missing font '+key);
      if(model.mark&&spec.id!=='00'){
        const main=node.type==='INSTANCE'&&await node.getMainComponentAsync();
        if(!main||!logo||main.id!==logo.id||main.remote)issues.push('Component link '+key);
      }
      const art=model.image&&node.type==='INSTANCE'?node.findOne(n=>n.name==='Artwork_img'):node;
      if(model.image&&(!art||!art.fills[0]||!art.fills[0].imageHash||!f.getImageByHash(art.fills[0].imageHash)))issues.push('Image '+key);
      if(model.link){
        if(!boards[model.link]||!node.hyperlink||node.hyperlink.type!=='NODE'||node.hyperlink.value!==boards[model.link].id)issues.push('Link '+key);
        const color=node.fills[0]&&node.fills[0].boundVariables;
        if(model.color===blue&&(!accent||!color||!color.color||color.color.id!==accent.id))issues.push('Variable binding '+key);
      }
      if(model.to&&node.reactions.some(r=>r.trigger.type==='ON_CLICK'&&r.actions.some(a=>a.type==='NODE'&&(!a.transition||a.transition.type!=='DISSOLVE'||a.transition.duration<=0))))issues.push('Missing dissolve '+key);
      if(model.to&&(!boards[model.to]||!node.reactions.some(r=>r.trigger.type==='ON_CLICK'&&r.actions.some(a=>a.destinationId===boards[model.to].id||a.type==='CLOSE'&&['confirmBuy','confirmUpgrade','short'].includes(spec.id)&&['Cancel_button','×'].includes(model.name)))))issues.push('Action '+key);
    }
  }
  return {mode,boards:Object.keys(boards).length,issues};
}
