"use strict";
// Check of the "disputed baseline" note and of the three area baselines, including the "skim along a neighbor's tail" (scenario 10).
// Synthetic data only. Run: node base_dispute.js (≈ 2 s); the latest result is stored next to the script.
// SeriesTools.baseDispute compares the window area with the "background level" baseline (horizontal, backgroundLevel) and with the
// "straight line through the limits" baseline (and with the "skim along a neighbor's tail" baseline, an exponential toward the background level). Here the true peak area is known, so one can see: (1) how often the note fires
// when both baselines are right (false alarms); (2) in which situations the baselines diverge and which is closer to the truth,
// which decides the hint text; (3) whether a large area error remains without a note.
// Window limits are the v2 proposal (SeriesTools.propose) in a window ±(8σ + 6τ) around the peak, as in automatic processing,
// except the "cut tail" scenario, where the right limit is set at a given fraction of the height.
const path = require("node:path");
const app = path.join(__dirname, "../app"), S = require(app + "/series.js"), P = require(app + "/peaks.js");
const out = [];
const log = (...a) => out.push(a.join(" "));
let seed = 18;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const shape = (x, c, s, tau) => {   // Gaussian; with tau > 0 it has a skewed tail (convolution with an exponential); the maximum is not normalized
  if (!tau) return Math.exp(-((x - c) ** 2) / (2 * s * s));
  let v = 0, w = 0;
  for (let u = 0; u < 8 * tau; u += tau / 12) { const k = Math.exp(-u / tau); v += k * Math.exp(-((x - c - u) ** 2) / (2 * s * s)); w += k; }
  return v / w;
};
const pct = (list, q) => { const s = [...list].sort((a, b) => a - b); return s.length ? (100 * s[Math.floor(q * (s.length - 1))]).toFixed(1) + " %" : "—"; };

// One synthetic case: record 0…T with step dt, peak at c; base(t) is the background under the peak (drift, neighbor's tail).
function make({sigma, tau, height, noise, base = () => 0, dt = .5, T = 240, c = 120, cut = null, valley = null}) {
  const n = Math.round(T / dt) + 1, times = new Float64Array(n), signal = new Float64Array(n), pure = new Float64Array(n);
  for (let i = 0; i < n; i++) { times[i] = i * dt; pure[i] = height * shape(times[i], c, sigma, tau); signal[i] = pure[i] + base(times[i]) + noise * gauss(); }
  const half = Math.round((8 * sigma + 6 * tau) / dt), apex = Math.round(c / dt);
  let start, end;
  if (valley !== null) {   // neighboring peak at valley (s): one limit in the valley between the apexes (without noise), the other 5σ + 5τ from the apex
    const v0 = Math.round(Math.min(c, valley) / dt), v1 = Math.round(Math.max(c, valley) / dt);
    let at = v0;
    for (let i = v0; i <= v1; i++) if (pure[i] + base(times[i]) < pure[at] + base(times[at])) at = i;
    if (at === v0 || at === v1) return null;   // no valley (a shoulder): not this scenario
    const far = Math.round((5 * sigma + 5 * tau) / dt);
    [start, end] = valley > c ? [Math.max(0, apex - far), at] : [at, Math.min(n - 1, apex + far)];
  } else {
    const prop = S.propose(times, signal, Math.max(0, apex - half), Math.min(n - 1, apex + half), {});
    if (prop.start === undefined) return null;
    ({start, end} = prop);
  }
  if (cut !== null) {   // right limit at a given fraction of the height on the tail (window cut)
    let peakMax = 0, top = apex;
    for (let i = start; i <= end; i++) if (pure[i] > peakMax) { peakMax = pure[i]; top = i; }
    end = top; while (end < n - 1 && pure[end] > cut * peakMax) end++;
  }
  let truth = 0;   // true area of the whole peak (trapezoids over the whole record)
  for (let i = 1; i < n; i++) truth += (pure[i] + pure[i - 1]) / 2 * (times[i] - times[i - 1]);
  const d = S.baseDispute(times, signal, start, end, {mode: "level", auto: true});
  return {truth, level: d.areas.level, line: d.areas.line, skim: d.areas.skim, disputed: d.disputed, spread: d.spread, lean: d.lean, cause: d.cause};
}
const names = {level: "level", line: "line", skim: "skim"};

