"use strict";
// Tests on the synthetic example: the series example_series_S-1_S-2.CDF created by example_series.py and its true
// areas (example_series.truth.json).
// The thresholds reflect the current accuracy of the application on this example, not a promise: known weak spots are written directly into
// the tests (a product with a neighboring peak, a peak on the tail of a large peak), and their windows must carry notes.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const {openPage, examplePath} = require("./lib/harness.js");

const truth = JSON.parse(fs.readFileSync(path.join(__dirname, "example_series.truth.json"), "utf8"));
const open = (options = {}) => openPage({files: [examplePath], autoOpen: true, level: true, ...options});
const median = values => { const v = [...values].sort((a, b) => a - b); return v[Math.floor((v.length - 1) / 2)]; };

// Windows of all channels: series position, area (as in the table) and overview notes.
function windows(js) {
  return JSON.parse(js(`JSON.stringify(Object.keys(run.channels).flatMap(k => { mass = k; return reviewEntries().map(e => {
    const s = run.channels[k], m = PeakTools.integrate(run.seconds, s, e.p.start, e.p.end, PeakTools.peakBase(run.seconds, s, e.p));
    return {mass: k, position: SampleTools.positionOf(samplePlan(), run.seconds, e.p), area: m.area, origin: e.p.origin, review: e.p.review,
      flagged: e.attention || !!e.a.base?.disputed || !!(e.a.second || e.a.beyond), disputed: !!e.a.base?.disputed,
      lean: e.a.base?.lean ?? null, cause: e.a.base?.cause ?? null,
      skimArea: SeriesTools.baseDispute(run.seconds, s, e.p.start, e.p.end, e.p.base).areas.skim}; }); }))`));
}
// Area error relative to the truth, %: for a blank (true area 0), in percent of the largest area of the species on the channel.
function errorOf(w) {
  const peaks = truth.channels[w.mass].peaks.filter(p => !p.interference), t = peaks.find(p => p.position === w.position);
  assert.ok(t, w.mass + " " + w.position);
  return t.area > 0 ? (w.area / t.area - 1) * 100 : w.area / Math.max(...peaks.map(p => p.area)) * 100;
}

test("Example: the CDF file is read and the truth refers to it", async () => {
  assert.equal(path.basename(examplePath), truth.file);
  const {js} = await open({autoOpen: false});
  const run = JSON.parse(js(`JSON.stringify({n: run.seconds.length, step: run.seconds[1] - run.seconds[0], keys: Object.keys(run.channels),
    unit: run.unit, polarity: run.polarity, name: run.name})`));
  assert.deepEqual(run, {n: 1981, step: 1, keys: ["130.0", "144.0", "158.0", "172.0", "186.0"], unit: "Total Counts",
    polarity: "Positive Polarity", name: truth.file});
  assert.deepEqual(truth.omit, [15]);
});

test("Example: series, samples and reference channel are detected on opening", async () => {
  const {el, js} = await open();
  const plan = JSON.parse(js("JSON.stringify(samplePlan())"));
  assert.ok(Math.abs(plan.period - truth.period) < .05, String(plan.period));
  assert.deepEqual(plan.groups, [{code: "S-1", from: 1, to: 14}, {code: "S-2", from: 16, to: 29}]);
  assert.equal(el("omit").value, "15");
  // The reference channel is the strongest (internal standard); the first window is at the first injection.
  assert.equal(js(`rtReference(run, "144.0")`), "130.0");
  const first = truth.positions[0].injection;
  assert.ok(plan.center > first + 15 && plan.center < first + 45, String(plan.center));
  assert.equal(js("peaks.length"), 28 * 5);
  assert.equal(js("peaks.filter(p => p.review === 'draft').length"), 28 * 5);
  assert.match(el("batchInfo").textContent, /^Серия обработана автоматически при открытии\. Окон 140 на каналах 130, 144, 158, 172, 186\./);
});

