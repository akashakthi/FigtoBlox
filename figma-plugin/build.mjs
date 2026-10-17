import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const srcFile = path.join(__dirname, "src", "code.js");
const distDir = path.join(__dirname, "dist");
const distFile = path.join(distDir, "code.js");

fs.mkdirSync(distDir, { recursive: true });
fs.copyFileSync(srcFile, distFile);
console.log("[FigtoBlox Figma Plugin] Built dist/code.js successfully.");
