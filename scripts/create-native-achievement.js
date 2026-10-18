// Editable reconstruction: no IMAGE paints, screenshots or imported raster layers.
const owned=figma.currentPage.children.find(n=>n.getPluginData('ftb_native_achievement')==='root');
if(owned&&owned.getPluginData('ledger'))return {reused:true,...JSON.parse(owned.getPluginData('ledger'))};
if(owned)throw Error('Partial native fixture exists; inspect before retry');
await figma.loadFontAsync({family:'Merriweather',style:'Bold'});
await figma.loadFontAsync({family:'Merriweather',style:'Regular'});
await figma.loadFontAsync({family:'Inter',style:'Bold'});
const rgb=h=>({r:parseInt(h.slice(1,3),16)/255,g:parseInt(h.slice(3,5),16)/255,b:parseInt(h.slice(5,7),16)/255});
const solid=(h,opacity=1)=>({type:'SOLID',color:rgb(h),opacity});
function box(p,name,x,y,w,h,color,radius=0){const n=figma.createFrame();n.name=name;n.resize(w,h);n.fills=color?[solid(color)]:[];n.clipsContent=false;n.cornerRadius=radius;if(p)p.appendChild(n);n.x=x;n.y=y;return n;}
function border(n,color,width=1){n.strokes=[solid(color)];n.strokeWeight=width;n.strokeAlign='INSIDE';return n;}
function label(p,name,value,x,y,w,size,color,opts={}){const n=figma.createText();n.name=name;n.fontName={family:opts.sans?'Inter':'Merriweather',style:opts.regular?'Regular':'Bold'};n.fontSize=size;n.characters=value;n.fills=[solid(color)];n.lineHeight={unit:'PIXELS',value:opts.line||size*1.22};n.resize(w,opts.h||size*1.3);n.textAutoResize='HEIGHT';if(opts.center)n.textAlignHorizontal='CENTER';p.appendChild(n);n.x=x;n.y=y;return n;}
function gradient(n,top,bottom){n.fills=[{type:'GRADIENT_LINEAR',gradientTransform:[[0,1,0],[-1,0,1]],gradientStops:[{position:0,color:{...rgb(top),a:1}},{position:1,color:{...rgb(bottom),a:1}}]}];}
function diamond(p,name,cx,cy,size,color){const n=box(p,name,0,0,size,size,color,1);n.rotation=45;n.x=cx-size*.7071;n.y=cy;return n;}
function motion(n){n.setPluginData('figtoblox_motion',JSON.stringify([{preset:'buttonScale',durationMs:110,easing:{style:'Quad',direction:'Out'},parameters:{scaleTo:1.025,pressScale:.96}}]));}
function medal(p,x,y,size=112,small=false){const m=box(p,'Achievement emblem',x,y,size,size);const k=size/112;
 for(let side of [-1,1])for(let i=0;i<7;i++){const a=(-65+i*19)*Math.PI/180;const leaf=box(m,'Laurel leaf',0,0,10*k,24*k,i%2?'#dfbd67':'#f1d58b',5*k);leaf.rotation=side*(30+i*13);leaf.x=(56+side*(38*Math.cos(a)))*k;leaf.y=(49+39*Math.sin(a))*k;}
 const d=diamond(m,'Gold crest',56*k,56*k,55*k,'#cfaa65');border(d,'#f6dea0',3*k);
 diamond(m,'Enamel inset',56*k,56*k,43*k,small?'#d4c098':'#8c696c');
 label(m,'Crest star','✦',25*k,31*k,62*k,51*k,'#fff0be',{sans:true,center:true});
 box(m,'Ribbon left',40*k,84*k,12*k,22*k,'#d9bd7b');box(m,'Ribbon right',61*k,84*k,12*k,22*k,'#e8ce91');return m;}
function gem(p,x,y,count){const g=box(p,'Reward',x,y,88,88,'#b88444',7);gradient(g,'#ac7e48','#d49d4e');
 diamond(g,'Crystal silhouette',44,40,42,'#e4efff');diamond(g,'Crystal cyan',44,40,30,'#72c5f6');diamond(g,'Crystal lavender',44,40,19,'#a7a0f0');
 label(g,'Crystal highlight','✦',18,7,54,57,'#d0f8ff',{sans:true,center:true});box(g,'Count plate',0,66,88,22,'#70685d',1);label(g,'Reward amount',String(count),0,64,88,25,'#fff6e2',{center:true});return g;}
