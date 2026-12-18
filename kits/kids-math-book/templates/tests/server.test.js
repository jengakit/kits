"use strict";

const test = require("node:test");
const assert = require("node:assert");
const relay = require("../lib/relay");
const { server } = require("../server");

function sample() {
  return {
    title: "A Book",
    pages: Array.from({ length: 6 }, (_, i) => ({ text: "Page " + (i + 1) + " is here. It is short." })),
    tryThis: { title: "Try it", text: "Look around you. Count what you see." },
    quiz: Array.from({ length: 3 }, () => ({ question: "How many?", options: ["1", "2", "3"], answer: 0, why: "One." })),
  };
}

let base;
const realAsk = relay.ask;
const realAvailable = relay.available;

test.before(async () => {
  relay.available = () => true;
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = "http://127.0.0.1:" + server.address().port;
});

test.after(() => {
  relay.ask = realAsk;
  relay.available = realAvailable;
  server.close();
});

async function book(topic) {
  const res = await fetch(base + "/api/book?wait=1", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": "10.0.0." + Math.floor(Math.random() * 250) },
    body: JSON.stringify({ topic }),
  });
  return { status: res.status, type: res.headers.get("content-type"), body: await res.json() };
}

test("a reply cut at the budget is asked for once more", async () => {
  let calls = 0;
  relay.ask = async () => {
    calls += 1;
    if (calls === 1) throw new relay.RelayError("cut", "The book was cut short. Try again.");
    return JSON.stringify(sample());
  };
  const out = await book("why is the sky blue and the sea too");
  assert.strictEqual(out.status, 200);
  assert.strictEqual(calls, 2);
  assert.strictEqual(out.body.pages.length, 6);
});

test("an unreadable reply is asked for once more", async () => {
  let calls = 0;
  relay.ask = async () => {
    calls += 1;
    return calls === 1 ? '{"title": "half a' : JSON.stringify(sample());
  };
  const out = await book("how do rivers start on a mountain");
  assert.strictEqual(out.status, 200);
  assert.strictEqual(calls, 2);
});

test("a book that fails twice is a 500 with a sentence, never a 502", async () => {
  relay.ask = async () => '{"title": "half a';
  const out = await book("what makes thunder so loud at night");
  assert.strictEqual(out.status, 500);
  assert.match(out.type, /application\/json/);
  assert.strictEqual(out.body.error, "The book was not ready. Try again.");
});

test("a relay failure is a 500, a busy relay a 429, a missing relay a 503", async () => {
  relay.ask = async () => { throw new relay.RelayError("failed", "The book could not be written. Try again."); };
  assert.strictEqual((await book("where do clouds come from today")).status, 500);
  relay.ask = async () => { throw new relay.RelayError("busy", "Lots of books are being written. Try again soon."); };
  assert.strictEqual((await book("why do cats purr when happy")).status, 429);
  relay.ask = async () => { throw new relay.RelayError("unavailable", "Books are not available right now."); };
  assert.strictEqual((await book("how deep is the ocean floor")).status, 503);
});

let n = 0;
function ip() { n += 1; return "10.2." + Math.floor(n / 250) + "." + (n % 250); }

async function start(topic) {
  const res = await fetch(base + "/api/book", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Forwarded-For": ip() },
    body: JSON.stringify({ topic }),
  });
  return { status: res.status, body: await res.json() };
}

async function fetchJob(id) {
  const res = await fetch(base + "/api/book/" + id);
  return { status: res.status, type: res.headers.get("content-type"), body: await res.json() };
}

function gate() {
  let open;
  const shut = new Promise((resolve) => { open = resolve; });
  return { shut, open };
}

async function until(id) {
  for (let i = 0; i < 50; i++) {
    const out = await fetchJob(id);
    if (out.body.state !== "writing") return out;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error("still writing");
}

test("a book is answered at once with an id, then fetched once it is written", async () => {
  const g = gate();
  relay.ask = async () => { await g.shut; return JSON.stringify(sample()); };
  const out = await start("why does the moon change shape");
  assert.strictEqual(out.status, 202);
  assert.match(out.body.id, /^[0-9a-f-]{36}$/);
  assert.deepStrictEqual((await fetchJob(out.body.id)).body, { state: "writing" });
  g.open();
  const done = await until(out.body.id);
  assert.strictEqual(done.status, 200);
  assert.strictEqual(done.body.state, "done");
  assert.strictEqual(done.body.book.pages.length, 6);
  assert.strictEqual(done.body.book.question, "why does the moon change shape");
  assert.strictEqual((await fetchJob(out.body.id)).status, 404);
});

test("a failed book answers the fetch with its own status and code", async () => {
  relay.ask = async () => { throw new relay.RelayError("busy", "Lots of books are being written. Try again soon."); };
  const busy = await until((await start("why is snow white and cold")).body.id);
  assert.strictEqual(busy.status, 429);
  assert.match(busy.type, /application\/json/);
  assert.deepStrictEqual(busy.body, { error: "Lots of books are being written. Try again soon.", code: "busy" });
  relay.ask = async () => '{"title": "half a';
  const broken = await until((await start("what makes a rainbow in the sky")).body.id);
  assert.strictEqual(broken.status, 500);
  assert.deepStrictEqual(broken.body, { error: "The book was not ready. Try again.", code: "not_ready" });
});

test("an unknown id is gone", async () => {
  const out = await fetchJob("00000000-0000-4000-8000-000000000000");
  assert.strictEqual(out.status, 404);
  assert.deepStrictEqual(out.body, { error: "That book is gone. Ask again.", code: "gone" });
  assert.strictEqual((await fetch(base + "/api/book/x", { method: "POST" })).status, 405);
});

test("a ninth book written at once is too many", async () => {
  const g = gate();
  relay.ask = async () => { await g.shut; return JSON.stringify(sample()); };
  const ids = [];
  for (let i = 0; i < 8; i++) {
    const out = await start("how tall is the tallest tower " + i);
    assert.strictEqual(out.status, 202);
    ids.push(out.body.id);
  }
  const ninth = await start("how far away is the sun");
  assert.strictEqual(ninth.status, 429);
  assert.deepStrictEqual(ninth.body, { error: "Too many books. Wait a minute.", code: "too_many" });
  g.open();
  for (const id of ids) assert.strictEqual((await until(id)).body.state, "done");
  assert.strictEqual((await start("how big is the whole earth")).status, 202);
});

test("wait=1 answers with the book in the reply", async () => {
  relay.ask = async () => JSON.stringify(sample());
  const out = await book("why do stars twinkle at night");
  assert.strictEqual(out.status, 200);
  assert.strictEqual(out.body.pages.length, 6);
  assert.strictEqual(out.body.state, undefined);
});
