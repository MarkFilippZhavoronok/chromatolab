"use strict";
// Window diagnostics (series.js) and optional markup fields on synthetic data with a known answer.
const assert = require("node:assert/strict");
const test = require("node:test");
const tools = require("../app/peaks.js");
const series = require("../app/series.js");

const seconds = Array.from({length: 121}, (_, i) => i);
const gauss = (t, c, s, h) => h * Math.exp(-((t - c) ** 2) / (2 * s * s));
// Gaussian σ = 3 s on a sloped background 100 + 0.5 t, no noise.
const clean = seconds.map(t => 100 + .5 * t + gauss(t, 60, 3, 1000));

test("Boundaries on the background: no remarks, widening barely changes the area", () => {
  const a = series.assess(seconds, clean, 40, 80);
  assert.deepEqual(a.flags, []);
  assert.ok(a.sensitivity < .01, String(a.sensitivity));
  // Analytical Gaussian area h·σ·√(2π); the baseline follows the background, so the match is almost exact.
  assert.ok(Math.abs(a.area - 1000 * 3 * Math.sqrt(2 * Math.PI)) < .5, String(a.area));
});

test("Second maximum in the window: shoulder beyond the valley on the tail; single noisy peak and background step — no remark", () => {
  // Deterministic «noise» ±3 (σ of differences about 2.5) — the rise threshold is set by 0.5 % of the height, not by noise.
  const noise = t => 3 * Math.sin(t * 2.7) * Math.cos(t * 1.3);
  const lone = seconds.map(t => 100 + gauss(t, 50, 3, 1000) + noise(t));
  assert.equal(series.secondary(seconds, lone, 30, 80, 100), null);
  // Shoulder 12 s later, a fifth of the height (like a real shoulder after a peak): valley about 11 % of the height, a boundary in it removes about 20 % of the area.
  const bump = seconds.map(t => 100 + gauss(t, 50, 3, 1000) + gauss(t, 62, 3, 200) + noise(t));
  const s = series.secondary(seconds, bump, 30, 80, 100);
  assert.equal(s.side, 1);
  assert.ok(Math.abs(seconds[s.top] - 62) <= 1 && seconds[s.valley] > 52 && seconds[s.valley] < 60, JSON.stringify(s));
  assert.ok(s.change < -12 && s.change > -25, String(s.change));
  // The same shoulder before the apex; straight-line baseline (level not set).
  const before = seconds.map(t => 100 + gauss(t, 62, 3, 1000) + gauss(t, 50, 3, 200));
  assert.equal(series.secondary(seconds, before, 35, 85).side, -1);
  // A small shoulder (2 % of the height) changes the area less than SENSITIVE: no remark.
  const small = seconds.map(t => 100 + gauss(t, 50, 3, 1000) + gauss(t, 62, 3, 20));
  assert.equal(series.secondary(seconds, small, 30, 80, 100), null);
  assert.equal(series.flagText.second, "второй максимум в окне");
  // A shoulder 12 s later overlaps strongly (valley about 13 % of the height and 2/3 of the shoulder); a small background bump — no.
  assert.equal(s.overlap, true);
  const far = seconds.map(t => 100 + gauss(t, 50, 3, 1000) + gauss(t, 72, 3, 200));
  assert.equal(series.secondary(seconds, far, 30, 85, 100).overlap, false);
});

test("Second maximum beyond the boundary: strongly overlapping shoulder right after the valley — yes; separated and larger neighbour — no", () => {
  // The window ends in the valley (55 s) between the 50 s peak and the 60 s shoulder of 45 % height: valley about 36 % of the height.
  const pair = seconds.map(t => 100 + gauss(t, 50, 3, 1000) + gauss(t, 60, 3, 450));
  const b = series.beyond(seconds, pair, 30, 55, 100);
  assert.equal(b.side, 1); assert.equal(b.overlap, true);
  assert.ok(Math.abs(seconds[b.top] - 60) <= 1 && seconds[b.stop] > 66 && seconds[b.stop] <= 80, JSON.stringify(b));
  assert.ok(b.change > 30 && b.change < 60, String(b.change));
  // The same shoulder before the peak, straight-line baseline.
  const mirror = seconds.map(t => 100 + gauss(t, 60, 3, 1000) + gauss(t, 50, 3, 450));
  assert.equal(series.beyond(seconds, mirror, 55, 85).side, -1);
  // Including a separated shoulder (signal between them at background) or a neighbouring peak higher than the main one is not proposed.
  const apart = seconds.map(t => 100 + gauss(t, 50, 3, 1000) + gauss(t, 72, 3, 300));
  assert.equal(series.beyond(seconds, apart, 30, 62, 100), null);
  const bigger = seconds.map(t => 100 + gauss(t, 50, 3, 1000) + gauss(t, 60, 3, 2000));
  assert.equal(series.beyond(seconds, bigger, 30, 54, 100), null);
  // A window ending at the background is not touched.
  assert.equal(series.beyond(seconds, seconds.map(t => 100 + gauss(t, 50, 3, 1000)), 30, 80, 100), null);
  assert.equal(series.flagText.beyond, "второй максимум за границей");
});

