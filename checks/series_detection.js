"use strict";
// Check of automatic injection series detection on synthetic data. Invented records only.
// Run: node series_detection.js [scenario]  (≈ 1.5 min); the latest result is stored next to the script.
// Record: several channels, a series of manual injections with interval P; each injection has one or several peaks on a channel
// (own RT relative to the injection, own height by position, like kinetics), injection time scatter, gaps, pauses.
// For each scenario: how many records are detected completely (all injections in windows, one injection per window, position
// number = injection number, no windows without an injection), partially (some injections), with a wrong interval, or with no series.
const path = require("node:path");
const app = path.join(__dirname, "../app"), S = require(app + "/series.js");
const out = [];
const log = (...a) => { out.push(a.join(" ")); };
let seed = 25;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-12)) * Math.cos(2 * Math.PI * rnd());
const pick = list => list[Math.floor(rnd() * list.length)];

// Peak: Gaussian σ with a skewed tail τ (convolution with an exponential), height h, apex near c. Computed only near the peak.
function addPeak(times, y, c, h, sigma, tau) {
  const dt = times[1] - times[0], from = Math.max(0, Math.floor((c - 6 * sigma - times[0]) / dt)),
        to = Math.min(times.length - 1, Math.ceil((c + 6 * sigma + 8 * tau - times[0]) / dt));
  const k = tau ? Array.from({length: 40}, (_, u) => Math.exp(-u * tau / 10 / tau)) : null, norm = k ? k.reduce((a, b) => a + b, 0) : 1;
  const raw = [];
  for (let i = from; i <= to; i++) {
    const x = times[i];
    if (!tau) { raw.push(Math.exp(-((x - c) ** 2) / (2 * sigma * sigma))); continue; }
    let v = 0;
    for (let u = 0; u < 40; u++) v += k[u] * Math.exp(-((x - c - u * tau / 10) ** 2) / (2 * sigma * sigma));
    raw.push(v / norm);
  }
  const top = Math.max(...raw, 1e-12);
  raw.forEach((v, j) => { y[from + j] += h * v / top; });
}

// Scenario → record. o: {P, K, jitter, dt, lead, tail, omit (fraction), pauses: [[after position, pause in intervals]], channels: [...]}
// Channel: {peaks: [{rt, h, sigma, tau, trend}], noise, drift}; trend(i, K) → height factor (kinetics).
function makeRun(o) {
  const inj = [];
  let t = o.lead;
  for (let i = 1; i <= o.K; i++) {
    inj.push({i, t: t + o.jitter * gauss(), omit: false});
    const pause = (o.pauses || []).find(([after]) => after === i);
    t += o.P * (pause ? pause[1] : 1);
  }
  if (o.omit) for (const q of inj) if (q.i > 1 && q.i < o.K && rnd() < o.omit) q.omit = true;
  const end = inj.at(-1).t + o.P * o.tail, n = Math.round(end / o.dt), times = Float64Array.from({length: n}, (_, i) => i * o.dt);
  const channels = {}, truth = {};
  o.channels.forEach((ch, c) => {
    const y = new Float64Array(n), key = (100 + 14 * c).toFixed(1);
    const level = 1000 + 3000 * rnd(), slope = (ch.drift ?? 0) * (rnd() - .5), wave = (ch.drift ?? 0) * 200 * rnd();
    for (let i = 0; i < n; i++) y[i] = level + slope * times[i] + wave * Math.sin(times[i] / 400) + ch.noise * gauss();
    truth[key] = inj.map(q => q.omit ? null : ch.peaks.map(p => {
      const h = p.h * (p.trend ? p.trend(q.i, o.K) : 1), c0 = q.t + p.rt;
      if (h > 0) addPeak(times, y, c0, h, p.sigma, p.tau);
      return {apex: c0 + .7 * p.tau, h};
    }));
    channels[key] = y;
  });
  return {times, channels, inj, truth};
}

