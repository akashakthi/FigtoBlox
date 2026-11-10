(() => {
  const footer=document.querySelector('.footer');
  const controls=document.createElement('div');controls.style.cssText='display:flex;gap:6px;align-items:center';
  const policy=document.createElement('select');policy.id='importPolicy';
  for(const [value,label]of [['merge','Update existing'],['keepBoth','Keep both'],['replace','Replace managed UI'],['cancel','Cancel if exists']]){const o=document.createElement('option');o.value=value;o.textContent=label;policy.append(o);}
  controls.append(policy);
  const zip=document.createElement('button');zip.id='btnExportZip';zip.textContent='Export ZIP';controls.append(zip);footer.prepend(controls);syncBridgeControls();
  zip.onclick=()=>{if(!requireBridgeConnection())return;zip.disabled=true;parent.postMessage({pluginMessage:{type:'EXPORT_HANDOFF',bridgeGeneration,mode:modeSelect.value,sizingMode:sizingMode(),layoutPolicy:document.getElementById('layoutPolicy').value}},'*');};
  // Capture export messages before the existing handler sends them to the bridge.
  window.addEventListener('message',async event=>{
    const msg=event.data?.pluginMessage;if(!msg)return;
    if(msg.blueprint)msg.blueprint.importPolicy=policy.value;
    if(msg.type!=='HANDOFF_PAYLOAD_READY')return;
    if(msg.bridgeGeneration!==undefined&&msg.bridgeGeneration!==bridgeGeneration)return;
    try{
      if(!requireBridgeConnection())return;
      if(!msg.ok)throw Error(msg.error);
      const response=await fetch(BRIDGE_URL+'/api/handoff',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({blueprint:msg.blueprint,images:msg.images})});
      if(!response.ok)throw Error('ZIP export failed: '+await response.text());
      const url=URL.createObjectURL(await response.blob()),a=document.createElement('a');a.href=url;a.download='FigtoBlox-handoff.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      setStatus('ZIP ready: blueprint, PNGs and mapping manifest.','var(--ok)');
    }catch(err){setStatus(err.message,'var(--err)');}finally{syncBridgeControls();}
  },true);
})();
