"use strict";
// Interface tests on synthetic data: example example_series_S-1_S-2.CDF (example_series.py, truth —
// example_series.truth.json) and small recordings from lib/synthetic.js.
// Where possible, checks are against the example truth; other numbers are the current app behaviour on this example
// (the example is reproduced byte for byte); their meaning is noted next to them.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const harness = require("./lib/harness.js");
const synthetic = require("./lib/synthetic.js");
const {examplePath} = harness;

const truth = JSON.parse(fs.readFileSync(path.join(__dirname, "example_series.truth.json"), "utf8"));
const NAME = truth.file;
// autoOpen — «Обрабатывать автоматически при открытии» (process automatically on open); level — the «уровень фона» (background level) baseline, as on the page by default
// (in the page stub without level the baseline is a straight line through the boundaries).
const open = (options = {}) => harness.openPage({files: [examplePath], ...options});
const key = (code, tagName = "BODY") => ({code, target: {tagName}, prevented: false, preventDefault() { this.prevented = true; }});
const filterButton = (el, name) => el("filters").children.find(b => b.dataset.filter === name);
const count = (el, name) => Number(filterButton(el, name).textContent.split("·")[1]);
const find = (node, ok) => {   // depth-first search over the DOM stub
  for (const c of node.children ?? []) {
    if (typeof c !== "object") continue;
    if (ok(c)) return c;
    const inner = find(c, ok); if (inner) return inner;
  }
  return null;
};
const all = (node, ok, out = []) => { for (const c of node.children ?? []) if (typeof c === "object") { if (ok(c)) out.push(c); all(c, ok, out); } return out; };
const csvRows = text => text.replace(/^﻿/, "").trim().split("\r\n").map(line => [...line.matchAll(/"((?:[^"]|"")*)"/g)].map(m => m[1].replaceAll('""', '"')));
const LAST = 1980;                                  // last scan of the example (1981 scans, 1 s apart)
const point = scan => ({button: 0, pointerId: 7, clientX: 82 + (984 - 82) * scan / LAST, clientY: 100});
const apexOf = (mass, position) => truth.channels[mass].peaks.find(p => p.position === position && !p.interference);

test("Series on open: values, window colours, first peak by click and zoom by wheel", async () => {
  const {el, js} = await open();
  // Example: 29 positions 60 s apart, position 15 empty (between samples); reference channel — internal standard m/z 130.
  const center = Number(el("center").value) * 60 - js("autoShift");
  assert.ok(Math.abs(center - apexOf("130.0", 1).apex) < 3, String(center));
  assert.ok(Math.abs(Number(el("period").value) - truth.period) < .1);
  assert.equal(Number(el("positions").value), 29);
  assert.equal(el("omit").value, truth.omit.join(", "));
  assert.match(el("autoInfo").textContent, /по m\/z 130: пиков 28 на 29 позиций/);
  assert.equal(el("batchMasses").children.filter(b => b.attributes["aria-pressed"] === "true").length, 5);
  assert.equal(el("applyBatch").disabled, false);
  assert.match(el("batchInfo").textContent, /Будет добавлено: 140\. Пропущено позиций: 1\./);
  assert.match(el("fitInfo").textContent, /зелёные — пик целиком внутри \(28\), жёлтые .* \(0\), серые .* \(0\)/);
  // Window shift hint: on 158 the highest peak is the interferent (20 s later), on 186 — the large peak of the previous injection.
  assert.match(el("autoInfo").textContent, /На m\/z 158 \(\+2\d с\), 186 \(−3\d с\) самый высокий в среднем по позициям пик лежит у края окон/);
  // A click near the second apex of 130 in «Указать на графике» (point on chart) mode moves the first centre to it.
  const near = Math.round(apexOf("130.0", 2).apex) + 4;
  el("pickCenter").click();
  assert.equal(el("pickCenter").attributes["aria-pressed"], "true");
  el("graph").onpointerdown(point(near)); el("graph").onpointerup(point(near));
  const apex = js(`(()=>{const s=run.channels['130.0'];let a=${near - 12};for(let i=${near - 12};i<=${near + 12};i++)if(s[i]>s[a])a=i;return run.seconds[a]})()`);
  assert.ok(Math.abs(apex - apexOf("130.0", 2).apex) <= 2, String(apex));
  assert.ok(Math.abs(Number(el("center").value) * 60 - apex - js("autoShift")) < .1, el("center").value);
  assert.equal(el("pickCenter").attributes["aria-pressed"], "false");
  assert.match(el("autoInfo").textContent, /Первый центр задан по вершине/);
  // Wheel: zoom at the cursor, horizontal swipe — pan, the «−» button — zoom out.
  const wheel = (scan, dx, dy, extra = {}) => el("graph").onwheel({...point(scan), deltaX: dx, deltaY: dy, deltaMode: 0, preventDefault() {}, ...extra});
  wheel(1000, 0, -400);
  const span = js("last-first");
  assert.ok(span < LAST * .7 && js("first") < 1000 && js("last") > 1000, String(span));
  wheel(1000, 300, 0); assert.equal(js("last-first"), span); assert.ok(js("first") > 0);
  wheel(1000, 0, 10, {ctrlKey: true}); assert.ok(js("last-first") > span);
  el("zoomOut").click(); el("zoomOut").click(); el("zoomOut").click();
  assert.equal(js("last-first"), LAST);
});

test("Processing right on open: drafts, «Требуют внимания по каналам», undo does not start it again", async () => {
  const {el, js, state} = await open({autoOpen: true});
  assert.equal(js("peaks.length"), 140);
  assert.equal(js("dirty"), false);
  assert.match(el("batchInfo").textContent, /^Серия обработана автоматически при открытии\. Окон 140 на каналах 130, 144, 158, 172, 186\./);
  assert.match(el("notice").textContent, /Серия обработана автоматически/);
  assert.equal(js("mass"), "130.0");
  // The «Требуют внимания по каналам» (need attention by channel) buttons match each channel's overview; clean strong channels (standard,
  // substrate) have no such windows, difficult ones (product with a neighbour, weak channel, peak on a tail) do.
  const chips = el("attentionByChannel").children.filter(b => b.dataset?.mass);
  const counts = JSON.parse(js("JSON.stringify(Object.keys(run.channels).map(k=>{mass=k;return [k,reviewEntries().filter(e=>e.attention).length]}).filter(([,n])=>n))"));
  js("mass='130.0';render()");
  assert.equal(chips.map(b => b.textContent).join("; "), counts.map(([k, n]) => "m/z " + Number(k) + " · " + n).join("; "));
  assert.deepEqual(counts.map(([k]) => k), ["158.0", "172.0", "186.0"]);
  const started = Date.now(); chips[0].click(); const took = Date.now() - started;
  assert.equal(js("mass"), "158.0"); assert.equal(js("reviewFilter"), "attention");
  assert.equal(el("cards").children.length, counts[0][1]);
  assert.ok(took < 1500, "перерисовка обзора " + took + " мс");
  // Opening a markup file over untouched automatic processing asks no confirmation; after edits it does.
  el("save").click(); const saved = await state.blob.text();
  const load = () => el("file").onchange({target: {files: [new File([saved], "m.json")], value: ""}});
  await load(); assert.equal(state.asked, 0); assert.equal(js("peaks.length"), 140);
  el("undo").click(); await load(); assert.equal(state.asked, 1);
  // Undo back to the start removes the automatic processing result and does not start it again; redo brings it back.
  el("undo").click(); el("undo").click(); assert.equal(js("peaks.length"), 0);
  el("redo").click(); assert.equal(js("peaks.length"), 140);
});

test("Background level by default; a second maximum in the window and «Граница в долине» bring the area closer to the true one", async () => {
  const {el, js} = await open({autoOpen: true, level: true});
  assert.equal(el("baseMode").value, "level");
  assert.equal(js("peaks.filter(p=>p.base?.mode==='level'&&p.base.auto).length"), 140);
  assert.match(el("batchInfo").textContent, /Требуют внимания по m\/z: 158 — \d+, 172 — \d+, 186 — \d+ /);
  // m/z 186: a small peak of the compound, and ~26 s after it the large peak of the next injection (another compound).
  // The series window captures the rise towards it — a «второй максимум» (second maximum); the valley boundary brings the area closer to the true one.
  const area = id => js(`calc(peaks.find(q=>q.id===${id})).area`);
  const pick = JSON.parse(js(`JSON.stringify((()=>{mass="186.0";render();const e=reviewEntries().find(x=>x.a.flags.includes("second"));openPeak(e.p,false);
    return {id:e.p.id,start:e.p.start,end:e.p.end,valley:e.a.second.valley,side:e.a.second.side,attention:e.attention,
      position:SampleTools.positionOf(samplePlan(),run.seconds,e.p)}})())`));
  assert.equal(pick.attention, true); assert.equal(pick.side, 1); assert.ok(pick.valley < pick.end, JSON.stringify(pick));
  const real = apexOf("186.0", pick.position).area, before = area(pick.id);
  assert.ok(before > 1.5 * real, `${before} vs ${real}`);
  assert.equal(el("secondBox").hidden, false);
  assert.match(el("peakNotes").textContent, /Второй максимум после вершины \(.+ с\): граница в долине \(.+ с\) меняет площадь на −\d+ %\./);
  el("cutSecond").click();
  assert.equal(js(`(()=>{const p=peaks.find(q=>q.id===${pick.id});return p.end+" "+p.origin})()`), pick.valley + " manual");
  // It was +145 %, now about +34 %: the rest is the tail of the large peak of the previous injection under the background level (peak on a tail,
  // see «Методы и ограничения» (methods and limitations); the «База спорная» (baseline questionable) hint and the neighbour-tail cut are there too).
  assert.ok(Math.abs(area(pick.id) - real) < Math.abs(before - real) / 3, `${area(pick.id)} vs ${real}`);
  assert.equal(el("secondBox").hidden, true);
  el("undo").click();
  assert.equal(js(`peaks.find(q=>q.id===${pick.id}).end`), pick.end);
  // These windows have other remarks too (window edge, sensitivity), so the batch decision does not touch them.
  js(`reviewFilter="second";render()`);
  assert.equal(el("together").textContent, "Считать вместе · 0"); assert.equal(el("apart").textContent, "Считать раздельно · 0");
});

test("«Второй максимум»: filter and decision for the whole channel — «Считать вместе» and «Считать раздельно» with undo", async () => {
  const {el, js} = await harness.openPage({level: true});
  // Series of 12 injections: m/z 200 — a clean peak; on m/z 210, 13 s after the compound peak, a shoulder of 20 % of its area.
  const main = k => 1e5 * (1 + k / 10);
  synthetic.push(js, synthetic.series({name: "горб_после_пика.cdf", source: "bump-test", count: 12, channels: {
    "200.0": {level: 1000, delay: 30, area: () => 2e5},
    "210.0": {level: 800, peaks: [{delay: 31, area: main}, {delay: 44, area: k => .2 * main(k)}]}}}));
  const list = () => JSON.parse(js(`JSON.stringify((()=>{mass="210.0";render();return reviewEntries().map(e=>({id:e.p.id,end:e.p.end,origin:e.p.origin,
    flags:e.a.flags,stop:e.a.beyond?.stop,valley:e.a.second?.valley,area:calc(e.p).area,k:SampleTools.positionOf(samplePlan(),run.seconds,e.p)-1}))})())`));
  // Area vs the true one (peak or peak with shoulder) — within 5 %: the valley boundary splits the overlapping slopes of the peak and
  // the shoulder with a perpendicular (up to ~3 %), the rest is noise.
  const near = (entries, factor) => { for (const e of entries) assert.ok(Math.abs(e.area / (factor * main(e.k)) - 1) < .05, JSON.stringify(e)); };
  // Series windows 40 s wide on one channel capture the shoulder: «второй максимум в окне» in all 12 windows.
  el("width").value = "40";
  for (const b of el("batchMasses").children) if ((b.attributes["aria-pressed"] === "true") !== (b.textContent === "210")) b.click();
  el("batchForm").onsubmit({preventDefault() {}}); el("applyBatch").click();
  const wide = list();
  assert.equal(wide.length, 12);
  assert.ok(wide.every(e => e.flags.join() === "second" && e.valley < e.end), JSON.stringify(wide));
  near(wide, 1.2);
  js(`reviewFilter="second";render()`);
  assert.equal(el("secondBatch").hidden, false);
  assert.equal(el("together").textContent, "Считать вместе · 12");
  assert.equal(el("apart").textContent, "Считать раздельно · 12 (сузить 12)");
  // «Считать раздельно» (count separately): valley boundary, area — peak without the shoulder; resolved windows — «вручную» (manual), remark cleared.
  el("apart").click();
  assert.match(el("reviewInfo").textContent, /^Второй максимум считается отдельно: сужено окон 12, без изменения границ подтверждено 0\./);
  assert.equal(el("apart").disabled, true);
  const apart = list();
  assert.deepEqual(apart.map(e => [e.end, e.origin, e.flags.length]), wide.map(e => [e.valley, "manual", 0]));
  near(apart, 1);
  el("undo").click(); assert.deepEqual(list().map(e => [e.end, e.origin]), wide.map(e => [e.end, e.origin]));
  // «Считать вместе» (count together) for a shoulder inside the window does not change the boundaries — it only confirms.
  el("together").click();
  assert.match(el("reviewInfo").textContent, /расширено окон 0, без изменения границ подтверждено 12/);
  assert.deepEqual(list().map(e => [e.end, e.origin]), wide.map(e => [e.end, "manual"]));
  el("undo").click();
  // Automatic processing puts a valley boundary before the shoulder: «второй максимум за границей»; «Считать вместе» widens the window.
  js(`reviewFilter="all";render()`); el("batchForm").oninput(); el("autoProcess").click();
  const cut = list();
  assert.ok(cut.every(e => e.flags.join() === "beyond" && e.stop > e.end), JSON.stringify(cut));
  near(cut, 1);
  js(`reviewFilter="second";render()`);
  assert.equal(el("together").textContent, "Считать вместе · 12 (расширить 12)");
  assert.equal(el("apart").textContent, "Считать раздельно · 12");
  el("together").click();
  assert.match(el("reviewInfo").textContent, /^Второй максимум считается вместе с пиком: расширено окон 12, без изменения границ подтверждено 0\./);
  const joined = list();
  assert.deepEqual(joined.map(e => [e.end, e.origin]), cut.map(e => [e.stop, "manual"]));
  near(joined, 1.2);
  el("undo").click(); assert.deepEqual(list().map(e => e.end), cut.map(e => e.end));
  js(`reviewFilter="all";render()`);
});

