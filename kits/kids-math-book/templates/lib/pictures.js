"use strict";

// Checks the picture a page asks for against the picture library in
// public/pictures.js. A spec that is close is fixed (numbers clamped, missing
// numbers read from the page text). A spec that names nothing the library has
// is replaced by the closest picture for the words on the page. A page is never
// left without a picture. A free-form drawing is accepted only after it is
// rebuilt from a short list of drawing shapes and plain attributes.

const lib = require("../public/pictures.js");

const TYPES = lib.TYPES.slice();

const ALIASES = {
  fraction: "fraction_circle", circle_fraction: "fraction_circle", pie: "fraction_circle", fractions: "fraction_circle",
  bar: "fraction_bar", fraction_strip: "fraction_bar",
  line: "number_line", numberline: "number_line", number: "number_line",
  grid: "array", dots: "array", rows: "array",
  group: "groups", sharing: "groups", share: "groups",
  tenframe: "ten_frame", ten: "ten_frame", counters: "ten_frame", counter: "ten_frame",
  shape: "shapes", polygon: "shapes", gallery: "shapes",
  strip: "pattern", patterns: "pattern",
  bar_diagram: "bar_model", part_whole: "bar_model", barmodel: "bar_model",
  time: "clock", ruler_measure: "ruler", length: "ruler", weight: "scale", scales: "scale",
  equation: "balance", seesaw: "balance",
};

const SHAPE_NAMES = ["triangle", "square", "rectangle", "rhombus", "pentagon", "hexagon", "octagon", "circle"];
const SHAPE_ALIASES = { diamond: "rhombus", oval: "circle", round: "circle", box: "square", rect: "rectangle", cube: "square" };
// Pattern items the library draws, read from public/pictures.js. Its colours
// are the four facet hues; any other colour word is drawn as the nearest one.
const TOKENS = lib.TOKENS.slice();
const TOKEN_ALIASES = { red: "orange", brown: "orange", pink: "orange", blue: "black", purple: "black", grey: "black", gray: "black", gold: "yellow", lime: "green" };

// Words on the page that point at a picture, checked in this order.
const GUESS = [
  [/\b(clock|o'clock|hour|minute|half past|quarter past)\b/i, "clock"],
  [/\b(ruler|centimet\w*|\bcm\b|measure|how long|length)\b/i, "ruler"],
  [/\b(weigh|heavy|heavier|kilogram|\bkg\b|scale)\b/i, "scale"],
  [/\b(balance|equation|missing number|unknown|equal on both)\b/i, "balance"],
  [/\b(triangle|square|rectangle|pentagon|hexagon|octagon|rhombus|shape|sides|corners)\b/i, "shapes"],
  [/\b(pattern|repeat\w*|what comes next)\b/i, "pattern"],
  [/\b(fraction|half|halves|quarter|third|fourth|fifth|eighth|numerator|denominator|slice|pizza|pie)\b/i, "fraction_circle"],
  [/\b(share|shared|sharing|divide|division|equal groups|each group|split)\b/i, "groups"],
  [/\b(times|multipl\w*|rows?|columns?|array|groups? of)\b/i, "array"],
  [/\b(take away|subtract\w*|minus|left over|fewer|how many are left)\b/i, "ten_frame"],
  [/\b(add|adding|plus|altogether|in all|total|sum|more)\b/i, "ten_frame"],
  [/\b(part|whole|word problem|bar)\b/i, "bar_model"],
];

function int(value, min, max, fallback) {
  let n = value;
  if (typeof n === "string" && /^\s*-?\d+(\.\d+)?\s*$/.test(n)) n = Number(n);
  if (typeof n !== "number" || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, Math.round(n)));
}

function word(value, max) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f<>&"']/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function numbersIn(text) {
  return (String(text || "").match(/\d+/g) || []).slice(0, 8).map((n) => Number(n)).filter((n) => Number.isFinite(n));
}

