"use strict";

const test = require("node:test");
const assert = require("node:assert");
const prompt = require("../lib/prompt");

// The limits each age band and level must put in front of the model.
const EXPECTED = {
  "4-6": { 1: ["Each page has 1 sentence.", 6, 6], 2: ["Each page has 1 to 2 sentences.", 7, 12], 3: ["Each page has 2 sentences.", 8, 16] },
  "6-8": { 1: ["Each page has 2 sentences.", 8, 16], 2: ["Each page has 2 to 3 sentences.", 10, 28], 3: ["Each page has 3 sentences.", 12, 36] },
  "9-11": { 1: ["Each page has 3 to 4 sentences.", 12, 45], 2: ["Each page has 4 to 5 sentences.", 14, 65], 3: ["Each page has 4 to 5 sentences.", 16, 80] },
};

test("every age band and level puts its own limits in the prompt", () => {
  for (const ages of Object.keys(EXPECTED)) {
    for (const level of [1, 2, 3]) {
      const [sentences, perSentence, perPage] = EXPECTED[ages][level];
      const text = prompt.systemPrompt({ language: "en", ages, level });
      assert.ok(text.includes(sentences), ages + " level " + level + ": " + sentences);
      assert.ok(text.includes("At most " + perSentence + " words in a sentence and at most " + perPage + " words on a page."), ages + " " + level);
      assert.ok(text.includes("Level " + level + " for ages " + prompt.AGES[ages].years + ":"));
      assert.ok(text.includes("children aged " + prompt.AGES[ages].years));
    }
  }
});

test("the tables cover every band and level and grow with the level", () => {
  assert.deepStrictEqual(Object.keys(prompt.LEVELS), ["4-6", "6-8", "9-11"]);
  for (const ages of Object.keys(prompt.LEVELS)) {
    const rows = [1, 2, 3].map((l) => prompt.LEVELS[ages][l]);
    for (let i = 1; i < 3; i++) assert.ok(rows[i].pageWords > rows[i - 1].pageWords, ages);
  }
  assert.ok(prompt.systemPrompt({ ages: "9-11", level: 3 }).includes("one longer maths word"));
  assert.ok(!prompt.systemPrompt({ ages: "9-11", level: 2 }).includes("one longer maths word"));
  for (const ages of Object.keys(prompt.LEVELS)) {
    for (const level of [1, 2, 3]) {
      const row = prompt.LEVELS[ages][level];
      assert.ok(row.examples >= 1, ages + " " + level + " has a worked example");
      const text = prompt.systemPrompt({ ages, level });
      assert.ok(text.includes("a worked example"), ages + " " + level);
      assert.ok(text.includes("at or below " + row.numbers + ","), ages + " " + level);
    }
  }
});

test("the book language is named and the library keys stay English", () => {
  for (const [code, name] of Object.entries(prompt.LANGUAGES)) {
    const text = prompt.systemPrompt({ language: code, ages: "6-8", level: 2 });
    assert.ok(text.includes("Book language: " + name + "."), code);
    assert.ok(text.includes("always write them in English"), code);
    assert.ok(text.includes('"newWord"'), code);
  }
});

test("unknown choices fall back to the defaults and the default prompt is kept", () => {
  assert.strictEqual(prompt.systemPrompt({ language: "xx", ages: "1-2", level: 9 }), prompt.SYSTEM_PROMPT);
  assert.strictEqual(prompt.systemPrompt(), prompt.SYSTEM_PROMPT);
  assert.ok(prompt.userPrompt("fractions").includes("<topic>fractions</topic>"));
  assert.ok(prompt.userPrompt("fractions").includes("maths question"));
});

test("the picture list names every type in the library", () => {
  const lib = require("../public/pictures.js");
  for (const type of lib.TYPES) assert.ok(prompt.SYSTEM_PROMPT.includes("- " + type + ": {"), type);
  for (const word of ["Every step must be correct", "one jump per step on a number_line", "A quiz picture shows the question and never the answer"]) {
    assert.ok(prompt.SYSTEM_PROMPT.includes(word), word);
  }
});
