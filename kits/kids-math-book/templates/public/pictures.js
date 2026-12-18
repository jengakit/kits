"use strict";

// The picture library. Each picture is drawn as SVG from a small spec of
// numbers, so it is always correct and always present. A picture may have
// stages (jumps, rows, pieces): stage 0 is the empty start, the last stage is
// the finished picture. Pure functions: spec in, SVG text out. A picture drawn
// for one page out of shapes, arrows and labels lives in scene.js.

(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./scene.js"));
  else root.Pictures = factory(root.Scene);
})(this, function (Scene) {
  // Colours are the jenga v3 tokens and facet hues only. Facet hues draw
  // counters, blocks, shapes and markers; neutrals draw lines and labels.
  // Words are drawn in the text tokens only, never in a facet hue.
  var C = {
    ink: "#111111", text: "#171717", muted: "#4D4C48", line: "#BDBAB2", sunken: "#ECEAE5", white: "#FFFFFF",
    orange: "#E8963A", orangeL: "#F2B673", orangeD: "#B46F22",
    green: "#3E8A2E", greenL: "#6FAF60", greenD: "#2C6520",
    yellow: "#F7F04A", yellowL: "#FBF68E", yellowD: "#C9C229", blackL: "#3A3935"
  };
  var ACCENT = [C.orange, C.green, C.yellow, C.blackL];
  var PALE = [C.orangeL, C.greenL, C.yellowL, C.sunken];
  var DARK = [C.orangeD, C.greenD, C.yellowD, C.ink];
  var FONT = "Albert Sans,system-ui,-apple-system,Segoe UI,Roboto,sans-serif";
  var TYPES = ["fraction_circle", "fraction_bar", "number_line", "array", "groups", "ten_frame", "shapes",
    "pattern", "bar_model", "clock", "ruler", "scale", "balance", "scene"];

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function r1(x) { return Math.round(x * 10) / 10; }
  function num(v, d) { return typeof v === "number" && isFinite(v) ? v : d; }
  var TEXT_FILLS = { "#171717": 1, "#4D4C48": 1, "#FFFFFF": 1 };
  function text(x, y, s, size, o) {
    o = o || {};
    return '<text x="' + r1(x) + '" y="' + r1(y) + '" font-size="' + size + '" font-weight="' + (o.w || 700) +
      '" fill="' + (TEXT_FILLS[o.fill] ? o.fill : C.text) + '" text-anchor="' + (o.a || "middle") + '" font-family="' + FONT + '">' + esc(s) + "</text>";
  }
  function pop(s) { return '<g class="pop">' + s + "</g>"; }
  // A word on a pill: the sunken token behind the text token.
  function pill(x, y, s, size) {
    var w = String(s).length * size * 0.58 + 16, h = size + 10;
    return rect(x - w / 2, y - size * 0.82 - 5, w, h, C.sunken, "none", h / 2, 0) + text(x, y, s, size, { w: 700 });
  }
  function plural(n, one, many) { return n + " " + (n === 1 ? one : many); }
  function arr(v) { return Array.isArray(v) ? v : []; }

  function line(x1, y1, x2, y2, color, w) {
    return '<line x1="' + r1(x1) + '" y1="' + r1(y1) + '" x2="' + r1(x2) + '" y2="' + r1(y2) + '" stroke="' + color +
      '" stroke-width="' + (w || 3) + '" stroke-linecap="round"/>';
  }
  function rect(x, y, w, h, fill, stroke, rx, sw) {
    return '<rect x="' + r1(x) + '" y="' + r1(y) + '" width="' + r1(w) + '" height="' + r1(h) + '" rx="' + (rx || 0) +
      '" fill="' + fill + '" stroke="' + (stroke || "none") + '" stroke-width="' + (sw || 3) + '" stroke-linejoin="round"/>';
  }
  function circle(x, y, r, fill, stroke, sw) {
    return '<circle cx="' + r1(x) + '" cy="' + r1(y) + '" r="' + r1(r) + '" fill="' + fill + '" stroke="' + (stroke || "none") +
      '" stroke-width="' + (sw || 3) + '"/>';
  }
  function poly(pts, fill, stroke, sw) {
    return '<polygon points="' + pts.map(function (p) { return r1(p[0]) + "," + r1(p[1]); }).join(" ") + '" fill="' + fill +
      '" stroke="' + stroke + '" stroke-width="' + (sw || 4) + '" stroke-linejoin="round"/>';
  }
  function capSize(s) { return Math.max(17, Math.min(28, Math.floor(372 / (Math.max(1, s.length) * 0.56)))); }

  /* ---------- fractions ---------- */
  function slice(cx, cy, r, i, n) {
    var a0 = -Math.PI / 2 + 2 * Math.PI * i / n, a1 = -Math.PI / 2 + 2 * Math.PI * (i + 1) / n;
    return "M" + r1(cx) + " " + r1(cy) + " L" + r1(cx + r * Math.cos(a0)) + " " + r1(cy + r * Math.sin(a0)) +
      " A" + r + " " + r + " 0 " + (a1 - a0 > Math.PI + 1e-9 ? 1 : 0) + " 1 " + r1(cx + r * Math.cos(a1)) + " " + r1(cy + r * Math.sin(a1)) + " Z";
  }
  function fracText(top, bottom, x) {
    return text(x, 122, top, 58) + line(x - 42, 138, x + 42, 138, C.ink, 5) + text(x, 196, bottom, 58);
  }
  var fractionCircle = {
    stages: function (s) { return s.shaded; },
    draw: function (s, st) {
      var n = s.parts, fill = Math.min(st, s.shaded), body = "";
      if (n === 1) {
        body += circle(130, 130, 84, fill ? C.orange : C.sunken, C.ink, 4);
      } else {
        for (var i = 0; i < n; i++) {
          var p = '<path d="' + slice(130, 130, 84, i, n) + '" fill="' + (i < fill ? C.orange : C.sunken) + '" stroke="' + C.ink + '" stroke-width="4" stroke-linejoin="round"/>';
          body += i === fill - 1 && st > 0 ? pop(p) : p;
        }
      }
      body += fracText(fill, n, 310);
      return { body: body, caption: plural(fill, "part", "parts") + " out of " + n + " equal parts" };
    }
  };
  var fractionBar = {
    stages: function (s) { return s.shaded; },
    draw: function (s, st) {
      var n = s.parts, fill = Math.min(st, s.shaded), w = 360 / n, body = "";
      for (var i = 0; i < n; i++) {
        var c = rect(20 + i * w, 70, w, 84, i < fill ? C.orange : C.sunken, C.ink, 0, 4);
        body += i === fill - 1 && st > 0 ? pop(c) : c;
      }
      body += text(200, 208, fill + "/" + n, 54);
      return { body: body, caption: plural(fill, "part", "parts") + " out of " + n + " equal parts" };
    }
  };

  /* ---------- number line ---------- */
  function numberLine(s, st) {
    var lo = s.min, hi = s.max, span = hi - lo, y0 = 150;
    function X(v) { return 30 + (v - lo) / span * 340; }
    var every = span <= 12 ? 1 : span <= 24 ? 2 : 5, body = line(24, y0, 376, y0, C.ink, 5), i, v;
    for (v = lo; v <= hi; v++) {
      body += line(X(v), y0 - 9, X(v), y0 + 9, C.ink, 3);
      if (v % every === 0 || v === lo) body += text(X(v), y0 + 36, v, 20, { w: 600, fill: C.muted });
    }
    arr(s.marks).forEach(function (m) { body += circle(X(m), y0, 9, C.yellow, C.ink, 2); });
    var jumps = arr(s.jumps), shown = Math.min(st, jumps.length), cur = s.start, tags = "", placed = [];
    for (i = 0; i < shown; i++) {
      var to = cur + jumps[i], x1 = X(cur), x2 = X(to), mid = (x1 + x2) / 2, h = 36 + Math.min(Math.abs(x2 - x1) * 0.22, 34);
      var col = i % 2 ? C.green : C.orange, dir = x2 >= x1 ? 1 : -1;
      var g = '<path d="M' + r1(x1) + " " + (y0 - 8) + " Q" + r1(mid) + " " + r1(y0 - 8 - h * 1.7) + " " + r1(x2) + " " + (y0 - 8) +
        '" fill="none" stroke="' + col + '" stroke-width="5" stroke-linecap="round"/>' +
        poly([[x2, y0 - 6], [x2 - 8, y0 - 20], [x2 + 8, y0 - 20]], col, col, 2);
      body += i === shown - 1 ? pop(g) : g;
      // The jump's number sits on a pill above its arc, lifted clear of any pill already placed.
      var word = (jumps[i] > 0 ? "+" : "-") + Math.abs(jumps[i]), pw = word.length * 22 * 0.58 + 16, ty = y0 - 8 - h * 0.85 - 8;
      for (var tries = 0; tries < 6 && placed.some(function (q) { return Math.abs(q[0] - mid) < (q[2] + pw) / 2 + 2 && Math.abs(q[1] - ty) < 34; }); tries++) ty -= 34;
      placed.push([mid, ty, pw]);
      tags += i === shown - 1 ? pop(pill(mid, Math.max(26, ty), word, 22)) : pill(mid, Math.max(26, ty), word, 22);
      cur = to;
    }
    body += tags;
    var last = shown === jumps.length && jumps.length > 0;
    if (jumps.length) {
      body += circle(X(cur), y0, 11, last ? C.green : C.orange, C.ink, 3);
      body += text(X(cur), y0 + 66, cur, 30);
    }
    var cap = jumps.length ? (last ? "Start at " + s.start + ", land on " + cur : "Start at " + s.start) : "";
    return { body: body, caption: cap };
  }
  var numberLineLib = { stages: function (s) { return arr(s.jumps).length; }, draw: numberLine };

  /* ---------- arrays and groups ---------- */
  var arrayLib = {
    stages: function (s) { return s.rows; },
    draw: function (s, st) {
      var rows = s.rows, cols = s.cols, show = Math.min(st, rows);
      var cell = Math.min(Math.floor(340 / cols), Math.floor(168 / rows), 44), gw = cols * cell;
      var x0 = (400 - gw) / 2 + cell / 2, y0 = 48 + (170 - rows * cell) / 2 + cell / 2, body = "";
      for (var r = 0; r < show; r++) {
        var g = "";
        for (var c = 0; c < cols; c++) g += circle(x0 + c * cell, y0 + r * cell, cell * 0.38, ACCENT[r % 3], C.ink, 2);
        body += r === show - 1 ? pop(g) : g;
      }
      var cap = show === 0 ? "" : show < rows ? plural(show, "row", "rows") + " of " + cols : rows + " × " + cols + " = " + rows * cols;
      return { body: body, caption: cap };
    }
  };
  var groupsLib = {
    stages: function (s) { return s.groups; },
    draw: function (s, st) {
      var g = s.groups, e = s.each, show = Math.min(st, g), perRow = g <= 4 ? g : 4, nr = Math.ceil(g / perRow);
      var cw = 380 / perRow, ch = 176 / nr, rr = Math.min(cw / 2 - 6, ch / 2 - 4), body = "";
      var cols = e <= 4 ? e : Math.ceil(e / 2), rws = Math.ceil(e / cols);
      var sp = Math.min(rr * 1.5 / cols, rr * 1.5 / rws, 34);
      for (var i = 0; i < show; i++) {
        var cx = 10 + cw * ((i % perRow) + 0.5), cy = 46 + ch * (Math.floor(i / perRow) + 0.5), col = i % 4;
        var part = circle(cx, cy, rr, PALE[col], DARK[col], 4);
        for (var k = 0; k < e; k++) {
          part += circle(cx + ((k % cols) - (cols - 1) / 2) * sp, cy + (Math.floor(k / cols) - (rws - 1) / 2) * sp, sp * 0.4, ACCENT[col], C.ink, 1.5);
        }
        body += i === show - 1 ? pop(part) : part;
      }
      var cap = show === 0 ? "" : show < g ? plural(show, "group", "groups") + " of " + e
        : s.mode === "share" ? g * e + " ÷ " + g + " = " + e : g + " × " + e + " = " + g * e;
      return { body: body, caption: cap };
    }
  };

  /* ---------- ten frames ---------- */
  function frame(x, y, cell, count, color, crossFrom) {
    var out = "", i;
    for (i = 0; i < 10; i++) out += rect(x + (i % 5) * cell, y + Math.floor(i / 5) * cell, cell, cell, C.white, C.ink, 0, 3);
    for (i = 0; i < count; i++) {
      var cx = x + (i % 5) * cell + cell / 2, cy = y + Math.floor(i / 5) * cell + cell / 2, gone = crossFrom !== undefined && i >= crossFrom;
      out += circle(cx, cy, cell * 0.36, gone ? C.line : color, C.ink, 2);
      if (gone) out += line(cx - 10, cy - 10, cx + 10, cy + 10, C.ink, 4) + line(cx + 10, cy - 10, cx - 10, cy + 10, C.ink, 4);
    }
    return out;
  }
  var tenFrame = {
    stages: function () { return 2; },
    draw: function (s, st) {
      var body, cap = "";
      if (s.op === "take") {
        body = frame(95, 70, 42, st >= 1 ? s.a : 0, C.orange, st >= 2 ? s.a - s.b : undefined);
        if (st >= 2) cap = s.a + " − " + s.b + " = " + (s.a - s.b); else if (st === 1) cap = String(s.a);
      } else {
        body = frame(105, 46, 38, st >= 1 ? s.a : 0, C.orange) + frame(105, 140, 38, st >= 2 ? s.b : 0, C.green) + text(66, 152, "+", 48);
        if (st >= 2) cap = s.a + " + " + s.b + " = " + (s.a + s.b); else if (st === 1) cap = String(s.a);
      }
      return { body: body, caption: cap };
    }
  };

  /* ---------- shapes ---------- */
  var SIDES = { triangle: 3, square: 4, rectangle: 4, rhombus: 4, pentagon: 5, hexagon: 6, octagon: 8, circle: 0 };
  function shapePoints(name, cx, cy, r) {
    var n = SIDES[name], pts = [], i, a;
    if (name === "triangle") return [[cx, cy - r], [cx + r * 0.95, cy + r * 0.75], [cx - r * 0.95, cy + r * 0.75]];
    if (name === "square") { var q = r * 0.85; return [[cx - q, cy - q], [cx + q, cy - q], [cx + q, cy + q], [cx - q, cy + q]]; }
    if (name === "rectangle") { var w = r * 1.1, h = r * 0.7; return [[cx - w, cy - h], [cx + w, cy - h], [cx + w, cy + h], [cx - w, cy + h]]; }
    if (name === "rhombus") return [[cx, cy - r], [cx + r * 0.8, cy], [cx, cy + r], [cx - r * 0.8, cy]];
    for (i = 0; i < n; i++) {
      a = (-90 + (n % 2 === 0 ? 180 / n : 0) + 360 * i / n) * Math.PI / 180;
      pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
    }
    return pts;
  }
  var shapesLib = {
    stages: function (s) { return s.shapes.length; },
    draw: function (s, st) {
      var k = s.shapes.length, show = Math.min(st, k), cw = 380 / k, r = Math.min(cw / 2 - 12, 56), body = "";
      for (var i = 0; i < show; i++) {
        var name = s.shapes[i], cx = 10 + cw * (i + 0.5), cy = 98, col = i % 4, g = "", fs = k >= 3 ? 20 : 24;
        if (name === "circle") g += circle(cx, cy, r, PALE[col], DARK[col], 5);
        else {
          var pts = shapePoints(name, cx, cy, r);
          g += poly(pts, PALE[col], DARK[col], 5);
          pts.forEach(function (p) { g += circle(p[0], p[1], 6, C.ink, C.white, 2); });
        }
        g += text(cx, 184, name, fs + 2) +
          text(cx, 206, name === "circle" ? "1 round side" : plural(SIDES[name], "side", "sides"), Math.max(17, fs - 3), { w: 600, fill: C.muted }) +
          text(cx, 228, plural(SIDES[name], "corner", "corners"), Math.max(17, fs - 3), { w: 600, fill: C.muted });
        body += i === show - 1 ? pop(g) : g;
      }
      return { body: body, caption: "" };
    }
  };

  /* ---------- patterns ---------- */
  var TOKEN_COLOR = { orange: C.orange, green: C.green, yellow: C.yellow, black: C.ink };
  var SHAPE_TOKEN = { circle: C.orange, square: C.green, triangle: C.blackL, star: C.yellow };
  function token(name, cx, cy, r) {
    if (TOKEN_COLOR[name]) return circle(cx, cy, r, TOKEN_COLOR[name], C.ink, 3);
    if (name === "circle") return circle(cx, cy, r, SHAPE_TOKEN.circle, C.ink, 3);
    if (name === "square") return rect(cx - r, cy - r, 2 * r, 2 * r, SHAPE_TOKEN.square, C.ink, 4, 3);
    if (name === "triangle") return poly([[cx, cy - r], [cx + r, cy + r * 0.85], [cx - r, cy + r * 0.85]], SHAPE_TOKEN.triangle, C.ink, 3);
    if (name === "star") {
      var pts = [], i, a, rad;
      for (i = 0; i < 10; i++) { a = (-90 + 36 * i) * Math.PI / 180; rad = i % 2 ? r * 0.45 : r * 1.1; pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]); }
      return poly(pts, SHAPE_TOKEN.star, C.ink, 3);
    }
    return "";
  }
  var patternLib = {
    stages: function (s) { return s.items[s.items.length - 1] === "?" ? 1 : 0; },
    draw: function (s, st) {
      var items = s.items, n = items.length, cell = Math.min(64, 372 / n), r = cell * 0.36, body = "", cap = "";
      var x0 = (400 - n * cell) / 2 + cell / 2, y = 110;
      items.forEach(function (name, i) {
        var cx = x0 + i * cell;
        if (name === "?") {
          if (st >= 1 && s.answer) body += pop(rect(cx - r - 4, y - r - 4, 2 * r + 8, 2 * r + 8, C.white, C.green, 8, 4) + token(s.answer, cx, y, r));
          else body += rect(cx - r - 4, y - r - 4, 2 * r + 8, 2 * r + 8, C.white, C.ink, 8, 3).replace("/>", ' stroke-dasharray="7 5"/>') + text(cx, y + r * 0.5, "?", Math.round(r * 1.7));
        } else body += token(name, cx, y, r);
      });
      if (s.period > 0 && s.period < n) {
        var xa = x0 - cell / 2 + 4, xb = x0 + (s.period - 1) * cell + cell / 2 - 4, yb = y + cell * 0.7;
        body += '<path d="M' + r1(xa) + " " + r1(yb) + " v10 H" + r1(xb) + " v-10" + '" fill="none" stroke="' + C.muted + '" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
          text((xa + xb) / 2, yb + 38, "repeats", 24, { fill: C.muted });
      }
      if (items[n - 1] === "?") cap = st >= 1 && s.answer ? "Next: " + s.answer : "What comes next?";
      return { body: body, caption: cap };
    }
  };

  /* ---------- bar model ---------- */
  var barModel = {
    stages: function (s) { return s.parts.length + 1; },
    draw: function (s, st) {
      var parts = s.parts, n = parts.length, total = 0, body = "", i, full = st >= n + 1;
      parts.forEach(function (p) { total += p.value; });
      var ws = parts.map(function (p) { return Math.max(70, p.value / total * 360); });
      var sum = ws.reduce(function (a, b) { return a + b; }, 0), x = 20;
      ws = ws.map(function (w) { return w * 360 / sum; });
      var unknownIdx = s.unknown;
      if (st >= 1) {
        var topTxt = unknownIdx === n && !full ? "?" : String(total);
        body += pop(rect(20, 58, 360, 52, C.sunken, C.blackL, 10, 4) + text(200, 94, topTxt, 34));
        body += '<path d="M20 116 v8 H380 v-8" fill="none" stroke="' + C.muted + '" stroke-width="3"/>';
      }
      for (i = 0; i < n; i++) {
        if (i < st) {
          var hide = unknownIdx === i && !full;
          var g = rect(x, 134, ws[i], 56, PALE[i % 4], DARK[i % 4], 10, 4) + text(x + ws[i] / 2, 172, hide ? "?" : parts[i].value, 34);
          if (parts[i].label) g += text(x + ws[i] / 2, 216, parts[i].label, ws[i] < 100 ? 18 : 22, { w: 600, fill: C.muted });
          body += i === st - 1 ? pop(g) : g;
        }
        x += ws[i];
      }
      return { body: body, caption: full ? parts.map(function (p) { return p.value; }).join(" + ") + " = " + total : "" };
    }
  };

  /* ---------- clock ---------- */
  var clock = {
    stages: function () { return 0; },
    draw: function (s) {
      var cx = 200, cy = 124, r = 84, body = circle(cx, cy, r + 8, C.white, C.ink, 6), i;
      for (i = 0; i < 60; i++) {
        var a = i * 6 * Math.PI / 180, big = i % 5 === 0;
        body += line(cx + (r - (big ? 12 : 6)) * Math.sin(a), cy - (r - (big ? 12 : 6)) * Math.cos(a), cx + r * Math.sin(a), cy - r * Math.cos(a), big ? C.ink : C.line, big ? 4 : 2);
      }
      for (i = 1; i <= 12; i++) {
        var b = i * 30 * Math.PI / 180;
        body += text(cx + (r - 24) * Math.sin(b), cy - (r - 24) * Math.cos(b) + 7, i, 20);
      }
      var ha = ((s.hour % 12) + s.minute / 60) * 30 * Math.PI / 180, ma = s.minute * 6 * Math.PI / 180;
      body += line(cx, cy, cx + 32 * Math.sin(ha), cy - 32 * Math.cos(ha), C.ink, 9) +
        line(cx, cy, cx + 46 * Math.sin(ma), cy - 46 * Math.cos(ma), C.orange, 6) + circle(cx, cy, 7, C.ink);
      var m = s.minute, h = s.hour, nh = h % 12 + 1, words;
      if (m === 0) words = h + " o'clock"; else if (m === 30) words = "half past " + h; else if (m === 15) words = "quarter past " + h;
      else if (m === 45) words = "quarter to " + nh; else words = h + ":" + (m < 10 ? "0" + m : m);
      return { body: body, caption: words };
    }
  };

  /* ---------- ruler and scale ---------- */
  var ruler = {
    stages: function () { return 2; },
    draw: function (s, st) {
      var total = Math.max(s.length + 2, 6), unit = 340 / total, x0 = 30, body = rect(20, 128, 360, 62, C.yellowL, C.ink, 6, 3), i;
      var every = total > 12 ? 2 : 1;
      for (i = 0; i <= total; i++) {
        body += line(x0 + i * unit, 128, x0 + i * unit, 150, C.ink, 3);
        if (i < total) body += line(x0 + (i + 0.5) * unit, 128, x0 + (i + 0.5) * unit, 140, C.ink, 2);
        if (i % every === 0) body += text(x0 + i * unit, 176, i, 20);
      }
      if (st >= 1) {
        var w = s.length * unit;
        body += pop(rect(x0, 82, w, 34, C.orangeL, C.orangeD, 8, 4) + text(x0 + w / 2, 105, s.item || "", 20));
      }
      var cap = "";
      if (st >= 2) {
        var xe = x0 + s.length * unit;
        body += pop(line(x0, 208, xe, 208, C.green, 5) + line(x0, 198, x0, 218, C.green, 5) + line(xe, 198, xe, 218, C.green, 5));
        cap = s.length + " cm long";
      }
      return { body: body, caption: cap };
    }
  };
  var scaleLib = {
    stages: function () { return 1; },
    draw: function (s, st) {
      var cx = 200, cy = 200, r = 128, body = "", k;
      function P(t, rad) { var th = Math.PI * (1 - t); return [cx + rad * Math.cos(th), cy - rad * Math.sin(th)]; }
      body += '<path d="M' + (cx - r) + " " + cy + " A" + r + " " + r + " 0 0 1 " + (cx + r) + " " + cy + ' Z" fill="' + C.white + '" stroke="' + C.ink + '" stroke-width="5" stroke-linejoin="round"/>';
      for (k = 0; k <= 10; k++) {
        var a = P(k / 10, r - 4), b = P(k / 10, r - (k % 2 ? 14 : 22));
        body += line(a[0], a[1], b[0], b[1], C.ink, k % 2 ? 2 : 4);
        if (k % 2 === 0 && k > 0 && k < 10) { var t = P(k / 10, r - 40); body += text(t[0], t[1] + 7, s.max * k / 10, 19); }
      }
      body += text(cx - r + 6, cy + 24, 0, 19) + text(cx + r - 6, cy + 24, s.max, 19);
      var tip = P(Math.min(1, (st >= 1 ? s.value : 0) / s.max), r - 58);
      body += '<g class="' + (st >= 1 ? "pop" : "") + '">' + line(cx, cy, tip[0], tip[1], C.orangeD, 7) + "</g>" + circle(cx, cy, 11, C.ink);
      return { body: body, caption: st >= 1 ? s.value + " " + s.unit : "" };
    }
  };

  /* ---------- balance ---------- */
  var balance = {
    stages: function (s) { return s.unknown ? 2 : 0; },
    draw: function (s, st) {
      var L = s.left, R = s.right, tilt = 0;
      if (!s.unknown) tilt = R > L ? 8 : R < L ? -8 : 0;
      var t = tilt * Math.PI / 180, px = 200, py = 92, arm = 130;
      var lx = px - arm * Math.cos(t), ly = py - arm * Math.sin(t), rx = px + arm * Math.cos(t), ry = py + arm * Math.sin(t);
      var body = rect(194, 96, 12, 110, C.line, C.ink, 3, 3) + rect(140, 206, 120, 14, C.line, C.ink, 4, 3) +
        line(lx, ly, rx, ry, C.ink, 8) + circle(px, py, 9, C.yellow, C.ink, 3);
      function pan(ex, ey) {
        return line(ex, ey, ex - 62, ey + 56, C.ink, 2) + line(ex, ey, ex + 62, ey + 56, C.ink, 2) + rect(ex - 66, ey + 56, 132, 10, C.blackL, C.ink, 4, 3);
      }
      body += pan(lx, ly) + pan(rx, ry);
      function blocks(ex, ey, count, cols, x0, color, faded) {
        var out = "", i;
        for (i = 0; i < count; i++) {
          var f = i < faded;
          out += '<g opacity="' + (f ? 0.28 : 1) + '">' + rect(x0 + (i % cols) * 21, ey + 56 - 21 - Math.floor(i / cols) * 21, 19, 19, color, C.ink, 3, 2) + "</g>";
        }
        return out;
      }
      var fade = s.unknown && st >= 1 ? L : 0, cap;
      if (s.unknown) {
        var ub = rect(lx - 60, ly + 56 - 40, 38, 38, st >= 2 ? C.greenL : C.yellowL, st >= 2 ? C.greenD : C.yellowD, 6, 4) +
          text(lx - 41, ly + 56 - 12, st >= 2 ? R - L : "?", 28);
        body += (st >= 2 ? pop(ub) : ub) + blocks(lx, ly, L, 4, lx - 18, C.orange, fade);
        cap = st === 0 ? "? + " + L + " = " + R : st === 1 ? "Take " + L + " from both sides" : "? = " + (R - L);
      } else {
        body += blocks(lx, ly, L, 6, lx - 62, C.orange, 0);
        cap = L === R ? "Same on both sides" : R > L ? "The right side is heavier" : "The left side is heavier";
      }
      body += blocks(rx, ry, R, 6, rx - 62, C.green, fade);
      return { body: body, caption: cap };
    }
  };

  /* ---------- anything else: a picture drawn for the page ---------- */
  // A scene draws every item at every stage; with no stage nothing is lit, and
  // stage k lights label k. Its box is the part of the canvas it uses.
  var sceneLib = {
    stages: Scene.stages,
    draw: Scene.picture
  };
  var LIB = {
    fraction_circle: fractionCircle, fraction_bar: fractionBar, number_line: numberLineLib, array: arrayLib,
    groups: groupsLib, ten_frame: tenFrame, shapes: shapesLib, pattern: patternLib, bar_model: barModel,
    clock: clock, ruler: ruler, scale: scaleLib, balance: balance, scene: sceneLib
  };

  /* ---------- stars (end of book, drawn by the page only) ---------- */
  function stars(s) {
    var n = Math.max(1, Math.min(6, s.of | 0)), got = Math.max(0, Math.min(n, s.got | 0)), cell = Math.min(90, 360 / n), body = "";
    for (var i = 0; i < n; i++) {
      var pts = [], j, a, rad, cx = 200 + (i - (n - 1) / 2) * cell, cy = 122;
      for (j = 0; j < 10; j++) { a = (-90 + 36 * j) * Math.PI / 180; rad = j % 2 ? cell * 0.2 : cell * 0.46; pts.push([cx + rad * Math.cos(a), cy + rad * Math.sin(a)]); }
      body += poly(pts, i < got ? C.yellow : C.white, i < got ? C.ink : C.line, 4);
    }
    return { body: body, caption: got + " of " + n };
  }

  function stages(spec) {
    var lib = spec && LIB[spec.type];
    return lib ? lib.stages(spec) : 0;
  }

  // A free-form picture from an older book is no longer drawn: its card stays, empty.
  function blank() { return { body: "" }; }

  function svg(spec, stage) {
    var made, lib = spec && (spec.type === "stars" ? { draw: stars } : spec.type === "custom" ? { draw: blank } : LIB[spec.type]);
    if (!lib) return "";
    var plain = stage === undefined || stage === null;
    var st = lib === sceneLib ? (plain ? null : Math.max(0, Math.min(stages(spec), Math.floor(Number(stage)) || 0))) :
      plain ? stages(spec) : Math.max(0, Math.min(stages(spec), stage));
    made = lib.draw(spec, st);
    var box = made.box || [0, 0, 400, 260];
    var out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' + box.join(" ") + '" preserveAspectRatio="xMidYMid meet" focusable="false">' +
      rect(box[0], box[1], box[2], box[3], C.white, "none", 18, 0);
    out += made.body;
    if (spec.label && lib !== sceneLib) out += pill(200, 30, String(spec.label), 18);
    if (made.caption) out += text(200, 250, made.caption, capSize(made.caption));
    return out + "</svg>";
  }

  function describe(spec) {
    if (!spec) return "";
    switch (spec.type) {
      case "fraction_circle": return "A circle cut into " + spec.parts + " equal parts with " + spec.shaded + " coloured";
      case "fraction_bar": return "A bar split into " + spec.parts + " equal parts with " + spec.shaded + " coloured";
      case "number_line": return "A number line from " + spec.min + " to " + spec.max + (arr(spec.jumps).length ? " with " + plural(spec.jumps.length, "jump", "jumps") : "");
      case "array": return spec.rows + " rows of " + spec.cols + " dots";
      case "groups": return spec.groups + " groups of " + spec.each + " dots";
      case "ten_frame": return spec.op === "take" ? "A ten frame with " + spec.a + " counters, " + spec.b + " taken away" : "Ten frames with " + spec.a + " and " + spec.b + " counters";
      case "shapes": return "Shapes with their sides and corners: " + spec.shapes.join(", ");
      case "pattern": return "A pattern of " + spec.items.length + " items";
      case "bar_model": return "A bar model with parts " + spec.parts.map(function (p) { return p.value; }).join(", ");
      case "clock": return "A clock showing " + spec.hour + ":" + (spec.minute < 10 ? "0" : "") + spec.minute;
      case "ruler": return "A ruler measuring " + spec.length + " centimetres";
      case "scale": return "A scale reading " + spec.value + " " + spec.unit;
      case "balance": return "A balance with " + spec.left + " on the left and " + spec.right + " on the right";
      case "stars": return spec.got + " stars out of " + spec.of;
      case "scene": return Scene.describe(spec);
      case "custom": return spec.label || "";
      default: return "";
    }
  }

  function freeformSrc(spec) {
    return spec && spec.type === "custom" ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg(spec)) : "";
  }

  var TOKENS = Object.keys(TOKEN_COLOR).concat(Object.keys(SHAPE_TOKEN));

  return { TYPES: TYPES, TOKENS: TOKENS, svg: svg, stages: stages, describe: describe, freeformSrc: freeformSrc };
});