// Assessment of the result of detectBest on the channel from which the series was detected.
function judge(run, r) {
  if (r.reason) return {status: "no series"};
  const truth = run.truth[r.mass], omit = new Set(r.omit), half = r.width / 2;
  // Position number of an injection by schedule (a pause of a whole number of intervals gives empty positions).
  const place = run.inj.map(q => Math.round((q.t - run.inj[0].t) / run.P) + 1), at = new Map(place.map((pos, k) => [pos, k]));
  const nonOmitted = run.inj.filter(q => !q.omit).length;
  // Which injections have noticeable peaks in window j (a peak ≥ 30 % of the highest peak of that injection on the channel).
  const owner = [];
  for (let j = 1; j <= r.count; j++) {
    const c = r.center + r.period * (j - 1), who = new Set();
    truth.forEach((peaks, k) => {
      if (!peaks) return;
      const top = Math.max(...peaks.map(p => p.h));
      if (peaks.some(p => p.h >= .3 * top && Math.abs(p.apex - c) <= half)) who.add(place[k]);
    });
    owner.push(who);
  }
  // Number offset: position j ↔ injection j + d (d is the most frequent).
  const votes = new Map();
  owner.forEach((who, j) => { for (const i of who) votes.set(i - (j + 1), (votes.get(i - (j + 1)) || 0) + 1); });
  const d = [...votes].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
  let covered = 0, extra = 0, mixed = 0;
  owner.forEach((who, j) => {
    const i = j + 1 + d;
    if (who.has(i)) covered++;
    if (who.size > 1) mixed++;
    if (!who.size && !omit.has(j + 1) && !(at.has(i) && run.inj[at.get(i)].omit)) extra++;
  });
  const periodOk = Math.abs(r.period - run.P) <= Math.max(.5, .01 * run.P);
  const full = periodOk && covered === nonOmitted && extra === 0 && mixed === 0 && d === 0;
  const allIn = covered === nonOmitted && extra === 0 && mixed === 0 && d === 0;
  return {status: !periodOk ? (allIn ? "all in windows, interval imprecise" : "wrong interval") : full ? "complete" : covered >= .5 * nonOmitted ? "partial" : "poor",
          covered, nonOmitted, extra, mixed, d, period: r.period, count: r.count, width: r.width};
}

const scenarios = [];
const add = (name, make, note) => scenarios.push({name, make, note});
// Usual setup: a reference channel with one peak per injection; a second channel with substrate (decreasing) and product (increasing);
// a third, weak one with two small peaks.
const standard = (P, extra = {}) => ({
  P, K: extra.K ?? 20, jitter: extra.jitter ?? 1.5, dt: .3 + .5 * rnd(), lead: extra.lead ?? 30 + 60 * rnd(), tail: extra.tail ?? 1 + rnd(),
  omit: extra.omit ?? 0, pauses: extra.pauses,
  channels: extra.channels ?? [
    {noise: 20, drift: .3, peaks: [{rt: .25 * P, h: 3e4 * (.5 + rnd()), sigma: extra.sigma ?? 2.5 + rnd(), tau: extra.tau ?? 2 * rnd()}]},
    {noise: 20, drift: .3, peaks: [
      {rt: .25 * P + 4, h: 2e4, sigma: 3, tau: 2, trend: (i, K) => Math.exp(-3 * (i - 1) / K)},
      {rt: .25 * P + .3 * P, h: 1.5e4, sigma: 3, tau: 3, trend: (i, K) => 1 - Math.exp(-3 * (i - 1) / K)}]},
    {noise: 30, drift: .5, peaks: [{rt: .25 * P - 10, h: 600, sigma: 3, tau: 1}, {rt: .25 * P + 12, h: 400, sigma: 4, tau: 2}]}]
});

