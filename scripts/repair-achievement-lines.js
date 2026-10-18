const root=await figma.getNodeByIdAsync('10:346');if(root?.getPluginData('ftb_native_achievement')!=='root')throw Error('Fixture ownership mismatch');
await figma.loadFontAsync({family:'Merriweather',style:'Bold'});
const specs=[['18:118','10:477','Wind and Song'],['18:119','10:501','Stone and Contracts'],['18:120','10:525','of Snow']];
for(const [id,parentId,text]of specs){const n=await figma.getNodeByIdAsync(id),p=await figma.getNodeByIdAsync(parentId);if(n?.characters!==text||!p||p.parent?.id!=='10:379')throw Error('Verified line mismatch');p.appendChild(n);n.x=88;n.y=56;n.textAutoResize='WIDTH_AND_HEIGHT';}
return {lines:specs.map(s=>s[0]),repaired:true};