test("Boundary on a slope, apex at the boundary, negative area, no height", () => {
  assert.ok(series.assess(seconds, clean, 40, 64).flags.includes("sensitive"));
  assert.ok(series.assess(seconds, clean, 40, 61).flags.includes("edge"));
  const dip = seconds.map(t => 100 - gauss(t, 60, 3, 400));
  const negative = series.assess(seconds, dip, 40, 80);
  assert.deepEqual(negative.flags, ["flat", "negative"]);
  assert.equal(negative.sensitivity, null);
  // Widening beyond the series is not done, but the other side is taken into account.
  const atStart = series.assess(seconds, clean, 0, 80);
  assert.ok(atStart.sensitivity !== null);
});

test("A proposal keeps the original window, becomes stale on change and evaluates the new boundaries", () => {
  // The template window captures the rise of the next peak on the right.
  const signal = seconds.map(t => 100 + gauss(t, 50, 3, 1000) + gauss(t, 78, 3, 600));
  const c = series.propose(seconds, signal, 35, 72);
  assert.deepEqual(c.window, [35, 72]);
  // On the left the background is flat, the boundary may reach the window edge. On the right — a valley before the neighbouring peak.
  assert.ok(c.start >= 35 && c.start < 45 && c.end > 55 && c.end < 68, JSON.stringify(c));
  assert.ok(Math.abs(c.area / (1000 * 3 * Math.sqrt(2 * Math.PI)) - 1) < .001, String(c.area));
  assert.ok(c.change > 0, "the baseline no longer cuts the peak, the area grows");
  assert.ok(series.confident(c));
  assert.ok(series.fresh(c, {start: 35, end: 72}));
  assert.ok(!series.fresh(c, {start: 35, end: 73}));
  const flat = series.propose(seconds, seconds.map(() => 100), 35, 72);
  assert.equal(flat.code, "weak");
  assert.ok(!series.confident(flat));
});

test("Attention: checked windows do not alert, a proposal refusal and remarks do", () => {
  const ok = {flags: []}, bad = {flags: ["sensitive"]};
  const draft = {review: "draft"};
  assert.equal(series.attention(draft, ok, null), false);
  assert.equal(series.attention(draft, bad, null), true);
  assert.equal(series.attention({review: "checked"}, bad, {code: "weak"}), false);
  assert.equal(series.attention({review: "background"}, bad, null), false);
  assert.equal(series.attention(draft, ok, {code: "multi"}), true);
  // A fresh confident proposal matters more than remarks on the old template window.
  assert.equal(series.attention(draft, bad, {start: 1, end: 5, flags: []}), false);
  assert.equal(series.attention(draft, ok, {start: 1, end: 5, flags: ["edge"]}), true);
  // «Границы уже совпадают» (boundaries already match) is not a reason; remarks on the current boundaries decide.
  assert.equal(series.attention(draft, ok, {code: "same"}), false);
  assert.equal(series.attention(draft, bad, {code: "same"}), true);
  assert.deepEqual(series.notes(bad, {code: "weak"}), ["граница на склоне", "без предложения: сигнал на уровне шума"]);
  assert.deepEqual(series.notes(ok, {code: "same"}), []);
});

test("Boundary origin is kept in JSON v2, unknown is rejected, the template records it", () => {
  const run = {source: "c".repeat(64), name: "s.CDF", unit: "Counts", seconds, channels: {"147.0": clean}};
  const peak = {id: 1, source: run.source, mass: "147.0", start: 40, end: 80, label: "", review: "draft", origin: "proposal"};
  assert.equal(tools.restore(JSON.parse(JSON.stringify(tools.project([peak], [run]))), [run])[0].origin, "proposal");
  assert.throws(() => tools.restore(tools.project([{...peak, origin: "магия"}], [run]), [run]), /происхождение/);
  const plan = tools.planWindows(run, [], {center: 30, period: 30, count: 3, width: 20, masses: ["147.0"], omit: ""});
  assert.ok(plan.entries.every(e => e.origin === "template"));
  const plain = tools.csv([peak], [run]).split("\r\n");
  assert.equal(plain[0].split(";").length, 17);
  const annotated = tools.csv([peak, {...peak, id: 2, origin: undefined}], [run], (p, r) => {
    const a = series.assess(r.seconds, r.channels[p.mass], p.start, p.end);
    return {sensitivity: a.sensitivity, notes: series.notes(a, null).join("; ")};
  }).split("\r\n");
  assert.equal(annotated[0].split(";").length, 20);
  assert.match(annotated[1], /"Предложение алгоритма";"0";""$/);
  assert.match(annotated[2], /"Не записано"/);
});

