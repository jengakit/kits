"use strict";

const test = require("node:test");
const assert = require("node:assert");
const Scene = require("../public/scene.js");
const Drawings = require("../public/drawings.js");
const { scene, COLOURS, LIMITS } = require("../lib/scene");
const pictures = require("../lib/pictures");

const PLATE = {
  type: "scene",
  items: [
    { shape: "circle", x: 200, y: 130, r: 60, fill: "white", stroke: "line" },
    { shape: "ellipse", x: 300, y: 190, rx: 40, ry: 24, fill: "orange-light", stroke: "orange-dark" },
    { shape: "rect", x: 20, y: 200, w: 80, h: 30, r: 8, fill: "pale" },
    { shape: "circle", x: 60, y: 60, r: 20, fill: "yellow" },
    { shape: "line", x1: 0, y1: 0, x2: 50, y2: 50, stroke: "ink", width: 3 },
    { shape: "path", d: "M10 10 Q50 0 90 10", fill: "none", stroke: "green", width: 4 },
    { shape: "polygon", points: "10,10 50,0 90,10", fill: "green-light" },
    { shape: "text", x: 100, y: 100, text: "6 - 3", size: 16 },
    { arrow: true, x1: 120, y1: 140, x2: 170, y2: 140 },
  ],
  labels: [
    { text: "plate", x: 200, y: 180 },
    { text: "3 eaten", x: 300, y: 190 },
    { text: "3 left", x: 60, y: 60 },
    { text: "cup", x: 60, y: 215 },
  ],
  label: "Six apples, three eaten",
};

function wellFormed(svg) {
  assert.ok(svg.startsWith("<svg") && svg.endsWith("</svg>"));
  assert.ok(!/NaN|undefined|Infinity|null/.test(svg), "bad value in svg");
  const stack = [];
  for (const m of svg.matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) {
    if (m[3] === "/") continue;
    if (m[1] === "/") assert.strictEqual(stack.pop(), m[2]);
    else stack.push(m[2]);
  }
  assert.strictEqual(stack.length, 0);
}

// A small repeatable random source, so a failing scene can be found again.
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

test("a clean scene keeps every field, typed, in the shape the page draws", () => {
  const s = scene(PLATE, "");
  assert.strictEqual(s.type, "scene");
  assert.strictEqual(s.label, "Six apples, three eaten");
  assert.deepStrictEqual(s.items[0], { shape: "circle", x: 200, y: 130, r: 60, fill: "white", stroke: "line", width: 3 });
  assert.deepStrictEqual(s.items[1], { shape: "ellipse", x: 300, y: 190, rx: 40, ry: 24, fill: "orange-light", stroke: "orange-dark", width: 3 });
  assert.deepStrictEqual(s.items[2], { shape: "rect", x: 20, y: 200, w: 80, h: 30, r: 8, fill: "pale", stroke: "none", width: 3 });
  assert.deepStrictEqual(s.items[8], { arrow: true, x1: 120, y1: 140, x2: 170, y2: 140, stroke: "ink", width: 4 });
  assert.strictEqual(s.items.length, 9);
  assert.deepStrictEqual(s.labels.map((l) => l.at), ["", "", "", ""]);
  for (const l of s.labels) assert.ok(Number.isFinite(l.x) && Number.isFinite(l.y), l.text);
  // Cleaning a clean scene changes nothing.
  assert.deepStrictEqual(scene(s, ""), s);
});

test("numbers are clamped onto the canvas and sizes into range", () => {
  const s = scene({ items: [
    { shape: "rect", x: -50, y: 900, w: 9000, h: 1 },
    { shape: "circle", x: 500, y: -3, r: 1 },
    { shape: "text", x: 10, y: 10, text: "hi", size: 99 },
    { shape: "line", x1: 0, y1: 0, x2: 10, y2: 10, width: 50 },
  ] }, "");
  assert.deepStrictEqual([s.items[0].x, s.items[0].y, s.items[0].w, s.items[0].h], [0, 260, 400, LIMITS.sizeMin]);
  assert.strictEqual(s.items[1].x, 400);
  assert.strictEqual(s.items[1].y, 0);
  assert.strictEqual(s.items[1].r, LIMITS.sizeMin);
  assert.strictEqual(s.items[2].size, 32);
  assert.strictEqual(s.items[3].width, 12);
});

