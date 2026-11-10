import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
import Diff from '../shared/image-diff.cjs';
const require=createRequire(new URL('../bridge-local/package.json',import.meta.url));
const {PNG}=require('pngjs');
const [figmaPath,robloxPath,outputDir,tolerance='16',viewport='unspecified']=process.argv.slice(2);
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
try{
  if(!figmaPath||!robloxPath||!outputDir)throw Error('Usage: node scripts/compare-ui.mjs figma.png roblox.png output-directory [tolerance=16] [viewport-label]');
  const inputs=[figmaPath,robloxPath].map(file=>{
    if(fs.statSync(file).size>50*1024*1024)throw Error('Capture exceeds 50 MB');
    const bytes=fs.readFileSync(file);return {bytes,png:PNG.sync.read(bytes)};
  });
  const {heatmap,...metrics}=Diff.compare(inputs[0].png,inputs[1].png,Number(tolerance));
  const report={status:'compared',capturedViewport:viewport,figma:path.resolve(figmaPath),roblox:path.resolve(robloxPath),...metrics,limits:'Pixel difference is diagnostic, not semantic quality. Font rasterization can differ. No resize or registration was applied.'};
  const out=path.resolve(outputDir);fs.mkdirSync(out,{recursive:true});
  const png=new PNG({width:metrics.width,height:metrics.height});png.data=Buffer.from(heatmap);const heatBytes=PNG.sync.write(png);
  fs.writeFileSync(path.join(out,'diff.png'),heatBytes);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report,null,2));
  const uri=bytes=>'data:image/png;base64,'+bytes.toString('base64');
  const html=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>FigtoBlox capture comparison</title><style>body{margin:24px;background:#16161b;color:#ededf2;font:14px system-ui}h1{font-size:22px}p{max-width:90ch;line-height:1.5}.grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px}img{width:100%;background:#181818}figure{margin:0}figcaption{margin:8px 0;color:#c4b5e5}pre{white-space:pre-wrap;overflow-wrap:anywhere}.overlay{position:relative;max-width:900px}.overlay img{display:block}.overlay img+img{position:absolute;inset:0;opacity:.5}@media(max-width:700px){.grid{grid-template-columns:1fr}}</style><h1>Figma ↔ Roblox captures</h1><p>${metrics.changedPercent.toFixed(2)}% of pixels exceed tolerance ${metrics.threshold}. Mean RGB error ${metrics.meanAbsoluteError.toFixed(2)}/255. Viewport: ${escape(viewport)}.</p><div class="grid"><figure><figcaption>Figma · ${escape(path.basename(figmaPath))}</figcaption><img src="${uri(inputs[0].bytes)}"></figure><figure><figcaption>Roblox · ${escape(path.basename(robloxPath))}</figcaption><img src="${uri(inputs[1].bytes)}"></figure><figure><figcaption>Difference · magenta above tolerance</figcaption><img src="${uri(heatBytes)}"></figure></div><p>Overlay opacity <input aria-label="Roblox overlay opacity" type="range" min="0" max="1" step=".01" value=".5" oninput="document.getElementById('over').style.opacity=this.value"></p><div class="overlay"><img src="${uri(inputs[0].bytes)}"><img id="over" src="${uri(inputs[1].bytes)}"></div><p>${escape(report.limits)}</p><pre>${escape(JSON.stringify(report,null,2))}</pre></html>`;
  fs.writeFileSync(path.join(out,'index.html'),html);console.log(JSON.stringify({report:path.join(out,'report.json'),comparison:path.join(out,'index.html'),changedPercent:metrics.changedPercent}));
}catch(error){console.error(error.message);process.exitCode=1;}
