"use strict";

// Turns the model's reply into a book the page can trust. Anything that does
// not fit the shape is refused here, so the page never has to guess.

const MIN_PAGES = 6;
const MAX_PAGES = 8;
const QUIZ_SIZE = 3;
const OPTIONS = 3;
const MAX_TOPIC = 120;

class BookError extends Error {}

function cleanTopic(raw) {
  if (typeof raw !== "string") throw new BookError("Type a question first.");
  const topic = raw.replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim();
  if (topic.length < 3) throw new BookError("Type a question first.");
  if (topic.length > MAX_TOPIC) throw new BookError("That question is too long.");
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

function normalise(raw) {
  const data = typeof raw === "string" ? extractJson(raw) : raw;
  if (!data || typeof data !== "object") throw new BookError("No book came back.");

  if (data.offTopic === true) {
    const suggestions = Array.isArray(data.suggestions)
      ? data.suggestions.filter((s) => typeof s === "string" && s.trim()).slice(0, 3).map((s) => s.trim().slice(0, 100))
      : [];
    return {
      offTopic: true,
      redirect: typeof data.redirect === "string" && data.redirect.trim()
        ? data.redirect.trim().slice(0, 240)
        : "That one is not about math. Try a question about numbers or shapes.",
      suggestions,
    };
  }

  if (!Array.isArray(data.pages)) throw new BookError("The book was incomplete.");
  const pages = data.pages.map((p) => {
    const page = { text: line(p && p.text, 420) };
    const ex = p && p.example;
    if (ex && typeof ex === "object") {
      const steps = Array.isArray(ex.steps) ? ex.steps.map((s) => line(s, 160)) : [];
      if (steps.length < 1 || steps.length > 5) throw new BookError("The book was incomplete.");
      page.example = { problem: line(ex.problem, 160), steps, answer: line(ex.answer, 80) };
    }
    return page;
  });
  if (pages.length < MIN_PAGES || pages.length > MAX_PAGES) throw new BookError("The book was incomplete.");

  const tryThis = {
    title: line(data.tryThis && data.tryThis.title, 80),
    text: line(data.tryThis && data.tryThis.text, 500),
  };

  if (!Array.isArray(data.quiz) || data.quiz.length !== QUIZ_SIZE) throw new BookError("The book was incomplete.");
  const quiz = data.quiz.map((q) => {
    const options = Array.isArray(q && q.options) ? q.options.map((o) => line(o, 100)) : [];
    const answer = q && q.answer;
    if (options.length !== OPTIONS || !Number.isInteger(answer) || answer < 0 || answer >= OPTIONS) {
      throw new BookError("The book was incomplete.");
    }
    return { question: line(q.question, 200), options, answer, why: line(q.why, 220) };
  });

  return { offTopic: false, title: line(data.title, 90), pages, tryThis, quiz };
}

module.exports = { normalise, cleanTopic, BookError, MIN_PAGES, MAX_PAGES, QUIZ_SIZE, MAX_TOPIC };
