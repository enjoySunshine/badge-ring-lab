#!/usr/bin/env node
/**
 * build-badge.mjs — 生成「徽章环 8 / 5 / 3」图（badge-ring.svg + badge-ring.html）。
 *
 * 所有几何量均来自用户量好的记录（角度为弧度，记到小数点后四位）：
 *   环内半径 36，外半径 72，圆心 (0,0)；三枚标记点距圆心均为 54（环带正中）。
 *   涂色起止（缝 0.2000 已含在跨度内，按起止涂满，三块首尾相接成整圈）：
 *     8 : 0.0000 -> 3.0416  （深）
 *     5 : 3.0416 -> 5.0176  （中）
 *     3 : 5.0176 -> 6.2832  （浅；6.2832 即一整圈，闭合回 0.0000）
 *   三枚实心标记点使用量到的精确坐标，点旁写出同一组坐标；圆心 (0,0) 放小十字。
 *
 * 角度约定与本仓库 src/arc.js（d3-shape）完全一致：规格角 a 的 0 在正上方，
 * 角度沿屏幕顺时针增大，半径 r 处的点为 (r*sin a, -r*cos a)。
 * 三枚标记点正是各涂色区间中点、半径 54 处的 arc.centroid，与量到的坐标吻合。
 *
 * SVG 内部统一使用量测坐标（数据单位），仅用一个
 *   transform="translate(640 500) scale(4.6)"
 * 映射到 1280x1000 的画布；因此圆点 cx/cy、圆 r、路径端点都是原始量测值。
 *
 * 运行：node scripts/build-badge.mjs
 */

import {writeFileSync} from "node:fs";
import {fileURLToPath} from "node:url";
import {dirname, join} from "node:path";
import d3arc from "../src/arc.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// ---------------------------------------------------------------- 规格常量
const R_IN = 36;
const R_OUT = 72;
const R_MARK = 54;

const A0 = 0.0; // 8 起点 / 整圈闭合处
const A_8_END = 3.0416; // 8 止、5 起
const A_5_END = 5.0176; // 5 止、3 起
const A_TURN = 6.2832; // 3 止（记录的整圈值，四位小数）
const TAU = Math.PI * 2; // 精确整圈，用于末弧闭合，保证没有空角

// 画布与“量测坐标 -> 屏幕像素”映射（仅用于排布标签/引线的视觉位置）。
const W = 1280;
const H = 1000;
const CX = 640;
const CY = 500;
const S = 4.6;

const DOT_R_PX = 7; // 标记点半径（屏幕 px）
const DOT_STROKE_PX = 2.4;
const CIRCLE_STROKE_PX = 1.84;
const CROSS_HALF_PX = 12;
const CROSS_STROKE_PX = 2.4;
const LEADER_STROKE_PX = 1.3;
const LEADER_HALO_PX = 3.6;
const LABEL_FONT_PX = 19;

const FONT = "Arial, 'Helvetica Neue', Helvetica, 'DejaVu Sans', sans-serif";
const INK = "#111827"; // 内/外圆、十字、标记点墨色
const LEADER = "#4b5563"; // 坐标引线颜色
const LABEL_INK = "#1f2937";

// 屏幕像素 -> 量测坐标（SVG 组内坐标）
const toDataX = (px) => (px - CX) / S;
const toDataY = (py) => (py - CY) / S;
const f4 = (n) => String(Number(n.toFixed(4)));
const f2 = (n) => Number(n).toFixed(2);

