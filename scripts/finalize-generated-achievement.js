const root=figma.currentPage.children.find(n=>n.getPluginData('ftb_native_achievement')==='root');if(!root||root.getPluginData('artVersion')!=='generated-v1')throw Error('Generated fixture missing');
const border=root.findOne(n=>n.name==='Generated book border_image'),borderArt=border.children[0];
borderArt.resize(1434*1174/1385,1097*899/1014);borderArt.x=-24*1174/1385;borderArt.y=-49*899/1014;
for(const wrapper of root.findAll(n=>n.name==='Back artwork_image'||n.name==='Primogem_image')){
 const back=wrapper.name==='Back artwork_image',bounds=back?[71,57,347,329]:[50,40,339,344],col=back?1:2,row=2;
 const [l,t,r,b]=bounds,k=Math.min(wrapper.width/(r-l),wrapper.height/(b-t));const art=wrapper.children[0];art.resize(1254*k,1254*k);art.x=(wrapper.width-(r-l)*k)/2-(col*418+l)*k;art.y=(wrapper.height-(b-t)*k)/2-(row*418+t)*k;
}
let archive=figma.currentPage.children.find(n=>n.getPluginData('ftb_native_achievement')==='primitive-archive');
if(!archive){archive=figma.createFrame();archive.name='Achievement_Primitive_Archive';archive.setPluginData('ftb_native_achievement','primitive-archive');archive.resize(1920,1080);archive.x=root.x;archive.y=root.y+1600;archive.visible=false;}
const names=new Set(['Atmosphere','Header trophy','Achievement emblem','Recreated environment','Demo reference note']);
const old=root.findAll(n=>!n.visible&&(names.has(n.name)||n.name.startsWith('Crystal ')||n.parent?.name==='Achievement book'||n.parent?.name==='Back_button'));
for(const n of old)if(n.parent!==archive)archive.appendChild(n);
const ledger=JSON.parse(root.getPluginData('ledger'));ledger.documentKey=figma.fileKey||'local:'+figma.root.getPluginData('figtoblox_document_id');ledger.source='Layout and text reconstructed from scratch; decorative assets generated from the visual reference, not screenshot crops';ledger.rendering='native frames, text, buttons, two scroll areas + generated decorative asset layers';ledger.nodeCount=root.findAll(()=>true).length;delete ledger.imagePaintCount;root.setPluginData('ledger',JSON.stringify(ledger));root.setPluginData('artLayoutVersion','2');figma.currentPage.selection=[root];return {...ledger,archivedPrimitives:old.length};
