"use strict";

// The saved book. buildStandaloneHtml(book, assets) is a pure function: book
// JSON plus the text of the app's own files in, one self-contained HTML page
// out. The page carries a printable copy of the whole book as plain markup and
// the interactive reader on top of it, so it opens offline.
// This file also holds the brand marks, which the reader draws from here.

(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory(require("./strings.js"), require("./pictures.js"));
  else root.Export = factory(root.Strings, root.Pictures);
})(this, function (Strings, Pictures) {
  // The mark: four three-faced cubes, 2 by 2. These fills are the mark's own.
  var MARK = [
    [["29.5,1.18 57.82,15.34 29.5,29.5 1.18,15.34", "#F2B673"], ["1.18,15.34 29.5,29.5 29.5,57.82 1.18,43.66", "#C2761F"], ["57.82,15.34 57.82,43.66 29.5,57.82 29.5,29.5", "#E8963A"]],
    [["90.5,1.18 118.82,15.34 90.5,29.5 62.18,15.34", "#6CB75E"], ["62.18,15.34 90.5,29.5 90.5,57.82 62.18,43.66", "#2F6E23"], ["118.82,15.34 118.82,43.66 90.5,57.82 90.5,29.5", "#3E8A2E"]],
    [["29.5,62.18 57.82,76.34 29.5,90.5 1.18,76.34", "#4A4A46"], ["1.18,76.34 29.5,90.5 29.5,118.82 1.18,104.66", "#0D0D0B"], ["57.82,76.34 57.82,104.66 29.5,118.82 29.5,90.5", "#2B2B28"]],
    [["90.5,62.18 118.82,76.34 90.5,90.5 62.18,76.34", "#FBF68E"], ["62.18,76.34 90.5,90.5 90.5,118.82 62.18,104.66", "#D6CE1E"], ["118.82,76.34 118.82,104.66 90.5,118.82 90.5,90.5", "#F7F04A"]]
  ];

  function esc(s) {
    return String(s === undefined || s === null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function markSvg(size, cls) {
    var out = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" width="' + size + '" height="' + size +
      '" class="mark' + (cls ? " " + cls : "") + '" role="img" aria-label="jengaKIT mark">';
    MARK.forEach(function (cube, i) {
      out += '<g class="cube c' + i + '">';
      cube.forEach(function (p) { out += '<polygon points="' + p[0] + '" fill="' + p[1] + '"/>'; });
      out += "</g>";
    });
    return out + "</svg>";
  }

  function wordmarkSvg(width) {
    var h = Math.round(width * 56 / 216);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 216 56" width="' + width + '" height="' + h +
      '" class="wordmark" role="img" aria-label="jengaKIT"><text x="4" y="40" font-family="JetBrains Mono, ui-monospace, monospace" font-size="40" fill="#111111">jenga<tspan letter-spacing="4">KIT</tspan></text></svg>';
  }

  function year(book) {
    var y = String((book && book.madeOn) || "").slice(0, 4);
    return /^\d{4}$/.test(y) ? y : String(new Date().getFullYear());
  }

  function noticeHtml(y) {
    return '<div class="notice"><span>© ' + esc(y) + " Jenga AI</span>" + markSvg(18) + wordmarkSvg(70) + "</div>";
  }

  function words(book) {
    return Strings.table(book.language);
  }

  function madeOn(book) {
    try {
      var d = new Date(book.madeOn + "T12:00:00Z");
      if (isNaN(d.getTime())) throw new Error("date");
      // Day first in English, as a book prints it.
      var locale = !book.language || book.language === "en" ? "en-GB" : book.language;
      return d.toLocaleDateString(locale, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
    } catch (_) {
      return book.madeOn || "";
    }
  }

  // The facts on the imprint page, in order. Shared with the reader.
  function imprintRows(book) {
    var t = words(book);
    return [
      [t.seriesRow, t.seriesFor + " " + t.subject],
      [t.ages, t.ageRange[book.ages] || ""],
      [t.level, String(book.level || "")],
      [t.language, Strings.lang(book.language).name],
      [t.made, madeOn(book)]
    ];
  }

  function picture(spec, stage) {
    if (!spec || !Pictures) return "";
    if (spec.type === "custom") return '<img src="' + esc(Pictures.freeformSrc(spec)) + '" alt="' + esc(Pictures.describe(spec)) + '">';
    var bare = {};
    Object.keys(spec).forEach(function (k) { if (k !== "label") bare[k] = spec[k]; });
    return Pictures.svg(bare, stage);
  }

  function card(spec) {
    return '<figure class="card pic"><div class="figure" role="img" aria-label="' + esc(Pictures ? Pictures.describe(spec) : "") + '">' + picture(spec) + "</div>" +
      (spec && spec.label ? '<figcaption class="caption">' + esc(spec.label) + "</figcaption>" : "") + "</figure>";
  }

  // The whole book as one printable sheet per screen, quiz as a worksheet,
  // answers on the last page.
  function printMarkup(book) {
    var t = words(book), y = year(book), out = "";
    var ages = t.ageRange[book.ages] || "";
    out += '<section class="pp pp-imprint"><div class="brandline">' + markSvg(44) + wordmarkSvg(124) + "<span>" + esc(t.series) + "</span></div>" +
      "<h1>" + esc(book.question) + '</h1><dl class="rows">' +
      imprintRows(book).map(function (r) { return "<dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd>"; }).join("") +
      "</dl>" + noticeHtml(y) + "</section>";
    out += '<section class="pp pp-title"><p class="kicker">' + esc(t.youAsked) + "</p><h1>" + esc(book.question) + "</h1>" +
      '<p class="chips"><span>' + esc(t.subject) + "</span><span>" + esc(Strings.fill(t.agesBand, { a: ages })) + "</span><span>" +
      esc(Strings.lang(book.language).name) + "</span><span>" + esc(Strings.fill(t.levelN, { n: book.level })) + "</span></p>" +
      card(book.cover) + "</section>";
    (book.pages || []).forEach(function (p) {
      out += '<section class="pp pp-page">' + card(p.picture) + '<p class="read">' + esc(p.text) + "</p>";
      if (p.newWord) out += '<p class="newword"><span class="nw-label">' + esc(t.newWord) + "</span> <b>" + esc(p.newWord.word) + "</b> " + esc(p.newWord.meaning) + "</p>";
      if (p.example) {
        out += '<div class="example"><p class="problem">' + esc(p.example.problem) + '</p><ol class="steps">' +
          p.example.steps.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + '</ol><p class="answer">' +
          esc(t.answer) + ": " + esc(p.example.answer) + "</p></div>";
      }
      out += "</section>";
    });
    if (book.tryThis) {
      out += '<section class="pp pp-page">' + card(book.tryThis.picture) + '<p class="kicker">' + esc(t.tryAtHome) + "</p><h2>" +
        esc(book.tryThis.title) + '</h2><p class="read">' + esc(book.tryThis.text) + "</p></section>";
    }
    out += '<section class="pp pp-quiz"><h2>' + esc(t.quiz) + '</h2><ol class="worksheet">' + (book.quiz || []).map(function (q) {
      return "<li><p>" + esc(q.question) + "</p><ul>" + q.options.map(function (o, i) {
        return '<li><span class="box"></span><span class="letter">' + "ABC".charAt(i) + "</span> " + esc(o) + "</li>";
      }).join("") + "</ul></li>";
    }).join("") + "</ol></section>";
    out += '<section class="pp pp-back"><div class="brandline">' + markSvg(64) + wordmarkSvg(186) + "</div><h1>" +
      esc(Strings.fill(t.backTitle, { s: t.subject, a: ages })) + '</h1><p class="strap">' + esc(t.strap) + "</p>" +
      '<p class="kicker">' + esc(t.inSeries) + '</p><ul class="series">' +
      t.examples.map(function (e) { return "<li>" + esc(e) + "</li>"; }).join("") + "</ul>" + noticeHtml(y) + "</section>";
    out += '<section class="pp pp-answers"><h2>' + esc(t.answers) + '</h2><ol class="worksheet">' + (book.quiz || []).map(function (q) {
      return "<li><b>" + "ABC".charAt(q.answer) + ". " + esc(q.options[q.answer]) + "</b> " + esc(q.why) + "</li>";
    }).join("") + "</ol></section>";
    return out;
  }

  function slug(text) {
    var s = String(text || "").toLowerCase();
    if (s.normalize) s = s.normalize("NFKD").replace(/[̀-ͯ]/g, "");
    s = s.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
    return s || "book";
  }

  // Inline script text must not close its own tag.
  function script(text) {
    return "<script>\n" + String(text || "").replace(/<\/script/gi, "<\\/script") + "\n</script>\n";
  }

  // assets: { css, strings, drawings, pictures, exporter, reader } as text.
  function buildStandaloneHtml(book, assets) {
    var a = assets || {}, lang = Strings.lang(book.language);
    var data = JSON.stringify(book).replace(/</g, "\\u003c").replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
    return "<!DOCTYPE html>\n<html lang=\"" + esc(lang.code) + "\" dir=\"" + (lang.dir || "ltr") + "\" data-theme=\"paper\">\n<head>\n" +
      '<meta charset="UTF-8">\n<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">\n' +
      "<title>" + esc(book.title || book.question) + "</title>\n<style>\n" + String(a.css || "").replace(/<\/style/gi, "<\\/style") + "\n</style>\n</head>\n<body>\n" +
      '<main id="app"><div id="reader" class="reader"></div></main>\n' +
      '<div id="print" class="print-book">' + printMarkup(book) + "</div>\n" +
      script(a.strings) + script(a.drawings) + script(a.pictures) + script(a.exporter) + script(a.reader) +
      script("var BOOK = " + data + ";\nReader.mount(document.getElementById(\"reader\"), BOOK, { standalone: true });") +
      "</body>\n</html>\n";
  }

  return {
    buildStandaloneHtml: buildStandaloneHtml, printMarkup: printMarkup, markSvg: markSvg, wordmarkSvg: wordmarkSvg,
    noticeHtml: noticeHtml, imprintRows: imprintRows, year: year, slug: slug, esc: esc
  };
});