test("Proposal reason codes are stable for different refusals", () => {
  const x = Array.from({length: 41}, (_, i) => i);
  const code = f => tools.proposeBounds(x, x.map((_, i) => 10 + i + f(i)), 0, 40).code;
  const bump = (i, c) => Math.max(0, 8 - Math.abs(i - c)) * 5;
  assert.equal(code(() => 0), "weak");
  assert.equal(code(i => bump(i, 12) + bump(i, 29)), "multi");
  // A narrow peak inside the outer 15 % of a wide window: median background is not distorted, apex near the edge.
  const wide = Array.from({length: 101}, (_, i) => i);
  assert.equal(tools.proposeBounds(wide, wide.map(i => 10 + ({11: 100, 12: 200, 13: 100}[i] ?? 0)), 0, 100).code, "edge");
  assert.equal(tools.proposeBounds([0, 1, 2], [0, 1, 0], 0, 2).code, "short");
  assert.equal(tools.proposeBounds(x, x.map((_, i) => 10 + i + bump(i, 20)), 0, 40).code, undefined);
  // A single one-scan spike is not a peak.
  assert.equal(code(i => (i === 20 ? 100 : 0)), "narrow");
  // Search parameters are passed from the series overview; each code has a text for remarks.
  const aimed = series.propose(x, x.map((_, i) => 10 + i + bump(i, 20)), 0, 40, {expected: 100, tolerance: 3});
  assert.equal(aimed.code, "rt");
  for (const k of ["short", "weak", "edge", "open", "narrow", "multi", "same", "rt"]) assert.ok(series.candidateText[k], k);
});

test("RT check: manual injection shift cancels out, an outlying window is flagged", () => {
  const t = Array.from({length: 700}, (_, i) => i);
  const jitter = [0, 4, -3, 5, -5, 2, -1, 3];                 // manual injection shift, s
  const centers = jitter.map((j, k) => 40 + 80 * k + j);
  const ref = t.map(x => 100 + centers.reduce((s, c) => s + gauss(x, c, 3, 1000), 0));
  // The channel compound elutes 5 s after the reference, in window 6 — 20 s later (another signal).
  const shifted = centers.map((c, k) => c + (k === 6 ? 20 : 5));
  const own = t.map(x => 50 + shifted.reduce((s, c) => s + gauss(x, c, 3, 300), 0));
  const windows = centers.map((_, k) => ({id: k + 1, start: 40 + 80 * k - 30, end: 40 + 80 * k + 34}));
  const check = series.rtCheck(t, own, ref, windows);
  assert.equal(check.center, 5);
  assert.equal(check.tolerance, series.RT_MIN_TOLERANCE);
  assert.equal(check.deviations.get(7), 15);
  assert.deepEqual([...check.deviations].filter(([, d]) => Math.abs(d) > check.tolerance).map(([id]) => id), [7]);
  // Without a reference the manual shift does not cancel: deviations from the window centre repeat it.
  // Centre of window k — 42 + 80k, apex — 45 + 80k + injection shift.
  const alone = series.rtCheck(t, own, null, windows);
  assert.deepEqual([...alone.offsets.values()], [3, 7, 0, 8, -2, 5, 17, 6]);
  assert.ok(alone.tolerance > check.tolerance);
  assert.equal(series.rtCheck(t, own, ref, windows.slice(0, 4)), null);
  assert.equal(series.referenceChannel({"133.0": ref, "147.0": own}), "133.0");
  // The RT flag keeps the window in attention even with a confident proposal and is cleared by checking.
  const flagged = {flags: ["rt"]};
  assert.equal(series.attention({review: "draft"}, flagged, {start: 1, end: 5, flags: []}), true);
  assert.equal(series.attention({review: "checked"}, flagged, null), false);
});

