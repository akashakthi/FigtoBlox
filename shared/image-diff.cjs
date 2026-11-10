/* Pixel diagnostics; transparent RGB is composited before comparing. No resizing. */
var FigtoBloxImageDiff = (() => {
  function compare(a,b,threshold=16) {
    if(!Number.isFinite(threshold)||threshold<0||threshold>255)throw Error('Tolerance must be 0–255');
    if(a.width!==b.width||a.height!==b.height)throw Error(`Capture sizes differ: ${a.width}×${a.height} vs ${b.width}×${b.height}. Capture the same viewport/crop; images were not resized.`);
    const count=a.width*a.height;
    if(!Number.isInteger(count)||count<=0||count>16000000||a.data.length!==count*4||b.data.length!==count*4)throw Error('Invalid capture or image exceeds 16 megapixels');
    const heatmap=new Uint8Array(count*4);let changed=0,total=0,maxDelta=0;
    for(let i=0;i<count*4;i+=4){
      let delta=0;
      for(let c=0;c<3;c++){
        const x=a.data[i+c]*a.data[i+3]/255+24*(1-a.data[i+3]/255),y=b.data[i+c]*b.data[i+3]/255+24*(1-b.data[i+3]/255);
        const d=Math.abs(x-y);total+=d;delta=Math.max(delta,d);
      }
      maxDelta=Math.max(maxDelta,delta);
      if(delta>threshold){changed++;heatmap.set([255,45,145,255],i);}
      else{const gray=Math.round((a.data[i]+a.data[i+1]+a.data[i+2])/3*.25);heatmap.set([gray,gray,gray,255],i);}
    }
    return {width:a.width,height:a.height,threshold,changedPixels:changed,totalPixels:count,changedPercent:changed/count*100,meanAbsoluteError:total/(count*3),maxDelta,heatmap};
  }
  return {compare};
})();
if(typeof module!=='undefined')module.exports=FigtoBloxImageDiff;
