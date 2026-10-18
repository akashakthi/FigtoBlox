import test from 'node:test';
import assert from 'node:assert/strict';
import Layout from '../../shared/layout-core.cjs';
test('Figma constraints preserve fixed margins, center, stretch and proportional size',()=>{
 const cases=[['MIN',20,100,20,100],['MAX',520,100,880,100],['CENTER',270,100,450,100],['STRETCH',20,600,20,960],['SCALE',100,100,156.25,156.25]];
 for(const[rule,left,size,expectedLeft,expectedSize]of cases){for(const anchor of [0,.5,1]){const mapped=Layout.axis(left+size*anchor,size,640,anchor,rule),r=Layout.resolve(mapped,1000);assert.equal(r.size,expectedSize);assert.equal(r.position-anchor*r.size,expectedLeft);const original=Layout.resolve(mapped,640);assert.equal(original.position-anchor*original.size,left);assert.equal(original.size,size);}}
});
test('invalid axis input and unknown constraint cannot produce NaN in preview',()=>{
 assert.throws(()=>Layout.axis(0,100,0,.5,'MIN'),/Invalid/);assert.throws(()=>Layout.axis(0,100,640,.5,'INVALID'),/Unsupported/);
});
