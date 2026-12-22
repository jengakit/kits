"use strict";

const test = require("node:test");
const assert = require("node:assert");
const Reader = require("../public/reader.js");
const Strings = require("../public/strings.js");

const Speech = Reader.Speech;

// A speech engine that only moves when the test says so: begin() starts the
// head of the queue, finish() ends it.
function fakeWindow(voices) {
  const log = [];
  class Utterance {
    constructor(text) { this.text = text; }
  }
  const synth = {
    queue: [], speaking: false, pending: false, paused: false,
    getVoices: () => voices || [],
    speak(u) { log.push("speak"); this.queue.push(u); this.pending = this.queue.length > 1; this.speaking = true; },
    cancel() {
      log.push("cancel");
      const gone = this.queue.splice(0);
      this.speaking = this.pending = false;
      gone.forEach((u) => u.onerror && u.onerror({ error: "interrupted" }));
    },
    resume() { log.push("resume"); this.paused = false; },
    begin() { const u = this.queue[0]; if (u.onstart) u.onstart({}); },
    finish() {
      const u = this.queue.shift();
      this.pending = this.queue.length > 1;
      this.speaking = this.queue.length > 0;
      if (u.onend) u.onend({});
    }
  };
  return { speechSynthesis: synth, SpeechSynthesisUtterance: Utterance, log, addEventListener() {}, removeEventListener() {}, scrollTo() {} };
}

function reset(t, win) {
  global.window = win;
  Speech.stop();
  Speech.unlocked = false;
  Speech.fresh = false;
  win.log.length = 0;
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval"] });
  t.after(() => { Speech.stop(); delete global.window; });
}

const EN = [{ name: "Samantha", lang: "en-US", localService: true }];

test("a two-sentence read queues two utterances and moves the light with each start", (t) => {
  const win = fakeWindow(EN);
  reset(t, win);
  const lit = [];
  let ended = 0;
  assert.strictEqual(Speech.say(["Leaves are green.", "They make food."], "en", Reader.RATES.slow, {
    start: (i) => lit.push(i), end: () => ended++
  }), true);
  const s = win.speechSynthesis;
  assert.strictEqual(s.queue.length, 2);
  for (const u of s.queue) {
    assert.ok(u instanceof win.SpeechSynthesisUtterance);
    assert.strictEqual(u.rate, 0.8);
    assert.strictEqual(u.lang, "en-US");
    assert.strictEqual(u.voice.name, "Samantha");
  }
  assert.deepStrictEqual(s.queue.map((u) => u.text), ["Leaves are green.", "They make food."]);
  assert.strictEqual(Speech.live.length, 2);
  s.begin();
  assert.deepStrictEqual(lit, [0]);
  s.finish();
  assert.deepStrictEqual(lit, [0]);
  assert.strictEqual(ended, 0);
  assert.strictEqual(Speech.live.length, 1);
  s.begin();
  assert.deepStrictEqual(lit, [0, 1]);
  s.finish();
  assert.strictEqual(ended, 1);
  assert.strictEqual(Speech.live.length, 0);
  assert.strictEqual(Speech.keep, null);
});

test("the utterance is built with new", (t) => {
  const win = fakeWindow(EN);
  reset(t, win);
  // A class constructor throws when it is called without new.
  assert.throws(() => win.SpeechSynthesisUtterance("x"), TypeError);
  Speech.say("Hello.", "en", 1);
  assert.strictEqual(win.speechSynthesis.queue[0].text, "Hello.");
});

test("stop cancels only when something is speaking or waiting", (t) => {
  const win = fakeWindow(EN);
  reset(t, win);
  assert.strictEqual(Speech.stop(), false);
  assert.deepStrictEqual(win.log, []);
  win.speechSynthesis.speaking = true;
  assert.strictEqual(Speech.stop(), true);
  assert.deepStrictEqual(win.log, ["cancel"]);
  win.speechSynthesis.pending = true;
  Speech.stop();
  assert.deepStrictEqual(win.log, ["cancel", "cancel"]);
});

test("a speak after a cancel waits for the next tick", (t) => {
  const win = fakeWindow(EN);
  reset(t, win);
  const old = [];
  Speech.say(["First one."], "en", 1, { end: () => old.push("end") });
  win.log.length = 0;
  Speech.say(["Second one."], "en", 1);
  assert.deepStrictEqual(win.log, ["cancel"]);
  assert.deepStrictEqual(old, [], "the cancelled run does not report an end");
  t.mock.timers.tick(0);
  assert.deepStrictEqual(win.log, ["cancel", "speak"]);
  assert.strictEqual(win.speechSynthesis.queue[0].text, "Second one.");
});

test("a speak in the same tick as an outside cancel also waits", (t) => {
  const win = fakeWindow(EN);
  reset(t, win);
  win.speechSynthesis.speaking = true;
  Speech.stop();
  win.speechSynthesis.speaking = false;
  Speech.say("Next.", "en", 1);
  assert.deepStrictEqual(win.log, ["cancel"]);
  t.mock.timers.tick(0);
  assert.deepStrictEqual(win.log, ["cancel", "speak"]);
});

