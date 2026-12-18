"use strict";

// Turns the model's reply into a book the page can trust. Anything that does
// not fit the shape is refused here, so the page never has to guess.

const pictures = require("./pictures");
const prompt = require("./prompt");

const MIN_PAGES = 6;
const MAX_PAGES = 8;
const QUIZ_SIZE = 3;
const OPTIONS = 3;
const MAX_TOPIC = 120;

class BookError extends Error {
  constructor(message, code) {
    super(message);
    this.code = code || "not_ready";
  }
}

// The three cover choices. A missing one takes the default; one that is
// present but not on the list is refused.
const CHOICES = {
  language: Object.keys(prompt.LANGUAGES),
  ages: Object.keys(prompt.AGES),
  level: [1, 2, 3],
};

function cleanChoices(raw) {
  const data = raw && typeof raw === "object" ? raw : {};
  const out = {};
  for (const name of Object.keys(CHOICES)) {
    let value = data[name];
    if (value === undefined || value === null || value === "") {
      out[name] = prompt.DEFAULTS[name];
      continue;
    }
    if (name === "level" && typeof value === "string" && /^\d$/.test(value)) value = Number(value);
    if (!CHOICES[name].includes(value)) throw new BookError("That choice is not available.", "bad_choice");
    out[name] = value;
  }
  return out;
}

function cleanTopic(raw) {
  if (typeof raw !== "string") throw new BookError("Type a question first.", "type_first");
  const topic = raw.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim();
  if (topic.length < 3) throw new BookError("Type a question first.", "type_first");
  if (topic.length > MAX_TOPIC) throw new BookError("That question is too long.", "too_long");
  return topic;
}

function extractJson(text) {
  if (typeof text !== "string") throw new BookError("No book came back.");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new BookError("No book came back.");
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch (_) {
    throw new BookError("No book came back.");
  }
}

function line(value, max, label) {
  if (typeof value !== "string") throw new BookError("The book was incomplete.");
  const text = value.replace(/\s+/g, " ").trim();
  if (!text) throw new BookError("The book was incomplete.");
  return text.slice(0, max);
}

// An optional new word. A malformed one is dropped, never a reason to refuse.
function newWord(raw) {
  if (!raw || typeof raw !== "object") return null;
  const word = typeof raw.word === "string" ? raw.word.replace(/\s+/g, " ").trim().slice(0, 40) : "";
  const meaning = typeof raw.meaning === "string" ? raw.meaning.replace(/\s+/g, " ").trim().slice(0, 120) : "";
  return word && meaning ? { word, meaning } : null;
}

// meta: { topic, language, ages, level, madeOn } from the request, carried
// into the book so the page draws the imprint from the book itself.
function normalise(raw, meta) {
  const info = cleanChoices(meta);
  const about = {
    question: meta && typeof meta.topic === "string" ? meta.topic : "",
    language: info.language,
    ages: info.ages,
    level: info.level,
    madeOn: meta && /^\d{4}-\d{2}-\d{2}$/.test(meta.madeOn || "") ? meta.madeOn : new Date().toISOString().slice(0, 10),
  };
  const data = typeof raw === "string" ? extractJson(raw) : raw;
  if (!data || typeof data !== "object") throw new BookError("No book came back.");

  if (data.offTopic === true) {
    const suggestions = Array.isArray(data.suggestions)
      ? data.suggestions.filter((s) => typeof s === "string" && s.trim()).slice(0, 3).map((s) => s.trim().slice(0, 100))
      : [];
    return {
      ...about,
      offTopic: true,
      redirect: typeof data.redirect === "string" && data.redirect.trim()
        ? data.redirect.trim().slice(0, 240)
        : prompt.REDIRECT,
      suggestions,
    };
  }

  if (!Array.isArray(data.pages)) throw new BookError("The book was incomplete.");
  const pages = data.pages.map((p) => {
    const page = { text: line(p && p.text, 600) };
    const word = newWord(p && p.newWord);
    if (word) page.newWord = word;
    const ex = p && p.example;
    const around = page.text + " " + (ex && typeof ex.problem === "string" ? ex.problem : "");
    page.picture = pictures.picture(p && p.picture, around, p && p.svg);
    if (ex && typeof ex === "object") {
      const steps = Array.isArray(ex.steps) ? ex.steps.map((s) => line(s, 160)) : [];
      if (steps.length < 1 || steps.length > 5) throw new BookError("The book was incomplete.");
      page.example = { problem: line(ex.problem, 160), steps, answer: line(ex.answer, 120) };
    }
    return page;
  });
  if (pages.length < MIN_PAGES || pages.length > MAX_PAGES) throw new BookError("The book was incomplete.");

  const tryThis = {
    title: line(data.tryThis && data.tryThis.title, 80),
    text: line(data.tryThis && data.tryThis.text, 500),
  };
  tryThis.picture = pictures.picture(data.tryThis.picture, tryThis.title + " " + tryThis.text);

  if (!Array.isArray(data.quiz) || data.quiz.length !== QUIZ_SIZE) throw new BookError("The book was incomplete.");
  const quiz = data.quiz.map((q) => {
    const options = Array.isArray(q && q.options) ? q.options.map((o) => line(o, 100)) : [];
    const answer = q && q.answer;
    if (options.length !== OPTIONS || !Number.isInteger(answer) || answer < 0 || answer >= OPTIONS) {
      throw new BookError("The book was incomplete.");
    }
    const question = line(q.question, 200);
    return { question, options, answer, why: line(q.why, 220), picture: pictures.picture(q.picture, question) };
  });

  const title = line(data.title, 90);
  const cover = pictures.picture(data.cover, title + " " + pages[0].text);
  return { ...about, offTopic: false, title, cover, pages, tryThis, quiz };
}

module.exports = { normalise, cleanTopic, cleanChoices, CHOICES, BookError, MIN_PAGES, MAX_PAGES, QUIZ_SIZE, MAX_TOPIC };
