"use strict";
// Series samples and kinetics (samples.js) on synthetic data with a known answer.
const assert = require("node:assert/strict");
const test = require("node:test");
const samples = require("../app/samples.js");

test("Sample codes from the file name and sample proposal by gaps or in equal parts", () => {
  assert.deepEqual(samples.parseCodes("20250312_LC-MS_K-7_abc_L-21_1_Seg1Ev1.CDF"), ["K-7", "L-21"]);
  assert.deepEqual(samples.parseCodes("20250301_LC-MS_P-101_Q-202_R-300_rep1_1.cdf"), ["P-101", "Q-202", "R-300"]);
  assert.deepEqual(samples.parseCodes("20250312_LC-MS_M-85_N-102_1"), ["M-85", "N-102"]);
  assert.deepEqual(samples.parseCodes("run_LC-MS_1.cdf"), []);
  // A gap splits the series into two blocks — by the number of codes.
  assert.deepEqual(samples.suggest("x_K-7_abc_L-21_1", 37, [19]),
    [{code: "K-7", from: 1, to: 18}, {code: "L-21", from: 20, to: 37}]);
  // No gaps — equal parts, remainder to the last sample.
  assert.deepEqual(samples.suggest("x_S-1_T-2_U-3_rep1", 52, []),
    [{code: "S-1", from: 1, to: 17}, {code: "T-2", from: 18, to: 34}, {code: "U-3", from: 35, to: 52}]);
  assert.deepEqual(samples.suggest("run_1", 12, [3]), [{code: "Проба 1", from: 1, to: 12}]);
  assert.deepEqual(samples.parseRange(" 3–17 "), {from: 3, to: 17});
  assert.deepEqual(samples.parseRange("5"), {from: 5, to: 5});
  assert.equal(samples.parseRange("7-2"), null);
  assert.equal(samples.parseRange("a"), null);
});

test("Position, sample and window time on the series grid; channel points without «Фон» and with excluded ones", () => {
  const times = Array.from({length: 2000}, (_, i) => i);
  const plan = {source: "s", center: 100, period: 60, groups: [{code: "A", from: 1, to: 3}, {code: "B", from: 5, to: 6}], excluded: ["133.0|2"]};
  // A window narrowed around the peak is seconds away from the series window centre — the position is the same.
  const at = (center, extra = {}) => ({id: center, mass: "133.0", start: center - 8, end: center + 12, ...extra});
  assert.equal(samples.positionOf(plan, times, at(100)), 1);
  assert.equal(samples.positionOf(plan, times, at(170)), 2);
  const place = (index, code, position, minutes, extra = {}) => ({index, code, position, scheduled: minutes, minutes, manual: false, dilution: 1, ...extra});
  assert.deepEqual(samples.placeOf(plan, times, at(340)), place(1, "B", 5, 0));
  assert.deepEqual(samples.placeOf(plan, times, at(400)), place(1, "B", 6, 1));
  assert.equal(samples.placeOf(plan, times, at(280)), null);   // position 4 — outside samples
  const peaks = [at(100), at(160), at(220, {review: "background"}), at(340), at(400, {mass: "147.0"})];
  const list = samples.points(plan, times, peaks, "133.0", p => p.start * 2);
  assert.deepEqual(list.map(p => [p.code, p.position, p.minutes, p.area, p.excluded]),
    [["A", 1, 0, 184, false], ["A", 2, 1, 304, true], ["B", 5, 0, 664, false]]);
  // Own reaction time and dilution per position: time instead of schedule, point area × factor, the original — raw.
  const own = {...plan, times: {2: 2.5}, dilution: {2: 10 / 9, 5: 2}};
  assert.deepEqual(samples.placeOf(own, times, at(160)), place(0, "A", 2, 2.5, {scheduled: 1, manual: true, dilution: 10 / 9}));
  assert.deepEqual(samples.points(own, times, peaks, "133.0", p => p.start * 2).map(p => [p.position, p.minutes, p.raw, p.area]),
    [[1, 0, 184, 184], [2, 2.5, 304, 304 * 10 / 9], [5, 0, 664, 1328]]);
});

test("Time and dilution input: «2:30» and «2,5», fraction «10/9»; errors and empty fields are distinguished", () => {
  assert.equal(samples.parseTime("2:30"), 2.5); assert.equal(samples.parseTime(" 3:03 "), 3.05); assert.equal(samples.parseTime("2,5"), 2.5);
  assert.equal(samples.parseTime("10"), 10); assert.equal(samples.parseTime("−0:30"), -.5); assert.equal(samples.parseTime(""), null);
  for (const bad of ["2:75", "abc", "2:30:10", "1e3"]) assert.ok(Number.isNaN(samples.parseTime(bad)), bad);
  assert.equal(samples.formatTime(2.5), "2:30"); assert.equal(samples.formatTime(3.05), "3:03"); assert.equal(samples.formatTime(-.5), "−0:30");
  assert.equal(samples.formatTime(0), "0:00");
  assert.equal(samples.parseFactor("10/9"), 10 / 9); assert.equal(samples.parseFactor("1,11111111"), 1.11111111);
  assert.equal(samples.parseFactor("×2"), 2); assert.equal(samples.parseFactor(" "), null);
  for (const bad of ["0", "-2", "1/0", "abc"]) assert.ok(Number.isNaN(samples.parseFactor(bad)), bad);
});

