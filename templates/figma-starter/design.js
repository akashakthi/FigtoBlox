// Documentation colors belong to the starter file. They are independent of game tokens.
const paper = '#F6F5F0', ink = '#171A23', blue = '#294AEE', grey = '#555965', line = '#CFD0CC';
const statuses = [
  ['Draft','Working material. Decisions are open.'],
  ['In Review','Ready for a named reviewer.'],
  ['Approved','A reviewer signed off this revision.'],
  ['Implemented','Present in the target build.'],
  ['Verified','Passed recorded checks on the target.']
];
const devices = ['Desktop','Mobile','Tablet','Console'];
function board(id, name, background=paper) {
  const nodes = [];
  function box(name,x,y,w,h,fill,r=0,extra={}) {
    const n = Object.assign({name,x,y,w,h,fill,r},extra);
    nodes.push(n);
    return n;
  }
  function label(name,text,x,y,w,size,weight=400,color=ink,extra={}) {
    return box(name,x,y,w,Math.ceil(size*1.28),null,0,
      Object.assign({text,size,weight,color},extra));
  }
  function link(text,dest,x,y,w,size=22,color=blue) {
    return label('Go to '+dest,text,x,y,w,size,700,color,{link:dest});
  }
  return {id,name,background,nodes,box,label,link};
}

function brand(b, inverse=false) {
  b.box('Kit / Mark',64,51,38,38,blue,8,{mark:true});
  b.label('Publisher','FigtoBlox    /    Design Kit',120,54,520,24,700,inverse?'#FFFFFF':ink);
  b.label('Folio',pageNumber(b.id)+'    /    '+(b.id==='00'?'STARTER':'INV-01'),1160,56,216,20,700,inverse?'#FFFFFF':grey,{align:'RIGHT'});
}
function footer(b,next) {
  b.box('Footer rule',64,805,1312,2,line);
  b.link('←  Contents','01',64,835,230);
  b.link('Run the prototype  ↗','hud',550,835,330);
  b.link(next.name+'  →',next.id,990,835,386).align='RIGHT';
}
function cover(meta) {
  const b=board('00','Cover',ink);
  brand(b,true);
  b.label('Edition','CITY WATCH     /     INV-01',68,176,700,23,700,'#B9CAFF');
  b.label('Title','Equipment',58,223,788,119,700,'#FFFFFF');
  b.label('Subtitle','inventory',58,362,765,119,700,'#FFFFFF');
  devices.forEach((d,i)=> {
    const x=66+i*153;
    b.box(d+' badge',x,558,138,50,'#344E73',2);
    b.label('Device',d,x,570,138,19,700,'#FFFFFF',{align:'CENTER'});
  });
  b.box('Rooftop key art',774,131,602,616,null,0,{image:'key',crop:true});
  b.box('Signal',762,131,12,616,'#FFE445');
  b.box('Series bar',64,134,126,10,'#FFE445');
  b.link('Open the kit   →','01',68,682,350,32,'#FFE445');
  b.link('Try prototype   ↗','hud',434,682,360,32,'#FFFFFF');
  b.box('Rule',64,786,1312,2,'#4D5263');
  b.label('Owner','Owner   /   '+meta.owner,66,823,494,21,700,paper);
  b.label('Revision',meta.version+'     •     '+meta.date,575,823,420,21,400,paper);
  b.label('Status','●   '+meta.status,1055,823,317,21,700,'#FFE445',{align:'RIGHT'});
  return b;
}

function contentsBoard(mode) {
  const b=board('01','Start Here');
  brand(b);
  b.label('Heading','Start here',60,120,710,80,700);
  b.label('Layout',mode==='compact'?'COMPACT   /   10 SECTIONS':'FULL   /   10 PAGES',1012,170,364,22,700,blue,{align:'RIGHT'});
  b.label('Guide','Edit the cover fields. Follow the brief, compare concepts and record the choice before building.',66,239,1310,25);
  const links=[
    ['02','Start with the brief'],['05','Map features'],['06','Follow the flow'],['07','Test the wireframe'],
    ['08','Compare concepts'],['10','Set up the system'],['20','Adapt the screens'],['30','Open prototype notes'],
    ['31','Inspect the states'],['40','Prepare an export'],['43','Check the build'],['44','Record a decision']
  ];
  links.forEach(([id,title],i)=>{
    const x=66+366*Math.floor(i/6), y=318+(i%6)*77;
    b.box('Divider',x,y,336,2,line);
    b.link(pageNumber(id)+'    '+title,id,x,y+20,355,21);
  });
  b.box('Review panel',817,316,559,448,ink,18);
  statuses.forEach(([name,meaning],i)=>{
    b.label('Stage',name,849,340+i*82,483,24,700,'#FFE445');
    b.label('Definition',meaning,849,377+i*82,491,20,400,paper);
  });
  footer(b,{name:'Brief',id:'02'});
  b.link('Cover','00',321,835,160);
  return b;
}
function pageBoard(topic,next) {
  const b=board(topic.id,topic.name);
  brand(b);
  b.label('Heading',topic.title,62,126,1335,72,700);
  b.box('Rule',64,243,1312,2,ink);
  footer(b,next);
  return b;
}
