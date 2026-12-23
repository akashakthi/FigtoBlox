import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';

const source = name => fs.readFileSync(new URL(name,import.meta.url),'utf8');
const ctx = vm.createContext({});
const load = name => vm.runInContext(source(name),ctx,{filename:name});
load('layout.js');

test('all full pages match the roadmap and compact layout in order', () => {
  const compact = ctx.planLayout('compact'), full = ctx.planLayout('full');
  const rows = source('../../docs/FIGTOBLOX_UI_MASTER_PLAN.md').split('| Pages | Required material')[1].split('### Minimum')[0];
  const names = rows.split('\n').filter(line => /^\| .*?\d\d - /.test(line)).flatMap(line => line.split('|')[1].trim().split(' · '));
  assert.equal(names.length,10);
  assert.deepEqual(Array.from(full.pages,p=>p.name),names);
  assert.equal(compact.pages.length,1);
  assert.deepEqual(Array.from(compact.pages[0].sections,s=>s.name),names);
  assert.equal(new Set(full.topics.map(t=>t.id)).size,33);
  for(const id of ['20','21','22','23','24'])assert.equal(ctx.pageFor(id),names[6]);
  assert.equal(ctx.pageFor('30'),names[7]);
  assert.throws(()=>ctx.planLayout('unknown'));
});

load('design.js');
test('cover metadata, navigation, device badges and review lifecycle',()=>{
  const meta={owner:'Designer',version:'v1',date:'2026-12-23',status:'Draft'};
  const cover=ctx.cover(meta),start=ctx.contentsBoard('full');
  const text=cover.nodes.map(n=>n.text).join(' ');
  for(const field of [...Object.values(meta),'Desktop','Mobile','Tablet','Console'])assert.ok(text.includes(field));
  assert.equal(start.nodes.filter(n=>n.name==='Definition').length,5);
  for(const id of ['01','hud'])assert.ok(cover.nodes.some(n=>n.link===id));
  const known=new Set([...ctx.planLayout('full').topics.map(t=>t.id),'browse','hud']);
  for(const n of start.nodes.filter(n=>n.link)) assert.ok(known.has(n.link));
});

for(const name of ['depth.js','devices.js','content.js','inventory.js','routes.js','skin.js','screens.js','figma.js'])load(name);
const boards = mode => ctx.compose(mode,ctx.defaults()).topics.flatMap(t=>t.boards);
test('every link and hotspot resolves locally in both modes',()=>{
  for(const mode of ['compact','full']){
    const scenes=boards(mode), ids=new Set(scenes.map(b=>b.id));
    assert.equal(ids.size,114);
    for(const b of scenes)for(const n of b.nodes) {
      if(n.to)assert.notEqual(n.to,b.id,'Figma cannot navigate a frame to itself');
      if(n.link||n.to)assert.ok(ids.has(n.link||n.to),b.id+' / '+n.name);
      if(n.image)assert.ok(fs.statSync(new URL('art/'+n.image+'.png',import.meta.url)).size>3000);
      assert.ok(n.x>=0 && n.y>=0 && n.x+n.w<=(b.width||1440) && n.y+n.h<=(b.height||900),b.id+' / '+n.name);
    }
  }
});

test('editable planning, decision, state and handoff boards remain connected',()=>{
  const byId=new Map(boards('full').map(b=>[b.id,b]));
  for(const id of ['02','03','04','05','06','07','08','31','44']){
    const b=byId.get(id);
    assert.ok(b.nodes.filter(n=>n.text).length>6,id);
    assert.ok(b.nodes.some(n=>n.link==='01'));
  }
  assert.equal(byId.get('08').nodes.filter(n=>n.image).length,3);
  assert.ok(byId.get('44').nodes.some(n=>n.text&&n.text.includes('Bag reference')));
  assert.ok(byId.get('40').nodes.some(n=>n.link==='sample'));
  assert.equal(byId.get('sample').name,'Inventory_panel');
  assert.ok(!byId.get('sample').nodes.some(n=>n.to));
});

