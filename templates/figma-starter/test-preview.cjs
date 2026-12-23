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
  assert.deepEqual(errors,[]);
  if(defects.length)console.log(JSON.stringify(defects).slice(0,1200));
  assert.equal(defects.length,0);
  console.log('PASS: 114 boards, no text overflows, lock, reject, retry, accept, return, filters, close and reopen.');
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
