"use strict";

const test = require("node:test");
const assert = require("node:assert");
const book = require("../lib/book");

function sample() {
  return {
    title: "What Is a Fraction",
    pages: Array.from({ length: 6 }, (_, i) => ({ text: "Page " + (i + 1) + " is here. It is short." })),
    tryThis: { title: "Fold a paper", text: "Fold a sheet in half. Count the parts." },
    quiz: Array.from({ length: 3 }, () => ({
      question: "What is half of 4?",
      options: ["2", "3", "4"],
      answer: 0,
      why: "Half of 4 is 2.",
    })),
  };
}

test("accepts a complete book", () => {
  const out = book.normalise(JSON.stringify(sample()));
  assert.strictEqual(out.offTopic, false);
  assert.strictEqual(out.pages.length, 6);
});

test("accepts a reply wrapped in a code fence", () => {
  const out = book.normalise("```json\n" + JSON.stringify(sample()) + "\n```");
  assert.strictEqual(out.quiz.length, 3);
});

test("keeps an off-topic redirect", () => {
  const out = book.normalise({ offTopic: true, redirect: "Try a shapes question.", suggestions: ["What is a triangle?"] });
  assert.strictEqual(out.offTopic, true);
  assert.strictEqual(out.suggestions.length, 1);
});

test("an off-topic reply with no redirect gets the maths one", () => {
  const out = book.normalise({ offTopic: true });
  assert.match(out.redirect, /maths/);
  assert.deepStrictEqual(out.suggestions, []);
});

test("keeps a worked example", () => {
  const data = sample();
  data.pages[1].example = { problem: "Share 6 apples between 2 friends.", steps: ["6 split in 2 groups", "3 in each group"], answer: "3 each" };
  const out = book.normalise(data);
  assert.strictEqual(out.pages[1].example.steps.length, 2);
  assert.strictEqual(out.pages[0].example, undefined);
});

test("refuses an example with no steps", () => {
  const data = sample();
  data.pages[1].example = { problem: "1 + 1", steps: [], answer: "2" };
  assert.throws(() => book.normalise(data), book.BookError);
});

test("refuses too few pages", () => {
  const data = sample();
  data.pages = data.pages.slice(0, 3);
  assert.throws(() => book.normalise(data), book.BookError);
});

test("refuses an answer outside the options", () => {
  const data = sample();
  data.quiz[0].answer = 5;
  assert.throws(() => book.normalise(data), book.BookError);
});

test("cleans the topic", () => {
  assert.strictEqual(book.cleanTopic("  how does <b>the heart</b> work "), "how does b the heart /b work");
  assert.throws(() => book.cleanTopic("hi"), book.BookError);
  assert.throws(() => book.cleanTopic("x".repeat(200)), book.BookError);
});
