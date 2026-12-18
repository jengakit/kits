"use strict";

const test = require("node:test");
const assert = require("node:assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");
const exporter = require("../public/export.js");
const sample = require("../public/sample-book.json");

const PUBLIC = path.join(__dirname, "..", "public");
const read = (f) => fs.readFileSync(path.join(PUBLIC, f), "utf8");
const assets = { css: read("style.css"), strings: read("strings.js"), drawings: read("drawings.js"), scene: read("scene.js"), pictures: read("pictures.js"), exporter: read("export.js"), reader: read("reader.js") };
const esc = exporter.esc;

test("the saved page holds the whole book", () => {
  const html = exporter.buildStandaloneHtml(sample, assets);
  assert.ok(html.startsWith("<!DOCTYPE html>"));
  assert.ok(html.includes("© 2026 Jenga AI"), "notice");
  assert.ok(html.includes("<dd>18 December 2026</dd>"), "day-first date");
  assert.ok(html.includes("<title>" + esc(sample.title) + "</title>"), "title");
  assert.ok(html.includes(esc(sample.question)), "question");
  for (const p of sample.pages) assert.ok(html.includes(esc(p.text)), p.text);
  assert.ok(html.includes(esc(sample.tryThis.text)));
  for (const q of sample.quiz) {
    assert.ok(html.includes(esc(q.question)));
    assert.ok(html.includes(esc(q.why)));
  }
  assert.ok(html.includes('class="pp pp-answers"'));
});

test("the saved page needs no network", () => {
  const html = exporter.buildStandaloneHtml(sample, assets);
  assert.ok(!/<script[^>]+src=/i.test(html), "script src");
  assert.ok(!/<link[^>]+href=/i.test(html), "link href");
  assert.ok(!/(src|href)\s*=\s*["']https?:/i.test(html), "remote reference");
  assert.ok(!/@import/i.test(html), "css import");
  // Seven inline scripts, and nothing inside them closes a script early.
  assert.strictEqual((html.match(/<\/script>/gi) || []).length, 7);
});

test("the book data survives the trip and cannot close its script", () => {
  const book = JSON.parse(JSON.stringify(sample));
  book.pages[0].text = "A </script><script>alert(1)</script> line.";
  const html = exporter.buildStandaloneHtml(book, assets);
  assert.ok(!html.includes("<script>alert(1)"));
  const data = html.match(/var BOOK = (.*);\nReader\.mount/)[1];
  assert.deepStrictEqual(JSON.parse(data), book);
});

test("the inline scripts run together", () => {
  const html = exporter.buildStandaloneHtml(sample, assets);
  // A script element ends at the first closing tag, as a browser reads it.
  const scripts = html.split("<script>\n").slice(1).map((s) => s.slice(0, s.indexOf("</script>")));
  assert.strictEqual(scripts.length, 7);
  const box = { console };
  box.window = box;
  vm.createContext(box);
  for (const s of scripts.slice(0, 6)) vm.runInContext(s, box);
  assert.strictEqual(typeof box.Reader.mount, "function");
  assert.strictEqual(typeof box.Export.buildStandaloneHtml, "function");
  assert.ok(box.Pictures.svg(sample.cover).startsWith("<svg"));
});

test("an Arabic book reads right to left", () => {
  const html = exporter.buildStandaloneHtml({ ...sample, language: "ar" }, assets);
  assert.ok(html.includes('<html lang="ar" dir="rtl"'));
});

test("the file name comes from the question", () => {
  assert.strictEqual(exporter.slug("How do bees make honey?"), "how-do-bees-make-honey");
  assert.strictEqual(exporter.slug("¿Cómo hacen miel las abejas?"), "como-hacen-miel-las-abejas");
  assert.strictEqual(exporter.slug("كيف يصنع النحل العسل؟"), "book");
});
