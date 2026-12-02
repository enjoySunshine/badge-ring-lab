#!/usr/bin/env node
/**
 * render-png.mjs — 把 badge-ring.svg 栅格化为 badge-ring.png。
 *
 * 使用 @resvg/resvg-js（纯 SVG 标准渲染，文字/变换与浏览器一致）：
 *   node scripts/render-png.mjs [scale]   # 默认 scale=2 -> 2560x2000
 *
 * 依赖仅用于本地出图；SVG/HTML 产物本身不依赖任何包，可直接用浏览器打开。
 */

import {readFileSync, writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname, join} from "node:path";
import {Resvg} from "@resvg/resvg-js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const scale = Number(process.argv[2] || 2);

const svg = readFileSync(join(root, "badge-ring.svg"), "utf8");
const resvg = new Resvg(svg, {
  fitTo: {mode: "zoom", value: scale},
  font: {loadSystemFonts: true, defaultFontFamily: "DejaVu Sans"},
  background: "#ffffff",
});

const png = resvg.render().asPng();
const out = join(root, "badge-ring.png");
writeFileSync(out, png);
console.log(`wrote ${out} (${png.length} bytes, zoom x${scale})`);
