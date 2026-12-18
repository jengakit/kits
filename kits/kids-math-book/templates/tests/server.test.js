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
  const res = await fetch(base + "/api/book", {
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
