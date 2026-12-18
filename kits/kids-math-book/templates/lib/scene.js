"use strict";

// Checks a picture drawn for one page against the tables in public/scene.js,
// the file that draws it, so the server never keeps what the page cannot draw.
// Every number is clamped onto the canvas, every colour is a name from the
// table, every symbol is one the library draws and every label points at a
// part that exists. What comes out has every field present and typed.

const Scene = require("../public/scene.js");
const Drawings = require("../public/drawings.js");

const { WIDTH, HEIGHT, LIMITS, COLOURS, SHAPES, PATH_OK, POINTS_OK } = Scene;

// Plain text a reader sees: no markup characters, no control characters.
function str(value, max) {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u001f\u007f<>&"']/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
}

function key(value) {
  return typeof value === "string" ? value.toLowerCase().trim().replace(/[\s_-]+/g, " ") : "";
}

function isNum(v) {
  return typeof v === "number" && Number.isFinite(v);
}

function clamp(v, lo, hi) {
  return Math.round(Math.max(lo, Math.min(hi, v)) * 10) / 10;
}

// A colour name from the table; an unknown one becomes the fallback.
function colour(value, fallback) {
  if (value === undefined || value === null) return fallback;
  const name = typeof value === "string" ? value.toLowerCase().trim().replace(/[\s_]+/g, "-") : "";
  return Object.prototype.hasOwnProperty.call(COLOURS, name) ? name : fallback;
}

// A symbol name the library draws: the whole name, then the caller's word
// aliases, then any single word of it from the last ("honey bee" is a bee).
function symbolName(raw, drawings, alias) {
  const n = key(raw);
  if (!n) return "";
  const known = (w) => {
    if (!w) return "";
    if (drawings.has(w)) return w;
    const a = alias ? alias(w) : "";
    return a && drawings.has(a) ? a : "";
  };
  const whole = known(n);
  if (whole) return whole;
  const words = n.split(" ").filter(Boolean);
  for (let i = words.length - 1; i >= 0; i--) {
    const w = words[i];
    const hit = known(w) || (w.length > 3 && /ies$/.test(w) ? known(w.slice(0, -3) + "y") : "") ||
      (w.length > 3 && /s$/.test(w) ? known(w.slice(0, -1)) : "");
    if (hit) return hit;
  }
  return "";
}

function x(v) { return clamp(v, 0, WIDTH); }
function y(v) { return clamp(v, 0, HEIGHT); }
function size(v) { return clamp(v, LIMITS.sizeMin, LIMITS.sizeMax); }
function width(v, fallback) { return isNum(v) ? clamp(v, 1, 12) : fallback; }

