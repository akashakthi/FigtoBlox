// Optional visual smoke test with Playwright and Edge. Only opens the local build.
const assert=require('node:assert/strict');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {createRequire}=require('node:module');
const deps=process.env.FTB_NODE_MODULES||path.join(process.env.USERPROFILE||process.cwd(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules');
const {chromium}=createRequire(path.join(deps,'_resolver.cjs'))('playwright');
const out=path.resolve(__dirname,'../../output');
(async()=>{
 const browser=await chromium.launch({headless:true,channel:'msedge'});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:760}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(pathToFileURL(path.join(out,'figtoblox-starter/preview.html')).href);
  const ids=await page.locator('#jump option').evaluateAll(nodes=>nodes.map(n=>n.value));
  assert.equal(ids.length,114,errors.join(','));
  const defects=[];
  for(const id of ids){
    const issues=await page.evaluate(id=>{
      history.replaceState({},'', '#'+id);show();
      return Array.from(document.querySelectorAll('.layer')).filter(n=>n.innerText&&(n.scrollHeight>n.offsetHeight+1||n.scrollWidth>n.offsetWidth+1)).map(n=>[n.innerText,n.scrollHeight,n.offsetHeight]);
    },id);
    if(issues.length)defects.push([id,issues]);
    if(['00','01','08','compare','success','locked','rejected','hi2','hi1','hi4','depth','hud','daily','settings0','character','shop','map','victory','reward','confirmBuy','upgrade'].includes(id))await page.locator('#canvas').screenshot({path:path.join(out,'kit-'+id+'.png')});
  }
  const click=async (label,id)=>{
    await page.locator('#canvas').getByText(label,{exact:true}).first().click({timeout:3000});
    await page.waitForFunction(id=>document.getElementById('jump').value===id,id,{timeout:2500});
  };
  await page.getByText('Try inventory').click();
  await click('Select Reef Blade','compare');
  await click('Lv. 12','locked');await click('Back to Reef Blade','compare');
  await click('Equip','pending');await click('Cancel','compare');
  await click('Equip','pending');await click('Reject','rejected');
  await click('Back to Reef Blade','compare');
  await click('Equip','pending');await click('Accept','success');
  await page.locator('[data-name="Continue hotspot"]').click();
  await click('Character','character');await click('Bag','browse');
  for(const label of ['Armor','Charms','Weapons']){
    await click(label,label.toLowerCase());await click('All','compare');
  }
  await page.locator('[data-name=Close_button_close]').click();await click('Bag','browse');
  const home=async()=>{await page.locator('[data-name=Back_button]').click()};
  await page.locator('[data-name=Close_button_close]').click();
  await click('Character','character');await click('Upgrade','upgrade');
  await click('Enhance','confirmUpgrade');await click('Cancel','upgrade');
  await click('Try shortage','short');await click('Shop','shop');
  await click('Buy','confirmBuy');await click('Buy','bought');await click('Back to shop','shop');
  await page.locator('#canvas').getByText('Buy',{exact:true}).last().click();await click('Back to shop','shop');
  await home();await click('Daily','daily');await click('Claim','reward');await click('Continue','claimed');
  assert.equal(await page.locator('#canvas a').getByText('Claimed').count(),0);
  await home();await click('Fight!','victory');await click('Home','hud');
  await click('Settings','settings0');await click('Low','settings2');await click('Done','hud');
  await click('Upgrade','upgrade');await click('Enhance','confirmUpgrade');
  await click('Enhance','upgraded');await click('Home','hud');
  await page.goto(pathToFileURL(path.join(out,'figtoblox-starter/equipment.html')).href);
  const measures=[];
  for(const [width,height] of [[1366,768],[1920,1080],[2560,1080],[667,375],[844,390],[932,430],[390,844],[1024,768]]){
    await page.setViewportSize({width,height});
    const sample=await page.evaluate(()=>{
      const rects=Array.from(document.querySelectorAll('main button,header button'),n=>n.getBoundingClientRect());
      const grid=document.querySelector('#grid');
      const first=rects[1],next=rects[2];
      return [Math.floor(Math.min(...rects.flatMap(r=>[r.width,r.height]))),Math.round(next.left-first.right),
        document.body.scrollWidth<=innerWidth+1&&document.body.scrollHeight<=innerHeight+1&&rects.at(-1).bottom<=innerHeight,
        grid.scrollWidth<=grid.clientWidth+1,grid.scrollHeight>grid.clientHeight];
    });
    measures.push([width,...sample]);
    assert.ok(sample[0]>=44&&sample[1]>=8&&sample[2]&&sample[3],JSON.stringify(measures));
  }
  console.log('Input test [width, target, gap, fits, grid fits, scroll]',JSON.stringify(measures));
  await page.setViewportSize({width:844,height:390});
  await page.keyboard.press('ArrowRight');await page.keyboard.press('Enter');
  const dialog=page.locator('dialog');
  await dialog.waitFor();await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Sun Bow');
  await page.getByRole('button',{name:'Watch Flag'}).click();
  const scroll=await page.locator('#grid').evaluate(g=>g.scrollTop);assert.ok(scroll>0);
  await page.keyboard.press('e');await page.getByText('Cancel',{exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  assert.equal(await page.evaluate(()=>document.activeElement.id),'equip');
  assert.equal(await page.locator('#grid').evaluate(g=>g.scrollTop),scroll);
  await page.getByRole('button',{name:'Reef Blade'}).click();
  await page.keyboard.press('e');await page.getByText('Reject',{exact:true}).click();
  await page.getByText('Retry',{exact:true}).click();
  await page.getByText('Accept',{exact:true}).click();await page.getByText('Continue',{exact:true}).click();
  await dialog.waitFor({state:'hidden'});
  assert.equal(await page.locator('#current').textContent(),'Using Reef Blade');
  assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('aria-label')),'Reef Blade');
  await page.evaluate(()=>{window.pad={buttons:Array.from({length:16},()=>({pressed:false}))};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[window.pad]});window.pad.buttons[15].pressed=true});
  await page.waitForFunction(()=>document.body.dataset.input==='controller'&&document.activeElement.getAttribute('aria-label')==='Sun Bow');
  await page.evaluate(()=>window.pad.buttons[15].pressed=false);
  await page.locator('#grid button').first().click();
  assert.equal(await page.locator('body').getAttribute('data-input'),'mouse');
  await page.keyboard.press('ArrowRight');
  assert.equal(await page.locator('body').getAttribute('data-input'),'keyboard');
  const phone=await browser.newPage({viewport:{width:667,height:375},hasTouch:true,reducedMotion:'reduce'});
  await phone.goto(page.url());await phone.getByRole('button',{name:'Reef Blade'}).tap();
  assert.equal(await phone.locator('body').getAttribute('data-input'),'touch');
  await phone.tap('#equip');await phone.getByText('Cancel',{exact:true}).tap();
  assert.equal(await phone.locator('dialog').isVisible(),false);
  await phone.keyboard.press('ArrowRight');
  assert.equal(await phone.locator('body').getAttribute('data-input'),'keyboard');
  await phone.close();
  assert.deepEqual(errors,[]);
  if(defects.length)console.log(JSON.stringify(defects).slice(0,1200));
  assert.equal(defects.length,0);
  console.log('PASS: 114 boards, no text overflows, lock, reject, retry, accept, return, filters, close and reopen.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
