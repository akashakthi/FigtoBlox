const root=await figma.getNodeByIdAsync('10:346');if(root?.getPluginData('ftb_native_achievement')!=='root')throw Error('Native fixture ownership mismatch');
for(const n of root.findAll(n=>n.name==='Gold crest'||n.name==='Enamel inset'))n.y=56*n.parent.width/112;
for(const n of root.findAll(n=>n.name.startsWith('Crystal ')&&n.type==='FRAME'))n.y=40;
return {rootId:root.id,imagePaints:root.findAll(n=>'fills'in n&&Array.isArray(n.fills)&&n.fills.some(p=>p.type==='IMAGE')).length,frames:root.findAll(n=>n.type==='FRAME').length,texts:root.findAll(n=>n.type==='TEXT').length};
