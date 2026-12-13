"use strict";
// "Samples and kinetics" window (a separate tool window, dialog). Only declares functions; setupKinetics()
// is called from viewer.js and uses its global state (run, mass, peaks, remember, change, calc, el, fmt)
// and review.js helpers (svgNode, htmlNode, compact, statusColor). Computation is in SampleTools (samples.js).
// The series plan is stored in plans by source, is part of undo/redo (snapshot) and of the annotation JSON (field samples).
let plans = new Map(), kineticModel = "plateau", kineticClick = null, timeEditing = false;
const SAMPLE_COLORS = ["#1f6f8b", "#c0612b", "#6a4c93", "#2f9e6e", "#b8452e", "#8a7a24", "#3d5a80", "#9c4f86"];
const clonePlans = source => new Map([...source].map(([key, plan]) => [key, JSON.parse(JSON.stringify(plan))]));

// Positions from text such as "2, 5–7" (like the gaps field of the series panel).
function positionsFromText(text) {
  const list = [];
  for (const part of String(text).split(/[,;]/)) {
    const range = SampleTools.parseRange(part);
    if (range) for (let i = range.from; i <= Math.min(range.to, range.from + 10000); i++) list.push(i);
  }
  return list;
}
// Plan from the values of the "Annotate injection series" panel. Samples are proposed from the file name if there are none yet.
function planFromForm() {
  const center = el("center").valueAsNumber * 60, period = el("period").valueAsNumber, count = el("positions").valueAsNumber;
  if (!Number.isFinite(center) || !(period > 0) || !(count >= 1)) return null;
  // Channel window shift: from the panel field; if the field has an error, the previous shift stays.
  let shifts = null;
  try { shifts = shiftsFromText(el("shifts").value); } catch { shifts = null; }
  const withShifts = plan => {
    if (shifts && Object.keys(shifts).length) plan.shifts = shifts; else if (shifts) delete plan.shifts;
    return plan;
  };
  const plan = plans.get(run.source);
  if (plan) { plan.center = center; plan.period = period; return withShifts(plan); }
  const created = {source: run.source, center, period, groups: SampleTools.suggest(run.name, count, positionsFromText(el("omit").value)), excluded: []};
  plans.set(run.source, withShifts(created));
  return created;
}
// When a series is opened: a plan from automatic detection if the series has none yet (not counted as an annotation edit).
function ensurePlan(result) {
  if (!plans.has(run.source))
    plans.set(run.source, {source: run.source, center: result.center, period: result.period,
      groups: SampleTools.suggest(run.name, result.count, result.omit), excluded: []});
}
const samplePlan = () => run ? plans.get(run.source) ?? null : null;
// In "in concentrations" mode (calibration.js) the value of a point is the concentration including dilution and the conversion scheme;
// points without a concentration (no substrate window, species not computed in the sample) are not shown.
function kineticPoints(plan, r = run, key = mass) {
  const list = SampleTools.points(plan, r.seconds, peaks.filter(p => p.source === r.source), key, p => areaIn(r, p));
  if (!concShown(key)) return list;
  return list.map(p => { const c = concOf(p.peak, r); return {...p, conc: c, area: c?.value}; }).filter(p => Number.isFinite(p.area));
}
const kineticUnit = () => concShown() ? speciesFor(mass).name + ", " + calibration.unit : null;

// Sample edits: each confirmed change of a field is one undo step.
function editSamples(apply) {
  const plan = samplePlan();
  if (!plan) return;
  remember(); apply(plan); change(); renderKinetics();
}

