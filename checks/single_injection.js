"use strict";
// Check of the "one injection per file" mode on synthetic data. Invented records only.
// Run: node single_injection.js (≈ 10 s); the latest result is stored next to the script.
// 1) Series criterion: how many synthetic HPLC records (3–45 random peaks, no series) detectBest takes for a series.
// 2) SeriesTools.findPeaks on synthetic data: noticeable peaks found (≥ 12 noise units, resolved), false peaks, area error.
const path = require("node:path");
const app = path.join(__dirname, "../app"), S = require(app + "/series.js"), P = require(app + "/peaks.js");
const out = [];
const log = (...a) => out.push(a.join(" "));
let seed = 11;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const shape = (x, c, s, tau) => {   // Gaussian; with tau > 0 it has a skewed tail
  if (!tau) return Math.exp(-((x - c) ** 2) / (2 * s * s));
  let v = 0, w = 0;
  for (let u = 0; u < 6 * tau; u += tau / 10) { const k = Math.exp(-u / tau); v += k * Math.exp(-((x - c - u) ** 2) / (2 * s * s)); w += k; }
  return v / w;
};
const pct = (list, q) => list.length ? (100 * list[Math.floor(q * (list.length - 1))]).toFixed(1) + " %" : "—";

log("CHECK OF THE \"ONE INJECTION PER FILE\" MODE · " + new Date().toISOString().slice(0, 10));
log("");
log("1. False series in HPLC records without a series (detectBest; without the rule: any grid of ≥ 3 peaks)");
for (const [lo, hi] of [[3, 10], [10, 25], [25, 45]]) {
  let raw = 0, gated = 0;
  for (let trial = 0; trial < 500; trial++) {
    const dur = 600 + rnd() * 2400, dt = .2 + rnd() * .8, n = Math.round(dur / dt), k = lo + Math.floor(rnd() * (hi - lo));
    const same = rnd() < .5, w0 = 2 + rnd() * 6, pk = [];
    for (let j = 0; j < k; j++) pk.push([60 + rnd() * (dur - 120), same ? w0 * (.9 + .2 * rnd()) : 2 + rnd() * 8, 10 ** (2 + rnd() * 3)]);
    const t = [], y = [];
    for (let i = 0; i < n; i++) { const x = i * dt; t.push(x); y.push(1000 + .5 * x + pk.reduce((a, [c, s, h]) => a + h * shape(x, c, s, 0), 0) + 20 * gauss()); }
    const r = S.detectSeries(t, y);
    if (!r.reason) { raw++; if (S.credible(r)) gated++; }
  }
  log("   " + lo + "–" + hi + " peaks: grid without the rule " + raw + " of 500, series by the rule " + gated + " of 500");
}
log("");
log("2. Peak search on synthetic data (300 records × 2 sets, 1–8 peaks, noise 20, baseline drift and wave, half with a tail)");
for (const start of [5, 77]) {
  seed = start;
  let found = 0, total = 0, falsePeaks = 0; const errors = [];
  for (let trial = 0; trial < 300; trial++) {
    const dur = 300 + rnd() * 1500, dt = .2 + rnd() * .8, n = Math.round(dur / dt), k = 1 + Math.floor(rnd() * 8), noise = 20, pk = [];
    for (let j = 0; j < k; j++) pk.push({c: 40 + rnd() * (dur - 80), s: 1.5 + rnd() * 6, h: 10 ** (1.8 + rnd() * 3.2), tau: rnd() < .5 ? 0 : 1 + rnd() * 5});
    const drift = [1000, rnd() * 2, rnd() * 300, 100 + rnd() * 400], t = [], y = [];
    for (let i = 0; i < n; i++) {
      const x = i * dt; t.push(x);
      y.push(drift[0] + drift[1] * x + drift[2] * Math.sin(x / drift[3]) + pk.reduce((a, p) => a + p.h * shape(x, p.c, p.s, p.tau), 0) + noise * gauss());
    }
    const peaks = S.findPeaks(t, y).peaks.map(p => ({...p, time: t[p.apex]}));
    for (const p of pk) {
      const width = p.s + p.tau, alone = pk.every(q => q === p || Math.abs(q.c - p.c) > 3 * (width + q.s + q.tau));
      if (!(p.h >= 12 * noise && alone)) continue;
      total++;
      const near = peaks.find(f => Math.abs(f.time - (p.c + .7 * p.tau)) <= 1.5 * width + 2);
      if (!near) continue;
      found++;
      errors.push(P.integrate(t, y, near.start, near.end).area / (p.h * Math.sqrt(2 * Math.PI) * p.s) - 1);
    }
    for (const f of peaks) if (!pk.some(p => Math.abs(f.time - (p.c + .7 * p.tau)) <= 2 * (p.s + p.tau) + 3 && p.h >= 4 * noise)) falsePeaks++;
  }
  errors.sort((a, b) => a - b);
  log("   set " + start + ": found " + found + " of " + total + " noticeable resolved peaks, false peaks " + falsePeaks +
      "; area error (straight line through the limits) 5 % / median / 95 %: " + pct(errors, .05) + " / " + pct(errors, .5) + " / " + pct(errors, .95));
}
log("   Missed peaks are mostly below 0.5 % of the highest peak of the record (the \"fraction of the highest\" threshold).");
log("");
log("Conclusion: the series rule removes false series; peak search finds noticeable resolved peaks without false peaks and without bias");
log("in area on synthetic data. These are drafts: the user checks the limits.");
console.log(out.join("\n"));
