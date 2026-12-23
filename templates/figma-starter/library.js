// The same local masters serve the design gallery and the playable scenes.
const menuLabels=['Bag','Character','Upgrade','Daily','Shop','Settings','Gold','Gems','Chest','Star','Badge','Fight'];
function cwFamily(s){
  if(s.button)return 'Action/'+(s.state==='Disabled'?'Disabled':s.tone==='blue'?'Secondary':'Primary');
  if(s.image==='menu')return 'Menu/'+menuLabels[s.tile];
  if(s.image==='items')return 'Gear/'+catalog[s.tile];
  if(['Back_button','Close_button_close'].includes(s.name))return 'Navigation/'+(s.name==='Back_button'?'Back':'Exit');
  if(['Quest row','Offer','Window','Sheet','Left sheet','Preferences'].includes(s.name))
    return 'Surface/'+(s.name==='Window'&&s.w>1500?'Result':s.name);
  return '';
}
function cwScenes(f){
  const host=cwFind(f,'20').parent, play=cwFind(f,'30').parent;
  const result={};
  for(const p of [host,play])for(const n of p.children){
    const id=kitValue(n,'ftbBoard');
    if(id)result[id]=n;
  }
  return result;
}
const designSpec=b=>/^hi[0-4]$/.test(b.id)||b.id.startsWith('final-');
function cwLayerList(frame){
  return frame.children.flatMap(n=>n.name==='Items_scroll'?n.children:[n]);
}
async function cwLibrary(f,filter){
  const host=cwFind(f,'18').parent, scenes=cwScenes(f);
  const plan=compose('full',defaults()), specs=plan.topics.flatMap(t=>t.boards);
  const assets=specs.filter(b=>designSpec(b)||b.id in menuScreens||b.id in states);
  const samples=new Map();
  for(const b of assets){
    const frame=scenes[b.id];
    if(!frame)continue;
    const layers=cwLayerList(frame);
    b.nodes.forEach((s,i)=>{
      const key=cwFamily(s);
      if(key&&!samples.has(key)&&layers[i]&&layers[i].type!=='INSTANCE')samples.set(key,[s,layers[i]]);
    });
  }
  let shelf=host.children.find(n=>n.name==='City Watch / Screen components');
  if(!shelf){
    shelf=f.createFrame();host.appendChild(shelf);
    shelf.name='City Watch / Screen components';shelf.x=80;shelf.y=2660;
    shelf.resize(4540,1760);shelf.fills=[paint('#DFE6EF')];
    if(host.type==='SECTION')host.resizeWithoutConstraints(host.width,4520);
  }
  const masters=new Map(shelf.children.filter(n=>n.type==='COMPONENT').map(n=>[n.name,n]));
  const slots=host.children.find(n=>kitValue(n,'cwKey')==='Slots');
  const primary=host.children.find(n=>kitValue(n,'cwKey')==='Buttons').children[0];
  const fonts=await f.listAvailableFontsAsync();
  const title=fonts.find(t=>t.fontName.family==='Oswald'&&t.fontName.style==='Bold');
  const font=title?title.fontName:{family:'Inter',style:'Bold'};
  await f.loadFontAsync(font);
  function note(name,content,x,y,size,width){
    if(shelf.children.some(n=>n.name===name))return;
    const t=f.createText();shelf.appendChild(t);t.name=name;t.fontName=font;t.fontSize=size;
    t.characters=content;t.fills=[paint('#132946')];t.resize(width,size*1.6);t.x=x;t.y=y;
  }
  const areas={Menu:[68,208,12,168,166],Gear:[68,538,12,168,185],Action:[2220,200,3,700,166],
    Navigation:[2220,514,2,370,170],Surface:[2220,882,3,716,243]};
  for(const [key,label,x,y] of [['Menu','01   /   HUD & RESOURCES',68,64],['Gear','02   /   INVENTORY',68,404],
    ['Action','03   /   ACTIONS',2220,64],['Navigation','04   /   NAVIGATION',2220,398],['Surface','05   /   PANELS & RESULTS',2220,750]])
    note('Heading '+key,label,x,y,50,2010);
  note('Instructions','Edit a master here to update the matching artwork on 06 and 07.',68,1030,36,2000);
  note('Instructions 2','Use Item/Slot for equipment states. Use Button/Primary for input feedback.',68,1110,30,2000);
  for(const [key,[s,node]] of samples){
    if(masters.has(key))continue;
    const [family,label]=key.split('/'),[x,y,cols,dx,dy]=areas[family];
    const index=Array.from(masters.keys()).filter(k=>k.startsWith(family+'/')).length;
    const left=x+(index%cols)*dx,top=y+Math.floor(index/cols)*dy;
    const m=f.createComponent();shelf.appendChild(m);m.name=key;m.x=left;m.y=top;m.fills=[];m.clipsContent=false;
    const factor=Math.min((dx-56)/node.width,(dy-53)/node.height);
    if(s.button){
      m.resize(480,86);
      for(const child of node.children){const c=child.clone();m.appendChild(c);c.x=0;c.y=child.y;c.resize(480,86)}
      const t=m.findOne(n=>n.name==='Label');t.characters=label;t.fontSize=34;
      const prop=m.addComponentProperty('Label','TEXT',label);
      t.componentPropertyReferences={characters:prop};
    }else{
      const c=node.clone();m.appendChild(c);c.name=s.image?'Artwork_img':'Shape';
      if(c.reactions&&c.reactions.length)await c.setReactionsAsync([]);
      c.visible=true;c.x=0;c.y=0;c.constraints={horizontal:'SCALE',vertical:'SCALE'};
      m.resizeWithoutConstraints(node.width,node.height);m.rescale(factor);
    }
    note('Caption '+key,label,left,top+dy-48,22,dx-6);
    masters.set(key,m);
  }
  let count=0;
  for(const b of specs){
    if(!designSpec(b)&&!(b.id in menuScreens||b.id in states||b.id in filters))continue;
    if(filter&&!filter(b))continue;
    const frame=scenes[b.id];if(!frame)throw Error('Missing '+b.id);
    const layers=cwLayerList(frame);
    for(const [i,s] of b.nodes.entries()){
      const key=cwFamily(s);if(!key)continue;
      const old=layers[i];
      if(!old||old.name!==s.name)throw Error('Check '+b.id+' / '+s.name);
      if(old.type==='INSTANCE')continue;
      const device=/^hi[0-4]$/.test(b.id);
      const slot=device&&s.image==='items';
      const main=slot?slots.children[s.tile===2?1:0]:device&&s.button?primary:masters.get(key);
      if(!main)throw Error('Missing '+key);
      const instance=main.createInstance();
      try{
        if(slot){
          instance.findOne(n=>n.name==='Artwork_img').fills=old.fills;
          for(const c of instance.children)if(['CounterPlate','Quantity'].includes(c.name))c.visible=false;
          instance.rescale(s.w/main.width);
        }else if(s.button){
          const prop=Object.keys(instance.componentProperties).find(k=>k.startsWith('Label#'));
          instance.setProperties({[prop]:s.text});
          if(device)instance.rescale(s.h/main.height);
          instance.resize(s.w,s.h);
          instance.findOne(n=>n.name==='Label').fontSize=s.size;
        }else{
          instance.rescale(s.w/main.width);
          if(Math.abs(instance.height-s.h)>.01)instance.resize(s.w,s.h);
          if(s.image){
            const art=instance.findOne(n=>n.name==='Artwork_img');
            art.cornerRadius=s.circle?s.w*.5:0;
            art.strokes=old.strokes;art.strokeWeight=old.strokeWeight;art.strokeAlign=old.strokeAlign;
          }
        }
        instance.name=s.name;instance.visible=old.visible;
        const parent=old.parent;
        parent.insertChild(parent.children.indexOf(old),instance);instance.x=old.x;instance.y=old.y;
        if(old.reactions.length)await instance.setReactionsAsync(old.reactions);
        old.remove();count++;
      }catch(e){instance.remove();throw Error(b.id+' / '+s.name+' / '+e.message)}
    }
  }
  return {masters:masters.size,count};
}
