"use strict";

// The shared app shell loads this file before scene.js and pictures.js. The
// maths picture library draws counters, blocks and shapes itself, and a scene
// is drawn from shapes, arrows and labels at points, so this kit carries no
// drawn symbols: the set is empty and every lookup says so. The measuring
// helpers are kept, since a scene uses them to check and place its shapes.

(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Drawings = factory();
})(this, function () {
  function has() { return false; }
  function symbol() { return ""; }
  function place() { return ""; }
  function shapes() { return 0; }
  function box() { return null; }
  function boxes() { return []; }
  // No symbol, so no named part to point at.
  function anchors() { return []; }
  function anchor() { return null; }

  /* ---------- measuring ---------- */
  // The points a path passes through and the points that pull its curves. The
  // pulling points bound a curve from outside, so a box built from both holds
  // the whole drawn path.
  var ARGS = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };
  function pathPoints(d) {
    var tokens = String(d).match(/[MmLlHhVvCcSsQqTtAaZz]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g) || [];
    var on = [], pull = [], x = 0, y = 0, sx = 0, sy = 0, cmd = "", i = 0, a, rel, k;
    function num() { var v = Number(tokens[i++]); return isFinite(v) ? v : 0; }
    while (i < tokens.length) {
      if (/[A-Za-z]/.test(tokens[i])) cmd = tokens[i++];
      if (!cmd) return { on: on, pull: pull };
      rel = cmd === cmd.toLowerCase();
      k = cmd.toLowerCase();
      if (k === "z") { x = sx; y = sy; on.push([x, y]); cmd = ""; continue; }
      if (i + ARGS[k] > tokens.length) break;
      a = [];
      for (var j = 0; j < ARGS[k]; j++) a.push(num());
      var bx = rel ? x : 0, by = rel ? y : 0;
      if (k === "h") x = bx + a[0];
      else if (k === "v") y = by + a[0];
      else if (k === "a") {
        var r = Math.max(Math.abs(a[0]), Math.abs(a[1]));
        pull.push([x - r, y - r], [x + r, y + r]);
        x = bx + a[5]; y = by + a[6];
        pull.push([x - r, y - r], [x + r, y + r]);
      } else {
        for (var p = 0; p < a.length - 2; p += 2) pull.push([bx + a[p], by + a[p + 1]]);
        x = bx + a[a.length - 2]; y = by + a[a.length - 1];
      }
      on.push([x, y]);
      if (k === "m") { sx = x; sy = y; cmd = rel ? "l" : "L"; }
    }
    return { on: on, pull: pull };
  }
  function grow(box, x, y, pad) {
    pad = pad || 0;
    box[0] = Math.min(box[0], x - pad); box[1] = Math.min(box[1], y - pad);
    box[2] = Math.max(box[2], x + pad); box[3] = Math.max(box[3], y + pad);
    return box;
  }
  function empty() { return [Infinity, Infinity, -Infinity, -Infinity]; }
  // The box [x0, y0, x1, y1] round any path, or null when it draws nothing.
  function pathBox(d) {
    var pts = pathPoints(d), box = empty();
    pts.on.concat(pts.pull).forEach(function (q) { grow(box, q[0], q[1]); });
    return isFinite(box[0]) ? box : null;
  }
  function polyPoints(points) {
    var v = String(points).match(/-?(?:\d+\.?\d*|\.\d+)/g) || [], out = [];
    for (var i = 0; i + 1 < v.length; i += 2) out.push([Number(v[i]), Number(v[i + 1])]);
    return out;
  }

  return {
    has: has, symbol: symbol, place: place, shapes: shapes, names: [], PALETTE: [],
    box: box, boxes: boxes, pathBox: pathBox, pathPoints: pathPoints, polyPoints: polyPoints, anchor: anchor, anchors: anchors
  };
});
