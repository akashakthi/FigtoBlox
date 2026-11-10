const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {createRequire}=require('node:module');
const deps=process.env.FTB_NODE_MODULES||path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules');
const {chromium}=createRequire(path.join(deps,'_resolver.cjs'))('playwright');
const {PNG}=createRequire(path.resolve(__dirname,'../bridge-local/package.json'))('pngjs');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'msedge'});
 try{
  const page=await browser.newPage({viewport:{width:420,height:740}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>window.addEventListener('message',event=>{if(event.data?.pluginMessage?.type==='INIT'){
   window.postMessage({pluginMessage:{type:'DOCUMENT_CONTEXT',documentKey:'review-fixture',sessionId:'review-fixture'}},'*');
   window.postMessage({pluginMessage:{type:'BRIDGE_SETTINGS',enabled:true}},'*');
  }}));
  await page.route('http://localhost:8790/**',route=>{
   const endpoint=new URL(route.request().url()).pathname;
   const data=endpoint==='/api/status'?{ok:true,activeStudioCount:1}:endpoint==='/api/export/preview'?{ok:true,previous:{rev:3,status:'applied'},diff:{added:[],removed:[{id:'old',name:'Removed card'}],changed:[{id:'b',name:'Buy',fields:['properties']}],settings:['motions']}}:endpoint.includes('/api/mcp/transfers/')?{ok:true,status:'applied'}:{ok:true};
   return route.fulfill({json:data});
  });
  await page.goto(pathToFileURL(path.resolve(__dirname,'../figma-plugin/dist/ui.html')).href);
  await page.waitForFunction(()=>document.getElementById('bridgeText').textContent.includes('Studio Live'));
  const blueprint={canvas:{w:1920,h:1080},documentKey:'review-fixture',sizingMode:'scale',root:{name:'Shop',className:'Frame',attributes:{FigmaNodeId:'r',FTB_ExportDecision:'native'},properties:{Size:{w:1920,h:1080},Position:{x:0,y:0}},children:[{name:'Buy',className:'TextButton',attributes:{FigmaNodeId:'b',FTB_ExportDecision:'native',FTB_SourceOverride:'button'},properties:{Size:{w:100,h:40},Position:{x:10,y:10},Text:'Buy',TextSize:16}}]}};
  await page.evaluate(bp=>window.postMessage({pluginMessage:{type:'SELECTION_PREVIEW',ok:true,blueprint:bp,stats:{rootName:'Shop',canvasW:1920,canvasH:1080,totalNodes:2,imageCount:0,warningCount:0}}},'*'),blueprint);
  await page.locator('[data-tab="review"]').click();await page.waitForFunction(()=>document.getElementById('reviewSummary').textContent.includes('2 native'));
  assert.match(await page.locator('#responsiveList').textContent(),/32 px/);
  assert.equal(await page.locator('.override-sel').nth(1).inputValue(),'button');
  await page.locator('#refreshReview').click();await page.waitForFunction(()=>document.getElementById('changeSummary').textContent.includes('1 changed'));
  assert.match(await page.locator('#changeList').textContent(),/REMOVE Removed card/);
  const png=(width,data)=>{const p=new PNG({width,height:1});p.data.set(data);return PNG.sync.write(p);};
  await page.locator('#compareFigma').setInputFiles({name:'figma.png',mimeType:'image/png',buffer:png(2,[255,0,0,255,0,0,0,255])});
  await page.locator('#compareRoblox').setInputFiles({name:'roblox.png',mimeType:'image/png',buffer:png(2,[0,0,255,255,0,0,0,255])});
  await page.locator('#compareCaptures').click();await page.waitForFunction(()=>document.getElementById('compareResult').textContent.includes('50.00%'));
  assert.equal(await page.locator('#compareHeatmap').evaluate(n=>n.width),2);
  await page.locator('#compareRoblox').setInputFiles({name:'wrong-size.png',mimeType:'image/png',buffer:png(1,[0,0,0,255])});await page.locator('#compareCaptures').click();
  await page.waitForFunction(()=>document.getElementById('compareResult').textContent.includes('sizes differ'));
  await page.evaluate(()=>window.FigtoBloxReviewUI.trackTransfer({transferId:'lt_fixture',seq:1,rev:4}));
  await page.waitForFunction(()=>document.getElementById('liveRevText').textContent.includes('Applied oleh Studio'));
  await page.screenshot({path:path.resolve(__dirname,'../bridge-local/data/export-review-panel.png')});
  assert.deepEqual(errors,[]);console.log('PASS export review panel: decisions/overrides, portrait preflight, source diff, capture heatmap/mismatch, Studio receipt display; simulated HTTP only.');
 }finally{await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
