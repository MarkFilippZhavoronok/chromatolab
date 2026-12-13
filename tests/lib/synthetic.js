"use strict";
// Small synthetic records for the public interface tests.
// A record is a run object as after reading a CDF ({name, source, seconds, channels, unit, polarity}); push() puts it
// into the page. The noise is deterministic (identical on every run); no real data.

// Bounded pseudo-noise ±amplitude (as in the earlier tests of a record without a series).
const noise = (i, amplitude) => amplitude * Math.sin(i * 12.9898) * Math.sin(i * 78.233);
// Gaussian noise with a given seed: mulberry32 and the Box–Muller transform (like the instrument noise in example_series.py).
function gaussianNoise(seed) {
  let a = seed >>> 0;
  const uniform = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return () => Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform());
}
const gauss = (x, center, sigma, height) => height * Math.exp(-((x - center) ** 2) / (2 * sigma * sigma));
// Height of a Gaussian with area area: h = area / (σ·√(2π)).
const heightOf = (area, sigma) => area / (sigma * Math.sqrt(2 * Math.PI));

// Injection series: count injections every period s from first; on channel key a Gaussian peak delay s after the injection
// with area area(k) (k is the injection number from 0; 0 or null means no peak), background level, Gaussian noise with standard deviation
// noise; several peaks on a channel are given as a list peaks: [{delay, sigma, area}].
function series({name, source, first = 120, period = 60, count, dt = 1, tail = 120, seed = 1, channels}) {
  const seconds = Array.from({length: Math.round((first + (count - 1) * period + tail) / dt) + 1}, (_, i) => i * dt);
  const out = {}, random = gaussianNoise(seed);
  Object.entries(channels).forEach(([key, ch]) => {
    out[key] = seconds.map(x => {
      let y = ch.level + (ch.noise ?? 20) * random();
      for (let k = 0; k < count; k++) for (const p of ch.peaks ?? [ch]) {
        const area = p.area(k), sigma = p.sigma ?? 3;
        if (area) y += gauss(x, first + k * period + p.delay, sigma, heightOf(area, sigma));
      }
      return y;
    });
  });
  return {name, source, seconds, channels: out, unit: "ед.", polarity: ""};
}

// A record without a series (one injection): on each channel a list of peaks [center, σ, height] and a linear drift slope units/s.
function single({name, source, dt = .5, length = 600, channels}) {
  const seconds = Array.from({length: Math.round(length / dt) + 1}, (_, i) => i * dt);
  const out = {};
  Object.entries(channels).forEach(([key, ch], c) => {
    out[key] = seconds.map((x, i) => ch.level + noise(i + (ch.seed ?? 5 * c), ch.noise ?? 20) + (ch.slope ?? 0) * x +
      (ch.peaks ?? []).reduce((s, [center, sigma, height]) => s + gauss(x, center, sigma, height), 0));
  });
  return {name, source, seconds, channels: out, unit: "ед.", polarity: ""};
}

// Open a record in the page the way a file is opened: file list, selection, processing on opening.
function push(js, run) {
  js(`runs.push(${JSON.stringify(run)});runOptions();el("runs").value=String(runs.length-1);selectRun();`);
}

module.exports = {noise, gaussianNoise, gauss, heightOf, series, single, push};
