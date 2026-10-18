import {PNG} from 'pngjs';
import crypto from 'node:crypto';

// Bleed opaque neighbour RGB into transparent texels without changing alpha.
// This removes black fringes under bilinear filtering; it does not erase outlines.
export function processArtwork(input,{tintMask=false,cleanEdges=true,shadowForegroundBase64}={}) {
  if(input.length<24||input.readUInt32BE(16)*input.readUInt32BE(20)>16_777_216)throw Error('Invalid PNG or artwork exceeds 16 megapixels');
  const png=PNG.sync.read(input,{checkCRC:true});
  if(png.width*png.height>16_777_216)throw Error('Artwork exceeds 16 megapixels');
  const {width:w,height:h,data}=png;
  if(shadowForegroundBase64){
    const foreground=PNG.sync.read(Buffer.from(shadowForegroundBase64,'base64'),{checkCRC:true});
    if(foreground.width!==w||foreground.height!==h)throw Error('Shadow and foreground bounds must match');
    for(let i=0;i<data.length;i+=4){
      const a=data[i+3]/255,b=foreground.data[i+3]/255;
      const shadow=b<.999?Math.max(0,Math.min(1,(a-b)/(1-b))):0;
      for(let c=0;c<3;c++)data[i+c]=shadow>0?Math.max(0,Math.min(255,Math.round((data[i+c]*a-foreground.data[i+c]*b)/((1-b)*shadow)))):0;
      data[i+3]=Math.round(shadow*255);
    }
  }
  if(tintMask){for(let i=0;i<data.length;i+=4)data[i]=data[i+1]=data[i+2]=255;}
  else if(cleanEdges){
    let known=new Uint8Array(w*h);for(let i=0;i<known.length;i++)known[i]=data[i*4+3]>0?1:0;
    for(let pass=0;pass<4;pass++){
      const next=known.slice(),source=Buffer.from(data);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const p=y*w+x;if(known[p])continue;
        let r=0,g=0,b=0,n=0;
        for(const [dx,dy]of [[-1,0],[1,0],[0,-1],[0,1]]){
          const nx=x+dx,ny=y+dy;if(nx<0||nx>=w||ny<0||ny>=h)continue;
          const q=ny*w+nx;if(!known[q])continue;
          r+=source[q*4];g+=source[q*4+1];b+=source[q*4+2];n++;
        }
        if(n){data[p*4]=Math.round(r/n);data[p*4+1]=Math.round(g/n);data[p*4+2]=Math.round(b/n);next[p]=1;}
      }
      known=next;
    }
  }
  const bytes=PNG.sync.write(png);
  return {bytes,hash:crypto.createHash('sha256').update(bytes).digest('hex'),width:w,height:h};
}
