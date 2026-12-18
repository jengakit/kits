"use strict";

const test = require("node:test");
const assert = require("node:assert");
const pictures = require("../lib/pictures");
const lib = require("../public/pictures.js");
const book = require("../lib/book");

const SPECS = {
  fraction_circle: { type: "fraction_circle", parts: 4, shaded: 3 },
  fraction_bar: { type: "fraction_bar", parts: 8, shaded: 5 },
  number_line: { type: "number_line", min: 0, max: 12, start: 2, jumps: [3, 4, -2], marks: [9] },
  array: { type: "array", rows: 3, cols: 4 },
  groups: { type: "groups", groups: 3, each: 4, mode: "share" },
  ten_frame: { type: "ten_frame", op: "add", a: 6, b: 3 },
  shapes: { type: "shapes", shapes: ["triangle", "square", "hexagon", "circle"] },
  pattern: { type: "pattern", items: ["orange", "green", "orange", "green", "?"], label: "What comes next" },
  bar_model: { type: "bar_model", parts: [{ label: "apples", value: 5 }, { label: "pears", value: 3 }], unknown: "total" },
  clock: { type: "clock", hour: 3, minute: 30 },
  ruler: { type: "ruler", length: 7, item: "pencil" },
  scale: { type: "scale", value: 4, unit: "kg", item: "rice" },
  balance: { type: "balance", left: 3, unknown: true, right: 8 },
  scene: {
    type: "scene",
    items: [
      { shape: "ellipse", x: 200, y: 160, rx: 70, ry: 22, fill: "pale", stroke: "line" },
      { shape: "circle", x: 170, y: 140, r: 16, fill: "orange" }, { shape: "circle", x: 230, y: 140, r: 16, fill: "orange" },
      { shape: "line", x1: 214, y1: 124, x2: 246, y2: 156, stroke: "ink" },
      { arrow: true, x1: 200, y1: 40, x2: 200, y2: 100 },
    ],
    labels: [{ text: "plate", x: 200, y: 172 }, { text: "eaten", x: 230, y: 140 }],
  },
};

function wellFormed(svg) {
  assert.ok(svg.startsWith("<svg") && svg.endsWith("</svg>"));
  assert.ok(!/NaN|undefined|Infinity|null/.test(svg), "bad number in svg");
  const stack = [];
  for (const m of svg.matchAll(/<(\/?)([a-zA-Z]+)[^>]*?(\/?)>/g)) {
    if (m[3] === "/") continue;
    if (m[1] === "/") assert.strictEqual(stack.pop(), m[2]);
    else stack.push(m[2]);
  }
  assert.strictEqual(stack.length, 0);
}

test("the server library and the drawn library list the same pictures", () => {
  assert.deepStrictEqual([...pictures.TYPES].sort(), [...lib.TYPES].sort());
  assert.deepStrictEqual(Object.keys(SPECS).sort(), [...lib.TYPES].sort());
});

test("every picture type draws at every stage", () => {
  for (const type of lib.TYPES) {
    const spec = pictures.picture(SPECS[type], "");
    assert.strictEqual(spec.type, type);
    const n = lib.stages(spec);
    for (let st = 0; st <= n; st++) wellFormed(lib.svg(spec, st));
    wellFormed(lib.svg(spec));
    assert.ok(lib.describe(spec).length > 5, type);
  }
});

test("stepping adds pieces and the last stage is the whole picture", () => {
  const spec = pictures.picture(SPECS.number_line, "");
  assert.strictEqual(lib.stages(spec), 3);
  assert.ok(lib.svg(spec, 0).length < lib.svg(spec, 2).length);
  assert.strictEqual(lib.svg(spec, 3), lib.svg(spec));
  const frac = pictures.picture(SPECS.fraction_circle, "");
  assert.strictEqual(lib.stages(frac), 3);
});

test("a spec that is close is fixed, not dropped", () => {
  const p = pictures.picture({ type: "fraction_circle", parts: 40, shaded: 99 }, "");
  assert.strictEqual(p.parts, 12);
  assert.strictEqual(p.shaded, 12);
  const a = pictures.picture({ type: "array", rows: "3", cols: -4 }, "");
  assert.deepStrictEqual([a.rows, a.cols], [3, 1]);
  const t = pictures.picture({ type: "ten_frame", op: "take", a: 4, b: 9 }, "");
  assert.deepStrictEqual([t.a, t.b], [4, 4]);
});

test("missing numbers come from the words on the page", () => {
  const p = pictures.picture({ type: "array" }, "There are 5 rows with 6 apples.");
  assert.deepStrictEqual([p.rows, p.cols], [5, 6]);
  const c = pictures.picture({ type: "clock" }, "School starts at 8:45 today.");
  assert.deepStrictEqual([c.hour, c.minute], [8, 45]);
});