function renderSampleRows(plan, points) {
  const box = el("sampleRows");
  box.replaceChildren();
  if (!plan) return;
  plan.groups.forEach((g, index) => {
    const row = htmlNode(box, "div", "sample-row");
    const dot = htmlNode(row, "span", "dot"); dot.style.background = SAMPLE_COLORS[index % SAMPLE_COLORS.length];
    const code = htmlNode(row, "input"); code.value = g.autoCode?I18n.t(g.code):g.code; if(g.autoCode)code.dataset.autoCode=g.code; code.maxLength = 40; code.setAttribute("aria-label", "Код пробы " + (index + 1));
    code.onchange = event => { const value = event.target.value.trim(); if (value) editSamples(p => { delete p.groups[index].autoCode; p.groups[index].code = value; }); else code.value = g.autoCode?I18n.t(g.code):g.code; };
    const range = htmlNode(row, "input"); range.value = g.from === g.to ? String(g.from) : g.from + "–" + g.to;
    range.setAttribute("aria-label", "Позиции пробы " + g.code); range.title = "Позиции серии, например 1–18";
    range.onchange = event => {
      const r = SampleTools.parseRange(event.target.value);
      if (r) editSamples(p => { p.groups[index].from = r.from; p.groups[index].to = r.to; });
      else { range.value = g.from + "–" + g.to; notice("Позиции пробы — номер или диапазон, например 1–18."); }
    };
    const used = points.filter(q => q.index === index).length;
    htmlNode(row, "small", "muted", used + " " + (used % 10 === 1 && used % 100 !== 11 ? "окно" : used % 10 >= 2 && used % 10 <= 4 && (used % 100 < 12 || used % 100 > 14) ? "окна" : "окон"));
    const remove = htmlNode(row, "button", "", "×"); remove.title = "Убрать пробу"; remove.setAttribute("aria-label", "Убрать пробу " + g.code);
    remove.onclick = () => { remember(); samplePlan().groups.splice(index, 1); change(); renderKinetics(); };
  });
}

// Kinetic models. An exponential to a plateau describes first-order loss of a species and accumulation of a product;
// a straight line describes the initial rate (zero order) or a stretch without curvature. An intermediate (rise and fall)
// is described by neither.
const KINETIC_MODELS = {
  plateau: {fit: SampleTools.fitExponential, head: ["A₀", "A∞", "k, мин⁻¹", "t½, мин", "R²"], formula: "y = A∞ + (A0 − A∞)·exp(−k·t)"},
  line: {fit: SampleTools.fitLinear, head: ["Площадь при t = 0", "Скорость, площадь/мин", "R²"], formula: "y = b0 + v·t"}
};
// Explanation when k hits the edge of the search range: why the exponential is not determined and what can be done.
function edgeText(fit, data) {
  if (fit.edge === "fast") return "Изменение быстрее шага серии: k и t½ не определяются.";
  const peak = SampleTools.extremum(data);
  if (peak?.kind === "max") return "Площадь растёт примерно до " + fmt(peak.t, 1) + " мин, затем падает — так ведёт себя промежуточный продукт; " +
    "одна экспонента это не описывает. Чтобы оценить спад, исключите точки до максимума.";
  if (peak?.kind === "min") return "Площадь падает примерно до " + fmt(peak.t, 1) + " мин, затем растёт — одна экспонента это не описывает.";
  const line = SampleTools.fitLinear(data);
  if (line.ok && line.r2 >= .8) return "Изгиба нет: на этом интервале изменение почти линейное, k и t½ не определяются. Попробуйте модель «прямая».";
  return "Экспонента не определяется: ход площади не похож ни на экспоненту к плато, ни на прямую. Посмотрите на график; " +
    "при необходимости исключите часть точек или выберите «без модели».";
}
// The curve is drawn and the residuals are computed only for a determined fit.
const drawable = fit => fit?.ok && !fit.edge;