function scenario(title, gen, trials = 400) {
  const rows = [];
  for (let k = 0; k < trials; k++) { const r = make(gen()); if (r) rows.push(r); }
  const err = (r, key) => (r[key] - r.truth) / r.truth;
  const dis = rows.filter(r => r.disputed), calm = rows.filter(r => !r.disputed);
  // Best of the three baselines (smallest |error|).
  const best = r => ["level", "line", "skim"].reduce((b, k) => Math.abs(err(r, k)) < Math.abs(err(r, b)) ? k : b, "level");
  const range = key => pct(rows.map(r => err(r, key)), .5) + " [" + pct(rows.map(r => err(r, key)), .05) + "; " + pct(rows.map(r => err(r, key)), .95) + "]";
  log("");
  log(title);
  log("  cases " + rows.length + "; disputed baseline in " + dis.length + " (" + (100 * dis.length / Math.max(1, rows.length)).toFixed(0) + " %)");
  log("  area error, median [5 %; 95 %]: background level " + range("level") + ", line " + range("line") + ", tail skim " + range("skim"));
  if (dis.length) {
    const count = k => dis.filter(r => best(r) === k).length;
    log("  closest to the truth among disputed: background level " + count("level") + ", line " + count("line") + ", skim " + count("skim"));
    const hinted = dis.filter(r => r.lean), right = hinted.filter(r => r.lean === best(r)).length;
    log("  baseline hint (lean): given in " + hinted.length + ", best of the three in " + right + "; no hint (area ≤ 0 or no data beyond the limit): " + (dis.length - hinted.length));
    if (hinted.length) log("  |error| with the hint, median: " + pct(hinted.map(r => Math.abs(err(r, r.lean))), .5) + " (best of the three baselines: " + pct(hinted.map(r => Math.abs(err(r, best(r)))), .5) +
      ", background level: " + pct(hinted.map(r => Math.abs(err(r, "level"))), .5) + ")");
    const causes = {};
    for (const r of dis) { const k = (r.cause ?? "—") + (r.lean ? " → " + names[r.lean] + (r.lean === best(r) ? " (best)" : " (better " + names[best(r)] + ")") : ""); causes[k] = (causes[k] ?? 0) + 1; }
    log("  causes: " + Object.entries(causes).sort().map(([k, v]) => k + " " + v).join(", "));
  }
  if (calm.length) {
    const worst = Math.max(...calm.map(r => Math.max(Math.abs(err(r, "level")), Math.abs(err(r, "line")))));
    const both = calm.filter(r => Math.abs(err(r, "level")) > .1 && Math.abs(err(r, "line")) > .1).length;
    log("  without a note: largest error of level or line " + (100 * worst).toFixed(1) + " %; both errors > 10 %: " + both);
  }
  return rows;
}

log("CHECK OF THE \"DISPUTED BASELINE\" NOTE · " + new Date().toISOString().slice(0, 10));
log("Rule: |A(level) − A(line)| > 20 % of the larger absolute area and > 10·σ·W (σ is the channel noise from background stretches, PeakTools.channelNoise, W is the window width, s).");
log("Tail skim: baseline B(t) = L + ys·(ye/ys)^((t − ts)/(te − ts)), L is the background level, ys and ye are the signal at the limits (mean over 5 scans) minus L;");
log("if ys ≤ 0 or ye ≤ 0 the baseline equals L. \"Best\" is the baseline with the smallest |error| of the three.");
log("Error is (area − true area of the whole peak) / true area. Limits are the v2 proposal, except for the cut tail.");