test("anything that is not a number, a known name or a safe drawing is dropped", () => {
  const s = scene({ items: [
    { symbol: "apple", x: 10, y: 10 },
    { shape: "circle", x: "10", y: 10, r: 5 },
    { shape: "circle", x: 10, y: 10 },
    { shape: "star", x: 10, y: 10, r: 5 },
    { shape: "path", d: "M0 0 L10 10 url(#x)" },
    { shape: "path", d: "M0 0 " + "L1 1 ".repeat(100) },
    { shape: "polygon", points: "1,1 2,2 <script>" },
    { shape: "polygon", points: "1,1 2,2" },
    { shape: "text", x: 1, y: 1, text: "" },
    { arrow: true, x1: 1, y1: 1, x2: null, y2: 4 },
    "circle", null, 7, [],
    { shape: "circle", x: 10, y: 10, r: 5, fill: "#FF0000", stroke: "purple" },
    { shape: "path", d: "M0 0 L10 10", fill: "rainbow" },
  ] }, "");
  assert.strictEqual(s.items.length, 2);
  assert.deepStrictEqual(s.items[0], { shape: "circle", x: 10, y: 10, r: 5, fill: "pale", stroke: "ink-light", width: 3 });
  assert.strictEqual(s.items[1].fill, "pale");
  assert.strictEqual(s.items[1].stroke, "ink");
  for (const it of s.items) for (const k of ["fill", "stroke"]) if (it[k]) assert.ok(it[k] in COLOURS, it[k]);
});

test("words are cleaned and cut, and items and labels are capped", () => {
  const many = Array.from({ length: 40 }, (_, i) => ({ shape: "circle", x: i, y: i, r: 5 }));
  const s = scene({ items: many, labels: Array.from({ length: 10 }, (_, i) => ({ text: "w" + i, x: 1, y: 1 })) }, "");
  assert.strictEqual(s.items.length, LIMITS.items);
  assert.strictEqual(s.labels.length, LIMITS.labels);
  const t = scene({ items: [{ shape: "text", x: 1, y: 1, text: "<b>a very long word that keeps going</b>" }], label: "x".repeat(60) }, "");
  assert.ok(!/[<>]/.test(t.items[0].text) && t.items[0].text.length <= LIMITS.text);
  assert.strictEqual(t.label.length, LIMITS.caption);
});

test("a label points at a point; with no drawn symbols, a named part is dropped", () => {
  assert.deepStrictEqual(Drawings.names, []);
  const s = scene({
    items: [{ symbol: "apple", x: 100, y: 130, size: 100 }, { shape: "circle", x: 300, y: 130, r: 30 }],
    labels: [
      { text: "core", at: "apple.core" },
      { text: "half", at: "circle.top" },
      { text: "nothing" },
      { text: "Half", x: 5, y: 5 },
      { text: "", x: 5, y: 5 },
      { text: "one half", x: 300, y: 130 },
      { text: "sky", x: 390, y: 10 },
      { text: "far", x: 900, y: -5 },
    ],
  }, "");
  assert.deepStrictEqual(s.items.length, 1);
  assert.deepStrictEqual(s.labels.map((l) => l.text), ["Half", "one half", "sky", "far"]);
  assert.deepStrictEqual([s.labels[3].x, s.labels[3].y], [400, 0]);
  assert.ok(s.labels.every((l) => l.at === ""));
});

test("a scene with nothing left to draw falls back to the picture the page needs", () => {
  assert.strictEqual(scene({ items: [] }, ""), null);
  assert.strictEqual(scene({ items: [{ symbol: "dragon", x: 1, y: 1 }] }, ""), null);
  assert.strictEqual(scene(null, ""), null);
  assert.strictEqual(pictures.picture({ type: "scene", items: [] }, "It is half past 3 on the clock.").type, "clock");
  assert.strictEqual(pictures.picture({ type: "scene" }, "").type, "number_line");
});