test("Sample comparison: mean ± SD and agreement of the spread with fit uncertainties (χ²)", () => {
  // Q(χ²; ν) at table points: 3.841 for ν = 1, 5.991 for ν = 2, 9.488 for ν = 4 — level 0.05.
  for (const [x, dof] of [[3.841459, 1], [5.991465, 2], [9.487729, 4]]) assert.ok(Math.abs(samples.gammaQ(dof / 2, x / 2) - .05) < 1e-5, x);
  assert.ok(Math.abs(samples.gammaQ(1, 1) - Math.exp(-1)) < 1e-12);
  const close = samples.compare([{value: .152, se: .014}, {value: .153, se: .019}]);
  assert.ok(Math.abs(close.mean - .1525) < 1e-12 && Math.abs(close.sd - Math.SQRT1_2 * .001) < 1e-12 && close.dof === 1 && close.p > .9, JSON.stringify(close));
  const far = samples.compare([{value: 1.15, se: .18}, {value: .30, se: .084}]);
  assert.ok(far.p < .001, JSON.stringify(far));
  assert.equal(samples.compare([{value: 1, se: 1}]), null);
  assert.equal(samples.compare([{value: 1}, {value: 3}]).p, null);
});

test("Exponential to a plateau: decay and accumulation, t½, R² and uncertainties; refusals", () => {
  const t = Array.from({length: 18}, (_, i) => i);
  const decay = samples.fitExponential(t.map(v => ({t: v, y: 100 + 900 * Math.exp(-.3 * v)})));
  assert.ok(decay.ok && Math.abs(decay.k - .3) < 1e-6 && Math.abs(decay.half - Math.LN2 / .3) < 1e-5, JSON.stringify(decay));
  assert.ok(Math.abs(decay.a0 - 1000) < 1e-3 && Math.abs(decay.ainf - 100) < 1e-3 && decay.r2 > .999999 && !decay.edge);
  // Product accumulation with deterministic «noise» ±2 %: k is known, the uncertainty is reasonable and covers the answer.
  const noise = i => .02 * Math.sin(i * 12.9898) * 1000;
  const rise = samples.fitExponential(t.map((v, i) => ({t: v, y: 1000 * (1 - Math.exp(-.2 * v)) + noise(i)})));
  assert.ok(rise.ok && Math.abs(rise.k - .2) < .02 && rise.se.k > 0 && rise.se.k < .02, JSON.stringify(rise));
  assert.ok(Math.abs(rise.k - .2) < 3 * rise.se.k);
  assert.ok(Math.abs(rise.ainf - 1000) < 30 && Math.abs(rise.a0) < 30 && rise.r2 > .99);
  assert.ok(Math.abs(rise.half - Math.LN2 / rise.k) < 1e-12 && Math.abs(rise.se.half - Math.LN2 / rise.k ** 2 * rise.se.k) < 1e-12);
  assert.equal(rise.residuals.length, 18);
  assert.ok(Math.abs(rise.curve(5) - (rise.ainf + (rise.a0 - rise.ainf) * Math.exp(-rise.k * 5))) < 1e-9);
  // A straight line without a bend: k goes to the lower edge of the search; a jump between the first points — to the upper edge.
  assert.equal(samples.fitExponential(t.map(v => ({t: v, y: 10 * v}))).edge, "slow");
  assert.equal(samples.fitExponential(t.map(v => ({t: v, y: v ? 10 : 1000}))).edge, "fast");
  assert.equal(samples.fitExponential(t.slice(0, 3).map(v => ({t: v, y: v}))).ok, false);
  assert.equal(samples.fitExponential(t.map(v => ({t: v, y: 5}))).ok, false);
  assert.equal(samples.fitExponential([0, 0, 1, 1].map((v, i) => ({t: v, y: i}))).ok, false);
});

