import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcFile = path.join(__dirname, "src", "code.js");
const distDir = path.join(__dirname, "dist");
const distFile = path.join(distDir, "code.js");

fs.mkdirSync(distDir, { recursive: true });
const sharedDir = path.join(__dirname, "..", "shared");
const core = "const FTB_MOTION_PRESETS = " + fs.readFileSync(path.join(sharedDir, "motion-presets.json"), "utf8") + ";\n" + fs.readFileSync(path.join(sharedDir, "motion-core.cjs"), "utf8") + "\n" + fs.readFileSync(path.join(sharedDir,"layout-core.cjs"),"utf8");
const exportPolicy = fs.readFileSync(path.join(sharedDir, "export-policy.cjs"), "utf8");
const fidelity = fs.readFileSync(path.join(__dirname, "src", "fidelity.js"), "utf8");
const panelCore = fs.readFileSync(path.join(__dirname, 'src', 'panel-core.js'), 'utf8');
const sandbox = fs.readFileSync(path.join(__dirname, 'src', 'panel-sandbox.js'), 'utf8');
fs.writeFileSync(distFile, panelCore + "\n" + sandbox + "\n" + core + "\n" + exportPolicy + "\n" + fidelity + "\n" + fs.readFileSync(srcFile, "utf8"));
let html = fs.readFileSync(path.join(__dirname, "ui.html"), "utf8");
html = html.replace("<!-- FTB_MOTION_CORE -->", "<script>\n" + core + "\n</script>");
html = html.replace('<!-- FTB_REVIEW_CORE -->','<script>\n'+fs.readFileSync(path.join(sharedDir,'review-core.cjs'),'utf8')+'\n</script>');
html = html.replace('<!-- FTB_IMAGE_DIFF -->','<script>\n'+fs.readFileSync(path.join(sharedDir,'image-diff.cjs'),'utf8')+'\n</script>');
html = html.replace("<!-- FTB_MOTION_PREVIEW -->", "<script>\n" + fs.readFileSync(path.join(__dirname, "src", "motion-preview.js"), "utf8") + "\n</script>");
html = html.replace("</body>", "<script>" + fs.readFileSync(path.join(__dirname,"src","polish-ui.js"),"utf8") + "</script></body>");
html = html.replace('</body>','<script>'+fs.readFileSync(path.join(__dirname,'src','review-ui.js'),'utf8')+'</script></body>');
const panel = fs.readFileSync(path.join(__dirname, "src", "panel-ui.js"), "utf8");
const exporterVersion = JSON.parse(fs.readFileSync(path.join(__dirname,'package.json'),'utf8')).version;
html = html.replace('</body>', () => '<script>const FTB_EXPORTER_VERSION='+JSON.stringify(exporterVersion)+';\n'+panelCore+'\n'+panel+'</script></body>');
fs.writeFileSync(path.join(distDir, "ui.html"), html);
console.log("[FigtoBlox Figma Plugin] Built dist/code.js successfully.");
