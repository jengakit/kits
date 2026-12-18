"use strict";

const test = require("node:test");
const assert = require("node:assert");
const relay = require("../lib/relay");
const { server, writeBook } = require("../server");

function sample() {
  return {
    title: "A Book",
    pages: Array.from({ length: 6 }, (_, i) => ({ text: "Page " + (i + 1) + " is here. It is short." })),
    tryThis: { title: "Try it", text: "Look around you. Count what you see." },
    quiz: Array.from({ length: 3 }, () => ({ question: "How many?", options: ["1", "2", "3"], answer: 0, why: "One." })),
  };
}

let base, lastSystem;
const realAsk = relay.ask;
const realAvailable = relay.available;

test.before(async () => {
  relay.available = () => true;
  relay.ask = async (system) => { lastSystem = system; return JSON.stringify(sample()); };
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = "http://127.0.0.1:" + server.address().port;
});

test.after(() => {
  relay.ask = realAsk;
  relay.available = realAvailable;
  server.close();
});

let ip = 1;
async function post(body) {
  const res = await fetch(base + "/api/book?wait=1", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": "10.1.0." + ip++ },
    body: JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

test("both names are exported once", () => {
  assert.strictEqual(typeof server.listen, "function");
  assert.strictEqual(typeof writeBook, "function");
});

test("a bad language, age band or level is a 400", async () => {
  for (const bad of [{ language: "de" }, { ages: "3-5" }, { level: 7 }, { level: "x" }]) {
    const out = await post({ topic: "how do bees make honey", ...bad });
    assert.strictEqual(out.status, 400, JSON.stringify(bad));
    assert.strictEqual(out.body.code, "bad_choice");
    assert.strictEqual(out.body.error, "That choice is not available.");
  }
});

test("a missing or long question is a 400 with its code", async () => {
  assert.deepStrictEqual((await post({ language: "en" })).body.code, "type_first");
  assert.deepStrictEqual((await post({ topic: "x".repeat(200) })).body.code, "too_long");
});

test("the choices reach the prompt and the book", async () => {
  const out = await post({ topic: "comment les abeilles font le miel", language: "fr", ages: "9-11", level: 3 });
  assert.strictEqual(out.status, 200);
  assert.strictEqual(out.body.language, "fr");
  assert.strictEqual(out.body.ages, "9-11");
  assert.strictEqual(out.body.level, 3);
  assert.strictEqual(out.body.question, "comment les abeilles font le miel");
  assert.match(out.body.madeOn, /^\d{4}-\d{2}-\d{2}$/);
  assert.ok(lastSystem.includes("Book language: French."));
  assert.ok(lastSystem.includes("Each page has 4 to 5 sentences."));
});

test("no choices means the default book", async () => {
  const out = await post({ topic: "why do leaves change colour" });
  assert.strictEqual(out.status, 200);
  assert.deepStrictEqual([out.body.language, out.body.ages, out.body.level], ["en", "6-8", 2]);
});

test("the static files, health and state answer", async () => {
  const page = await fetch(base + "/");
  assert.match(page.headers.get("content-type"), /text\/html/);
  const json = await fetch(base + "/sample-book.json");
  assert.match(json.headers.get("content-type"), /application\/json/);
  assert.strictEqual((await json.json()).pages.length, 7);
  for (const f of ["strings.js", "reader.js", "export.js", "drawings.js", "scene.js", "pictures.js", "app.js", "style.css"]) {
    assert.strictEqual((await fetch(base + "/" + f)).status, 200, f);
  }
  assert.deepStrictEqual(await (await fetch(base + "/healthz")).json(), { ok: true });
  assert.deepStrictEqual(await (await fetch(base + "/api/state")).json(), { available: true });
  assert.strictEqual((await fetch(base + "/../server.js")).status, 404);
});