function drawKinetics(plan, points, fits) {
  const box = el("kinetics");
  box.replaceChildren();
  el("residualInfo").textContent="";
  showSvg(box, points.length);
  if (!points.length) return;
  const w = Math.max(box.clientWidth, 240), h = Math.max(box.clientHeight, 160);
  const residualBand = fits.some(drawable);
  const residualHeight=Math.max(52,Math.round(h*.23));
  const l = w < 600 ? 58 : 76, r = w - 14, t = 24, b = h - (residualBand ? residualHeight+56 : 28);
  box.setAttribute("viewBox", [0, 0, w, h].join(" "));
  const tmax = Math.max(1, ...points.map(p => p.minutes));
  let low = Math.min(0, ...points.map(p => p.area)), high = Math.max(0, ...points.map(p => p.area));
  if (high === low) high = low + 1;
  high += (high - low) * .08;
  const x = m => l + m / (tmax * 1.03) * (r - l), y = v => b - (v - low) / (high - low) * (b - t);
  for (let k = 0; k <= 3; k++) {
    const v = low + (high - low) * k / 3;
    svgNode(box, "line", {x1: l, x2: r, y1: y(v), y2: y(v), stroke: "#e1e9e5"});
    svgNode(box, "text", {x: l - 6, y: y(v) + 4, "text-anchor": "end"}, compact.format(v));
  }
  const target=tmax/Math.max(2,Math.floor((r-l)/64)), order=10**Math.floor(Math.log10(target));
  const step=[1,2,5,10].find(n=>n*order>=target)*order;
  for (let m = 0; m <= tmax; m += step) svgNode(box, "text", {x: x(m), y: h - 8, "text-anchor": m === 0 ? "start" : "middle"}, fmt(m, 3));
  const quantityAxis=svgNode(box, "text", {x: r, y: 13, "text-anchor": "end", class: "axis-note"},
    (w < 600 ? "" : kineticUnit() ? "концентрация " + kineticUnit() + " · " : (points.some(p => p.dilution !== 1) ? "площадь × разбавление, " : "площадь, ") + run.unit + " × с · ") + "время от начала пробы, мин");
  if(kineticUnit())I18n.protect(quantityAxis,speciesFor(mass).name,I18n.customUnit(calibration.unit));
  fits.forEach((fit, index) => {
    if (!drawable(fit)) return;
    // The curve is drawn only over the range of the points used in the fit (no extrapolation) and within the plot.
    const color = SAMPLE_COLORS[index % SAMPLE_COLORS.length], used = points.filter(p => p.index === index && !p.excluded);
    const from = Math.min(...used.map(p => p.minutes)), to = Math.max(...used.map(p => p.minutes)), path = [];
    for (let k = 0; k <= 80; k++) {
      const m = from + (to - from) * k / 80;
      path.push(x(m).toFixed(1) + "," + Math.min(b, Math.max(t, y(fit.curve(m)))).toFixed(1));
    }
    svgNode(box, "polyline", {points: path.join(" "), fill: "none", stroke: color, "stroke-width": 1.8, opacity: .85});
  });
  // Residual strip (area − model) below the plot: a systematic trend in the residuals means the model does not fit.
  let residualY = null;
  if (residualBand) {
    const rt = h - 30 - residualHeight, rb = h - 30, residual = p => p.area - fits[p.index].curve(p.minutes);
    // Include excluded points in the display range so no residual is clipped.
    const shown = points.filter(p => drawable(fits[p.index]));
    const span = (Math.max(0,...shown.map(p => Math.abs(residual(p))))||1)*1.1;
    residualY = p => drawable(fits[p.index]) ? (rt + rb) / 2 - residual(p) / span * (rb - rt) / 2 : null;
    svgNode(box,"rect",{x:l,y:rt,width:r-l,height:rb-rt,fill:"#f1f7f8",rx:4});
    svgNode(box,"text",{x:l-6,y:rb,"text-anchor":"end"},"−"+compact.format(span));
    svgNode(box, "line", {x1: l, x2: r, y1: (rt + rb) / 2, y2: (rt + rb) / 2, stroke: "#b9cbc6"});
    svgNode(box, "line", {x1: l, x2: r, y1: rt, y2: rt, stroke: "#eef3f1"});
    svgNode(box, "line", {x1: l, x2: r, y1: rb, y2: rb, stroke: "#eef3f1"});
    svgNode(box, "text", {x: l - 6, y: (rt + rb) / 2 + 4, "text-anchor": "end"}, "0");
    svgNode(box, "text", {x: l - 6, y: rt + 9, "text-anchor": "end"}, "+" + compact.format(span));
    svgNode(box, "text", {x: r, y: rt - 3, "text-anchor": "end", class: "axis-note"}, "остатки: " + (kineticUnit() ? "концентрация" : "площадь") + " − модель");
  }
  for (const p of points) {
    const color = SAMPLE_COLORS[p.index % SAMPLE_COLORS.length], active = p.peak.id === selected;
    const group = svgNode(box, "g", {class: "pt",tabindex:0,role:"button","aria-pressed":p.excluded,
      "data-peak":p.peak.id,"aria-label":p.code+" · "+p.position+" · "+(p.excluded?"Вернуть точку":"Исключить точку")});
    const readout=()=>{el("residualInfo").textContent=p.code+" · "+SampleTools.formatTime(p.minutes)+" · y = "+fmt(p.area,6)+
      (drawable(fits[p.index])?" · Δ = "+fmt(p.area-fits[p.index].curve(p.minutes),8):"")};
    group.onfocus=group.onpointerenter=readout;
    group.onblur=group.onpointerleave=()=>{el("residualInfo").textContent=""};
    group.onkeydown=e=>{
      if(!["Enter"," "].includes(e.key) || e.repeat)return;
      e.preventDefault();clearTimeout(kineticClick);toggleExcluded(p);
      box.querySelector?.('[data-peak="'+p.peak.id+'"]')?.focus?.({preventScroll:true});
    };
    const dot = (cy, radius) => svgNode(group, "circle", {cx: x(p.minutes), cy, r: active ? radius + 1.8 : radius, fill: p.excluded ? "white" : color,
      stroke: active ? "#163537" : color, "stroke-width": active ? 2.2 : 1.5});
    dot(y(p.area), 4.2);
    const ry = residualY?.(p);
    if (ry !== null && ry !== undefined) dot(ry, 3);
    svgNode(group, "title", {}, p.code + " · позиция " + p.position + " · " + SampleTools.formatTime(p.minutes) + (p.manual ? " (задано)" : "") +
      "\nПлощадь " + fmt(p.raw, 0) + (p.dilution !== 1 && !p.conc ? " × " + fmt(p.dilution, 4) + " = " + fmt(p.area, 0) : "") + " " +
      run.unit + " × с · " + PeakTools.states[p.peak.review ?? "manual"] + "\n" +
      (p.conc ? "Концентрация " + concText(p.conc.value) + " " + p.conc.unit + " (" + p.conc.how + ")\n" : "") +
      (p.excluded ? "Не входит в подгонку. Щелчок — вернуть." : "Щелчок — исключить из подгонки. Двойной щелчок — открыть окно."));
    const hit = svgNode(group, "circle", {cx: x(p.minutes), cy: y(p.area), r: 10, fill: "transparent"});
    // A single click fires with a delay so that a double click (open the window) does not exclude or restore the point.
    const channel=mass,source=run.source;
    hit.onclick = event => {
      if (event?.detail > 1) return;
      clearTimeout(kineticClick);
      kineticClick = setTimeout(() => {
        if(kineticsOpen() && run.source===source && mass===channel && group.isConnected!==false)toggleExcluded(p);
      }, 250);
    };
    hit.ondblclick = () => { clearTimeout(kineticClick); closeKinetics(); openPeak(p.peak, true); };
    if(ry!=null){
      const residualHit=svgNode(group,"circle",{cx:x(p.minutes),cy:ry,r:8,fill:"transparent",class:"residual-hit"});
      residualHit.onclick=hit.onclick;residualHit.ondblclick=hit.ondblclick;
    }
  }
}
function toggleExcluded(point) {
  const plan = samplePlan(), key = mass + "|" + point.position;
  remember();
  plan.excluded = point.excluded ? plan.excluded.filter(k => k !== key) : [...plan.excluded, key];
  change(); renderKinetics();
}