test("Automatic series detection: step, first position, gaps and channel choice without a false half step", () => {
  // 30 injections 60 s apart with manual scatter ±3 s, positions 10 and 11 skipped; tailing peak σ = 3.5 s.
  const t = Array.from({length: 2000}, (_, i) => i), jitter = k => 3 * Math.sin(k * 1.7);
  const injections = Array.from({length: 30}, (_, k) => k).filter(k => k !== 9 && k !== 10).map(k => 100 + 60 * k + jitter(k));
  const tail = (x, c) => x < c ? gauss(x, c, 3.5, 1) : Math.exp(-((x - c) ** 2) / (2 * 3.5 * 3.5)) * .7 + .3 * Math.exp(-(x - c) / 6);
  const noise = i => 20 * Math.sin(i * 12.9898) * Math.sin(i * 78.233);
  const main = t.map((x, i) => 500 + noise(i) + injections.reduce((a, c) => a + 1e5 * tail(x, c), 0));
  const r = series.detectSeries(t, main);
  assert.ok(Math.abs(r.period - 60) < .3, r.period);
  assert.equal(r.count, 30);
  assert.deepEqual(r.omit, [10, 11]);
  assert.equal(series.omitText(r.omit), "10–11");
  assert.equal(series.omitText([2, 5, 6, 7, 9]), "2, 5–7, 9");
  assert.ok(Math.abs(r.center - r.shift - 100) < 3, r.center);   // centre of the first window = apex + shift towards the tail
  assert.ok(r.shift > 0 && r.width >= 30 && r.width <= 50 && r.width < r.period, r.width);
  assert.ok(r.jitter.max < 4);
  // A channel with two compounds per injection gives a false 30 s step and more apexes, but the main channel is chosen.
  const doubled = t.map((x, i) => 500 + noise(i + 7) + injections.reduce((a, c) => a + 3e5 * (gauss(x, c, 3, 1) + gauss(x, c + 30, 3, 1)), 0));
  assert.ok(Math.abs(series.detectSeries(t, doubled).period - 30) < 1);
  const best = series.detectBest(t, {"133.0": main, "199.0": doubled, "111.0": t.map((x, i) => 500 + noise(i + 3))});
  assert.equal(best.mass, "133.0");
  assert.ok(series.detectSeries(t, t.map((x, i) => 500 + noise(i))).reason);
});

test("Template edge on a neighbouring peak: moved into the valley before a foreign peak, for a blank — to the background before the rise", () => {
  const t = Array.from({length: 400}, (_, i) => i / 2), noise = i => 15 * Math.sin(i * 12.9898) * Math.sin(i * 78.233);
  const make = (own, foreign, at = 125, tail = 0) => t.map((x, i) => 1000 + noise(i) + own * gauss(x, 100, 3, 1) + foreign * gauss(x, at, 3, 1) +
    (tail ? tail * Math.exp(-Math.max(0, x - 80) / 6) * (x >= 80) : 0));
  const scan = x => tools.nearestScan(t, x), clip = (y, a = 85, b = 122, e = 100) => series.clipFront(t, y, scan(a), scan(b), scan(e));
  // Own peak and a large foreign one 25 s later: the right edge on the neighbour's front moves into the valley (≈ 112 s).
  let r = clip(make(1000, 8000));
  assert.deepEqual(r.moved, [1]); assert.ok(t[r.end] >= 109 && t[r.end] <= 114 && r.start === scan(85), JSON.stringify(r));
  // Expected time shifted by 2.5 s: the own apex is searched nearby, the result is the same.
  assert.equal(clip(make(1000, 8000), 85, 122, 97.5).end, r.end);
  // Tail of a large peak on the left (peak 20 s before the own one): the left edge moves into the valley on the tail.
  r = clip(make(1000, 0, 125, 6000));
  assert.deepEqual(r.moved, [-1]); assert.ok(t[r.start] > 85 && t[r.start] < 97 && r.end === scan(122), JSON.stringify(r));
  // Blank (no own peak), front of the same neighbour: the edge is where the signal before the rise is still at background (≈ 114 s).
  r = clip(make(0, 8000));
  assert.deepEqual(r.moved, [1]); assert.ok(t[r.end] >= 112 && t[r.end] <= 117, JSON.stringify(r));
  // Without a neighbour, with a peak merged into the neighbour's front, and for a blank with a foreign peak inside the window (it may be its own with a time
  // shift) the edge is not touched.
  for (const y of [make(1000, 0), make(1000, 8000, 108), make(0, 3000, 112)]) assert.deepEqual(clip(y).moved, []);
  // A smaller shoulder inside the window, the signal beyond the edge does not grow: whether to count it together is the user's decision.
  assert.deepEqual(clip(make(1000, 400, 113), 85, 125).moved, []);
});

