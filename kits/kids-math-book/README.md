# Maths Book

Ask a maths question and get a short picture book that answers it.

Version 2.2.0. Category `kids`. Family `stamped`. Node 20, port 3000. No accounts and nothing stored.

## The cover

- A question, with example questions to pick from.
- Ages: 4 to 6, 6 to 8 (default) or 9 to 11.
- Level: 1, 2 (default) or 3. The level sets how much text a page carries, how many pages work an example step
  by step, how large the numbers get and how hard the quiz is.
- Read in: English, Français, Español, Português, Kiswahili, Yorùbá, Hausa, العربية or Patwa (Jamaican Patois). Arabic books read right to left.

The choices are remembered in the browser.

## The book

Imprint page, title page, 6 to 8 pages with a picture each, a try-at-home page, a three-question quiz and a back cover.
A worked example shows one step at a time and the picture follows the steps: jumps appear one by one, rows and
groups fill in, parts are coloured. Pages can be read aloud with the browser's own voice for the book's language:
the sentence being read is highlighted, a tapped word is read on its own, and the speed is Slow, Normal or Fast.
Where the browser has no voice for the language, the read controls are hidden.

Pictures are drawn for each page from a library of symbols and simple shapes, with labels pointing at the parts they name.
The diagrams are in `public/pictures.js`: `fraction_circle`, `fraction_bar`, `number_line`, `array`, `groups`,
`ten_frame`, `shapes`, `pattern`, `bar_model`, `clock`, `ruler`, `scale` and `balance`. Any other picture is a scene
drawn for its page in `public/scene.js` from shapes, arrows and labels at points; this kit draws no symbols, so
`public/drawings.js` is empty. `lib/pictures.js` and `lib/scene.js` check each one: numbers are clamped, gaps are filled
from the page's own words, and a picture that cannot be drawn is replaced by the closest one.

## Saving

- Web page: one self-contained `.html` file that opens offline, with the quiz and read-aloud working.
- PDF: the browser's print, one page per screen, the quiz as a worksheet and the answers on the last page.

## Running

`POST /api/book` takes `{ "topic", "language", "ages", "level" }`. The text service is `JENGAKIT_LLM_URL` with the
bearer token `JENGAKIT_LLM_TOKEN`. Questions are up to 120 characters; each visitor gets 6 books a minute
(`BOOK_PER_MINUTE`). `GET /healthz` returns `{ "ok": true }`. Open `/?demo=1` to read the sample book without the
text service.

```
cd templates
node --test tests/*.test.js
```