test("a stop before the next tick drops the waiting speak", (t) => {
  const win = fakeWindow(EN);
  reset(t, win);
  win.speechSynthesis.speaking = true;
  Speech.say("Never.", "en", 1);
  Speech.stop();
  t.mock.timers.tick(0);
  assert.ok(!win.log.includes("speak"));
});

test("voice choice: the default voice first, novelty voices skipped", () => {
  const fred = { name: "Fred", lang: "en-US", localService: true };
  const bad = { name: "Bad News (English (US))", lang: "en-US", localService: true };
  const sam = { name: "Samantha", lang: "en-US", localService: true };
  const google = { name: "Google US English", lang: "en-US", localService: false };
  const amelie = { name: "Amélie", lang: "fr-CA", localService: true };
  const remote = { name: "Remote", lang: "en-GB", localService: false };
  try {
    global.window = fakeWindow([fred, bad, sam, google]);
    assert.strictEqual(Speech.voice("en"), sam);
    global.window = fakeWindow([fred, bad, sam, Object.assign({ default: true }, google)]);
    assert.strictEqual(Speech.voice("en").name, "Google US English");
    global.window = fakeWindow([Object.assign({ default: true }, amelie), fred, sam]);
    assert.strictEqual(Speech.voice("en"), sam, "a default voice in another language is passed over");
    global.window = fakeWindow([fred, remote]);
    assert.strictEqual(Speech.voice("en"), fred, "with nothing better, the first voice that fits");
    global.window = fakeWindow([amelie]);
    assert.strictEqual(Speech.voice("sw"), null);
    assert.strictEqual(Speech.canRead("sw"), false);
    global.window = fakeWindow([]);
    assert.strictEqual(Speech.canRead("sw"), true);
    const u = Speech.utter("Habari.", "sw", 1);
    assert.strictEqual(u.voice, undefined);
    assert.strictEqual(u.lang, "sw");
  } finally {
    delete global.window;
  }
});

test("Patwa has no voice: no read controls, even when the browser lists no voices", () => {
  try {
    global.window = fakeWindow([]);
    assert.strictEqual(Speech.canRead("jam"), false);
    global.window = fakeWindow([{ name: "Samantha", lang: "en-US", localService: true }]);
    assert.strictEqual(Speech.canRead("jam"), false);
    assert.strictEqual(Speech.voice("jam"), null);
  } finally {
    delete global.window;
  }
});

test("while playing, a paused engine is resumed every 8 seconds", (t) => {
  const win = fakeWindow(EN);
  reset(t, win);
  Speech.say(["One.", "Two."], "en", 1);
  t.mock.timers.tick(8000);
  assert.ok(!win.log.includes("resume"));
  win.speechSynthesis.paused = true;
  t.mock.timers.tick(8000);
  assert.strictEqual(win.log.filter((x) => x === "resume").length, 1);
  Speech.stop();
  win.speechSynthesis.paused = true;
  t.mock.timers.tick(16000);
  assert.strictEqual(win.log.filter((x) => x === "resume").length, 1);
});

test("the first tap speaks an empty utterance once, unless a read already spoke", (t) => {
  const win = fakeWindow(EN);
  reset(t, win);
  Speech.unlock();
  Speech.unlock();
  assert.strictEqual(win.speechSynthesis.queue.length, 1);
  assert.strictEqual(win.speechSynthesis.queue[0].text, "");
  win.speechSynthesis.finish();
  Speech.unlocked = false;
  Speech.say("Hi.", "en", 1);
  Speech.unlock();
  assert.deepStrictEqual(win.speechSynthesis.queue.map((u) => u.text), ["Hi."]);
});

/* ---------- a small page model, enough to mount the reader ---------- */
class Node {
  constructor(tag) { this.tagName = String(tag).toUpperCase(); this.children = []; this.parent = null; this.attrs = {}; this.listeners = {}; this._text = ""; this.className = ""; }
  get classList() {
    const self = this;
    const list = () => self.className.split(/\s+/).filter(Boolean);
    return {
      add(c) { if (!list().includes(c)) self.className = list().concat(c).join(" "); },
      remove(c) { self.className = list().filter((x) => x !== c).join(" "); },
      toggle(c, on) { if (on) this.add(c); else this.remove(c); },
      contains(c) { return list().includes(c); }
    };
  }
  set textContent(v) { this.children = []; this._text = String(v); }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(""); }
  set innerHTML(_) { this.children = []; }
  appendChild(c) { c.parent = this; this.children.push(c); return c; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k]; }
  addEventListener(type, fn) { (this.listeners[type] = this.listeners[type] || []).push(fn); }
  removeEventListener(type, fn) { this.listeners[type] = (this.listeners[type] || []).filter((f) => f !== fn); }
  all() { return this.children.reduce((out, c) => out.concat(c, c.all()), []); }
  contains(n) { return this === n || this.all().includes(n); }
  getElementsByClassName(c) { return this.all().filter((n) => n.classList.contains(c)); }
  querySelector(sel) {
    const want = sel.split(",").map((x) => x.trim());
    return this.all().find((n) => want.some((w) => (w[0] === "." ? n.classList.contains(w.slice(1)) : n.tagName === w.toUpperCase()))) || null;
  }
  focus() {}
  click() { for (let n = this; n; n = n.parent) (n.listeners.click || []).forEach((fn) => fn({ target: this })); }
}