test("a scene draws whole at every stage, with no bad values", () => {
  const s = scene(PLATE, "");
  assert.strictEqual(Scene.stages(s), 4);
  for (let st = 0; st <= 4; st++) wellFormed(Scene.svg(s, st));
  wellFormed(Scene.svg(s));
  for (let st = 0; st <= 4; st++) {
    const svg = Scene.svg(s, st);
    assert.ok(svg.includes(">6 - 3<"), "the sum is drawn at stage " + st);
    for (const l of s.labels) assert.ok(svg.includes(">" + l.text + "<") || l.text.split(" ").every((w) => svg.includes(w)), l.text);
  }
});

test("stage k darkens label k and no other", () => {
  const s = scene(PLATE, "");
  const dark = (svg) => [...svg.matchAll(/fill="#FFFFFF"[^>]*>([^<]+)</g)].map((m) => m[1]);
  assert.deepStrictEqual(dark(Scene.svg(s)), []);
  assert.deepStrictEqual(dark(Scene.svg(s, 0)), []);
  assert.deepStrictEqual(dark(Scene.svg(s, 1)), ["plate"]);
  assert.deepStrictEqual(dark(Scene.svg(s, 3)), ["3 left"]);
  assert.strictEqual((Scene.svg(s, 2).match(/class="pop"/g) || []).length, 1);
});

