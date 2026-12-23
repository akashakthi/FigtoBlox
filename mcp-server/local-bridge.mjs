import {spawn} from "node:child_process";
import {fileURLToPath} from "node:url";
import {setTimeout as sleep} from "node:timers/promises";

const script = fileURLToPath(new URL("../bridge-local/server.mjs", import.meta.url));

// Only a refused connection proves we may start the local service.
// A slow or unrelated listener belongs to someone else.
async function available(url) {
  try {
    // A pooled socket can outlive a stopped bridge and hide connection refusal.
    const response = await fetch(url + "/api/mcp/status", {
      headers: {connection: "close"}, redirect: "error", signal: AbortSignal.timeout(1800)
    });
    if (!response.ok || (await response.json()).service !== "figtoblox-bridge-local")
      throw Error("Unexpected service");
    return true;
  } catch (error) {
    if (error.cause?.code === "ECONNREFUSED") return false;
    throw Error("Bridge port is occupied or unresponsive. Check " + url + " before restarting.");
  }
}

export function localStarter({port=8790, launch=startChild}={}) {
  const url = "http://127.0.0.1:" + port;
  let pending;
  async function ensure() {
    if (await available(url)) return;
    const child = launch(port);
    let failed;
    child.once("error", error => { failed=error; });
    // A second client may win the bind race. Accept only a verified service.
    for (let n=0; n<40; n++) {
      await sleep(125);
      if (await available(url)) return;
      if (failed || child.exitCode !== null) break;
    }
    throw Error("Could not start FigtoBlox Bridge. Check bridge-local dependencies and run node bridge-local/server.mjs for diagnostics.");
  }
  return () => pending ??= ensure().finally(() => { pending=undefined; });
}

export function startChild(port, env=process.env) {
  // Keep the bridge available to Figma and Studio when the AI client closes.
  const child = spawn(process.execPath, [script], {
    cwd: fileURLToPath(new URL("../bridge-local/", import.meta.url)),
    env: {...env, PORT:String(port)}, detached:true, windowsHide:true, stdio:"ignore"
  });
  child.unref();
  return child;
}
