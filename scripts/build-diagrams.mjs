#!/usr/bin/env node
// Turn the Pencil exports in src/assets/diagrams/ into SVG. Each
// <name>.<layout>.<lang>.json (see scripts/pencil-export-diagram.js) becomes
// src/assets/diagrams/<name>.<layout>.<lang>.svg, cropped to the chart and
// inlined (and themed) by the page. Outputs are committed so CI doesn't need
// Pencil. The downloadable PNGs are exported from Pencil directly.
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "..");
const assetsDir = join(repoRoot, "src", "assets", "diagrams");

// Frame decoration, left out of the inline chart (the page has its own)
const FRAME_ONLY = new Set(["canvas", "title", "subtitle", "watermark"]);
const FONT_STACKS = {
  Inter: "Inter, system-ui, sans-serif",
  "JetBrains Mono": "'JetBrains Mono', ui-monospace, monospace",
};

const escapeXml = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");

function svgElement(item) {
  const [type, cls] = item;
  if (type === "rect") {
    const [, , x, y, w, h, rx, fill, stroke] = item;
    const strokeAttrs = stroke ? ` stroke="${stroke}" stroke-width="1"` : "";
    return `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${strokeAttrs}/>`;
  }
  if (type === "path") {
    const [, , x, y, d, fill] = item;
    return `<path class="${cls}" d="${d}" transform="translate(${x} ${y})" fill="${fill}"/>`;
  }
  const [, , x, y, anchor, font, size, fill, runs] = item;
  // Runs are the separately styled words of one line (e.g. a bold word)
  const content = runs
    .map(([text, weight], i) => {
      const space = i > 0 ? " " : "";
      return `<tspan font-weight="${weight}">${space}${escapeXml(text)}</tspan>`;
    })
    .join("");
  return `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}" dominant-baseline="central" font-family="${FONT_STACKS[font] ?? font}" font-size="${size}" fill="${fill}">${content}</text>`;
}

/** Bounding box of the shapes, lines and arrows (text sits inside them). */
function chartBox(items, margin = 2) {
  let [x1, y1, x2, y2] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [type, , x, y, w, h] of items) {
    if (type === "text") continue;
    // Arrow paths are 10px at most
    const [width, height] = type === "path" ? [10, 10] : [w, h];
    x1 = Math.min(x1, x);
    y1 = Math.min(y1, y);
    x2 = Math.max(x2, x + width);
    y2 = Math.max(y2, y + height);
  }
  return [x1 - margin, y1 - margin, x2 - x1 + 2 * margin, y2 - y1 + 2 * margin];
}

function toSvg(data) {
  const items = data.items.filter(([, cls]) => !FRAME_ONLY.has(cls));
  const lines = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${chartBox(items).join(" ")}">`,
    ...items.map(svgElement),
    "</svg>",
  ];
  return `${lines.join("\n")}\n`;
}

for (const file of readdirSync(assetsDir)) {
  const match = file.match(/^(.+)\.(wide|narrow)\.(\w+)\.json$/);
  if (!match) continue;
  const [, name, layout, lang] = match;
  const data = JSON.parse(readFileSync(join(assetsDir, file), "utf8"));
  const out = join(assetsDir, `${name}.${layout}.${lang}.svg`);
  writeFileSync(out, toSvg(data));
  console.log(`[build-diagrams] ${file} -> ${out}`);
}