test("Baseline «уровень фона»: common choice as one undo step, manual window level, JSON and CSV", async () => {
  const {el, js, state} = await open({autoOpen: true});
  assert.equal(js("peaks.length"), 140); assert.equal(el("baseMode").value, "line");
  const pick = "peaks.find(p=>p.mass==='130.0'&&p.label==='Инъекция 5')";
  const lineArea = js(`PeakTools.integrate(run.seconds,run.channels['130.0'],${pick}.start,${pick}.end).area`);
  el("baseMode").value = "level"; el("baseMode").onchange({target: {value: "level"}});
  assert.equal(js("peaks.filter(p=>p.base?.mode==='level'&&p.base.auto).length"), 140);
  assert.match(el("notice").textContent, /уровень фона\. Изменено окон: 140/);
  const level = js(`PeakTools.backgroundLevel(run.seconds,run.channels['130.0'],${pick}.start,${pick}.end)`);
  const levelArea = js(`PeakTools.integrate(run.seconds,run.channels['130.0'],${pick}.start,${pick}.end,${level}).area`);
  assert.notEqual(levelArea, lineArea);
  // For a clean strong peak both baselines are close to the true area (better than 1 %).
  const real = apexOf("130.0", 5).area;
  assert.ok(Math.abs(levelArea / real - 1) < .01 && Math.abs(lineArea / real - 1) < .01, `${levelArea} ${lineArea} ${real}`);
  // The card of the selected window shows the area by level and the level itself; manual level and «Авто».
  js(`selected=${pick}.id;mass='130.0';render()`);
  assert.equal(el("levelBox").hidden, false);
  assert.equal(el("area").textContent, js(`fmt(${levelArea},4)`));
  assert.equal(el("levelAuto").disabled, true);
  el("level").onchange({target: {valueAsNumber: level + 100}});
  assert.equal(js(`JSON.stringify(${pick}.base)`), JSON.stringify({mode: "level", auto: false, level: level + 100}));
  assert.equal(el("levelAuto").disabled, false);
  assert.equal(el("area").textContent, js(`fmt(PeakTools.integrate(run.seconds,run.channels['130.0'],${pick}.start,${pick}.end,${level + 100}).area,4)`));
  el("levelAuto").click(); assert.equal(js(`${pick}.base.auto`), true);
  // CSV and JSON: method with level, level recorded; the file opens with the same baseline.
  el("csv").click(); const csv = await state.blob.text();
  assert.match(csv, /level-dropline\/signed-trapezoid\/v1/);
  el("save").click(); const saved = await state.blob.text();
  assert.equal(JSON.parse(saved).peaks.filter(p => p.base?.mode === "level" && Number.isFinite(p.base.level)).length, 140);
  el("baseMode").onchange({target: {value: "line"}});
  assert.equal(js("peaks.filter(p=>p.base).length"), 0); assert.equal(el("baseMode").value, "line");
  await el("file").onchange({target: {files: [new File([saved], "m.json")], value: ""}});
  assert.equal(js("peaks.filter(p=>p.base?.mode==='level').length"), 140); assert.equal(el("baseMode").value, "level");
  // Undoing the file opening and the baseline change returns the straight line through the boundaries.
  el("undo").click(); assert.equal(js("peaks.filter(p=>p.base).length"), 0); assert.equal(el("baseMode").value, "line");
  el("undo").click(); assert.equal(js("peaks.filter(p=>p.base).length"), 140);
});

test("Process automatically: windows and confident boundaries on all channels, rerun replaces only unchecked ones", async () => {
  const {el, js} = await open();
  assert.equal(el("autoProcess").disabled, false);
  el("autoProcess").click();
  assert.equal(js("peaks.length"), 140);
  // For the standard and the substrate (clean strong peaks) every window is a confident proposal or a series window in which the peak already
  // fits down to the background level; no remarks.
  const byChannel = JSON.parse(js("JSON.stringify(Object.keys(run.channels).map(k=>peaks.filter(p=>p.mass===k&&p.origin==='proposal').length))"));
  for (const k of ["130.0", "144.0"]) {
    assert.ok(js(`peaks.filter(p=>p.mass==='${k}').every(p=>p.origin==='proposal'||/уже умещается/.test(freshCandidate(p)?.reason??''))`), k);
    assert.equal(js(`(()=>{mass='${k}';return reviewEntries().filter(e=>e.attention).length})()`), 0, k);
  }
  js("mass='130.0';render()");
  assert.equal(js("peaks.filter(p=>p.review!=='draft').length"), 0);
  const total = byChannel.reduce((a, b) => a + b, 0);
  assert.match(el("batchInfo").textContent, new RegExp("^Автообработка: окон 140 на каналах 130, 144, 158, 172, 186\\. Границы уточнены по уверенному предложению в " + total + " окнах"));
  // Second pass: windows where the peak at the expected time is weak or absent (product blank at positions 1 and 16) are narrowed following
  // the series pattern around the reference-channel apex plus the usual channel delay; they stay «Шаблоном серии» (series template).
  const narrow = "peaks.filter(p=>p.origin==='template'&&run.seconds[p.end]-run.seconds[p.start]<30)";
  assert.ok(js(narrow + ".length") > 0);
  assert.ok(js(narrow + ".every(p=>!!freshCandidate(p))"));
  const blanks = JSON.parse(js("JSON.stringify(peaks.filter(p=>p.mass==='158.0'&&[1,16].includes(SampleTools.positionOf(samplePlan(),run.seconds,p))).map(p=>[p.origin,run.seconds[p.end]-run.seconds[p.start]]))"));
  assert.ok(blanks.every(([origin, width]) => origin === "template" && width < 30), JSON.stringify(blanks));
  // The chart shows the series detection channel with windows; the preview is removed.
  assert.equal(js("mass"), "130.0"); assert.equal(js("preview"), null);
  el("undo").click(); assert.equal(js("peaks.length"), 0);
  el("redo").click(); assert.equal(js("peaks.length"), 140);
  // A checked window stays on reprocessing with another width; unchecked ones are replaced.
  js("(peaks.find(p=>p.mass==='130.0' && p.label==='Инъекция 1').review='checked', 0)");
  el("width").value = "45"; el("batchForm").oninput();
  assert.match(el("batchInfo").textContent, /Будет добавлено: 139 \(заменят непроверенные автоматические окна: 139\)/);
  assert.match(el("batchInfo").textContent, /Пересекаются с ручной или проверенной разметкой: 1\./);
  el("autoProcess").click();
  assert.equal(js("peaks.length"), 140);
  assert.equal(js("peaks.filter(p=>p.review==='checked').length"), 1);
  assert.match(el("batchInfo").textContent, /Заменено прежних непроверенных автоматических окон: 139/);
});

test("Series overview: proposals for drafts, attention filter, acceptance in one action and keys", async () => {
  const {el, handlers, state, js} = await open();
  // Manual series windows on two channels: standard 130 and weak channel 172 (intermediate, signal/noise ~3–40).
  el("channels").children.find(b => b.dataset.mass === "172.0").click();
  el("width").value = "40";
  for (const b of el("batchMasses").children) if ((b.attributes["aria-pressed"] === "true") !== ["130", "172"].includes(b.textContent)) b.click();
  el("batchForm").onsubmit({preventDefault() {}});
  el("applyBatch").click();
  assert.match(el("total").textContent, /56$/);
  assert.equal(js("peaks.filter(p=>p.origin==='template').length"), 56);
  assert.equal(count(el, "all"), 28);
  assert.equal(el("cards").children.length, 28);
  assert.equal(el("profile").children.filter(n => n.tag === "g").length, 28);
  // Batch proposals are only shown; the markup does not change.
  const before = js("JSON.stringify(peaks)");
  el("suggestAll").click();
  assert.equal(js("JSON.stringify(peaks)"), before);
  assert.match(el("reviewInfo").textContent, /^Черновиков: 28\. Уверенных предложений: 12\. С замечаниями: 14\. Без предложения: 2 \(сигнал на уровне шума — 2\)/);
  // No proposal — the zero points of both samples: there is almost no intermediate there (true area 600 with noise 30).
  const none = JSON.parse(js("JSON.stringify(reviewEntries().filter(e=>!candidates.get(e.p.id)?.start).map(e=>SampleTools.positionOf(samplePlan(),run.seconds,e.p)))"));
  assert.deepEqual(none, [1, 16]);
  assert.equal(el("acceptAll").textContent, "Принять уверенные · 12");
  const attention = count(el, "attention");
  assert.equal(attention, 16);
  // RT check against the automatically chosen reference channel 130: the 172 peaks elute on time — no RT remarks.
  assert.equal(el("rtRef").children[0].textContent, "авто · m/z 130");
  assert.equal(js("reviewEntries().filter(e=>e.a.flags.includes('rt')).length"), 0);
  assert.ok(js("reviewEntries().some(e=>e.a.rt?.ref==='130.0')"));
  el("rtRef").onchange({target: {value: "window"}});
  assert.ok(js("reviewEntries().every(e=>!e.a.rt || e.a.rt.ref===null)"));
  el("rtRef").onchange({target: {value: "auto"}});
  filterButton(el, "attention").click();
  assert.equal(el("cards").children.length, attention);
  assert.ok(el("cards").children.every(card => card.className.includes("warn")));
  el("viewTable").click();
  assert.equal(el("rows").children.length, attention);
  assert.equal(el("cards").hidden, true);
  el("viewCards").click();
  // Accepting confident ones: one undo step, status stays draft, origin recorded.
  el("acceptAll").click();
  assert.equal(js("peaks.filter(p=>p.origin==='proposal').length"), 12);
  assert.equal(js("peaks.filter(p=>p.review!=='draft').length"), 0);
  assert.equal(el("acceptAll").disabled, true);
  el("undo").click();
  assert.equal(js("peaks.filter(p=>p.origin==='proposal').length"), 0);
  assert.equal(el("acceptAll").textContent, "Принять уверенные · 12");
  el("redo").click();
  assert.equal(js("peaks.filter(p=>p.origin==='proposal').length"), 12);
  // Keys in the «Требуют внимания» filter: B — background and next, C — checked and next, arrows — neighbouring windows.
  const left = count(el, "attention");
  assert.match(el("navInfo").textContent, new RegExp("^Окно 1 из " + left));
  handlers.keydown(key("ArrowRight"));
  const firstId = js("selected");
  assert.match(el("navInfo").textContent, new RegExp("^Окно 2 из " + left));
  const typing = key("KeyB", "INPUT");
  handlers.keydown(typing);
  assert.equal(typing.prevented, false);
  assert.equal(js("current().review"), "draft");
  handlers.keydown(key("KeyB"));
  assert.equal(js("peaks.find(p=>p.id===" + firstId + ").review"), "background");
  assert.notEqual(js("selected"), firstId);
  assert.equal(count(el, "attention"), left - 1);
  const secondId = js("selected");
  handlers.keydown(key("KeyC"));
  assert.equal(js("peaks.find(p=>p.id===" + secondId + ").review"), "checked");
  handlers.keydown(key("ArrowLeft"));
  assert.ok(js("selected") !== secondId);
  el("checkNext").click();
  assert.equal(count(el, "checked"), 2);
  // Marking the shown ones: nothing changes without confirmation.
  state.confirm = false;
  el("markShown").click();
  assert.equal(count(el, "checked"), 2);
  state.confirm = true;
  const rest = count(el, "attention");
  el("markShown").click();
  assert.equal(count(el, "attention"), 0);
  assert.equal(count(el, "checked"), 2 + rest);
  assert.equal(el("empty").hidden, false);
  // A single proposal from the editor is visible in the card and is rejected by Esc.
  filterButton(el, "open").click();
  handlers.keydown(key("ArrowRight"));
  handlers.keydown(key("KeyS"));
  if (el("proposal").hidden === false) {
    handlers.keydown(key("Escape"));
    assert.equal(js("candidates.has(selected)"), false);
  }
  // CSV and JSON keep the origin of boundaries and the diagnostics.
  el("csv").click();
  const csv = await state.blob.text();
  assert.match(csv.split("\r\n")[0], /"Происхождение границ";"Изменение площади при расширении границ на 2 скана, %";"Замечания"/);
  assert.match(csv, /"Предложение алгоритма"/);
  assert.match(csv, /"Шаблон серии"/);
  el("save").click();
  const saved = await state.blob.text();
  assert.equal(JSON.parse(saved).peaks.filter(p => p.origin === "proposal").length, 12);
  await el("file").onchange({target: {files: [{text: async () => saved}], value: ""}});
  assert.equal(js("peaks.filter(p=>p.origin==='proposal').length"), 12);
  assert.equal(js("candidates.size"), 0);
});

