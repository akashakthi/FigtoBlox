// Actual built plugin panel, mocked local HTTP only. No design edits or uploads.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {createRequire}=require('node:module');
const deps=process.env.FTB_NODE_MODULES||path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules');
const {chromium}=createRequire(path.join(deps,'_resolver.cjs'))('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'msedge'});
 try{
  const page=await browser.newPage({viewport:{width:420,height:640}}),errors=[],requests=[];
  let offline=false,registrationFailure=false,pollFailure=false;
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
   window.savedBridge=false;window.sandboxMessages=[];
   window.addEventListener('message',event=>{
    const msg=event.data?.pluginMessage;if(!msg)return;
    window.sandboxMessages.push(msg);
    if(msg.type==='INIT'){
     window.postMessage({pluginMessage:{type:'DOCUMENT_CONTEXT',documentKey:'local:toggle',sessionId:'fs_toggle_browser_fixture',fileName:'Fixture'}},'*');
     window.postMessage({pluginMessage:{type:'BRIDGE_SETTINGS',enabled:window.savedBridge}},'*');
    }
    if(msg.type==='SET_BRIDGE_ENABLED'){
     window.savedBridge=msg.enabled;
     window.postMessage({pluginMessage:window.failSave?{type:'BRIDGE_SETTING_ERROR',requestId:msg.requestId,error:'Fixture storage failure'}:{type:'BRIDGE_SETTING_SAVED',requestId:msg.requestId,enabled:msg.enabled}},'*');
    }
   });
  });
  await page.route('http://localhost:8790/**',async route=>{
   const endpoint=new URL(route.request().url()).pathname;requests.push(endpoint);
   if(offline&&endpoint==='/api/status')return route.abort();
   if(registrationFailure&&endpoint==='/api/figma/connection'||pollFailure&&endpoint==='/api/figma/poll')return route.fulfill({status:503,json:{ok:false,error:'Fixture unavailable'}});
   await route.fulfill({json:endpoint==='/api/status'?{ok:true,activeStudioCount:1,openCloudConfigured:false}:{ok:true,pendingFigmaExec:null}});
  });
  await page.goto(pathToFileURL(path.resolve(__dirname,'../figma-plugin/dist/ui.html')).href);
  const toggle=page.getByRole('switch',{name:'Koneksi Bridge'});
  await page.waitForFunction(()=>document.getElementById('bridgeToggle').disabled===false);
  assert.equal(await toggle.getAttribute('aria-checked'),'false');
  await page.waitForTimeout(1700);
  assert.ok(!requests.includes('/api/status')&&!requests.includes('/api/figma/poll'));
  assert.equal(await page.locator('#btnSendLive').isDisabled(),true);
  assert.equal(await page.locator('#btnCopyJson').isEnabled(),true);
  assert.equal(await page.locator('#btnExportZip').isDisabled(),true);
  await toggle.click();
  await page.waitForFunction(()=>document.getElementById('bridgeText').textContent.includes('Studio Live'));
  assert.ok(requests.includes('/api/figma/poll'));
  assert.equal(await page.evaluate(()=>window.savedBridge),true);
  assert.equal(await page.locator('#btnSendLive').isEnabled(),true);
  registrationFailure=true;
  await toggle.click();
  await page.waitForFunction(()=>!document.getElementById('bridgeRetry').hidden);
  assert.equal(await toggle.getAttribute('aria-checked'),'false');
  registrationFailure=false;
  const count=requests.filter(p=>p!=='/api/figma/connection').length;
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await page.waitForFunction(()=>document.getElementById('bridgeRetry').hidden,null,{timeout:6000});
  assert.equal(requests.filter(p=>p!=='/api/figma/connection').length,count);
  await page.evaluate(()=>window.postMessage({pluginMessage:{type:'BRIDGE_PAYLOAD_READY',ok:true,blueprint:{},images:{}}},'*'));
  await page.waitForTimeout(80);
  assert.ok(!requests.includes('/api/export'));
  await page.locator('#btnCopyJson').click();
  await page.waitForFunction(()=>window.sandboxMessages.some(m=>m.type==='EXPORT_FOR_JSON'));
  // An unreachable service must not change an enabled toggle back to OFF.
  offline=true;await toggle.click();
  await page.waitForFunction(()=>document.getElementById('bridgeText').textContent.includes('Offline'));
  assert.equal(await toggle.getAttribute('aria-checked'),'true');
  offline=false;
  await page.evaluate(()=>window.postMessage({pluginMessage:{type:'BRIDGE_TICK'}},'*'));
  await page.waitForFunction(()=>document.getElementById('bridgeText').textContent.includes('Studio Live'));
  // A delayed health response after OFF must not restore the connected label or poll work.
  let release,started;
  const held=new Promise(r=>release=r),entered=new Promise(r=>started=r);
  await page.route('http://localhost:8790/api/status',async route=>{started();await held;try{await route.fulfill({json:{ok:true,activeStudioCount:9}});}catch{}});
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await entered;await toggle.click();release();
  await page.waitForTimeout(100);
  assert.equal(await page.locator('#bridgeText').textContent(),'Koneksi dimatikan');
  assert.equal(await toggle.getAttribute('aria-checked'),'false');
  await page.unroute('http://localhost:8790/api/status');
  registrationFailure=true;await toggle.click();
  await page.waitForFunction(()=>document.getElementById('bridgeText').textContent.includes('Offline'));
  assert.equal(await page.locator('#btnSendLive').isDisabled(),true);
  const registrations=requests.filter(p=>p==='/api/figma/connection').length;
  registrationFailure=false;
  // Simulate a bridge that starts after the first registration attempt.
  await page.waitForFunction(()=>document.getElementById('bridgeText').textContent.includes('Studio Live'),null,{timeout:8000});
  assert.ok(requests.filter(p=>p==='/api/figma/connection').length>registrations);
  assert.equal(await page.locator('#bridgeRetry').isVisible(),false);
  await page.evaluate(()=>window.postMessage({pluginMessage:{type:'BRIDGE_SETTINGS',enabled:false}},'*'));
  await page.waitForTimeout(80);
  assert.equal(await toggle.getAttribute('aria-checked'),'true');
  await page.waitForFunction(()=>document.getElementById('bridgeText').textContent.includes('Studio Live'));
  pollFailure=true;await page.evaluate(()=>window.postMessage({pluginMessage:{type:'BRIDGE_TICK'}},'*'));
  await page.waitForFunction(()=>document.getElementById('bridgeText').textContent.includes('Offline'));
  assert.equal(await page.locator('#btnSendLive').isDisabled(),true);
  pollFailure=false;await page.locator('#bridgeReconnect').click();
  await page.waitForFunction(()=>document.getElementById('bridgeText').textContent.includes('Studio Live'));
  await page.evaluate(()=>{window.failSave=true;});await toggle.click();
  await page.waitForFunction(()=>document.getElementById('bridgeSettingStatus').textContent.includes('storage failure'));
  await page.evaluate(()=>{window.failSave=false;document.getElementById('bridgeToggle').click();document.getElementById('bridgeToggle').click();document.getElementById('bridgeToggle').click();});
  await page.waitForFunction(()=>document.getElementById('bridgeText').textContent.includes('Studio Live'));
  await page.evaluate(()=>window.postMessage({pluginMessage:{type:'BRIDGE_SETTING_ERROR',requestId:0,error:'STALE SAVE ERROR'}},'*'));
  await page.waitForTimeout(80);assert.ok(!(await page.locator('#bridgeSettingStatus').textContent()).includes('STALE'));
  const staleGeneration=await page.evaluate(()=>bridgeGeneration);await toggle.click();await toggle.click();
  await page.waitForFunction(()=>document.getElementById('bridgeText').textContent.includes('Studio Live'));
  await page.evaluate(g=>window.postMessage({pluginMessage:{type:'BRIDGE_PAYLOAD_READY',bridgeGeneration:g,ok:true,blueprint:{},images:{}}},'*'),staleGeneration);
  await page.waitForTimeout(80);assert.ok(!requests.includes('/api/export'));
  assert.deepEqual(errors,[]);
  if(process.env.FTB_TOGGLE_SCREENSHOT)await page.screenshot({path:process.env.FTB_TOGGLE_SCREENSHOT});
  console.log('PASS Figma panel: saved OFF, OFF retry, ON recovery/reconnect, registration/poll failures, persistence ACK/error, rapid toggles, stale responses/exports blocked, Copy JSON; no page errors.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
