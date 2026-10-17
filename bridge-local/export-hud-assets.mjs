// Exports TR/Toony/Icon/Home, TR/Toony/Icon/Track, and the full HUD blueprint from Figma
// and uploads the icons to Roblox Open Cloud via localhost:8790/api/export.

const EXPORT_SCRIPT = `
await figma.loadAllPagesAsync();
const page = figma.root.children.find(p => p.name === '02 Screens & Responsive QA') || figma.currentPage;
await figma.setCurrentPageAsync(page);
const comps = (await figma.getNodeByIdAsync('27:25832')) || page.findOne(n => n.type === 'SECTION' && n.name === 'TR / Toony Pop Components');
const out = {};
for (const name of ['TR/Toony/Icon/Home', 'TR/Toony/Icon/Track']) {
  const node = comps ? comps.findOne(n => n.name === name) : null;
  if (node) {
    const bytes = await node.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: 3 } });
    out[name] = figma.base64Encode(bytes);
  }
}
return out;
`;

async function run() {
  console.log("Requesting icon PNGs from Figma Desktop via Local Bridge...");
  const execRes = await fetch("http://localhost:8790/api/figma-exec", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ code: EXPORT_SCRIPT, timeoutMs: 12000 }),
  });
  const execData = await execRes.json();
  if (!execData.ok || !execData.result) {
    console.log("Figma plugin not currently open or timed out:", execData);
    return;
  }

  console.log("Got PNGs from Figma:", Object.keys(execData.result));
  const exportRes = await fetch("http://localhost:8790/api/export", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code: "TRHUD1",
      live: true,
      uploadImages: true,
      blueprint: {
        version: 1,
        name: "TR_HUD_ToonyPop_1380x640",
        documentKey: "gkT5hX8kXC0C0XgQ3p0x5G",
        canvas: { width: 1380, height: 640 },
        root: {
          id: "27:26154",
          name: "MainHUD",
          className: "Frame",
          attributes: { FigmaNodeId: "27:26154" },
          properties: {},
          children: [],
        },
      },
      images: {
        "__FIGTOBLOX_IMG_HOME__": {
          name: "TR_Toony_Icon_Home",
          base64: execData.result["TR/Toony/Icon/Home"],
        },
        "__FIGTOBLOX_IMG_TRACK__": {
          name: "TR_Toony_Icon_Track",
          base64: execData.result["TR/Toony/Icon/Track"],
        },
      },
    }),
  });
  const exportData = await exportRes.json();
  console.log("Export & Open Cloud Upload Result:", JSON.stringify(exportData.images, null, 2));
}

run().catch(console.error);