// 三块徽章：顺序是量完之后沿角度增大方向的先后 8 -> 5 -> 3
// （不是写下的 8 -> 3 -> 5；第二位与第三位已对调，图上保留量好的这一圈）。
const segments = [
  {
    id: "8",
    fill: "#1d3a5f", // 最深
    a0: A0,
    a1Recorded: A_8_END,
    a1: A_8_END,
    dot: [53.9325, -2.6989],
    coord: "(53.9325, -2.6989)",
    // 标签锚点（屏幕 px）与引线折点（屏幕 px，大致在标记点径向外侧）
    labelScreen: {x: 1018, y: 470, anchor: "start"},
    elbowScreen: [1006, 482],
  },
  {
    id: "5",
    fill: "#3f73a6", // 居中
    a0: A_8_END,
    a1Recorded: A_5_END,
    a1: A_5_END,
    dot: [-41.8937, 34.0722],
    coord: "(-41.8937, 34.0722)",
    labelScreen: {x: 300, y: 772, anchor: "end"},
    elbowScreen: [340, 744],
  },
  {
    id: "3",
    fill: "#b8d3ea", // 最浅
    a0: A_5_END,
    a1Recorded: A_TURN,
    a1: TAU, // 记录的 6.2832 即整圈，末弧收在精确的 0 位与 8 起点相接
    dot: [-31.9358, -43.5443],
    coord: "(-31.9358, -43.5443)",
    labelScreen: {x: 366, y: 150, anchor: "end"},
    elbowScreen: [417, 196],
  },
];

// ---------------------------------------------------------------- 弧路径
// 直接使用本仓库 d3-shape 的 arc，保证路径与参考生成方式同一套几何/取整。
const arc = d3arc().innerRadius(R_IN).outerRadius(R_OUT);
for (const seg of segments) {
  arc.startAngle(seg.a0).endAngle(seg.a1);
  seg.d = arc({});
}

// ---------------------------------------------------------------- 标注几何
for (const seg of segments) {
  const [dx, dy] = seg.dot;
  const len = Math.hypot(dx, dy);
  if (Math.abs(len - R_MARK) > 1e-3) {
    throw new Error(`标记 ${seg.id} 到圆心距离 ${len.toFixed(4)} 不等于 ${R_MARK}`);
  }
  const ux = dx / len;
  const uy = dy / len;

  // 引线起点（屏幕）：圆点边缘再留 1.5px（圆点描边约 1.2px）
  const p0Screen = [
    CX + S * dx + (DOT_R_PX + 1.5) * ux,
    CY + S * dy + (DOT_R_PX + 1.5) * uy,
  ];
  const p1Screen = seg.elbowScreen;
  const p2Screen = [seg.labelScreen.x, seg.labelScreen.y];

  // 全部换算回量测坐标，写进同一个缩放组
  seg.leaderPoints = [p0Screen, p1Screen, p2Screen]
    .map(([px, py]) => `${f4(toDataX(px))},${f4(toDataY(py))}`)
    .join(" ");

  seg.labelData = {
    x: f4(toDataX(seg.labelScreen.x)),
    y: f4(toDataY(seg.labelScreen.y)),
    anchor: seg.labelScreen.anchor,
  };
}

// ---------------------------------------------------------------- SVG 组装
const ringPaths = segments
  .map((seg) => `      <path id="badge-${seg.id}" d="${seg.d}" fill="${seg.fill}"/>`)
  .join("\n");

const leaders = segments
  .map((seg) => {
    const halo =
      `      <polyline points="${seg.leaderPoints}" fill="none" stroke="#ffffff" ` +
      `stroke-width="${f4(LEADER_HALO_PX / S)}" stroke-linecap="round" stroke-linejoin="round" opacity="0.95"/>`;
    const line =
      `      <polyline id="leader-${seg.id}" points="${seg.leaderPoints}" fill="none" stroke="${LEADER}" ` +
      `stroke-width="${f4(LEADER_STROKE_PX / S)}" stroke-linecap="round" stroke-linejoin="round"/>`;
    return `${halo}\n${line}`;
  })
  .join("\n");

const dots = segments
  .map((seg) => {
    const [x, y] = seg.dot;
    return (
      `      <circle id="marker-${seg.id}" cx="${x}" cy="${y}" r="${f4(DOT_R_PX / S)}" ` +
      `fill="${INK}" stroke="#ffffff" stroke-width="${f4(DOT_STROKE_PX / S)}"/>`
    );
  })
  .join("\n");

const coordLabels = segments
  .map((seg) => {
    const {x, y, anchor} = seg.labelData;
    return (
      `      <text id="coord-${seg.id}" x="${x}" y="${y}" text-anchor="${anchor}" ` +
      `dominant-baseline="central" font-family="${FONT}" font-size="${f4(LABEL_FONT_PX / S)}" ` +
      `font-weight="500" fill="${LABEL_INK}">${seg.coord}</text>`
    );
  })
  .join("\n");

