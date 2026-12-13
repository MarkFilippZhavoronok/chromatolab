"use strict";
// Channel noise and background level on synthetic data. Three parts:
//  1. Depth of the minimum of a 5-scan moving average of white noise over L positions (in σ of this mean), simulation,
//     versus the table PeakTools.minimumDepth, whose values come from the same kind of simulation.
//  2. Channel noise PeakTools.channelNoise (background stretches, second differences of 5-scan means) and the earlier estimate from first
//     differences of the whole signal (PeakTools.diffNoise, the earlier estimate) versus the true noise of the series.
//  3. Background level PeakTools.backgroundLevel: offset from the true background (in σ of the 5-scan mean) and error of the area
//     of a peak with the "background level" baseline in a window of ±12 s.
// This checks the behavior on synthetic data, not on real data. The noise is white or AR(1) (correlated, φ is the correlation between neighboring
// scans); the peaks are exponentially modified Gaussians.
// Run: node level_depth.js  (≈ 20 s); the latest result is stored next to the script.
const path = require("node:path");
const P = require(path.join(__dirname, "../app/peaks.js"));

function prng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const normalOf = r => () => Math.sqrt(-2 * Math.log(Math.max(r(), 1e-12))) * Math.cos(2 * Math.PI * r());
// Exponentially modified Gaussian with area 1 (stable form via erfcx).
function emg(t, mu, sigma, tau) {
  if (!(tau > 0)) return Math.exp(-((t - mu) ** 2) / (2 * sigma * sigma)) / (sigma * Math.sqrt(2 * Math.PI));
  const d = t - mu, z = (sigma / tau - d / sigma) / Math.SQRT2, gauss = Math.exp(-d * d / (2 * sigma * sigma));
  const erfcx = x => { const p = 1 / (1 + .5 * x); return p * Math.exp(-1.26551223 + p * (1.00002368 + p * (.37409196 + p * (.09678418 + p * (-.18628806 + p * (.27886807 + p * (-1.13520398 + p * (1.48851587 + p * (-.82215223 + p * .17087277))))))))); };
  if (z >= 0) return gauss * erfcx(z) / (2 * tau);
  return (2 * Math.exp(sigma * sigma / (2 * tau * tau) - d / tau) - gauss * erfcx(-z)) / (2 * tau);
}
// Series: count injections every period s; each has peaks {delay, sigma, tau, area: area in σ of noise·s}; background level; AR(1) noise
// with total σ and correlation φ.
function synth({count = 30, period = 60, dt = 1, peaks, sigma = 50, phi = 0, level = 2000, seed = 1}) {
  const normal = normalOf(prng(seed)), n = Math.round((60 + count * period + 60) / dt), s = new Float64Array(n), t = new Float64Array(n);
  let x = sigma * normal(); const e = sigma * Math.sqrt(1 - phi * phi);
  for (let i = 0; i < n; i++) {
    const time = i * dt; t[i] = time; x = phi * x + e * normal(); let y = 0;
    for (let k = 0; k < count; k++) for (const p of peaks) {
      const c = 60 + k * period + p.delay, w = p.sigma ?? 3, tau = p.tau ?? 1.5;
      if (time > c - 10 * w && time < c + 10 * w + 40 * tau) y += p.area * sigma * emg(time, c, w, tau);
    }
    s[i] = level + y + x;
  }
  return {t, s};
}
// σ of the mean of 5 neighboring scans for AR(1) with σ and φ; the matching "single-scan noise" is this value × √5.
const mean5Sigma = (sigma, phi) => sigma / 5 * Math.sqrt(5 + 2 * [1, 2, 3, 4].reduce((t, k) => t + (5 - k) * phi ** k, 0));
const mean = v => v.reduce((a, b) => a + b, 0) / v.length, sd = v => Math.sqrt(mean(v.map(x => (x - mean(v)) ** 2)));
const signed = (v, d = 2) => (v >= 0 ? "+" : "") + v.toFixed(d);

console.log("1. Depth of the minimum of a 5-scan mean of white noise over L positions, in σ of the mean (simulation versus table)");
const normal = normalOf(prng(7));
let worst = 0;
for (const L of [5, 10, 20, 45, 90, 180, 360, 1200]) {
  const reps = Math.round(1.5e6 / L); let sum = 0;
  for (let r = 0; r < reps; r++) {
    const x = Array.from({length: L + 4}, normal); let s = x[0] + x[1] + x[2] + x[3] + x[4], low = s;
    for (let i = 5; i < L + 4; i++) { s += x[i] - x[i - 5]; low = Math.min(low, s); }
    sum += -low / Math.sqrt(5);
  }
  const depth = sum / reps; worst = Math.max(worst, Math.abs(depth - P.minimumDepth(L)));
  console.log("  L", String(L).padStart(5), " simulation", depth.toFixed(3), " table", P.minimumDepth(L).toFixed(3));
}
console.log("  Largest difference", worst.toFixed(3), "σ of the mean (statistical uncertainty of the simulation ~0.003).");