test('all same-page prototype states can be reached from HUD and return to HUD',()=>{
  const frames=ctx.compose('full',ctx.defaults()).topics.find(t=>t.id==='30').boards.slice(1);
  const graph=new Map(frames.map(b=>[b.id,new Set(b.nodes.map(n=>n.to).filter(Boolean))]));
  function walk(start){
    const found=new Set([start]);
    for(const id of found)for(const next of graph.get(id))found.add(next);
    return found;
  }
  assert.equal(walk('hud').size,graph.size);
  for(const id of graph.keys())assert.ok(walk(id).has('hud'),id);
  assert.ok(!graph.get('claimed').has('reward'));
  assert.deepEqual([...graph.get('pending')].sort(),['compare','rejected','success']);
  for(const key of ['locked','rejected'])assert.ok(graph.get(key).has('compare'));
  assert.ok(graph.get('returned').has('character'));
});

// Minimal Figma API double. Each fresh workspace receives disjoint node IDs.
function workspace(prefix) {
  let counter=0,thumbnail=null,variables=[];
  const node=type=>({
    type,id:prefix+':'+(++counter),name:type,children:[],data:{},reactions:[],flowStartingPoints:[],
    resize(w,h){this.width=w;this.height=h},resizeWithoutConstraints(w,h){this.resize(w,h)},
    appendChild(child){if(child.parent)child.remove();this.children.push(child);child.parent=this;child.removed=false},
    remove(){this.removed=true;if(this.parent)this.parent.children=this.parent.children.filter(c=>c!==this)},
    getPluginData(k){return this.data[k]||''},setPluginData(k,v){this.data[k]=v},
    async setReactionsAsync(r){this.reactions=r},
    createInstance(){return Object.assign(node('INSTANCE'),{getMainComponentAsync:async()=>this})}
  });
  const root=node('DOCUMENT'),createPage=()=>{const p=node('PAGE');root.appendChild(p);return p};
  const api={root,createPage,currentPage:createPage(),viewport:{scrollAndZoomIntoView(){}},
    async loadAllPagesAsync(){},async setCurrentPageAsync(p){this.currentPage=p},
    async listAvailableFontsAsync(){return []},async loadFontAsync(){},
    createImage:hash=>({hash}),base64Decode:x=>x,getImageByHash:x=>x,
    async setFileThumbnailNodeAsync(n){thumbnail=n},getFileThumbnailNode(){return thumbnail},
    variables:{
      createVariableCollection(){return node('COLLECTION')},
      createVariable(name){const v=Object.assign(node('VARIABLE'),{name,setValueForMode(){}});variables.push(v);return v},
      setBoundVariableForPaint:(p,prop,v)=>({...p,boundVariables:{[prop]:{id:v.id}}}),
      async getLocalVariablesAsync(){return variables.filter(v=>!v.removed)}
    }};
  for(const kind of ['Frame','Component','Text','Vector','Section','Rectangle']){
    api['create'+kind]=()=>{const n=node(kind.toUpperCase());api.currentPage.appendChild(n);return n};
  }
  return api;
}
const art={menu:'icons',items:'atlas',key:'scene',a:'first',b:'second',c:'third'};
for(const mode of ['compact','full']){
  test(mode+' builds and validates in fresh ID spaces, rejects stale links and nonempty files', async()=>{
    const original=workspace('source'), fresh=workspace('copy');
    for(const f of [original,fresh]){
      const result=await ctx.createKit(f,mode,art);
      assert.equal(result.boards,114);
      const report=await ctx.checkKit(f);
      assert.deepEqual(Array.from(report.issues),[]);
      await assert.rejects(ctx.createKit(f,mode,art),/empty/);
    }
    const cover=fresh.getFileThumbnailNode();
    cover.children.find(n=>n.hyperlink).hyperlink.value=original.getFileThumbnailNode().id;
    cover.children.find(n=>n.type==='TEXT').hasMissingFont=true;
    cover.children.find(n=>n.type==='COMPONENT').remote=true;
    const report=await ctx.checkKit(fresh);
    for(const fragment of ['Link','Missing font','Component link'])assert.ok(report.issues.some(s=>s.includes(fragment)));
  });
  test(mode+' restores a blank draft if loading a later page or setting the thumbnail fails',async()=>{
    const f=workspace('rollback');
    f.setFileThumbnailNodeAsync=async()=>{throw Error('thumbnail failed')};
    await assert.rejects(ctx.createKit(f,mode,art),/thumbnail failed/);
    assert.equal(f.root.children.length,1);
    assert.equal(f.currentPage.children.length,0);
    assert.equal((await f.variables.getLocalVariablesAsync()).length,0);
  });
}