function kineticResults(plan, points) {
  const model = KINETIC_MODELS[kineticModel];
  return plan.groups.map((g, index) => {
    const mine = points.filter(p => p.index === index), used = mine.filter(p => !p.excluded);
    const data = used.map(p => ({t: p.minutes, y: p.area})), fit = model ? model.fit(data) : null;
    return {group: g, index, points: mine, used, data, fit};
  });
}
// An uncertainty smaller than the last shown digit gets two significant digits instead of "± 0".
const twoDigits = new Intl.NumberFormat("ru-RU", {maximumSignificantDigits: 2});
const errorText = (value, digits) => value !== 0 && Math.abs(value) < .5 * 10 ** -digits ? twoDigits.format(value) : fmt(value, digits);
const plusMinus = (value, se, digits) => fmt(value, digits) + (se && Number.isFinite(se) ? " ± " + errorText(se, digits) : "");
const compactPlusMinus = (value, se) => compact.format(value) + (se && Number.isFinite(se) ? " ± " + compact.format(se) : "");
function renderKineticTable(results) {
  const model = KINETIC_MODELS[kineticModel], head = el("kineticHead"), body = el("kineticRows");
  head.replaceChildren(); body.replaceChildren();
  const top = htmlNode(head, "tr");
  const unit = kineticUnit() ? calibration.unit : null;
  const heads = !unit ? model?.head : kineticModel === "line" ? ["C при t = 0, " + unit, "Скорость, " + unit + "/мин", "R²"] :
    ["C₀, " + unit, "C∞, " + unit, "k, мин⁻¹", "t½, мин", "R²"];
  for (const name of ["Проба", "Точек", ...(heads ?? ["Модель"])]) htmlNode(top, "th", "", name);
  const width = model?.head.length ?? 1, several = results.length > 1;
  for (const {group, index, points, used, data, fit} of results) {
    const tr = htmlNode(body, "tr");
    const name = htmlNode(tr, "td");
    if (several) {
      const box = htmlNode(name, "input"); box.type = "checkbox"; box.checked = group.pooled !== false;
      box.title = "Учитывать пробу в среднем по пробам (снимите, если это не реплика)"; box.setAttribute("aria-label", "Учитывать " + group.code + " в среднем");
      box.onchange = event => editSamples(p => { if (event.target.checked) delete p.groups[index].pooled; else p.groups[index].pooled = false; });
    }
    const dot = htmlNode(name, "span", "dot"); dot.style.background = SAMPLE_COLORS[index % SAMPLE_COLORS.length];
    name.append(" " + group.code); if(!group.autoCode) I18n.protect(name,group.code);
    htmlNode(tr, "td", "num", used.length + (used.length < points.length ? " из " + points.length : ""));
    const note = text => { const td = htmlNode(tr, "td", "muted fit-note", text); td.colSpan = width; };
    if (!fit) { note("без модели"); continue; }
    if (!fit.ok) { note(fit.reason); continue; }
    if (fit.edge) { note(edgeText(fit, data)); continue; }
    if (kineticModel === "line") {
      htmlNode(tr, "td", "num", compactPlusMinus(fit.intercept, fit.se?.intercept));
      htmlNode(tr, "td", "num", compactPlusMinus(fit.slope, fit.se?.slope));
    } else {
      htmlNode(tr, "td", "num", compact.format(fit.a0));
      htmlNode(tr, "td", "num", compact.format(fit.ainf));
      htmlNode(tr, "td", "num", plusMinus(fit.k, fit.se?.k, 3));
      htmlNode(tr, "td", "num", plusMinus(fit.half, fit.se?.half, 2));
    }
    htmlNode(tr, "td", "num", fmt(fit.r2, 3));
  }
  const summary = several && model ? kineticSummary(results) : null;
  if (summary) {
    const tr = htmlNode(body, "tr", "summary");
    htmlNode(tr, "td", "", "Среднее");
    htmlNode(tr, "td", "num", String(summary.n));
    const td = htmlNode(tr, "td", "fit-note", summary.text); td.colSpan = width;
  }
}
// Mean over the marked samples (usually replicates) and agreement of the scatter with the fit uncertainties.
function kineticSummary(results) {
  const chosen = results.filter(r => r.group.pooled !== false && drawable(r.fit));
  if (chosen.length < 2) return null;
  const pText = p => p === null ? "" : p >= .05 ?
    " Разброс согласуется с погрешностями подгонки (p = " + fmt(p, 2) + ")." :
    " Разброс больше, чем дают погрешности подгонки (p " + (p < .001 ? "< 0,001" : "= " + fmt(p, 3)) + "): пробы различаются, или стоит проверить окна.";
  const tail = " — среднее ± СО между пробами, n = " + chosen.length + ".";
  if (kineticModel === "line") {
    const c = SampleTools.compare(chosen.map(r => ({value: r.fit.slope, se: r.fit.se?.slope})));
    return {n: chosen.length, compare: c, text: "v = " + compact.format(c.mean) + " ± " + compact.format(c.sd) + " " + (kineticUnit() ? calibration.unit : "площадь") + "/мин" + tail + pText(c.p)};
  }
  const c = SampleTools.compare(chosen.map(r => ({value: r.fit.k, se: r.fit.se?.k})));
  const h = SampleTools.compare(chosen.map(r => ({value: r.fit.half, se: r.fit.se?.half})));
  return {n: chosen.length, compare: c, text: "k = " + fmt(c.mean, 3) + " ± " + errorText(c.sd, 3) + " мин⁻¹, t½ = " + fmt(h.mean, 2) + " ± " + errorText(h.sd, 2) +
    " мин" + tail + pText(c.p)};
}