test("Samples and kinetics: samples from file name, k vs the true one, excluding a point with undo, models, JSON and CSV", async () => {
  const {el, js, state, handlers} = await open({autoOpen: true, level: true});
  // The plan is created on series detection: sample codes from the file name, split at empty position 15.
  assert.equal(js("JSON.stringify(samplePlan().groups)"), JSON.stringify([{code: "S-1", from: 1, to: 14}, {code: "S-2", from: 16, to: 29}]));
  assert.ok(Math.abs(js("samplePlan().period") - truth.period) < .05);
  assert.equal(js("dirty"), false);
  // Kinetics is a separate tool window: while it is closed, nothing is drawn.
  assert.equal(el("openKinetics").disabled, false); assert.equal(el("kineticRows").children.length, 0);
  el("openKinetics").click(); assert.equal(el("kineticsDialog").open, true);
  assert.equal(el("kineticsRun").textContent, NAME);
  // The channel is chosen by buttons in the window itself.
  assert.equal(el("kineticChannels").children.length, 5);
  el("kineticChannels").children.find(b => b.dataset.mass === "158.0").onclick();
  assert.equal(js("mass"), "158.0"); assert.equal(el("kineticChannels").children.find(b => b.dataset.mass === "158.0").attributes["aria-pressed"], "true");
  assert.match(el("samplesInfo").textContent, /^m\/z 158\. .*Точек: 28\.$/);
  assert.equal(el("sampleRows").children.length, 2);
  // 158 — product: accumulation to a plateau in both samples, k close to the true 0.2 min⁻¹ and equal between samples.
  const fits = JSON.parse(js("JSON.stringify(kineticResults(samplePlan(),kineticPoints(samplePlan())).map(r=>r.fit))"));
  for (const fit of fits) assert.ok(fit.ok && !fit.edge && Math.abs(fit.k - truth.k_per_min) < .02 && fit.r2 > .99 && fit.ainf > fit.a0, JSON.stringify(fit));
  assert.ok(Math.abs(fits[0].k - fits[1].k) < 3 * Math.hypot(fits[0].se.k, fits[1].se.k));
  assert.deepEqual(el("kineticHead").children[0].children.map(c => c.textContent), ["Проба", "Точек", "A₀", "A∞", "k, мин⁻¹", "t½, мин", "R²"]);
  assert.equal(el("kineticRows").children[0].children[1].textContent, "14");
  // A double click on a point opens its window and does not touch exclusions; a single click excludes the point after a delay.
  const groups = () => el("kinetics").children.filter(n => n.attributes.class === "pt");
  assert.equal(groups().length, 28);
  const hit = () => groups()[0].children.at(-1);
  hit().onclick({detail: 1}); hit().onclick({detail: 2}); hit().ondblclick();
  assert.equal(js("selected"), js("kineticPoints(samplePlan())[0].peak.id"));
  assert.equal(js("samplePlan().excluded.length"), 0);
  assert.equal(el("kineticsDialog").open, false);
  state.timers.splice(0); el("openKinetics").click();
  hit().onclick({detail: 1}); state.timers.splice(0).forEach(fn => fn());
  assert.equal(js("JSON.stringify(samplePlan().excluded)"), JSON.stringify(["158.0|1"]));
  assert.match(el("samplesInfo").textContent, /исключено из подгонки: 1\./);
  assert.equal(el("kineticRows").children[0].children[1].textContent, "13 из 14");
  assert.equal(js("dirty"), true);
  // Undo and redo are in the kinetics window itself; overview keys do not act behind the window.
  assert.equal(el("kineticUndo").disabled, false);
  el("kineticUndo").click(); assert.equal(js("samplePlan().excluded.length"), 0); assert.equal(el("kineticRedo").disabled, false);
  el("kineticRedo").click(); assert.equal(js("samplePlan().excluded.length"), 1);
  const selectedBefore = js("selected"); handlers.keydown(key("ArrowRight")); assert.equal(js("selected"), selectedBefore);
  // The sample code is edited in the row; on another channel the exclusion does not apply.
  el("sampleRows").children[0].children[1].onchange({target: {value: "S-1 р1"}});
  assert.equal(js("samplePlan().groups[0].code"), "S-1 р1");
  // The intermediate (rise in the first minutes, maximum about 3 min, then slow decay) is not described by one exponential to a plateau,
  // and this is stated. Replicate 1 (exact blank, area at t = 0 close to the truth) — explicitly as an
  // intermediate product; replicate 2 — as a change faster than the series step (the fit hits the upper bound of k).
  js("mass='172.0';render()");
  assert.equal(el("kineticRows").children[0].children[1].textContent, "14");
  assert.match(el("kineticRows").children[0].children[2].textContent, /^Площадь растёт примерно до 3 мин, затем падает — так ведёт себя промежуточный продукт/);
  assert.match(el("kineticRows").children[1].children[2].textContent, /^(Изменение быстрее шага серии: k и t½ не определяются|Площадь растёт примерно до 3 мин)/);
  // «Прямая» (linear) model: its own columns.
  js("mass='158.0';render()");
  el("kineticModel").onchange({target: {value: "line"}});
  assert.deepEqual(el("kineticHead").children[0].children.map(c => c.textContent), ["Проба", "Точек", "Площадь при t = 0", "Скорость, площадь/мин", "R²"]);
  assert.equal(el("kineticRows").children[0].children.length, 5);
  // JSON: samples field with the plan and the exclusion; opening the file returns the plan.
  el("save").click(); const saved = await state.blob.text();
  const samples = JSON.parse(saved).samples;
  assert.equal(samples.length, 1);
  assert.deepEqual(samples[0].groups, [{code: "S-1 р1", from: 1, to: 14}, {code: "S-2", from: 16, to: 29}]);
  assert.deepEqual(samples[0].excluded, ["158.0|1"]);
  el("sampleRows").children[1].children.at(-1).onclick();
  assert.equal(js("samplePlan().groups.length"), 1);
  await el("file").onchange({target: {files: [new File([saved], "m.json")], value: ""}});
  assert.equal(js("samplePlan().groups.length"), 2); assert.equal(js("samplePlan().excluded[0]"), "158.0|1");
  // Main CSV: sample, position and time from sample start for each window.
  el("csv").click(); const csv = csvRows(await state.blob.text());
  const col = name => csv[0].indexOf(name);
  assert.ok(col("Проба") > 0 && col("Позиция в серии") > 0 && col("Время от начала пробы, мин") > 0);
  const row16 = csv.find(r => r[col("Позиция в серии")] === "16");
  assert.equal(row16[col("Проба")], "S-2"); assert.equal(row16[col("Время от начала пробы, мин")], "0");
  const row3 = csv.find(r => r[col("Позиция в серии")] === "3");
  assert.equal(row3[col("Проба")], "S-1 р1"); assert.ok(Math.abs(Number(row3[col("Время от начала пробы, мин")].replace(",", ".")) - 2) < .01);
  // Kinetics CSV of the selected model: 5 channels × 2 samples.
  el("kineticCsv").click(); const kin = (await state.blob.text()).trim().split("\r\n");
  assert.equal(kin.length, 11);
  assert.match(kin[0], /"Величина";"Модель";"b0";"СО b0";"v, величина\/мин";"СО v";"R²";"Примечание"$/);
  assert.match(kin[1], /"площадь, Total Counts × с";"y = b0 \+ v·t"/);
  assert.match(kin.find(line => line.includes('"158";"S-1 р1"')), /"1–14";"13";"1";/);
  el("kineticModel").onchange({target: {value: "none"}});
  assert.equal(el("kineticCsv").disabled, true);
});

