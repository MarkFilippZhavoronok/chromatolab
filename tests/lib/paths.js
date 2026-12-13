"use strict";
// Where the tests find the built page and the synthetic example (repository layout).
const path = require("node:path");
const root = path.resolve(__dirname, "../..");
module.exports = {
  root,
  pagePath: path.join(root, "ChromatoLab.html"),
  examplePath: path.join(root, "example", "example_series_S-1_S-2.CDF"),
};
