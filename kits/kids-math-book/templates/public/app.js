"use strict";

(function () {
  var EXAMPLES = ["what is a fraction", "how do I count by fives", "why is a circle round", "what is a pattern"];
  var $ = function (id) { return document.getElementById(id); };
  var askScreen = $("ask"), waitScreen = $("wait"), bookScreen = $("book");
  var screens = [], at = 0, score = 0, answered = {}, revealed = {};
  var speechOk = "speechSynthesis" in window && "SpeechSynthesisUtterance" in window;

  function show(which) {
    [askScreen, waitScreen, bookScreen].forEach(function (s) { s.hidden = s !== which; });
  }

  function note(text, ok) {
    var el = $("ask-note");
    el.textContent = text || "";
    el.className = ok ? "note ok" : "note";
  }

  function stopSpeaking() {
    if (speechOk) window.speechSynthesis.cancel();
  }

  function el(tag, cls, text) {
    var node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function buildScreens(book) {
    var list = [{ kind: "cover", title: book.title, picture: book.cover }];
    book.pages.forEach(function (p, i) {
      list.push({ kind: "page", text: p.text, picture: p.picture, example: p.example || null, n: i + 1, of: book.pages.length });
    });
    list.push({ kind: "try", title: book.tryThis.title, text: book.tryThis.text, picture: book.tryThis.picture });
    book.quiz.forEach(function (q, i) {
      list.push({ kind: "quiz", q: q, picture: q.picture, index: i, of: book.quiz.length });
    });
    list.push({ kind: "end", total: book.quiz.length });
    return list;
  }

  function spokenText(s) {
    if (s.kind === "cover") return s.title;
    if (s.kind === "page") return s.example ? s.text + " " + s.example.problem : s.text;
    if (s.kind === "try") return "Try this at home. " + s.title + ". " + s.text;
    if (s.kind === "quiz") return s.q.question + " " + s.q.options.join(". ");
    return "";
  }

  // The picture on a worked-example page follows the steps the child has opened.
  function stageOf(s) {
    var full = Pictures.stages(s.picture);
    if (!s.example) return full;
    var t = revealed[s.n] || 0;
    return Math.round(t * full / (s.example.steps.length + 1));
  }

  function figure(spec, stage) {
    var box = el("div", "figure");
    try {
      if (spec && spec.type === "custom") {
        var img = document.createElement("img");
        img.src = Pictures.freeformSrc(spec);
        img.alt = Pictures.describe(spec);
        box.appendChild(img);
      } else {
        box.innerHTML = Pictures.svg(spec, stage);
        box.setAttribute("role", "img");
        box.setAttribute("aria-label", Pictures.describe(spec));
      }
    } catch (_) {
      box.textContent = "";
    }
    return box;
  }

  function render(inPlace) {
    var s = screens[at], page = $("page");
    if (!inPlace) stopSpeaking();
    page.textContent = "";
    if (s.kind === "cover") {
      page.appendChild(figure(s.picture));
      page.appendChild(el("p", "kicker", "A math book"));
      page.appendChild(el("h2", "", s.title));
    } else if (s.kind === "page") {
      page.appendChild(figure(s.picture, stageOf(s)));
      page.appendChild(el("p", "", s.text));
      if (s.example) renderExample(page, s);
    } else if (s.kind === "try") {
      page.appendChild(figure(s.picture));
      page.appendChild(el("p", "kicker", "Try this at home"));
      page.appendChild(el("h2", "", s.title));
      page.appendChild(el("p", "", s.text));
    } else if (s.kind === "quiz") {
      renderQuiz(page, s);
    } else {
      page.appendChild(figure({ type: "stars", got: score, of: s.total }));
      page.appendChild(el("p", "kicker", "Quiz done"));
      page.appendChild(el("h2", "", "You got " + score + " of " + s.total + "."));
      var again = el("button", "primary", "Ask another question");
      again.type = "button";
      again.addEventListener("click", home);
      page.appendChild(again);
    }
    $("back").disabled = at === 0;
    $("next").disabled = at === screens.length - 1;
    $("next").textContent = s.kind === "cover" ? "Start" : "Next";
    $("count").textContent = (at + 1) + " of " + screens.length;
    $("speak").hidden = !speechOk || s.kind === "end";
    if (inPlace) {
      var nextStep = page.querySelector(".example .secondary");
      if (nextStep) nextStep.focus({ preventScroll: true });
      return;
    }
    page.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }

  function renderExample(page, s) {
    var ex = s.example, shown = revealed[s.n] || 0;
    var box = el("div", "example");
    box.appendChild(el("p", "kicker", "Worked example"));
    box.appendChild(el("p", "problem", ex.problem));
    var list = el("ol", "steps");
    for (var i = 0; i < shown && i < ex.steps.length; i++) list.appendChild(el("li", "", ex.steps[i]));
    box.appendChild(list);
    if (shown > ex.steps.length) box.appendChild(el("p", "answer", "Answer: " + ex.answer));
    if (shown <= ex.steps.length) {
      var b = el("button", "secondary", shown === 0 ? "Show step 1" : shown < ex.steps.length ? "Show step " + (shown + 1) : "Show answer");
      b.type = "button";
      b.addEventListener("click", function () { revealed[s.n] = shown + 1; render(true); });
      box.appendChild(b);
    }
    page.appendChild(box);
  }

  function renderQuiz(page, s) {
    page.appendChild(figure(s.picture));
    page.appendChild(el("p", "kicker", "Question " + (s.index + 1) + " of " + s.of));
    page.appendChild(el("h2", "", s.q.question));
    var box = el("div", "options");
    var why = el("p", "why");
    var done = answered[s.index];
    s.q.options.forEach(function (text, i) {
      var b = el("button", "option", text);
      b.type = "button";
      b.addEventListener("click", function () { pick(s, i, box, why); });
      box.appendChild(b);
    });
    page.appendChild(box);
    page.appendChild(why);
    if (done !== undefined) mark(s, done, box, why);
  }

  function mark(s, chosen, box, why) {
    Array.prototype.forEach.call(box.children, function (b, i) {
      b.disabled = true;
      if (i === s.q.answer) b.classList.add("right");
      else if (i === chosen) b.classList.add("wrong");
    });
    why.textContent = (chosen === s.q.answer ? "Yes! " : "Not quite. ") + s.q.why;
  }

  function pick(s, i, box, why) {
    if (answered[s.index] !== undefined) return;
    answered[s.index] = i;
    if (i === s.q.answer) score += 1;
    mark(s, i, box, why);
  }

  function speak() {
    if (!speechOk) return;
    var synth = window.speechSynthesis;
    if (synth.speaking) { synth.cancel(); return; }
    var u = new SpeechSynthesisUtterance(spokenText(screens[at]));
    u.rate = 0.9;
    u.lang = "en-US";
    synth.speak(u);
  }

  function go(step) {
    var to = at + step;
    if (to < 0 || to >= screens.length) return;
    at = to;
    render();
  }

  function home() {
    stopSpeaking();
    show(askScreen);
    $("topic").focus();
  }

  function ask(topic) {
    note("");
    show(waitScreen);
    fetch("/api/book", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic: topic })
    }).then(function (r) {
      var type = r.headers.get("content-type") || "";
      if (type.indexOf("application/json") < 0) throw new Error("The book took too long. Try again.");
      return r.json().then(function (body) { return { ok: r.ok, body: body }; });
    }).then(function (r) {
      if (!r.ok) throw new Error((r.body && r.body.error) || "Try again.");
      if (r.body.offTopic) {
        show(askScreen);
        note(r.body.redirect);
        suggest(r.body.suggestions || []);
        return;
      }
      screens = buildScreens(r.body);
      at = 0; score = 0; answered = {}; revealed = {};
      show(bookScreen);
      render();
    }).catch(function (err) {
      show(askScreen);
      note(err && err.message ? err.message : "Try again.");
    });
  }

  function suggest(list) {
    var box = $("chips");
    box.textContent = "";
    (list.length ? list : EXAMPLES).forEach(function (t) {
      var b = el("button", "chip", t);
      b.type = "button";
      b.addEventListener("click", function () { $("topic").value = t; ask(t); });
      box.appendChild(b);
    });
  }

  $("ask-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var topic = $("topic").value.trim();
    if (topic.length < 3) { note("Type a question first."); return; }
    ask(topic);
  });
  $("back").addEventListener("click", function () { go(-1); });
  $("next").addEventListener("click", function () { go(1); });
  $("speak").addEventListener("click", speak);
  $("home").addEventListener("click", home);
  document.addEventListener("keydown", function (e) {
    if (bookScreen.hidden) return;
    if (e.key === "ArrowRight") go(1);
    if (e.key === "ArrowLeft") go(-1);
  });
  window.addEventListener("pagehide", stopSpeaking);

  suggest([]);
  fetch("/api/state").then(function (r) { return r.json(); }).then(function (s) {
    if (!s.available) note("Books are not available right now.");
  }).catch(function () {});
})();
