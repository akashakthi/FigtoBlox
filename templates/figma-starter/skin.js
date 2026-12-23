// City Watch visual layer. Keep IDs, targets and text independent of the illustrations.
function finishBoard(b){
  const id=b.id, nodes=b.nodes.slice();
  if(!b.width||/^lo[0-4]$/.test(id))return b;
  const ink='#090D18', navy='#233451', gold='#FFDF32', white='#FFFFFF', cyan='#54C5FF';
  const slash=[[5,0],[100,0],[95,100],[0,100]];
  const torn=[[2,5],[91,0],[100,4],[97,38],[100,88],[89,96],[4,100],[0,80]];
  const arrow=[[0,50],[55,0],[49,25],[86,25],[83,10],[100,39],[95,73],[53,73],[57,100]];
  const first=name=>nodes.find(n=>n.name===name);
  const all=name=>nodes.filter(n=>n.name===name);
  function move(n,x,y,w,h){Object.assign(n,{x,y,w,h});return n}
  function type(n,x,y,w,size,color,align='LEFT',outline=0){
    return Object.assign(move(n,x,y,w,Math.ceil(size*1.28)),{size,color,align,outline});
  }
  function place(s,before){
    if(before){b.nodes.pop();b.nodes.splice(b.nodes.indexOf(before),0,s)}
    return s;
  }
  const box=(name,x,y,w,h,fill,props={},before)=>place(b.box(name,x,y,w,h,fill,0,props),before);
  const text=(name,value,x,y,w,size,color,props={},before)=>place(b.label(name,value,x,y,w,size,700,color,Object.assign({display:true},props)),before);
  const sprite=(i,x,y,size,to,before)=>box('MenuArt'+i,x,y,size,size,null,{image:'menu',tile:i,to},before);
  function dots(x,y,w,h,color,opacity,before){
    box('Screen tone',x,y,w,h,color,{dots:true,opacity},before);
  }
  function wallet(x,y,before){
    for(const [i,value] of ['98,335','2,400'].entries()){
      const left=x+i*242;
      box('Wallet trim',left,y+9,226,45,'#168FFC',{poly:slash},before);
      box('Wallet plate',left+4,y+5,226,44,ink,{poly:slash},before);
      sprite(6+i,left+1,y-3,60,null,before);
      text('Balance '+i,value,left+56,y+7,150,27,white,{align:'CENTER'},before);
    }
  }
  function alert(x,y,to){
    box('Notification edge',x,y,25,25,white,{circle:true,to});
    box('Notification',x+3,y+3,19,19,'#ED2920',{circle:true,to});
  }
  function paper(before){
    for(let i=0;i<3;i++)text('Edition stamp '+i,'CITY WATCH',260+i*314,54+i*220,950,129,'#DBDFE9',{opacity:.62},before);
  }
  function back(label){
    const bar=first('Bar'),plate=first('Plate'),title=first(label);
    move(bar,0,0,240,890);bar.fill=navy;
    box('Rail stripe',0,0,235,890,'#344669',{poly:[[0,0],[100,32],[100,50],[0,18]]},first('Back_button'));
    box('Rail edge',234,0,6,890,ink,{},first('Back_button'));
    const a=first('Back_button');
    box('Back shadow',69,29,130,77,ink,{poly:arrow},a);
    move(a,63,19,130,77);a.fill='#FFED67';a.poly=arrow;
    move(plate,264,17,label.length>10?296:248,67);plate.fill=ink;
    type(title,289,20,344,43,white);
    first('City Watch').hidden=true;
    wallet(1375,16);
  }
  function burst(name,x,y,w,h,color,before){
    const poly=Array.from({length:26},(_,i)=>{
      const r=i%2?32:50,t=i*Math.PI/13;return [50+Math.cos(t)*r,50+Math.sin(t)*r];
    });
    box(name,x,y,w,h,color,{poly},before);
  }
  if(id==='hud'){
    const avatar=first('Icon6'),player=first('Player plate');
    move(player,72,32,466,96);player.fill=ink;
    box('Player edge',52,22,132,132,ink,{},avatar);
    box('Portrait rim',56,26,124,124,gold,{},avatar);
    Object.assign(move(avatar,60,30,116,116),{image:'key',tile:undefined,portrait:true});
    type(first('Kira    /    Lv. 15'),204,38,303,32,white);
    move(first('XP'),204,96,275,13);move(first('XP progress'),204,96,210,13);
    first('Wallet').hidden=true;
    first('Gold   98,335').hidden=true;first('Gems   2,400').hidden=true;
    wallet(619,30);
    const settings=first('Settings_button');
    Object.assign(move(settings,1728,91,164,52),{size:25,tone:'blue'});
    sprite(5,1771,12,84,'settings0');
    const mission=first('Mission');
    move(mission,0,419,542,188);mission.poly=[[0,0],[100,0],[93,51],[97,51],[89,100],[0,100]];mission.fill=ink;
    dots(314,427,158,140,'#3B6DAE',.5,first('PATROL    /    01'));
    box('Chapter tab',0,388,292,59,gold,{poly:[[0,0],[100,0],[94,100],[0,100]]},first('PATROL    /    01'));
    type(first('PATROL    /    01'),44,391,247,34,ink);
    type(first('Rooftop training'),40,450,452,53,white);
    type(first('Complete one practice battle'),42,532,434,27,white);
    box('Mission edge',0,598,474,8,gold);
    const nav=first('Nav');move(nav,0,798,1920,92);nav.fill=ink;
    box('Navigation rule',0,794,1920,5,'#507CC7',{},nav);
    const icons=nodes.filter(n=>n.image==='items');
    ['Bag','Character','Upgrade','Daily','Shop'].forEach((s,i)=>{
      const x=140+255*i,n=icons[i];
      box('Tab shadow '+i,x-85,758,175,124,ink,{poly:slash},n);
      box('Tab facet '+i,x-77,763,158,109,i===0?'#DA8C05':'#174887',{poly:slash},n);
      Object.assign(move(n,x-69,704,138,138),{image:'menu',tile:i});
      type(first(s),x-119,820,238,39,white,'CENTER',4);
      if(i===3)alert(x+46,722,n.to);
    });
    const fight=first('Fight_button');
    burst('Impact shadow',1390,620,504,269,ink,fight);
    burst('Impact',1400,625,485,255,'#FF9520',fight);
    sprite(11,1525,566,239,'victory',fight);
    Object.assign(move(fight,1436,744,416,112),{size:68});
  }else if(id==='daily'||id==='claimed'){
    paper(first('Bar'));back('Daily quests');
    box('Active tab',44,148,209,76,'#46AAFF');
    box('Tab core',50,154,197,64,'#192743');
    text('Selected daily','Daily',50,163,197,34,cyan,{align:'CENTER',outline:3});
    if(id==='daily')alert(231,136,null);
    const total=id==='daily'?20:50;
    sprite(9,333,83,162,null,first(total+' / 100'));
    type(first(total+' / 100'),338,139,149,34,white,'CENTER',4);
    box('Rank plate',280,220,268,44,ink,{poly:slash},first('Daily activity'));
    type(first('Daily activity'),280,224,268,25,gold,'CENTER');
    move(first('Progress'),598,206,1150,32);first('Progress').fill=ink;
    move(first('Progress value'),602,210,Math.round(1142*total/100),24);
    for(let i=0;i<4;i++){
      const x=597+287*(i+1);
      sprite(8,x-65,83,128);
      text('Milestone '+i,String(25*(i+1)),x-48,201,96,29,gold,{align:'CENTER',outline:3});
    }
    const rows=all('Quest row');
    box('Task sheet',314,278,1492,561,'#B9C4D6',{edge:3},rows[0]);
    box('Task paper',320,284,1480,549,'#F3F5FA',{},rows[0]);
    rows.forEach((r,i)=>{
      const y=304+i*172;move(r,342,y,1436,154);r.edge=1;
      const group=nodes.slice(nodes.indexOf(r)+1,nodes.indexOf(r)+6);
      const [task,count,icon,price,button]=group;
      box('Quest flag '+i,342,y,595,51,'#586C94',{poly:[[0,0],[100,0],[94,100],[0,100]]},task);
      dots(740,y+2,142,48,white,.28,task);
      text('Daily title '+i,['City patrol','Training','Rooftop battle'][i],365,y+5,405,29,white,{},task);
      type(task,368,y+71,455,34,ink);type(count,826,y+76,114,27,count.color);
      Object.assign(move(icon,998,y+21,110,110),{image:'menu',tile:i===1?3:6});
      type(price,1124,y+54,242,28,navy);
      move(button,1454,y+42,268,72);
    });
  }else if(id==='shop'){
    paper(first('Bar'));back('Supply shop');
    first('Gold   98,335       Gems   2,400').hidden=true;
    box('Shop nav',41,144,216,82,cyan);
    box('Shop nav inset',47,150,204,70,ink);
    text('Shop category','Supplies',47,160,204,36,cyan,{align:'CENTER'});
    sprite(4,39,595,180);
    all('Offer').forEach((card,i)=>{
      const x=365+i*737;
      const [band,title,icon,price,button]=nodes.slice(nodes.indexOf(card)+1,nodes.indexOf(card)+6);
      box('Offer shadow',x-9,168,634,651,navy,{},card);
      move(card,x,153,634,652);card.edge=3;
      move(band,x+3,156,628,99);band.fill=i?'#733667':navy;
      dots(x+344,161,280,92,white,.25,title);
      type(title,x,175,634,44,white,'CENTER',2);
      burst('Spotlight',x+92,267,451,300,i?'#F6DDF7':'#E0ECFD',icon);
      Object.assign(move(icon,x+191,290,252,252),{image:'menu',tile:i?9:3});
      sprite(i?7:6,x+161,577,64,null,price);
      type(price,x+236,589,303,35,ink,'LEFT');
      move(button,x+108,681,418,86);
    });
  }else if(id==='victory'){
    Object.assign(move(first('Skyline'),0,0,1310,890),{victory:true});
    const panel=first('Result panel'),title=first('Victory!');
    Object.assign(move(panel,1130,0,790,890),{fill:'#230F0A',opacity:.98,poly:[[0,0],[100,0],[100,100],[19,100]]});
    box('Golden cut',1108,0,190,890,gold,{poly:[[0,0],[12,0],[100,100],[91,100]]},title);
    dots(1256,0,664,259,'#FF9126',.35,title);
    burst('Flare',1228,28,661,273,'#FA7614',title);
    box('Gold ribbon',1270,82,581,135,gold,{poly:torn},title);
    type(title,1260,58,594,116,ink,'CENTER',4);title.strokeColor='#FFED80';
    for(const [i,n] of ['Rooftop training','Practice complete','Demo battle   /   No live combat'].entries()){
      const y=295+82*i;
      box('Objective '+i,1261+i*14,y,617-i*14,62,'#76371A',{poly:slash},first(n));
      sprite(9,1296+i*14,y+3,55,null,first(n));
      type(first(n),1374+i*13,y+9,460,30,'#FFE2A1');
    }
    text('Rewards heading','Training rewards',1300,562,516,34,white,{align:'CENTER',outline:3});
    [6,3,7].forEach((tile,i)=>sprite(tile,1350+143*i,628,118));
    for(let i=0;i<3;i++)sprite(9,68+i*180,590-i*15,183);
    move(first('Home_button'),1304,778,272,77);
    move(first('Daily_button'),1600,778,270,77);
  }else if(id.startsWith('settings')){
    const screen=first('Bar'),sheet=first('Preferences');
    box('Backdrop',0,0,1920,890,null,{image:'key',topCrop:true},screen);
    box('Dim',0,0,1920,890,ink,{opacity:.65},screen);
    move(screen,233,93,1454,112);screen.fill='#284778';
    dots(1149,96,455,96,'#739BD2',.33,first('Plate'));
    first('Plate').hidden=true;first('City Watch').hidden=true;
    type(first('Settings'),427,109,1066,45,white,'CENTER',3);
    move(sheet,233,193,1454,597);sheet.edge=4;
    const exit=first('Back_button');
    Object.assign(move(exit,1625,63,105,105),{fill:'#F33622',edge:6,poly:[[0,20],[22,0],[50,28],[78,0],[100,20],[72,50],[100,79],[79,100],[50,72],[21,100],[0,79],[27,50]]});
    all('Divider').forEach((n,i)=>{n.fill='#C2CAD7';n.y=362+126*i});
    nodes.filter(n=>n.button&&n.name!=='Done_button').forEach((n,i)=>{
      const labels=i===1?['High','Low']:['On','Off'];
      const alt=labels[0]===n.text?1:0;
      move(n,933+331*(1-alt),250+i*126,312,74);
      const x=933+331*alt;
      box('Alternative '+i,x,n.y,312,74,'#DFE4F0',{edge:1,to:n.to},n);
      text('Option '+i,labels[alt],x,n.y+14,312,33,'#4C596E',{align:'CENTER',to:n.to},n);
      n.to=null;
    });
    move(first('Done_button'),737,665,446,80);
  }else if(id==='character'||id==='upgrade'){
    const h=first('Bar'),sheet=first('Left sheet');
    move(first('Skyline'),0,0,1920,890);
    move(h,0,0,1920,106);h.opacity=.45;
    first('Plate').fill=ink;first('City Watch').hidden=true;
    wallet(1370,22);
    sheet.edge=4;
    box('Page shadow',65,177,842,654,ink,{opacity:.8},sheet);
    dots(685,170,220,90,cyan,.35,nodes[nodes.indexOf(first('Panel header'))+1]);
    box('Name trim',1329,681,512,113,ink,{poly:torn});
    text('Rank','SR',1361,683,131,70,'#F789F1',{outline:4});
    text('Hero name','KIRA',1497,691,250,48,white);
    text('Level','Lv. 15     /     CITY WATCH',1499,754,300,22,gold);
  }else if(first('Dim')){
    const title=nodes[nodes.indexOf(first('Band'))+1],icon=nodes.find(n=>n.image==='items');
    const celebrate=['reward','upgraded','bought'].includes(id);
    if(celebrate){
      Object.assign(move(first('Edge'),0,186,1920,530),{fill:'#FFAB1B'});
      Object.assign(move(first('Window'),0,194,1920,514),{fill:'#20110C',opacity:.96});
      move(first('Band'),496,112,928,136);first('Band').fill='#512203';first('Band').poly=slash;
      box('Prize ribbon',424,97,1072,163,ink,{poly:torn},first('Band'));
      box('Ribbon trim',449,103,1022,152,'#FF9B16',{poly:slash},first('Band'));
      for(const x of [0,1470]){
        box('Speed line',x,166,450,16,gold,{poly:[[0,61],[100,0],[100,50],[0,100]]},title);
        box('Ink accent',x,724,450,20,ink,{poly:slash},title);
      }
      dots(0,202,482,495,'#FF9321',.32,title);dots(1440,202,480,495,'#FF9321',.32,title);
      type(title,356,121,1208,82,gold,'CENTER',5);title.strokeColor='#934009';
      sprite(9,492,137,83,null,title);sprite(9,1346,137,83,null,title);
      burst('Prize glow',686,244,548,253,'#794116',icon);
      burst('Prize flare',750,262,420,220,'#F3A221',icon);
      for(const [x,y,z] of [[711,327,51],[1133,384,46],[1196,283,32],[802,438,28]])sprite(9,x,y,z,null,icon);
      box('Prize rim',849,261,222,222,ink,{circle:true},icon);
      box('Prize halo',855,267,210,210,'#FFCF41',{circle:true},icon);
      box('Prize well',862,274,196,196,'#41220D',{circle:true},icon);
      move(icon,866,278,188,188);icon.circle=true;
      if(id==='reward')Object.assign(icon,{tile:6,image:'menu'});
      const body=nodes[nodes.indexOf(icon)+1];
      type(body,242,508,1436,44,white,'CENTER',3);
      move(nodes.find(n=>n.button),720,621,480,76);
    }else{
      dots(420,170,344,94,cyan,.26,title);
      title.outline=3;
      const close=first('×');if(close)close.outline=6;
      box('Action rule',482,562,956,3,'#BFC9D8',{},icon);
      move(icon,882,290,156,156);
    }
  }else if(id.startsWith('hi')){
    const head=first('Header'),size=head.h,card=first('Comparison');
    box('Title plate',0,0,b.width*.53,size,ink,{poly:[[0,0],[100,0],[91,100],[0,100]]},first('Equipment'));
    box('Yellow slash',b.width*.494,0,b.width*.055,size,gold,{poly:[[81,0],[100,0],[21,100],[0,100]]},first('Equipment'));
    dots(b.width*.625,0,b.width*.36,size,cyan,.18,first('24 items'));
    first('Equipment').outline=2;
    card.edge=2;
    const band=first('Header band');band.fill='#C6D6E9';
    dots(band.x+band.w*.58,band.y,band.w*.42,band.h,white,.6,first('Reef Blade'));
    first('Rare').color='#1357AC';
    for(const t of nodes.filter(n=>n.image==='items'))t.edge=1;
    const pick=first('Selected');pick.edge=2;
  }else if(first('Category rail')){
    const plate=first('Title plate');
    if(id!=='sample')paper(plate);
    first('Title').outline=2;
    const units=all('Unit'),balances=all('Balance');
    if(id!=='sample'){
      for(const n of nodes)if(n.name.startsWith('Wallet ')||units.includes(n)||balances.includes(n))n.hidden=true;
      wallet(1402,18,first('Count'));
      for(const name of ['All_button','Weapons_button','Armor_button','Charms_button'])first(name).outline=3;
      const sheet=first('Item header');
      dots(1610,120,242,177,white,.66,nodes[nodes.indexOf(sheet)+1]);
      if(first('Dismiss'))first('Dismiss').outline=5;
      if(first('Heading'))first('Heading').outline=3;
    }
  }
  return b;
}
function applyFinish(n,s){
  if(s.hidden)n.visible=false;
  if(s.circle)n.cornerRadius=s.w/2;
  if(s.edge||s.outline){
    n.strokes=[paint(s.strokeColor||'#090D18')];n.strokeWeight=s.edge||s.outline;n.strokeAlign=s.outline?'OUTSIDE':'INSIDE';
  }
  if(s.text!==undefined&&s.opacity!==undefined)n.opacity=s.opacity;
}
function tonePath(s){
  const shapes=[];
  const step=Math.max(8,Math.ceil(Math.sqrt(s.w*s.h/300)));
  for(let y=4;y<s.h-3;y+=step)for(let x=5;x<s.w-3;x+=step){
    const r=step*(.08+.21*x/s.w);
    shapes.push('M '+(x-r)+' '+y+' L '+x+' '+(y-r)+' L '+(x+r)+' '+y+' L '+x+' '+(y+r)+' Z');
  }
  return shapes.join(' ');
}