function action(destination,navigation='CHANGE_TO',type='SMART_ANIMATE',duration=.11){return {type:'NODE',destinationId:destination.id,navigation,transition:{type,easing:{type:'EASE_OUT'},duration},preserveScrollPosition:true};}
const edge=Math.max(0,...figma.currentPage.children.filter(n=>'x'in n).map(n=>n.x+n.width))+320;
const variants=[];
for(const [index,state]of ['Ready','Hover','Pressed','Claimed'].entries()){
 const c=figma.createComponent();c.name='State='+state;c.resize(166,58);c.x=edge+index*220;c.y=1300;c.fills=[solid(state==='Claimed'?'#6d7b65':state==='Hover'?'#c66b56':state==='Pressed'?'#96483d':'#b65646')];c.cornerRadius=29;border(c,state==='Hover'?'#fae5b7':'#c77760',3);
 label(c,'ButtonLabel',state==='Claimed'?'Claimed':'Claim',0,9,166,state==='Claimed'?28:32,'#fff4de',{center:true});variants.push(c);
}
const set=figma.combineAsVariants(variants,figma.currentPage);set.name='Achievement / Claim states';set.setPluginData('ftb_native_achievement','components');set.x=edge;set.y=1300;set.fills=[];set.strokes=[];
const [ready,hover,pressed,claimed]=variants;
await ready.setReactionsAsync([{trigger:{type:'MOUSE_ENTER',delay:0},actions:[action(hover)]},{trigger:{type:'ON_CLICK'},actions:[action(claimed)]}]);
await hover.setReactionsAsync([{trigger:{type:'MOUSE_LEAVE',delay:0},actions:[action(ready)]},{trigger:{type:'MOUSE_DOWN',delay:0},actions:[action(pressed)]},{trigger:{type:'ON_CLICK'},actions:[action(claimed)]}]);
await pressed.setReactionsAsync([{trigger:{type:'MOUSE_UP',delay:0},actions:[action(claimed)]},{trigger:{type:'MOUSE_LEAVE',delay:0},actions:[action(ready)]}]);
await claimed.setReactionsAsync([{trigger:{type:'ON_CLICK'},actions:[action(ready)]}]);
const root=box(null,'Achievement_Native_Test',edge,0,1920,1080,'#364153');root.clipsContent=true;root.setPluginData('ftb_native_achievement','root');gradient(root,'#303748','#accdce');
// Editable atmospheric planes; no source screenshot or baked backdrop.
for(const [x,y,w,h,opacity]of [[-180,175,850,520,.07],[1130,-100,900,700,.06],[260,630,990,570,.12]]){const fog=box(root,'Atmosphere',x,y,w,h,'#d6e2d1',260);fog.opacity=opacity;}
const trophy=box(root,'Header trophy',49,17,98,96);medal(trophy,0,0,92,true);box(trophy,'Cup bowl',30,24,35,27,'#e8cc84',8);box(trophy,'Cup stem',44,48,7,16,'#e8cc84');box(trophy,'Cup base',32,64,31,6,'#e8cc84',3);
label(root,'Screen title','Achievements',179,40,660,32,'#e7d49d');label(root,'Completed total','Achievements completed: 2',1284,41,460,31,'#e4d29b');
const back=box(root,'Back_button',1786,23,74,74,'#737d85',37);border(back,'#b0b7b4',5);box(back,'Back face',8,8,58,58,'#edeadf',29);label(back,'Back arrow','↶',8,-3,58,62,'#48525a',{sans:true,center:true});motion(back);
const sidebar=box(root,'CategoryList_scroll',48,143,620,878);sidebar.clipsContent=true;sidebar.overflowDirection='VERTICAL';
const catNames=['Wonders of the World','Mortal Travails – Series I','The Art of Adventure',"The Hero’s Journey",'Mondstadt: The City of\nWind and Song','Liyue: The Harbor of\nStone and Contracts','Dragonspine: Mountain\nof Snow','Inazuma: The Islands'];
const categoryIds=[];
for(let i=0;i<catNames.length;i++){const selected=i===0;const c=box(sidebar,'Category_'+String(i+1).padStart(2,'0')+'_button',selected?0:12,i*150,selected?610:583,selected?143:137,selected?'#eee6d5':'#35444e',1);border(c,selected?'#f7f2e9':'#637378',selected?4:5);const inner=box(c,'Inset edge',8,8,c.width-16,c.height-16);border(inner,selected?'#c9bda7':'#35414c',2);
 medal(c,24,13,53,true);label(c,'Category title',catNames[i],selected?94:88,selected?17:17,selected?496:480,selected?38:36,selected?'#46545c':'#eee9dc',{line:39});if(!selected)label(c,'Completion','0 %',89,catNames[i].includes('\n')?99:72,370,27,'#d6bf88');
 if(selected){const badge=box(c,'New badge',586,-6,26,26,'#ed5973',13);label(badge,'Alert','!',0,-2,26,23,'#fff4dc',{sans:true,center:true});}
 motion(c);categoryIds.push(c.id);
}
box(root,'Sidebar scroll rail',660,154,7,854,'#7d8d8b',3);box(root,'Sidebar scroll thumb',660,166,7,332,'#e4e6d9',3);
// Panel and nested borders are independent editable frames.
const panel=box(root,'Achievement book',693,123,1174,899,'#3b4b5c',6);border(panel,'#b29b70',5);
for(const [x,y]of [[12,12],[1144,12],[12,866],[1144,866]]){diamond(panel,'Corner ornament',x,y,17,'#bfa06b');}
const paper=box(panel,'Paper surface',20,20,1133,852,'#eee9e0',12);border(paper,'#c8bfb0',3);box(paper,'Paper inner edge',16,17,1096,816,'#f1ede7',2);
const scroll=box(root,'AchievementList_scroll',745,165,1066,814,'#eee8df');scroll.clipsContent=true;scroll.overflowDirection='VERTICAL';scroll.constraints={horizontal:'STRETCH',vertical:'STRETCH'};
const titles=['Let the Wind Lead','...Or a New Storm?','Megastar in Mondstadt','Legend in Liyue','QUEST CLEAR','Explorer: Mondstadt','Wind, Courage and Wings','A Journey Begins'];
const descriptions=['Obtain the power of Anemo.','Banish the dragon attacking Mondstadt.','Reach Reputation Lv. 8 in Mondstadt.','Reach Reputation Lv. 8 in Liyue.','Complete 10 Bounties.','Open 100 chests in Mondstadt.','Complete the Mondstadt story.','Additional prototype row for scrolling.'];
const claimIds=[];
for(let i=0;i<titles.length;i++){const row=box(scroll,'Achievement_'+String(i+1).padStart(2,'0'),0,i*156,1066,150,'#f5f2ec');border(row,'#e0d7ca',3);row.constraints={horizontal:'STRETCH',vertical:'MIN'};
 medal(row,31,11,114);label(row,'Title',titles[i],179,31,686,33,'#55564f');label(row,'Description',descriptions[i],179,80,694,28,'#b3a18a');
 gem(row,749,31,[5,5,20,20,5,10,5,5][i]);const actionArea=box(row,'Action area',866,3,197,144,'#ede6da');
 if(i<2){const b=ready.createInstance();actionArea.appendChild(b);b.name='Claim_'+String(i+1).padStart(2,'0')+'_button';b.x=16;b.y=41;motion(b);claimIds.push(b.id);const date=box(actionArea,'Date pill',12,110,177,32,'#f8f3e9',16);label(date,'Date','2020/12/20',0,-1,177,25,'#b9a78d',{center:true});}
 else label(actionArea,'Progress',i===4?'0/10':'0/1',0,53,197,30,'#b2a18a',{center:true});
}
box(root,'Achievement scroll rail',1826,340,8,628,'#ddd5c8',4);box(root,'Achievement scroll thumb',1827,351,6,288,'#f8f4eb',3);
const down=box(root,'ScrollNext_button',1815,934,32,40,'#eee8dc',16);label(down,'Arrow','↓',0,1,32,28,'#9f927d',{sans:true,center:true});motion(down);
await down.setReactionsAsync([{trigger:{type:'ON_CLICK'},actions:[action(scroll.children[6],'SCROLL_TO','SCROLL_ANIMATE',.25)]}]);
const toast=box(root,'PrototypeToast',1060,99,650,48,'#455e57',9);toast.visible=false;label(toast,'ToastText','Prototype only · no currency granted',17,10,620,20,'#fff3d1');
label(root,'Demo reference note','NATIVE REMAKE · editable layers · prototype',31,1042,950,17,'#d9e8e2',{sans:true});
const ledger={documentKey:figma.fileKey||figma.root.name,nodeId:root.id,scrollId:scroll.id,sidebarId:sidebar.id,claimIds,categoryIds,backId:back.id,downId:down.id,components:{set:set.id,ready:ready.id,hover:hover.id,pressed:pressed.id,claimed:claimed.id},canvas:{w:1920,h:1080},rendering:'native editable frames and text; zero image paints',rowCount:8,source:'User supplied reference; ornaments/background reconstructed with editable primitives'};
const all=root.findAll(()=>true);ledger.nodeCount=all.length;ledger.imagePaintCount=all.filter(n=>'fills'in n&&Array.isArray(n.fills)&&n.fills.some(p=>p.type==='IMAGE')).length;
root.setPluginData('ledger',JSON.stringify(ledger));figma.currentPage.selection=[root];figma.viewport.scrollAndZoomIntoView([root]);return ledger;
