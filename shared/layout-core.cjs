/* Figma constraint axis -> Roblox mixed UDim. Source pixels remain fixed. */
var FigtoBloxLayout=(()=>{
 function axis(position,size,parent,anchor,rule='MIN') {
  if(![position,size,parent,anchor].every(Number.isFinite)||parent<=0)throw Error('Invalid layout axis');
  if(rule==='MAX')return {ps:1,po:position-parent,ss:0,so:size};
  if(rule==='CENTER')return {ps:.5,po:position-parent/2,ss:0,so:size};
  if(rule==='STRETCH')return {ps:anchor,po:position-anchor*parent,ss:1,so:size-parent};
  if(rule==='SCALE')return {ps:position/parent,po:0,ss:size/parent,so:0};
  if(rule!=='MIN')throw Error('Unsupported constraint '+rule);
  return {ps:0,po:position,ss:0,so:size};
 }
 const resolve=(a,parent)=>({position:a.ps*parent+a.po,size:Math.max(0,a.ss*parent+a.so)});
 return {axis,resolve};
})();
if(typeof module!=='undefined')module.exports=FigtoBloxLayout;
