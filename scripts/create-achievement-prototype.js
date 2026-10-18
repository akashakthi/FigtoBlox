// Scoped hybrid fidelity fixture. Reference pixels remain artwork; controls and scrolling are native.
const existing=figma.currentPage.children.find(n=>n.getPluginData('ftb_achievement_fixture')==='default');
if(existing) return {reused:true,...JSON.parse(existing.getPluginData('ftb_achievement_ledger')||'{}')};
const W=1920,H=1080;
await figma.loadFontAsync({family:'Merriweather',style:'Bold'});await figma.loadFontAsync({family:'Merriweather',style:'Regular'});
const image=figma.createImage(figma.base64Decode('__FTB_REFERENCE_BASE64__'));
const paint={type:'IMAGE',imageHash:image.hash,scaleMode:'FILL'};
const rgb=hex=>({r:parseInt(hex.slice(1,3),16)/255,g:parseInt(hex.slice(3,5),16)/255,b:parseInt(hex.slice(5,7),16)/255});
function frame(parent,name,x,y,w,h,color){const n=figma.createFrame();n.name=name;n.resize(w,h);n.fills=color?[{type:'SOLID',color:rgb(color)}]:[];n.clipsContent=false;if(parent)parent.appendChild(n);n.x=x;n.y=y;return n;}
function crop(parent,name,x,y,sx,sy,w,h){const f=frame(parent,name+'_image',x,y,w,h);f.clipsContent=true;const n=figma.createRectangle();n.name='Source artwork';n.resize(W,H);n.fills=[paint];f.appendChild(n);n.x=-sx;n.y=-sy;f.setPluginData('figtoblox_resource',JSON.stringify({sourceUrl:'',creator:'User supplied Genshin Impact reference',usageNote:'Private visual/prototype test; original artwork remains with its owners',fileName:'genshin-impact-mobile-wonders-of-the-world.png'}));return f;}
function text(parent,name,value,x,y,w,size,color){const n=figma.createText();n.name=name;n.fontName={family:'Merriweather',style:'Bold'};n.fontSize=size;n.characters=value;n.fills=[{type:'SOLID',color:rgb(color)}];n.resize(w,size*1.6);n.textAutoResize='HEIGHT';parent.appendChild(n);n.x=x;n.y=y;return n;}
function motion(button){button.setPluginData('figtoblox_motion',JSON.stringify([{preset:'buttonScale',durationMs:110,easing:{style:'Quad',direction:'Out'},parameters:{scaleTo:1.035,pressScale:.96}}]));}
const peers=figma.currentPage.children.filter(n=>'x'in n);const startX=peers.length?Math.max(...peers.map(n=>n.x+n.width))+320:0;
const root=frame(null,'Achievement_Reference_Test',startX,0,W,H,'#354152');root.clipsContent=true;root.setPluginData('ftb_achievement_fixture','default');root.setPluginData('ftb_reference_image_hash',image.hash);
const background=figma.createRectangle();background.name='Reference background_image';background.resize(W,H);background.fills=[paint];root.appendChild(background);background.locked=true;
const scroll=frame(root,'AchievementList_scroll',744,165,1068,814,'#eee8de');scroll.clipsContent=true;scroll.overflowDirection='VERTICAL';scroll.constraints={horizontal:'STRETCH',vertical:'STRETCH'};
const sourceY=[166,322,478,634,790];const rowTitles=['Let the Wind Lead','...Or a New Storm?','Megastar in Mondstadt','Legend in Liyue','QUEST CLEAR','Explorer: Mondstadt','Wind, Courage and Wings','A Journey Begins'];
const claimIds=[];
for(let i=0;i<8;i++){
 const row=frame(scroll,'Achievement_'+String(i+1).padStart(2,'0'),0,i*156,1068,150,'#f4f1eb');row.constraints={horizontal:'STRETCH',vertical:'MIN'};row.setPluginData('ftb_achievement_title',rowTitles[i]);
 crop(row,'Achievement artwork',0,0,744,sourceY[Math.min(i,4)],1068,150);
 if(i>4){const cover=frame(row,'Editable extra row',164,0,704,150,'#f4f1eb');text(cover,'Title',rowTitles[i],16,26,650,32,'#5c5d58');text(cover,'Description','Additional row for scroll testing',16,75,650,25,'#b3a28d');}
 if(i<2){
  frame(row,'Action area',870,3,195,144,'#e9e1d5');
  const button=frame(row,'Claim_'+String(i+1).padStart(2,'0')+'_button',880,41,172,64);button.setPluginData('ftb_claim_index',String(i));crop(button,'Claim artwork',0,0,1624,207,172,64);motion(button);claimIds.push(button.id);
  crop(row,'Date',878,109,1622,275,178,34);
 }
}
const categories=[{name:'Wonders',x:48,y:143,w:610,h:143},{name:'MortalTravails',x:60,y:296,w:583,h:137},{name:'ArtOfAdventure',x:60,y:447,w:583,h:136},{name:'HeroJourney',x:60,y:597,w:583,h:136},{name:'Mondstadt',x:60,y:747,w:583,h:137},{name:'Liyue',x:60,y:897,w:583,h:126}];
const categoryIds=[];for(const c of categories){const b=frame(root,c.name+'_button',c.x,c.y,c.w,c.h);crop(b,'Category artwork',0,0,c.x,c.y,c.w,c.h);b.setPluginData('ftb_category',c.name);motion(b);categoryIds.push(b.id);}
const back=frame(root,'Back_button',1784,22,80,80);crop(back,'Back artwork',0,0,1784,22,80,80);motion(back);
const down=frame(root,'ScrollNext_button',1816,935,29,37);down.cornerRadius=12;down.fills=[{type:'SOLID',color:rgb('#f2ede3'),opacity:.9}];text(down,'Arrow','↓',3,0,25,22,'#8c8270');motion(down);
const toast=frame(root,'PrototypeToast',1110,95,650,52,'#455e57');toast.cornerRadius=12;toast.visible=false;text(toast,'ToastText','Prototype only · no currency granted',20,8,610,20,'#fff3d1');
const hover=root.clone();hover.name='Achievement_Prototype_Hover';hover.x=startX+2200;hover.setPluginData('ftb_achievement_fixture','hover');
const pressed=root.clone();pressed.name='Achievement_Prototype_Pressed';pressed.x=startX;pressed.y=1400;pressed.setPluginData('ftb_achievement_fixture','pressed');
const claimed=root.clone();claimed.name='Achievement_Prototype_Claimed';claimed.x=startX+2200;claimed.y=1400;claimed.setPluginData('ftb_achievement_fixture','claimed');
const find=(f,name)=>f.findOne(n=>n.name===name);
const buttonName='Claim_01_button';
for(const [state,factor]of [[hover,1.035],[pressed,.96]]){const b=find(state,buttonName),w=b.width,h=b.height;b.rescale(factor);b.x-= (b.width-w)/2;b.y-=(b.height-h)/2;}
const claimedButton=find(claimed,buttonName);claimedButton.children.forEach(n=>n.remove());claimedButton.fills=[{type:'SOLID',color:rgb('#6d7b65')}];claimedButton.cornerRadius=31;const done=text(claimedButton,'ClaimedLabel','Claimed',0,10,172,26,'#faf2df');done.textAlignHorizontal='CENTER';find(claimed,'PrototypeToast').visible=true;
function transition(destination,type='SMART_ANIMATE',duration=.11,navigation='NAVIGATE'){return {type:'NODE',destinationId:destination.id,navigation,transition:{type,easing:{type:'EASE_OUT'},duration},preserveScrollPosition:true};}
const enter={type:'MOUSE_ENTER',delay:0},leave={type:'MOUSE_LEAVE',delay:0};
await find(root,buttonName).setReactionsAsync([{trigger:enter,actions:[transition(hover)]},{trigger:{type:'ON_CLICK'},actions:[transition(claimed)]}]);
await find(hover,buttonName).setReactionsAsync([{trigger:leave,actions:[transition(root)]},{trigger:{type:'MOUSE_DOWN',delay:0},actions:[transition(pressed)]},{trigger:{type:'ON_CLICK'},actions:[transition(claimed)]}]);
await find(pressed,buttonName).setReactionsAsync([{trigger:{type:'MOUSE_UP',delay:0},actions:[transition(claimed)]},{trigger:leave,actions:[transition(root)]}]);
await find(claimed,'Back_button').setReactionsAsync([{trigger:{type:'ON_CLICK'},actions:[transition(root,'DISSOLVE',.1)]}]);
for(const state of [root,hover,pressed,claimed]){const list=find(state,'AchievementList_scroll'),target=list.children[6];await find(state,'ScrollNext_button').setReactionsAsync([{trigger:{type:'ON_CLICK'},actions:[transition(target,'SCROLL_ANIMATE',.25,'SCROLL_TO')]}]);}
const ledger={documentKey:figma.fileKey||figma.root.name,nodeId:root.id,scrollId:scroll.id,claimIds,categoryIds,backId:back.id,downId:down.id,states:{default:root.id,hover:hover.id,pressed:pressed.id,claimed:claimed.id},canvas:{w:W,h:H},rendering:'hybrid reference artwork + native controls/scroll',rowCount:8};
root.setPluginData('ftb_achievement_ledger',JSON.stringify(ledger));
figma.currentPage.selection=[root];figma.viewport.scrollAndZoomIntoView([root]);
return ledger;
