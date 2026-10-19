import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

test('sandbox remembers Bridge per file, preserves write order and rejects MCP execution while OFF',async()=>{
 const messages=[],stored=new Map([['figtoblox_bridge_enabled:local:fixture',false]]);
 const figma={showUI(){},on(){},root:{name:'Fixture',getPluginData:()=> 'fixture'},currentPage:{selection:[]},ui:{postMessage:m=>messages.push(m)},clientStorage:{getAsync:async key=>stored.get(key),setAsync:async(key,value)=>{await new Promise(r=>setTimeout(r,value?1:10));stored.set(key,value);}}};
 const context=vm.createContext({figma,__html__:''});
 vm.runInContext(fs.readFileSync(new URL('../../figma-plugin/dist/code.js',import.meta.url),'utf8'),context);
 await figma.ui.onmessage({type:'INIT'});
 assert.equal(messages.find(m=>m.type==='BRIDGE_SETTINGS').enabled,false);
 await figma.ui.onmessage({type:'EXECUTE_FIGMA_CODE',reqId:'blocked',code:'globalThis.didExecute=true;return 1'});
 assert.equal(context.didExecute,undefined);
 assert.match(messages.find(m=>m.reqId==='blocked').error,/Bridge is OFF/);
 await Promise.all([figma.ui.onmessage({type:'SET_BRIDGE_ENABLED',enabled:false}),figma.ui.onmessage({type:'SET_BRIDGE_ENABLED',enabled:true})]);
 assert.equal(stored.get('figtoblox_bridge_enabled:local:fixture'),true);
 await figma.ui.onmessage({type:'EXECUTE_FIGMA_CODE',reqId:'allowed',code:'globalThis.didExecute=true;return 1'});
 assert.equal(context.didExecute,true);
 assert.equal(messages.find(m=>m.reqId==='allowed').ok,true);
});
