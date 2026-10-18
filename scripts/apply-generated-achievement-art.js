// Generated decorative assets remain separate from native layout, text and controls.
const root=figma.currentPage.children.find(n=>n.getPluginData('ftb_native_achievement')==='root');if(!root)throw Error('Verified native root missing');
const version='generated-v1';if(root.getPluginData('artVersion')===version)return JSON.parse(root.getPluginData('ledger'));
const files=['medal-v1','icons-v1','book-frame-v1','backdrop-v1'],images={};
for(const file of files){let hash=root.getPluginData('asset_'+file);let img=hash&&figma.getImageByHash(hash);
 if(!img){const res=await fetch('http://localhost:8790/assets/achievement/'+file+'.png');if(!res.ok)throw Error('Asset fetch '+file+': '+res.status);img=figma.createImage(new Uint8Array(await res.arrayBuffer()));root.setPluginData('asset_'+file,img.hash);}images[file]=img;
}
function frame(parent,name,x,y,w,h){const n=figma.createFrame();n.name=name;n.resize(w,h);n.fills=[];n.clipsContent=true;parent.appendChild(n);n.x=x;n.y=y;return n;}
function artRect(parent,image,x,y,w,h){const n=figma.createRectangle();n.name='Generated artwork';n.resize(w,h);n.fills=[{type:'IMAGE',imageHash:image.hash,scaleMode:'FILL'}];parent.appendChild(n);n.x=x;n.y=y;return n;}
function asset(parent,name,file,x,y,w,h,bounds,sourceW,sourceH){const n=frame(parent,name+'_image',x,y,w,h);const [l,t,r,b]=bounds,k=Math.min(w/(r-l),h/(b-t));artRect(n,images[file],(w-(r-l)*k)/2-l*k,(h-(b-t)*k)/2-t*k,sourceW*k,sourceH*k);n.setPluginData('figtoblox_resource',JSON.stringify({sourceUrl:'',creator:'AI-generated for this user from supplied visual reference',usageNote:'Separate decorative asset; original game/reference rights remain with owners',fileName:file+'.png'}));return n;}
function icon(parent,name,index,x,y,w,h){const n=frame(parent,name+'_image',x,y,w,h);const cell=Math.min(w,h)*1.12,col=index%3,row=Math.floor(index/3);artRect(n,images['icons-v1'],-col*cell+(w-cell)/2,-row*cell+(h-cell)/2,cell*3,cell*3);n.setPluginData('figtoblox_resource',JSON.stringify({sourceUrl:'',creator:'AI-generated icon atlas',usageNote:'Generated reference-inspired decoration',fileName:'icons-v1.png#cell-'+index}));return n;}
// Retain hidden primitive draft for comparison; no screenshot layers are used.
for(const n of root.children.filter(n=>n.name==='Atmosphere'||n.name==='Recreated environment'||n.name==='Demo reference note'))n.visible=false;
const bg=frame(root,'Generated environment',0,0,1920,1080);artRect(bg,images['backdrop-v1'],0,0,1920,1080);root.insertChild(0,bg);bg.name='Generated environment_image';
const trophy=root.findOne(n=>n.name==='Header trophy');if(trophy)trophy.visible=false;
icon(root,'Header trophy',0,47,12,100,100);
for(const n of root.findAll(n=>n.name==='Achievement emblem'))n.visible=false;
for(const row of root.findAll(n=>/^Achievement_\d+$/.test(n.name))){asset(row,'Achievement medal','medal-v1',31,11,114,126,[167,122,1088,1083],1254,1254);}
const categories=root.findAll(n=>/^Category_\d+_button$/.test(n.name));categories.sort((a,b)=>a.name.localeCompare(b.name));
categories.forEach((c,i)=>icon(c,'Category emblem',1+Math.min(i,5),22,12,62,70));
for(const reward of root.findAll(n=>n.name==='Reward')){for(const n of reward.children.filter(n=>n.name.startsWith('Crystal ')))n.visible=false;const gem=icon(reward,'Primogem',8,6,3,76,63);reward.insertChild(0,gem);}
const back=root.findOne(n=>n.name==='Back_button');back.fills=[];back.strokes=[];for(const n of back.children)n.visible=false;icon(back,'Back artwork',7,0,0,74,74);
const book=root.findOne(n=>n.name==='Achievement book');book.fills=[];book.strokes=[];book.clipsContent=false;for(const n of book.children)if(n.name!=='Paper surface')n.visible=false;
asset(book,'Generated book border','book-frame-v1',0,0,1174,899,[24,49,1409,1063],1434,1097);
root.setPluginData('artVersion',version);const ledger=JSON.parse(root.getPluginData('ledger'));ledger.rendering='native editable text, frames, controls and two scroll areas; generated decorative images; no screenshot crops';ledger.generatedAssets=files.map(f=>f+'.png');ledger.nodeCount=root.findAll(()=>true).length;ledger.visibleImagePaints=root.findAll(n=>n.visible&&'fills'in n&&Array.isArray(n.fills)&&n.fills.some(p=>p.type==='IMAGE')).length;root.setPluginData('ledger',JSON.stringify(ledger));figma.currentPage.selection=[root];figma.viewport.scrollAndZoomIntoView([root]);return ledger;
