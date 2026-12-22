"use strict";

const test = require("node:test");
const assert = require("node:assert");
const strings = require("../public/strings.js");
const prompt = require("../lib/prompt");

function shape(obj) {
  return Object.keys(obj).sort().map((k) => {
    const v = obj[k];
    if (Array.isArray(v)) return k + "[" + v.length + "]";
    if (v && typeof v === "object") return k + "{" + shape(v).join(",") + "}";
    return k;
  });
}

function leaves(obj, out = []) {
  for (const v of Object.values(obj)) {
    if (v && typeof v === "object") leaves(v, out);
    else out.push(v);
  }
  return out;
}

test("the nine reading languages match the languages the server accepts", () => {
  assert.deepStrictEqual(strings.LANGS.map((l) => l.code), Object.keys(prompt.LANGUAGES));
  assert.deepStrictEqual(Object.keys(strings.TABLE), Object.keys(prompt.LANGUAGES));
  assert.strictEqual(strings.lang("ar").dir, "rtl");
  assert.strictEqual(strings.lang("jam").name, "Patwa");
  assert.strictEqual(strings.lang("jam").dir, undefined);
});

test("every language has every key", () => {
  const want = shape(strings.TABLE.en);
  for (const code of Object.keys(strings.TABLE)) assert.deepStrictEqual(shape(strings.TABLE[code]), want, code);
  for (const code of Object.keys(strings.TABLE)) assert.deepStrictEqual(Object.keys(strings.TABLE[code].ageRange), Object.keys(prompt.AGES), code);
});

test("every string is filled in, free of em-dashes and keeps its slots", () => {
  for (const code of Object.keys(strings.TABLE)) {
    for (const v of leaves(strings.TABLE[code])) {
      assert.strictEqual(typeof v, "string", code);
      assert.ok(v.trim().length > 0, code);
      assert.ok(!v.includes("\u2014"), code + ": " + v);
    }
    for (const key of ["agesBand", "levelN", "pageOf", "nOf", "questionOf", "backTitle"]) {
      const slots = (s) => (s.match(/\{\w+\}/g) || []).sort().join();
      assert.strictEqual(slots(strings.TABLE[code][key]), slots(strings.TABLE.en[key]), code + " " + key);
    }
  }
});

test("labels stay short", () => {
  const labels = ["series", "seriesFor", "subject", "question", "ages", "level", "readIn", "open", "begin", "seriesRow", "language", "made", "cover",
    "youAsked", "readToMe", "iWillRead", "pause", "speed", "slow", "normal", "fast", "back", "next", "newWord", "hear", "nextStep", "answer",
    "tryAtHome", "book", "right", "notThis", "readIt", "quiz", "answers", "inSeries", "save", "newQuestion", "saveTitle", "webPage", "pdf", "close"];
  for (const key of labels) {
    const words = strings.TABLE.en[key].split(/\s+/).length;
    assert.ok(words <= 4, key + " is " + words + " words");
    assert.ok(!/\.$/.test(strings.TABLE.en[key]), key + " ends with a full stop");
  }
  assert.ok(/^e\.g\. /.test(strings.TABLE.en.placeholder));
});

test("fill puts values in their slots", () => {
  assert.strictEqual(strings.fill(strings.TABLE.en.pageOf, { n: 3, N: 9 }), "Page 3 of 9");
  assert.strictEqual(strings.fill(strings.TABLE.fr.agesBand, { a: "6 à 8" }), "6 à 8 ans");
});
