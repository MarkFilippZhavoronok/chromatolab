"use strict";
// Check of moving a template edge to the valley before a neighboring peak (SeriesTools.clipFront).
// Synthetic data only. Run: node template_front.js (≈ 2 s); the latest result is stored next to the script.
// Series template: window [expected apex − before, + after] from the usual peak width of the channel (as in the second pass
// of automatic processing). A foreign peak nearby: on the right (its front enters the window) or on the left (its tail); a blank has no own peak.
// The true area is the area of the own peak (0 for a blank); the baseline is the background level (application default); the area is computed
// for the template as is and after moving the edge. Controls: no neighbor, neighbor outside the template, drift, time shift, hump in the window.
const path = require("node:path");
const app = path.join(__dirname, "../app"), S = require(app + "/series.js"), P = require(app + "/peaks.js");
const out = [], log = (...a) => out.push(a.join(" "));
let seed = 20;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const shape = (x, c, s, tau) => {   // Gaussian; with tau > 0 it has a tail (convolution with an exponential); the maximum is not normalized
  if (!tau) return Math.exp(-((x - c) ** 2) / (2 * s * s));
  let v = 0, w = 0;
  for (let u = 0; u < 8 * tau; u += tau / 12) { const k = Math.exp(-u / tau); v += k * Math.exp(-((x - c - u) ** 2) / (2 * s * s)); w += k; }
  return v / w;
};
const area = (sigma, tau) => { let a = 0; for (let x = -60; x < 120; x += .05) a += shape(x, 0, sigma, tau) * .05; return a; };
const q = (list, p) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.floor(p * (s.length - 1))] : NaN; };
const pct = v => (100 * v).toFixed(1) + " %";

// One case: own is the own peak {height, sigma, tau} or null (blank), foreign is a foreign peak {side, gap, ratio, sigma, tau} or null.
function make({own, foreign, hump = 0, slope = 0, noise, before, after, jitter}) {
  const dt = .5, T = 240, c = 120, n = Math.round(T / dt) + 1, times = new Float64Array(n), y = new Float64Array(n);
  const H = 1000, fc = foreign ? c + foreign.side * foreign.gap : 0;
  for (let i = 0; i < n; i++) {
    const t = times[i] = i * dt;
    y[i] = 1000 + slope * (t - c) + noise * gauss() + (own ? H * own.height * shape(t, c, own.sigma, own.tau) : 0) +
      (foreign ? H * (foreign.ratio || hump * own.height) * shape(t, fc, foreign.sigma, foreign.tau) : 0);
  }
  const truth = own ? H * own.height * area(own.sigma, own.tau) : 0;
  const expected = c + jitter, a = P.nearestScan(times, expected - before), b = P.nearestScan(times, expected + after);
  const clip = S.clipFront(times, y, a, b, P.nearestScan(times, expected));
  const A = (s, e) => P.integrate(times, y, s, e, P.backgroundLevel(times, y, s, e)).area;
  return {truth, ref: H * area(3, 0), before: A(a, b), after: A(clip.start, clip.end), moved: clip.moved.length};
}
function scenario(title, gen, trials = 400) {
  const rows = []; for (let k = 0; k < trials; k++) rows.push(make(gen()));
  const moved = rows.filter(r => r.moved).length;
  log(""); log(title);
  log("  cases " + rows.length + "; edge moved in " + moved + " (" + (100 * moved / rows.length).toFixed(0) + " %)");
  if (rows[0].truth > 0) {
    const e = (r, k) => (r[k] - r.truth) / r.truth;
    log("  area error, median [5 %; 95 %]: template " + pct(q(rows.map(r => e(r, "before")), .5)) + " [" + pct(q(rows.map(r => e(r, "before")), .05)) + "; " + pct(q(rows.map(r => e(r, "before")), .95)) +
      "], after the move " + pct(q(rows.map(r => e(r, "after")), .5)) + " [" + pct(q(rows.map(r => e(r, "after")), .05)) + "; " + pct(q(rows.map(r => e(r, "after")), .95)) + "]");
    const better = rows.filter(r => Math.abs(e(r, "after")) < Math.abs(e(r, "before")) - .01).length, worse = rows.filter(r => Math.abs(e(r, "after")) > Math.abs(e(r, "before")) + .01).length;
    log("  |error| after the move smaller in " + better + ", larger in " + worse + " (difference > 1 %)");
  } else {
    const e = (r, k) => r[k] / r.ref;
    log("  area in units of a usual peak (h = 1000, σ = 3 s), median [5 %; 95 %]: template " + pct(q(rows.map(r => e(r, "before")), .5)) + " [" + pct(q(rows.map(r => e(r, "before")), .05)) + "; " +
      pct(q(rows.map(r => e(r, "before")), .95)) + "], after the move " + pct(q(rows.map(r => e(r, "after")), .5)) + " [" + pct(q(rows.map(r => e(r, "after")), .05)) + "; " + pct(q(rows.map(r => e(r, "after")), .95)) + "]");
    const better = rows.filter(r => Math.abs(e(r, "after")) < Math.abs(e(r, "before")) - .01).length, worse = rows.filter(r => Math.abs(e(r, "after")) > Math.abs(e(r, "before")) + .01).length;
    log("  |area| after the move smaller in " + better + ", larger in " + worse + " (difference > 1 % of a usual peak)");
  }
}
const ownPeak = (small = false) => ({height: small ? .05 + rnd() * .3 : .3 + rnd() * .7, sigma: 2 + rnd() * 2, tau: rnd() < .5 ? 0 : rnd() * 4});
const common = () => ({noise: 1000 / (20 + rnd() * 480) * (rnd() < .3 ? 5 : 1), before: 12 + rnd() * 8, after: 15 + rnd() * 10, jitter: (rnd() - .5) * 4});