test("Second pass over the series: peak at the expected time, narrow boundaries following the pattern, reference channel — series channel", () => {
  // 20 injections 60 s apart with manual scatter; reference channel — a large peak at the moment of injection.
  const t = Array.from({length: 1400}, (_, i) => i), jitter = k => 3 * Math.sin(k * 1.7);
  const noise = i => 20 * Math.sin(i * 12.9898) * Math.sin(i * 78.233);
  const inj = Array.from({length: 20}, (_, k) => 100 + 60 * k + jitter(k));
  const ref = t.map((x, i) => 500 + noise(i) + inj.reduce((a, c) => a + 1e5 * gauss(x, c, 3, 1), 0));
  // The channel compound elutes 5 s after injection at positions 1–17. At positions 15–17, 25 s after injection —
  // a foreign signal twice as high; at positions 18–20 the compound is absent.
  const analyte = t.map((x, i) => 500 + noise(i + 5) +
    inj.reduce((a, c, k) => a + (k < 17 ? 3000 * gauss(x, c + 5, 3, 1) : 0) + (k >= 14 && k < 17 ? 6000 * gauss(x, c + 25, 3, 1) : 0), 0));
  const windows = inj.map((_, k) => ({id: k + 1, start: 100 + 60 * k - 16, end: 100 + 60 * k + 34}));
  for (const base of [undefined, {mode: "level"}]) {
    const rt = series.rtCheck(t, analyte, ref, windows);
    const first = windows.map(w => {
      const c = series.propose(t, analyte, w.start, w.end, {}, base), d = rt.deviations.get(w.id);
      const accepted = series.confident(c) && !(d !== undefined && Math.abs(d) > rt.tolerance);
      return {id: w.id, window: [w.start, w.end], start: accepted ? c.start : w.start, end: accepted ? c.end : w.end, accepted};
    });
    assert.deepEqual(first.filter(w => !w.accepted).map(w => w.id), [15, 16, 17, 18, 19, 20]);
    const {shape, result} = series.seriesPass(t, analyte, ref, first, 60, base);
    assert.ok(Math.abs(shape.lag - 5) <= 1 && shape.tolerance === series.RT_MIN_TOLERANCE && shape.count === 14, JSON.stringify(shape));
    // At position 17 the foreign signal right at the window edge spoils the preliminary edge background, and the proposal at the expected
    // time cuts the peak (−7…+5 s). With a straight-line baseline it gets «граница на склоне» (boundary on a slope), and the window stays a series window;
    // with the background level there are no remarks, but the boundaries are already 60 % of the usual series width — so they are set following the series pattern.
    assert.deepEqual([...result.keys()], base ? [15, 16, 17, 18, 19, 20] : [15, 16, 18, 19, 20]);
    if (base) {
      const r = result.get(17), c = inj[16] + 5;
      assert.equal(r.how, "template"); assert.equal(r.code, "shape");
      assert.ok(t[r.start] < c - 7 && t[r.end] > c + 6, JSON.stringify(r));
      // The series pattern would capture the front of the foreign signal (+20 s): the right edge is moved into the valley between the peaks.
      assert.deepEqual(r.clipped, [1]); assert.ok(t[r.end] >= c + 8 && t[r.end] <= c + 12, JSON.stringify(r));
    }
    for (const id of [15, 16]) {
      // Confident proposal at the expected time: the compound peak is outlined, the foreign signal is cut off at the valley.
      const r = result.get(id), c = inj[id - 1] + 5;
      assert.equal(r.how, "proposal");
      assert.ok(t[r.start] >= c - 15 && t[r.start] < c - 6 && t[r.end] > c + 6 && t[r.end] <= c + 16, JSON.stringify(r));
    }
    for (const id of [18, 19, 20]) {
      // No compound: narrow boundaries following the series pattern around the expected apex instead of a 50 s window.
      const r = result.get(id), c = inj[id - 1] + 5;
      assert.equal(r.how, "template"); assert.equal(r.code, "weak");
      assert.ok(t[r.start] < c && c < t[r.end] && t[r.end] - t[r.start] >= 10 && t[r.end] - t[r.start] <= 30, JSON.stringify(r));
    }
    // Without a reference channel or with few accepted windows there is no second pass.
    assert.equal(series.seriesPass(t, analyte, null, first, 60, base).result.size, 0);
    assert.equal(series.seriesPass(t, analyte, ref, first.map(w => ({...w, accepted: w.id <= 4})), 60, base).shape, null);
  }
  // Reference channel «авто» — the series channel, even if another channel has a larger range (a single spike).
  const spike = t.map((x, i) => 500 + noise(i + 9) + 1e6 * gauss(x, 700, 2, 1));
  assert.equal(series.referenceChannel({"133.0": ref, "111.0": analyte, "300.0": spike}), "300.0");
  assert.equal(series.seriesReference(t, {"133.0": ref, "111.0": analyte, "300.0": spike}), "133.0");
  assert.equal(series.seriesReference(t, {"300.0": spike}), "300.0");
});

