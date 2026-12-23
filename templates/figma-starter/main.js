async function runKit() {
  if(figma.command!=='validate'){
    await createKit(figma,figma.command,kitArt,async register=>{
      await cwBuild(figma,false,register);
      await cwBuild(figma,true,register);
      await cwEnhance(figma);
      await cwPolish(figma);
      await cwAtomic(figma,register);
      await cwFeedback(figma);
      await cwLibrary(figma);
      await cwUseActions(figma);
      cwScroll(figma);
      await cwShare(figma);
    });
  }
  const result=await checkKit(figma);
  if(!result.issues.length){
    const audit=await cwAudit(figma);
    result.issues.push(...audit.issues);
    if(!result.issues.length)result.issues.push(...await cwScreenAudit(figma),...await cwActionAudit(figma));
  }
  if(result.issues.length){
    console.warn(result.issues);
    figma.closePlugin(result.issues.length+' checks need review. '+result.issues.slice(0,2).join(', '));
  }else figma.closePlugin('FigtoBlox • '+result.mode+' • '+result.boards+' boards and City Watch components checked.');
}
runKit().catch(e=>{console.error(e);figma.closePlugin('FigtoBlox • '+(e.message||String(e)));});