// Table "Reaction time and dilution by position". An empty field means the series schedule and factor 1.
// A column from Excel pasted into a cell fills this and the following positions (a second column pasted into "Time" is the dilution).
const planPositions = plan => plan.groups.flatMap((g, index) => Array.from({length: g.to - g.from + 1}, (_, k) =>
  ({index, group: g, position: g.from + k, scheduled: k * plan.period / 60})));
function setCorrection(plan, field, position, value) {
  plan[field] ??= {};
  if (value === null) delete plan[field][position]; else plan[field][position] = value;
}
const factorText = v => Number.isFinite(v) ? fmt(v, 6) : "";
function correctionInput(row, plan, field, item, list) {
  const input = htmlNode(row, "input"), value = plan[field]?.[item.position];
  const parse = field === "times" ? SampleTools.parseTime : SampleTools.parseFactor;
  const show = v => Number.isFinite(v) ? (field === "times" ? SampleTools.formatTime(v) : displayDecimal(factorText(v))) : "";
  if(field!=="times") input.dataset.decimal="1";
  input.value = show(value);
  input.placeholder = field === "times" ? SampleTools.formatTime(item.scheduled) : "1";
  input.setAttribute("aria-label", (field === "times" ? "Время реакции" : "Разбавление") + ", позиция " + item.position);
  // Editing one cell does not redraw the position table: focus stays, Tab and Enter move to the next cell.
  input.onchange = event => {
    const v = parse(event.target.value);
    if (Number.isNaN(v)) {
      notice(field === "times" ? "Время — «2:30» (мин:с) или «2,5» (мин)." : "Разбавление — число больше нуля, например 1,111 или 10/9.");
      input.value = show(samplePlan()?.[field]?.[item.position]); return;
    }
    timeEditing = true;
    try { editSamples(p => setCorrection(p, field, item.position, v)); } finally { timeEditing = false; }
    input.value = show(v);
  };
  input.onpaste = event => {
    const lines = String(event.clipboardData?.getData("text") ?? "").replace(/[\r\n]+$/, "").split(/\r\n|\r|\n/);
    if (lines.length < 2) return;
    event.preventDefault?.();
    const start = list.indexOf(item), rows = lines.slice(0, list.length - start).map(line => line.split("\t").map(c => c.trim()));
    const values = rows.map(cells => [parse(cells[0]), field === "times" && cells.length > 1 ? SampleTools.parseFactor(cells[1]) : undefined]);
    const wrong = values.findIndex(([a, b]) => Number.isNaN(a) || Number.isNaN(b));
    if (wrong >= 0) { notice("Вставка не выполнена: строка " + (wrong + 1) + " («" + lines[wrong].trim() + "») не распознана."); return; }
    editSamples(p => values.forEach(([a, b], k) => {
      setCorrection(p, field, list[start + k].position, a);
      if (b !== undefined) setCorrection(p, "dilution", list[start + k].position, b);
    }));
    notice("Вставлено значений: " + values.length + " (позиции " + list[start].position + "–" + list[start + values.length - 1].position + ")" +
      (lines.length > values.length ? "; лишние строки (" + (lines.length - values.length) + ") не поместились." : "."));
  };
  return input;
}
function renderTimeRows(plan) {
  if (timeEditing) return;
  const body = el("timeRows");
  body.replaceChildren();
  if (!plan || !el("timesBox").open) return;
  const list = planPositions(plan);
  plan.groups.forEach((g, index) => {
    const head = htmlNode(body, "tr", "group-row"), name = htmlNode(head, "td");
    const dot = htmlNode(name, "span", "dot"); dot.style.background = SAMPLE_COLORS[index % SAMPLE_COLORS.length];
    name.append(" " + g.code); if(!g.autoCode) I18n.protect(name,g.code);
    const span = htmlNode(head, "td", "muted fit-note", "все позиции " + g.from + "–" + g.to + ": разбавление"); span.colSpan = 3;
    const all = htmlNode(htmlNode(head, "td"), "input"), mine = list.filter(i => i.index === index);
    all.placeholder = "все сразу"; all.title = "Множитель для всех позиций пробы; пустое значение снимает разбавление у всех.";
    all.setAttribute("aria-label", "Разбавление для всех позиций пробы " + g.code);
    all.onchange = event => {
      const v = SampleTools.parseFactor(event.target.value);
      if (Number.isNaN(v)) { notice("Разбавление — число больше нуля, например 1,111 или 10/9."); all.value = ""; return; }
      editSamples(p => mine.forEach(i => setCorrection(p, "dilution", i.position, v)));
    };
    for (const item of mine) {
      const tr = htmlNode(body, "tr");
      const sampleCell=htmlNode(tr, "td", "muted", g.code);
      if(!g.autoCode)sampleCell.setAttribute("translate","no");
      htmlNode(tr, "td", "num", String(item.position));
      htmlNode(tr, "td", "num", SampleTools.formatTime(item.scheduled));
      correctionInput(htmlNode(tr, "td"), plan, "times", item, list);
      correctionInput(htmlNode(tr, "td"), plan, "dilution", item, list);
    }
  });
}
const countOf = o => Object.keys(o ?? {}).length;
const positionsWord = n => n + (n % 10 === 1 && n % 100 !== 11 ? " позиции" : " позиций");
// "1–3, 7" for a list of positions.
function rangesText(list) {
  const sorted = [...new Set(list)].sort((a, b) => a - b), parts = [];
  for (const v of sorted) {
    const last = parts.at(-1);
    if (last && v === last[1] + 1) last[1] = v; else parts.push([v, v]);
  }
  return parts.map(([a, b]) => a === b ? String(a) : a + "–" + b).join(", ");
}

