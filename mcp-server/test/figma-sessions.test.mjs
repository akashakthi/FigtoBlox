import {test}from'node:test';import assert from'node:assert/strict';import{FigmaSessions}from'../../bridge-local/figma-sessions.mjs';
test('offline Figma sessions expire and late replies cannot complete newer work',()=>{
 let clock=0;const sessions=new FigmaSessions({now:()=>clock,ttlMs:100});const a={sessionId:'fs_a_session_fixture_1',documentKey:'local:a',fileName:'A'};
 sessions.register(a);const target=sessions.target('A');sessions.enqueue(target,{reqId:'old',code:'old'});sessions.poll(a.sessionId);
 assert.equal(sessions.expire(a.sessionId,'old').dispatched,true);
 sessions.enqueue(target,{reqId:'new',code:'new'});assert.throws(()=>sessions.complete('old',a.sessionId),/unknown/);assert.equal(sessions.pending(a.sessionId).reqId,'new');
 sessions.complete('new',a.sessionId);clock=101;assert.equal(sessions.list().length,0);assert.throws(()=>sessions.target('local:a',a.sessionId),/not_connected/);
});
