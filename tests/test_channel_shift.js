"use strict";
// Window shift of an individual series channel. Species of one file may elute tens of seconds after the peak from which
// the series was detected, and then the windows shared by all channels sit on a foreign peak.
// Public tests: synthetic data only.
const assert = require("node:assert/strict");
const test = require("node:test");
const SampleTools = require("../app/samples.js");
const PeakTools = require("../app/peaks.js");
const SeriesTools = require("../app/series.js");
const {openPage} = require("./lib/harness.js");

const gauss = (x, c, s, h) => h * Math.exp(-((x - c) ** 2) / (2 * s * s));
const times = Array.from({length: 1501}, (_, i) => i);

test("Position of a shifted channel window, shift in the samples JSON and its validation", () => {
  const plan = {source: "s", center: 100, period: 60, groups: [{code: "A", from: 1, to: 10}], excluded: [], shifts: {"120.0": 35}};
  const at = (mass, mid) => ({mass, start: mid - 5, end: mid + 5});
  assert.equal(SampleTools.positionOf(plan, times, at("100.0", 160)), 2);
  // Peak of channel 120 35 s after the series peak: the same position, not the next one.
  assert.equal(SampleTools.positionOf(plan, times, at("120.0", 195)), 2);
  assert.equal(SampleTools.positionOf({...plan, shifts: undefined}, times, at("120.0", 195)), 3);
  assert.equal(SampleTools.shiftOf(plan, "100.0"), 0);
  const saved = SampleTools.serialize(new Map([["s", plan]]), ["s"]);
  assert.deepEqual(saved[0].shifts, {"120.0": 35});
  const runs = [{source: "s"}];
  assert.deepEqual(SampleTools.restore({samples: saved}, runs).get("s").shifts, {"120.0": 35});
  // Without shifts the field is not written and does not appear on reading.
  assert.equal(SampleTools.serialize(new Map([["s", {...plan, shifts: {}}]]), ["s"])[0].shifts, undefined);
  assert.equal(SampleTools.restore({samples: [{...saved[0], shifts: undefined}]}, runs).get("s").shifts, undefined);
  for (const shifts of [{"120.0": 60}, {"120.0": "35"}, {"m/z 120": 5}, [5], {"120.0": NaN}])
    assert.throws(() => SampleTools.restore({samples: [{...saved[0], shifts}]}, runs), /Некорректное описание проб/);
});

test("Series windows with a channel shift: own centers, windows beyond the record are not placed", () => {
  const run = {source: "s", seconds: times, channels: {"100.0": [], "120.0": []}};
  const options = {center: 100, period: 60, count: 24, width: 20, masses: ["100.0", "120.0"], omit: "3"};
  const plain = PeakTools.planWindows(run, [], options);
  const early = PeakTools.planWindows(run, [], {...options, shifts: {"120.0": -35}});
  const mid = e => (times[e.start] + times[e.end]) / 2, of = (r, m) => r.entries.filter(e => e.mass === m);
  assert.deepEqual(of(early, "100.0"), of(plain, "100.0"));
  assert.deepEqual(of(early, "120.0").slice(0, 3).map(e => [e.position, mid(e)]), [[1, 65], [2, 125], [4, 245]]);
  assert.equal(early.outside, 0); assert.equal(of(early, "120.0").length, 23);
  // Last position: center 100 + 23·60 = 1480; with a shift of +35 the window 1505–1525 extends past the end of the record (1500 s) and is not placed.
  const late = PeakTools.planWindows(run, [], {...options, shifts: {"120.0": 35}});
  assert.equal(late.outside, 1); assert.equal(of(late, "120.0").length, 22); assert.equal(of(late, "120.0").at(-1).position, 23);
  assert.equal(of(late, "100.0").length, 23);
  assert.throws(() => PeakTools.planWindows(run, [], {...options, shifts: {"120.0": -60}}), /меньше шага/);
});

test("Position of the channel peak within the series interval: mean profile over positions", () => {
  const grid = {center: 100, period: 60, count: 20, omit: [5]};
  // A foreign peak at the window center in all positions and a growing species peak 35 s later.
  const signal = times.map(x => 500 + Array.from({length: 20}, (_, k) => gauss(x, 100 + 60 * k, 3, 2000) +
    gauss(x, 135 + 60 * k, 3, 1500 * 1.25 ** k)).reduce((a, b) => a + b, 0));
  const phase = SeriesTools.channelPhase(times, signal, grid);
  assert.ok(Math.abs(phase.offset - (35 - 60)) <= 1, phase.offset);   // −25 s: between windows, closer to the next one
  assert.ok(phase.contrast > .8);
  const own = SeriesTools.channelPhase(times, signal, {...grid, center: grid.center + 35});
  assert.ok(Math.abs(own.offset) <= 1);
  // Flat signal without peaks: no contrast.
  assert.equal(SeriesTools.channelPhase(times, times.map(() => 100), grid).contrast, 0);
});

