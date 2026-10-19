// One queue per exporter session. Document names are aliases, never a broadcast target.
export class FigmaSessions {
  constructor({now=Date.now,ttlMs=120000}={}) { this.now=now;this.ttlMs=ttlMs;this.sessions=new Map();this.requests=new Map(); }
  online() {return [...this.sessions.values()].filter(s=>s.enabled!==false&&this.now()-s.lastSeen<this.ttlMs);}
  list() {return this.online().map(({sessionId,documentKey,fileName,lastSeen})=>({sessionId,documentKey,fileName,lastSeen}));}
  register({sessionId,documentKey,fileName}) {
    if(!/^fs_[a-zA-Z0-9_-]{12,100}$/.test(sessionId||'')||typeof documentKey!=='string'||!documentKey||documentKey.length>256||typeof fileName!=='string'||fileName.length>256)throw Object.assign(Error('invalid_figma_session'),{status:400});
    const old=this.sessions.get(sessionId);
    if(old&&old.documentKey!==documentKey)throw Object.assign(Error('figma_session_document_changed'),{status:409});
    const s={sessionId,documentKey,fileName,lastSeen:this.now(),enabled:old?.enabled!==false,connectionRevision:old?.connectionRevision||0};this.sessions.set(sessionId,s);
    // Expired entries have no dispatchable work; avoid unbounded reload history.
    for(const [id,rec]of this.sessions)if(this.now()-rec.lastSeen>this.ttlMs&&!this.requests.has(id))this.sessions.delete(id);
    return s;
  }
  setEnabled(context,enabled,revision) {
    if(typeof enabled!=='boolean'||!Number.isSafeInteger(revision)||revision<1)throw Object.assign(Error('invalid_figma_connection'),{status:400});
    const s=this.register(context);
    if(revision<s.connectionRevision)return s;
    s.enabled=enabled;s.connectionRevision=revision;
    const pending=this.pending(s.sessionId);
    if(!enabled&&pending&&!pending.dispatched){
      this.requests.delete(s.sessionId);clearTimeout(pending.timer);
      pending.resolve?.({ok:false,reqId:pending.reqId,executionMayHaveStarted:false,error:'Figma Bridge is OFF in this plugin panel.'});
    }
    return s;
  }
  target(documentKey,sessionId) {
    const online=this.online();
    let matches=online.filter(s=>(!sessionId||s.sessionId===sessionId)&&(!documentKey||s.documentKey===documentKey||s.fileName===documentKey));
    if(matches.length>1)throw Object.assign(Error('figma_document_ambiguous: use documentKey and sessionId from figtoblox_list_documents'),{status:409});
    if(matches.length===1)return matches[0];
    if([...this.sessions.values()].some(s=>s.enabled===false&&(!sessionId||s.sessionId===sessionId)&&(!documentKey||s.documentKey===documentKey||s.fileName===documentKey)))throw Object.assign(Error('figma_bridge_disabled: turn Bridge ON in the Figma plugin'),{status:409});
    if(sessionId||online.length)throw Object.assign(Error('figma_document_not_connected: open the exporter in the intended file'),{status:404});
    return {sessionId:'legacy',documentKey}; // Compatibility only when no registered panel is online.
  }
  pending(sessionId) {return this.requests.get(sessionId)||null;}
  peek(sessionId) {const r=this.pending(sessionId);if(!r)return null;const {reqId,code,operation,options,documentKey}=r;return {reqId,code,operation,options,documentKey};}
  enqueue(target,request) {
    if(this.requests.has(target.sessionId))throw Object.assign(Error('figma_busy: wait for this document request'),{status:409});
    const record={...request,sessionId:target.sessionId,documentKey:target.documentKey||request.documentKey,dispatched:false};
    this.requests.set(target.sessionId,record);return record;
  }
  poll(sessionId) {
    if(this.sessions.get(sessionId)?.enabled===false)return null;
    const request=this.pending(sessionId);if(!request||request.dispatched)return null;
    request.dispatched=true;
    const {reqId,code,operation,options,documentKey}=request;return {reqId,code,operation,options,documentKey,sessionId};
  }
  complete(reqId,sessionId) {
    if(!reqId)throw Object.assign(Error('figma_request_id_required'),{status:400});
    const entry=[...this.requests.values()].find(r=>r.reqId===reqId);
    if(!entry)throw Object.assign(Error('figma_request_expired_or_unknown'),{status:409});
    if(entry.sessionId!==(sessionId||'legacy'))throw Object.assign(Error('wrong_figma_session'),{status:403});
    this.requests.delete(entry.sessionId);return entry;
  }
  expire(sessionId,reqId) {const entry=this.pending(sessionId);if(entry?.reqId!==reqId)return null;this.requests.delete(sessionId);return entry;}
}
