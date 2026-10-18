const root=figma.currentPage.children.find(n=>n.getPluginData('ftb_native_achievement')==='root');if(!root)throw Error('Owned native fixture missing');
if(root.getPluginData('textCalibration')==='1')return {reused:true};
const text=root.findAll(n=>n.type==='TEXT');const fonts=new Map();for(const n of text)if(typeof n.fontName==='object')fonts.set(JSON.stringify(n.fontName),n.fontName);for(const f of fonts.values())await figma.loadFontAsync(f);
let split=0,tight=0;
for(const n of text){
 if(n.name==='ButtonLabel')continue; // Interactive component layout belongs to its variants.
 if(n.characters.includes('\n')){const lines=n.characters.split('\n'),y=n.y;const gap=n.lineHeight.unit==='PIXELS'?n.lineHeight.value:n.fontSize*1.22;n.characters=lines[0];
  for(let i=1;i<lines.length;i++){const parent=n.parent,extra=n.clone();parent.appendChild(extra);extra.name=n.name+' line '+(i+1);extra.characters=lines[i];extra.x=n.x;extra.y=y+i*gap;extra.textAutoResize='WIDTH_AND_HEIGHT';split++;}
 }
 const left=n.x,w=n.width,align=n.textAlignHorizontal;n.textAutoResize='WIDTH_AND_HEIGHT';
 if(align==='CENTER')n.x=left+(w-n.width)/2;else if(align==='RIGHT')n.x=left+w-n.width;
 n.textAlignHorizontal='LEFT';tight++;
}
root.setPluginData('textCalibration','1');return {nodeId:root.id,splitLines:split,tightGlyphLabels:tight};
