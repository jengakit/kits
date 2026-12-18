"use strict";

// The one place this app asks for text. The address and token are handed to
// the app as JENGAKIT_LLM_URL and JENGAKIT_LLM_TOKEN. One prompt, one reply.

const URL_ = process.env.JENGAKIT_LLM_URL || "";
const TOKEN = process.env.JENGAKIT_LLM_TOKEN || "";
const TIMEOUT_MS = Math.max(10, Number(process.env.BOOK_TIMEOUT_SECONDS) || 90) * 1000;
// The relay counts a reasoning model's hidden thinking against this same
// budget. One such model spent 7000 tokens thinking and returned nothing, and
// wrote a whole book inside 13000, so the default leaves room for both. The
// relay accepts up to 32768.
const MAX_TOKENS = Number(process.env.BOOK_MAX_TOKENS) || 20000;

class RelayError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

function available() {
  return URL_ !== "" && TOKEN !== "";
}

async function ask(systemPrompt, prompt) {
  if (!available()) throw new RelayError("unavailable", "Books are not available right now.");
  let res;
  try {
    res = await fetch(URL_, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: "Bearer " + TOKEN },
      body: JSON.stringify({ prompt, system_prompt: systemPrompt, max_tokens: MAX_TOKENS }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    const timedOut = err && (err.name === "TimeoutError" || err.name === "AbortError");
    throw new RelayError(timedOut ? "timeout" : "unreachable", "The book took too long. Try again.");
  }
  if (res.status === 429 || res.status === 503) throw new RelayError("busy", "Lots of books are being written. Try again soon.");
  if (!res.ok) throw new RelayError("failed", "The book could not be written. Try again.");
  let body;
  try {
    body = await res.json();
  } catch (_) {
    throw new RelayError("failed", "The book could not be written. Try again.");
  }
  // The relay says when the answer was cut at the token budget. Half a
  // book is not a book, and the caller may ask once more. A reply cut before
  // any text came back is cut too, not a failure, so it is checked first.
  if (body && body.finish_reason === "length") throw new RelayError("cut", "The book was cut short. Try again.");
  const text = [body && body.response, body && body.content, body && body.text].find((v) => typeof v === "string");
  if (!text) throw new RelayError("failed", "The book could not be written. Try again.");
  return text;
}

module.exports = { ask, available, RelayError };
