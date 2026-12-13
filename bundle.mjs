import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = __dirname;
const distDir = path.join(rootDir, "dist");
fs.mkdirSync(distDir, { recursive: true });

// 1. Concatenate all CSS stylesheets in exact order
const cssFiles = [
  "src/styles/tokens.css",
  "src/styles/base.css",
  "src/styles/layout.css",
  "src/styles/components.css",
  "src/styles/print.css",
];
const combinedCss = cssFiles
  .map((rel) => fs.readFileSync(path.join(rootDir, rel), "utf-8"))
  .join("\n");

// 2. Bundle all ES modules into a single browser-ready IIFE using esbuild JS API
const esbuildEntry = path.resolve(rootDir, "../../node_modules/esbuild/lib/main.js");
const esbuild = await import(pathToFileURL(esbuildEntry).href);

const result = await esbuild.build({
  entryPoints: [path.join(rootDir, "src/main.js")],
  bundle: true,
  format: "iife",
  platform: "browser",
  minify: true,
  write: false,
});

const jsOut = result.outputFiles[0].text;
const safeJs = jsOut.replace(/<\/script>/gi, "<\\/script>");

// 3. Emit single self-contained dist/index.html
const html = `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="description" content="Hệ thống Quản Lý Bán Hàng, Tồn kho và Công nợ" />
  <title>Quản Lý Bán Hàng</title>
  <style>${combinedCss}</style>
</head>
<body>
  <div id="app"></div>
  <div id="print-area" aria-hidden="true"></div>
  <div id="toast-container" class="toast-container" aria-live="polite" aria-atomic="true"></div>
  <script>${safeJs}</script>
</body>
</html>
`;

const outPath = path.join(distDir, "index.html");
fs.writeFileSync(outPath, html, "utf-8");
console.log(
  `Bundled single-file app: ${outPath} (${(Buffer.byteLength(html, "utf-8") / 1024).toFixed(1)} KB)`
);
