"use strict";
// Automatic injection series detection for different experiment schemes and a manual series from two clicks.
// Public tests: synthetic data only. Detailed synthetic check — series_detection.js.
const assert = require("node:assert/strict");
const test = require("node:test");
const SeriesTools = require("../app/series.js");
const {openPage} = require("./lib/harness.js");

const gauss = (x, c, s, h) => h * Math.exp(-((x - c) ** 2) / (2 * s * s));
const noise = (i, k = 0) => 15 * Math.sin((i + k) * 12.9898) * Math.sin((i + k) * 78.233);
// Recording: dt 0.5 s; for each injection k (0…K−1) — peaks {rt, h(k), sigma}; offset(k) — injection time scatter.
function channel(duration, P, K, peaks, {start = 60, offset = () => 0, base = 800, seed = 0} = {}) {
  const times = Array.from({length: 2 * duration + 1}, (_, i) => i / 2);
  const signal = times.map((x, i) => {
    let v = base + .05 * x + noise(i, seed);
    for (let k = 0; k < K; k++) for (const p of peaks) {
      const c = start + P * k + offset(k) + p.rt;
      if (Math.abs(x - c) < 8 * p.sigma) v += gauss(x, c, p.sigma, typeof p.h === "function" ? p.h(k) : p.h);
    }
    return v;
  });
  return {times, signal};
}

test("Series with a 2.5 and 5 min step, with two peaks per injection on all channels", () => {
  // Two compounds in each injection 0.45 step apart: the former calculation found a half step and rejected the series.
  const P = 150, K = 14, two = [{rt: 20, h: 2e4, sigma: 4}, {rt: 20 + .45 * P, h: 1.2e4, sigma: 4}];
  const a = channel(2400, P, K, two), b = channel(2400, P, K, two.map(p => ({...p, h: p.h / 3})), {seed: 5});
  const best = SeriesTools.detectBest(a.times, {"100.0": a.signal, "120.0": b.signal});
  assert.ok(!best.reason, best.reason);
  assert.ok(Math.abs(best.period - P) < .5, String(best.period));
  assert.equal(best.count, K); assert.equal(best.found, K); assert.deepEqual(best.omit, []);
  assert.ok(Math.abs(best.center - best.shift - 80) < 1, String(best.center));   // first apex 60 + 20 s
  // Step 5 min, 10 injections, wide peaks.
  const long = channel(3400, 300, 10, [{rt: 40, h: 1e4, sigma: 6}]);
  const r = SeriesTools.detectBest(long.times, {"100.0": long.signal});
  assert.ok(!r.reason && Math.abs(r.period - 300) < 1 && r.count === 10 && r.found === 10, JSON.stringify(r).slice(0, 160));
  assert.ok(r.width >= 30 && r.width <= 90, String(r.width));
});

test("Manual injection time scatter up to 3–4 s at a 1 min step — a series; eight injections — a series, seven — not", () => {
  const spread = [0, 3, -4, 2, -1, 5, -3, 1, -2, 4, -5, 2, 0, -3, 3, -1, 4, -2, 1, -4, 2, 3, -2, 0, -3];   // median |deviation| 2.5 s
  const {times, signal} = channel(1700, 60, 25, [{rt: 15, h: 2e4, sigma: 3}], {offset: k => spread[k]});
  const r = SeriesTools.detectBest(times, {"100.0": signal});
  assert.ok(!r.reason, r.reason);
  assert.ok(Math.abs(r.period - 60) < .5 && r.count === 25 && r.found === 25, JSON.stringify(r).slice(0, 160));
  assert.ok(r.jitter.median > 1.5 && r.jitter.median < 3.5, String(r.jitter.median));
  for (const [K, ok] of [[8, true], [7, false]]) {
    const s = channel(700, 60, K, [{rt: 15, h: 2e4, sigma: 3}]);
    const q = SeriesTools.detectBest(s.times, {"100.0": s.signal});
    assert.equal(!q.reason, ok, K + ": " + (q.reason ?? q.count));
  }
});