load('system.js');load('atomic.js');load('library.js');
test('all City Watch aliases resolve and text contrasts against light and dark surfaces',()=>{
  const data=vm.runInContext('({cwPalette,cwRoles,cwSpacing})',ctx);
  const order=new Set(Object.keys(data.cwPalette));
  for(const [role,target] of Object.entries(data.cwRoles)){
    assert.ok(order.has(target),target);
    order.add(role);
    assert.match(ctx.cwColor(role),/^#[0-9A-F]{6}$/);
  }
  assert.equal(order.size+Object.keys(data.cwSpacing).length,37);
  const luma=role=>ctx.cwColor(role).slice(1).match(/../g).reduce((sum,hex,i)=>{
    const c=parseInt(hex,16)/255;
    return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  },0);
  for(const [light,dark] of [['button/face','text/primary'],['surface/sheet','surface/rail'],['surface/sheet','stat/loss'],['surface/sheet','stat/gain'],['action/disabled','text/primary']]){
    assert.ok((luma(light)+.05)/(luma(dark)+.05)>=4.5,dark);
  }
  const names=ctx.inventory('sample').nodes.map(n=>n.name);
  assert.equal(new Set(names).size,names.length);
  for(const name of names)assert.match(name,/^[A-Z][A-Za-z0-9]*(_button(_close)?|_img)?$/);
});

for(const mode of ['compact','full']){
  test(mode+' modal destinations, cancel behavior and shared IDs survive a different plugin namespace',async()=>{
    const f=workspace(mode);
    const all=n=>n.children.flatMap(c=>[c,...all(c)]);
    await ctx.createKit(f,mode,art);
    for(const n of [f.root,...all(f.root)]){
      n.findAll=fn=>all(n).filter(fn);
      n.setSharedPluginData=(ns,key,v)=>{n.data[ns+key]=v};
      n.getSharedPluginData=(ns,key)=>n.data[ns+key];
    }
    assert.equal(await ctx.cwEnhance(f),5);
    await ctx.cwShare(f);
    for(const n of [f.root,...all(f.root)])n.getPluginData=()=>'';
    const buy=all(f.root).find(n=>ctx.kitValue(n,'ftbBoard')==='confirmBuy');
    assert.equal(buy.children.find(n=>n.name==='Cancel_button').reactions[0].actions[0].transition.type,'DISSOLVE');
    assert.equal(buy.children.find(n=>n.name==='Dim').effects[0].type,'BACKGROUND_BLUR');
    assert.equal(all(f.root).filter(n=>n.reactions.some(r=>r.actions.some(a=>a.navigation==='OVERLAY'))).length,5);
    assert.deepEqual(Array.from((await ctx.checkKit(f)).issues),[]);
    await assert.rejects(ctx.createKit(f,mode,art),/empty/);
  });
}
test('extension errors undo the system before restoring the original draft',async()=>{
  const f=workspace('failed');let events=[];
  await assert.rejects(ctx.createKit(f,'full',art,async register=>{
    register(()=>events.push('tokens'));register(()=>events.push('patterns'));throw Error('Failed extension');
  }),/Failed extension/);
  assert.deepEqual(events,['patterns','tokens']);
  assert.equal(f.root.children.length,1);
  assert.equal(f.currentPage.children.length,0);
  assert.equal(ctx.kitValue(f.root,'ftbStarter'),'');
});

test('no board overlap, orphan page or cross-page prototype edge in either layout',()=>{
  for(const mode of ['full','compact']){
    const plan=ctx.compose(mode,ctx.defaults());
    const parents=new Map();
    for(const page of plan.pages)for(const section of page.sections){
      const {placements,width,height}=ctx.arrange(section);
      assert.ok(placements.length>0);
      const occupied=[];
      for(const {board:b,x,y} of placements){
        const right=x+(b.width||1440), bottom=y+(b.height||900);
        assert.ok(right<=width&&bottom<=height,b.id);
        for(const box of occupied)assert.ok(x>=box.right||y>=box.bottom||right<=box.x||bottom<=box.y,b.id+' overlaps '+box.id);
        occupied.push({x,y,right,bottom,id:b.id});
        parents.set(b.id,page.name);
      }
    }
    for(const t of plan.topics)for(const b of t.boards)for(const n of b.nodes){
      if(n.to)assert.equal(parents.get(b.id),parents.get(n.to),b.id);
    }
  }
});

test('menu sprite sheet, selected settings and inventory lock stay independent of wireframes',()=>{
  const byId=new Map(boards('full').map(b=>[b.id,b.nodes]));
  for(const id of ['hud','daily','shop','victory','locked']){
    const icons=byId.get(id).filter(n=>n.image==='menu');
    assert.ok(icons.length,id);
    assert.ok(icons.every(n=>n.tile>=0&&n.tile<12),id);
  }
  assert.ok(!byId.get('lo0').some(n=>n.image==='menu'));
  const settings=byId.get('settings0');
  assert.equal(settings.find(n=>n.text==='Low').to,'settings2');
  assert.ok(!settings.find(n=>n.text==='High').to);
  assert.deepEqual(Array.from(byId.get('daily').filter(n=>n.to==='reward'),n=>n.text),['Claim']);
});

test('all 32 interactive scenes have editable, inert designs in 06',()=>{
  for(const mode of ['compact','full']){
    const plan=ctx.compose(mode,ctx.defaults());
    const game=plan.topics.find(t=>t.id==='30').boards.slice(1);
    const art=plan.topics.filter(t=>t.group===ctx.pageFor('20')).flatMap(t=>t.boards).filter(b=>b.id.startsWith('final-'));
    assert.equal(art.length,32);
    for(const scene of game){
      const mirror=art.find(b=>b.id==='final-'+scene.id);
      assert.ok(mirror&&!mirror.nodes.some(n=>n.to||n.link),scene.id);
      const text=b=>b.nodes.map(n=>n.text).filter(Boolean);
      assert.deepEqual(text(mirror).slice(-text(scene).length),text(scene));
      if(!scene.id.startsWith('settings')&&scene.nodes.some(n=>n.name==='Dim')){
        assert.ok(mirror.nodes.findIndex(n=>n.name==='Dim')>4);
        assert.ok(mirror.nodes.some(n=>n.name==='Back_button'));
      }
    }
  }
});
test('a missing exit fade fails validation',async()=>{
  const f=workspace('fade');
  await ctx.createKit(f,'full',art);
  const scene=f.root.children.flatMap(n=>n.children).find(n=>ctx.kitValue(n,'ftbBoard')==='reward');
  const action=scene.children.find(n=>n.reactions.length).reactions[0].actions[0];
  assert.equal(action.transition.type,'DISSOLVE');
  action.transition=null;
  assert.ok((await ctx.checkKit(f)).issues.some(t=>t.includes('Missing dissolve reward')));
});

test('action matrix covers all intents, valid transitions, noninteractive states and contrast',()=>{
  const {intents,states}=vm.runInContext('({intents:actionIntents,states:actionStates})',ctx);
  assert.deepEqual(Array.from(intents),['Primary','Secondary','Success','Danger','Warning','Neutral']);
  assert.deepEqual(Array.from(states),['Default','Hover','Pressed','Focused','Selected','Loading','Disabled']);
  const luma=name=>ctx.cwColor(name).slice(1).match(/../g).reduce((sum,h,i)=>{
    const c=parseInt(h,16)/255;
    return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  },0);
  for(const roles of [...Object.values(vm.runInContext('actionColors',ctx)),['action/disabled','text/muted']]){
    const [dark,light]=roles.map(luma).sort((a,b)=>a-b);
    assert.ok((light+.05)/(dark+.05)>=4.5,roles.join(' '));
  }
  for(const state of states)for(const [,target] of ctx.actionEvents(state))assert.ok(states.includes(target));
  for(const state of ['Loading','Disabled'])assert.equal(ctx.actionEvents(state).length,0);
  assert.equal(ctx.actionEvents('Default').length,2);
  const scenes=boards('full');
  const actions=scenes.flatMap(b=>b.nodes.filter(n=>n.button).map(n=>ctx.actionVariant(n)));
  for(const intent of intents)assert.ok(actions.some(a=>a.startsWith('Intent='+intent+',')));
  assert.equal(ctx.actionVariant({text:'Reject'}),'Intent=Danger, State=Default');
  assert.equal(ctx.actionVariant({text:'Claimed',state:'Disabled'}),'Intent=Primary, State=Disabled');
  for(const b of scenes.filter(b=>b.id.startsWith('settings'))){
    const close=b.nodes.find(n=>n.name==='Back_button');
    assert.equal(ctx.cwFamily(close),'Navigation/Close');
  }
});
