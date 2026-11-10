import test from 'node:test';
import assert from 'node:assert/strict';
import Review from '../../shared/review-core.cjs';
import Diff from '../../shared/image-diff.cjs';
const node=(id,extra={})=>({name:id,className:'Frame',attributes:{FigmaNodeId:id},properties:{Size:{w:80,h:30},Position:{x:10,y:10}},...extra});
const bp=()=>({canvas:{w:1920,h:1080},sizingMode:'scale',root:node('root',{children:[node('button',{className:'TextButton',properties:{Size:{w:100,h:40},Position:{x:0,y:0},Text:'Buy',TextSize:16}})]})});
test('source review reports structural moves, deletion and changed settings without modifying either blueprint',()=>{
  const before=bp(),after=structuredClone(before);after.root.children[0].properties.Text='Sold';after.root.children.push(node('new'));after.layoutPolicy='design';
  const snapshot=JSON.stringify([before,after]),d=Review.diff(before,after);assert.equal(d.added[0].id,'new');assert.deepEqual(d.changed.find(n=>n.id==='button').fields,['properties']);assert.ok(d.settings.includes('layoutPolicy'));assert.equal(d.manualStudioEdits,'not-inspected');assert.equal(JSON.stringify([before,after]),snapshot);
  after.root.children.shift();assert.equal(Review.diff(before,after).removed[0].id,'button');
});
test('responsive preflight estimates small touch/text and Offset root overflow without claiming reflow',()=>{
  const blueprint=bp(),check=Review.responsive(blueprint,[[390,844]]);assert.equal(check.kind,'geometry-estimate');assert.ok(check.issues.some(i=>i.code==='SMALL_CONTROL'));assert.ok(check.issues.some(i=>i.code==='SMALL_TEXT'));
  blueprint.sizingMode='offset';assert.ok(Review.responsive(blueprint,[[390,844]]).issues.some(i=>i.code==='ROOT_OVERFLOW'));assert.throws(()=>Review.responsive(blueprint,[[0,1]]));
});
test('review rejects duplicate identities and pixel comparison ignores invisible RGB but measures alpha',()=>{
  const blueprint=bp();blueprint.root.children.push(node('button'));assert.throws(()=>Review.diff(null,blueprint),/unique/);
  const image=data=>({width:1,height:1,data});assert.equal(Diff.compare(image([255,0,0,0]),image([0,0,255,0]),0).changedPixels,0);
  assert.equal(Diff.compare(image([255,0,0,255]),image([0,0,255,255]),16).changedPixels,1);
  assert.equal(Diff.compare(image([24,24,24,255]),image([24,24,24,0]),0).changedPixels,0);
  assert.throws(()=>Diff.compare(image([0,0,0,0]),{width:2,height:1,data:new Uint8Array(8)}),/sizes differ/);assert.throws(()=>Diff.compare(image([0,0,0,0]),image([0,0,0,0]),NaN),/Tolerance/);
});
test('image placeholder mapping is not misreported as an artwork design change',()=>{
 const before=bp();const image=before.root.children[0];image.attributes.FTB_ExportDecision='artwork';image.properties.Image='rbxassetid://123';
 const after=structuredClone(before);after.root.children[0].properties.Image='__FIGTOBLOX_IMG_button__';assert.equal(Review.diff(before,after).changed.length,0);
});