test("Individual injections: significant peaks in the whole recording without a series, boundaries and areas, empty channel", () => {
  // 10 min HPLC recording, scan 0.5 s: three resolved peaks of different height (one tailing), a shoulder too small,
  // a peak below 10 noise units and a slow baseline drift. We expect exactly three peaks with area close to the true one.
  const t = Array.from({length: 1201}, (_, i) => i * .5), noise = i => 20 * Math.sin(i * 12.9898) * Math.sin(i * 78.233);
  const truth = [[120, 3, 1e5], [250, 4, 2e4], [400, 5, 3e3]];
  const tailed = (x, c, s) => x < c ? gauss(x, c, s, 1) : .7 * gauss(x, c, s, 1) + .3 * Math.exp(-(x - c) / (2 * s));
  const signal = t.map((x, i) => 1000 + .4 * x + 50 * Math.sin(x / 200) + noise(i) +
    truth.reduce((a, [c, s, h], k) => a + h * (k === 1 ? tailed(x, c, s) : gauss(x, c, s, 1)), 0) + 60 * gauss(x, 520, 3, 1));
  const r = series.findPeaks(t, signal);
  assert.equal(r.peaks.length, 3, JSON.stringify(r.peaks.map(p => t[p.apex])));
  r.peaks.forEach((p, k) => {
    const [c, s, h] = truth[k];
    assert.ok(Math.abs(t[p.apex] - c) <= 2, t[p.apex]);
    assert.ok(t[p.start] < c - 2 * s && t[p.end] > c + 2 * s, [t[p.start], t[p.end]]);
    if (k !== 1) {   // Gaussian area without tail: h·σ·√(2π)
      const area = tools.integrate(t, signal, p.start, p.end).area;
      assert.ok(Math.abs(area / (h * s * Math.sqrt(2 * Math.PI)) - 1) < .04, k + ": " + area);
    }
    assert.ok(p.snr > 10 && p.window[0] <= p.start && p.end <= p.window[1]);
  });
  assert.ok(r.peaks.every((p, k) => k === 0 || r.peaks[k - 1].end <= p.start));
  // Threshold as a fraction of the highest peak and the number of peaks.
  assert.equal(series.findPeaks(t, signal, {minFraction: .1}).peaks.length, 2);
  assert.equal(series.findPeaks(t, signal, {maxPeaks: 1}).peaks.length, 1);
  assert.equal(series.findPeaks(t, signal, {snr: 3, minFraction: 0}).peaks.length, 4);   // without the fraction and at 3 noise units the small peak at 520 s is visible too
  // A channel without peaks and a short recording.
  assert.match(series.findPeaks(t, t.map((x, i) => 1000 + noise(i))).reason, /нет пиков выше 10 шумов/);
  assert.match(series.findPeaks(t.slice(0, 20), signal.slice(0, 20)).reason, /короткая/);
  // Two close peaks with a valley: the windows meet in the valley and do not overlap.
  const pair = t.map((x, i) => 1000 + noise(i) + 5e4 * gauss(x, 200, 3, 1) + 3e4 * gauss(x, 214, 3, 1));
  const two = series.findPeaks(t, pair).peaks;
  assert.equal(two.length, 2);
  assert.ok(two[0].end <= two[1].start && t[two[0].end] > 203 && t[two[1].start] < 211, [t[two[0].end], t[two[1].start]]);
});