// Tool window. Without <dialog> support (old Safari) it is simply shown above the page.
const kineticsOpen = () => !!el("kineticsDialog").open;
function openKinetics() {
  const box = el("kineticsDialog");
  if (!run) return;
  if (!box.open) { if (box.showModal) box.showModal(); else box.open = true; }
  renderKinetics();
}
function closeKinetics() {
  const box = el("kineticsDialog");
  if (box.close) box.close(); else box.open = false;
}
// Channel buttons in the kinetics window: the same channel choice as in the main window.
function renderKineticChannels() {
  const box = el("kineticChannels");
  box.replaceChildren();
  for (const key of Object.keys(run.channels).sort((a, b) => a - b)) {
    const button = htmlNode(box, "button", "", fmt(+key, 8));
    button.type = "button"; button.dataset.mass = key; button.setAttribute("aria-pressed", key === mass);
    button.onclick = () => activateChannel(key);
  }
}

function renderKinetics() {
  el("openKinetics").disabled = !run;
  if (run) renderConcToggle();
  if (!run || !kineticsOpen()) return;
  el("kineticsRun").setAttribute("translate","no");
  el("kineticsRun").textContent = run.name;
  renderKineticChannels();
  const plan = samplePlan(), points = plan ? kineticPoints(plan) : [];
  const own = plan ? countOf(plan.times) : 0, diluted = plan ? Object.values(plan.dilution ?? {}).filter(v => v !== 1).length : 0;
  el("samplesInfo").textContent = !plan ? "Пробы появятся после определения серии." :
    "m/z " + fmt(+mass, 8) + ". Время — по расписанию серии: (позиция − первая позиция пробы) × " + fmt(plan.period, 2) + " с" +
    (own ? "; своё время реакции — у " + positionsWord(own) : "") + (diluted ? "; разбавление — у " + positionsWord(diluted) : "") + ". " +
    (points.length ? "Точек: " + points.length + (points.some(p => p.excluded) ? ", исключено из подгонки: " + points.filter(p => p.excluded).length : "") + "." :
      "В пробах пока нет окон этого канала.");
  renderSampleRows(plan, points);
  renderTimeRows(plan);
  const results = plan ? kineticResults(plan, points) : [];
  drawKinetics(plan, points, results.map(r => r.fit));
  renderKineticTable(results);
  el("kineticTable").hidden = !results.length;
  el("kineticCsv").disabled = !plan || !KINETIC_MODELS[kineticModel] || !peaks.some(p => plans.has(p.source));
}

