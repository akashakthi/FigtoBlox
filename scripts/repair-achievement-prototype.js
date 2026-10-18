// Finish reactions on the already-owned frames after inspecting a failed API validation.
const states={};for(const n of figma.currentPage.children){const key=n.getPluginData('ftb_achievement_fixture');if(key)states[key]=n;}
const root=states.default;if(!root||!states.hover||!states.pressed||!states.claimed)throw Error('Owned state fixture incomplete; inspect before retry');
const find=(f,name)=>f.findOne(n=>n.name===name);
function action(destination,type='SMART_ANIMATE',duration=.11,navigation='NAVIGATE'){return {type:'NODE',destinationId:destination.id,navigation,transition:{type,easing:{type:'EASE_OUT'},duration},preserveScrollPosition:true};}
const name='Claim_01_button';
await find(root,name).setReactionsAsync([{trigger:{type:'MOUSE_ENTER',delay:0},actions:[action(states.hover)]},{trigger:{type:'ON_CLICK'},actions:[action(states.claimed)]}]);
await find(states.hover,name).setReactionsAsync([{trigger:{type:'MOUSE_LEAVE',delay:0},actions:[action(root)]},{trigger:{type:'MOUSE_DOWN',delay:0},actions:[action(states.pressed)]},{trigger:{type:'ON_CLICK'},actions:[action(states.claimed)]}]);
await find(states.pressed,name).setReactionsAsync([{trigger:{type:'MOUSE_UP',delay:0},actions:[action(states.claimed)]},{trigger:{type:'MOUSE_LEAVE',delay:0},actions:[action(root)]}]);
await find(states.claimed,'Back_button').setReactionsAsync([{trigger:{type:'ON_CLICK'},actions:[action(root,'DISSOLVE',.1)]}]);
for(const state of Object.values(states)){const list=find(state,'AchievementList_scroll');await find(state,'ScrollNext_button').setReactionsAsync([{trigger:{type:'ON_CLICK'},actions:[action(list.children[6],'SCROLL_ANIMATE',.25,'SCROLL_TO')]}]);}
const scroll=find(root,'AchievementList_scroll'),claims=root.findAll(n=>n.getPluginData('ftb_claim_index')!==''),categories=root.findAll(n=>n.getPluginData('ftb_category')!=='');
const ledger={documentKey:figma.fileKey||figma.root.name,nodeId:root.id,scrollId:scroll.id,claimIds:claims.map(n=>n.id),categoryIds:categories.map(n=>n.id),backId:find(root,'Back_button').id,downId:find(root,'ScrollNext_button').id,states:Object.fromEntries(Object.entries(states).map(([key,node])=>[key,node.id])),canvas:{w:1920,h:1080},rendering:'hybrid reference artwork + native controls/scroll',rowCount:8};
root.setPluginData('ftb_achievement_ledger',JSON.stringify(ledger));figma.currentPage.selection=[root];figma.viewport.scrollAndZoomIntoView([root]);return ledger;
