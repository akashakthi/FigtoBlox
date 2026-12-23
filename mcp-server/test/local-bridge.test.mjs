import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import {once} from "node:events";
import {mkdtemp, rm} from "node:fs/promises";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {localStarter, startChild} from "../local-bridge.mjs";

test("local starter coalesces launches, reuses the right service, refuses unrelated listeners", async t=>{
  let calls=0, service="figtoblox-bridge-local";
  const server=http.createServer((req,res)=>res.end(JSON.stringify({service})));
  t.after(()=>server.close());
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  const port=server.address().port;
  const ensure=localStarter({port,launch:p=>{
    calls++;
    server.listen(p,"127.0.0.1");
    return server;
  }});
  await ensure();
  assert.equal(calls,0);
  service="unrelated";
  await assert.rejects(ensure(),/occupied/);
  assert.equal(calls,0);
  service="figtoblox-bridge-local";
  server.closeAllConnections();
  await new Promise(resolve=>server.close(resolve));
  await Promise.all([ensure(),ensure()]);
  await ensure();
  assert.equal(calls,1);
});

test("start and reuse the actual local bridge on an isolated port without uploads", async t => {
  const listener = http.createServer();
  listener.listen(0, "127.0.0.1");
  await once(listener, "listening");
  const port = listener.address().port;
  await new Promise(resolve => listener.close(resolve));
  const dir = await mkdtemp(join(tmpdir(), "ftb-bridge-"));
  const children = [];
  t.after(async () => {
    for (const child of children) {
      if (child.exitCode === null && child.signalCode === null && child.pid) {
        child.ref();
        const stopped = once(child, "exit");
        child.kill();
        await stopped;
      }
    }
    await rm(dir, {recursive:true, force:true, maxRetries:3});
  });
  const ensure = localStarter({port, launch: p => {
    const child = startChild(p, {...process.env,
      ROBLOX_API_KEY:"", ROBLOX_CREATOR_ID:"",
      FIGTOBLOX_DATA_DIR:join(dir,"data"), FIGTOBLOX_CACHE_DIR:join(dir,"cache")});
    children.push(child);
    return child;
  }});
  await ensure();
  await ensure();
  assert.equal(children.length, 1);
  const response = await fetch("http://127.0.0.1:" + port + "/api/mcp/status");
  assert.equal((await response.json()).openCloudConfigured, false);
});