function fakeDocument() {
  return {
    activeElement: null,
    createElement: (tag) => new Node(tag),
    createElementNS: (_, tag) => new Node(tag),
    createTextNode: (text) => { const n = new Node("#text"); n.textContent = text; return n; },
    importNode: (n) => n,
    querySelector: () => null,
    addEventListener() {},
    removeEventListener() {}
  };
}

const BOOK = {
  question: "Why?", language: "en", ages: "6-8", level: 2,
  cover: { type: "custom" },
  pages: [{ text: "First thing here. Second thing here.", picture: { type: "custom" } }, { text: "Page two.", picture: { type: "custom" } }],
  tryThis: { title: "Try", text: "Look outside.", picture: { type: "custom" } },
  quiz: []
};

function mountBook(t) {
  const win = fakeWindow(EN);
  reset(t, win);
  win.Strings = Strings;
  win.Pictures = { svg: () => "", describe: () => "", stages: () => 0, freeformSrc: () => "" };
  win.Export = { markSvg: () => "", wordmarkSvg: () => "", imprintRows: () => [], year: () => 2026 };
  global.document = fakeDocument();
  global.DOMParser = class { parseFromString() { return { documentElement: new Node("svg") }; } };
  t.after(() => { delete global.document; delete global.DOMParser; });
  const root = new Node("div");
  root.isConnected = true;
  const reader = Reader.mount(root, BOOK, {});
  return { win, root, reader };
}

function buttonWith(root, label) {
  return root.all().find((n) => n.tagName === "BUTTON" && n.textContent === label);
}

test("a Patwa book shows no read controls and no error", (t) => {
  const win = fakeWindow(EN);
  reset(t, win);
  win.Strings = Strings;
  win.Pictures = { svg: () => "", describe: () => "", stages: () => 0, freeformSrc: () => "" };
  win.Export = { markSvg: () => "", wordmarkSvg: () => "", imprintRows: () => [], year: () => 2026 };
  global.document = fakeDocument();
  global.DOMParser = class { parseFromString() { return { documentElement: new Node("svg") }; } };
  t.after(() => { delete global.document; delete global.DOMParser; });
  const root = new Node("div");
  root.isConnected = true;
  const reader = Reader.mount(root, Object.assign({}, BOOK, { language: "jam" }), {});
  const jam = Strings.table("jam");
  reader.go(1);
  assert.ok(!buttonWith(root, jam.readToMe));
  assert.ok(!buttonWith(root, Strings.table("en").readToMe));
  assert.ok(!buttonWith(root, jam.hear));
  assert.deepStrictEqual(win.log, []);
  reader.destroy();
});

test("Read to me on the title page reads the first page inside the click", (t) => {
  const { win, root, reader } = mountBook(t);
  const en = Strings.table("en");
  reader.go(1);
  win.log.length = 0;
  buttonWith(root, en.readToMe).click();
  // No timer has run: the speak happened during the click itself.
  assert.deepStrictEqual(win.log, ["speak", "speak"]);
  const s = win.speechSynthesis;
  assert.deepStrictEqual(s.queue.map((u) => u.text), ["First thing here.", "Second thing here."]);
  const spans = root.getElementsByClassName("s");
  s.begin();
  assert.deepStrictEqual(spans.map((n) => n.classList.contains("on")), [true, false]);
  s.finish();
  s.begin();
  assert.deepStrictEqual(spans.map((n) => n.classList.contains("on")), [false, true]);
  s.finish();
  assert.deepStrictEqual(spans.map((n) => n.classList.contains("on")), [false, false]);
  assert.strictEqual(buttonWith(root, en.readToMe).getAttribute("aria-pressed"), "false");
  reader.destroy();
});

test("Next while reading cancels, then the new page reads on the next tick", (t) => {
  const { win, root, reader } = mountBook(t);
  const en = Strings.table("en");
  reader.go(1);
  buttonWith(root, en.readToMe).click();
  win.log.length = 0;
  root.all().find((n) => n.attrs["aria-label"] === en.next).click();
  assert.deepStrictEqual(win.log, ["cancel"]);
  t.mock.timers.tick(0);
  assert.deepStrictEqual(win.log, ["cancel", "speak"]);
  assert.deepStrictEqual(win.speechSynthesis.queue.map((u) => u.text), ["Page two."]);
  reader.destroy();
});

test("a tapped word is read on its own", (t) => {
  const { win, root, reader } = mountBook(t);
  const en = Strings.table("en");
  reader.go(1);
  buttonWith(root, en.iWillRead).click();
  win.speechSynthesis.queue.length = 0;
  win.speechSynthesis.speaking = false;
  win.log.length = 0;
  root.getElementsByClassName("w").find((n) => n.textContent === "here.").click();
  assert.deepStrictEqual(win.log, ["speak"]);
  assert.deepStrictEqual(win.speechSynthesis.queue.map((u) => u.text), ["here"]);
  reader.destroy();
});
