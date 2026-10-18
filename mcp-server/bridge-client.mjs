export class BridgeClient {
  constructor(baseUrl = process.env.FIGTOBLOX_BRIDGE_URL || "http://127.0.0.1:8790") {
    const url = new URL(baseUrl);
    if (url.protocol !== "http:" || !["localhost", "127.0.0.1"].includes(url.hostname) || url.username || url.password) {
      throw new Error("FIGTOBLOX_BRIDGE_URL must be a local HTTP URL.");
    }
    url.hostname = "127.0.0.1";
    this.baseUrl = url.origin;
  }

  async request(route, body, timeoutMs = 15000) {
    let response;
    try {
      response = await fetch(this.baseUrl + route, {
        method: body === undefined ? "GET" : "POST",
        headers: body === undefined ? {} : {"Content-Type": "application/json"},
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs),
      });
    } catch (error) {
      throw new Error(`Local Bridge unavailable or timed out (${this.baseUrl}). Run node bridge-local/server.mjs. ${error.message}`);
    }
    const value = await response.json();
    if (!response.ok || value.ok === false) throw new Error(value.error || `Bridge HTTP ${response.status}`);
    return value;
  }

  async execute(code, documentKey, timeoutMs = 15000, sessionId) {
    const guard = documentKey === undefined ? "" : `
      const actualDocument = figma.fileKey || figma.root.name;
      const localId=figma.root.getPluginData?.('figtoblox_document_id');
      if (![figma.fileKey,figma.root.name,localId?'local:'+localId:null].includes(${JSON.stringify(documentKey)})) throw new Error('Figma document mismatch: ' + actualDocument);
    `;
    const response = await this.request("/api/figma-exec", {code: guard + "\n" + code, documentKey, sessionId, timeoutMs}, timeoutMs + 3000);
    if (response.result?.ok === false) throw new Error(response.result.error || "Figma operation failed");
    return response.result;
  }

  async readyReceiver(receiverId) {
    const status = await this.request("/api/mcp/status");
    const receiver = status.receivers.find(receiver => receiver.receiverId === receiverId);
    if (!receiver?.ready) throw new Error("Studio receiver is not ready. Open FigtoBlox in Studio Edit mode; enable Live Sync and Auto-Sync, then inspect status for receiverId.");
    return receiver;
  }

  async exportNode(options, documentKey, timeoutMs = 60000, sessionId) {
    const response = await this.request("/api/figma-export", {options, documentKey, sessionId, timeoutMs}, timeoutMs + 3000);
    if (response.result?.ok === false) throw new Error(response.result.error || "Figma export failed");
    return response.result;
  }
}