function guess(text) {
  for (const [re, type] of GUESS) if (re.test(text)) return type;
  return "number_line";
}

function typeName(raw) {
  const name = raw && typeof raw.type === "string" ? raw.type.toLowerCase().trim().replace(/[\s-]+/g, "_") : "";
  if (TYPES.includes(name) || name === "custom") return name;
  return ALIASES[name] || "";
}

function pick(nums, i, fallback) {
  return nums.length > i ? nums[i] : fallback;
}

// The repeating unit of a pattern, as its length, or 0 when there is none.
function periodOf(items) {
  for (let p = 1; p <= Math.floor(items.length / 2); p++) {
    if (items.every((t, i) => t === items[i % p])) return p;
  }
  return 0;
}

const BUILD = {
  fraction_circle(raw, nums) {
    const parts = int(raw.parts, 1, 12, int(pick(nums, 1, 4), 1, 12, 4));
    const shaded = int(raw.shaded, 0, parts, Math.min(parts, int(pick(nums, 0, 1), 0, 12, 1)));
    return { parts, shaded };
  },
  fraction_bar(raw, nums) {
    return BUILD.fraction_circle(raw, nums);
  },
  number_line(raw, nums) {
    let lo = int(raw.min, -100, 100, 0);
    let hi = int(raw.max, -100, 100, lo + 10);
    if (hi <= lo) hi = lo + 10;
    if (hi - lo > 30) hi = lo + 30;
    const startFallback = Math.min(hi, Math.max(lo, pick(nums, 0, lo)));
    const start = int(raw.start, lo, hi, startFallback);
    let list = Array.isArray(raw.jumps) ? raw.jumps : [];
    list = list.map((j) => (j && typeof j === "object" ? (Number.isFinite(j.by) ? j.by : j.to - j.from) : j))
      .map((j) => int(j, -30, 30, 0)).filter((j) => j !== 0).slice(0, 8);
    if (!list.length && !Array.isArray(raw.jumps) && nums.length >= 2 && nums[1] > 0 && nums[1] <= 20) list = [nums[1]];
    const jumps = [];
    let cur = start;
    let a = Math.min(lo, start);
    let b = Math.max(hi, start);
    for (const j of list) {
      const next = cur + j;
      const na = Math.min(a, next);
      const nb = Math.max(b, next);
      if (nb - na > 30) break;
      a = na;
      b = nb;
      cur = next;
      jumps.push(j);
    }
    const marks = (Array.isArray(raw.marks) ? raw.marks : []).map((m) => int(m, a, b, null)).filter((m) => m !== null).slice(0, 6);
    return { min: a, max: b, start, jumps, marks };
  },
  array(raw, nums) {
    return { rows: int(raw.rows, 1, 10, int(pick(nums, 0, 3), 1, 10, 3)), cols: int(raw.cols, 1, 10, int(pick(nums, 1, 4), 1, 10, 4)) };
  },
  groups(raw, nums) {
    const mode = raw.mode === "share" ? "share" : "times";
    return { groups: int(raw.groups, 1, 8, int(pick(nums, 0, 3), 1, 8, 3)), each: int(raw.each, 1, 10, int(pick(nums, 1, 4), 1, 10, 4)), mode };
  },
  ten_frame(raw, nums, text) {
    const take = /^(take|subtract|minus|sub)/i.test(String(raw.op || "")) || (!raw.op && /\b(take away|subtract\w*|minus|left over)\b/i.test(text));
    const a = int(raw.a, 0, 10, int(pick(nums, 0, take ? 8 : 5), 0, 10, 5));
    const b = int(raw.b, 0, take ? a : 10, int(pick(nums, 1, 3), 0, take ? a : 10, 3));
    return { op: take ? "take" : "add", a, b };
  },
  shapes(raw, _nums, text) {
    const names = [];
    const add = (v) => {
      let n = typeof v === "string" ? v.toLowerCase().trim() : "";
      n = SHAPE_ALIASES[n] || n;
      if (SHAPE_NAMES.includes(n) && !names.includes(n)) names.push(n);
    };
    (Array.isArray(raw.shapes) ? raw.shapes : []).forEach(add);
    add(raw.shape);
    if (!names.length) SHAPE_NAMES.forEach((n) => { if (new RegExp("\\b" + n + "s?\\b", "i").test(text)) add(n); });
    if (!names.length) ["triangle", "square", "circle"].forEach(add);
    return { shapes: names.slice(0, 4) };
  },
  pattern(raw) {
    const token = (t) => {
      const n = typeof t === "string" ? t.toLowerCase().trim() : "";
      return TOKEN_ALIASES[n] || n;
    };
    let items = (Array.isArray(raw.items) ? raw.items : []).map(token)
      .filter((t) => t === "?" || TOKENS.includes(t)).slice(0, 10);
    items = items.filter((t, i) => t !== "?" || i === items.length - 1);
    if (items.length < 3) items = ["orange", "green", "orange", "green", "orange", "?"];
    const open = items[items.length - 1] === "?";
    const base = open ? items.slice(0, -1) : items;
    const period = periodOf(base);
    let answer = "";
    if (open) {
      const asked = token(raw.answer);
      answer = period ? base[base.length % period] : TOKENS.includes(asked) ? asked : "";
      if (!answer) items.pop();
    }
    return { items, period: periodOf(items.filter((t) => t !== "?")), answer };
  },
  bar_model(raw, nums) {
    let parts = (Array.isArray(raw.parts) ? raw.parts : []).map((p) => ({
      label: word(p && p.label, 14), value: int(p && p.value, 1, 999, null),
    })).filter((p) => p.value !== null).slice(0, 4);
    if (parts.length < 2) parts = [{ label: "", value: int(pick(nums, 0, 5), 1, 999, 5) }, { label: "", value: int(pick(nums, 1, 3), 1, 999, 3) }];
    let unknown = -1;
    if (raw.unknown === "total") unknown = parts.length;
    else if (Number.isInteger(raw.unknown) && raw.unknown >= 0 && raw.unknown < parts.length) unknown = raw.unknown;
    return { parts, unknown };
  },
  clock(raw, nums, text) {
    const m = /(\d{1,2}):(\d{2})/.exec(text);
    const hour = int(raw.hour, 1, 12, m ? int(Number(m[1]), 1, 12, 3) : int(pick(nums, 0, 3), 1, 12, 3));
    const minute = int(raw.minute, 0, 59, m ? int(Number(m[2]), 0, 59, 0) : /half past/i.test(text) ? 30 : /quarter past/i.test(text) ? 15 : 0);
    return { hour, minute };
  },
  ruler(raw, nums) {
    return { length: int(raw.length, 1, 15, int(pick(nums, 0, 6), 1, 15, 6)), unit: "cm", item: word(raw.item, 14) || "pencil" };
  },
  scale(raw, nums) {
    const value = int(raw.value, 1, 100, int(pick(nums, 0, 4), 1, 100, 4));
    const max = [10, 20, 50, 100].find((m) => m >= value);
    return { value, max, unit: raw.unit === "g" ? "g" : "kg", item: word(raw.item, 20) };
  },
  balance(raw, nums, text) {
    const unknown = typeof raw.unknown === "boolean" ? raw.unknown : /\b(missing|unknown|find the|what number)\b|\?|\bx\b/i.test(text);
    const left = int(raw.left, 0, 8, int(pick(nums, 0, 3), 0, 8, 3));
    let right = int(raw.right, 0, 12, int(pick(nums, 1, 8), 0, 12, 8));
    if (unknown && right <= left) right = Math.min(12, left + 1);
    return { left: unknown ? Math.min(left, 11) : left, right, unknown: unknown && right > left };
  },
};

