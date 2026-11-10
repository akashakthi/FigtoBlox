/* Browser regression test for the actual built Figma panel; no design or uploads. */
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {createRequire}=require('node:module');
const Motion=require('../shared/motion-core.cjs');
const deps=process.env.FTB_NODE_MODULES||path.join(process.env.USERPROFILE,'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules');
const {chromium}=createRequire(path.join(deps,'_resolver.cjs'))('playwright');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'msedge'});
 try {
  const page=await browser.newPage({viewport:{width:500,height:1000}}),errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.route('http://127.0.0.1:8790/**',route=>route.fulfill({json:{ok:true,connected:true}}));
  await page.route('http://localhost:8790/**',route=>route.fulfill({json:{ok:true,connected:true}}));
  await page.goto(pathToFileURL(path.resolve(__dirname,'../figma-plugin/dist/ui.html')).href);
  const make=(preset)=>({ok:true,blueprint:{canvas:{w:640,h:360},sizingMode:'scale',root:{className:'TextButton',name:'Preview_button',attributes:{FigmaNodeId:'n'},properties:{Size:{w:640,h:360},Position:{x:0,y:0},BackgroundColor3:[30,50,80],BackgroundTransparency:0}},motions:[Motion.normalize({preset},'n')]}});
  await page.evaluate(payload=>window.FigtoBloxPreview.setScene(payload),make('modal'));
  await page.locator('[data-tab="motion"]').click();
  await page.locator('#motionScrub').fill('140');await page.locator('#motionScrub').dispatchEvent('input');
  const alpha=await page.locator('[data-node-id="n"]').evaluate(n=>Number(n.style.opacity));assert.ok(alpha>0&&alpha<1);
  await page.locator('#motionReset').click();assert.equal(await page.locator('[data-node-id="n"]').evaluate(n=>n.style.opacity),'1');
  await page.evaluate(payload=>window.FigtoBloxPreview.setScene(payload),make('buttonScale'));
  await page.locator('#motionEvent').selectOption('hover');await page.locator('#motionPlay').click();await page.waitForTimeout(350);await page.locator('#motionPause').click();
  assert.match(await page.locator('[data-node-id="n"]').evaluate(n=>n.style.transform),/scale\(1\.06\)/);
  const a=await page.evaluate(()=>window.FigtoBloxPreview.getState().elapsed);await page.waitForTimeout(80);assert.equal(await page.evaluate(()=>window.FigtoBloxPreview.getState().elapsed),a);
  await page.locator('#motionReduced').check();assert.match(await page.locator('[data-node-id="n"]').evaluate(n=>n.style.transform),/scale\(1\)/);
  await page.locator('#motionResolution').selectOption('390,844');assert.ok((await page.evaluate(()=>window.FigtoBloxPreview.getState().scale))<1);
  await page.evaluate(payload=>window.FigtoBloxPreview.setScene(payload),{...make('spin'),blueprint:{...make('spin').blueprint,sizingMode:'offset'}});assert.equal(await page.evaluate(()=>window.FigtoBloxPreview.getState().scale),1);
  await page.locator('#motionResolution').selectOption('960,540');
  await page.evaluate(payload=>window.FigtoBloxPreview.setScene(payload),{...make('spin'),blueprint:{...make('spin').blueprint,layoutPolicy:'design'}});assert.equal(await page.locator('[data-node-id="n"]').evaluate(n=>n.clientWidth),640);
  const fluid=make('spin');fluid.blueprint.layoutPolicy='constraints';fluid.blueprint.root.children=[{className:'Frame',name:'Pinned',attributes:{FigmaNodeId:'pin'},properties:{Size:{w:100,h:30},Position:{x:520,y:20},Constraints:{x:'MAX',y:'MIN'}}}];
  await page.evaluate(payload=>window.FigtoBloxPreview.setScene(payload),fluid);assert.equal(await page.locator('[data-node-id="pin"]').evaluate(n=>Number.parseFloat(n.style.left)),840);
  await page.locator('#motionReduced').uncheck();
  await page.evaluate(payload=>window.FigtoBloxPreview.setScene(payload),make('pop'));
  await page.locator('#motionScrub').fill('100');await page.locator('#motionScrub').dispatchEvent('input');
  const popTransform=await page.locator('[data-node-id="n"]').evaluate(n=>n.style.transform);assert.ok(Number(popTransform.match(/scale\(([^)]+)/)[1])>1);
  assert.ok(Number(await page.locator('[data-node-id="n"]').evaluate(n=>n.style.opacity))<=1);
  await page.evaluate(payload=>window.FigtoBloxPreview.setScene(payload),make('buttonScale'));
  await page.locator('#motionRecipePreview').click();assert.equal(await page.evaluate(()=>window.FigtoBloxPreview.getState().motionCount),2);
  await page.locator('#motionEvent').selectOption('hover');await page.locator('#motionPlay').click();await page.waitForTimeout(300);await page.locator('#motionPause').click();
  const buttonTransform=await page.locator('[data-node-id="n"]').evaluate(n=>n.style.transform);assert.match(buttonTransform,/rotate\(-3deg\)/);assert.match(buttonTransform,/scale\(1\.04\)/);
  await page.locator('#motionReduced').check();assert.match(await page.locator('[data-node-id="n"]').evaluate(n=>n.style.transform),/rotate\(0deg\) scale\(1\)/);
  await page.evaluate(()=>window.FigtoBloxPreview.setScene({ok:false,error:'Selection cleared'}));assert.equal(await page.locator('[data-node-id="n"]').count(),0);
  assert.deepEqual(errors,[]);console.log('PASS actual panel: modal scrub/reset, hover, pause, reduced motion, Scale/Offset, Design 1:1, fluid pinned constraints; no page errors.');
 } finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