test("Example: areas of automatic processing versus true areas, large errors only in windows with notes", async () => {
  const {js} = await open();
  const list = windows(js).map(w => ({...w, error: errorOf(w), skim: errorOf({...w, area: w.skimArea})}));
  const on = key => list.filter(w => w.mass === key);
  const abs = ws => ws.map(w => Math.abs(w.error));
  // Clean strong channels: standard and substrate better than 1 %.
  assert.ok(Math.max(...abs(on("130.0"))) < .5 && Math.max(...abs(on("144.0"))) < 1);
  // Product: the blank (zero point) is almost empty; the other windows are about 1 % (median); the channel has a neighboring peak 20 s later.
  const product = on("158.0"), blanks = product.filter(w => [1, 16].includes(w.position));
  assert.equal(blanks.length, 2);
  for (const w of blanks) assert.ok(Math.abs(w.error) < 1, JSON.stringify(w));
  const rest = product.filter(w => !blanks.includes(w));
  assert.ok(median(abs(rest)) < 3 && Math.max(...abs(rest)) < 10, String(median(abs(rest))));
  // Weak channel (signal-to-noise ~3–40): median error of a few percent.
  assert.ok(median(abs(on("172.0"))) < 3);
  // Small peak on the tail of a large peak of the previous injection. Windows with refined limits: the background level runs under
  // the tail and overestimates the area by 17–25 %, the straight line through the limits underestimates it by 15–25 %. The overview shows this: "Disputed baseline"
  // with the hint "skim along neighbor's tail" (area with the skim −5…−23 %). The other windows remained wide and carry notes (below).
  const rider = on("186.0").filter(w => w.origin === "proposal");
  assert.ok(rider.length >= 10, String(rider.length));
  for (const w of rider) {
    if (Math.abs(w.error) < 5) continue;   // window with limits on the background (without the neighbor's tail)
    assert.ok(w.disputed && w.lean === "skim" && w.cause === "rider", JSON.stringify(w));
    assert.ok(w.error > 0 && w.error < 30 && w.skim < 0 && w.skim > -30, JSON.stringify(w));
  }
  const tailed = rider.filter(w => w.disputed);
  assert.ok(tailed.length >= 10 && median(tailed.map(w => Math.abs(w.skim))) < median(tailed.map(w => w.error)), String(tailed.length));
  // Key property: no window with an error above 20 % without an overview note.
  const silent = list.filter(w => Math.abs(w.error) > 20 && !w.flagged);
  assert.deepEqual(silent, []);
  assert.ok(list.filter(w => Math.abs(w.error) > 20).length > 0);   // the example really contains difficult windows
});

test("Example: kinetics, rate constant of substrate and product, mean over replicates", async () => {
  const {el, js} = await open();
  el("openKinetics").click();
  const fitsOf = key => { js(`mass = "${key}"; render()`); return JSON.parse(js("JSON.stringify(kineticResults(samplePlan(), kineticPoints(samplePlan())).map(r => r.fit))")); };
  const summary = () => el("kineticRows").children.at(-1).children[2].textContent;
  // Substrate: decay to a plateau, k = 0.2 min⁻¹ in both replicates (deviation below 3 standard errors or 0.01).
  for (const fit of fitsOf("144.0")) {
    assert.ok(fit.ok && !fit.edge && fit.r2 > .999 && fit.a0 > fit.ainf, JSON.stringify(fit));
    assert.ok(Math.abs(fit.k - truth.k_per_min) < Math.max(3 * fit.se.k, .01), JSON.stringify(fit));
  }
  assert.match(summary(), /^k = 0,(19|20)\d ± 0,0\d+ мин⁻¹, .* n = 2\. Разброс согласуется с погрешностями подгонки/);
  // Product: accumulation to a plateau; k is 3–4 % too low.
  for (const fit of fitsOf("158.0")) assert.ok(fit.ok && !fit.edge && fit.ainf > fit.a0 && Math.abs(fit.k - truth.k_per_min) < .02, JSON.stringify(fit));
  // The internal standard is constant: the exponential explains nothing.
  for (const fit of fitsOf("130.0")) assert.ok(fit.r2 < .5, JSON.stringify(fit));
});

test("Example: annotation JSON and CSV, saving and restoring the same windows", async () => {
  const {el, js, state} = await open();
  const before = js("JSON.stringify(peaks.map(p => [p.mass, p.start, p.end, p.origin, p.review, p.base?.mode]))");
  el("save").click(); const saved = await state.blob.text();
  const data = JSON.parse(saved);
  assert.equal(data.format, "ChromatoLab/manual-peaks"); assert.equal(data.version, 2); assert.equal(data.peaks.length, 140);
  el("csv").click(); const csv = (await state.blob.text()).replace(/^﻿/, "").trim().split(/\r?\n/);
  assert.equal(csv.length, 141);
  assert.ok(csv.slice(1).every(row => row.includes("level-dropline/signed-trapezoid/v1")));
  const other = await open({autoOpen: false});
  await other.el("file").onchange({target: {files: [new File([saved], "example.json")], value: ""}});
  assert.equal(other.js("JSON.stringify(peaks.map(p => [p.mass, p.start, p.end, p.origin, p.review, p.base?.mode]))"), before);
});
