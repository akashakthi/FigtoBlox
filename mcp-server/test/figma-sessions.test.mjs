import {test}from'node:test';import assert from'node:assert/strict';import{FigmaSessions}from'../../bridge-local/figma-sessions.mjs';
test('offline Figma sessions expire and late replies cannot complete newer work',()=>{
 let clock=0;const sessions=new FigmaSessions({now:()=>clock,ttlMs:100});const a={sessionId:'fs_a_session_fixture_1',documentKey:'local:a',fileName:'A'};
 sessions.register(a);const target=sessions.target('A');sessions.enqueue(target,{reqId:'old',code:'old'});sessions.poll(a.sessionId);
 assert.equal(sessions.expire(a.sessionId,'old').dispatched,true);
 sessions.enqueue(target,{reqId:'new',code:'new'});assert.throws(()=>sessions.complete('old',a.sessionId),/unknown/);assert.equal(sessions.pending(a.sessionId).reqId,'new');
 sessions.complete('new',a.sessionId);clock=101;assert.equal(sessions.list().length,0);assert.throws(()=>sessions.target('local:a',a.sessionId),/not_connected/);
});

test('Bridge OFF isolates one file, cancels undispatched work and rejects stale reconnects',()=>{
 const sessions=new FigmaSessions();
 const a={sessionId:'fs_toggle_session_a',documentKey:'local:a',fileName:'A'};
 const b={sessionId:'fs_toggle_session_b',documentKey:'local:b',fileName:'B'};
 sessions.register(a);sessions.register(b);
 let cancelled;const timer=setTimeout(()=>{},10000);
 sessions.enqueue(sessions.target('local:a'),{reqId:'queued',timer,resolve:r=>cancelled=r});
 sessions.setEnabled(a,false,2);
 assert.equal(cancelled.ok,false);assert.equal(cancelled.executionMayHaveStarted,false);
 assert.equal(sessions.pending(a.sessionId),null);assert.equal(sessions.poll(a.sessionId),null);
 assert.deepEqual(sessions.list().map(s=>s.documentKey),['local:b']);
 assert.throws(()=>sessions.target('local:a'),/bridge_disabled/);
 assert.equal(sessions.target('local:b').sessionId,b.sessionId);
 sessions.register(a);assert.equal(sessions.poll(a.sessionId),null);
 sessions.setEnabled(a,true,1);assert.throws(()=>sessions.target('local:a'),/bridge_disabled/);
 sessions.setEnabled(a,true,3);assert.equal(sessions.target('local:a').sessionId,a.sessionId);
 sessions.enqueue(sessions.target('local:a'),{reqId:'running'});sessions.poll(a.sessionId);
 sessions.setEnabled(a,false,4);
 assert.equal(sessions.complete('running',a.sessionId).reqId,'running');
 assert.throws(()=>sessions.setEnabled(a,'false',5),/invalid_figma_connection/);
});
