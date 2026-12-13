"use strict";
// Area with a horizontal baseline and vertical limits (perpendicular drop to a common baseline). This is a common way to draw the baseline
// in manual processing in instrument software. The level is computed by the application itself, PeakTools.backgroundLevel (baseline mode
// "background level"); this module only wraps it for the checks (synthetic_peaks.js), so that exactly the
// code running on the page is checked.
//   "low"  is the lower edge of the noise: minimum of the 5-scan moving average within ±30 s of the limits (often set like this by hand);
//   "mean" is the same minimum plus the expected depth of this minimum below the mean background, i.e. the mean background.
const PeakTools = require("../app/peaks.js");

const level = (seconds, signal, start, end, how = "mean") => PeakTools.backgroundLevel(seconds, signal, start, end, how);

function flatArea(seconds, signal, start, end, how = "mean") {
  return PeakTools.integrate(seconds, signal, start, end, level(seconds, signal, start, end, how)).area;
}

module.exports = {level, flatArea};
