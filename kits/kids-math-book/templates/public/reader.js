"use strict";

// The book reader: imprint, title, pages, try at home, quiz and back cover.
// Used by the app and by the saved web page, so it needs nothing from the
// server. Words from the book are placed with textContent only.

(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Reader = factory();
})(this, function () {
  var NS = "http://www.w3.org/2000/svg";
  var RATES = { slow: 0.8, normal: 1.0, fast: 1.2 };
  var ICONS = {
    prev: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7", play: "M7 4v16l13-8z", pause: "M6 5h4v14H6zM14 5h4v14h-4z",
    save: "M12 4v11M7 10l5 5 5-5M5 20h14", speaker: "M4 9v6h4l5 4V5L8 9H4z", wave: "M16 8a5 5 0 010 8"
  };

  // Languages no browser has a voice for: the read controls never show.
  var NO_VOICE = ["jam"];

  function g() { return typeof window !== "undefined" ? window : {}; }

  function store(key, value) {
    try {
      if (value === undefined) return g().localStorage.getItem(key);
      g().localStorage.setItem(key, value);
    } catch (_) { /* storage blocked: the choice lasts for this visit */ }
    return null;
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function button(cls, label, onClick) {
    var b = el("button", cls, label);
    b.type = "button";
    if (onClick) b.addEventListener("click", onClick);
    return b;
  }

  function icon(name) {
    var svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "20");
    svg.setAttribute("height", "20");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", "icon icon-" + name + (name === "prev" || name === "next" ? " chev" : ""));
    var filled = name === "play" || name === "pause" || name === "speaker";
    [ICONS[name]].concat(name === "speaker" ? [ICONS.wave] : []).forEach(function (d, i) {
      var p = document.createElementNS(NS, "path");
      p.setAttribute("d", d);
      if (filled && i === 0) p.setAttribute("class", "solid");
      else p.setAttribute("class", "line");
      svg.appendChild(p);
    });
    return svg;
  }

  // Brand marks come from export.js as fixed strings; parse them as SVG.
  function svgNode(markup) {
    var doc = new DOMParser().parseFromString(markup, "image/svg+xml");
    return document.importNode(doc.documentElement, true);
  }

  function notice(year) {
    var box = el("div", "notice");
    box.appendChild(el("span", "", "© " + year + " Jenga AI"));
    box.appendChild(svgNode(g().Export.markSvg(18)));
    box.appendChild(svgNode(g().Export.wordmarkSvg(70)));
    return box;
  }

  /* ---------- read-aloud ---------- */
  // Voices that sing, whisper or play a sound effect instead of reading.
  var NOVELTY = ["Albert", "Bad News", "Bahh", "Bells", "Boing", "Bubbles", "Cellos", "Deranged", "Good News", "Jester",
    "Organ", "Superstar", "Trinoids", "Whisper", "Wobble", "Zarvox", "Junior", "Ralph", "Fred", "Kathy"];

  function novelty(name) {
    name = String(name || "");
    return NOVELTY.some(function (n) { return name === n || name.indexOf(n + " ") === 0; });
  }

  // One utterance per piece of text, queued in order. Every utterance is held
  // until it ends, because a collected utterance is dropped mid-sentence. A
  // speak in the same tick as a cancel is lost on some phones, so it waits a
  // tick. Each run has a number; handlers from an older run do nothing.
  var Speech = {
    run: 0, live: [], timer: null, keep: null, fresh: false, unlocked: false, primer: null,
    ok: function () { return "speechSynthesis" in g() && "SpeechSynthesisUtterance" in g(); },
    voice: function (code) {
      var list = this.ok() ? g().speechSynthesis.getVoices() || [] : [], i;
      function fits(v) { return String(v.lang || "").toLowerCase().indexOf(code) === 0; }
      for (i = 0; i < list.length; i++) if (list[i].default && fits(list[i])) return list[i];
      for (i = 0; i < list.length; i++) if (list[i].localService && fits(list[i]) && !novelty(list[i].name)) return list[i];
      for (i = 0; i < list.length; i++) if (fits(list[i])) return list[i];
      return null;
    },
    // No voice list at all means the browser has not said; the default voice reads.
    canRead: function (code) {
      if (!this.ok() || NO_VOICE.indexOf(code) >= 0) return false;
      var list = g().speechSynthesis.getVoices();
      return !list.length || !!this.voice(code);
    },
    // Ends the current run. Returns true when something had to be cancelled.
    stop: function () {
      var self = this;
      this.run++;
      if (this.timer) { clearTimeout(this.timer); this.timer = null; }
      if (this.keep) { clearInterval(this.keep); this.keep = null; }
      this.live = [];
      if (!this.ok()) return false;
      var synth = g().speechSynthesis;
      if (!synth.speaking && !synth.pending) return false;
      synth.cancel();
      this.fresh = true;
      setTimeout(function () { self.fresh = false; }, 0);
      return true;
    },
    utter: function (text, code, rate) {
      var W = g();
      var u = new W.SpeechSynthesisUtterance(text), v = this.voice(code);
      if (v) u.voice = v;
      u.lang = v ? v.lang : code;
      u.rate = rate;
      return u;
    },
    // Speaks the texts in order. hooks.start(i) runs as text i begins,
    // hooks.end() once the last one is done.
    say: function (texts, code, rate, hooks) {
      if (typeof texts === "string") texts = [texts];
      texts = (texts || []).filter(function (x) { return x; });
      if (!this.ok() || !texts.length) return false;
      hooks = hooks || {};
      var self = this, defer = this.stop() || this.fresh, run = this.run;
      function queue() {
        self.timer = null;
        if (run !== self.run) return;
        var synth = g().speechSynthesis;
        texts.forEach(function (text, i) {
          var u = self.utter(text, code, rate);
          u.onstart = function () { if (run === self.run && hooks.start) hooks.start(i); };
          u.onend = u.onerror = function () {
            var at = self.live.indexOf(u);
            if (at >= 0) self.live.splice(at, 1);
            if (run !== self.run || i !== texts.length - 1) return;
            if (self.keep) { clearInterval(self.keep); self.keep = null; }
            self.live = [];
            if (hooks.end) hooks.end();
          };
          self.live.push(u);
          synth.speak(u);
        });
        // A long read can stall in a paused state; nudge it while it plays.
        self.keep = setInterval(function () { if (synth.paused) synth.resume(); }, 8000);
      }
      if (defer) this.timer = setTimeout(queue, 0);
      else { this.unlocked = true; queue(); }
      return true;
    },
    // The first tap anywhere speaks nothing once, so later speaks are allowed.
    unlock: function () {
      if (this.unlocked || !this.ok()) return;
      this.unlocked = true;
      var W = g();
      this.primer = new W.SpeechSynthesisUtterance("");
      W.speechSynthesis.speak(this.primer);
    }
  };

  // Sentences with their place in the text, split on . ! ? and the Arabic ?.
  function sentences(text) {
    var out = [], re = /[^.!?؟]+[.!?؟]*\s*/g, m;
    while ((m = re.exec(text))) out.push({ text: m[0], start: m.index, end: m.index + m[0].length });
    return out.length ? out : [{ text: text, start: 0, end: text.length }];
  }

  /* ---------- the reader ---------- */
  function mount(root, book, opts) {
    opts = opts || {};
    var S = g().Strings, P = g().Pictures, X = g().Export;
    var t = S.table(book.language), lang = S.lang(book.language);
    var ages = t.ageRange[book.ages] || "";
    var screens = [{ kind: "imprint" }, { kind: "title" }];
    book.pages.forEach(function (p, i) { screens.push({ kind: "page", page: p, index: i }); });
    screens.push({ kind: "try" });
    book.quiz.forEach(function (q, i) { screens.push({ kind: "quiz", q: q, index: i }); });
    screens.push({ kind: "back" });
    var readingTotal = book.pages.length + 2;
    var state = {
      at: 0, answered: {}, revealed: {}, auto: false, playing: false,
      rate: RATES[store("kb.rate")] ? store("kb.rate") : "normal"
    };
    var live = {};

    root.textContent = "";
    root.setAttribute("dir", lang.dir || "ltr");
    root.setAttribute("lang", lang.code);

    function readable() { return Speech.canRead(lang.code); }

    function stopReading() {
      Speech.stop();
      state.playing = false;
      if (live.sentences) live.sentences.forEach(function (s) { s.node.classList.remove("on"); });
      syncPlay();
    }

    function syncPlay() {
      if (!live.play) return;
      live.play.textContent = "";
      live.play.appendChild(icon(state.playing ? "pause" : "play"));
      live.play.appendChild(el("span", "", state.playing ? t.pause : t.readToMe));
      live.play.setAttribute("aria-pressed", state.playing ? "true" : "false");
    }

    // Reads the current page aloud one sentence at a time and lights each
    // sentence as it begins.
    function readPage() {
      if (!live.text || !live.sentences) return;
      var parts = live.sentences, spoken = [];
      parts.forEach(function (s) { if (s.text.trim()) spoken.push(s); });
      if (!spoken.length) return;
      function clear() { parts.forEach(function (s) { s.node.classList.remove("on"); }); }
      state.playing = true;
      syncPlay();
      Speech.say(spoken.map(function (s) { return s.text.trim(); }), lang.code, RATES[state.rate], {
        start: function (i) { clear(); spoken[i].node.classList.add("on"); },
        end: function () {
          state.playing = false;
          clear();
          syncPlay();
        }
      });
    }

    function sayOnce(text) {
      stopReading();
      Speech.say(text, lang.code, RATES[state.rate]);
    }

    // Page text as sentence spans holding word buttons, so a tap reads one word.
    function readingText(cls, text) {
      var p = el("p", cls), parts = sentences(text);
      parts.forEach(function (s) {
        var span = el("span", "s");
        s.text.split(/(\s+)/).forEach(function (w) {
          if (!w) return;
          if (/^\s+$/.test(w)) { span.appendChild(document.createTextNode(w)); return; }
          var word = el("span", "w", w);
          word.addEventListener("click", function () { if (readable()) sayOnce(w.replace(/[.,!?;:؟،"()]/g, "")); });
          span.appendChild(word);
        });
        s.node = span;
        p.appendChild(span);
      });
      live.text = p;
      live.sentences = parts;
      return p;
    }

    function figure(spec, stage) {
      var box = el("div", "figure");
      try {
        if (spec && spec.type === "custom") {
          var img = document.createElement("img");
          img.src = P.freeformSrc(spec);
          img.alt = P.describe(spec);
          box.appendChild(img);
        } else {
          var bare = {};
          Object.keys(spec || {}).forEach(function (k) { if (k !== "label") bare[k] = spec[k]; });
          box.innerHTML = P.svg(bare, stage);
          box.setAttribute("role", "img");
          box.setAttribute("aria-label", P.describe(spec));
        }
      } catch (_) {
        box.textContent = "";
      }
      return box;
    }

    function card(spec, stage) {
      var c = el("figure", "card pic");
      c.appendChild(figure(spec, stage));
      if (spec && spec.label) c.appendChild(el("figcaption", "caption", spec.label));
      return c;
    }

    function progress(n, total, label) {
      var box = el("div", "progress");
      for (var i = 1; i <= total; i++) box.appendChild(el("span", "sq" + (i < n ? " done" : i === n ? " now" : "")));
      var count = el("span", "count");
      count.appendChild(el("span", "long", label));
      count.appendChild(el("span", "short", S.fill(t.nOf, { n: n, N: total })));
      box.appendChild(count);
      return box;
    }

    function header(backLabel, backTo, right) {
      var bar = el("header", "bar");
      var link = button("backlink", null, function () { go(backTo); });
      link.appendChild(icon("prev"));
      link.appendChild(el("span", "", backLabel));
      bar.appendChild(link);
      if (right) bar.appendChild(right);
      return bar;
    }

    function iconButton(cls, name, label, onClick) {
      var b = button("iconbtn " + cls, null, onClick);
      b.setAttribute("aria-label", label);
      b.appendChild(icon(name));
      return b;
    }

    function speedControl() {
      var seg = el("div", "seg speed");
      seg.setAttribute("role", "group");
      seg.setAttribute("aria-label", t.speed);
      ["slow", "normal", "fast"].forEach(function (k) {
        var b = button("seg-btn", t[k], function () {
          state.rate = k;
          store("kb.rate", k);
          Array.prototype.forEach.call(seg.children, function (c) { c.setAttribute("aria-pressed", c === b ? "true" : "false"); });
          if (state.playing) readPage();
        });
        b.setAttribute("aria-pressed", state.rate === k ? "true" : "false");
        seg.appendChild(b);
      });
      return seg;
    }

    // The bottom row on a reading page: back, read or pause, speed, next.
    function controls() {
      var nav = el("nav", "controls");
      nav.appendChild(iconButton("secondary", "prev", t.back, function () { go(state.at - 1); }));
      var mid = el("div", "mid");
      if (readable()) {
        live.play = button("btn primary play", null, function () { if (state.playing) stopReading(); else readPage(); });
        syncPlay();
        mid.appendChild(live.play);
        mid.appendChild(speedControl());
      }
      nav.appendChild(mid);
      nav.appendChild(iconButton("primary", "next", t.next, function () { go(state.at + 1); }));
      return nav;
    }

    // No stage draws the plain picture. While steps are opening, the stage is
    // the number of steps open; once the answer shows, the plain picture again.
    function stageOf(p) {
      if (!p.example) return undefined;
      var shown = state.revealed[p.index] || 0;
      return shown > p.example.steps.length ? undefined : Math.min(shown, P.stages(p.picture));
    }

    function exampleBox(p) {
      var ex = p.example, shown = state.revealed[p.index] || 0;
      var box = el("div", "example");
      box.appendChild(el("p", "problem", ex.problem));
      var list = el("ol", "steps");
      for (var i = 0; i < shown && i < ex.steps.length; i++) list.appendChild(el("li", "", ex.steps[i]));
      if (list.children.length) box.appendChild(list);
      if (shown > ex.steps.length) box.appendChild(el("p", "answer", t.answer + ": " + ex.answer));
      else {
        box.appendChild(button("btn secondary small", shown < ex.steps.length ? t.nextStep : t.answer, function () {
          state.revealed[p.index] = shown + 1;
          render(true);
        }));
      }
      return box;
    }

    function newWordRow(w) {
      var row = el("div", "newword");
      row.appendChild(el("span", "nw-label", t.newWord));
      row.appendChild(el("span", "nw-word", w.word));
      row.appendChild(el("span", "nw-meaning", w.meaning));
      if (readable()) row.appendChild(iconButton("ghost", "speaker", t.hear, function () { sayOnce(w.word); }));
      return row;
    }

    /* ---------- screens ---------- */
    function imprint(scr) {
      scr.className = "scr imprint";
      var brand = el("div", "brandline");
      brand.appendChild(svgNode(X.markSvg(44)));
      brand.appendChild(svgNode(X.wordmarkSvg(124)));
      brand.appendChild(el("span", "", t.series));
      scr.appendChild(brand);
      var main = el("div", "imprint-main");
      main.appendChild(el("h1", "", book.question));
      var rows = el("dl", "rows");
      X.imprintRows(book).forEach(function (r) { rows.appendChild(el("dt", "", r[0])); rows.appendChild(el("dd", "", r[1])); });
      main.appendChild(rows);
      var begin = button("btn primary big", null, function () { go(1); });
      begin.appendChild(el("span", "", t.begin));
      begin.appendChild(icon("next"));
      main.appendChild(begin);
      scr.appendChild(main);
      scr.appendChild(notice(X.year(book)));
    }

    function title(scr) {
      scr.className = "scr title";
      var chips = el("div", "chips");
      [t.subject, S.fill(t.agesBand, { a: ages }), lang.name, S.fill(t.levelN, { n: book.level })].forEach(function (c) { chips.appendChild(el("span", "chip", c)); });
      scr.appendChild(header(t.cover, 0, chips));
      var main = el("div", "title-main");
      var text = el("div", "title-text");
      text.appendChild(el("p", "kicker", t.youAsked));
      text.appendChild(el("h1", "", book.question));
      var actions = el("div", "actions");
      if (readable()) {
        var read = button("btn primary big", null, function () { state.auto = true; go(2); });
        read.appendChild(icon("play"));
        read.appendChild(el("span", "", t.readToMe));
        actions.appendChild(read);
        actions.appendChild(button("btn secondary big", t.iWillRead, function () { state.auto = false; go(2); }));
      }
      text.appendChild(actions);
      main.appendChild(text);
      main.appendChild(card(book.cover));
      scr.appendChild(main);
      var foot = el("footer", "foot");
      foot.appendChild(el("span", "count", S.fill(t.pageOf, { n: 1, N: readingTotal })));
      foot.appendChild(button("textbtn", t.next, function () { go(2); }));
      scr.appendChild(foot);
    }

    function readingPage(scr, n, spec, stage, fill) {
      scr.className = "scr page";
      scr.appendChild(header(book.question, 1, progress(n, readingTotal, S.fill(t.pageOf, { n: n, N: readingTotal }))));
      var main = el("div", "page-main");
      main.appendChild(card(spec, stage));
      var side = el("div", "page-text");
      fill(side);
      main.appendChild(side);
      scr.appendChild(main);
      scr.appendChild(controls());
    }

    function page(scr, s) {
      var p = s.page;
      readingPage(scr, s.index + 2, p.picture, stageOf(p), function (side) {
        side.appendChild(readingText("read", p.text));
        if (p.example) side.appendChild(exampleBox(p));
        if (p.newWord) side.appendChild(newWordRow(p.newWord));
      });
    }

    function tryPage(scr) {
      var tr = book.tryThis;
      readingPage(scr, readingTotal, tr.picture, undefined, function (side) {
        side.appendChild(el("p", "kicker", t.tryAtHome));
        side.appendChild(el("h2", "", tr.title));
        side.appendChild(readingText("read", tr.text));
      });
    }

    function quiz(scr, s) {
      scr.className = "scr quiz";
      var q = s.q, chosen = state.answered[s.index];
      scr.appendChild(header(t.book, readingTotal, progress(s.index + 1, book.quiz.length, S.fill(t.questionOf, { n: s.index + 1, N: book.quiz.length }))));
      var main = el("div", "quiz-main");
      main.appendChild(el("h1", "", q.question));
      var opts = el("div", "options");
      q.options.forEach(function (o, i) {
        var b = button("option" + (chosen === i ? " chosen" : ""), null, function () {
          if (state.answered[s.index] !== undefined) return;
          state.answered[s.index] = i;
          render(true);
        });
        b.appendChild(el("span", "letter", "ABC".charAt(i)));
        b.appendChild(el("span", "label", o));
        var right = i === q.answer;
        b.appendChild(el("span", "status " + (chosen === i ? (right ? "ok" : "fail") : ""), chosen === i ? (right ? t.right : t.notThis) : ""));
        if (chosen !== undefined) b.setAttribute("aria-disabled", "true");
        opts.appendChild(b);
      });
      main.appendChild(opts);
      if (chosen !== undefined) {
        var good = chosen === q.answer, v = el("div", "verdict");
        v.setAttribute("role", "status");
        v.appendChild(el("span", "dot " + (good ? "ok" : "fail")));
        v.appendChild(el("span", "", good ? t.yes + " " + q.why : q.why));
        main.appendChild(v);
      }
      scr.appendChild(main);
      var nav = el("nav", "controls quiz-controls");
      if (readable()) {
        var r = button("btn secondary", null, function () {
          sayOnce(q.question + " " + q.options.map(function (o, i) { return "ABC".charAt(i) + ". " + o; }).join(". "));
        });
        r.appendChild(icon("speaker"));
        r.appendChild(el("span", "", t.readIt));
        nav.appendChild(r);
      } else nav.appendChild(el("span"));
      var next = button("btn primary", null, function () { go(state.at + 1); });
      next.appendChild(el("span", "", t.next));
      next.appendChild(icon("next"));
      nav.appendChild(next);
      scr.appendChild(nav);
    }

    function back(scr) {
      scr.className = "scr backcover";
      var main = el("div", "back-main");
      var left = el("div", "back-left");
      var brand = el("div", "brandline big");
      brand.appendChild(svgNode(X.markSvg(64)));
      brand.appendChild(svgNode(X.wordmarkSvg(186)));
      left.appendChild(brand);
      left.appendChild(el("h1", "", S.fill(t.backTitle, { s: t.subject, a: ages })));
      left.appendChild(el("p", "strap", t.strap));
      if (!opts.standalone) {
        var actions = el("div", "actions");
        var save = button("btn primary big", null, function () { if (opts.onSave) opts.onSave(); });
        save.appendChild(icon("save"));
        save.appendChild(el("span", "", t.save));
        actions.appendChild(save);
        actions.appendChild(button("btn secondary big", t.newQuestion, function () { stopReading(); if (opts.onNew) opts.onNew(); }));
        left.appendChild(actions);
      }
      main.appendChild(left);
      var series = el("aside", "card series");
      series.appendChild(el("p", "kicker", t.inSeries));
      var list = el("ul");
      t.examples.forEach(function (e) { list.appendChild(el("li", "", e)); });
      series.appendChild(list);
      main.appendChild(series);
      scr.appendChild(main);
      scr.appendChild(notice(X.year(book)));
    }

    function render(inPlace) {
      var s = screens[state.at];
      var focused = inPlace && document.activeElement && root.contains(document.activeElement) ? document.activeElement.className : "";
      if (!inPlace) stopReading();
      live = {};
      root.textContent = "";
      var scr = el("section");
      scr.setAttribute("data-screen", s.kind);
      if (s.kind === "imprint") imprint(scr);
      else if (s.kind === "title") title(scr);
      else if (s.kind === "page") page(scr, s);
      else if (s.kind === "try") tryPage(scr);
      else if (s.kind === "quiz") quiz(scr, s);
      else back(scr);
      root.appendChild(scr);
      if (inPlace) {
        var again = focused && scr.getElementsByClassName(focused.split(" ")[0])[0];
        if (again && again.focus) again.focus({ preventScroll: true });
        return;
      }
      g().scrollTo(0, 0);
      var h = scr.querySelector("h1, h2, .read");
      if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
      // Inside the click that turned the page, so the browser lets it speak.
      if (state.auto && (s.kind === "page" || s.kind === "try") && readable()) readPage();
    }

    function go(to) {
      if (to < 0 || to >= screens.length) return;
      state.at = to;
      render(false);
    }

    function onKey(e) {
      if (!root.isConnected || e.target && /INPUT|TEXTAREA/.test(e.target.tagName)) return;
      if (document.querySelector(".sheet-wrap:not([hidden])")) return;
      var rtl = lang.dir === "rtl";
      if (e.key === "ArrowRight") go(state.at + (rtl ? -1 : 1));
      if (e.key === "ArrowLeft") go(state.at + (rtl ? 1 : -1));
    }
    // Voices can arrive after the first paint; redraw so the read controls match.
    function onVoices() { if (!state.playing && root.isConnected) render(true); }
    var synth = Speech.ok() ? g().speechSynthesis : null;
    function unlock() { Speech.unlock(); }
    document.addEventListener("keydown", onKey);
    root.addEventListener("click", unlock);
    g().addEventListener("pagehide", stopReading);
    if (synth && synth.addEventListener) synth.addEventListener("voiceschanged", onVoices);

    render(false);
    var start = Number(opts.start) || 0;
    if (start) go(start);

    return {
      go: go,
      destroy: function () {
        stopReading();
        document.removeEventListener("keydown", onKey);
        root.removeEventListener("click", unlock);
        g().removeEventListener("pagehide", stopReading);
        if (synth && synth.removeEventListener) synth.removeEventListener("voiceschanged", onVoices);
        root.textContent = "";
      }
    };
  }

  return { mount: mount, sentences: sentences, RATES: RATES, Speech: Speech };
});
