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

const Scene = require("../public/scene.js");
const lib = require("../public/pictures.js");
const scenes = require("../lib/scene");

test("every library type carries a when clause and the principle comes first", () => {
  const text = prompt.SYSTEM_PROMPT;
  const at = text.indexOf("Every picture shows the thing the page talks about, drawn, with the words pointing at the parts they name.");
  assert.ok(at > 0 && at < text.indexOf("- fraction_circle:"));
  for (const type of lib.TYPES.filter((t) => t !== "scene")) assert.ok(new RegExp("\\n- " + type + ": only when the page is about ").test(text), type);
  for (const word of ["Every step must be correct", "one jump per step on a number_line", "one label per step on a scene",
    "A quiz picture shows the question and never the answer", "Never write the subject as a word inside a shape and call it a picture.",
    "140 to 200 across when it is the subject of the page, and the things around it 60 to 100 across"]) {
    assert.ok(text.includes(word), word);
  }
});

test("the scene is described in full, with every shape and colour name and no symbols", () => {
  const text = prompt.SYSTEM_PROMPT;
  for (const colour of Object.keys(Scene.COLOURS)) assert.ok(text.includes(colour), colour);
  for (const shape of Scene.SHAPES) assert.ok(text.includes('"shape":"' + shape + '"'), shape);
  assert.ok(text.includes('{"arrow":true,'));
  assert.ok(text.includes("There are no ready-made drawings in this book"));
  assert.ok(!text.includes('"symbol"'));
  assert.ok(text.includes('{"text":"one quarter","x":170,"y":100}'));
});

test("the prompt has no colour codes and no retired picture types", () => {
  const text = prompt.SYSTEM_PROMPT;
  assert.ok(!/#[0-9A-Fa-f]{3,8}\b/.test(text));
  assert.ok(!/labelled|custom/i.test(text));
  assert.ok(!/svg/i.test(text));
});

test("the four worked scenes survive the checks unchanged", () => {
  const lines = prompt.SYSTEM_PROMPT.split("\n").filter((l) => /^- [^:]+: \{"type":"scene"/.test(l));
  assert.strictEqual(lines.length, 4);
  for (const line of lines) {
    const raw = JSON.parse(line.slice(line.indexOf("{")));
    const clean = scenes.scene(raw, "");
    assert.ok(clean, line);
    assert.strictEqual(clean.items.length, raw.items.length, line);
    assert.deepStrictEqual(clean.labels.map((l) => l.text), raw.labels.map((l) => l.text), line);
    for (const l of raw.labels) assert.ok(l.x >= 130 && l.x <= 270, line);
  }
  const text = lines.join("\n");
  assert.strictEqual((text.match(/"shape":"line"/g) || []).length >= 3, true, "apples crossed out");
  assert.ok(text.includes('"fill":"orange"') && text.includes("one quarter"));
  assert.ok(text.includes('"arrow":true'));
});

test("a Patwa book is asked for in the Cassidy-JLU spelling", () => {
  assert.strictEqual(prompt.LANGUAGES.jam, "Jamaican Patois (Patwa), written in the Cassidy-JLU spelling");
  assert.ok(prompt.systemPrompt({ language: "jam", ages: "6-8", level: 2 }).includes("Cassidy-JLU"));
});
