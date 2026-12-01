#!/usr/bin/env node
// Pull the JSON written by scripts/pencil-export-diagram.js out of the HTML
// file Pencil exported, and save it as pretty-printed JSON.
// Usage: node scripts/pencil-extract-json.mjs <export.html> <out.json>
import { readFileSync, writeFileSync } from "node:fs";

const [input, output] = process.argv.slice(2);
const html = readFileSync(input, "utf8");
const text = html
  .slice(html.indexOf("<body"))
  .replace(/<[^>]+>/g, "")
  // The exporter wraps long text at spaces
  .replace(/[ \t]*\n[ \t]*/g, " ")
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&lt;/g, "<")
  .replace(/&gt;/g, ">")
  .replace(/&nbsp;/g, " ")
  .replace(/&amp;/g, "&")
  .trim();
const data = JSON.parse(
  text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1),
);
writeFileSync(output, `${JSON.stringify(data)}\n`);
console.log(`[pencil-extract-json] ${data.items.length} items -> ${output}`);