test("Reaction time and dilution per position, pasting columns from Excel, mean over samples and their discrepancy", async () => {
  const {el, js, state} = await open({autoOpen: true, level: true});
  el("openKinetics").click();
  js("mass='144.0';render()");
  // Mean over two substrate replicates: k = 0.2 min⁻¹, spread consistent with the uncertainties.
  const rows = () => el("kineticRows").children, last = () => rows().at(-1);
  assert.equal(last().attributes.class ?? last().className, "summary");
  assert.match(last().children[2].textContent, /^k = 0,(19|20)\d ± 0,0\d+ мин⁻¹, t½ = 3,\d+ ± 0,\d+ мин — среднее ± СО между пробами, n = 2\. Разброс согласуется/);
  // Unchecking the box removes the sample from the mean (one undo step).
  rows()[1].children[0].children[0].onchange({target: {checked: false}});
  assert.equal(js("samplePlan().groups[1].pooled"), false);
  assert.ok(rows().every(r => (r.className ?? "") !== "summary"));
  el("undo").click(); assert.equal(js("samplePlan().groups[1].pooled"), undefined);
  // The position table is drawn on expanding: one header row per sample and one row per position.
  assert.equal(el("timeRows").children.length, 0);
  el("timesBox").open = true; el("timesBox").ontoggle();
  const table = () => el("timeRows").children;
  assert.equal(table().length, 2 + 28);
  assert.deepEqual(table()[2].children.slice(0, 3).map(c => c.textContent), ["S-1", "2", "1:00"]);
  const timeInput = position => table().find(r => r.children[1]?.textContent === String(position)).children[3].children[0];
  assert.equal(timeInput(2).placeholder, "1:00");
  const typed = timeInput(2); typed.onchange({target: {value: "2,5"}});
  assert.equal(timeInput(2), typed);   // editing a cell does not redraw the table; the value is normalised to «мин:с»
  assert.equal(js("samplePlan().times[2]"), 2.5);
  assert.equal(js("kineticPoints(samplePlan()).find(p=>p.position===2).minutes"), 2.5);
  assert.match(el("samplesInfo").textContent, /своё время реакции — у 1 позиции\. Точек/);
  assert.equal(typed.value, "2:30");
  // An input error does not change the plan.
  timeInput(3).onchange({target: {value: "2:75"}});
  assert.match(el("notice").textContent, /^Время — «2:30»/); assert.equal(js("samplePlan().times[3]"), undefined);
  // Pasting two columns (time, dilution) from Excel into the position 3 cell.
  let prevented = false;
  timeInput(3).onpaste({clipboardData: {getData: () => "3:03\t10/9\r\n4:00\t1,11111111\r\n"}, preventDefault() { prevented = true; }});
  assert.ok(prevented);
  assert.equal(js("JSON.stringify(samplePlan().times)"), JSON.stringify({2: 2.5, 3: 3.05, 4: 4}));
  assert.equal(js("samplePlan().dilution[3]"), 10 / 9); assert.equal(js("samplePlan().dilution[4]"), 1.11111111);
  assert.equal(el("notice").textContent, "Вставлено значений: 2 (позиции 3–4).");
  assert.equal(el("kineticNotice").textContent, el("notice").textContent);   // the message is visible in the kinetics window too
  // One line — a normal browser paste; an unrecognised line — nothing changes.
  prevented = false; timeInput(5).onpaste({clipboardData: {getData: () => "5:00"}, preventDefault() { prevented = true; }}); assert.ok(!prevented);
  timeInput(5).onpaste({clipboardData: {getData: () => "5:00\nпять"}, preventDefault() {}});
  assert.match(el("notice").textContent, /строка 2 \(«пять»\) не распознана/); assert.equal(js("samplePlan().times[5]"), undefined);
  // Dilution for the whole sample S-2 from the header row; the point area is multiplied, the original is kept.
  const groupS2 = table().find(r => r.className === "group-row" && r.children[0].children.length && table().indexOf(r) > 0);
  groupS2.children[2].children[0].onchange({target: {value: "1,25"}});
  assert.equal(js("Object.keys(samplePlan().dilution).filter(k=>k>=16).length"), 14);
  const point = JSON.parse(js("JSON.stringify(kineticPoints(samplePlan()).filter(p=>p.position===20).map(p=>[p.raw,p.area]))"))[0];
  assert.ok(Math.abs(point[1] - point[0] * 1.25) < 1e-6);
  assert.match(el("samplesInfo").textContent, /разбавление — у 16 позиций\./);
  // Main CSV: time and source, factor and corrected area.
  el("csv").click();
  const csv = csvRows(await state.blob.text());
  const col = name => csv[0].indexOf(name), at = (position, m) => csv.find(r => r[col("Позиция в серии")] === String(position) && r[col("m/z")]?.startsWith(m));
  assert.ok(col("m/z") >= 0, csv[0].join("|"));
  assert.deepEqual([at(2, "144")[col("Время от начала пробы, мин")], at(2, "144")[col("Источник времени")]], ["2,5", "задано"]);
  assert.equal(at(1, "144")[col("Источник времени")], "расписание");
  const row20 = at(20, "144"), num = v => Number(v.replace(",", "."));
  assert.equal(row20[col("Разбавление ×")], "1,25");
  assert.ok(Math.abs(num(row20[col("Площадь × разбавление")]) - point[1]) < 1e-6 * point[1]);
  // JSON: corrections are saved and restored; undo rolls back step by step.
  el("save").click(); const saved = JSON.parse(await state.blob.text()).samples[0];
  assert.deepEqual(saved.times, {2: 2.5, 3: 3.05, 4: 4}); assert.equal(Object.keys(saved.dilution).length, 16);
  el("undo").click(); assert.equal(js("Object.keys(samplePlan().dilution).length"), 2);
  el("undo").click(); assert.equal(js("samplePlan().times[3]"), undefined);
  el("undo").click(); assert.equal(js("Object.keys(samplePlan().times??{}).length"), 0);
  assert.equal(js("peaks.length"), 140);
  // Sample S-2 time is twice the schedule (pasting a 14-row column): k of this sample is half, and the mean
  // over samples states explicitly that the replicates disagree more than the fit uncertainties allow.
  timeInput(16).onpaste({clipboardData: {getData: () => Array.from({length: 14}, (_, k) => 2 * k + ":00").join("\n")}, preventDefault() {}});
  assert.equal(el("notice").textContent, "Вставлено значений: 14 (позиции 16–29).");
  const ks = JSON.parse(js("JSON.stringify(kineticResults(samplePlan(),kineticPoints(samplePlan())).map(r=>r.fit.k))"));
  assert.ok(Math.abs(ks[0] - truth.k_per_min) < .01 && Math.abs(ks[1] - truth.k_per_min / 2) < .005, JSON.stringify(ks));
  assert.match(last().children[2].textContent, /Разброс больше, чем дают погрешности подгонки \(p < 0,001\)/);
});

test("Overlay: channels with factors, label, values under the cursor, another file and «по серии» shift vs the true one", async () => {
  const {el, js, state} = await open({autoOpen: true, level: true});
  js("mass='158.0';render()");
  const ownMarks = () => js("JSON.stringify(peaks.filter(p=>p.source===run.source))"), marks = ownMarks();
  let steps = js("past.length");
  const polylines = () => el("graph").children.filter(n => n.tag === "polyline");
  const chip = k => el("overlayChannels").children.find(b => b.dataset.mass === k);
  const rows = () => el("overlayRows").children;
  const part = (row, tag, text) => find(row, c => c.tag === tag && (text === undefined || c.textContent === text));
  const legend = () => el("graph").children.filter(n => n.attributes.class === "overlay-legend").map(n => n.textContent);
  el("overlayPanel").hidden = true; el("overlayToggle").click();
  assert.equal(el("overlayPanel").hidden, false);
  assert.equal(el("overlayToggle").attributes["aria-expanded"], "true");
  // The main channel cannot be overlaid; two other channels — two dashed lines and a label.
  assert.equal(chip("158.0").disabled, true);
  chip("172.0").onclick(); chip("144.0").onclick();
  assert.equal(polylines().length, 3);
  assert.equal(polylines().filter(n => n.attributes["clip-path"] === "url(#overlayClip)").length, 2);
  assert.equal(el("overlayToggle").textContent, "Наложение ▴"); assert.equal(el("overlayToggle").dataset.count, "2");
  assert.equal(el("overlayToggle").attributes["aria-label"], "Наложение, линий на графике: 2");
  assert.equal(chip("172.0").attributes["aria-pressed"], "true");
  assert.deepEqual(legend(), ["m/z 158", "m/z 172", "m/z 144"]);
  // Factor: input, ÷10/×10 buttons, empty field — ×1, an error does not change the value.
  part(rows()[0], "input").onchange({target: {value: "×100"}});
  assert.equal(js("overlays[0].factor"), 100);
  assert.deepEqual(legend(), ["m/z 158", "m/z 172 ×100", "m/z 144"]);
  part(rows()[0], "button", "÷10").onclick(); assert.equal(js("overlays[0].factor"), 10);
  part(rows()[0], "input").onchange({target: {value: "сто"}});
  assert.match(el("notice").textContent, /^Множитель — число больше нуля/); assert.equal(js("overlays[0].factor"), 10);
  part(rows()[1], "input").onchange({target: {value: "1/4"}}); assert.equal(js("overlays[1].factor"), 0.25);
  part(rows()[1], "input").onchange({target: {value: ""}}); assert.equal(js("overlays[1].factor"), 1);
  // The axis fits the overlay with a factor: all line points are inside the plot area (height 450: from 32 to 398).
  const inside = () => polylines().every(n => n.attributes.points.split(" ").every(p => { const y = +p.split(",")[1]; return y >= 31.9 && y <= 398.1; }));
  assert.ok(inside());
  // «По высоте» (by height) with aligned lower level (default): the ranges in the shown interval match (3 significant digits).
  js("first=200;last=1500;draw()");
  part(rows()[0], "button", "по высоте").onclick();
  const ratio = shifted => js(`(()=>{let a=-Infinity,b=-Infinity,c=Infinity,d=Infinity;for(let i=first;i<=last;i++){const m=run.channels[mass][i],o=run.channels['172.0'][i];a=Math.max(a,m);b=Math.max(b,o);c=Math.min(c,m);d=Math.min(d,o)}return ${shifted}?+((a-c)/(b-d)).toPrecision(3):+(a/b).toPrecision(3)})()`);
  assert.equal(js("overlays[0].factor"), ratio(true)); assert.ok(inside());
  const lowest = n => Math.max(...n.attributes.points.split(" ").map(p => +p.split(",")[1]));
  assert.ok(Math.abs(lowest(polylines()[0]) - lowest(polylines().at(-1))) < 0.01);
  // Without alignment — the ratio of the largest original values.
  el("overlayBase").checked = false; el("overlayBase").onchange();
  part(rows()[0], "button", "по высоте").onclick();
  assert.equal(js("overlays[0].factor"), ratio(false)); assert.ok(inside());
  el("overlayBase").checked = true; el("overlayBase").onchange();
  // Line under the chart: overlay values at the same point, original, with the factor in the label.
  el("graph").onpointermove({clientX: 500, clientY: 200, pointerId: 1});
  const i = js("nearest({clientX: 500, clientY: 200})");
  const value = k => js(`fmt(run.channels['${k}'][${i}],4)`);
  assert.equal(el("point").textContent.split(" · ")[1],
    `m/z 158: ${value("158.0")} / m/z 172: ${value("172.0")} (×${js("fmt(overlays[0].factor,3)")}) / m/z 144: ${value("144.0")} ` + js("run.unit"));
  // The overlay of the main channel is not drawn but stays in the list.
  js("mass='172.0';render()");
  assert.equal(polylines().length, 2); assert.equal(el("overlayToggle").dataset.count, "1");
  assert.match(rows()[0].children[1].textContent, /^m\/z 172 \(основной канал — не показан\)$/);
  js("mass='158.0';render()");
  assert.equal(js("past.length"), steps);   // overlays do not add undo steps
  // Second file — the same recording started 30 s earlier (time shifted by +30 s); «по серии» finds this shift.
  js(`runs.push({name:"пример_позже_на_30_с.CDF",source:"shift-30",seconds:run.seconds.map(x=>x+30),channels:run.channels,unit:run.unit,polarity:run.polarity});runOptions()`);
  el("runs").value = "0"; el("runs").onchange();
  js("mass='158.0';render()");
  assert.equal(el("overlayFileRow").hidden, false); steps = js("past.length");
  assert.deepEqual(el("overlayRun").children.map(o => o.textContent), ["пример_позже_на_30_с"]);
  assert.equal(el("overlayMass").value, "158.0");
  el("overlayAdd").click(); el("overlayAdd").click();   // repeating does not duplicate
  assert.equal(js("overlays.length"), 3);
  const row = () => rows()[2], shiftInput = () => part(part(row(), "label"), "input");
  assert.equal(rows()[2].children[1].textContent, "m/z 158 · пример_позже_на_30_с");
  shiftInput().onchange({target: {value: "−1:00"}}); assert.equal(js("overlays[2].shift"), -1); assert.equal(shiftInput().value, "−1:00");
  assert.ok(legend().includes("m/z 158 · пример_позже_на_30_с, сдвиг −1:00"), legend().join("|"));
  shiftInput().onchange({target: {value: "полминуты"}}); assert.match(el("notice").textContent, /^Сдвиг — минуты/); assert.equal(js("overlays[2].shift"), -1);
  part(row(), "button", "по серии").onclick();
  assert.equal(js("overlays[2].shift"), -0.5);
  assert.equal(shiftInput().value, "−0:30");
  assert.match(el("notice").textContent, /^Сдвиг −0:30: первая позиция серии m\/z 158 · пример_позже_на_30_с \(\d+:\d\d\) совмещена с первой позицией m\/z 158 здесь \(\d+:\d\d\)\. Проверьте на графике\.$/);
  assert.equal(polylines().length, 4);
  // Remove one overlay and clear all.
  part(rows()[1], "button", "×").onclick(); assert.equal(js("overlays.length"), 2); assert.equal(polylines().length, 3);
  el("overlayClear").click(); assert.equal(js("overlays.length"), 0); assert.equal(polylines().length, 1);
  assert.equal(el("overlayClear").hidden, true); assert.deepEqual(legend(), []);
  // Overlay is view only: markup, undo steps and JSON do not change.
  assert.equal(ownMarks(), marks);
  assert.equal(js("past.length"), steps);
  el("save").click(); assert.ok(!("overlays" in JSON.parse(await state.blob.text())));
});

