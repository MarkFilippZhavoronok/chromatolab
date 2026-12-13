"use strict";
// Synthetic reference: peaks with known area, noise, background drift and manual injection shift.
// Compares the area from the template window and from the limits of different proposal versions with the true area.
// This checks the behavior of the algorithms; it does not reproduce real data and does not replace manual integration.
// Run: node synthetic_peaks.js [all | rider | neighbor]  (≈ 2 s); the latest result is stored next to the script.
// Optional argument: neighbor or rider for only the scenarios with a neighboring or small peak; all for all v2 variants.
const tools = require("../app/peaks.js");
const series = require("../app/series.js");
const flat = require("./baseline_levels.js");

function prng(seed) {             // mulberry32, so that the run is reproducible
  return () => {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function normal(random) {
  const u = Math.max(random(), 1e-12), v = random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
// Exponentially modified Gaussian of unit area (τ = 0 gives an ordinary Gaussian).
function emg(t, mu, sigma, tau) {
  if (tau <= 0) return Math.exp(-((t - mu) ** 2) / (2 * sigma * sigma)) / (sigma * Math.sqrt(2 * Math.PI));
  const d = t - mu, z = (sigma / tau - d / sigma) / Math.SQRT2, gauss = Math.exp(-d * d / (2 * sigma * sigma));
  // erfcx(x) = exp(x²)·erfc(x), x ≥ 0 (Numerical Recipes, relative error < 1.2·10⁻⁷).
  const erfcx = x => {
    const p = 1 / (1 + .5 * x);
    return p * Math.exp(-1.26551223 + p * (1.00002368 + p * (.37409196 + p * (.09678418 + p * (-.18628806 +
      p * (.27886807 + p * (-1.13520398 + p * (1.48851587 + p * (-.82215223 + p * .17087277)))))))));
  };
  // For z < 0 use erfc(z) = 2 − erfc(−z), so as not to multiply infinity by zero.
  if (z >= 0) return gauss * erfcx(z) / (2 * tau);
  return (2 * Math.exp(sigma * sigma / (2 * tau * tau) - d / tau) - gauss * erfcx(-z)) / (2 * tau);
}

// Series of 36 injections 60 s apart. Heights of the target peak decrease from 3000 to 3 noise units, as in kinetics.
// The reference channel is another strong species of the same injection (2000 noise units), eluting 4 s earlier.
function scenario({tau, seed, width, neighbor = 0, rider = 0, sigma = 3.8, noise = 100, jitter = 5}) {
  const random = prng(seed), n = 2700, seconds = Array.from({length: n}, (_, i) => i);
  const count = 36, first = 360, period = 60;
  const heights = Array.from({length: count}, (_, k) => 3000 * noise * Math.exp(-k * Math.log(1000) / (count - 1)));
  const centers = heights.map((_, k) => first + period * k + (random() * 2 - 1) * jitter);
  const unit = 1 / Math.max(...Array.from({length: 601}, (_, i) => emg(-20 + i * .1, 0, sigma, tau)));   // height → amplitude
  const signal = [], reference = [];
  for (const t of seconds) {
    let y = 3000 + 1.2 * t / 60 + 150 * Math.sin(t / 400), z = 5000 - .8 * t / 60;   // slow background drift
    for (let k = 0; k < count; k++) if (Math.abs(t - centers[k]) < 120) {
      y += heights[k] * unit * emg(t, centers[k], sigma, tau);
      // Optional interference: a neighboring peak of constant height 22 s later (another species on the same m/z).
      if (neighbor) y += neighbor * noise * unit * emg(t, centers[k] + 22, sigma, tau);
      // Optional small peak of the same channel 30 s later; its fraction of the main peak height is constant (like an interfering peak in real records).
      if (rider) y += rider * heights[k] * unit * emg(t, centers[k] + 30, sigma, tau);
      z += 2000 * noise * unit * emg(t, centers[k] - 4, sigma, tau);
    }
    signal.push(y + noise * normal(random));
    reference.push(z + noise * normal(random));
  }
  const windows = heights.map((height, k) => {
    const mid = first + period * k + (tau > 0 ? tau : 0);              // window by schedule, without knowing the shift
    return {id: k, start: tools.nearestScan(seconds, mid - width / 2), end: tools.nearestScan(seconds, mid + width / 2),
            truth: height * unit, snr: height / noise};                 // EMG area = amplitude·1
  });
  return {seconds, signal, reference, windows};
}

const methods = {
  "template window": () => w => w,
  "v1 (2 % of height)": ctx => w => tools.proposeBoundsV1(ctx.seconds, ctx.signal, w.start, w.end),
  "v2 without offset": ctx => w => tools.proposeBounds(ctx.seconds, ctx.signal, w.start, w.end, {offset: false}),
  "v2": ctx => w => tools.proposeBounds(ctx.seconds, ctx.signal, w.start, w.end),
  "v2 + reference RT": ctx => {
    const expected = series.expectedApex(ctx.seconds, ctx.signal, ctx.reference, ctx.windows);
    return w => tools.proposeBounds(ctx.seconds, ctx.signal, w.start, w.end, expected?.get(w.id) ?? {});
  },
  "v2, background before peak": ctx => w => ({...tools.proposeBounds(ctx.seconds, ctx.signal, w.start, w.end), drop: "before"}),
  "v2, noise floor": ctx => w => ({...tools.proposeBounds(ctx.seconds, ctx.signal, w.start, w.end), drop: "low"}),
  "v2, mean background": ctx => w => ({...tools.proposeBounds(ctx.seconds, ctx.signal, w.start, w.end), drop: "mean"}),
};
// Main table; with the argument all the research variants of v2 are printed too.
const main = ["template window", "v1 (2 % of height)", "v2", "v2, noise floor", "v2, mean background"];
function median(values) {
  const s = Array.from(values).sort((a, b) => a - b), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
// Area with a horizontal baseline and vertical limits. "before" is the level from the median of 10 scans before the start.
function dropArea(seconds, signal, start, end, how) {
  if (how !== "before") return flat.flatArea(seconds, signal, start, end, how);
  const level = median(signal.slice(Math.max(0, start - 10), start));
  let area = 0;
  for (let i = start + 1; i <= end; i++) area += (signal[i] + signal[i - 1] - 2 * level) * (seconds[i] - seconds[i - 1]) / 2;
  return area;
}

function run(spec, seeds = 20) {
  const rows = [];
  for (let seed = 1; seed <= seeds; seed++) {
    const ctx = scenario({...spec, seed: seed * 7919 + spec.tau * 31 + spec.width + spec.neighbor * 3 + Math.round(spec.rider * 100) * 5});
    const ready = Object.fromEntries(Object.entries(methods).map(([name, make]) => [name, make(ctx)]));
    for (const w of ctx.windows) {
      const row = {snr: w.snr};
      for (const [name, propose] of Object.entries(ready)) {
        const c = propose(w);
        // "same" means the proposal coincided with the window: the window area. Other codes mean a refusal.
        const b = c.code === "same" ? w : c.reason ? null : c;
        row[name] = b === null ? null :
          (c.drop ? dropArea(ctx.seconds, ctx.signal, b.start, b.end, c.drop) : tools.integrate(ctx.seconds, ctx.signal, b.start, b.end).area) / w.truth - 1;
      }
      rows.push(row);
    }
  }
  return rows;
}

const pct = v => (v * 100).toFixed(1);
function cell(values) {
  const s = values.filter(v => v !== null).sort((a, b) => a - b), missing = values.length - s.length;
  if (!s.length) return ("— · refused " + missing).padEnd(27);
  const q = p => s[Math.min(s.length - 1, Math.floor(p * (s.length - 1) + .5))];
  return (pct(q(.5)) + " [" + pct(q(.1)) + "; " + pct(q(.9)) + "]" + (missing ? " ·" + missing : "")).padEnd(27);
}
const bins = [[300, Infinity, "SNR ≥ 300"], [30, 300, "30–300"], [10, 30, "10–30"], [0, 10, "< 10"]];
const only = process.argv[2];
console.log("Relative error of the area to the true area, %: median [10th; 90th percentile] · number of refusals.");
console.log("36 peaks × 20 repeats per scenario; heights 3000…3 noise units; EMG σ = 3.8 s; injection shift ±5 s; background drift.");
console.log("\"template window\", v1, v2: ChromatoLab baseline, a straight line through the signal at the limits.");
console.log("\"v2, noise floor\": v2 limits, horizontal baseline at the lower edge of the noise and vertical limits, as often done in manual processing.");
console.log("\"v2, mean background\": the same, but the baseline level is raised by the expected offset of the noise minimum (baseline_levels.js).");
const cases = [];
for (const tau of [0, 2, 5]) for (const width of [30, 40, 50]) cases.push({tau, width, neighbor: 0, rider: 0});
for (const tau of [2, 5]) for (const width of [40, 50]) cases.push({tau, width, neighbor: 0, rider: .18});
for (const tau of [0, 5]) for (const width of [40, 50]) cases.push({tau, width, neighbor: 50, rider: 0});
const shown = only === "all" ? Object.keys(methods) : main;
for (const spec of cases) {
  if (only === "neighbor" && !spec.neighbor) continue;
  if (only === "rider" && !spec.rider) continue;
  const rows = run(spec);
  console.log(`\nτ = ${spec.tau} s, window ${spec.width} s` + (spec.neighbor ? `, neighboring peak ${spec.neighbor} noise units 22 s later` : "") +
    (spec.rider ? `, small peak ${spec.rider * 100} % of height 30 s later` : ""));
  console.log("".padEnd(17) + bins.map(([, , name]) => name.padEnd(27)).join(""));
  for (const name of shown) {
    console.log(name.padEnd(17) + bins.map(([lo, hi]) => cell(rows.filter(r => r.snr >= lo && r.snr < hi).map(r => r[name]))).join(""));
  }
}
