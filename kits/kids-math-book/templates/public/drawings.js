"use strict";

// The shared app shell loads this file before pictures.js. The maths picture
// library draws counters, blocks and shapes itself, so this kit carries no
// drawn drawings: the set is empty and every lookup says so.

(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.Drawings = factory();
})(this, function () {
  function has() { return false; }
  function symbol() { return ""; }
  function place() { return ""; }
  function shapes() { return 0; }

  return { has: has, symbol: symbol, place: place, shapes: shapes, names: [], PALETTE: [] };
});
