"use strict";

const test = require("node:test");
const assert = require("node:assert");

process.env.JENGAKIT_LLM_URL = "http://relay.test/chat";
process.env.JENGAKIT_LLM_TOKEN = "t";
delete process.env.BOOK_MAX_TOKENS;
const relay = require("../lib/relay");

const realFetch = global.fetch;
let sent;
function answer(body, status) {
  global.fetch = async (url, init) => {
    sent = JSON.parse(init.body);
    return { ok: (status || 200) < 400, status: status || 200, json: async () => body };
  };
}
test.after(() => { global.fetch = realFetch; });

async function code(promise) {
  try {
    await promise;
    return "ok";
  } catch (err) {
    return err.code;
  }
}

test("a reply cut at the budget is cut, even when it carries no text", async () => {
  answer({ response: "", finish_reason: "length" });
  assert.strictEqual(await code(relay.ask("s", "p")), "cut");
  answer({ finish_reason: "length" });
  assert.strictEqual(await code(relay.ask("s", "p")), "cut");
  answer({ response: "{\"title\":", finish_reason: "length" });
  assert.strictEqual(await code(relay.ask("s", "p")), "cut");
});

test("a whole reply comes back and an empty one fails", async () => {
  answer({ response: "{}", finish_reason: "stop" });
  assert.strictEqual(await relay.ask("s", "p"), "{}");
  answer({ response: "" });
  assert.strictEqual(await code(relay.ask("s", "p")), "failed");
  answer({}, 503);
  assert.strictEqual(await code(relay.ask("s", "p")), "busy");
});

test("the token budget leaves room for a model that thinks first", async () => {
  answer({ response: "{}" });
  await relay.ask("s", "p");
  assert.strictEqual(sent.max_tokens, 20000);
});