test("A first position without a peak on the series channel (blank) is taken into the series via another channel", () => {
  // The product grows from zero: in the first injection (t = 0) there is no peak. The substrate is weaker but present at all positions.
  const P = 120, K = 12;
  const product = channel(1600, P, K, [{rt: 30, h: k => 2e4 * (1 - Math.exp(-k / 2)), sigma: 4}]);
  const substrate = channel(1600, P, K, [{rt: 34, h: k => 3000 * Math.exp(-k / 8), sigma: 4}], {seed: 9});
  const r = SeriesTools.detectBest(product.times, {"100.0": product.signal, "120.0": substrate.signal});
  assert.ok(!r.reason, r.reason);
  assert.equal(r.mass, "100.0");
  assert.equal(r.count, K); assert.deepEqual(r.omit, []);
  assert.deepEqual(r.joined, {positions: [1], masses: ["120.0"]});
  assert.ok(Math.abs(r.center - r.shift - 90) < 1.5, String(r.center - r.shift));   // apex of the first position 60 + 30 s
  assert.equal(r.apexes[0].position, 2);
});

test("An HPLC recording with peaks at unequal intervals is not taken for a series", () => {
  const times = Array.from({length: 4801}, (_, i) => i / 2);
  const at = [130, 260, 330, 520, 610, 700, 905, 1010, 1180, 1290, 1420, 1600, 1720, 1810, 1980, 2130, 2290];
  const signal = times.map((x, i) => 800 + noise(i) + at.reduce((a, c, k) => a + gauss(x, c, 3 + k % 4, 1e3 * (1 + 7 * ((k * 37) % 11) / 11)), 0));
  const r = SeriesTools.detectBest(times, {"100.0": signal});
  assert.ok(r.reason && r.single, JSON.stringify(r).slice(0, 160));
});

test("Manual series: approximate step and clicks on the first and last peak give the number of positions and the exact step", async () => {
  const {el, js} = await openPage();
  // Six injections 2.5 min apart: fewer than eight, automatic detection does not find a series.
  const {times, signal} = channel(1100, 150, 6, [{rt: 40, h: 1.5e4, sigma: 4}]);
  js(`runs.push({name:"six.cdf",source:"six",seconds:${JSON.stringify(times)},channels:{"100.0":${JSON.stringify(signal)}},unit:"ед.",polarity:""});
    runOptions();el("runs").value=String(runs.length-1);selectRun();`);
  assert.match(el("autoInfo").textContent, /нет серии инъекций.*«⌖ Первый и последний пик»/);
  el("period").value = "140";
  el("pickSpan").click();
  assert.equal(el("pickSpan").attributes["aria-pressed"], "true");
  assert.match(el("hint").textContent, /по первому пику серии, затем по последнему/);
  js("pickSpan(" + 2 * 102 + ")");   // click 2 s from the apex of the first peak (100 s)
  assert.equal(el("pickSpan").attributes["aria-pressed"], "true");
  assert.match(el("hint").textContent, /Теперь щёлкните по последнему пику/);
  js("pickSpan(" + 2 * 848 + ")");   // last peak: 100 + 5·150 = 850 s
  assert.equal(el("pickSpan").attributes["aria-pressed"], "false");
  assert.equal(el("positions").value, 6);
  assert.ok(Math.abs(Number(el("period").value) - 150) < .3, el("period").value);
  assert.ok(Math.abs(Number(el("center").value) * 60 - 100) < .6, el("center").value);
  assert.match(el("autoInfo").textContent, /Серия задана по двум пикам: .*позиций 6, шаг 150/);
  assert.match(el("batchInfo").textContent, /Будет добавлено: 6/);
  // Without an approximate step the series is not set, and the hint says what to enter.
  el("period").value = ""; el("pickSpan").click(); js("pickSpan(204)"); js("pickSpan(1696)");
  assert.match(el("autoInfo").textContent, /Серия не задана: сначала введите в поле «Шаг» примерный шаг/);
  assert.equal(el("positions").value, 6);
  // Pressing the button again cancels the selection after the first click.
  el("period").value = "150"; el("pickSpan").click(); js("pickSpan(204)"); el("pickSpan").click();
  assert.equal(el("pickSpan").attributes["aria-pressed"], "false");
  assert.equal(js("spanStart"), null);
});
