# Math Book

A child types a math question and gets a short picture book that answers it. Every page, the cover,
the home activity and each quiz question carries a picture that shows the idea.

Version 1.0.1. Category `kids`. Family `stamped`. Node 20, port 3000. No accounts
and nothing stored: a book lives in the page until it is closed.

## What a book has

- A title and a cover picture.
- 6 to 8 pages of two or three short sentences, for ages 6 to 10, each with a picture.
- Worked examples on at least three pages. Tap to show each step, then the answer. The picture follows
  the taps: jumps appear one at a time and pieces fill in.
- One "try this at home" page with a safe activity.
- A three-question quiz. Each answer is checked in the page.

Pages show one at a time in large type, with Back and Next. "Read it to me" speaks
the current page with the browser's own voice. Where the browser has none, the
button is hidden.

## Pictures

The app draws every picture itself as SVG from a small spec of numbers, so a picture is always correct and
always present (`public/pictures.js`). The library has 13 types: `fraction_circle`, `fraction_bar`,
`number_line` (marks and jumps), `array` and `groups` (multiplication and division), `ten_frame` (adding and
taking away with counters), `shapes` (sides and corners labelled), `pattern`, `bar_model` (word problems),
`clock`, `ruler`, `scale` and `balance` (a missing number in an equation).

The model returns one spec per page. `lib/pictures.js` checks it against the library: numbers are clamped,
gaps are filled from the page's own words, and a spec that names nothing the library has is replaced by the
closest picture for what the page talks about. No page is ever left without one.

Where no type fits, the model may return `{"type": "custom", "svg": "..."}`. The drawing is rebuilt from
`rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`, `path`, `text` and `g` with plain attributes
(under 8000 characters, 120 elements). Scripts, links, images, styles and external references are dropped,
and the page shows it as an image.

## Subject

Math only: counting, shapes, fractions, patterns, measuring and simple ideas about
algebra. A question about anything else gets a kind answer and three math
questions to pick from.

## How it works

`POST /api/book` takes `{ "topic": "..." }`. The server sends one prompt to the
text service at `JENGAKIT_LLM_URL` with the bearer token in `JENGAKIT_LLM_TOKEN`,
checks the reply against the book shape in `lib/book.js` and the picture library in `lib/pictures.js`, and returns it. A reply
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