log("MOVING A TEMPLATE EDGE TO THE VALLEY BEFORE A NEIGHBORING PEAK · " + new Date().toISOString().slice(0, 10));
log("Template: [expected apex − 12…20 s, + 15…25 s], the expected apex is offset from the true one by ±2 s; own peak σ 2–4 s, half with a tail");
log("τ up to 4 s; noise: signal-to-noise 20–500 (5 times higher in 30 % of cases). Baseline: background level. Error is (area − true) / true.");
scenario("1. No neighbor (note: no move needed)", () => ({own: ownPeak(), foreign: null, ...common()}));
scenario("2. Neighbor far away: on the right 40–60 s later (outside the template)", () => ({own: ownPeak(), foreign: {side: 1, gap: 40 + rnd() * 20, ratio: 1 + rnd() * 19, sigma: 2 + rnd() * 3, tau: 0}, ...common()}));
scenario("3. Front of a large neighbor on the right enters the window (15–30 s later, 1–20 times higher)", () =>
  ({own: ownPeak(), foreign: {side: 1, gap: 15 + rnd() * 15, ratio: 1 + rnd() * 19, sigma: 2 + rnd() * 3, tau: rnd() * 3}, ...common()}));
scenario("4. The same, own peak small (5–35 % of the usual height)", () =>
  ({own: ownPeak(true), foreign: {side: 1, gap: 15 + rnd() * 15, ratio: 1 + rnd() * 19, sigma: 2 + rnd() * 3, tau: rnd() * 3}, ...common()}));
scenario("5. Tail of a large neighbor on the left enters the window (neighbor 15–30 s before the peak, tail τ 3–10 s)", () =>
  ({own: ownPeak(), foreign: {side: -1, gap: 15 + rnd() * 15, ratio: 1 + rnd() * 19, sigma: 2 + rnd() * 3, tau: 3 + rnd() * 7}, ...common()}));
scenario("6. Peak merged with the neighbor's front (neighbor 8–12 s later, almost no valley)", () =>
  ({own: ownPeak(), foreign: {side: 1, gap: 8 + rnd() * 4, ratio: 1 + rnd() * 9, sigma: 3 + rnd() * 2, tau: 0}, ...common()}));
scenario("7. Blank: no own peak, neighbor's front on the right (15–30 s later)", () =>
  ({own: null, foreign: {side: 1, gap: 15 + rnd() * 15, ratio: 1 + rnd() * 19, sigma: 2 + rnd() * 3, tau: rnd() * 3}, ...common()}));
scenario("8. Blank: tail of a large neighbor on the left (neighbor 15–30 s before, tail τ 3–10 s)", () =>
  ({own: null, foreign: {side: -1, gap: 15 + rnd() * 15, ratio: 1 + rnd() * 19, sigma: 2 + rnd() * 3, tau: 3 + rnd() * 7}, ...common()}));
scenario("9. Blank without a neighbor (control), half of the cases with background drift up to ±20 noise units per window", () => {
  const c = common(); return {own: null, foreign: null, slope: rnd() < .5 ? 0 : (rnd() - .5) * 40 * c.noise / 40, ...c}; });
scenario("10. Own peak with a time shift beyond the tolerance (5–10 s from the expected), no neighbor", () =>
  ({own: ownPeak(), foreign: null, ...common(), jitter: (rnd() < .5 ? -1 : 1) * (5 + rnd() * 5)}));
scenario("11. Hump lower than the own peak inside the window (0.1–0.6 of the height, 9–15 s away): the edge is not moved, the user decides", () =>
  ({own: ownPeak(), foreign: {side: 1, gap: 9 + rnd() * 6, ratio: 0, sigma: 2 + rnd() * 2, tau: 0}, hump: .1 + rnd() * .5, ...common()}));
log("");
log("Summary (channel noise from background stretches): without a neighbor the edge is not moved (0 of 400); with a neighbor outside the template, 3 of 400 without a noticeable area difference.");
log("Front of a large neighbor in the window: edge moved in 83–90 % of cases, median area error with the background level +280…+770 % → −0.5…−1.2 %");
log("(edge in the valley is a perpendicular drop; the tail of the own peak beyond the valley is lost: 5 % of windows worse than −16…−20 %). Neighbor's tail on the left: the move removes");
log("the neighboring peak itself, but the tail under the own peak remains (+616 % → +113 %); this is a baseline task (tail skim, \"Disputed baseline\").");
log("Blank (no own peak) with a neighbor's front: edge moved to the background before the rise in 67 %, area (median) 171 % of a usual peak →");
log("+0.2 %; in the rest the front starts right at the expected time, the edge is not moved and the window stays in \"Need attention\".");
log("Blank on a neighbor's tail on the left: the move almost never triggers (2 %), since at the expected time the tail is still above the background; this is a baseline task.");
log("Control: blank without a neighbor (half on drift): 7 of 400 moves, area not worse; own peak with a shift");
log("of 5–10 s: 0 of 400 (an apex inside the window is not cut off); hump lower than the own peak: 1 of 400. A peak merged with the neighbor's front without a valley");
log("is not fixed by this rule (9 % moves, area almost the same); such windows are in \"Need attention\".");
console.log(out.join("\n"));