// Kinetics CSV for the selected model: for each open file with samples and each channel with windows, the parameters per sample.
function kineticCsv() {
  const number = v => Number.isFinite(v) ? String(v).replace(".", ",") : "";
  const model = KINETIC_MODELS[kineticModel], line = kineticModel === "line";
  const rows = [["Исходный CDF", "m/z", "Проба", "Позиции", "Точек в подгонке", "Исключённые позиции", "Поправки", "Величина", "Модель",
    ...(line ? ["b0", "СО b0", "v, величина/мин", "СО v"] : ["A0", "A∞", "k, 1/мин", "СО k", "t½, мин", "СО t½"]), "R²", "Примечание"]];
  const blank = line ? 5 : 7;
  for (const r of runs) {
    const plan = plans.get(r.source);
    if (!plan) continue;
    for (const key of Object.keys(r.channels).sort((a, b) => a - b)) {
      if (!peaks.some(p => p.source === r.source && p.mass === key)) continue;
      const points = kineticPoints(plan, r, key), conc = concShown(key);
      plan.groups.forEach((g, index) => {
        const mine = points.filter(p => p.index === index), used = mine.filter(p => !p.excluded);
        const data = used.map(p => ({t: p.minutes, y: p.area})), fit = model.fit(data);
        const values = !fit.ok ? [...Array(blank).fill(""), fit.reason] : fit.edge ? [...Array(blank).fill(""), edgeText(fit, data)] : line ?
          [number(fit.intercept), number(fit.se?.intercept), number(fit.slope), number(fit.se?.slope), number(fit.r2), ""] :
          [number(fit.a0), number(fit.ainf), number(fit.k), number(fit.se?.k), number(fit.half), number(fit.se?.half), number(fit.r2), ""];
        const own = mine.filter(p => p.manual).map(p => p.position), diluted = mine.filter(p => p.dilution !== 1).map(p => p.position);
        const corrections = [own.length ? "своё время: " + rangesText(own) : "", diluted.length ? "разбавление: " + rangesText(diluted) : ""].filter(Boolean).join("; ");
        rows.push([r.name, number(+key), g.autoCode?I18n.t(g.code):g.code, g.from + "–" + g.to, used.length, mine.filter(p => p.excluded).map(p => p.position).join(", "),
          corrections, conc ? I18n.t("концентрация") + " " + speciesFor(key).name + ", " + I18n.unit(calibration.unit) : I18n.t(diluted.length ? "площадь × разбавление, " : "площадь, ") + I18n.unit(r.unit) + I18n.t(" × с"), model.formula, ...values]);
      });
    }
  }
  const safe = s => /^[\s]*[=+@-]|^[\t\r\n]/.test(s) ? "'" + s : s;
  return "﻿" + rows.map((row,i) => row.map((cell,j) => '"' + safe(String(i&&[0,2,3,5,7,8].includes(j)?cell:I18n.cell(cell))).replaceAll('"', '""') + '"').join(";")).join("\r\n") + "\r\n";
}
// Additional columns of the main CSV: sample, position in the series, time from the start of the sample.
function sampleColumns() {
  if (!peaks.some(p => plans.has(p.source))) return null;
  const number = v => String(v).replace(".", ",");
  return {header: ["Проба", "Позиция в серии", "Время от начала пробы, мин", "Источник времени", "Разбавление ×", "Площадь × разбавление"], cells: (p, r) => {
    const place = SampleTools.placeOf(plans.get(r.source), r.seconds, p);
    if (!place) return ["", "", "", "", "", ""];
    const signal = r.channels[p.mass], area = PeakTools.integrate(r.seconds, signal, p.start, p.end, PeakTools.peakBase(r.seconds, signal, p)).area;
    return [plans.get(r.source).groups[place.index]?.autoCode?I18n.t(place.code):place.code, place.position, number(place.minutes), place.manual ? "задано" : "расписание", number(place.dilution), number(area * place.dilution)];
  }};
}

