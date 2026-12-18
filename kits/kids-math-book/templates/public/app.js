"use strict";

// The ask screen, the wait, the save sheet and the hand-off to the reader.
// ?demo=1 opens public/sample-book.json without the text service (add &at=N
// to open on screen N).

(function () {
  var $ = function (id) { return document.getElementById(id); };
  var S = window.Strings, X = window.Export;
  var NS = "http://www.w3.org/2000/svg";
  var AGES = ["4-6", "6-8", "9-11"], LEVELS = [1, 2, 3];
  var params = new URLSearchParams(location.search);
  var reader = null, book = null, format = "web", asking = 0;

  function read(key) { try { return localStorage.getItem(key); } catch (_) { return null; } }
  function write(key, value) { try { localStorage.setItem(key, value); } catch (_) { /* not kept */ } }

  var choice = {
    language: S.TABLE[read("kb.lang")] ? read("kb.lang") : "en",
    ages: AGES.indexOf(read("kb.ages")) >= 0 ? read("kb.ages") : "6-8",
    level: LEVELS.indexOf(Number(read("kb.level"))) >= 0 ? Number(read("kb.level")) : 2
  };

  function svgPath(d, w) {
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", w || 20);
    svg.setAttribute("height", w || 20);
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "icon chev");
    var p = document.createElementNS(NS, "path");
    p.setAttribute("d", d);
    p.setAttribute("class", "line");
    svg.appendChild(p);
    return svg;
  }

  function svgNode(markup) {
    return document.importNode(new DOMParser().parseFromString(markup, "image/svg+xml").documentElement, true);
  }

  function button(cls, label, onClick) {
    var b = document.createElement("button");
    b.type = "button";
    b.className = cls;
    b.textContent = label;
    b.addEventListener("click", onClick);
    return b;
  }

  function show(which) {
    ["cover", "wait", "reader"].forEach(function (id) { $(id).hidden = id !== which; });
    window.scrollTo(0, 0);
  }

  function note(text) { $("note").textContent = text || ""; }

  function words() { return S.table(choice.language); }

  function fillStrings(scope, t) {
    Array.prototype.forEach.call(scope.querySelectorAll("[data-s]"), function (node) {
      if (typeof t[node.getAttribute("data-s")] === "string") node.textContent = t[node.getAttribute("data-s")];
    });
  }

  /* ---------- cover ---------- */
  function segment(box, values, current, label, onPick) {
    box.textContent = "";
    values.forEach(function (v) {
      var b = button("seg-btn", label(v), function () { onPick(v); });
      b.setAttribute("aria-pressed", v === current ? "true" : "false");
      box.appendChild(b);
    });
  }

  function examples(list) {
    var box = $("examples");
    box.textContent = "";
    list.forEach(function (q) {
      box.appendChild(button("chip ex", q, function () { $("topic").value = q; ask(q); }));
    });
  }

  function drawCover() {
    var t = words(), lang = S.lang(choice.language);
    document.documentElement.lang = lang.code;
    $("cover-main").setAttribute("dir", lang.dir || "ltr");
    fillStrings($("cover"), t);
    fillStrings($("wait"), t);
    $("topic").placeholder = t.placeholder;
    $("band").textContent = S.fill(t.agesBand, { a: t.ageRange[choice.ages] });
    examples(t.examples.slice(0, 3));
    segment($("ages"), AGES, choice.ages, function (a) { return t.ageRange[a]; }, function (a) { choice.ages = a; write("kb.ages", a); drawCover(); });
    segment($("level"), LEVELS, choice.level, String, function (n) { choice.level = n; write("kb.level", String(n)); drawCover(); });
    var langs = $("langs");
    langs.textContent = "";
    S.LANGS.forEach(function (l) {
      var b = button("chip lang", l.name, function () { choice.language = l.code; write("kb.lang", l.code); note(""); drawCover(); });
      b.lang = l.code;
      b.setAttribute("aria-pressed", l.code === choice.language ? "true" : "false");
      langs.appendChild(b);
    });
  }

  // The cubes settle each time the cover shows.
  function settleMark() {
    var box = $("cover-mark");
    box.textContent = "";
    box.appendChild(svgNode(X.markSvg(340, "settle")));
  }

  function home() {
    asking += 1;
    if (reader) { reader.destroy(); reader = null; }
    $("print").textContent = "";
    show("cover");
    settleMark();
    $("topic").focus({ preventScroll: true });
  }

  /* ---------- making a book ---------- */
  function errorText(body, status) {
    var e = words().err;
    if (body && body.code === "busy") return e.too_many;
    if (body && e[body.code]) return e[body.code];
    if (status === 429) return e.too_many;
    if (status === 503) return e.unavailable;
    return (body && body.error) || e.error;
  }

  // The server answers a book request at once with an id and the book is
  // fetched when it is ready, because the edge in front of the app cuts off a
  // request held open longer than a minute and a book can take longer.
  var POLL_FOR_MS = 4 * 60 * 1000;

  function readJson(r, e) {
    var type = r.headers.get("content-type") || "";
    if (type.indexOf("application/json") < 0) throw new Error(e.timeout);
    return r.json().then(function (body) { return { ok: r.ok, status: r.status, body: body }; });
  }

  function wait(ms) { return new Promise(function (done) { setTimeout(done, ms); }); }

  function poll(id, mine, e) {
    var started = Date.now(), tries = 0;
    function next() {
      if (mine !== asking) return Promise.reject(null);
      if (Date.now() - started > POLL_FOR_MS) return Promise.reject(new Error(e.timeout));
      tries += 1;
      return wait(tries > 10 ? 3000 : 2000).then(function () {
        if (mine !== asking) throw null;
        return fetch("/api/book/" + encodeURIComponent(id));
      }).then(function (r) { return readJson(r, e); }).then(function (r) {
        // A book the server no longer holds reads as a plain failure in the child's language.
        if (r.status === 404) throw new Error(e.error);
        if (!r.ok) throw new Error(errorText(r.body, r.status));
        if (r.body.state === "done") return r.body.book;
        return next();
      });
    }
    return next();
  }

  function ask(topic) {
    var e = words().err;
    topic = String(topic || "").trim();
    if (topic.length < 3) { note(e.type_first); return; }
    if (topic.length > 120) { note(e.too_long); return; }
    note("");
    show("wait");
    var mine = ++asking;
    fetch("/api/book", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic: topic, language: choice.language, ages: choice.ages, level: choice.level })
    }).then(function (r) { return readJson(r, e); }).then(function (r) {
      if (!r.ok) throw new Error(errorText(r.body, r.status));
      return r.status === 202 ? poll(r.body.id, mine, e) : r.body;
    }).then(function (b) {
      if (mine !== asking) return;
      if (b.offTopic) {
        show("cover");
        note(b.redirect);
        if (b.suggestions && b.suggestions.length) examples(b.suggestions);
        return;
      }
      open(b, 0);
    }).catch(function (err) {
      if (err === null || mine !== asking) return;
      show("cover");
      note(err && err.message ? err.message : e.error);
    });
  }

  function open(b, start) {
    book = b;
    show("reader");
    reader = window.Reader.mount($("reader"), book, { onNew: home, onSave: openSheet, start: start });
    // The printable copy sits beside the reader, built from the same escaped markup the saved page uses.
    var doc = new DOMParser().parseFromString("<div>" + X.printMarkup(book) + "</div>", "text/html");
    var print = $("print");
    print.textContent = "";
    print.setAttribute("dir", S.lang(book.language).dir || "ltr");
    print.setAttribute("lang", book.language);
    Array.prototype.slice.call(doc.body.firstChild.childNodes).forEach(function (n) { print.appendChild(document.importNode(n, true)); });
  }

  /* ---------- save ---------- */
  var lastFocus = null;

  function pickFormat(f) {
    format = f;
    $("fmt-web").setAttribute("aria-pressed", f === "web" ? "true" : "false");
    $("fmt-pdf").setAttribute("aria-pressed", f === "pdf" ? "true" : "false");
  }

  function openSheet() {
    if (!book) return;
    var t = S.table(book.language), lang = S.lang(book.language);
    var sheet = $("sheet");
    fillStrings(sheet, t);
    sheet.setAttribute("dir", lang.dir || "ltr");
    sheet.setAttribute("lang", lang.code);
    $("sheet-close").setAttribute("aria-label", t.close);
    $("fmt-file").textContent = X.slug(book.question) + ".html";
    $("sheet-meta").textContent = lang.name + " · " + S.fill(t.levelN, { n: book.level });
    pickFormat("web");
    lastFocus = document.activeElement;
    sheet.hidden = false;
    $("fmt-web").focus();
  }

  function closeSheet() {
    $("sheet").hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function toast(text) {
    var box = $("toast");
    box.textContent = text;
    box.hidden = false;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { box.hidden = true; }, 2400);
  }

  function saveWebPage() {
    var files = ["style.css", "strings.js", "drawings.js", "scene.js", "pictures.js", "export.js", "reader.js"];
    return Promise.all(files.map(function (f) {
      return fetch(f).then(function (r) { if (!r.ok) throw new Error(f); return r.text(); });
    })).then(function (text) {
      var html = X.buildStandaloneHtml(book, { css: text[0], strings: text[1], drawings: text[2], scene: text[3], pictures: text[4], exporter: text[5], reader: text[6] });
      var url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
      var a = document.createElement("a");
      a.href = url;
      a.download = X.slug(book.question) + ".html";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    });
  }

  function save() {
    var t = S.table(book.language);
    if (format === "pdf") {
      closeSheet();
      setTimeout(function () { window.print(); }, 50);
      return;
    }
    saveWebPage().then(function () { closeSheet(); toast(t.saved); }).catch(function () { toast(t.err.error); });
  }

  /* ---------- wiring ---------- */
  $("ask-form").addEventListener("submit", function (e) {
    e.preventDefault();
    ask($("topic").value);
  });
  $("open").appendChild(svgPath("M9 5l7 7-7 7"));
  $("sheet-close").appendChild(svgPath("M6 6l12 12M18 6L6 18", 16));
  $("sheet-close").addEventListener("click", closeSheet);
  $("sheet-scrim").addEventListener("click", closeSheet);
  $("fmt-web").addEventListener("click", function () { pickFormat("web"); });
  $("fmt-pdf").addEventListener("click", function () { pickFormat("pdf"); });
  $("sheet-save").addEventListener("click", save);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && !$("sheet").hidden) closeSheet();
  });

  var brand = $("cover-brand");
  brand.insertBefore(svgNode(X.wordmarkSvg(124)), brand.firstChild);
  $("wait-mark").appendChild(svgNode(X.markSvg(120, "pulse")));
  drawCover();

  if (params.get("demo") === "1") {
    fetch("sample-book.json").then(function (r) { return r.json(); }).then(function (b) {
      open(b, Number(params.get("at")) || 0);
      if (params.get("sheet") === "1") openSheet();
    });
  } else {
    home();
    fetch("/api/state").then(function (r) { return r.json(); }).then(function (s) {
      if (!s.available) note(words().err.unavailable);
    }).catch(function () {});
  }
})();