for (const P of [30, 45, 60, 90, 120, 150, 180, 240, 300]) add("interval " + P + " s", () => standard(P, {sigma: Math.min(2.5 + P / 60, 6), tau: P / 60}));
for (const sigma of [4, 7, 10]) add("interval 150 s, peak σ " + sigma + " s, tail 5 s", () => standard(150, {sigma, tau: 5}));
for (const jitter of [.5, 2, 3, 4, 6]) {
  add("interval 60 s, injection scatter σ " + jitter + " s", () => standard(60, {jitter}));
  add("interval 150 s, injection scatter σ " + jitter + " s", () => standard(150, {jitter, sigma: 4, tau: 2}));
}
for (const omit of [.1, .2]) {
  add("interval 60 s, ~" + 100 * omit + " % of injections missing", () => standard(60, {omit}));
  add("interval 150 s, ~" + 100 * omit + " % of injections missing", () => standard(150, {omit, sigma: 4, tau: 2}));
}
for (const K of [8, 10, 12]) add("interval 60 s, " + K + " injections", () => standard(60, {K}));
add("interval 120 s, first injection at the start of the record (5 s)", () => standard(120, {lead: 5, sigma: 4, tau: 2}));
add("interval 120 s, record ends right after the last peak", () => standard(120, {tail: .5, sigma: 4, tau: 2}));
for (const ratio of [.5, 1, 2]) {
  add("all channels with two peaks per injection (the second 0.45 interval later, height ×" + ratio + "), interval 150 s", () => ({
    ...standard(150), channels: [0, 1, 2].map(() => ({noise: 20, drift: .3, peaks: [
      {rt: 20, h: 2e4 * (.5 + rnd()), sigma: 4, tau: 2}, {rt: 20 + .45 * 150, h: 2e4 * ratio * (.5 + rnd()), sigma: 4, tau: 2}]}))}));
}
add("kinetics: on all channels the peak falls to 3 % or rises from zero, interval 120 s", () => ({
  ...standard(120), channels: [
    {noise: 20, drift: .3, peaks: [{rt: 30, h: 3e4, sigma: 4, tau: 2, trend: (i, K) => .03 + .97 * Math.exp(-3.5 * (i - 1) / (K - 1))}]},
    {noise: 20, drift: .3, peaks: [{rt: 40, h: 2e4, sigma: 4, tau: 2, trend: (i, K) => 1 - Math.exp(-3 * (i - 1) / K)}]}]}));
add("pause of 3.25 intervals after the 10th injection (two parts), interval 60 s", () => standard(60, {pauses: [[10, 4.25]]}));
add("pauses of 6.5 intervals after the 7th and 14th (three parts), interval 60 s", () => standard(60, {K: 21, pauses: [[7, 7.5], [14, 7.5]]}));
add("pause of 2 intervals (one empty position) after the 10th, interval 150 s", () => standard(150, {pauses: [[10, 2]], sigma: 4, tau: 2}));

const only = process.argv[2];
const TRIALS = 60;
log("AUTOMATIC SERIES DETECTION ON SYNTHETIC DATA · " + new Date().toISOString().slice(0, 10) + " · " + TRIALS + " records per scenario");
log("\"complete\": all injections in windows, one per window, position number = injection number by schedule, no windows without an injection;");
log("\"all in windows, interval imprecise\": the same, but the grid interval differs from the true one by more than 1 % (the grid is fitted to parts");
log("of a record with a pause that is not a whole number of intervals); \"partial\": more than half of the injections in windows (e.g. one part of a record");
log("with a pause); \"poor\": less than half; \"wrong interval\": the interval is different and injections are not one per window.");
log("");
for (const sc of scenarios) {
  if (only && !sc.name.includes(only)) continue;
  const tally = {}, examples = [];
  let widths = [];
  for (let k = 0; k < TRIALS; k++) {
    const o = sc.make(), run = makeRun(o);
    run.P = o.P;
    const r = S.detectBest(run.times, run.channels), v = judge(run, r);
    tally[v.status] = (tally[v.status] || 0) + 1;
    if (v.width) widths.push(v.width);
    if (v.status !== "complete" && examples.length < 3)
      examples.push(v.status === "no series" ? r.reason :
        "interval " + v.period.toFixed(1) + ", positions " + v.count + ", in windows " + v.covered + " of " + v.nonOmitted +
        (v.extra ? ", empty windows " + v.extra : "") + (v.mixed ? ", windows with two injections " + v.mixed : "") + (v.d ? ", number offset " + v.d : ""));
  }
  widths.sort((a, b) => a - b);
  log(sc.name + ": " + ["complete", "all in windows, interval imprecise", "partial", "poor", "wrong interval", "no series"].filter(s => tally[s]).map(s => s + " " + tally[s]).join(", ") +
      (widths.length ? " · window width " + widths[0] + "–" + widths.at(-1) + " s" : ""));
  for (const e of examples) log("   example: " + e);
}
console.log(out.join("\n"));
