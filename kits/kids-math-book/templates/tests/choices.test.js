"use strict";

const test = require("node:test");
const assert = require("node:assert");
const book = require("../lib/book");
const sample = require("../public/sample-book.json");

function raw() {
  return {
    title: "Bees",
    pages: Array.from({ length: 6 }, (_, i) => ({ text: "Page " + (i + 1) + " is here. It is short." })),
    tryThis: { title: "Look", text: "Watch a flower. Count the bees." },
    quiz: Array.from({ length: 3 }, () => ({ question: "What do bees drink?", options: ["Nectar", "Milk", "Rain"], answer: 0, why: "Nectar is sweet." })),
  };
}

test("missing choices take the defaults", () => {
  assert.deepStrictEqual(book.cleanChoices({}), { language: "en", ages: "6-8", level: 2 });
  assert.deepStrictEqual(book.cleanChoices({ language: "", ages: null }), { language: "en", ages: "6-8", level: 2 });
});

test("every listed choice is accepted", () => {
  for (const language of ["en", "fr", "es", "pt", "sw", "yo", "ha", "ar", "jam"]) {
    for (const ages of ["4-6", "6-8", "9-11"]) {
      for (const level of [1, 2, 3]) assert.deepStrictEqual(book.cleanChoices({ language, ages, level }), { language, ages, level });
    }
  }
  assert.strictEqual(book.cleanChoices({ level: "3" }).level, 3);
});

test("a choice off the list is refused", () => {
  const bad = [{ language: "de" }, { language: "EN" }, { language: 7 }, { ages: "5-7" }, { ages: "6 to 8" }, { level: 4 }, { level: 0 }, { level: "two" }, { level: 2.5 }];
  for (const b of bad) {
    assert.throws(() => book.cleanChoices(b), (err) => err instanceof book.BookError && err.code === "bad_choice", JSON.stringify(b));
  }
});

test("the book carries the question, language, ages, level and date", () => {
  const out = book.normalise(raw(), { topic: "How do bees make honey?", language: "fr", ages: "4-6", level: 1, madeOn: "2026-12-18" });
  assert.strictEqual(out.question, "How do bees make honey?");
  assert.strictEqual(out.language, "fr");
  assert.strictEqual(out.ages, "4-6");
  assert.strictEqual(out.level, 1);
  assert.strictEqual(out.madeOn, "2026-12-18");
  const plain = book.normalise(raw());
  assert.strictEqual(plain.language, "en");
  assert.match(plain.madeOn, /^\d{4}-\d{2}-\d{2}$/);
});

test("a new word is kept, a broken one is dropped", () => {
  const data = raw();
  data.pages[0].newWord = { word: "nectar", meaning: "sweet juice inside a flower" };
  data.pages[1].newWord = { word: "pollen" };
  data.pages[2].newWord = "hive";
  const out = book.normalise(data);
  assert.deepStrictEqual(out.pages[0].newWord, { word: "nectar", meaning: "sweet juice inside a flower" });
  assert.strictEqual(out.pages[1].newWord, undefined);
  assert.strictEqual(out.pages[2].newWord, undefined);
});

test("the sample book is a complete normalised book", () => {
  const again = book.normalise(sample, sample);
  assert.strictEqual(sample.pages.length, 7);
  assert.deepStrictEqual(again.pages.map((p) => p.text), sample.pages.map((p) => p.text));
  assert.ok(sample.pages.some((p) => p.newWord));
  assert.ok(sample.pages.some((p) => p.example));
  assert.strictEqual(sample.quiz.length, 3);
  assert.strictEqual(sample.language, "en");
  assert.ok(sample.question && sample.madeOn);
});