test("Series criterion: an HPLC recording with several peaks and a short series are not taken for an injection series", () => {
  const t = Array.from({length: 2400}, (_, i) => i * .5), noise = i => 20 * Math.sin(i * 12.9898) * Math.sin(i * 78.233);
  // Four peaks at an almost equal step (this used to give a «series» of 4 positions) and seven injections 60 s apart.
  const lc = t.map((x, i) => 1000 + noise(i) + [200, 380, 555, 740].reduce((a, c) => a + 4e4 * gauss(x, c, 4, 1), 0));
  const seven = t.map((x, i) => 1000 + noise(i) + Array.from({length: 7}, (_, k) => 100 + 60 * k).reduce((a, c) => a + 4e4 * gauss(x, c, 3, 1), 0));
  for (const signal of [lc, seven]) {
    const best = series.detectBest(t, {"150.0": signal});
    assert.ok(best.reason && best.single, JSON.stringify(best).slice(0, 120));
    assert.match(best.reason, /не меньше 8 пиков через равный шаг/);
  }
  // Eight injections are already a series; the criterion separately.
  const eight = t.map((x, i) => 1000 + noise(i) + Array.from({length: 8}, (_, k) => 100 + 60 * k).reduce((a, c) => a + 4e4 * gauss(x, c, 3, 1), 0));
  const best = series.detectBest(t, {"150.0": eight});
  assert.equal(best.count, 8); assert.equal(best.found, 8);
  assert.equal(series.credible({found: 8, count: 10, period: 60, jitter: {median: 1}}), true);
  assert.equal(series.credible({found: 8, count: 11, period: 60, jitter: {median: 1}}), false);   // peak in fewer than 80 % of positions
  assert.equal(series.credible({found: 31, count: 40, period: 60, jitter: {median: 1.2}}), true);  // long series: 70 % of positions
  assert.equal(series.credible({found: 15, count: 20, period: 60, jitter: {median: 1.2}}), false); // fewer than 16 found — 80 %
  assert.equal(series.credible({found: 20, count: 20, period: 60, jitter: {median: 4.5}}), true);
  assert.equal(series.credible({found: 20, count: 20, period: 60, jitter: {median: 5.2}}), false); // more than 5 s
  assert.equal(series.credible({found: 20, count: 20, period: 40, jitter: {median: 3.5}}), false); // more than 8 % of the step
  assert.equal(series.credible({found: 20, count: 20, period: 60, jitter: {median: 1}, chance: -3}), false); // the grid could have formed by chance
  assert.equal(series.credible({found: 20, count: 20, period: 60, jitter: {median: 1}, chance: -6, scanned: true}), false);
});

test("Matching peaks between files: groups by channel and retention time, a file not twice in a group", () => {
  const item = (file, mass, rt) => ({file, mass, rt});
  const items = [item("a", "150.0", 100), item("b", "150.0", 103), item("c", "150.0", 98), item("a", "150.0", 104),   // «a» has a second peak nearby
                 item("a", "150.0", 300), item("c", "150.0", 305), item("b", "180.0", 200), item("a", "180.0", 201)];
  const groups = series.matchPeaks(items, 6);
  assert.deepEqual(groups.map(g => [g.mass, g.rt, [...g.members.keys()].sort().join("")]),
    [["150.0", 100, "abc"], ["150.0", 104, "a"], ["150.0", 302.5, "ac"], ["180.0", 200.5, "ab"]]);
  // A narrow tolerance separates peaks of one compound with RT scatter.
  assert.equal(series.matchPeaks(items, .5).filter(g => g.mass === "150.0").length, 6);
  assert.deepEqual(series.matchPeaks([], 6), []);
});