test("colours drawn are only the named ones", () => {
  const allowed = new Set(Object.values(COLOURS).concat(Drawings.PALETTE, ["#171717", "#353430", "#4D4C48"]));
  const s = scene(PLATE, "");
  for (const hex of Scene.svg(s, 2).match(/#[0-9A-Fa-f]{6}/g) || []) assert.ok(allowed.has(hex), hex);
});

const overlap = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

test("pills sit in the side columns and never on each other", () => {
  const next = rng(7);
  const kinds = ["circle", "ellipse", "rect", "text"];
  for (let n = 0; n < 300; n++) {
    const items = [];
    const count = 1 + Math.floor(next() * 4);
    for (let i = 0; i < count; i++) {
      const kind = kinds[Math.floor(next() * kinds.length)];
      const x = next() * 400, y = next() * 260;
      items.push(kind === "circle" ? { shape: kind, x, y, r: 4 + next() * 60 }
        : kind === "ellipse" ? { shape: kind, x, y, rx: 4 + next() * 80, ry: 4 + next() * 40 }
          : kind === "rect" ? { shape: kind, x, y, w: 20 + next() * 100, h: 20 + next() * 60 }
            : { shape: kind, x, y, text: "1/" + i });
    }
    if (next() < 0.5) items.push({ arrow: true, x1: next() * 400, y1: next() * 260, x2: next() * 400, y2: next() * 260 });
    const labels = [];
    const k = Math.floor(next() * 7);
    for (let i = 0; i < k; i++) {
      labels.push({ text: ["half", "one quarter", "a very long label here", "3", "x", "the whole bar"][i] + i, x: next() * 400, y: next() * 260 });
    }
    const s = scene({ items, labels }, "");
    const lay = Scene.layout(s);
    assert.strictEqual(lay.rows.length, s.labels.length);
    const pills = lay.rows.map((r) => [r.x, r.y - r.pill.h / 2, r.x + r.pill.w, r.y + r.pill.h / 2]);
    for (const p of pills) {
      assert.ok(p[0] >= 8 - 0.01 && p[2] <= 392 + 0.01 && p[1] >= 0 && p[3] <= 260, "pill on the canvas " + p);
      assert.ok(p[2] <= 120.01 || p[0] >= 279.99, "pill in a side column " + p);
    }
    for (let i = 0; i < pills.length; i++) for (let j = i + 1; j < pills.length; j++) assert.ok(!overlap(pills[i], pills[j]), "pills " + i + " and " + j);
    for (const side of ["left", "right"]) assert.ok(lay.rows.filter((r) => r.side === side).length <= 3, side);
    wellFormed(Scene.svg(s, Math.floor(next() * 7)));
  }
});

test("pills on one side are ordered top to bottom by the points they name", () => {
  const s = scene({ items: [{ shape: "rect", x: 160, y: 20, w: 80, h: 220 }], labels: [
    { text: "4 parts", x: 240, y: 230 }, { text: "1 part", x: 240, y: 30 }, { text: "2 parts", x: 240, y: 120 }, { text: "whole", x: 160, y: 130 },
  ] }, "");
  const lay = Scene.layout(s);
  const left = lay.rows.filter((r) => r.side === "left").sort((a, b) => a.y - b.y).map((r) => r.text);
  const right = lay.rows.filter((r) => r.side === "right").sort((a, b) => a.y - b.y).map((r) => r.text);
  assert.deepStrictEqual(left, ["whole"]);
  assert.deepStrictEqual(right, ["1 part", "2 parts", "4 parts"]);
});

test("the alt text names the picture or what is drawn", () => {
  assert.strictEqual(Scene.describe(scene(PLATE, "")), "Six apples, three eaten");
  assert.strictEqual(Scene.describe(scene({ items: [{ shape: "circle", x: 1, y: 1, r: 4 }], labels: [{ text: "half", x: 1, y: 1 }] }, "")), "A drawing with half");
  assert.strictEqual(Scene.describe(scene({ items: [{ shape: "circle", x: 1, y: 1, r: 4 }] }, "")), "A drawing");
});

test("the sample book shows scenes drawn for their pages", () => {
  const sample = require("../public/sample-book.json");
  const all = [sample.cover, sample.tryThis.picture].concat(sample.pages.map((p) => p.picture), sample.quiz.map((q) => q.picture));
  const drawn = all.filter((p) => p.type === "scene");
  assert.ok(drawn.filter((p) => p.labels.length >= 2 && p.items.some((i) => i.shape)).length >= 2, "two scenes of shapes with labels");
  assert.ok(drawn.some((p) => p.items.some((i) => i.shape) && p.items.some((i) => i.arrow)), "one scene with shapes and arrows");
  assert.ok(!all.some((p) => p.type === "labelled" || p.type === "custom"));
  // What the demo shows is exactly what the checks would keep.
  for (const p of drawn) {
    assert.deepStrictEqual(scene(p, ""), p);
    wellFormed(Scene.svg(p, 1));
  }
});

test("a scene's box is tightened to what it draws, and a full-canvas scene keeps the canvas", () => {
  const viewBox = (svg) => svg.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number);
  const small = scene({ items: [{ shape: "circle", x: 200, y: 130, r: 30 }] }, "");
  const box = viewBox(Scene.svg(small));
  assert.ok(box[2] < 400 && box[3] < 260, "smaller than the canvas " + box);
  assert.ok(box[2] >= 200 && box[3] >= 120, "at least 200 by 120 " + box);
  assert.ok(box[0] <= 170 && box[0] + box[2] >= 230 && box[1] <= 100 && box[1] + box[3] >= 160, "holds the circle " + box);
  const corner = viewBox(Scene.svg(scene({ items: [{ shape: "circle", x: 2, y: 2, r: 4 }] }, "")));
  assert.ok(corner[0] >= 0 && corner[1] >= 0 && corner[0] + corner[2] <= 400 && corner[1] + corner[3] <= 260, "inside the canvas " + corner);
  const full = scene({ items: [{ shape: "rect", x: 0, y: 0, w: 400, h: 260, fill: "water" }, { shape: "circle", x: 200, y: 130, r: 60 }] }, "");
  assert.deepStrictEqual(viewBox(Scene.svg(full)), [0, 0, 400, 260]);
  // Pills count as drawn, and every stage keeps the same box.
  const labelled = scene({ items: [{ shape: "rect", x: 150, y: 80, w: 100, h: 100 }], labels: [{ text: "one quarter", x: 175, y: 105 }, { text: "whole", x: 250, y: 180 }] }, "");
  const lay = Scene.layout(labelled);
  const b = viewBox(Scene.svg(labelled));
  for (const r of lay.rows) assert.ok(r.x >= b[0] && r.x + r.pill.w <= b[0] + b[2] && r.y - r.pill.h / 2 >= b[1] && r.y + r.pill.h / 2 <= b[1] + b[3], r.text);
  for (let st = 0; st <= 2; st++) assert.deepStrictEqual(viewBox(Scene.svg(labelled, st)), b);
});
