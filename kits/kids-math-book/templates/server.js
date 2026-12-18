"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const relay = require("./lib/relay");
const book = require("./lib/book");
const prompt = require("./lib/prompt");
process.on("unhandledRejection", (err) => { console.error("unhandled rejection", err); });
process.on("uncaughtException", (err) => { console.error("uncaught exception", err); });

const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, "public");
const MAX_BODY = 2048;
const PER_MINUTE = Number(process.env.BOOK_PER_MINUTE) || 6;

const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".json": "application/json; charset=utf-8",
};

const hits = new Map();

function allowed(ip) {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < 60000);
  if (recent.length >= PER_MINUTE) {
    hits.set(ip, recent);
    return false;
  }
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 5000) hits.clear();
  return true;
}

function send(res, status, body, headers = {}) {
  const isText = typeof body === "string";
  res.writeHead(status, {
    "Content-Type": isText ? "text/plain; charset=utf-8" : "application/json",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...headers,
  });
  res.end(isText ? body : JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(new book.BookError("That question is too long.", "too_long"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

// A book takes longer than the edge in front of the app will hold a request
// open, so the browser is answered at once with a job id and fetches the
// book when it is ready. ?wait=1 keeps the held request for callers that
// want the book in the reply.
const MAX_WRITING = 8;
const KEEP_DONE_MS = 10 * 60 * 1000;
const KEEP_WRITING_MS = 5 * 60 * 1000;
const jobs = new Map();

function writingCount() {
  let n = 0;
  for (const job of jobs.values()) if (job.state === "writing") n += 1;
  return n;
}

// A finished book nobody fetched, or a write that never came back, would
// otherwise stay in memory for the life of the process.
function sweep() {
  const now = Date.now();
  for (const [id, job] of jobs) {
    const old = job.state === "writing" ? now - job.startedAt > KEEP_WRITING_MS : now - job.madeAt > KEEP_DONE_MS;
    if (old) jobs.delete(id);
  }
}
setInterval(sweep, 30000).unref();

async function makeBook(req, res) {
  const ip = String(req.headers["x-forwarded-for"] || req.socket.remoteAddress || "").split(",")[0].trim();
  if (!allowed(ip)) return send(res, 429, { error: "Too many books. Wait a minute.", code: "too_many" });
  let topic, choices;
  try {
    const raw = JSON.parse((await readBody(req)) || "{}");
    topic = book.cleanTopic(raw.topic);
    choices = book.cleanChoices(raw);
  } catch (err) {
    if (err instanceof book.BookError) return send(res, 400, { error: err.message, code: err.code });
    return send(res, 400, { error: "Type a question first.", code: "type_first" });
  }
  const wait = new URL(req.url, "http://local").searchParams.get("wait") === "1";
  if (wait) {
    try {
      return send(res, 200, await writeBook(topic, choices));
    } catch (err) {
      const [status, body] = failure(err);
      return send(res, status, body);
    }
  }
  sweep();
  if (writingCount() >= MAX_WRITING) return send(res, 429, { error: "Too many books. Wait a minute.", code: "too_many" });
  const id = crypto.randomUUID();
  const job = { state: "writing", startedAt: Date.now(), madeAt: 0, book: null, status: 0, body: null };
  jobs.set(id, job);
  writeBook(topic, choices).then(
    (made) => { job.state = "done"; job.book = made; job.madeAt = Date.now(); },
    (err) => { [job.status, job.body] = failure(err); job.state = "failed"; job.madeAt = Date.now(); }
  );
  return send(res, 202, { id });
}

// The answer a finished job gives is handed over once, then forgotten.
function bookJob(res, id) {
  const job = jobs.get(id);
  if (!job) return send(res, 404, { error: "That book is gone. Ask again.", code: "gone" });
  if (job.state === "writing") return send(res, 200, { state: "writing" });
  jobs.delete(id);
  if (job.state === "done") return send(res, 200, { state: "done", book: job.book });
  return send(res, job.status, job.body);
}

function failure(err) {
  if (err instanceof relay.RelayError) return [STATUS[err.code] || 500, { error: err.message, code: err.code }];
  if (err instanceof book.BookError) return [500, { error: "The book was not ready. Try again.", code: "not_ready" }];
  console.error("book failed:", err && err.message);
  return [500, { error: "Something went wrong. Try again.", code: "error" }];
}

// The proxy in front of the app replaces a 502 or a 504 with its own HTML
// page, which the browser then cannot read as JSON. So a failed book is a
// 500, a busy relay a 429, and only a missing relay a 503.
const STATUS = { unavailable: 503, busy: 429 };

// Two tries. A reply that came back cut short or unreadable is usually the
// model's variance, and a second ask is cheaper than a failed book.
async function writeBook(topic, choices) {
  const meta = { topic, ...book.cleanChoices(choices), madeOn: new Date().toISOString().slice(0, 10) };
  let last;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const text = await relay.ask(prompt.systemPrompt(meta), prompt.userPrompt(topic));
      return book.normalise(text, meta);
    } catch (err) {
      const again = (err instanceof relay.RelayError && err.code === "cut") || err instanceof book.BookError;
      if (!again) throw err;
      last = err;
    }
  }
  throw last;
}

function serveStatic(req, res) {
  const url = new URL(req.url, "http://local");
  const rel = url.pathname === "/" ? "index.html" : decodeURIComponent(url.pathname).replace(/^\/+/, "");
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR + path.sep)) return send(res, 404, "Not found");
  fs.readFile(file, (err, data) => {
    if (err) return send(res, 404, "Not found");
    res.writeHead(200, {
      "Content-Type": TYPES[path.extname(file)] || "application/octet-stream",
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const pathname = (req.url || "/").split("?")[0];
  if (pathname === "/healthz" && req.method === "GET") return send(res, 200, { ok: true });
  if (pathname === "/api/state" && req.method === "GET") return send(res, 200, { available: relay.available() });
  if (pathname === "/api/book") {
    if (req.method !== "POST") return send(res, 405, { error: "Not allowed." });
    return makeBook(req, res);
  }
  if (pathname.startsWith("/api/book/")) {
    if (req.method !== "GET") return send(res, 405, { error: "Not allowed." });
    return bookJob(res, pathname.slice("/api/book/".length));
  }
  if (req.method !== "GET") return send(res, 405, "Not allowed");
  return serveStatic(req, res);
});

if (require.main === module) {
  server.listen(PORT, "0.0.0.0", () => console.log("listening on " + PORT));
}

module.exports = { server, writeBook };
