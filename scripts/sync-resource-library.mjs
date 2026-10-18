// Snapshot the public catalog and its explicit download links for a private library.
// Does not log in, execute assets, crawl linked products, or bypass download gates.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
const repo=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const root=path.join(repo,'library','ui-resources');fs.mkdirSync(root,{recursive:true});
const manifestPath=path.join(root,'manifest.json');
const previous=fs.existsSync(manifestPath)?JSON.parse(fs.readFileSync(manifestPath,'utf8')):{};
const previousFiles=new Map((previous.files||[]).map(f=>[f.url,f]));
const catalogURL='https://ui-resources.com/api/resources';
const headers={'User-Agent':'FigtoBlox-PrivateLibrary/1.0 (public download links; no redistribution license inferred)'};
const response=await fetch(catalogURL,{headers,signal:AbortSignal.timeout(30000)});if(!response.ok)throw Error('Catalog HTTP '+response.status);
const catalog=await response.json();if(!Array.isArray(catalog.resources))throw Error('Invalid public catalog');
fs.writeFileSync(path.join(root,'catalog.source.json'),JSON.stringify(catalog,null,2));
const slug=s=>String(s||'Other').normalize('NFKD').replace(/[^a-zA-Z0-9_-]+/g,'-').replace(/^-|-$/g,'').slice(0,70)||'resource';
const jobs=new Map();
const resources=catalog.resources.map(r=>{
 const item={...r,sourcePage:'https://ui-resources.com/',rightsStatus:'not-specified-in-catalog',downloads:[]};
 for(const field of ['download_url','download_url2']){
  if(!r[field])continue;
  let u;try{u=new URL(r[field]);}catch{item.downloads.push({field,status:'invalid-url'});continue;}
  if(u.protocol!=='https:'){item.downloads.push({field,status:'unsupported-url',url:u.href});continue;}
  const key=u.href;item.downloads.push({field,url:key});
  if(!jobs.has(key))jobs.set(key,{url:key,resourceId:r.id,category:r.category,title:r.title});
 }
 return item;
});
const manifest={source:catalogURL,sourceUpdated:catalog.lastUpdated,snapshotAt:new Date().toISOString(),intendedUse:'private-repository-library',rightsNotice:'Public download links are not a blanket license. Preserve creator attribution and verify each resource before redistribution or product use.',resources,files:[]};
const save=()=>fs.writeFileSync(manifestPath,JSON.stringify(manifest,null,2));save();
const extensions={'image/png':'.png','image/jpeg':'.jpg','image/webp':'.webp','image/svg+xml':'.svg','image/gif':'.gif','audio/mpeg':'.mp3','audio/wav':'.wav','audio/x-wav':'.wav','application/zip':'.zip','application/x-zip-compressed':'.zip','application/pdf':'.pdf'};
const allowHosts=new Set(['uiassets.commissiontoolz.xyz','pbs.twimg.com','www.dropbox.com','drive.google.com','drive.usercontent.google.com']);
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
async function download(job){
 const old=previousFiles.get(job.url);
 if(old?.path){const target=path.resolve(root,old.path);if(target.startsWith(root+path.sep)&&fs.existsSync(target)){const bytes=fs.readFileSync(target);if(digest(bytes)===old.sha256)return {...old,status:'cached'};}}
 if(!allowHosts.has(new URL(job.url).hostname))return {...job,status:'external-download-review'};
 for(let attempt=0;attempt<3;attempt++){
  try{
   const result=await fetch(job.url,{headers,signal:AbortSignal.timeout(45000)});
   if((result.status===429||result.status>=500)&&attempt<2){await result.body?.cancel();await sleep(Math.min(30000,Number(result.headers.get('retry-after')||2)*1000*(attempt+1)));continue;}
   if(!result.ok){await result.body?.cancel();return {...job,status:'failed',httpStatus:result.status};}
   let type=(result.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
   const length=Number(result.headers.get('content-length')||0);
   if(length>60*1024*1024){await result.body?.cancel();return {...job,status:'large-file-review',bytes:length};}
   let ext=extensions[type];
   if(!ext&&type==='application/octet-stream')ext=new URL(result.url).pathname.match(/\.(png|jpe?g|webp|gif|svg|mp3|zip|pdf)$/i)?.[0];
   if(!ext&&type==='application/octet-stream')ext=(result.headers.get('content-disposition')||'').match(/\.(zip|png|jpg|webp|rar|7z)(?:["';\s]|$)/i)?.[0]?.match(/^\.[a-z0-9]+/i)?.[0]||'.bin';
   if(!ext){await result.body?.cancel();return {...job,status:'manual-download',contentType:type,finalUrl:result.url};}
   const chunks=[];let bytes=0;
   for await(const chunk of result.body){bytes+=chunk.length;if(bytes>60*1024*1024)throw Error('File exceeds 60 MiB private Git library budget');chunks.push(chunk);}
   const buffer=Buffer.concat(chunks);
   if(!buffer.length||buffer.subarray(0,200).toString('utf8').match(/^\s*(?:<!doctype html|<html)/i))return {...job,status:'manual-download',contentType:type};
   if(ext==='.bin'){
    if(buffer[0]===0x50&&buffer[1]===0x4b){ext='.zip';type='application/zip';}
    else if(buffer.subarray(0,4).equals(Buffer.from([0x89,0x50,0x4e,0x47]))){ext='.png';type='image/png';}
    else return {...job,status:'manual-download',contentType:type,error:'Unknown binary format; inspect official download'};
   }
   const filename=String(job.resourceId)+'-'+slug(job.title)+'-'+digest(Buffer.from(job.url)).slice(0,8)+ext;
   const relative=path.posix.join('assets',slug(job.category),filename),target=path.resolve(root,relative);
   if(!target.startsWith(root+path.sep))throw Error('Unsafe destination');
   fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,buffer);
   return {...job,status:'downloaded',path:relative,sha256:digest(buffer),bytes:buffer.length,contentType:type,finalUrl:result.url};
  }catch(error){if(attempt<2){await sleep(1000*(attempt+1));continue;}return {...job,status:'failed',error:error.message};}
 }
}
const queue=[...jobs.values()];let cursor=0,done=0;
await Promise.all(Array.from({length:3},async()=>{
 while(cursor<queue.length){const job=queue[cursor++];const result=await download(job);manifest.files.push(result);done++;if(done%25===0){save();console.log(JSON.stringify({processed:done,total:queue.length,downloaded:manifest.files.filter(f=>f.path).length}));}if(result.status!=='cached')await sleep(350);}
}));
manifest.files.sort((a,b)=>String(a.resourceId).localeCompare(String(b.resourceId)));
const byUrl=new Map(manifest.files.map(f=>[f.url,f]));
for(const r of resources)r.downloads=r.downloads.map(d=>({...d,...byUrl.get(d.url)}));
manifest.summary={catalogEntries:resources.length,uniqueDownloadLinks:queue.length,localFiles:manifest.files.filter(f=>f.path).length,bytes:manifest.files.reduce((sum,f)=>sum+(f.path?f.bytes:0),0),statusCounts:{}};
for(const f of manifest.files)manifest.summary.statusCounts[f.status]=(manifest.summary.statusCounts[f.status]||0)+1;
manifest.completedAt=new Date().toISOString();save();
const attribution=['# UI Resources private library attribution','','Snapshot: '+manifest.snapshotAt,'Source: '+catalogURL,'','Creator descriptions are copied from the catalog for attribution; license grants were not included by the API.','',...resources.map(r=>'- '+r.id+' — '+r.title+' — '+(r.description||'Creator not specified')+' — '+(r.website_url||r.download_url||r.sourcePage))];
fs.writeFileSync(path.join(root,'ATTRIBUTION.md'),attribution.join('\n')+'\n');
console.log(JSON.stringify(manifest.summary,null,2));