test("Window areas on the chart: fill matches the integral, subtracted part separately, labels when zoomed", async () => {
  const {el, js} = await open({level: true});
  el("showAreas").checked = true;
  el("autoProcess").click();
  assert.equal(js("mass"), "130.0"); js("selected=null;draw()");
  const nodes = cls => el("graph").children.filter(n => (n.attributes.class ?? "").split(" ").includes(cls));
  const own = js("channelPeaks().length");
  assert.equal(own, 28);
  // Whole series: each channel window has its area filled; windows are narrow, so numbers are not labelled.
  assert.equal(nodes("area-fill").filter(n => !n.attributes.class.includes("negative")).length, own);
  assert.equal(nodes("area-label").length, 0);
  assert.equal(el("areaLegend").hidden, false); assert.equal(el("areaLegend").attributes["data-areas"], "on");
  // The outline is not heavier than the signal polyline: when showing the whole series, points are thinned by screen columns.
  const points = d => d.split(/[ML ]/).filter(Boolean).length;
  const total = nodes("area-fill").reduce((s, n) => s + points(n.attributes.d), 0);
  assert.ok(total < 4 * 1000, total);
  // Outline accuracy: polygon area above the baseline minus below the baseline equals the integral (trapezoidal rule).
  const shoelace = d => {
    const p = d.replace(/[MZ]/g, "").replace("L", " ").trim().split(" ").map(s => s.split(",").map(Number));
    let a = 0; for (let k = 0; k < p.length; k++) { const [x1, y1] = p[k], [x2, y2] = p[(k + 1) % p.length]; a += x1 * y2 - x2 * y1; }
    return Math.abs(a) / 2;
  };
  const check = js(`JSON.stringify(channelPeaks().map(p=>{const m=calc(p),k=300/Math.max(...run.channels[mass].slice(p.start,p.end+1));
    const [a,b]=areaOutline(run.channels[mass],m.baseline,p.start,p.end,i=>run.seconds[i]*10,v=>-v*k);return {a,b,area:m.area,k}}))`);
  let negatives = 0;
  for (const {a, b, area, k} of JSON.parse(check)) {
    const value = (shoelace(a) - (b ? shoelace(b) : 0)) / (10 * k);
    assert.ok(Math.abs(value - area) <= 3e-4 * Math.abs(area), `${value} vs ${area}`);
    if (b) negatives++;
  }
  assert.ok(negatives > 0, "at the background level some windows have noise near the edges below the baseline");
  // Zooming into one window: its area is labelled with the same number as in the window card.
  const id = js("channelPeaks()[4].id");
  js(`(()=>{const p=peaks.find(q=>q.id===${id});first=p.start-15;last=p.end+15;draw()})()`);
  const label = nodes("area-label").find(n => n.textContent === js(`fmt(calc(peaks.find(q=>q.id===${id})).area,0)`));
  assert.ok(label, nodes("area-label").map(n => n.textContent).join());
  assert.ok(+label.attributes.y >= 32 + 11 - 1e-9);
  // Selected window: the label is highlighted, the area is drawn by the window card (no second fill).
  const fills = nodes("area-fill").length;
  js(`selected=${id};draw()`);
  assert.ok(nodes("area-label").some(n => n.attributes.class.includes("chosen")));
  assert.ok(nodes("area-fill").length < fills);
  // The «Показывать площади окон» (show window areas) checkbox removes the fill and labels; the legend collapses to the checkbox.
  el("showAreas").checked = false; el("showAreas").onchange();
  assert.equal(nodes("area-fill").length, 0); assert.equal(nodes("area-label").length, 0);
  assert.equal(el("areaLegend").attributes["data-areas"], "off");
  // A channel without windows — no legend.
  js("peaks=peaks.filter(p=>p.mass!=='130.0');draw()");
  assert.equal(el("areaLegend").hidden, true);
});

test("Calibration: pasting coefficients, sample scheme, concentrations in windows, kinetics and CSV, checkbox, undo, JSON", async () => {
  const {el, js, state} = await open({autoOpen: true, level: true});
  assert.equal(el("concLabel").hidden, true);
  el("openCalibration").click(); assert.equal(el("calibrationDialog").open, true);
  assert.match(el("calSummary").textContent, /Градуировки пока нет/);
  // Pasting a coefficient table: compounds and m/z from the text; the m/z of the relative compound is chosen in the preview.
  el("calPasteWay").click(); assert.equal(el("calInput").hidden, false);
  el("calText").value = ["Parameter\tValue\tMeaning", "p1_Sub\t12000\tArea = p1 × C^p2 for Sub (m/z 144)", "p2_Sub\t0,95\t",
    "p1_Prod\t9000\tfor Prod (m/z 158)", "p2_Prod\t1,02\t", "a_Mid\t150\tMid (m/z 172)", "b_Mid\t0\t",
    "k_Side\t0,3\trelative response of Side vs Prod"].join("\n");
  el("calText").oninput();
  assert.match(el("calRecognized").textContent, /^Распознаны готовые коэффициенты: 4 вещества\./);
  const selects = () => all(el("calPreview"), n => n.tag === "select");
  assert.deepEqual(selects().map(s => s.value), ["144.0", "158.0", "172.0", ""]);
  selects()[3].onchange({target: {value: "186.0"}});
  const steps = js("past.length");
  el("calApply").click();
  assert.equal(js("past.length"), steps + 1);
  assert.deepEqual(JSON.parse(js("JSON.stringify(Object.entries(calibration.species).map(([k,s])=>[k,s.mass,s.model.type]))")),
    [["Sub", "144.0", "power"], ["Prod", "158.0", "power"], ["Mid", "172.0", "linear"], ["Side", "186.0", "relative"]]);
  assert.match(el("calSummary").textContent, /Пересчитываются каналы 144, 158, 172, 186\./);
  assert.equal(el("concLabel").hidden, false); assert.equal(el("calRows").children.length, 4);
  // Without a scheme: window concentration = inverse model of the area.
  js("activateChannel('144.0')");
  const plain = JSON.parse(js("JSON.stringify(channelPeaks().slice(0,3).map(p=>[concOf(p).value, calc(p).area]))"));
  for (const [c, area] of plain) assert.ok(Math.abs(c - (area / 12000) ** (1 / 0.95)) < 1e-9 * c);
  // Sample scheme via the window: blank for products, normalisation to substrate = 200 µM, mass balance 200.
  el("calScheme").open = true;
  const chipOf = name => find(el("calSchemeBody").children[0], n => n.tag === "button" && n.textContent === name);
  for (const name of ["Prod", "Mid", "Side"]) chipOf(name).onclick();
  const boxes = () => all(el("calSchemeBody"), n => n.tag === "input" && n.type === "checkbox");
  boxes()[0].checked = true; boxes()[0].onchange();
  boxes()[1].checked = true; boxes()[1].onchange();
  assert.equal(js("JSON.stringify([calibration.substrate,calibration.total])"), JSON.stringify([{name: "Sub", initial: 200}, 200]));
  // Window concentrations of sample S-1 = ConcTools.series over the areas of its positions (independent recalculation in the test).
  const C = require("../app/concentrations.js");
  const data = JSON.parse(js(`JSON.stringify((()=>{const plan=samplePlan(),g=plan.groups[0],rows={};
    for(const p of peaks){if(p.source!==run.source||p.review==='background')continue;const place=SampleTools.placeOf(plan,run.seconds,p);
      if(!place||place.index!==0)continue;(rows[place.position]??={})[p.mass]??=areaIn(run,p)}
    const conc=peaks.filter(p=>p.source===run.source&&speciesFor(p.mass)).map(p=>{const place=SampleTools.placeOf(plan,run.seconds,p);return place?.index===0?[place.position,p.mass,concOf(p).value]:null}).filter(Boolean);
    return {g,rows,conc,cal:workingCalibration()}})())`));
  const samples = []; for (let pos = data.g.from; pos <= data.g.to; pos++) samples.push({id: pos, areas: data.rows[pos] ?? {}});
  const expected = C.series(samples, data.cal);
  const byMass = Object.fromEntries(Object.entries(data.cal.species).map(([n, s]) => [s.mass, n]));
  assert.equal(data.conc.length, 4 * 14);
  for (const [pos, m, value] of data.conc) {
    const want = expected.rows.find(r => r.id === pos).conc[byMass[m]];
    assert.ok(want === null ? value === null : Math.abs(value - want) < 1e-9 * Math.max(1, want), `${pos} ${m}: ${value} ≠ ${want}`);
  }
  // Sum of compounds in each position = 200 (mass balance).
  assert.ok(expected.rows.filter(r => r.sum > 0).every(r => Math.abs(Object.values(r.conc).reduce((a, b) => a + (b ?? 0), 0) - 200) < 1e-9));
  // Window card and chart labels are in concentrations; the checkbox returns areas.
  js("selected=channelPeaks()[0].id;first=channelPeaks()[0].start-10;last=channelPeaks()[0].end+10;render()");
  el("showAreas").checked = true; js("draw()");
  assert.equal(el("concBox").hidden, false); assert.match(el("concUnit").textContent, /^мкМ · Sub$/);
  assert.match(el("concHow").textContent, /^Пересчёт: степенная, фактор отклика пробы .*баланс масс × /);
  const label = () => el("graph").children.find(n => (n.attributes.class ?? "").startsWith("area-label chosen"))?.textContent;
  assert.match(label(), / мкМ$/);
  el("concToggle").checked = false; el("concToggle").onchange({target: el("concToggle")});
  assert.doesNotMatch(label(), /мкМ/); assert.equal(js("concView"), false);
  el("concToggle").checked = true; el("concToggle").onchange({target: el("concToggle")});
  // Kinetics: axis and table in concentrations.
  el("openKinetics").click();
  assert.equal(el("kineticConcLabel").hidden, false);
  assert.deepEqual(el("kineticHead").children[0].children.map(c => c.textContent), ["Проба", "Точек", "C₀, мкМ", "C∞, мкМ", "k, мин⁻¹", "t½, мин", "R²"]);
  assert.ok(el("kinetics").children.some(n => n.textContent?.startsWith("концентрация Sub, мкМ")));
  el("closeKinetics").click();
  // The compound is not calculated in sample S-2: its concentration there is empty, in S-1 it is present.
  assert.ok(find(el("calSchemeBody"), n => n.tag === "span" && n.textContent === "S-2"));
  js("activateChannel('172.0')");
  const row = all(el("calSchemeBody"), n => n.tag === "div" && n.children.some(c => c.textContent === "S-2"))[0];
  find(row, n => n.tag === "button" && n.textContent === "Mid").onclick();
  const midS2 = js("JSON.stringify(channelPeaks().map(p=>[SampleTools.placeOf(samplePlan(),run.seconds,p)?.code,concOf(p)?.value]).filter(x=>x[0]))");
  assert.ok(JSON.parse(midS2).every(([code, v]) => code === "S-2" ? v === null : Number.isFinite(v)));
  // CSV: compound, concentration, conversion for each window of a channel with calibration.
  el("csv").click();
  const csv = csvRows(await state.blob.text());
  const col = name => csv[0].indexOf(name);
  assert.ok(col("Вещество") > 0 && col("Концентрация, мкМ") > 0 && col("Пересчёт в концентрацию") > 0);
  const r144 = csv.find(r => r[col("m/z")] === "144" && r[col("Проба")] === "S-1");
  assert.equal(r144[col("Вещество")], "Sub"); assert.ok(Number(r144[col("Концентрация, мкМ")].replace(",", ".")) > 0);
  assert.equal(csv.find(r => r[col("m/z")] === "130")[col("Вещество")], "");
  // Undo rolls back the calibration step by step.
  const before = js("JSON.stringify(calibration.skip)");
  el("calUndo").click(); assert.notEqual(js("JSON.stringify(calibration.skip)"), before);
  el("calRedo").click(); assert.equal(js("JSON.stringify(calibration.skip)"), before);
  // JSON: calibration is saved and restored in a new page; a corrupted one gives a clear error.
  el("save").click(); const saved = JSON.parse(await state.blob.text());
  assert.equal(saved.calibration.unit, "мкМ"); assert.equal(saved.calibration.total, 200);
  assert.deepEqual(Object.keys(saved.calibration.species), ["Sub", "Prod", "Mid", "Side"]);
  const second = await open({level: true});
  await second.el("file").onchange({target: {files: [new File([JSON.stringify(saved)], "m.json")], value: ""}});
  assert.deepEqual(JSON.parse(second.js("JSON.stringify(calibration)")), JSON.parse(js("JSON.stringify(calibration)")));
  const broken = {...saved, calibration: {...saved.calibration, species: {X: {mass: "144.0", model: {type: "power", p1: "много", p2: 1}}}}};
  await second.el("file").onchange({target: {files: [new File([JSON.stringify(broken)], "m.json")], value: ""}});
  assert.match(second.el("notice").textContent, /Некорректная градуировка/);
});