console.log("\n2. Channel noise: true (\"single-scan noise\" for 5-scan means) / current (background stretches) / earlier estimate (first differences of the whole signal)");
const noiseCases = [
  ["sparse peaks, white noise", {peaks: [{delay: 30, area: 2000}]}],
  ["sparse peaks, AR φ 0.5", {peaks: [{delay: 30, area: 2000}], phi: .5}],
  ["sparse peaks, AR φ 0.8", {peaks: [{delay: 30, area: 2000}], phi: .8}],
  ["small peak and large tailing peak τ 8 s", {peaks: [{delay: 30, area: 500}, {delay: 56, area: 2e4, tau: 8}]}],
  ["same, AR φ 0.7", {peaks: [{delay: 30, area: 500}, {delay: 56, area: 2e4, tau: 8}], phi: .7}],
  ["peak and neighbor 20 s away", {peaks: [{delay: 30, area: 1e4}, {delay: 50, area: 2e4}]}],
  ["frequent wide peaks (every 30 s, σ 5 s)", {peaks: [{delay: 15, area: 5e3, sigma: 5, tau: 3}], period: 30}],
  ["step 0.5 s, AR φ 0.6", {peaks: [{delay: 30, area: 3000}], dt: .5, phi: .6}],
  ["step 0.2 s, white, two peaks per injection", {peaks: [{delay: 20, area: 3000}, {delay: 40, area: 3000}], dt: .2}],
  ["no peaks, white", {peaks: []}],
  ["no peaks, AR φ 0.8", {peaks: [], phi: .8}],
];
for (const [name, o] of noiseCases) {
  const now = [], old = [], truth = mean5Sigma(50, o.phi ?? 0) * Math.sqrt(5);
  for (let seed = 1; seed <= 5; seed++) { const {t, s} = synth({...o, seed}); now.push(P.channelNoise(s, t)); old.push(P.diffNoise(s)); }
  console.log("  " + name.padEnd(42), "true", truth.toFixed(1).padStart(6), " current", mean(now).toFixed(1).padStart(7),
    `(${signed((mean(now) / truth - 1) * 100, 0)} %)`.padEnd(9), " earlier   ", mean(old).toFixed(1).padStart(8));
}

console.log("\n3. Background level and peak area (\"background level\" baseline, window ±12 s, 20 series × 28 windows; σ₅ is σ of the 5-scan mean)");
const levelCases = [
  ["white, sparse peaks", {phi: 0}],
  ["AR φ 0,5", {phi: .5}],
  ["AR φ 0,8", {phi: .8}],
  ["white, neighbor 20 s away", {phi: 0, extra: {delay: 50, area: 3000, sigma: 3, tau: 3}}],
  ["AR φ 0.8, neighbor 20 s away", {phi: .8, extra: {delay: 50, area: 3000, sigma: 3, tau: 3}}],
  ["white, step 0.5 s", {phi: 0, dt: .5}],
  ["white, height 30σ", {phi: 0, height: 30}],
  ["white, height 5σ", {phi: 0, height: 5}],
  ["white, height 5σ, small peak (18 %) 30 s away", {phi: 0, height: 5, extra: "rider"}],
];
for (const [name, o] of levelCases) {
  const bias = [], area = [], height = o.height ?? 10, dt = o.dt ?? 1, own = height * 3 * Math.sqrt(2 * Math.PI);
  for (let seed = 1; seed <= 20; seed++) {
    const peaks = [{delay: 30, area: own, sigma: 3, tau: 0}];
    if (o.extra === "rider") peaks.push({delay: 60, area: .18 * own, sigma: 3, tau: 0});
    else if (o.extra) peaks.push(o.extra);
    const {t, s} = synth({peaks, phi: o.phi, seed, sigma: 50, level: 2000, dt}), sigma5 = mean5Sigma(50, o.phi);
    for (let k = 1; k < 29; k++) {
      const c = Math.round((60 + k * 60 + 30) / dt), start = c - Math.round(12 / dt), end = c + Math.round(12 / dt);
      const level = P.backgroundLevel(t, s, start, end);
      bias.push((level - 2000) / sigma5); area.push((P.integrate(t, s, start, end, level).area / (own * 50) - 1) * 100);
    }
  }
  console.log("  " + name.padEnd(46), "level", signed(mean(bias)), "σ₅   area", signed(mean(area), 1), "% ±", sd(area).toFixed(1));
}
