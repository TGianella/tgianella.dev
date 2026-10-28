// Snippet for the Pencil MCP `execute` tool (not a Node script): collects the
// drawable nodes of a Pencil frame as compact JSON, with absolute positions
// and semantic classes. Pencil can only write files through Export, so the
// JSON goes into a temporary text node exported as HTML to OUT. Then:
//   node scripts/pencil-extract-json.mjs OUT \
//     src/assets/diagrams/<name>.<wide|narrow>.<lang>.json
//   pnpm build:diagrams
// and delete the temporary "JSON export" node in Pencil.
// The download/copy PNG is the wide frame exported by Pencil itself:
//   Export([FRAME], "png", "public/downloads", { scale: 2 })
// renamed to public/downloads/<name>-<lang>.png.
// FRAME ids for the commit flowchart: wide bi8Au (EN) / Qq5jR (FR),
// narrow iObIz (EN) / k1UEc (FR).
/* global Get, Insert, Export, Print */
const FRAME = "bi8Au";
const OUT = "/tmp/pencil-diagram.html";

const classOf = (name) => {
  if (name === "Question") return "question";
  if (name === "Start Pill") return "start";
  if (name.startsWith("Result ")) return `result ${name.slice(7)}`;
  if (name === "Yes Tag") return "tag yes";
  if (name === "No Tag") return "tag no";
  if (name.startsWith("Area: Source")) return "area area-source";
  if (name.startsWith("Area: Product")) return "area area-product";
  if (name === "Title") return "title";
  if (name === "Subtitle") return "subtitle";
  if (name === "Watermark") return "watermark";
  return undefined;
};
const r = (v) => Math.round(v * 10) / 10;
const weight = (w) => (w === undefined || w === "normal" ? 400 : Number(w));

const abs = {};
const cls = {};
const items = [];
const lines = new Set();

Get(FRAME, (n, c) => {
  // Positions are relative to the frame, whatever its place on the canvas
  const p = c.parentCtx ? abs[c.parentCtx.node.id] : undefined;
  const box = {
    x: p ? p.x + c.bounds.x : 0,
    y: p ? p.y + c.bounds.y : 0,
    w: c.bounds.width,
    h: c.bounds.height,
  };
  abs[n.id] = box;
  cls[n.id] =
    classOf(n.name) ?? (c.parentCtx ? cls[c.parentCtx.node.id] : undefined);

  if (!c.parentCtx) {
    items.push(["rect", "canvas", 0, 0, r(box.w), r(box.h), 0, n.fill]);
    return;
  }
  if (n.type === "frame" && n.fill && classOf(n.name)) {
    items.push([
      "rect",
      cls[n.id],
      r(box.x),
      r(box.y),
      r(box.w),
      r(box.h),
      Math.min(n.cornerRadius ?? 0, box.h / 2),
      n.fill,
      n.stroke ?? null,
    ]);
  }
  if (n.type === "rectangle") {
    items.push([
      "rect",
      "line",
      r(box.x),
      r(box.y),
      r(box.w),
      r(box.h),
      0,
      n.fill,
    ]);
  }
  if (n.type === "path") {
    const g = Get(n.id, { includePathGeometry: true }).geometry;
    items.push(["path", "arrow", r(box.x), r(box.y), g, n.fill]);
  }
  // A frame holding only text nodes is one line of text with bold runs
  if (n.type === "frame" && n.children?.length) {
    const kids = Get(n.id, { depth: 1 }).children;
    const horizontal = n.layout !== "vertical";
    if (horizontal && kids.length > 1 && kids.every((k) => k.type === "text")) {
      lines.add(n.id);
      items.push([
        "text",
        cls[n.id] ?? "",
        r(box.x + box.w / 2),
        r(box.y + box.h / 2),
        "middle",
        kids[0].fontFamily,
        kids[0].fontSize,
        kids[0].fill,
        kids.map((k) => [k.content, weight(k.fontWeight)]),
      ]);
    }
  }
  if (n.type === "text" && !lines.has(c.parentCtx.node.id)) {
    const k = cls[n.id] ?? "";
    const anchor = k === "title" || k === "subtitle" ? "start" : "middle";
    items.push([
      "text",
      k,
      r(anchor === "start" ? box.x : box.x + box.w / 2),
      r(box.y + box.h / 2),
      anchor,
      n.fontFamily,
      n.fontSize,
      n.fill,
      [[n.content, weight(n.fontWeight)]],
    ]);
  }
});

const root = abs[FRAME];
const json = JSON.stringify({ width: r(root.w), height: r(root.h), items });
const tmp = Insert(document, {
  type: "text",
  name: "JSON export",
  content: json,
  x: -5000,
  y: 0,
});
Export([tmp], "html-css", OUT, { includeLayerNames: false });
Print("exported", items.length, "items; delete node", tmp);