test("a page with no usable picture still gets the closest one", () => {
  assert.strictEqual(pictures.picture(undefined, "Cut the pizza into 4 equal slices.").type, "fraction_circle");
  assert.strictEqual(pictures.picture("nonsense", "What time does the clock show?").type, "clock");
  assert.strictEqual(pictures.picture({ type: "rainbow" }, "Triangles have 3 sides.").type, "shapes");
  assert.strictEqual(pictures.picture({ type: "fraction" }, "").type, "fraction_circle");
  assert.strictEqual(pictures.picture(null, "").type, "number_line");
  for (const raw of [undefined, null, 7, "x", [], { type: 5 }, { type: "number_line", jumps: "no" }]) {
    const p = pictures.picture(raw, "Count 2 more than 5.");
    assert.ok(lib.TYPES.includes(p.type));
    wellFormed(lib.svg(p));
  }
});

test("number line jumps stay on a line that fits the page", () => {
  const p = pictures.picture({ type: "number_line", min: 0, max: 10, start: 8, jumps: [5, 5, 5, 0, 99] }, "");
  assert.ok(p.max - p.min <= 30);
  assert.ok(p.jumps.every((j) => j !== 0));
  let at = p.start;
  for (const j of p.jumps) {
    at += j;
    assert.ok(at >= p.min && at <= p.max);
  }
  const far = pictures.picture({ type: "number_line", min: 0, max: 5, jumps: [30, 30] }, "");
  assert.ok(far.max - far.min <= 30);
});

test("a pattern question works out its own answer", () => {
  const p = pictures.picture({ type: "pattern", items: ["green", "green", "yellow", "green", "green", "yellow", "green", "green", "?"], answer: "orange" }, "");
  assert.strictEqual(p.answer, "yellow");
  assert.strictEqual(p.period, 3);
  const bad = pictures.picture({ type: "pattern", items: ["orange", "kite", "?"] }, "");
  assert.ok(bad.items.length >= 3);
  assert.ok(bad.items.every((t) => t === "?" || lib.svg({ type: "pattern", items: [t, t, t], period: 0, answer: "" }).includes("<circle")));
});

test("a balance never asks for an impossible number", () => {
  const p = pictures.picture({ type: "balance", left: 5, right: 2, unknown: true }, "");
  assert.ok(!p.unknown || p.right > p.left);
  wellFormed(lib.svg(p, lib.stages(p)));
});

test("an old free-form or label picture becomes a scene only when it carries items", () => {
  const items = [{ shape: "circle", x: 200, y: 130, r: 20 }];
  for (const type of ["custom", "labelled", "diagram"]) {
    assert.strictEqual(pictures.picture({ type, items }, "").type, "scene", type);
  }
  assert.strictEqual(pictures.picture({ type: "custom", svg: "<svg><circle r='4'/></svg>" }, "Share 6 apples between 2 friends.").type, "groups");
  assert.strictEqual(pictures.picture({ type: "labelled", subject: "clock", labels: ["hour"] }, "It is half past 3.").type, "clock");
  assert.strictEqual(pictures.picture({ type: "scene", items: [{ symbol: "apple", x: 1, y: 1 }] }, "Cut the pizza in half.").type, "fraction_circle");
  assert.ok(!("sanitiseSvg" in pictures));
});

test("a free-form picture from an older book draws an empty card", () => {
  const old = { type: "custom", svg: "<svg><script>alert(1)</script></svg>", label: "Old" };
  const svg = lib.svg(old);
  wellFormed(svg);
  assert.ok(!/script|circle|path/.test(svg));
  assert.ok(lib.freeformSrc(old).startsWith("data:image/svg+xml"));
  assert.ok(!/script/.test(decodeURIComponent(lib.freeformSrc(old))));
  assert.strictEqual(lib.describe(old), "Old");
});

test("a scene lights no label on a plain page and label k at stage k", () => {
  const spec = pictures.picture(SPECS.scene, "");
  assert.strictEqual(lib.stages(spec), 2);
  const dark = (svg) => [...svg.matchAll(/fill="#FFFFFF"[^>]*>([^<]+)</g)].map((m) => m[1]);
  assert.deepStrictEqual(dark(lib.svg(spec)), []);
  assert.deepStrictEqual(dark(lib.svg(spec, 1)), ["plate"]);
  assert.deepStrictEqual(dark(lib.svg(spec, 2)), ["eaten"]);
});