const crossHalf = f4(CROSS_HALF_PX / S);
const crossStroke = f4(CROSS_STROKE_PX / S);
const circleStroke = f4(CIRCLE_STROKE_PX / S);

const svg = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc">
  <title id="title">徽章环：8（深）、5（中）、3（浅）</title>
  <desc id="desc">内半径 36、外半径 72、圆心 (0,0) 的圆环；三块实色按量到的角度涂满：8 为 0.0000 至 3.0416（深色），5 为 3.0416 至 5.0176（中色），3 为 5.0176 至 6.2832（浅色，闭合回 0）。三枚实心标记点位于半径 54 的环带正中，坐标分别为 (53.9325, -2.6989)、(-41.8937, 34.0722)、(-31.9358, -43.5443)，点旁标注坐标；圆心有小十字。</desc>

  <rect width="${W}" height="${H}" fill="#ffffff"/>

  <!-- 以下所有元素都在量测坐标中：1 单位 = 1 个角度/长度记录单位，经组变换映射到画布 -->
  <g transform="translate(${CX} ${CY}) scale(${S})">
    <!-- 三块涂实色徽章：起止用上面量到的角度，缝已含在跨度内，按起止涂满 -->
${ringPaths}

    <!-- 内圆 r=36、外圆 r=72 -->
    <circle id="inner-circle-r36" r="${R_IN}" fill="none" stroke="${INK}" stroke-width="${circleStroke}"/>
    <circle id="outer-circle-r72" r="${R_OUT}" fill="none" stroke="${INK}" stroke-width="${circleStroke}"/>

    <!-- 圆心小十字，在 (0,0) -->
    <g id="center-cross" stroke="${INK}" stroke-width="${crossStroke}" stroke-linecap="round">
      <line x1="-${crossHalf}" y1="0" x2="${crossHalf}" y2="0"/>
      <line x1="0" y1="-${crossHalf}" x2="0" y2="${crossHalf}"/>
    </g>

    <!-- 坐标引线（白色衬底保证压在实色块上也清楚） -->
    <g id="leaders">
${leaders}
    </g>

    <!-- 三枚实心小点：坐标严格取量到的值（半径 54，环带正中） -->
    <g id="markers">
${dots}
    </g>

    <!-- 点旁坐标标注 -->
    <g id="coordinate-labels" font-family="${FONT}">
${coordLabels}
    </g>
  </g>
</svg>
`;

const html = `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"/>
<meta name="viewport" content="width=device-width, initial-scale=1"/>
<title>徽章环 8 · 5 · 3</title>
<style>
  html, body { margin: 0; padding: 0; background: #ffffff; }
  body { display: flex; align-items: center; justify-content: center; min-height: 100vh; }
  svg { display: block; width: min(100vw, ${W}px); height: auto; }
</style>
</head>
<body>
${svg}
</body>
</html>
`;

writeFileSync(join(ROOT, "badge-ring.svg"), svg, "utf8");
writeFileSync(join(ROOT, "badge-ring.html"), html, "utf8");

// ---------------------------------------------------------------- 自检报告
console.log(`wrote badge-ring.svg (${svg.length} bytes) and badge-ring.html (${html.length} bytes)`);
for (const seg of segments) {
  const aMidRecorded =
    seg.id === "8" ? (A0 + A_8_END) / 2
    : seg.id === "5" ? (A_8_END + A_5_END) / 2
    : (A_5_END + A_TURN) / 2;
  const centroidX = R_MARK * Math.sin(aMidRecorded);
  const centroidY = -R_MARK * Math.cos(aMidRecorded);
  console.log(
    `[${seg.id}] ${seg.a0.toFixed(4)}..${seg.a1Recorded.toFixed(4)} ` +
    `mid=${aMidRecorded.toFixed(4)} centroid@54=(${centroidX.toFixed(4)}, ${centroidY.toFixed(4)}) ` +
    `measured=(${seg.dot[0]}, ${seg.dot[1]})`
  );
  console.log(`      d="${seg.d}"`);
}