test("Channel window shift in the interface: hint, field, «⌖ Сдвиг канала», automatic processing, RT check and JSON", async () => {
  const {el, js} = await openPage({autoOpen: true, level: true});
  // Series of 20 injections 60 s apart: on m/z 100 a peak at the grid; on m/z 120 a small foreign peak at the grid and a growing
  // species peak 35 s later (as for calibration standards).
  const noise = i => 15 * Math.sin(i * 12.9898) * Math.sin(i * 78.233);
  const ref = times.map((x, i) => 800 + noise(i) + Array.from({length: 20}, (_, k) => gauss(x, 100 + 60 * k, 3, 1e4)).reduce((a, b) => a + b, 0));
  const ch = times.map((x, i) => 500 + noise(i + 7) + Array.from({length: 20}, (_, k) => gauss(x, 100 + 60 * k, 3, 2000) +
    gauss(x, 135 + 60 * k, 3, 1500 * 1.2 ** k)).reduce((a, b) => a + b, 0));
  js(`runs.push({name:"shift_test.cdf",source:"shift-test",seconds:${JSON.stringify(times)},
    channels:{"100.0":${JSON.stringify(ref)},"120.0":${JSON.stringify(ch)}},unit:"ед.",polarity:""});
    runOptions();el("runs").value=String(runs.length-1);selectRun();`);
  assert.match(el("autoInfo").textContent, /по m\/z 100: пиков 20 на 20 позиций/);
  assert.match(el("autoInfo").textContent, /На m\/z 120 \(−2\d с\) самый высокий в среднем по позициям пик лежит у края окон или между ними/);
  assert.equal(el("shifts").value, "");
  const apexes = (key = "120.0") => JSON.parse(js(`JSON.stringify(peaks.filter(p=>p.mass==="${key}").map(p=>{const s=run.channels["${key}"];
    let top=p.start;for(let i=p.start;i<=p.end;i++)if(s[i]>s[top])top=i;
    return {apex:run.seconds[top],position:SampleTools.placeOf(samplePlan(),run.seconds,p)?.position}}))`));
  // Without a shift the m/z 120 windows sit on the foreign peak at the grid.
  assert.ok(apexes().every(w => Math.abs((w.apex - 100) % 60) <= 3));

  // Field: errors are readable and do not change the windows.
  el("shifts").value = "120 через 35"; js("previewBatch()");
  assert.match(el("batchInfo").textContent, /«m\/z: секунды» через «;»/); assert.equal(el("autoProcess").disabled, true);
  el("shifts").value = "130: 35"; js("previewBatch()"); assert.match(el("batchInfo").textContent, /нет канала m\/z 130/);
  el("shifts").value = "120: 75"; js("previewBatch()"); assert.match(el("batchInfo").textContent, /меньше шага серии/);

  // «⌖ Сдвиг канала»: a click near the species peak of the first position (135 s) on channel 120.
  js(`activateChannel("120.0")`);
  el("pickShift").click();
  assert.equal(el("pickShift").attributes["aria-pressed"], "true"); assert.equal(el("pickCenter").attributes["aria-pressed"], "false");
  assert.match(el("hint").textContent, /пику первой позиции серии на текущем канале/);
  js("pickChannelShift(137)");
  assert.equal(el("pickShift").attributes["aria-pressed"], "false");
  assert.match(el("shifts").value, /^120: \+3[4-6]$/);
  assert.match(el("autoInfo").textContent, /Окна m\/z 120 сдвинуты на \+3[4-6] с от окон серии/);
  assert.match(el("batchInfo").textContent, /Окна сдвинуты: m\/z 120 на \+3[4-6] с\./);
  // A click farther than one interval from the first window does not set a shift.
  el("pickShift").click(); js("pickChannelShift(400)");
  assert.match(el("autoInfo").textContent, /Сдвиг не задан/); assert.match(el("shifts").value, /^120: \+3[4-6]$/);

  const steps = js("past.length");
  el("autoProcess").click();
  assert.equal(js("past.length"), steps + 1);
  const shift = js(`samplePlan().shifts["120.0"]`);
  assert.ok(shift >= 34 && shift <= 36);
  // m/z 120 windows sit on the species peak; the position number is the same injection as for m/z 100.
  const list = apexes();
  assert.equal(list.length, 20);
  assert.ok(list.every(w => Math.abs((w.apex - 135) % 60) <= 3), JSON.stringify(list.slice(0, 4)));
  assert.deepEqual(list.map(w => w.position).sort((a, b) => a - b), Array.from({length: 20}, (_, k) => k + 1));
  assert.ok(list.every(w => Math.round((w.apex - 135) / 60) + 1 === w.position));
  assert.deepEqual(apexes("100.0").map(w => w.position).sort((a, b) => a - b), Array.from({length: 20}, (_, k) => k + 1));
  // The RT check searches the m/z 100 apex in scans shifted by the difference of the shifts: the windows are not flagged as outliers.
  js(`mass="120.0"`);
  const rt = JSON.parse(js(`JSON.stringify(reviewEntries().map(e=>({flag:e.a.flags.includes("rt"),offset:e.a.rt?.offset??null})))`));
  assert.equal(rt.length, 20); assert.equal(rt.filter(e => e.flag).length, 0);
  assert.ok(rt.every(e => Math.abs(e.offset - 35) <= 2), JSON.stringify(rt.slice(0, 3)));   // apex 120 − apex 100
  // The shift is part of the annotation JSON and comes back on reading.
  const saved = JSON.parse(js(`JSON.stringify(SampleTools.serialize(plans,peaks.map(p=>p.source)))`));
  assert.equal(saved[0].shifts["120.0"], shift);
  // An empty field removes the shift at the next processing.
  el("shifts").value = ""; js("previewBatch()"); el("autoProcess").click();
  assert.equal(js("samplePlan().shifts"), undefined);
  assert.ok(apexes().every(w => Math.abs((w.apex - 100) % 60) <= 3));
});
