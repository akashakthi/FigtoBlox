import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';

test('setup probe verifies one selected frame and receiver over stdio without sending', async t => {
  const blueprint = JSON.parse(readFileSync(new URL('../../fixtures/sample_shop_modal.json', import.meta.url)));
  const target = {documentKey:'sample',sessionId:'session'};
  const selection = [{id:'4:12',name:'Test',type:'FRAME'}];
  const calls = [];
  const server = createServer(async (req,res)=>{
    let data='';
    for await(const chunk of req) data+=chunk;
    const body=JSON.parse(data||'{}');
    calls.push([req.url,body]);
    let response;
    if(req.url==='/api/mcp/status') response={figmaDocuments:[{...target,fileName:'Sandbox'}],
      receivers:[{receiverId:'test',ready:true}]};
    else if(req.url==='/api/figma-exec') response={result:{...target,selection}};
    else if(req.url==='/api/figma-export') response={result:{blueprint,stats:{totalNodes:1},warnings:[]}};
    else res.statusCode=400;
    res.end(JSON.stringify(response||{}));
  });
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(()=>server.close());
  const run=(session,receiver)=>promisify(execFile)(process.execPath,
    [fileURLToPath(new URL('../probe.mjs',import.meta.url)),'--verify','--session',session,
      '--document','sample','--receiver',receiver],
    {env:{...process.env,FIGTOBLOX_BRIDGE_URL:'http://127.0.0.1:'+server.address().port},timeout:15000});
  await assert.rejects(run('other','test'),/current --document/);
  const report = JSON.parse((await run('session','test')).stdout);
  assert.equal(report.receiverReady,true);
  assert.equal(report.nodeId,'4:12');
  assert.equal(report.sent,false);
  assert.equal(report.uploaded,false);
  assert.equal(calls.filter(([url])=>url==='/api/figma-export').length,1);
  const preview=calls.find(([url])=>url==='/api/figma-export')[1];
  assert.equal(preview.options.nodeId,'4:12');
  assert.equal(preview.sessionId,'session');
  await assert.rejects(run('session','wrong'),err=>JSON.parse(err.stdout).receiverReady===false);
  selection.pop();
  await assert.rejects(run('session','test'),/exactly one/);
  assert.ok(calls.every(([url])=>['/api/mcp/status','/api/figma-exec','/api/figma-export'].includes(url)));
});