test("Linear (initial rate): slope, uncertainties as in ordinary least squares, refusals", () => {
  const exact = samples.fitLinear([0, 1, 2, 3].map(v => ({t: v, y: 5 + 2 * v})));
  assert.ok(exact.ok && Math.abs(exact.slope - 2) < 1e-12 && Math.abs(exact.intercept - 5) < 1e-12 && exact.r2 > 1 - 1e-12 && exact.se.slope < 1e-9);
  // y = 1, 3, 2, 5 at t = 0…3: slope 1.1, b0 1.1; SSE 2.7; s² 1.35; SE of slope √(1.35/5), SE of b0 √(1.35·(1/4 + 2.25/5)).
  const fit = samples.fitLinear([1, 3, 2, 5].map((y, t) => ({t, y})));
  assert.ok(Math.abs(fit.slope - 1.1) < 1e-12 && Math.abs(fit.intercept - 1.1) < 1e-12);
  assert.ok(Math.abs(fit.se.slope - Math.sqrt(1.35 / 5)) < 1e-12 && Math.abs(fit.se.intercept - Math.sqrt(1.35 * (.25 + 2.25 / 5))) < 1e-12);
  assert.ok(Math.abs(fit.r2 - (1 - 2.7 / 8.75)) < 1e-12 && fit.residuals.length === 4 && Math.abs(fit.curve(2) - 3.3) < 1e-12);
  assert.equal(samples.fitLinear([{t: 0, y: 1}, {t: 1, y: 2}]).ok, false);
  assert.equal(samples.fitLinear([{t: 1, y: 1}, {t: 1, y: 2}, {t: 1, y: 3}]).ok, false);
});

test("Extremum: rise and decay of an intermediate is found, monotonic course and noise are not", () => {
  const t = Array.from({length: 18}, (_, i) => i);
  // Intermediate A → B → C: k1 = 1, k2 = 0.3 min⁻¹; maximum at t = ln(k1/k2)/(k1 − k2) ≈ 1.7 min.
  const hump = samples.extremum(t.map(v => ({t: v, y: 1000 / .7 * (Math.exp(-.3 * v) - Math.exp(-v))})));
  assert.deepEqual(hump, {kind: "max", t: 2});
  assert.deepEqual(samples.extremum(t.map(v => ({t: v, y: (v - 9) ** 2}))), {kind: "min", t: 9});
  assert.equal(samples.extremum(t.map(v => ({t: v, y: 1000 * (1 - Math.exp(-.2 * v))}))), null);
  assert.equal(samples.extremum(t.map(v => ({t: v, y: 100 + 10 * Math.sin(v * 12.9898)}))), null);
});

test("Samples in JSON: written only for series with windows, checked on reading, unknown series are skipped", () => {
  const plans = new Map([["s1", {source: "s1", center: 100, period: 60, groups: [{code: "K-7", from: 1, to: 18}], excluded: ["133.0|4"], times: {}, dilution: {}}],
                         ["s2", {source: "s2", center: 50, period: 60, groups: [], excluded: []}]]);
  const saved = samples.serialize(plans, ["s1"]);
  assert.deepEqual(saved, [{source: "s1", center: 100, period: 60, groups: [{code: "K-7", from: 1, to: 18}], excluded: ["133.0|4"]}]);
  const back = samples.restore({samples: saved}, [{source: "s1"}]);
  assert.deepEqual(back.get("s1"), plans.get("s1"));
  // Corrections and excluding a sample from the mean are saved; old records without them are read with empty corrections.
  const own = {...plans.get("s1"), groups: [{code: "K-7", from: 1, to: 18, pooled: false}], times: {8: 2.5, 9: 3.05}, dilution: {8: 10 / 9}};
  const ownSaved = samples.serialize(new Map([["s1", own]]), ["s1"]);
  assert.deepEqual(ownSaved[0].times, {8: 2.5, 9: 3.05}); assert.equal(ownSaved[0].groups[0].pooled, false);
  assert.deepEqual(samples.restore(JSON.parse(JSON.stringify({samples: ownSaved})), [{source: "s1"}]).get("s1"), own);
  assert.equal(samples.restore({}, [{source: "s1"}]).size, 0);
  assert.equal(samples.restore({samples: saved}, [{source: "other"}]).size, 0);
  for (const broken of [{samples: {}}, {samples: [{...saved[0], period: 0}]}, {samples: [{...saved[0], groups: [{code: "", from: 1, to: 2}]}]},
                        {samples: [{...saved[0], groups: [{code: "A", from: 3, to: 2}]}]}, {samples: [{...saved[0], excluded: ["133.0"]}]},
                        {samples: [{...saved[0], times: {0: 1}}]}, {samples: [{...saved[0], times: {2: "1"}}]}, {samples: [{...saved[0], times: [1]}]},
                        {samples: [{...saved[0], dilution: {2: 0}}]}, {samples: [{...saved[0], groups: [{code: "A", from: 1, to: 2, pooled: "no"}]}]}])
    assert.throws(() => samples.restore(broken, [{source: "s1"}]), /Некорректное описание проб/);
});
