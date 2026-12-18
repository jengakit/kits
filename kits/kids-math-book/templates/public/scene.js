"use strict";

// A picture drawn for one page: symbols from the drawing library placed where
// the page needs them, simple shapes in named colours, straight arrows, and up
// to six labels that point at a named part of a symbol or at a point.
// The tables here (colours, shapes, limits) are also read by lib/scene.js on
// the server, so what the server keeps is exactly what this file can draw.
// The drawing helpers every picture uses live here too, so there is one copy.
// Pure functions: spec in, SVG text out.

(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./drawings.js"));
  else root.Scene = factory(root.Drawings);
})(this, function (Drawings) {
  var WIDTH = 400, HEIGHT = 260;
  var LIMITS = { items: 24, labels: 6, text: 24, path: 400, caption: 40, sizeMin: 4, sizeMax: 400 };
  // Colour names a picture may use. The hues are the jenga v3 facets already
  // in drawings.js; the neutrals are the paper, line and water tones.
  var COLOURS = {
    yellow: "#F7F04A", "yellow-light": "#FBF68E", "yellow-dark": "#C9C229",
    orange: "#E8963A", "orange-light": "#F2B673", "orange-dark": "#B46F22",
    green: "#3E8A2E", "green-light": "#6FAF60", "green-dark": "#2C6520",
    ink: "#111111", "ink-light": "#3A3935", white: "#FFFFFF",
    pale: "#ECEAE5", line: "#BDBAB2", grey: "#9A9994", brown: "#B46F22", water: "#E0E0DC", none: "none"
  };
  var SHAPES = ["circle", "ellipse", "rect", "line", "path", "polygon", "text"];
  var PATH_OK = /^[MmLlHhVvCcSsQqTtAaZz0-9 ,.\-]+$/;
  var POINTS_OK = /^[0-9 ,.\-]+$/;

  /* ---------- drawing helpers ---------- */
  var INK = "#171717", PILL = "#ECEAE5", ACTION = "#353430", WHITE = "#FFFFFF", LEADER = "#4D4C48";
  var FONT = "Albert Sans,system-ui,-apple-system,Segoe UI,Roboto,sans-serif";
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function r1(x) { return Math.round(x * 10) / 10; }
  var TEXT_FILLS = { "#171717": 1, "#4D4C48": 1, "#72716B": 1, "#FFFFFF": 1 };
  function text(x, y, s, size, o) {
    o = o || {};
    if (!TEXT_FILLS[o.fill]) o.fill = INK;
    return '<text x="' + r1(x) + '" y="' + r1(y) + '" font-size="' + size + '" font-weight="' + (o.w || 700) +
      '" fill="' + o.fill + '" text-anchor="' + (o.a || "middle") + '" font-family="' + FONT + '">' + esc(s) + "</text>";
  }
  function pop(s) { return '<g class="pop">' + s + "</g>"; }
  function faint(s, on) { return on ? '<g opacity="0.22">' + s + "</g>" : s; }
  function line(x1, y1, x2, y2, color, w, dash) {
    return '<line x1="' + r1(x1) + '" y1="' + r1(y1) + '" x2="' + r1(x2) + '" y2="' + r1(y2) + '" stroke="' + color +
      '" stroke-width="' + (w || 3) + '" stroke-linecap="round"' + (dash ? ' stroke-dasharray="' + dash + '"' : "") + "/>";
  }
  function rect(x, y, w, h, fill, stroke, rx, sw) {
    return '<rect x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(w) + '" height="' + r1(h) + '" rx="' + (rx || 0) +
      '" fill="' + fill + '" stroke="' + (stroke || "none") + '" stroke-width="' + (sw || 0) + '" stroke-linejoin="round"/>';
  }
  function circle(x, y, r, fill, stroke, sw) {
    return '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(r) + '" fill="' + fill + '" stroke="' + (stroke || "none") +
      '" stroke-width="' + (sw || 0) + '"/>';
  }
  function ellipse(x, y, rx, ry, fill, stroke, sw) {
    return '<ellipse cx="' + r1(x) + '" cy="' + r1(y) + '" rx="' + r1(rx) + '" ry="' + r1(ry) + '" fill="' + fill +
      '" stroke="' + (stroke || "none") + '" stroke-width="' + (sw || 0) + '"/>';
  }
  function poly(pts, fill, stroke, sw) {
    return '<polygon points="' + pts.map(function (p) { return r1(p[0]) + "," + r1(p[1]); }).join(" ") + '" fill="' + fill +
      '" stroke="' + (stroke || "none") + '" stroke-width="' + (sw || 0) + '" stroke-linejoin="round"/>';
  }
  function path(d, fill, stroke, sw) {
    return '<path d="' + d + '" fill="' + (fill || "none") + '" stroke="' + (stroke || "none") + '" stroke-width="' + (sw || 3) +
      '" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  function head(x, y, angle, color, size) {
    var s = size || 12, a1 = angle + 2.6, a2 = angle - 2.6;
    return poly([[x, y], [x + s * Math.cos(a1), y + s * Math.sin(a1)], [x + s * Math.cos(a2), y + s * Math.sin(a2)]], color, color, 2);
  }
  function arrow(x1, y1, x2, y2, color, w) {
    var a = Math.atan2(y2 - y1, x2 - x1), s = 10 + (w || 4);
    return line(x1, y1, x2 - (s - 4) * Math.cos(a), y2 - (s - 4) * Math.sin(a), color, w || 4) + head(x2, y2, a, color, s);
  }
  function curve(x1, y1, cx, cy, x2, y2, color, w) {
    var a = Math.atan2(y2 - cy, x2 - cx);
    return path("M" + r1(x1) + " " + r1(y1) + " Q" + r1(cx) + " " + r1(cy) + " " + r1(x2) + " " + r1(y2), "none", color, w || 4) +
      head(x2, y2, a, color, 14);
  }
  function fit(s, width, max) { return Math.max(12, Math.min(max, Math.floor(width / (Math.max(1, String(s).length) * 0.56)))); }

  // A word on a pill: light for every part, dark for the part of the open step.
  function pill(x, y, word, size, hot, anchor) {
    var w = String(word).length * size * 0.56 + 16, h = size + 10;
    var px = anchor === "end" ? x - w : anchor === "start" ? x : x - w / 2;
    var out = rect(px, y - h / 2, w, h, hot ? ACTION : PILL, "none", 8, 0) +
      text(px + w / 2, y + size * 0.36, word, size, { w: 600, fill: hot ? WHITE : INK });
    return hot ? pop(out) : out;
  }

  // A labelled point: a dot on the drawing, a leader line and the word on a pill.
  function callout(ax, ay, lx, ly, word, anchor, hot) {
    var room = anchor === "end" ? lx - 8 : anchor === "start" ? 392 - lx : 140;
    var size = fit(word, room - 16, 17), lc = hot ? ACTION : LEADER;
    var px = anchor === "end" ? lx - 4 : anchor === "start" ? lx + 4 : lx;
    return line(ax, ay, lx, ly, lc, 2.5) + circle(ax, ay, 4.5, lc, WHITE, 1.5) + pill(px, ly, word, size, hot, anchor);
  }

  var draw = {
    esc: esc, r1: r1, text: text, pop: pop, faint: faint, line: line, rect: rect, circle: circle, ellipse: ellipse, poly: poly,
    path: path, head: head, arrow: arrow, curve: curve, fit: fit, pill: pill, callout: callout, FONT: FONT
  };

  /* ---------- reading a scene ---------- */
  function hue(name, fallback) {
    return Object.prototype.hasOwnProperty.call(COLOURS, name) ? COLOURS[name] : COLOURS[fallback];
  }
  function num(v, fallback) { return typeof v === "number" && isFinite(v) ? v : fallback; }

  // Where a named part of a placed symbol sits on the canvas, or null.
  function anchorPoint(item, name) {
    if (!item || !Drawings || !Drawings.anchor) return null;
    var p = Drawings.anchor(item.symbol, name);
    if (!p) return null;
    var size = num(item.size, 100), k = size / 100, x = num(item.x, 200) - size / 2 + p[0] * k, y = num(item.y, 130) - size / 2 + p[1] * k;
    if (item.flip) x = 2 * num(item.x, 200) - x;
    return [r1(x), r1(y)];
  }

  // "bee.belly" split at its last full stop, so a symbol name may hold spaces.
  function splitAt(at) {
    var s = String(at || ""), i = s.lastIndexOf(".");
    return i > 0 ? [s.slice(0, i), s.slice(i + 1)] : null;
  }

  // The point a label names: an anchor of the first placed symbol of that
  // name, else its own point.
  function labelPoint(spec, label) {
    var parts = label.at ? splitAt(label.at) : null;
    if (parts) {
      var items = spec.items || [];
      for (var i = 0; i < items.length; i++) {
        if (items[i].symbol === parts[0]) {
          var p = anchorPoint(items[i], parts[1]);
          if (p) return p;
          break;
        }
      }
    }
    return typeof label.x === "number" && typeof label.y === "number" ? [label.x, label.y] : null;
  }

  function pointsOf(s) { return Drawings && Drawings.polyPoints ? Drawings.polyPoints(s) : []; }

  // The box round one item, used to keep the drawing clear of the label columns.
  function itemBox(it) {
    var w = num(it.width, 3) / 2, b;
    if (it.symbol) {
      var h = num(it.size, 100) / 2;
      return [it.x - h, it.y - h, it.x + h, it.y + h];
    }
    if (it.arrow || it.shape === "line") {
      return [Math.min(it.x1, it.x2) - w - 6, Math.min(it.y1, it.y2) - w - 6, Math.max(it.x1, it.x2) + w + 6, Math.max(it.y1, it.y2) + w + 6];
    }
    switch (it.shape) {
      case "circle": return [it.x - it.r, it.y - it.r, it.x + it.r, it.y + it.r];
      case "ellipse": return [it.x - it.rx, it.y - it.ry, it.x + it.rx, it.y + it.ry];
      case "rect": return [it.x, it.y, it.x + it.w, it.y + it.h];
      case "text":
        var half = String(it.text).length * it.size * 0.28;
        return [it.x - half, it.y - it.size, it.x + half, it.y + it.size * 0.3];
      case "path":
        b = Drawings && Drawings.pathBox ? Drawings.pathBox(it.d) : null;
        return b ? [b[0] - w, b[1] - w, b[2] + w, b[3] + w] : null;
      case "polygon":
        var pts = pointsOf(it.points);
        if (!pts.length) return null;
        b = [Infinity, Infinity, -Infinity, -Infinity];
        pts.forEach(function (p) { b = [Math.min(b[0], p[0]), Math.min(b[1], p[1]), Math.max(b[2], p[0]), Math.max(b[3], p[1])]; });
        return b;
      default: return null;
    }
  }
  function contentBox(items) {
    var out = null;
    (items || []).forEach(function (it) {
      var b = itemBox(it);
      if (!b || !b.every(isFinite)) return;
      out = out ? [Math.min(out[0], b[0]), Math.min(out[1], b[1]), Math.max(out[2], b[2]), Math.max(out[3], b[3])] : b.slice();
    });
    return out;
  }

  /* ---------- label layout ---------- */
  // Pills sit in a column on each side, outside the drawing.
  var COLUMN = { left: [8, 120], right: [280, 392] };
  var MIDDLE = [124, 276];
  var GAP = 6, TOP = 4, BOTTOM = HEIGHT - 4, ROOM = COLUMN.left[1] - COLUMN.left[0];

  // How a word sits on its pill: one line when it fits the column, else two.
  function pillShape(word) {
    var s = String(word), size, w;
    for (size = 15; size >= 12; size--) {
      w = s.length * size * 0.56 + 16;
      if (w <= ROOM) return { lines: [s], size: size, w: w, h: size + 10 };
    }
    var words = s.split(" ");
    if (words.length > 1) {
      var best = null;
      for (var i = 1; i < words.length; i++) {
        var a = words.slice(0, i).join(" "), b = words.slice(i).join(" "), long = Math.max(a.length, b.length);
        if (!best || long < best.long) best = { lines: [a, b], long: long };
      }
      size = Math.max(9, Math.min(14, Math.floor((ROOM - 16) / (best.long * 0.56))));
      return { lines: best.lines, size: size, w: Math.min(ROOM, best.long * size * 0.56 + 16), h: size * 2 + 12 };
    }
    size = Math.max(7, Math.floor((ROOM - 12) / (s.length * 0.56)));
    return { lines: [s], size: size, w: Math.min(ROOM, s.length * size * 0.56 + 12), h: size + 10 };
  }

  // When there are labels, the drawing is fitted clear of the columns that
  // hold pills: shrunk only as far as it must be, never enlarged.
  function fitting(spec, sides) {
    var box = contentBox(spec.items);
    if (!sides.left && !sides.right || !box) return [1, 0, 0];
    var lo = sides.left ? MIDDLE[0] : TOP, hi = sides.right ? MIDDLE[1] : WIDTH - TOP;
    var bw = Math.max(1, box[2] - box[0]), bh = Math.max(1, box[3] - box[1]);
    if (box[0] >= lo && box[2] <= hi && box[1] >= 0 && box[3] <= HEIGHT) return [1, 0, 0];
    var k = Math.min(1, (hi - lo) / bw, (BOTTOM - TOP) / bh);
    var cx = k * (box[0] + box[2]) / 2, halfX = k * bw / 2;
    var tx = Math.max(lo + halfX, Math.min(hi - halfX, cx)) - cx;
    var cy = k * (box[1] + box[3]) / 2, halfY = k * bh / 2;
    var ty = Math.max(TOP + halfY, Math.min(BOTTOM - halfY, cy)) - cy;
    return [k, tx, ty];
  }

  // Each label's point, side and pill place. Labels go to the side nearer their
  // point, at most three a side, ordered top to bottom by the point.
  function layout(spec) {
    var rows = [];
    (spec.labels || []).forEach(function (l, i) {
      var p = labelPoint(spec, l);
      if (p) rows.push({ index: i, text: l.text, raw: p, side: p[0] < WIDTH / 2 ? "left" : "right", pill: pillShape(l.text) });
    });
    function on(side) { return rows.filter(function (r) { return r.side === side; }); }
    var max = Math.max(3, Math.ceil(rows.length / 2));
    while (on("left").length > max) {
      on("left").sort(function (a, b) { return b.raw[0] - a.raw[0]; })[0].side = "right";
    }
    while (on("right").length > max) {
      on("right").sort(function (a, b) { return a.raw[0] - b.raw[0]; })[0].side = "left";
    }
    var f = fitting(spec, { left: on("left").length > 0, right: on("right").length > 0 });
    rows.forEach(function (r) { r.point = [r1(f[0] * r.raw[0] + f[1]), r1(f[0] * r.raw[1] + f[2])]; });
    ["left", "right"].forEach(function (side) {
      var col = on(side).sort(function (a, b) { return a.point[1] - b.point[1] || a.index - b.index; }), i;
      for (i = 0; i < col.length; i++) {
        var h = col[i].pill.h, y = Math.max(TOP + h / 2, Math.min(BOTTOM - h / 2, col[i].point[1]));
        if (i > 0) y = Math.max(y, col[i - 1].y + (col[i - 1].pill.h + h) / 2 + GAP);
        col[i].y = y;
      }
      for (i = col.length - 1; i >= 0; i--) {
        var limit = i === col.length - 1 ? BOTTOM - col[i].pill.h / 2 : col[i + 1].y - (col[i + 1].pill.h + col[i].pill.h) / 2 - GAP;
        col[i].y = Math.min(col[i].y, limit);
      }
      col.forEach(function (r) {
        r.x = side === "left" ? COLUMN.left[1] - r.pill.w : COLUMN.right[0];
      });
    });
    return { fit: f, rows: rows };
  }

  function pillAt(r, hot) {
    var p = r.pill, top = r.y - p.h / 2, out = rect(r.x, top, p.w, p.h, hot ? ACTION : PILL, "none", 8, 0);
    p.lines.forEach(function (t, i) {
      var base = top + 5 + p.size * (i + 1) + i * 2 - p.size * 0.18;
      out += text(r.x + p.w / 2, base, t, p.size, { w: 600, fill: hot ? WHITE : INK });
    });
    return hot ? pop(out) : out;
  }

  /* ---------- drawing a scene ---------- */
  function drawItem(it) {
    if (it.symbol) {
      if (!Drawings || !Drawings.has(it.symbol)) return "";
      var g = Drawings.place(it.symbol, it.x, it.y, it.size);
      return it.flip ? '<g transform="translate(' + r1(2 * it.x) + ' 0) scale(-1 1)">' + g + "</g>" : g;
    }
    var fill = hue(it.fill, "pale"), stroke = hue(it.stroke, "ink-light"), w = num(it.width, 3);
    if (it.arrow) return arrow(it.x1, it.y1, it.x2, it.y2, hue(it.stroke, "ink"), num(it.width, 4));
    switch (it.shape) {
      case "circle": return circle(it.x, it.y, it.r, fill, stroke, w);
      case "ellipse": return ellipse(it.x, it.y, it.rx, it.ry, fill, stroke, w);
      case "rect": return rect(it.x, it.y, it.w, it.h, fill, stroke, num(it.r, 0), w);
      case "line": return line(it.x1, it.y1, it.x2, it.y2, hue(it.stroke, "ink"), w);
      case "path": return path(it.d, fill, stroke, w);
      case "polygon": return poly(pointsOf(it.points), fill, stroke, w);
      case "text": return text(it.x, it.y, it.text, num(it.size, 16), { w: 600 });
      default: return "";
    }
  }

  function stages(spec) { return spec && Array.isArray(spec.labels) ? spec.labels.length : 0; }

  // st: null for a plain page, else how many steps are open. Every item is
  // drawn at every stage; stage k darkens the pill of label k.
  // The part of the canvas the picture uses: every drawn item and every pill,
  // padded, at least 200 by 120 and never past the canvas, so a small drawing
  // fills its card. As [x, y, width, height] for the viewBox.
  var PAD = 12, MIN_W = 200, MIN_H = 120;
  function frame(spec, lay) {
    var f = lay.fit, box = contentBox(spec.items);
    if (box) box = [f[0] * box[0] + f[1], f[0] * box[1] + f[2], f[0] * box[2] + f[1], f[0] * box[3] + f[2]];
    lay.rows.forEach(function (r) {
      var parts = [[r.x, r.y - r.pill.h / 2, r.x + r.pill.w, r.y + r.pill.h / 2], [r.point[0] - 6, r.point[1] - 6, r.point[0] + 6, r.point[1] + 6]];
      parts.forEach(function (b) { box = box ? [Math.min(box[0], b[0]), Math.min(box[1], b[1]), Math.max(box[2], b[2]), Math.max(box[3], b[3])] : b; });
    });
    if (!box) return [0, 0, WIDTH, HEIGHT];
    function span(lo, hi, min, max) {
      lo = Math.max(0, lo - PAD); hi = Math.min(max, hi + PAD);
      var grow = Math.max(0, Math.min(min, max) - (hi - lo));
      lo -= grow / 2; hi += grow / 2;
      if (lo < 0) { hi -= lo; lo = 0; }
      if (hi > max) { lo -= hi - max; hi = max; }
      return [Math.max(0, lo), Math.min(max, hi)];
    }
    var x = span(box[0], box[2], MIN_W, WIDTH), y = span(box[1], box[3], MIN_H, HEIGHT);
    return [r1(x[0]), r1(y[0]), r1(x[1] - x[0]), r1(y[1] - y[0])];
  }

  function picture(spec, st) {
    var lay = layout(spec), f = lay.fit, body = "", leads = "", pills = "";
    (spec.items || []).forEach(function (it) { body += drawItem(it); });
    if (f[0] !== 1 || f[1] || f[2]) body = '<g transform="translate(' + r1(f[1]) + " " + r1(f[2]) + ") scale(" + Math.round(f[0] * 1000) / 1000 + ')">' + body + "</g>";
    lay.rows.forEach(function (r) {
      var hot = st !== null && st !== undefined && st === r.index + 1, lc = hot ? ACTION : LEADER;
      var ex = r.side === "left" ? r.x + r.pill.w : r.x;
      leads += line(r.point[0], r.point[1], ex, r.y, lc, 2.5) + circle(r.point[0], r.point[1], 4.5, lc, WHITE, 1.5);
      pills += pillAt(r, hot);
    });
    return { body: body + leads + pills, box: frame(spec, lay) };
  }

  function svg(spec, stage) {
    var st = stage === undefined || stage === null ? null : Math.max(0, Math.min(stages(spec), Math.floor(Number(stage)) || 0));
    var made = picture(spec || {}, st);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + made.box.join(" ") + '" preserveAspectRatio="xMidYMid meet" focusable="false">' +
      made.body + "</svg>";
  }

  function list(a) { return a.length > 1 ? a.slice(0, -1).join(", ") + " and " + a[a.length - 1] : a.join(""); }

  function describe(spec) {
    if (!spec) return "";
    if (spec.label) return spec.label;
    var names = [];
    (spec.items || []).forEach(function (it) { if (it.symbol && names.indexOf(it.symbol) < 0) names.push(it.symbol); });
    var words = (spec.labels || []).map(function (l) { return l.text; });
    return (names.length ? "A drawing of " + list(names) : "A drawing") + (words.length ? " with " + list(words) : "");
  }

  return {
    WIDTH: WIDTH, HEIGHT: HEIGHT, LIMITS: LIMITS, COLOURS: COLOURS, SHAPES: SHAPES, PATH_OK: PATH_OK, POINTS_OK: POINTS_OK,
    draw: draw, anchorPoint: anchorPoint, splitAt: splitAt, labelPoint: labelPoint, layout: layout, stages: stages,
    picture: picture, svg: svg, describe: describe
  };
});