test("Calibration from standards CDF: the model from a synthetic series of standards matches the true one", async () => {
  const {el, js} = await harness.openPage({autoOpen: true, level: true});
  // 9 levels × 3 replicates 60 s apart; m/z 200 — area 2000·C, m/z 210 — 500·C^0.9, m/z 220 — internal standard.
  const levels = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000], conc = k => levels[Math.floor(k / 3)];
  synthetic.push(js, synthetic.series({name: "стандарты_9x3.cdf", source: "standards-test", count: 27, channels: {
    "200.0": {level: 1000, delay: 30, area: k => 2000 * conc(k)},
    "210.0": {level: 1000, delay: 32, area: k => 500 * conc(k) ** .9},
    "220.0": {level: 1000, delay: 28, area: () => 5e5}}}));
  assert.equal(js("peaks.length"), 81);
  el("openCalibration").click(); el("calCdfWay").click();
  assert.match(el("calStdInfo").textContent, /^Позиций с окнами: 27\./);
  el("calLevels").value = levels.join(" "); el("calRepeat").value = "3"; el("calFirst").value = "1"; el("calFill").click();
  assert.match(el("calFromStandards").textContent, /по 27 стандартам/);
  el("calFromStandards").click();
  const species = JSON.parse(js("JSON.stringify(calibration.species)"));
  // «Авто» fitting chooses the model type itself: linear for 200, power with exponent ≈ 0.9 for 210.
  const linear = species["m/z 200"].model, power = species["m/z 210"].model;
  const at = (model, c) => model.type === "linear" ? model.a * c + model.b : model.p1 * c ** model.p2;
  for (const c of [20, 200, 2000]) {
    assert.ok(Math.abs(at(linear, c) / (2000 * c) - 1) < .02, JSON.stringify(linear));
    assert.ok(Math.abs(at(power, c) / (500 * c ** .9) - 1) < .03, JSON.stringify(power));
  }
  if (power.type === "power") assert.ok(Math.abs(power.p2 - .9) < .02, JSON.stringify(power));
  // The internal standard does not depend on concentration. Currently a model is still fitted (the slope sign from noise is
  // positive, the power exponent ≈ 0), but the table and each concentration state explicitly that it is unreliable.
  const flat = species["m/z 220"];
  assert.ok(flat.model === null || (flat.model.type === "power" && flat.model.p2 < .01), JSON.stringify(flat));
  if (flat.model) {
    assert.ok(el("calRows").children.some(tr => find(tr, n => n.className === "warn" && /плохо ложатся на модель/.test(n.textContent))));
    assert.ok(js("peaks.filter(p=>p.mass==='220.0').every(p=>/градуировка неточна/.test(concOf(p).note??''))"));
  }
  // Concentrations of the standards' own windows from the fitted model — within 3 % of the set values.
  const back = JSON.parse(js("JSON.stringify(peaks.filter(p=>p.mass==='200.0').map(p=>[SampleTools.positionOf(samplePlan(),run.seconds,p),concOf(p).value]))"));
  assert.equal(back.length, 27);
  for (const [position, value] of back) assert.ok(Math.abs(value / conc(position - 1) - 1) < .03, position + ": " + value);
});

test("Calibration from standards CDF: levels by position, refusal for a decreasing channel, excluding a point, manual model", async () => {
  const {el, js} = await open({autoOpen: true, level: true});
  el("openCalibration").click(); el("calCdfWay").click();
  assert.equal(el("calCdf").hidden, false); assert.match(el("calStdInfo").textContent, /^Позиций с окнами: 28\./);   // position 15 empty
  // Sample S-1 is used as «standards»: levels 1, 2, 4, 8, three consecutive positions each.
  el("calLevels").value = "1 2 4 8"; el("calRepeat").value = "3"; el("calFirst").value = "1"; el("calFill").click();
  assert.match(el("calFromStandards").textContent, /по 12 стандартам/); assert.equal(el("calFromStandards").disabled, false);
  el("calFromStandards").click();
  const species = JSON.parse(js("JSON.stringify(calibration.species)"));
  assert.deepEqual(Object.keys(species).sort(), ["m/z 130", "m/z 144", "m/z 158", "m/z 172", "m/z 186"].filter(n => species[n]).sort());
  // 144 (substrate) decreases in the sample, so «standards» by position do not give an increasing model — a clear refusal.
  assert.equal(species["m/z 144"].model, null); assert.match(species["m/z 144"].fitNote, /не растёт/);
  assert.ok(el("calRows").children.some(tr => find(tr, n => n.tag === "span" && /не растёт/.test(n.textContent))));
  // Mass balance with a compound without a model: the calculation stops, and the window says why.
  js("editCalibration(c=>{c.total=200})");
  assert.equal(js("workingCalibration()"), null);
  assert.match(el("calSummary").textContent, /Концентрации не считаются: включён баланс масс, а у веществ? .*«m\/z 144»/);
  el("calUndo").click(); assert.equal(js("calibration.total"), undefined);
  // 158 (product) increases: the model is fitted from 12 points.
  const s = species["m/z 158"];
  assert.equal(s.points.length, 12); assert.equal(s.fit.type, "auto"); assert.ok(["power", "linear"].includes(s.model.type));
  assert.deepEqual(s.points.slice(0, 3).map(p => p.c), [1, 1, 1]);
  // Point area — the area of the window of this position on the channel.
  assert.ok(Math.abs(s.points[1].area - js("areaIn(run, peaks.find(p=>p.mass==='158.0'&&SampleTools.placeOf(samplePlan(),run.seconds,p)?.position===2))")) < 1e-6);
  // A click on a point in the calibration chart excludes it and recalculates the model (one undo step).
  js("calSelected='m/z 158';renderCalibration()");
  const model = js("JSON.stringify(calibration.species['m/z 158'].model)"), steps = js("past.length");
  const hits = el("calGraph").children.filter(n => n.attributes.class === "pt").map(g => g.children.at(-1));
  assert.equal(hits.length, 12);
  hits[11].onclick();
  assert.equal(js("calibration.species['m/z 158'].points[11].off"), true);
  assert.notEqual(js("JSON.stringify(calibration.species['m/z 158'].model)"), model); assert.equal(js("past.length"), steps + 1);
  // Manual parameter edit: point fitting is removed, quality is computed for the given model.
  js("editCalibration(c=>{const t=c.species['m/z 158'];delete t.fit;t.model={type:'linear',a:1,b:0}})");
  assert.equal(js("calibration.species['m/z 158'].fit"), undefined);
  assert.ok(el("calRows").children.some(tr => find(tr, n => n.tag === "button" && n.textContent === "подобрать по точкам")));
  // A poor model and an area outside the standards' area range — a warning in the table and marks on the concentrations.
  assert.ok(el("calRows").children.some(tr => find(tr, n => n.className === "warn" && /плохо ложатся на модель/.test(n.textContent))));
  const notes = JSON.parse(js("JSON.stringify(peaks.filter(p=>p.mass==='158.0'&&concOf(p)?.value!==null).map(p=>concOf(p).note??''))"));
  assert.ok(notes.length > 20 && notes.every(n => /градуировка неточна: медиана отклонений точек/.test(n)));
  const outside = notes.filter(n => /вне диапазона площадей стандартов/.test(n)).length;
  assert.ok(outside > 0 && outside < notes.length, "часть окон вне диапазона стандартов: " + outside);
  js("activateChannel('158.0');selected=channelPeaks().at(-1).id;render()");
  assert.equal(el("concNote").hidden, false); assert.match(el("concNote").textContent, /^Внимание: .*градуировка неточна/);
  assert.doesNotMatch(el("concHow").textContent, /неточна/);
  // An imprecise calibration is a property of the curve: it does not move windows to «Требуют внимания»; extrapolation does.
  const warned = JSON.parse(js("JSON.stringify(reviewEntries().map(e=>e.warnings.join('; ')))"));
  assert.ok(warned.every(w => !/неточна/.test(w)) && warned.some(w => /вне диапазона площадей стандартов/.test(w)));
});

test("Shared channel with different curves: choice, calculation, saving, undo and export", async () => {
  const {el, js, state} = await open({autoOpen: true, level: true});
  el("openCalibration").click();
  el("calText").value = "Вещество\tm/z\ta\tb\nSub-A\t144\t1000\t0\nSub-B\t144\t2500\t0";
  el("calText").oninput(); el("calApply").click();
  // Two compounds on one channel: until it is chosen which one to calculate, there are no concentrations.
  assert.equal(js("workingCalibration()"), null);
  const select = () => el("calChoices").children[0].children.find(n => n.tag === "select");
  select().onchange({target: {value: "Sub-A"}});
  const firstValue = js("concOf(peaks.find(p=>p.mass==='144.0')).value");
  select().onchange({target: {value: "Sub-B"}});
  const next = js("concOf(peaks.find(p=>p.mass==='144.0')).value");
  assert.ok(firstValue > 0 && Math.abs(firstValue / next - 2.5) < 1e-10);
  assert.deepEqual(JSON.parse(js("JSON.stringify(Object.keys(workingCalibration().species))")), ["Sub-B"]);
  el("save").click(); const saved = JSON.parse(await state.blob.text());
  assert.equal(saved.calibration.choice["144.0"], "Sub-B");
  assert.equal(js("restoreCalibration(serializeCalibration()).choice['144.0']"), "Sub-B");
  el("csv").click(); assert.match(await state.blob.text(), /"Sub-B";/);
  el("calUndo").click(); assert.equal(js("calibration.choice['144.0']"), "Sub-A");
  // The standards' area range is far above the windows: extrapolation — in «Требуют внимания».
  js("activateChannel('144.0');editCalibration(c=>{c.species['Sub-A'].range=[1e11,2e11]})");
  assert.match(el("areaHeader").textContent, /Концентрация/);
  assert.ok(js("reviewEntries().some(e=>e.attention && e.notes.some(n=>n.includes('экстраполяция')))"));
  assert.ok(js("reviewEntries().every(e=>e.p.review==='background' || e.concentration)"));
  assert.equal(js("restoreCalibration(serializeCalibration()).species['Sub-A'].range[0]"), 1e11);
  assert.equal(js("massKey('144.2')"), "144.2");
});

test("Dependency cycles and a missing substrate cause no recursion and no hidden scheme change", async () => {
  const {js} = await harness.openPage();
  assert.equal(js(`calibration={substrate:{name:"S",initial:100},species:{
    S:{mass:"144.0",model:{type:"linear",a:1,b:0},crosstalk:{from:"P",factor:1}},
    P:{mass:"158.0",model:{type:"linear",a:1,b:0},crosstalk:{from:"S",factor:1}}}};
    workingCalibration()`), null);
});

test("Concentration sensitivity to a boundary shift matches a full re-markup of the sample", async () => {
  const {js} = await open({autoOpen: true, level: true});
  js(`calibration={unit:"мкМ",total:100,substrate:{name:"S",initial:100},species:{
    S:{mass:"144.0",model:{type:"linear",a:1000,b:0}},
    P:{mass:"158.0",model:{type:"power",p1:1500,p2:1.2},blank:true}}};calVersion++`);
  for (const [mass, position] of [["144.0", 1], ["158.0", 3], ["144.0", 4]]) {
    const result = JSON.parse(js(`JSON.stringify((()=>{
      const plan=samplePlan(),p=peaks.find(q=>q.mass==='${mass}' && SampleTools.placeOf(plan,run.seconds,q)?.position===${position});
      const a=p.start-2,b=p.end,y=run.channels[p.mass],level=PeakTools.peakLevel(run.seconds,y,p);
      const area=PeakTools.integrate(run.seconds,y,a,b,level).area,trial=concOf(p,run,area).value;
      const pos=positionAreas(run,plan),g=plan.groups[0],rows=[];
      pos.get(${position})[p.mass]=area;
      for(let i=g.from;i<=g.to;i++)rows.push({id:i,areas:pos.get(i)??{},dilution:plan.dilution?.[i]??1});
      const expected=ConcTools.series(rows,workingCalibration()).rows.find(r=>r.id===${position}).conc[speciesFor(p.mass).name];
      return [trial,expected];
    })())`));
    assert.ok(result.every(Number.isFinite)); assert.ok(Math.abs(result[0] - result[1]) < 1e-10);
  }
});