// ---- free-form drawings ----

const DRAW_TAGS = new Set(["g", "rect", "circle", "ellipse", "line", "polyline", "polygon", "path", "text", "tspan"]);
const DRAW_ATTRS = new Set([
  "x", "y", "cx", "cy", "r", "rx", "ry", "x1", "y1", "x2", "y2", "width", "height", "points", "d", "fill", "stroke",
  "stroke-width", "stroke-linecap", "stroke-linejoin", "stroke-dasharray", "opacity", "fill-opacity", "transform",
  "font-size", "font-weight", "text-anchor",
]);
const MAX_SVG_IN = 8000;
const MAX_ELEMENTS = 120;
const VALUE_OK = /^[A-Za-z0-9 #.,()%+\-]*$/;

function sanitiseSvg(source) {
  if (typeof source !== "string" || source.length > MAX_SVG_IN) return null;
  const s = source
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, " ")
    .replace(/<[?!][^>]*>/g, " ")
    .replace(/<\s*(script|style|foreignObject|title|desc|metadata)\b[\s\S]*?<\s*\/\s*\1\s*>/gi, " ");
  const tokens = /<\s*(\/?)\s*([A-Za-z][\w:-]*)((?:"[^"]*"|'[^']*'|[^<>"'])*?)(\/?)\s*>|([^<]+)/g;
  const stack = [];
  let out = "";
  let count = 0;
  let m;
  while ((m = tokens.exec(s))) {
    if (m[5] !== undefined) {
      const top = stack[stack.length - 1];
      if (top === "text" || top === "tspan") {
        const t = m[5].replace(/&[#\w]+;/g, " ").replace(/[<>&"']/g, " ").replace(/\s+/g, " ").slice(0, 60);
        if (t.trim()) out += t;
      }
      continue;
    }
    const closing = m[1] === "/";
    const tag = m[2].toLowerCase();
    if (!DRAW_TAGS.has(tag)) continue;
    if (closing) {
      const at = stack.lastIndexOf(tag);
      if (at < 0) continue;
      while (stack.length > at) out += "</" + stack.pop() + ">";
      continue;
    }
    if (++count > MAX_ELEMENTS) return null;
    let attrs = "";
    const attrRe = /([A-Za-z][\w:-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
    let a;
    while ((a = attrRe.exec(m[3]))) {
      const name = a[1].toLowerCase();
      const value = a[2] !== undefined ? a[2] : a[3];
      if (!DRAW_ATTRS.has(name) || !VALUE_OK.test(value) || /url|javascript|data/i.test(value) || value.length > 400) continue;
      attrs += " " + name + '="' + value + '"';
    }
    if (m[4] === "/") out += "<" + tag + attrs + "/>";
    else {
      out += "<" + tag + attrs + ">";
      stack.push(tag);
    }
  }
  while (stack.length) out += "</" + stack.pop() + ">";
  if (count < 2 || out.length < 40) return null;
  return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260" font-family="sans-serif">' + out + "</svg>";
}

// raw: what the model sent for the picture. text: the words on the page, used
// to fill gaps and to choose a fallback. source: the model's own drawing.
function picture(raw, text, source) {
  const spec = raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  const words = String(text || "");
  const nums = numbersIn(words);
  let type = typeName(spec);
  if (type === "custom") {
    const clean = sanitiseSvg(source !== undefined ? source : spec.svg);
    if (clean) return { type: "custom", svg: clean };
    type = "";
  }
  if (!type) type = guess((typeof spec.type === "string" ? spec.type.replace(/_/g, " ") + " " : "") + words);
  const label = word(spec.label, 40);
  let body;
  try {
    body = BUILD[type](spec, nums, words);
  } catch (_) {
    type = "number_line";
    body = BUILD.number_line({}, nums, words);
  }
  return label ? { type, label, ...body } : { type, ...body };
}

module.exports = { picture, sanitiseSvg, guess, periodOf, TYPES };
