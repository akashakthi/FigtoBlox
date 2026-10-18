const root=figma.currentPage.children.find(n=>n.getPluginData('ftb_native_achievement')==='root');if(!root)throw Error('Owned native root missing');
if(root.getPluginData('detailVersion')==='1')return {reused:true,nodeId:root.id};
const rgb=h=>({r:parseInt(h.slice(1,3),16)/255,g:parseInt(h.slice(3,5),16)/255,b:parseInt(h.slice(5,7),16)/255});
function box(p,name,x,y,w,h,color,r=0){const n=figma.createFrame();n.name=name;n.resize(w,h);n.fills=color?[{type:'SOLID',color:rgb(color)}]:[];n.clipsContent=false;n.cornerRadius=r;p.appendChild(n);n.x=x;n.y=y;return n;}
function centerRotated(n,cx,cy,angle){const a=angle*Math.PI/180;n.rotation=angle;n.x=cx-(Math.cos(a)*n.width+Math.sin(a)*n.height)/2;n.y=cy-(-Math.sin(a)*n.width+Math.cos(a)*n.height)/2;}
const emblems=root.findAll(n=>n.name==='Achievement emblem');
for(const m of emblems){const k=m.width/112;
 const leaves=m.children.filter(n=>n.name==='Laurel leaf');for(let side=0;side<2;side++)for(let i=0;i<7;i++){const leaf=leaves[side*7+i];if(!leaf)continue;const sign=side===0?-1:1,a=(-66+i*20)*Math.PI/180;leaf.resize(9*k,22*k);centerRotated(leaf,(56+sign*39*Math.cos(a))*k,(54+42*Math.sin(a))*k,sign*(-46+i*13));}
 const inset=m.children.find(n=>n.name==='Enamel inset');if(inset){inset.fills=[{type:'GRADIENT_LINEAR',gradientTransform:[[1,0,0],[0,1,0]],gradientStops:[{position:0,color:{...rgb('#5e5363'),a:1}},{position:1,color:{...rgb('#b47c70'),a:1}}]}];}
 const core=box(m,'Inner crest rim',0,0,36*k,36*k);core.strokes=[{type:'SOLID',color:rgb('#efce8c')}];core.strokeWeight=1.5*k;centerRotated(core,56*k,56*k,45);
 for(const [i,p]of [[0,[43,42]],[1,[70,46]],[2,[67,70]],[3,[39,63]],[4,[58,78]]]){box(m,'Constellation glint '+i,p[0]*k,p[1]*k,3*k,3*k,'#ffe8b0',1.5*k);}
}
// The selected tab's pale geometric motif is authored as independent frames.
const first=root.findOne(n=>n.name==='Category_01_button');if(first){const pattern=box(first,'Pale geometric motif',260,3,340,137);pattern.clipsContent=true;first.insertChild(0,pattern);
 for(let i=0;i<5;i++){const d=box(pattern,'Runic diamond',0,0,91,91);d.strokes=[{type:'SOLID',color:rgb('#dccb9b'),opacity:.24}];d.strokeWeight=12;centerRotated(d,51+i*68,68,45);}}
const book=root.findOne(n=>n.name==='Achievement book');const paper=book.children.find(n=>n.name==='Paper surface');
for(let i=0;i<4;i++){const strip=box(book,'Blue binding band',0,0,20,260,i%2?'#698a9b':'#547383');centerRotated(strip,42+i*22,135,45);book.insertChild(1,strip);}
for(const [x,y,sx,sy]of [[8,8,1,1],[1145,8,-1,1],[8,870,1,-1],[1145,870,-1,-1]]){
 const ornament=box(book,'Filigree corner',x,y,24,24);for(let i=0;i<3;i++){box(ornament,'Gold fret horizontal',sx*(i*5),sy*(i*5),24-i*5,3,'#bfa479',1);box(ornament,'Gold fret vertical',sx*(i*5),sy*(i*5),3,24-i*5,'#bfa479',1);}book.insertChild(1,ornament);
}
book.clipsContent=true;
// Reconstructed architectural silhouettes behind the menu: all editable primitives.
const environment=box(root,'Recreated environment',0,0,1920,1080);root.insertChild(1,environment);environment.opacity=.16;
for(const [x,y,w,h]of [[-60,272,270,610],[220,486,175,400],[1730,234,130,760],[1650,385,210,520]]){
 const column=box(environment,'Distant stone column',x,y,w,h,'#253f4d',w*.15);box(column,'Stone highlight',w*.7,0,w*.12,h,'#a1c7c5',3);box(column,'Column base',-w*.1,h-30,w*1.2,35,'#456778',5);
}
for(let i=0;i<13;i++){const sparkle=box(environment,'Ambient mote',50+(i*151)%1830,80+(i*193)%920,3+i%3,3+i%3,'#edf0d5',3);sparkle.opacity=.3;}
root.setPluginData('detailVersion','1');return {nodeId:root.id,frames:root.findAll(n=>n.type==='FRAME').length,texts:root.findAll(n=>n.type==='TEXT').length,imagePaintCount:root.findAll(n=>'fills'in n&&Array.isArray(n.fills)&&n.fills.some(p=>p.type==='IMAGE')).length};