test("File without a series (single injection): peaks found on open, no series RT check, repeated search and undo", async () => {
  const {el, js} = await open({autoOpen: true});
  // Synthetic 10 min HPLC recording: three peaks of different height on m/z 150, only noise on m/z 180.
  const t = Array.from({length: 1201}, (_, i) => i * .5), noise = i => 20 * Math.sin(i * 12.9898) * Math.sin(i * 78.233);
  const g = (x, c, s, h) => h * Math.exp(-((x - c) ** 2) / (2 * s * s));
  const a = t.map((x, i) => 1000 + noise(i) + g(x, 120, 3, 1e5) + g(x, 250, 4, 2e4) + g(x, 400, 5, 3e3));
  const b = t.map((x, i) => 800 + noise(i + 5));
  // The DOM stub does not read field values from HTML: we set them as on the page by default.
  el("singleSnr").value = "10"; el("singleShare").value = "0.5"; el("singleMax").value = "10"; el("singleScope").value = "all";
  js(`runs.push({name:"standard_1.cdf",source:"single-injection-test",seconds:${JSON.stringify(t)},
    channels:{"150.0":${JSON.stringify(a)},"180.0":${JSON.stringify(b)}},unit:"ед.",polarity:""});
    runOptions();el("runs").value=String(runs.length-1);selectRun();`);
  const mine = "peaks.filter(p=>p.source==='single-injection-test')";
  assert.match(el("autoInfo").textContent, /нет серии инъекций \(нужно не меньше 8 пиков через равный шаг\)/);
  assert.equal(el("singlePanel").open, true);
  assert.equal(js(mine + ".length"), 3);
  assert.deepEqual(JSON.parse(js("JSON.stringify(" + mine + ".map(p=>[p.mass,p.label,p.review,p.origin]))")),
    [["150.0", "Пик 2 мин", "draft", "proposal"], ["150.0", "Пик 4,17 мин", "draft", "proposal"], ["150.0", "Пик 6,67 мин", "draft", "proposal"]]);
  assert.equal(js("dirty"), false);
  assert.match(el("singleInfo").textContent, /^Серии инъекций в файле нет — пики найдены автоматически при открытии\. Найдено пиков: 3 на каналах 150 \(3\)\. Без пиков выше порога: m\/z 180\./);
  assert.match(el("notice").textContent, /Серии инъекций в файле нет/);
  assert.equal(js("mass"), "150.0");
  // Areas close to the true h·σ·√(2π); the series RT check does not apply to individual peaks.
  const areas = js(mine + ".map(p=>PeakTools.integrate(run.seconds,run.channels[p.mass],p.start,p.end).area)");
  [[1e5, 3], [2e4, 4], [3e3, 5]].forEach(([h, s], k) => assert.ok(Math.abs(areas[k] / (h * s * Math.sqrt(2 * Math.PI)) - 1) < .04, k + ": " + areas[k]));
  assert.equal(js("reviewEntries(false).filter(e=>e.a.flags.includes('rt')||e.a.rt).length"), 0);
  // Repeated search: the checked window is untouched, other unchecked ones are replaced; the fraction threshold removes the small peak.
  js(mine + "[0].review='checked'");
  el("singleShare").value = "10";
  el("singleForm").onsubmit({preventDefault() {}});
  assert.equal(js(mine + ".length"), 2);
  assert.match(el("singleInfo").textContent, /Найдено пиков: 1 на каналах 150 \(1\)\..*Пропущено пиков, пересекающихся с ручной или проверенной разметкой: 1\..*Заменено прежних непроверенных автоматических окон: 2\./);
  assert.equal(js("dirty"), true);
  el("undo").click();
  assert.equal(js(mine + ".length"), 3);
  // Invalid values and the current channel without peaks.
  el("singleSnr").value = "1"; el("singleForm").onsubmit({preventDefault() {}});
  assert.match(el("singleInfo").textContent, /^Проверьте значения/);
  el("singleSnr").value = "10"; js("activateChannel('180.0')"); el("singleScope").value = "current";
  el("singleForm").onsubmit({preventDefault() {}});
  assert.match(el("singleInfo").textContent, /^Новых пиков не найдено\. Без пиков выше порога: m\/z 180\./);
  // A file with a series is still processed as a series (the example on open).
  assert.equal(js("peaks.filter(p=>p.source!=='single-injection-test').length"), 140);
});

test("Summary for files without a series: peaks of one compound by retention time, CSV, jump to window", async () => {
  const {el, js, state} = await open({autoOpen: true});
  el("singleSnr").value = "10"; el("singleShare").value = "0.5"; el("singleMax").value = "10"; el("singleScope").value = "all";
  el("summaryTol").value = "0.1";
  // Three «standards» with one injection each: the compound on m/z 150 elutes at about 120 s (shift up to 2 s), the second at about 250 s,
  // the third file has no second compound; channel 180 — a peak at about 400 s only in the second file.
  const t = Array.from({length: 1201}, (_, i) => i * .5), noise = i => 20 * Math.sin(i * 12.9898) * Math.sin(i * 78.233);
  const g = (x, c, s, h) => h * Math.exp(-((x - c) ** 2) / (2 * s * s));
  const files = [[120, 1e4, 250, 2e4, 0], [121.5, 2e4, 251, 2e4, 5e3], [122, 4e4, 0, 0, 0]];
  files.forEach(([c1, h1, c2, h2, h3], k) => {
    const a = t.map((x, i) => 1000 + noise(i + k) + g(x, c1, 3, h1) + (h2 ? g(x, c2, 4, h2) : 0));
    const b = t.map((x, i) => 800 + noise(i + 5 + k) + (h3 ? g(x, 400, 4, h3) : 0));
    js(`runs.push({name:"std_${k + 1}.cdf",source:"summary-${k + 1}",seconds:${JSON.stringify(t)},
      channels:{"150.0":${JSON.stringify(a)},"180.0":${JSON.stringify(b)}},unit:"ед.",polarity:""});
      runOptions();el("runs").value=String(runs.length-1);selectRun();`);
  });
  assert.equal(js("peaks.filter(p=>p.source.startsWith('summary-')).length"), 6);
  // The example series is not part of the summary; the button is available.
  assert.equal(el("openSummary").disabled, false);
  el("openSummary").click();
  assert.equal(el("summaryDialog").open, true);
  assert.equal(el("summaryInfo").textContent, "Файлов: 3 · столбцов (пиков по каналам): 3 · допуск 6 с");
  const text = node => node.children.length ? node.children.map(text).join("") : node.textContent;
  const head = el("summaryHead").children[0].children.map(text);
  assert.deepEqual(head, ["Файл", "m/z 150 · 2,03 мин", "m/z 150 · 4,18 мин", "m/z 180 · 6,67 мин"]);
  const rows = el("summaryRows").children.map(row => row.children.map(text));
  assert.equal(rows.length, 4);
  assert.deepEqual(rows.map(r => r[0]), ["std_1.cdf", "std_2.cdf", "std_3.cdf", "файлов с пиком"]);
  assert.deepEqual(rows.map(r => r[3] === "—"), [true, false, true, false]);
  assert.equal(rows[2][2], "—");
  assert.deepEqual(rows[3].slice(1), ["3 из 3", "2 из 3", "1 из 3"]);
  // Areas of the first compound double from file to file (h·σ·√(2π)).
  const area = (r, c) => Number(rows[r][c].replace(/\s/g, "").replace(",", "."));
  assert.ok(Math.abs(area(1, 1) / area(0, 1) - 2) < .05 && Math.abs(area(2, 1) / area(1, 1) - 2) < .05, rows.map(r => r[1]).join("; "));
  // CSV: one row per file, three columns per group, empty cells where there is no peak.
  el("summaryCsv").click();
  const csv = (await state.blob.text()).replace(/^﻿/, "").trim().split("\r\n").map(line => line.split(";").map(c => c.replace(/^"|"$/g, "")));
  assert.equal(csv.length, 4);
  assert.deepEqual(csv[0].slice(0, 5), ["Файл", "SHA-256 CDF", "m/z 150 · 2,025 мин — площадь", "m/z 150 · 2,025 мин — RT, мин", "m/z 150 · 2,025 мин — статус"]);
  assert.deepEqual(csv[3].slice(0, 2), ["std_3.cdf", "summary-3"]);
  assert.deepEqual(csv[3].slice(5, 8), ["", "", ""]);
  assert.equal(csv[1][4], "Черновик");
  // A «фон» (background) window is not in the summary; a click on a number opens the window in the main window.
  js("peaks.find(p=>p.source==='summary-2'&&p.mass==='180.0').review='background'; render()");
  assert.deepEqual(el("summaryRows").children.at(-1).children.map(text).slice(1), ["3 из 3", "2 из 3"]);
  const cell = el("summaryRows").children[2].children[1].children[0];
  cell.onclick();
  assert.equal(el("summaryDialog").open, false);
  assert.equal(js("run.source"), "summary-3");
  assert.equal(js("current().source + '|' + current().mass"), "summary-3|150.0");
  // A tolerance of 0.01 min (0.6 s) separates peaks: 120 | 121.5 and 122 s; 250 | 251 s; window 180 is now background — 4 columns.
  el("openSummary").click(); el("summaryTol").value = "0.01"; el("summaryTol").onchange();
  assert.equal(el("summaryInfo").textContent, "Файлов: 3 · столбцов (пиков по каналам): 4 · допуск 0,6 с");
});

test("Baseline questionable in the overview: remark and hint, filter, window's own baseline, «По подсказке», undo and CSV", async () => {
  const {el, js, state} = await open({autoOpen: true, level: true});
  // Recording without a series: on m/z 150 two peaks on a linear background drift of 150 u/s (the straight line through the boundaries is closer).
  const t = Array.from({length: 1201}, (_, i) => i * .5), noise = i => 20 * Math.sin(i * 12.9898) * Math.sin(i * 78.233);
  const g = (x, c, s, h) => h * Math.exp(-((x - c) ** 2) / (2 * s * s));
  const a = t.map((x, i) => 1000 + noise(i) + g(x, 400, 4, 5e4) + 150 * x + g(x, 150, 4, 3e4));
  el("singleSnr").value = "10"; el("singleShare").value = "0.5"; el("singleMax").value = "10"; el("singleScope").value = "all";
  js(`runs.push({name:"drift.cdf",source:"base-test",seconds:${JSON.stringify(t)},channels:{"150.0":${JSON.stringify(a)}},unit:"ед.",polarity:""});
    runOptions();el("runs").value=String(runs.length-1);selectRun();`);
  const mine = "peaks.filter(p=>p.source==='base-test')";
  assert.equal(js(mine + ".length"), 2);
  assert.equal(js(mine + ".every(p=>p.base?.mode==='level')"), true);
  const entries = () => JSON.parse(js("JSON.stringify(reviewEntries(false).map(e=>({t:run.seconds[e.p.start],base:e.a.base,notes:e.notes})))"));
  const [drift, other] = entries();
  assert.equal(drift.base.disputed, true); assert.equal(drift.base.lean, "line"); assert.equal(other.base.lean, "line");
  assert.match(drift.notes.join(" "), /база спорная: с базой «прямая через границы» площадь −\d+ %, вероятно, верна она/);
  // The remark is informational only: a window does not go into «Требуют внимания» just because of the baseline.
  assert.equal(count(el, "base"), 2);
  assert.equal(count(el, "attention"), 0);
  js("reviewFilter='base';selected=" + mine + "[0].id;render()");
  assert.equal(el("baseBatch").hidden, false);
  assert.equal(el("baseHint").textContent, "По подсказке · 2"); assert.equal(el("baseLevel").disabled, true);
  assert.match(el("peakNotes").textContent, /База спорная: сейчас «уровень фона».*сигнал к фону не возвращается, подъём почти линейный: похоже на дрейф фона/);
  // Batch by hint: window baseline — straight line; area close to the true h·σ·√(2π); undo in one step.
  el("baseHint").click();
  assert.equal(js(mine + ".filter(p=>p.base).length"), 0);
  assert.match(el("reviewInfo").textContent, /^База по подсказке у окон со спорной базой: изменено 2, без изменений 0\./);
  const area = js("(()=>{const p=" + mine + "[0];return PeakTools.integrate(run.seconds,run.channels[p.mass],p.start,p.end,PeakTools.peakLevel(run.seconds,run.channels[p.mass],p)).area})()");
  assert.ok(Math.abs(area / (3e4 * 4 * Math.sqrt(2 * Math.PI)) - 1) < .03, String(area));
  assert.equal(el("baseHint").textContent, "По подсказке · 0");
  assert.match(entries()[0].notes.join(" "), /с базой «уровень фона» площадь \+\d+ %, вероятно, верна текущая/);
  el("undo").click();
  assert.equal(js(mine + ".filter(p=>p.base?.mode==='level').length"), 2);
  // Window's own baseline: the list in the card changes only this window.
  assert.equal(el("windowBase").value, "level");
  el("windowBase").value = "line"; el("windowBase").onchange({target: el("windowBase")});
  assert.equal(js(mine + "[0].base"), undefined); assert.equal(js(mine + "[1].base.mode"), "level");
  assert.match(el("notice").textContent, /^База окна — прямая через сигнал на границах\./);
  assert.equal(el("windowBase").value, "line");
  // The batch button does not touch a checked window: «уровень фона» remains only on the second window.
  js(mine + "[0].review='checked';render()");
  assert.equal(el("baseLevel").textContent, "Всем: уровень фона · 0"); assert.equal(el("baseLine").textContent, "Всем: прямая через границы · 1");
  // CSV: the baseline remark in the «Замечания» (remarks) column.
  el("csv").click();
  assert.match(await state.blob.text(), /база спорная: с базой «уровень фона» площадь \+\d+ %/);
});

