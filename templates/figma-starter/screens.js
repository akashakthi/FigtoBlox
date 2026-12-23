const options = [
  ['A','Character first','Hero → weapon → Equip','Keep the portrait clear. On touch, open stats in a sheet.','High illustration cost. Export the hero as a separate image. Check the portrait never crowds the slots.'],
  ['B','Inventory first','Grid → stats → Equip','Retain the selected slot when details open on touch.','Medium art cost. Use native panels and separate item icons. Check small labels and the tap area of Close.'],
  ['C','World first','Scene → stats → Equip','On touch, scroll the dock horizontally. Keep the action visible.','High scene cost. Use a native dock with separate trim. Check contrast over a bright rooftop.']
];
function visual(topic,next) {
  const b=pageBoard(topic,next);
  if(topic.id==='04'){
    b.box('Rooftop key art',64,283,777,450,null,0,{image:'key'});
    ['Illustration','Panel language','Interaction cues'].forEach((s,i)=>{
      b.label('Direction',s,880,280+i*132,492,28,700);
      b.label('Cue',['Cel shading and a summer skyline','Navy headers and white stat tables','Yellow action, red exit and ink edges'][i],880,325+i*132,498,21);
    });
    b.label('Source','ART-01    /    Original AI study',880,695,496,23,700,grey);
    b.link('Review layouts  →','08',880,743,480);
  }else if(topic.id==='07'){
    b.box('World',64,286,862,485,null,0,{image:'key',grey:true});
    b.box('Grid',82,306,236,444,ink,10);
    b.label('Item count','24 items',102,322,205,23,700,paper);
    for(let i=0;i<24;i++){
      const x=102+i%4*50,y=376+Math.floor(i/4)*57;
      b.box('Slot '+(i+1),x,y,43,47,i===2?paper:'#494C53',5);
      b.label('Index',i===3?'×':String(i+1),x,y+11,43,18,700,i===2?ink:paper,{align:'CENTER'});
    }
    b.box('Details',663,306,244,444,ink,10);
    ['Reef Blade','Rare','ATK   18 → 24','SPD   12 → 10','Equip'].forEach((s,i)=>b.label('Stat',s,685,340+80*i,214,24,700,paper));
    b.label('Test','Test the hierarchy',962,290,414,32,700);
    ['Keep safe margins on both sides.','Focus slot 03 → Equip → Back.','On phones, move stats into a sheet and restore the selected row.','Test the longest localized name at the smallest size.'].forEach((s,i)=>b.label('Check',s,962,356+i*87,405,21,400,grey,{h:83}));
    b.link('Open wireflow   →','browse',962,723,394,24);
  }else{
    options.forEach(([key,title,path,mobile,risk],i)=>{
      const x=64+i*446;
      b.box('Layout '+key,x,274,420,236,null,0,{image:key.toLowerCase()});
      b.link(key+'    '+title+'   ↗','study'+key,x,530,434,25);
      b.label('Scan order',path,x,580,425,20,700);
      b.label('Touch',mobile,x,625,416,20,400,grey,{h:104});
    });
    b.link('Try the Bag example    →','compare',65,748,604,23);
    b.link('D-01    /    Decision record    →','44',880,748,493,23);
  }
  return b;
}
function study([key,title,path,mobile,risk]){
  const b=board('study'+key,'Study '+key+' / '+title,ink);
  b.label('Title',key+'   /   '+title,55,38,960,44,700,paper);
  b.link('Back to concepts  ↗','08',1065,53,330,24,'#BCD1FF');
  b.box('Reference only',54,124,1024,576,null,0,{image:key.toLowerCase()});
  b.label('Reading order',path,55,748,1025,32,700,paper);
  b.label('Notes','Study only. The interactive example uses a category rail and a fixed comparison panel.',55,814,1082,21,400,'#CDD1D9');
  b.label('Phone','MOBILE',1110,125,280,19,700,'#F4CC53');
  b.label('Adaptation',mobile,1110,173,284,22,400,paper,{h:176});
  b.label('Cost','COST AND RISK',1110,370,302,19,700,'#F4CC53');
  b.label('Risk',risk,1110,419,284,22,400,paper,{h:256});
  b.link('Decision log  →','44',1110,751,310,23,'#BCD1FF');
  return b;
}

// A constrained, deterministic test scenario. Gameplay is never invoked.
const states = {
  browse:['Browse'],compare:['Compare'],locked:['Locked'],pending:['Pending'],
  rejected:['Rejected'],success:['Success'],returned:['Return']
};
function compose(mode, meta){
  const plan=planLayout(mode);
  plan.topics.forEach((t,i)=>{
    const next=plan.topics[(i+1)%plan.topics.length];
    const first=t.id==='00'?cover(meta):t.id==='01'?contentsBoard(mode):
      ['04','07','08'].includes(t.id)?visual(t,next):worksheet(t,next);
    t.boards=[first];
    if(t.id==='07'){
      viewports.forEach((_,i)=>t.boards.push(deviceScreen(i,true)));
      first.link('Device drafts  ↗','lo0',329,835,202,20);
    }
    if(t.group===pageFor('20')){
      const i=Number(t.id)-20;
      t.boards.push(deviceScreen(i,false));
      first.link('Lo-Fi','lo'+i,295,835,85,21);
      first.link('Hi-Fi','hi'+i,400,835,85,21);
    }
    if(t.id==='15'){
      t.boards.push(depthBoard());
      first.link('Button depth  ↗','depth',325,835,211,20);
    }
    if(t.id==='08') t.boards.push(...options.map(study));
    if(t.id==='30'){
      t.boards.push(...Object.keys(menuScreens).map(gameScreen),...Object.keys(states).concat(Object.keys(filters)).map(inventory));
      first.link('Open HUD  ↗','hud',327,835,202,20);
    }
    if(t.id==='02'||t.id==='06'){
      t.boards.push(t.id==='02'?gameBrief():flowMap());
      first.link(t.id==='02'?'Game PRD  ↗':'All routes  ↗',t.id==='02'?'prd':'map',327,835,204,20);
    }
    if(t.id==='40') t.boards.push(inventory('sample'));
    if(t.id==='40') first.link('Preview root  ↗','sample',345,835,200,20);
  });
  for(const topic of plan.topics)for(const b of topic.boards)finishBoard(b);
  const playable=plan.topics.find(t=>t.id==='30').boards.slice(1);
  const gallery=plan.topics.find(t=>t.id==='24').boards;
  for(const b of playable){
    const context=playable.find(x=>x.id===dialogContext[b.id]);
    const visible=context?context.nodes.concat(b.nodes.filter(n=>n.name!=='Skyline')):b.nodes;
    gallery.push({id:'final-'+b.id,name:'Hi-Fi / '+b.name,width:b.width,height:b.height,background:b.background,
      nodes:visible.map(n=>Object.assign({},n,{to:null,link:null}))});
  }
  return plan;
}
