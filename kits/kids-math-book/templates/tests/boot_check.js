"use strict";

// Loads every module once so a broken file stops the image build.
const assert = require("assert");
const book = require("../lib/book");
require("../lib/relay");
require("../lib/prompt");
require("../lib/pictures");
require("../public/pictures.js");
require("../server");

assert.strictEqual(typeof book.normalise, "function");
console.log("boot check passed");