test("Neighbour-tail cut: hint for a peak on a tail, «По подсказке», manual level, common baseline choice, JSON and CSV", async () => {
  const {el, js, state} = await open({autoOpen: true, level: true});
  // A large tailing peak (τ 12 s) at 100 s and a small peak (8 % of the height) on its tail at 135 s; background 1000, low noise.
  const t = Array.from({length: 1201}, (_, i) => i * .5), noise = i => 5 * Math.sin(i * 12.9898) * Math.sin(i * 78.233);
  const g = (x, c, s, h) => h * Math.exp(-((x - c) ** 2) / (2 * s * s));
  const big = x => { let v = 0; for (let u = 0; u < 120; u += .5) v += Math.exp(-u / 12) * g(x - u, 100, 3, 1); return v; };
  const scale = 5e4 / Math.max(...t.map(big)), y = t.map((x, i) => 1000 + noise(i) + scale * big(x) + g(x, 135, 3, 4000));
  js(`runs.push({name:"rider.cdf",source:"rider-test",seconds:${JSON.stringify(t)},channels:{"150.0":${JSON.stringify(y)}},unit:"ед.",polarity:""});
    runOptions();el("runs").value=String(runs.length-1);selectRun();`);
  // Window of the small peak: from the valley to the apex + 5σ, baseline — background level (as in automatic processing).
  let valley = 200; for (let i = 200; i <= 270; i++) if (y[i] < y[valley]) valley = i;
  assert.ok(valley > 200 && valley < 270, String(valley));
  js(`peaks=peaks.filter(p=>p.source!=="rider-test");peaks.push({id:9001,source:"rider-test",mass:"150.0",start:${valley},end:${2 * 150},label:"",review:"draft",base:{mode:"level",auto:true}});
    selected=9001;render()`);
  const truth = 4000 * 3 * Math.sqrt(2 * Math.PI);
  const entry = () => JSON.parse(js("JSON.stringify(reviewEntries(false).find(e=>e.p.id===9001))"));
  const e = entry();
  assert.equal(e.a.base.disputed, true, JSON.stringify(e.a.base)); assert.equal(e.a.base.cause, "rider", JSON.stringify(e.a.base)); assert.equal(e.a.base.lean, "skim");
  assert.ok(e.a.base.areas.level > 1.3 * truth && e.a.base.areas.line < .8 * truth, JSON.stringify(e.a.base.areas));
  // The cut underestimates the area of a small peak high on the tail (known bias, see the help), but it is closer than the level and the straight line.
  const err = k => Math.abs(e.a.base.areas[k] / truth - 1);
  assert.ok(e.a.base.areas.skim / truth > .7 && e.a.base.areas.skim < truth && err("skim") < err("level") / 2 && err("skim") < err("line"), JSON.stringify(e.a.base.areas));
  assert.match(e.notes.join(" "), /база спорная: с базой «срез по хвосту соседа» площадь −\d+ %, вероятно, верна она/);
  assert.match(el("peakNotes").textContent, /Пик сидит на хвосте соседнего пика с хвостом.*срез по хвосту соседа — экспонента/);
  // «По подсказке» in the «База спорная» filter sets the cut; the card shows it and the background level as the asymptote.
  js("reviewFilter='base';render()");
  assert.equal(el("baseHint").textContent, "По подсказке · 1");
  el("baseHint").click();
  assert.deepEqual(JSON.parse(js("JSON.stringify(peaks.find(p=>p.id===9001).base)")), {mode: "skim", auto: true});
  assert.equal(el("windowBase").value, "skim"); assert.equal(el("levelBox").hidden, false);
  assert.match(el("levelLabel").textContent, /к нему спадает экспонента/);
  assert.match(el("baseInfo").textContent, /срез по хвосту соседа — экспонента/);
  assert.equal(js("calc(current()).area"), e.a.base.areas.skim);
  assert.match(entry().notes.join(" "), /с базой «уровень фона» площадь \+\d+ %, вероятно, верна текущая/);
  // A manual level keeps the cut (asymptote); «Авто» returns the mean background.
  el("level").value = "1000"; el("level").onchange({target: el("level")});
  assert.deepEqual(JSON.parse(js("JSON.stringify(peaks.find(p=>p.id===9001).base)")), {mode: "skim", auto: false, level: 1000});
  el("levelAuto").click();
  assert.deepEqual(JSON.parse(js("JSON.stringify(peaks.find(p=>p.id===9001).base)")), {mode: "skim", auto: true});
  // The common choice «прямая через границы» does not change a window with a cut.
  el("baseMode").value = "line"; el("baseMode").onchange({target: el("baseMode")});
  assert.equal(js("peaks.find(p=>p.id===9001).base.mode"), "skim");
  assert.match(el("notice").textContent, /Окна со срезом по хвосту соседа \(1\) не изменены/);
  // JSON and CSV: cut method and background level.
  el("save").click();
  const saved = JSON.parse(await state.blob.text()).peaks.find(p => p.id === 9001);
  assert.equal(saved.base.mode, "skim"); assert.ok(Number.isFinite(saved.base.level));
  el("csv").click();
  assert.match(await state.blob.text(), /exp-skim-dropline\/signed-trapezoid\/v1/);
  // Undo returns the background level.
  for (let k = 0; k < 4; k++) el("undo").click();
  assert.equal(js("peaks.find(p=>p.id===9001).base.mode"), "level");
});

test("Baseline questionable at the first position of a sample: effect on the blank and on concentrations of dependent samples", async () => {
  const {js} = await open({autoOpen: true, level: true});
  // Without mass balance: otherwise a change of the response factor almost entirely cancels out on normalisation to the sum.
  js(`calibration={unit:"мкМ",substrate:{name:"S",initial:100},species:{
    S:{mass:"144.0",model:{type:"linear",a:1000,b:0}},
    P:{mass:"158.0",model:{type:"power",p1:1500,p2:1.2},blank:true}}};calVersion++`);
  // The window of substrate S (m/z 144) at the first position is cut on the tail (30 % of the height): the baseline becomes questionable (tail cut).
  // The substrate area at the first position sets the response factor — concentrations of all compounds of the sample depend on it.
  const result = JSON.parse(js(`JSON.stringify((()=>{
    const plan=samplePlan(),g=plan.groups[0],at=(m,k)=>peaks.find(q=>q.mass===m && SampleTools.placeOf(plan,run.seconds,q)?.position===k);
    const first=at("144.0",g.from),y=run.channels["144.0"];
    let top=first.start;for(let i=first.start;i<=first.end;i++)if(y[i]>y[top])top=i;
    const base0=PeakTools.peakLevel(run.seconds,y,first);let end=top;while(y[end]>base0+.3*(y[top]-base0))end++;
    first.end=end;render();
    const d=SeriesTools.baseDispute(run.seconds,y,first.start,first.end,first.base);
    const own=concentrationReview(first,run).info, dep=at("158.0",g.from+3), depInfo=concentrationReview(dep,run).info;
    // Ожидаемое: та же схема с площадью бланка при другой базе.
    const pos=positionAreas(run,plan),rows=[];
    for(let i=g.from;i<=g.to;i++)rows.push({id:i,areas:{...(pos.get(i)??{})},dilution:plan.dilution?.[i]??1});
    const now=ConcTools.series(rows,workingCalibration()).rows.find(r=>r.id===g.from+3).conc.P;
    rows[0].areas["144.0"]=d.other;
    const alt=ConcTools.series(rows,workingCalibration()).rows.find(r=>r.id===g.from+3).conc.P;
    return {d,own,depInfo,now,alt,shown:concOf(dep,run).value};
  })())`));
  assert.equal(result.d.disputed, true);
  assert.equal(result.d.cause, "tail");
  assert.ok(Math.abs(result.shown - result.now) < 1e-9);
  assert.match(result.own.join(" "), /Первая позиция пробы .* с базой «прямая через границы» этого окна концентрации пробы изменятся до [+−]/);
  // Without balance the response factor changes the dependent sample concentration noticeably; the number in the hint is a recalculation of the whole sample.
  assert.ok(Math.abs(result.alt - result.now) > Math.abs(result.now) * .1);
  const line = result.depInfo.find(s => s.startsWith("У первой позиции пробы"));
  assert.match(line, /m\/z 144\.0\) база спорная: с базой «прямая через границы» там концентрация этого окна [\d,]+ мкМ \([+−]\d+ %\)$/);
  const shown = Number(line.match(/окна ([\d,]+) мкМ/)[1].replace(",", "."));
  assert.ok(Math.abs(shown - result.alt) <= .01 * Math.abs(result.alt) + .005, shown + " против " + result.alt);
});

test("Browser draft: saved after an edit, offered on reopening, restore, undo, delete", async () => {
  const data = new Map(), storage = {getItem: k => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)), removeItem: k => data.delete(k)};
  const flush = state => { const list = state.timers.splice(0); list.forEach(fn => fn()); };
  // First session: automatic processing on open does not write a draft itself; an edit does (after the timer).
  const one = await open({autoOpen: true, level: true, storage});
  flush(one.state);
  assert.equal(data.has("chromatolab.draft"), false);
  assert.equal(one.el("draftBar").hidden, true);
  one.js("remember();peaks[0].review='checked';peaks[1].label='проверено';change()");
  assert.match(one.el("notice").textContent, /Черновик сохраняется в этом браузере/);
  // Second file in the same session — a copy of the example with one changed sample point (another CDF: another checksum).
  const copy = Buffer.from(fs.readFileSync(examplePath)); copy[copy.length - 1] ^= 1;
  await one.el("cdfFiles").onchange({target: {files: [new File([copy], "пример_копия.CDF")], value: ""}});
  assert.equal(one.el("draftBar").hidden, true);
  assert.equal(one.js("runs.length"), 2); assert.notEqual(one.js("runs[0].source"), one.js("runs[1].source"));
  // Opening the second file does not reset the unsaved-edits flag of the first.
  assert.equal(one.js("dirty"), true); assert.equal(one.js("autoOnly"), false);
  one.js("el('runs').value='0';selectRun()");
  flush(one.state);
  const saved = JSON.parse(data.get("chromatolab.draft")), source = one.js("run.source");
  assert.equal(saved.format, "ChromatoLab-draft");
  assert.equal(Object.keys(saved.files).length, 2);
  assert.equal(saved.files[source].peaks.length, 140);
  assert.equal(saved.files[source].peaks[0].review, "checked");
  assert.ok(saved.files[source].samples.length >= 1);
  // Closing without downloading JSON: the work is in the draft — no warning needed.
  const leave = {prevented: false, preventDefault() { this.prevented = true; }};
  one.handlers.beforeunload(leave);
  assert.equal(leave.prevented, false);

  // Second session: the same CDF — a restore offer; until it is resolved, the draft is not overwritten.
  const two = await open({autoOpen: true, level: true, storage});
  assert.equal(two.el("draftBar").hidden, false);
  assert.match(two.el("draftInfo").textContent, new RegExp("черновик разметки: " + NAME.replace(/[.]/g, "\\.") + " — окон 140"));
  two.js("remember();peaks[5].label='новая правка';change()");
  flush(two.state);
  assert.equal(JSON.parse(data.get("chromatolab.draft")).files[source].peaks[5].label, saved.files[source].peaks[5].label);
  const before = two.js("peaks.length");
  two.el("draftRestore").click();
  assert.equal(two.el("draftBar").hidden, true);
  assert.match(two.el("notice").textContent, /^Черновик восстановлен: окон 140\./);
  assert.equal(two.js("peaks.filter(p=>p.review==='checked').length"), 1);
  assert.equal(two.js("peaks.find(p=>p.label==='проверено')?.review"), "draft");
  assert.equal(two.js("new Set(peaks.map(p=>p.id)).size"), two.js("peaks.length"));
  two.el("undo").click();
  assert.equal(two.js("peaks.filter(p=>p.review==='checked').length"), 0);
  assert.equal(two.js("peaks.length"), before);

  // Third session: «Удалить черновик» (delete draft) erases the draft of this file; the draft of the second file remains.
  const three = await open({autoOpen: true, level: true, storage});
  assert.equal(three.el("draftBar").hidden, false);
  three.el("draftDrop").click();
  assert.equal(three.el("draftBar").hidden, true);
  assert.deepEqual(Object.keys(JSON.parse(data.get("chromatolab.draft")).files).includes(source), false);
  assert.equal(Object.keys(JSON.parse(data.get("chromatolab.draft")).files).length, 1);
  assert.match(three.el("notice").textContent, /удалён из браузера/);

  // A corrupted draft does not break the page.
  data.set("chromatolab.draft", JSON.stringify({format: "ChromatoLab-draft", version: 1, files: {[source]: {name: "x", peaks: [{id: 1, source, mass: "999.0", start: 1, end: 2, label: ""}]}}}));
  const four = await open({autoOpen: true, level: true, storage});
  assert.equal(four.el("draftBar").hidden, false);
  four.el("draftRestore").click();
  assert.match(four.el("notice").textContent, /^Черновик не восстановлен: .*Его можно удалить/);
  assert.equal(four.js("peaks.length"), 140);
});
