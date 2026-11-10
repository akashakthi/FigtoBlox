const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process'),{createRequire}=require('node:module');
const {PNG}=createRequire(path.resolve(__dirname,'../bridge-local/package.json'))('pngjs');
const temp=fs.mkdtempSync(path.join(os.tmpdir(),'figtoblox-compare-'));
try{
 const png=(name,w,data)=>{const image=new PNG({width:w,height:1});image.data.set(data);const file=path.join(temp,name);fs.writeFileSync(file,PNG.sync.write(image));return file;};
 const a=png('figma.png',2,[255,0,0,255,0,0,0,255]),b=png('studio.png',2,[0,0,255,255,0,0,0,255]),out=path.join(temp,'report');
 const run=spawnSync(process.execPath,[path.resolve(__dirname,'compare-ui.mjs'),a,b,out,'16','synthetic 2x1'],{encoding:'utf8',windowsHide:true});assert.equal(run.status,0,run.stderr);
 const report=JSON.parse(fs.readFileSync(path.join(out,'report.json'),'utf8'));assert.equal(report.changedPercent,50);assert.equal(report.capturedViewport,'synthetic 2x1');
 const html=fs.readFileSync(path.join(out,'index.html'),'utf8');assert.match(html,/data:image\/png;base64/);assert.match(html,/Overlay opacity/);assert.ok(fs.existsSync(path.join(out,'diff.png')));
 const wrong=png('wrong.png',1,[0,0,0,255]);const mismatch=spawnSync(process.execPath,[path.resolve(__dirname,'compare-ui.mjs'),a,wrong,path.join(temp,'mismatch')],{encoding:'utf8',windowsHide:true});assert.equal(mismatch.status,1);assert.match(mismatch.stderr,/sizes differ/);
 console.log('PASS capture comparison CLI: self-contained HTML/overlay, JSON metrics, heatmap, size mismatch rejection. Synthetic captures only.');
}finally{
 assert.equal(path.dirname(path.resolve(temp)),path.resolve(os.tmpdir()));assert.ok(path.basename(temp).startsWith('figtoblox-compare-'));
 fs.rmSync(temp,{recursive:true,force:true});
}