test("words drawn on a scene are escaped", () => {
  const p = pictures.picture({ type: "scene", items: [{ shape: "text", x: 200, y: 130, text: "a&b<i>" }], labels: [{ text: "x'y", x: 9, y: 9 }, { text: "c\"d", x: 390, y: 9 }], label: "<script>" }, "");
  const svg = lib.svg(p);
  assert.ok(!/<script|a&b/.test(svg));
  wellFormed(svg);
});

test("a book gives every screen a picture", () => {
  const raw = {
    title: "Fractions",
    pages: Array.from({ length: 6 }, (_, i) => ({ text: "Page " + (i + 1) + " cuts a pie in 4 slices." })),
    tryThis: { title: "Fold paper", text: "Fold a sheet in half." },
    quiz: Array.from({ length: 3 }, () => ({ question: "What is half of 4?", options: ["2", "3", "4"], answer: 0, why: "Half of 4 is 2." })),
  };
  raw.pages[2].picture = SPECS.array;
  const out = book.normalise(raw);
  assert.ok(lib.TYPES.includes(out.cover.type));
  assert.strictEqual(out.pages[2].picture.type, "array");
  for (const p of out.pages) assert.ok(p.picture && p.picture.type);
  assert.ok(out.tryThis.picture.type);
  for (const q of out.quiz) assert.ok(q.picture.type);
});

test("the end screen draws stars", () => {
  wellFormed(lib.svg({ type: "stars", got: 2, of: 3 }));
});

test("colour words outside the facet hues are drawn as the nearest one", () => {
  const p = pictures.picture({ type: "pattern", items: ["red", "blue", "red", "blue", "?"] }, "");
  assert.deepStrictEqual(p.items, ["orange", "black", "orange", "black", "?"]);
  assert.strictEqual(p.answer, "orange");
  assert.ok(p.items.every((t) => t === "?" || lib.TOKENS.includes(t)));
});

// The jenga v3 tokens and facet hues: the only colours a picture may use.
const ALLOWED = new Set([
  "#F6F5F2", "#FFFFFF", "#ECEAE5", "#DDDBD5", "#BDBAB2", "#171717", "#4D4C48", "#72716B",
  "#F1F1EF", "#E0E0DC", "#9A9994", "#4B4A46", "#353430", "#232220",
  "#E8963A", "#F2B673", "#B46F22", "#3E8A2E", "#6FAF60", "#2C6520",
  "#111111", "#3A3935", "#050505", "#F7F04A", "#FBF68E", "#C9C229",
]);
const TEXT_COLOURS = new Set(["#171717", "#4D4C48", "#72716B", "#FFFFFF"]);

function drawnEverywhere() {
  const out = [];
  for (const type of lib.TYPES) {
    const spec = pictures.picture(SPECS[type], "");
    for (let st = 0; st <= lib.stages(spec); st++) out.push(lib.svg(spec, st));
  }
  out.push(lib.svg(pictures.picture({ type: "ten_frame", op: "take", a: 9, b: 4 }, "")));
  out.push(lib.svg(pictures.picture({ type: "balance", left: 3, right: 5 }, "")));
  out.push(lib.svg(pictures.picture({ type: "pattern", items: ["circle", "square", "triangle", "star", "black", "yellow"] }, "")));
  out.push(lib.svg({ type: "stars", got: 1, of: 3 }));
  out.push(lib.svg(pictures.picture({ type: "scene", items: [{ shape: "rect", x: 10, y: 10, w: 60, h: 40, fill: "#FF0000", stroke: "rainbow" }], labels: [{ text: "box", x: 40, y: 30 }] }, ""), 1));
  return out;
}

test("every colour drawn is a jenga token or facet hue", () => {
  for (const svg of drawnEverywhere()) {
    for (const hex of svg.match(/#[0-9A-Fa-f]{3,8}\b/g) || []) assert.ok(ALLOWED.has(hex), hex);
    assert.ok(!/rgb\(|hsl\(/.test(svg));
  }
});

test("words are drawn in the text tokens, labels on pills", () => {
  for (const svg of drawnEverywhere()) {
    for (const m of svg.matchAll(/<text [^>]*fill="([^"]+)"/g)) assert.ok(TEXT_COLOURS.has(m[1]), m[1]);
    assert.ok(!/font-family="(?!Albert Sans)/.test(svg));
  }
  const svg = lib.svg(pictures.picture({ type: "clock", hour: 4, minute: 0, label: "Snack time" }, ""));
  assert.match(svg, /<rect [^>]*fill="#ECEAE5"[^>]*\/><text [^>]*fill="#171717"[^>]*>Snack time<\/text>/);
});