const peak = () => ({sigma: 2 + rnd() * 4, tau: rnd() < .5 ? 0 : rnd() * 6, height: 1000, noise: 1000 / (20 + rnd() * 980)});
scenario("1. Flat background, single peak (S/N 20–1000, tail τ 0–6 s): no note needed", () => ({...peak(), base: () => 50}));
scenario("2. Weak peak on a flat background (S/N 5–20): no note needed", () => ({...peak(), noise: 1000 / (5 + rnd() * 15)}));
scenario("3. Linear background drift under the peak (change over 60 s: 5–40 % of the height)", () => {
  const slope = (rnd() < .5 ? 1 : -1) * (.05 + rnd() * .35) * 1000 / 60;
  return {...peak(), base: t => 300 + slope * (t - 120)};
});
scenario("4. Peak on the decay of a large neighboring peak (exponential, 10–100 % of the peak height at its apex, decay τ 10–40 s)", () => {
  const amp = (.1 + rnd() * .9) * 1000, decay = 10 + rnd() * 30;
  return {...peak(), base: t => amp * Math.exp(-(t - 120) / decay)};
});
scenario("5. Window cut on the tail (right limit at 5–30 % of the height), flat background", () => ({...peak(), tau: 2 + rnd() * 6, cut: .05 + rnd() * .25}));
scenario("6. Peak on the rise of the next large peak (exponential toward the next peak, 10–100 % of the peak height at the peak)", () => {
  const amp = (.1 + rnd() * .9) * 1000, rise = 10 + rnd() * 30;
  return {...peak(), base: t => amp * Math.exp((t - 120) / rise)};
});
scenario("7. Mixed: window cut on the tail (5–30 % of the height) and background drift of 5–20 % of the height over 60 s", () => {
  const slope = (rnd() < .5 ? 1 : -1) * (.05 + rnd() * .15) * 1000 / 60;
  return {...peak(), tau: 2 + rnd() * 6, cut: .05 + rnd() * .25, base: t => 300 + slope * (t - 120)};
});
scenario("8. Two overlapping peaks of comparable height (neighbor 0.3–3 heights, resolution 0.7–1.2), limit in the valley", () => {
  const p = peak(), ratio = .3 + rnd() * 2.7, side = rnd() < .5 ? -1 : 1, gap = (.7 + rnd() * .5) * 4 * p.sigma;
  return {...p, tau: 0, base: t => ratio * 1000 * shape(t, 120 + side * gap, p.sigma, 0), valley: 120 + side * gap};
});
scenario("9. Small peak (5–20 % of the height) on the tail of a large neighbor (tail τ 5–15 s, 3–6 σ away), limit in the valley", () => {
  const p = peak(), small = .05 + rnd() * .15, tauBig = 5 + rnd() * 10, gap = (3 + rnd() * 3) * p.sigma + tauBig;
  return {...p, tau: 0, height: 1000, base: t => 1000 / small * shape(t, 120 - gap, p.sigma, tauBig), valley: 120 - gap};
});
scenario("10. Peak on the tail or slope of a neighbor, broad set (neighbor Gaussian or tailing with τ 2–14 s, 0.5–50 times higher than the window peak, 2–6 σ away; window peak with or without a tail), limit in the valley", () => {
  const p = peak(), r = .02 * Math.pow(100, rnd()), tn = rnd() < .3 ? 0 : 2 + rnd() * 12, gap = (2 + rnd() * 4) * p.sigma + rnd() * 2 * tn;
  return {...p, tau: rnd() < .5 ? 0 : rnd() * p.sigma, base: t => 1000 / r * shape(t, 120 - gap, p.sigma, tn), valley: 120 - gap};
}, 800);
scenario("11. Peak higher than a tailing neighbor (neighbor 0.3–1 of the window peak height, tail τ 4–14 s, 2–6 σ away), limit in the valley", () => {
  const p = peak(), rel = .3 + rnd() * .7, tn = 4 + rnd() * 10, gap = (2 + rnd() * 4) * p.sigma + rnd() * 2 * tn;
  let top = 0; for (let x = 0; x < 4 * tn + 8 * p.sigma; x += .1) top = Math.max(top, shape(120 - gap + x - 3 * p.sigma, 120 - gap, p.sigma, tn));
  return {...p, tau: 0, base: t => 1000 * rel / top * shape(t, 120 - gap, p.sigma, tn), valley: 120 - gap};
}, 600);

log("");
log("Summary (three baselines; channel noise from background stretches): on a flat background there are no false notes (0 of 780, including weak peaks).");
log("For weak peaks (scenario 2) the background level is unbiased: median error −1.0 %, windows with error > 10 % for both baselines: 37 of 380;");
log("in scenarios 4 and 6 the note fires more often (96 and 95 % versus 94 and 93 %). The hint points to");
log("the best of the three baselines: drift, line (97 %); cut edge, background level (100 %); valley between comparable peaks, background");
log("level (98 %); slope of a large neighbor (convex rise beyond the limit), skim (95 %); small peak on a neighbor's tail, skim (91 %);");
log("broad set of peaks on tails and slopes (scenario 10): 76 %; peak higher than a tailing neighbor (scenario 11): 56 %;");
log("cut window on drift: 53 %. The tail skim is the standard");
log("exponential skim toward the background level; for a small peak high on a tail it underestimates the area (scenario 9: median −14 %,");
log("5 % of windows worse than −33 %), but there the background level overestimates it by ~80 % and the line underestimates it by ~70 %. The note only reports that the choice");
log("of baseline changes the area and proposes a likely baseline; the user decides: the baseline is not changed automatically, and the window does not");
log("move to \"Need attention\" because of it.");
log("Causes: tail, beyond the limit the signal falls toward the background; valley, the limit is in the valley next to a symmetric neighbor; rider, the neighbor has");
log("a long tail toward the window (d50/a50 > 1.25); rise, beyond the limit the signal does not return to the background (linear: line, convex:");
log("skim); negative, area ≤ 0 with the background level, with the hinted baseline or with the line (except for the \"skim\" hint).");
log("Height rules as in manual skim selection were tested and not adopted: \"skim only a peak lower than the neighbor\" (height above the skim lower than the height");
log("of the neighbor) in scenario 11 reduced correct hints from 178 to 103 of 309 (the skim is more accurate than the background level there: median 0.4 % versus +14 %),");
log("\"neighbor 2–5 times higher\" in scenario 9 from 268 of 290 to 260 of 290 (2 times) and 121 of 272 (5 times). The asymmetry threshold 1.25 is a compromise:");
log("1.4 is better in scenario 11 (199) but worse in scenario 9 (242 of 272), 1.1–1.15 are worse in scenarios 8 and 10.");
console.log(out.join("\n"));
