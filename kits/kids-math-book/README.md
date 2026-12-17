# Math Book

A child types a math question and gets a short picture book that answers it.

Version 1.0.0. Category `kids`. Family `stamped`. Node 20, port 3000. No accounts
and nothing stored: a book lives in the page until it is closed.

## What a book has

- A title.
- 6 to 8 pages of two or three short sentences, for ages 6 to 10.
- Worked examples on at least three pages. Tap to show each step, then the answer.
- One "try this at home" page with a safe activity.
- A three-question quiz. Each answer is checked in the page.

Pages show one at a time in large type, with Back and Next. "Read it to me" speaks
the current page with the browser's own voice. Where the browser has none, the
button is hidden.

## Subject

Math only: counting, shapes, fractions, patterns, measuring and simple ideas about
algebra. A question about anything else gets a kind answer and three math
questions to pick from.

## How it works

`POST /api/book` takes `{ "topic": "..." }`. The server sends one prompt to the
text service at `JENGAKIT_LLM_URL` with the bearer token in `JENGAKIT_LLM_TOKEN`,
checks the reply against the book shape in `lib/book.js`, and returns it. A reply
that does not fit is refused, so the page only ever draws a complete book. The
wording sent is in `lib/prompt.js`.

Questions are limited to 120 characters and each visitor to 6 books a minute
(`BOOK_PER_MINUTE`). `GET /healthz` returns `{ "ok": true }`.

## Tests

```
cd templates
npm install --ignore-scripts
node --test tests/*.test.js
```