function setupKinetics() {
  el("kineticModel").onchange = event => { kineticModel = event.target.value; renderKinetics(); };
  el("timesBox").ontoggle = () => renderTimeRows(samplePlan());
  el("openKinetics").onclick = openKinetics;
  el("closeKinetics").onclick = closeKinetics;
  el("kineticUndo").onclick = () => el("undo").click();
  el("kineticRedo").onclick = () => el("redo").click();
  el("addSample").onclick = () => {
    const plan = samplePlan();
    if (!plan) return;
    remember();
    const last = plan.groups.at(-1)?.to ?? 0;
    plan.groups.push({autoCode:true,code: "Проба " + (plan.groups.length + 1), from: last + 1, to: last + 1});
    change(); renderKinetics();
  };
  el("suggestSamples").onclick = () => {
    const plan = samplePlan(), count = el("positions").valueAsNumber;
    if (!plan || !(count >= 1)) return;
    remember();
    plan.groups = SampleTools.suggest(run.name, count, positionsFromText(el("omit").value));
    change(); renderKinetics();
    notice("Пробы предложены по имени файла: " + plan.groups.map(g => g.code + " " + g.from + "–" + g.to).join(", ") + ". Проверьте позиции.");
  };
  el("kineticCsv").onclick = () => download(kineticCsv(), "ChromatoLab-kinetics.csv", "text/csv;charset=utf-8");
}