test("Baseline questionable: flat background — no; drift — straight line; cut tail and valley — background level; slope and neighbour tail — cut; noise does not alert", () => {
  const t = Array.from({length: 481}, (_, i) => i * .5), wobble = i => 4 * Math.sin(i * 12.9898) * Math.sin(i * 78.233);
  const g = (x, c, s, h) => h * Math.exp(-((x - c) ** 2) / (2 * s * s));
  const level = {mode: "level", auto: true}, at = x => Math.round(x / .5);
  // Flat background, window on the background: the baselines match.
  const flat = t.map((x, i) => 100 + wobble(i) + g(x, 120, 3, 1000));
  const calm = series.baseDispute(t, flat, at(100), at(140), level);
  assert.equal(calm.disputed, false); assert.ok(calm.spread < 5, String(calm.spread));
  // Linear drift of 300 units over 60 s: the background level overestimates the area, the straight line is closer; with a straight-line baseline the other one will be the level.
  const drift = t.map((x, i) => 100 + 5 * x + wobble(i) + g(x, 120, 3, 1000));
  const d = series.baseDispute(t, drift, at(105), at(135), level);
  assert.equal(d.disputed, true); assert.equal(d.otherMode, "line"); assert.equal(d.lean, "line"); assert.equal(d.cause, "rise");
  assert.ok(Math.abs(d.other / (1000 * 3 * Math.sqrt(2 * Math.PI)) - 1) < .02, String(d.other));
  const back = series.baseDispute(t, drift, at(105), at(135));
  assert.equal(back.otherMode, "level"); assert.equal(back.lean, "line"); assert.ok(Math.abs(back.current - d.other) < 1e-9);
  // Window cut on the tail (right boundary at ~30 % of the height): the background level is closer, side — right.
  const cut = series.baseDispute(t, flat, at(100), at(124.6), level);
  assert.equal(cut.disputed, true); assert.equal(cut.lean, "level"); assert.equal(cut.cause, "tail"); assert.equal(cut.side, 1);
  // A small peak on the exponential decay of a large one (neighbour apex more than 30 s away): the straight line through the boundaries cuts the peak,
  // the background level captures the decay; the signal beyond the left boundary rises convexly — the tail cut is closer, and it is exact.
  // (The cut asymptote is the background level within ±30 s of the boundaries; if the tail does not decay to the background there, the cut overestimates the area — see the help.)
  const slope = t.map((x, i) => 100 + wobble(i) + 20000 * Math.exp(-(x - 60) / 12) * (x > 60) + g(x, 120, 3, 300));
  const s = series.baseDispute(t, slope, at(108), at(135), level), truth = 300 * 3 * Math.sqrt(2 * Math.PI);
  assert.equal(s.disputed, true); assert.equal(s.cause, "rise"); assert.equal(s.lean, "skim"); assert.equal(s.otherMode, "skim");
  assert.ok(s.areas.line < .5 * truth && s.areas.level > 2 * truth, JSON.stringify(s.areas));
  assert.ok(Math.abs(s.areas.skim / truth - 1) < .15, String(s.areas.skim / truth));
  assert.equal(s.other, s.areas.skim); assert.ok(s.bend > .1, String(s.bend));
  // A window with the «срез» (cut) baseline is compared with the background level; the hint is «текущая» (current).
  const own = series.baseDispute(t, slope, at(108), at(135), {mode: "skim", auto: true});
  assert.equal(own.mode, "skim"); assert.equal(own.current, s.areas.skim); assert.equal(own.otherMode, "level"); assert.equal(own.lean, "skim");
  // The whole window below the background level — area ≤ 0, no hint.
  const dip = series.baseDispute(t, t.map((x, i) => 100 + wobble(i) - g(x, 120, 3, 300) + .5 * x), at(108), at(132), level);
  assert.equal(dip.disputed, true); assert.equal(dip.lean, null); assert.equal(dip.cause, "negative");
  // A valley boundary next to a neighbour of comparable height: the background level is closer (perpendicular split).
  const pair = t.map((x, i) => 100 + wobble(i) + g(x, 120, 3, 1000) + g(x, 108, 3, 800));
  let valley = at(108);
  for (let i = at(108); i <= at(120); i++) if (pair[i] < pair[valley]) valley = i;
  const v = series.baseDispute(t, pair, valley, at(135), level);
  assert.equal(v.disputed, true); assert.equal(v.cause, "valley"); assert.equal(v.lean, "level"); assert.equal(v.side, -1);
  assert.ok(Math.abs(v.tail - 1) < .15, String(v.tail));
  // A small peak on the long tail of a large neighbour (neighbour within 30 s, asymmetric): the tail cut is closer.
  const tailOf = x => x < 90 ? 0 : 6000 * Math.exp(-(x - 90) / 12) * (1 - Math.exp(-(x - 90) / 2));
  const rider = t.map((x, i) => 100 + wobble(i) + tailOf(x) + g(x, 128, 3, 500));
  let low = at(110);
  for (let i = at(110); i <= at(128); i++) if (rider[i] < rider[low]) low = i;
  const r = series.baseDispute(t, rider, low, at(145), level);
  assert.equal(r.disputed, true); assert.equal(r.lean, "skim"); assert.equal(r.cause, "rider"); assert.ok(r.tail > 2, String(r.tail));
  // The window peak is twice as high as the tailing neighbour (neighbour apex ~3700 above background, peak 8000): the cut is exact here too (there is no rule
  // «cut only the smaller peak» — check base_dispute.js, scenario 11); the background level overestimates the area by a quarter.
  const tall = t.map((x, i) => 100 + wobble(i) + tailOf(x) + g(x, 116, 3, 8000)), tallTruth = 8000 * 3 * Math.sqrt(2 * Math.PI);
  let low2 = at(95);
  for (let i = at(95); i <= at(116); i++) if (tall[i] < tall[low2]) low2 = i;
  const tl = series.baseDispute(t, tall, low2, at(133), level);
  assert.equal(tl.disputed, true); assert.equal(tl.cause, "rider"); assert.equal(tl.lean, "skim");
  assert.ok(Math.abs(tl.areas.skim / tallTruth - 1) < .05 && tl.areas.level / tallTruth > 1.2, JSON.stringify(tl.areas));
  const riderTruth = 500 * 3 * Math.sqrt(2 * Math.PI);
  assert.ok(Math.abs(r.areas.skim / riderTruth - 1) < .1 && Math.abs(r.areas.level / riderTruth - 1) > .3, JSON.stringify(r.areas));
  // A peak at noise level: the relative difference may be large, but the absolute one is less than 10·σ·W — no remark.
  const weak = t.map((x, i) => 100 + 10 * wobble(i) + g(x, 120, 3, 40) + .3 * x);
  assert.equal(series.baseDispute(t, weak, at(108), at(132), level).disputed, false);
});
