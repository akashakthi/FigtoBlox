// Loopback-only source endpoint for temporary Studio compile/parity tests.
import http from 'node:http';
import fs from 'node:fs';
const allowed=new Map(['init.server','MotionMath','MotionRuntime','MotionTrove','MotionInstaller','LayoutMath','PolishRuntime','PolishInstaller','AssetPanel','ImportContract'].map(name=>['/'+name, new URL('../studio-plugin/src/'+name+'.luau',import.meta.url)]));
const server=http.createServer((req,res)=>{
 const file=allowed.get(req.url);if(req.method!=='GET'||!file){res.writeHead(404);res.end();return;}
 res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8','Access-Control-Allow-Origin':'http://localhost'});res.end(fs.readFileSync(file));
});
server.listen(8792,'127.0.0.1',()=>console.log('FTB validation source server 127.0.0.1:8792'));