// One item, cleaned, or null when it cannot be drawn.
function item(raw, drawings, alias) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  if (raw.symbol !== undefined) {
    const symbol = symbolName(raw.symbol, drawings, alias);
    if (!symbol || !isNum(raw.x) || !isNum(raw.y)) return null;
    return { symbol, x: x(raw.x), y: y(raw.y), size: isNum(raw.size) ? size(raw.size) : 100, flip: raw.flip === true };
  }
  const ends = ["x1", "y1", "x2", "y2"];
  if (raw.arrow === true) {
    if (!ends.every((k) => isNum(raw[k]))) return null;
    return { arrow: true, x1: x(raw.x1), y1: y(raw.y1), x2: x(raw.x2), y2: y(raw.y2), stroke: colour(raw.stroke, "ink"), width: width(raw.width, 4) };
  }
  const shape = typeof raw.shape === "string" ? raw.shape.toLowerCase().trim() : "";
  if (!SHAPES.includes(shape)) return null;
  const fill = colour(raw.fill, "pale");
  const stroke = colour(raw.stroke, raw.stroke === undefined || raw.stroke === null ? "none" : "ink-light");
  const w = width(raw.width, 3);
  switch (shape) {
    case "circle":
      if (![raw.x, raw.y, raw.r].every(isNum)) return null;
      return { shape, x: x(raw.x), y: y(raw.y), r: size(raw.r), fill, stroke, width: w };
    case "ellipse":
      if (![raw.x, raw.y, raw.rx, raw.ry].every(isNum)) return null;
      return { shape, x: x(raw.x), y: y(raw.y), rx: size(raw.rx), ry: size(raw.ry), fill, stroke, width: w };
    case "rect":
      if (![raw.x, raw.y, raw.w, raw.h].every(isNum)) return null;
      return { shape, x: x(raw.x), y: y(raw.y), w: size(raw.w), h: size(raw.h), r: isNum(raw.r) ? clamp(raw.r, 0, 40) : 0, fill, stroke, width: w };
    case "line":
      if (!ends.every((k) => isNum(raw[k]))) return null;
      return { shape, x1: x(raw.x1), y1: y(raw.y1), x2: x(raw.x2), y2: y(raw.y2), stroke: colour(raw.stroke, raw.stroke === undefined ? "ink" : "ink-light"), width: w };
    case "path": {
      const d = typeof raw.d === "string" ? raw.d.trim() : "";
      if (!d || d.length >= LIMITS.path || !PATH_OK.test(d) || !drawings.pathBox(d)) return null;
      return { shape, d, fill: colour(raw.fill, raw.fill === undefined ? "none" : "pale"), stroke: colour(raw.stroke, raw.stroke === undefined ? "ink" : "ink-light"), width: w };
    }
    case "polygon": {
      const points = typeof raw.points === "string" ? raw.points.trim().replace(/\s+/g, " ") : "";
      if (!points || points.length >= LIMITS.path || !POINTS_OK.test(points) || drawings.polyPoints(points).length < 3) return null;
      return { shape, points, fill, stroke, width: w };
    }
    default: {
      const text = str(raw.text, LIMITS.text);
      if (!text || !isNum(raw.x) || !isNum(raw.y)) return null;
      return { shape, x: x(raw.x), y: y(raw.y), text, size: isNum(raw.size) ? clamp(raw.size, 10, 32) : 16 };
    }
  }
}

// One label, cleaned, or null. `at` names "<symbol>.<anchor>" of a placed
// symbol; the point it resolves to is written beside it.
function label(raw, items, drawings, alias) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const text = str(raw.text, LIMITS.text);
  if (!text) return null;
  if (typeof raw.at === "string" && raw.at.trim()) {
    const parts = Scene.splitAt(raw.at.trim());
    if (!parts) return null;
    const symbol = symbolName(parts[0], drawings, alias);
    const anchor = key(parts[1]);
    const placed = items.find((it) => it.symbol === symbol);
    if (!placed || !drawings.anchors(symbol).includes(anchor)) return null;
    const p = Scene.anchorPoint(placed, anchor);
    return p ? { text, at: symbol + "." + anchor, x: p[0], y: p[1] } : null;
  }
  if (!isNum(raw.x) || !isNum(raw.y)) return null;
  return { text, at: "", x: x(raw.x), y: y(raw.y) };
}

// raw: the model's scene. text: the words on the page (kept for the caller's
// fallback). drawings: the symbol library. alias: an optional word to symbol
// name lookup for the kit's own words. Returns the clean scene or null.
function scene(raw, text, drawings, alias) {
  const lib = drawings || Drawings;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const items = [];
  for (const it of Array.isArray(raw.items) ? raw.items : []) {
    if (items.length >= LIMITS.items) break;
    const clean = item(it, lib, alias);
    if (clean) items.push(clean);
  }
  if (!items.length) return null;
  const labels = [];
  for (const l of Array.isArray(raw.labels) ? raw.labels : []) {
    if (labels.length >= LIMITS.labels) break;
    const clean = label(l, items, lib, alias);
    if (clean && !labels.some((o) => o.text.toLowerCase() === clean.text.toLowerCase())) labels.push(clean);
  }
  return { type: "scene", items, labels, label: str(raw.label, LIMITS.caption) };
}

module.exports = { scene, str, symbolName, COLOURS, SHAPES, LIMITS, WIDTH, HEIGHT };
