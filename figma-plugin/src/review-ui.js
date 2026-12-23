/* Read-only quality review. All names/errors use textContent, never source HTML. */
(() => {
  const el=id=>document.getElementById(id),R=FigtoBloxReview;
  let blueprint=null,reviewRevision=0,transfer=null,receiptBusy=false,receiptAttempts=0;
  function line(parent,text,nodeId){const row=document.createElement('div');row.style.cssText='font-size:10px;margin:6px 0;overflow-wrap:anywhere';row.textContent=text;if(nodeId){const button=document.createElement('button');button.textContent='Show';button.style.marginLeft='6px';button.onclick=()=>parentPost({type:'SELECT_NODE',nodeId:nodeId.split('::')[0]});row.append(button);}parent.append(row);}
  const parentPost=pluginMessage=>parent.postMessage({pluginMessage},'*');
  function render(bp){
    blueprint=bp;reviewRevision++;el('reviewDecisions').replaceChildren();el('responsiveList').replaceChildren();el('changeList').replaceChildren();el('changeSummary').textContent='Klik Review changes untuk membandingkan sumber terakhir.';
    if(!bp){el('reviewSummary').textContent='Pilih frame untuk review.';return;}
    try{
      const appearance=R.appearance(bp);el('reviewSummary').textContent=`${appearance.native} native · ${appearance.artwork} artwork · ${appearance.warnings.length} warning. Native tetap editable; PNG mempertahankan artwork, bukan kontrol di dalamnya.`;
      const warnings=appearance.warnings.filter(w=>/EFFECT|APPEARANCE|FLATTEN|SHADOW|BLUR|GRADIENT|RASTER/.test(w.code));
      for(const warning of warnings)line(el('reviewDecisions'),warning.code+' · '+warning.detail,warning.nodeId);
      const group=document.createElement('details'), title=document.createElement('summary');
      title.textContent='Expected classes and artwork · '+appearance.decisions.length;
      group.append(title);
      el('reviewDecisions').append(group);
      let cursor=0;
      function page(){
        for(const d of appearance.decisions.slice(cursor,cursor+40))
          line(group,d.name+' → '+d.className+' · '+(d.decision==='artwork'?'PNG artwork':'Native editable')+' ('+d.override+')',d.id);
        cursor+=40;
        if(cursor<appearance.decisions.length){
          const next=document.createElement('button');
          next.textContent='Show more';
          next.onclick=()=>{next.remove();page();};
          group.append(next);
        }
      }
      page();
      const check=R.responsive(bp);for(const e of check.estimates)line(el('responsiveList'),`${e.viewport.join(' × ')} → skala ${e.scale.toFixed(2)}, root ${e.rootSize.map(Math.round).join(' × ')}`);
      for(const issue of check.issues.slice(0,40))line(el('responsiveList'),`${issue.viewport.join('×')} · ${issue.name}: ${issue.detail}`,issue.nodeId);
      if(!check.issues.length)line(el('responsiveList'),'Tidak ada risiko ukuran pada estimasi ini. Ini bukan bukti visual/Play.');
    }catch(error){el('reviewSummary').textContent=error.message;}
  }
  async function review(){
    if(!blueprint){el('changeSummary').textContent='Pilih frame terlebih dahulu.';return;}
    if(!requireBridgeConnection())return;
    const revision=reviewRevision,bp=blueprint;el('changeSummary').textContent='Membandingkan…';
    try{
      const response=await fetch(BRIDGE_URL+'/api/export/preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({blueprint:bp}),signal:AbortSignal.timeout(8000)});
      if(response.status===404)throw Error('Bridge belum mendukung review. Restart bridge versi 1.2.');
      const data=await response.json();if(!response.ok||!data.ok)throw Error(data.error||'Review belum tersedia. Restart bridge versi terbaru.');
      if(revision!==reviewRevision)return;
      const d=data.diff;el('changeList').replaceChildren();el('changeSummary').textContent=`${d.added.length} added · ${d.changed.length} changed · ${d.removed.length} removed. ${data.previous?'Baseline rev '+data.previous.rev+' ('+data.previous.status+').':'Belum ada ekspor sebelumnya.'}`;
      for(const [kind,list]of [['ADD',d.added],['CHANGE',d.changed],['REMOVE',d.removed]])for(const n of list.slice(0,30))line(el('changeList'),`${kind} ${n.name}${n.fields?' · '+n.fields.join(', '):''}${n.propertyKeys?.length?' · '+n.propertyKeys.join(', '):''}${n.previousClass!==n.expectedClass?' · '+n.previousClass+' → '+n.expectedClass:''}`,kind==='REMOVE'?null:n.id);
      if(d.settings.length)line(el('changeList'),'Settings/motion: '+d.settings.join(', '));
    }catch(error){if(revision===reviewRevision)el('changeSummary').textContent=error.message;}
  }
  async function pollReceipt(){
    if(!transfer||receiptBusy||!bridgeOnline||!bridgeEnabled||receiptAttempts>=40)return;
    receiptBusy=true;const current=transfer;receiptAttempts++;
    try{
      const response=await fetch(`${BRIDGE_URL}/api/mcp/transfers/${encodeURIComponent(current.transferId)}?seq=${current.seq}`,{signal:AbortSignal.timeout(4000)});
      const data=await response.json();if(current!==transfer)return;
      if(!response.ok||!data.ok)throw Error(data.error||'Receipt tidak tersedia');
      liveRevText.textContent=`Rev #${current.rev} · ${data.status==='applied'?'Applied oleh Studio':data.status==='failed'?'Import gagal':data.status==='superseded'?'Digantikan ekspor baru':'Menunggu Studio'}`;
      window.FTBPanel?.receipt(data.status,current.rev);
      if(data.status==='failed')setStatus('Studio gagal import: '+(data.error||'lihat Output Studio'),'var(--err)');
      if(data.status!=='pending')transfer=null;
    }catch(error){if(current===transfer)liveRevText.textContent=`Rev #${current.rev} · Receipt belum terverifikasi (${error.message})`;}
    finally{receiptBusy=false;if(transfer&&receiptAttempts>=40)liveRevText.textContent=`Rev #${transfer.rev} · Belum ada receipt final; cek Studio atau Reconnect.`;}
  }
  async function loadCapture(input){
    const file=input.files[0];if(!file||file.type!=='image/png'||file.size>20*1024*1024)throw Error('Pilih PNG maksimal 20 MB.');
    const url=URL.createObjectURL(file);
    try{const image=await new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=()=>reject(Error('PNG tidak dapat dibaca'));img.src=url;});if(image.width*image.height>4000000)throw Error('Panel membatasi capture 4 megapiksel. Gunakan CLI untuk gambar lebih besar.');const canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;const context=canvas.getContext('2d');context.drawImage(image,0,0);return context.getImageData(0,0,image.width,image.height);}finally{URL.revokeObjectURL(url);}
  }
  el('compareCaptures').onclick=async()=>{
    try{el('compareResult').textContent='Comparing…';el('compareHeatmap').width=0;const [a,b]=await Promise.all([loadCapture(el('compareFigma')),loadCapture(el('compareRoblox'))]);const {heatmap,...report}=FigtoBloxImageDiff.compare(a,b,Number(el('compareThreshold').value));const canvas=el('compareHeatmap');canvas.width=a.width;canvas.height=a.height;canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(heatmap),a.width,a.height),0,0);el('compareResult').textContent=`${report.changedPercent.toFixed(2)}% pixels di atas toleransi ${report.threshold}; mean error ${report.meanAbsoluteError.toFixed(2)}/255. Magenta menandai perbedaan, bukan penilaian otomatis kualitas.`;}catch(error){el('compareResult').textContent=error.message;}
  };
  el('refreshReview').onclick=review;
  el('bridgeReconnect').addEventListener('click',()=>{receiptAttempts=0;});
  window.addEventListener('message',event=>{const msg=event.data?.pluginMessage;if(msg?.type==='SELECTION_PREVIEW')render(msg.ok?msg.blueprint:null);});
  setInterval(pollReceipt,1500);
  window.FigtoBloxReviewUI={render,review,trackTransfer:data=>{if(data.transferId&&data.seq){window.FTBPanel?.receipt('pending',data.rev);transfer={transferId:data.transferId,seq:data.seq,rev:data.rev};receiptAttempts=0;pollReceipt();}}};
})();
