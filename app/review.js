"use strict";
// Series overview: area profile, window cards, filters, batch proposals and keys.
// The script only declares functions. The page state (run, mass, peaks, selected…) lives in viewer.js,
// and setupReview() is called from viewer.js after its initialization.
const SVG_NS = "http://www.w3.org/2000/svg";
const candidates = new Map();      // window id → result of SeriesTools.propose (not saved in JSON)
let reviewFilter = "all", reviewView = "cards", reviewScale = "own";
const rtChoice = new Map(), rtAuto = new Map();   // source → "auto" | m/z | "window"; source → default m/z
const reviewFilters = {
  all: {name: "Все", test: () => true},
  attention: {name: "Требуют внимания", test: e => e.attention},
  open: {name: "Не проверены", test: e => SeriesTools.unreviewed(e.p)},
  checked: {name: "Проверено", test: e => e.p.review === "checked"},
  background: {name: "Фон", test: e => e.p.review === "background"},
  second: {name: "Второй максимум", test: e => !!(e.a.second || e.a.beyond)},
  base: {name: "База спорная", test: e => !!e.a.base?.disputed},
};
const baseNames = {level: "уровень фона", line: "прямая через границы", skim: "срез по хвосту соседа"};
// Short note about a disputed baseline for the card and CSV: which baseline is used now and how the area would change with the other one.
const baseNote = a => "база спорная: с базой «" + baseNames[a.base.otherMode] + "» площадь " +
  (a.base.other <= 0 ? "≤ 0" : a.base.change === null ? fmt(a.base.other, 0) : signedPercent(a.base.change)) +
  (a.base.lean ? ", вероятно, верна " + (a.base.lean === a.base.otherMode ? "она" : "текущая") : a.base.cause === "negative" ? ", не подходит ни одна" : "");
// Batch choice of the baseline applies to unconfirmed windows (checked and background windows are not touched).
const batchBase = e => e.a.base?.disputed && e.p.review !== "checked" && e.p.review !== "background";
// A second maximum next to the peak (SeriesTools.secondary / beyond) questions the limits set by the program.
// After a manual edit of a limit (including the "Limit in the valley" / "Include second maximum" buttons) the decision is the
// user's, and the note is no longer shown.
const automaticBounds = p => p.origin !== "manual" && p.origin !== "copy";
// A batch decision about the second maximum applies only to unconfirmed windows without other notes: windows with RT out of line,
// apex at a limit, a slope and so on may enclose the wrong peak and are reviewed one by one.
const batchSecond = e => (e.a.second || e.a.beyond) && e.p.review !== "checked" && e.p.review !== "background" &&
  e.a.flags.every(f => f === "second" || f === "beyond");
function neighbourPeaks(r, signal, p, level) {
  if (!automaticBounds(p)) return {second: null, beyond: null};
  return {second: SeriesTools.secondary(r.seconds, signal, p.start, p.end, level),
          beyond: SeriesTools.beyond(r.seconds, signal, p.start, p.end, level)};
}
const statusColor = {manual: "#4c74ab", draft: "#cf8f2e", checked: "#178a5c", background: "#8d9c9a"};
const shortState = {manual: "ручная", draft: "черновик", checked: "проверено", background: "фон"};
const compact = new Intl.NumberFormat("ru-RU", {notation: "compact", maximumSignificantDigits: 3});
const signedSeconds = v => (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v), 1) + " с";
const signedPercent = v => (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v), Math.abs(v) < 10 ? 1 : 0) + " %";

// SVG has no hidden property (only HTML elements do), so the plot is hidden via display.
const showSvg = (node, visible) => { node.style.display = visible ? "" : "none"; };
function svgNode(parent, tag, attrs, text) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
}
function htmlNode(parent, tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node;
}

// Bands between signal and baseline: [above the baseline, below the baseline]. Shared by the main plot and the cards.
function areaPaths(signal, baseline, from, to, x, y) {
  const fills = [[], []];
  const strip = (xa, xb, sa, sb, ba, bb, negative) =>
    fills[Number(negative)].push("M" + xa + " " + sa + "L" + xb + " " + sb + " " + xb + " " + bb + " " + xa + " " + ba + "Z");
  for (let i = from; i < to; i++) {
    const xa = x(i), xb = x(i + 1), ba = baseline(i), bb = baseline(i + 1);
    const da = signal[i] - ba, db = signal[i + 1] - bb;
    if (da * db < 0) {
      const f = da / (da - db), xc = xa + (xb - xa) * f, yc = y(ba + (bb - ba) * f);
      strip(xa, xc, y(signal[i]), yc, y(ba), yc, da < 0);
      strip(xc, xb, yc, y(signal[i + 1]), yc, y(bb), db < 0);
    } else {
      strip(xa, xb, y(signal[i]), y(signal[i + 1]), y(ba), y(bb), da + db < 0);
    }
  }
  return fills.map(parts => parts.join(""));
}

function freshCandidate(p) {
  const c = candidates.get(p.id);
  return c && c.source === p.source && c.mass === p.mass && SeriesTools.fresh(c, p) ? c : null;
}
function storeCandidate(p) {
  const c = SeriesTools.propose(run.seconds, run.channels[p.mass], p.start, p.end, {}, p.base);
  candidates.set(p.id, {...c, source: p.source, mass: p.mass});
}
// A draft can be accepted in batch if the fresh proposal has no notes and the window RT is in line:
// with a shifted RT the window most likely holds another signal, and the proposal may have enclosed it.
const readyToAccept = e => e.p.review === "draft" && SeriesTools.confident(e.c) && !e.a.flags.includes("rt");
// Reference channel for RT of series r and channel key. null means comparison with the window center.
function rtReference(r, key) {
  if (!rtAuto.has(r.source)) rtAuto.set(r.source, SeriesTools.seriesReference(r.seconds, r.channels));
  const choice = rtChoice.get(r.source) ?? "auto";
  const ref = choice === "auto" ? rtAuto.get(r.source) : choice;
  return ref === "window" || ref === key || !Object.hasOwn(r.channels, ref) ? null : ref;
}
// Assessment of the windows of one channel of a series together with the RT check. Used by the overview and the CSV export.
function assessChannel(r, key, list) {
  const signal = r.channels[key], ref = rtReference(r, key);
  // The RT check applies only to an injection series (a series plan exists): in a file with single peaks, the windows of a channel are different species.
  // For a channel with shifted windows (plan.shifts) the apex of the reference channel is searched in scans shifted by the difference of the shifts.
  const plan = plans.get(r.source), lag = ref ? SampleTools.shiftOf(plan, key) - SampleTools.shiftOf(plan, ref) : 0;
  const rt = plan ? SeriesTools.rtCheck(r.seconds, signal, ref ? r.channels[ref] : null, list, lag) : null;
  return list.map(p => {
    const level = PeakTools.peakBase(r.seconds, signal, p);
    const a = SeriesTools.assess(r.seconds, signal, p.start, p.end, level);
    // Overview notes only: they do not affect automatic processing or batch acceptance (confident).
    Object.assign(a, neighbourPeaks(r, signal, p, level));
    if (a.second) a.flags.push("second");
    if (a.beyond) a.flags.push("beyond");
    const deviation = rt?.deviations.get(p.id);
    if (deviation !== undefined && Math.abs(deviation) > rt.tolerance) a.flags.push("rt");
    a.rt = deviation === undefined ? null : {deviation, offset: rt.offsets.get(p.id), center: rt.center, tolerance: rt.tolerance, ref};
    a.base = p.review === "background" ? null : SeriesTools.baseDispute(r.seconds, signal, p.start, p.end, p.base);
    return {p, a};
  });
}
function reviewEntries(withConcentrations=true) {
  if (!run) return [];
  const list = channelPeaks().sort((a, b) => a.start - b.start || a.id - b.id);
  return assessChannel(run, mass, list).map(({p, a}) => {
    const c = freshCandidate(p);
    const {c:concentration,warnings,info}=withConcentrations && calibration ? concentrationReview(p,run,a.base) : {c:null,warnings:[]};
    return {p,a,c,concentration,warnings,info:info??[],notes:[...SeriesTools.notes(a,c),...(a.base?.disputed?[baseNote(a)]:[]),...warnings],
      attention:SeriesTools.attention(p,a,c) || (SeriesTools.unreviewed(p) && warnings.length>0)};
  });
}
// For CSV: notes taking the whole channel series into account, one computation per channel.
function exportAnnotator() {
  const cache = new Map();
  return (p, r) => {
    const key = r.source + "|" + p.mass;
    if (!cache.has(key)) {
      const list = peaks.filter(q => q.source === r.source && q.mass === p.mass);
      cache.set(key, new Map(assessChannel(r, p.mass, list).map(({p: q, a}) => [q.id, a])));
    }
    const a = cache.get(key).get(p.id);
    const review = concentrationReview(p, r, a.base);
    return {sensitivity: a.sensitivity, notes: [...SeriesTools.notes(a, null), ...(a.base?.disputed ? [baseNote(a)] : []),
      ...review.warnings, ...(review.info ?? [])].join("; ")};
  };
}
const visibleEntries = (entries = reviewEntries()) => entries.filter(reviewFilters[reviewFilter].test);

// Neighboring window in time order among those shown by the filter. Also works
// when the current window has dropped out of the filter after a status change.
function neighbor(delta) {
  const list = visibleEntries().map(e => e.p), p = current();
  if (!p) return delta > 0 ? list[0] : list.at(-1);
  const after = q => q.start > p.start || (q.start === p.start && q.id > p.id);
  const before = q => q.start < p.start || (q.start === p.start && q.id < p.id);
  return delta > 0 ? list.find(after) : list.findLast(before);
}
function openPeak(p, scroll) {
  selected = p.id; focusPeak(p); render();
  if (scroll) graph.scrollIntoView?.({block: "nearest", behavior: "smooth"});
}
function navigate(delta) {
  const target = neighbor(delta);
  if (target) openPeak(target, false);
  else notice(delta > 0 ? "Это последнее окно в текущем фильтре." : "Это первое окно в текущем фильтре.");
}
function setReview(state, advance) {
  const p = current();
  if (!p) return;
  const target = advance ? neighbor(1) : null;
  if (p.review !== state) { remember(); p.review = state; change(); }
  if (target) openPeak(target, false);
  else { render(); if (advance) notice("Статус сохранён. Дальше в этом фильтре окон нет."); }
}

// Shows the fresh proposal of the selected window on the main plot (called from render()).
function restoreCandidate() {
  const p = current(), c = p && freshCandidate(p);
  if (!c) return;
  if (c.code) { el("suggestInfo").textContent = c.reason; return; }
  suggestion = {start: c.start, end: c.end};
  const parts = ["Фиолетовый пунктир: " + fmt(run.seconds[c.start], 4) + "–" + fmt(run.seconds[c.end], 4) + " с.",
    "Площадь " + fmt(c.area, 4) + " " + run.unit + " × с" + (c.change === null ? "." : " (" + signedPercent(c.change) + " к текущей).")];
  if (c.sensitivity !== null)
    parts.push("Расширение границ на " + SeriesTools.SHIFT + " скана меняет её на " + fmt(c.sensitivity, 1) + " %.");
  if (c.flags.length) parts.push("Замечания: " + c.flags.map(f => SeriesTools.flagText[f]).join(", ") + ".");
  el("suggestInfo").textContent = parts.join(" ");
  el("proposal").hidden = false;
}

function peakNotes(entry) {
  const parts = [...entry.warnings];
  if (entry.a.sensitivity !== null)
    parts.push("Расширение границ на " + SeriesTools.SHIFT + " скана: " + fmt(entry.a.sensitivity, 1) + " % площади.");
  if (entry.a.flags.length) parts.push("Замечания: " + entry.a.flags.map(f => SeriesTools.flagText[f]).join(", ") + ".");
  const base = entry.a.base;
  if (base?.disputed) {
    const vs = mode => mode === base.mode ? "" : base.current > 0 && base.areas[mode] > 0 ? " (" + signedPercent((base.areas[mode] - base.current) / base.current * 100) + ")" : "";
    parts.push("База спорная: сейчас «" + baseNames[base.mode] + "». Площадь с базой «уровень фона» — " + fmt(base.areas.level, 0) + vs("level") +
      ", «прямая через границы» — " + fmt(base.areas.line, 0) + vs("line") + ", «срез по хвосту соседа» — " + fmt(base.areas.skim, 0) + vs("skim") + ". " +
      ({negative: "Площадь с одной из баз не больше нуля: край окна, похоже, лежит на склоне другого пика, и базы этот склон не отделяют. Площадь приблизительна; при возможности сдвиньте границу к фону.",
        tail: "За " + (base.side > 0 ? "правой" : "левой") + " границей сигнал опускается к фону: окно, похоже, обрезает " + (base.side > 0 ? "хвост" : "начало") +
          " этого пика. Ближе, вероятно, уровень фона; точнее — раздвинуть границу до фона.",
        valley: "Граница в долине у соседнего пика: ближе, вероятно, уровень фона — это разделение перпендикуляром из долины, при котором потери и захваты соседей почти гасятся.",
        rider: "Пик сидит на " + (base.side > 0 ? "фронте" : "хвосте") + " соседнего пика с хвостом: уровень фона захватывает этот хвост (площадь завышена), прямая через границы срезает сам пик (занижена). " +
          "Ближе, вероятно, срез по хвосту соседа — экспонента через сигнал на границах окна к уровню фона, как принято для таких пиков (exponential skim). " +
          "Точной площади здесь нет ни у одного способа: в проверке на синтетических пиках срез занижал площадь маленького пика на хвосте в среднем на 11 % (у 5 % окон — больше чем на 30 %), а уровень фона завышал её почти вдвое.",
        rise: "За " + (base.side > 0 ? "правой" : "левой") + " границей сигнал к фону не возвращается" + (base.lean === "skim"
          ? " и растёт выпукло, как спад большого соседнего пика. Ближе, вероятно, срез по хвосту соседа (экспонента к уровню фона; если фон рядом дрейфует, задайте уровень вручную)."
          : ", подъём почти линейный: похоже на дрейф фона. Ближе, вероятно, прямая через границы.")}[base.cause] ??
        "Край окна не на фоне. Если там хвост этого же пика, ближе обычно уровень фона; если дрейф или склон соседа — прямая через границы.") +
      " Это подсказка, а не решение: базу выбираете вы — список «База окна» ниже, для всех таких окон канала — фильтр «База спорная».");
  }
  for (const line of entry.info ?? []) parts.push(line);
  const second = entry.a.second;
  if (second) parts.push("Второй максимум " + (second.side > 0 ? "после" : "до") + " вершины (" + fmt(run.seconds[second.top], 4) +
    " с): граница в долине (" + fmt(run.seconds[second.valley], 4) + " с) меняет площадь на " + signedPercent(second.change) +
    ". " + (second.overlap ? "Пики сильно перекрыты (долина выше 10 % высоты)." : "Пики почти разделены.") +
    " Если это то же вещество или пики решено считать вместе — оставьте, если другое — граница в долине; решите одинаково для всего канала (фильтр «Второй максимум»).");
  const outside = entry.a.beyond;
  if (outside) parts.push("Второй максимум сразу за " + (outside.side > 0 ? "концом" : "началом") + " окна (" + fmt(run.seconds[outside.top], 4) +
    " с), пик к фону между ними не возвращается: если включить его (граница " + fmt(run.seconds[outside.stop], 4) + " с), площадь изменится на " +
    signedPercent(outside.change) + ". Пики сильно перекрыты. Если это то же вещество или пики решено считать вместе — включите; решите одинаково для всего канала (фильтр «Второй максимум»).");
  const rt = entry.a.rt;
  if (rt) {
    const base = rt.ref ? "RT относительно m/z " + fmt(+rt.ref, 8) : "RT относительно центра окна";
    parts.push(base + ": " + signedSeconds(rt.offset) + ", обычно " + signedSeconds(rt.center) +
      ", допуск ±" + fmt(rt.tolerance, 1) + " с.");
  }
  if (entry.p.origin) parts.push("Границы: " + PeakTools.origins[entry.p.origin].toLowerCase() + ".");
  return parts.join(" ");
}

function syncRtReference() {
  const box = el("rtRef");
  if (box.dataset.source === run.source) return;
  box.dataset.source = run.source;
  box.replaceChildren();
  if (!rtAuto.has(run.source)) rtAuto.set(run.source, SeriesTools.seriesReference(run.seconds, run.channels));
  box.add(new Option("авто · m/z " + fmt(+rtAuto.get(run.source), 8), "auto"));
  for (const key of Object.keys(run.channels).sort((a, b) => a - b)) box.add(new Option("m/z " + fmt(+key, 8), key));
  box.add(new Option("центр окна", "window"));
  box.value = rtChoice.get(run.source) ?? "auto";
}
// How many windows need attention on each channel of the series. The button opens the channel with the "Need attention" filter,
// so that doubtful windows of all channels can be checked in a row without switching channels by hand.
function renderChannelAttention() {
  const box = el("attentionByChannel");
  box.replaceChildren();
  const shown = mass, items = [];
  for (const key of Object.keys(run.channels).sort((a, b) => a - b)) {
    mass = key;
    const n = channelPeaks().length ? reviewEntries().filter(e => e.attention).length : 0;
    if (n) items.push([key, n]);
  }
  mass = shown;
  box.hidden = !items.length;
  if (!items.length) return;
  htmlNode(box, "span", "label", "Требуют внимания по каналам:");
  for (const [key, n] of items) {
    const button = htmlNode(box, "button", "", "m/z " + fmt(+key, 8) + " · " + n);
    button.dataset.mass = key;
    button.setAttribute("aria-pressed", key === mass && reviewFilter === "attention");
    button.onclick = () => { reviewFilter = "attention"; activateChannel(key); };
  }
}
function renderReview(entries = reviewEntries()) {
  if (!run) return;
  syncRtReference();
  renderChannelAttention();
  const counts = Object.fromEntries(Object.entries(reviewFilters).map(([k, f]) => [k, entries.filter(f.test).length]));
  for (const button of el("filters").children) {
    const key = button.dataset.filter;
    button.textContent = reviewFilters[key].name + " · " + counts[key];
    button.setAttribute("aria-pressed", key === reviewFilter);
  }
  const shown = visibleEntries(entries);
  el("openCount").textContent=counts.open+" / "+entries.length;
  el("flagCount").textContent=String(counts.attention);
  el("firstOpen").disabled=!counts.open;
  el("firstFlag").disabled=!counts.attention;
  el("firstOpen").setAttribute("aria-pressed",reviewFilter==="open");
  el("firstFlag").setAttribute("aria-pressed",reviewFilter==="attention");
  el("activeFilter").textContent=reviewFilters[reviewFilter].name+" · "+shown.length;
  el("clearFilter").hidden=reviewFilter==="all";
  el("firstShown").hidden=!!current() || !shown.length;
  const drafts = entries.filter(e => e.p.review === "draft");
  const ready = drafts.filter(readyToAccept);
  el("suggestAll").disabled = !drafts.length;
  el("acceptAll").disabled = !ready.length;
  el("acceptAll").textContent = "Принять уверенные · " + ready.length;
  el("markShown").disabled = !shown.some(e => SeriesTools.unreviewed(e.p));
  el("viewCards").setAttribute("aria-pressed", reviewView === "cards");
  el("viewTable").setAttribute("aria-pressed", reviewView === "table");
  el("cards").hidden = reviewView !== "cards" || !shown.length;
  el("tableView").hidden = reviewView !== "table" || !shown.length;
  el("cardScaleBox").hidden = reviewView !== "cards";
  showSvg(el("profile"), entries.length);
  el("empty").hidden = !!shown.length;
  el("empty").textContent = entries.length ? "В этом фильтре окон нет." :
    "В этом канале пока нет окон. Разметьте пик на графике или создайте окна по шаблону серии.";
  const entry = entries.find(e => e.p.id === selected);
  el("peakNotes").dataset.alert = String(!!entry?.attention);
  el("peakNotes").textContent = entry ? peakNotes(entry) : "";
  el("secondBox").hidden = !entry?.a.second && !entry?.a.beyond;
  el("cutSecond").hidden = !entry?.a.second;
  el("addSecond").hidden = !entry?.a.beyond;
  // Batch decision about the second maximum for the shown windows of the channel in the "Second maximum" filter.
  const open = shown.filter(batchSecond);
  const cuts = open.filter(e => e.a.second).length, adds = open.filter(e => e.a.beyond).length;
  el("secondBatch").hidden = reviewFilter !== "second" || !shown.length;
  el("together").disabled = !open.length; el("together").textContent = "Считать вместе · " + open.length + (adds ? " (расширить " + adds + ")" : "");
  el("apart").disabled = !open.length; el("apart").textContent = "Считать раздельно · " + open.length + (cuts ? " (сузить " + cuts + ")" : "");
  // Batch choice of the baseline in the "Disputed baseline" filter.
  const disputed = shown.filter(batchBase), modeOf = p => p.base?.mode === "level" || p.base?.mode === "skim" ? p.base.mode : "line";
  el("baseBatch").hidden = reviewFilter !== "base" || !shown.length;
  for (const [id, mode] of [["baseLevel", "level"], ["baseLine", "line"]]) {
    const n = disputed.filter(e => modeOf(e.p) !== mode).length;
    el(id).disabled = !n; el(id).textContent = "Всем: " + baseNames[mode] + " · " + n;
  }
  const hinted = disputed.filter(e => e.a.base.lean && e.a.base.lean !== modeOf(e.p)).length;
  el("baseHint").disabled = !hinted; el("baseHint").textContent = "По подсказке · " + hinted;
  if (entry) {
    const position = shown.findIndex(e => e.p.id === selected);
    el("navInfo").textContent = position >= 0 ? "Окно " + (position + 1) + " из " + shown.length +
      (reviewFilter === "all" ? "" : " · «" + reviewFilters[reviewFilter].name + "»") :
      "Не входит в фильтр «" + reviewFilters[reviewFilter].name + "»";
  } else el("navInfo").textContent = "";
  drawProfile(entries, new Set(shown.map(e => e.p.id)));
  if (reviewView === "cards") drawCards(shown);
}

function drawProfile(entries, shownIds) {
  const box = el("profile");
  box.replaceChildren();
  if (!entries.length) return;
  const times = run.seconds;
  const w = Math.max(box.clientWidth, 240), h = Math.max(box.clientHeight, 120);
  const l = w < 600 ? 58 : 76, r = w - 14, t = 12, b = h - 26;
  box.setAttribute("viewBox", [0, 0, w, h].join(" "));
  const mid = e => (times[e.p.start] + times[e.p.end]) / 2;
  let tmin = Math.min(...entries.map(mid)), tmax = Math.max(...entries.map(mid));
  const tpad = Math.max(20, (tmax - tmin) * .02);
  tmin -= tpad; tmax += tpad;
  const concentrations=concShown();
  const value=e=>concentrations?e.concentration?.value:e.a.area;
  box.setAttribute("aria-label",concentrations?"Концентрация по времени серии":"Площадь по времени серии");
  const values = concentrations?entries.map(value).filter(Number.isFinite):entries.flatMap(e => e.c?.area !== undefined ? [e.a.area, e.c.area] : [e.a.area]);
  let low = Math.min(0, ...values), high = Math.max(0, ...values);
  if (high === low) high = low + 1;
  const pad = (high - low) * .08;
  low = low < 0 ? low - pad : low; high += pad;
  const x = s => l + (s - tmin) / (tmax - tmin) * (r - l), y = v => b - (v - low) / (high - low) * (b - t);
  for (let k = 0; k <= 3; k++) {
    const v = low + (high - low) * k / 3;
    svgNode(box, "line", {x1: l, x2: r, y1: y(v), y2: y(v), stroke: "#e1e9e5"});
    svgNode(box, "text", {x: l - 6, y: y(v) + 4, "text-anchor": "end"}, compact.format(v));
  }
  if (low < 0) svgNode(box, "line", {x1: l, x2: r, y1: y(0), y2: y(0), stroke: "#9fb2ad"});
  const ticks = w < 560 ? 3 : 6;
  for (let k = 0; k <= ticks; k++) {
    const s = tmin + (tmax - tmin) * k / ticks;
    svgNode(box, "text", {x: x(s), y: h - 6, "text-anchor": k === 0 ? "start" : k === ticks ? "end" : "middle"}, fmt(s / 60, 1));
  }
  svgNode(box, "text", {x: r, y: t + 10, "text-anchor": "end", class: "axis-note"}, (concentrations?"концентрация, "+calibration.unit:"площадь, "+run.unit+" × с")+" · время, мин");
  let segment=[];
  function finishSegment(){
    if(segment.length>1)svgNode(box,"polyline",{points:segment.join(" "),fill:"none",stroke:"#b9cbc5","stroke-width":1.2});
    segment=[];
  }
  for(const e of entries){
    if(Number.isFinite(value(e)))segment.push(x(mid(e)).toFixed(1)+","+y(value(e)).toFixed(1));
    else finishSegment();
  }
  finishSegment();
  for (const e of entries) {
    if(!Number.isFinite(value(e)))continue;
    const cx = x(mid(e)), cy = y(value(e)), dim = !shownIds.has(e.p.id);
    const group = svgNode(box, "g", {opacity: dim ? .28 : 1, class: "pt"});
    if (!concentrations && e.c && e.c.area !== undefined) {
      svgNode(group, "line", {x1: cx, x2: cx, y1: cy, y2: y(e.c.area), stroke: "#74439b", "stroke-dasharray": "3 2"});
      svgNode(group, "circle", {cx, cy: y(e.c.area), r: 3.4, fill: "white", stroke: "#74439b", "stroke-width": 1.5});
    }
    const active = e.p.id === selected;
    svgNode(group, "circle", {cx, cy, r: active ? 6.5 : 4.2, fill: statusColor[e.p.review ?? "manual"],
      stroke: active ? "#163537" : e.attention ? "#b8452e" : "white", "stroke-width": active || e.attention ? 2 : 1});
    const tip=svgNode(group, "title", {}, (e.p.label || "Окно " + e.p.id) + "\n"+(concentrations?concText(value(e))+" "+calibration.unit:"Площадь "+fmt(e.a.area,0)+" "+run.unit+" × с")+"\n" +
      PeakTools.states[e.p.review ?? "manual"] + (e.notes.length ? " · " + e.notes.join(", ") : ""));
    if(!e.p.autoLabel && e.p.label) I18n.protect(tip,e.p.label);
    // Invisible large target so that a point can be hit without precise aiming.
    const hit = svgNode(group, "circle", {cx, cy, r: 10, fill: "transparent"});
    hit.onclick = () => openPeak(e.p, true);
  }
}

function drawCards(shown) {
  const box = el("cards"), times = run.seconds, signal = run.channels[mass];
  box.replaceChildren();
  const W = 160, H = 64, P = 3;
  const region = p => {
    const margin = Math.max(3, Math.ceil((p.end - p.start) * .35));
    return [Math.max(0, p.start - margin), Math.min(times.length - 1, p.end + margin)];
  };
  let shared = null;
  if (reviewScale === "shared") {
    shared = [Infinity, -Infinity];
    for (const e of shown) {
      const [a, b] = region(e.p);
      for (let i = a; i <= b; i++) { shared[0] = Math.min(shared[0], signal[i]); shared[1] = Math.max(shared[1], signal[i]); }
    }
  }
  for (const e of shown) {
    const p = e.p, [a, b] = region(p), m = PeakTools.integrate(times, signal, p.start, p.end, PeakTools.peakBase(times, signal, p));
    let [low, high] = shared ?? [Infinity, -Infinity];
    if (!shared) for (let i = a; i <= b; i++) { low = Math.min(low, signal[i]); high = Math.max(high, signal[i]); }
    low = Math.min(low, m.baseline(p.start), m.baseline(p.end));
    high = Math.max(high, m.baseline(p.start), m.baseline(p.end));
    if (high === low) high = low + 1;
    // Numbers, not strings: areaPaths() computes the intersections with the baseline from them.
    const x = i => Math.round((P + (times[i] - times[a]) / (times[b] - times[a]) * (W - 2 * P)) * 100) / 100;
    const y = v => Math.round((H - P - (v - low) / (high - low) * (H - 2 * P)) * 100) / 100;
    const state = p.review ?? "manual";
    const card = htmlNode(box, "button", "card st-" + state + (p.id === selected ? " active" : "") + (e.attention ? " warn" : ""));
    card.type = "button";
    card.dataset.id = String(p.id);
    if (p.id === selected) card.setAttribute("aria-current", "true");
    card.setAttribute("aria-label", (p.label || "Окно " + p.id) + ", " + PeakTools.states[state] +
      ", площадь " + fmt(e.a.area, 0) + (e.notes.length ? ", " + e.notes.join(", ") : ""));
    if(p.label&&!p.autoLabel)I18n.protect(card,p.label);
    card.onclick = () => openPeak(p, true);
    const spark = document.createElementNS(SVG_NS, "svg");
    spark.setAttribute("viewBox", "0 0 " + W + " " + H);
    spark.setAttribute("preserveAspectRatio", "none");
    spark.setAttribute("aria-hidden", "true");
    card.append(spark);
    const [positive, negative] = areaPaths(signal, m.baseline, p.start, p.end, x, y);
    if (positive) svgNode(spark, "path", {d: positive, fill: "#99d6bc"});
    if (negative) svgNode(spark, "path", {d: negative, fill: "#adcaf2"});
    svgNode(spark, "line", {x1: x(p.start), x2: x(p.end), y1: y(m.baseline(p.start)), y2: y(m.baseline(p.end)),
      stroke: "#a3552d", "stroke-dasharray": "3 2", "vector-effect": "non-scaling-stroke"});
    if (e.c && e.c.start !== undefined) {
      for (const i of [e.c.start, e.c.end])
        svgNode(spark, "line", {x1: x(i), x2: x(i), y1: 0, y2: H, stroke: "#74439b", "stroke-dasharray": "3 2", "vector-effect": "non-scaling-stroke"});
    }
    const points = [];
    for (let i = a; i <= b; i++) points.push(x(i) + "," + y(signal[i]));
    svgNode(spark, "polyline", {points: points.join(" "), fill: "none", stroke: "#11756a", "stroke-width": 1.3, "vector-effect": "non-scaling-stroke"});
    const head = htmlNode(card, "span", "card-head");
    const titleNode=htmlNode(head, "span", "card-title", p.label || "Окно " + p.id);
    if(p.label&&!p.autoLabel)titleNode.setAttribute("translate","no");
    htmlNode(head, "span", "card-state", shortState[state]);
    const values = htmlNode(card, "span", "card-values");
    htmlNode(values, "span", "", concShown()?concText(e.concentration?.value)+" "+calibration.unit:compact.format(e.a.area));
    htmlNode(values, "span", "", e.a.apex === null ? "RT —" : "RT " + fmt(times[e.a.apex] / 60, 3));
    // First the fresh proposal (it will replace the current limits), then notes on the current limits.
    const proposal = e.c && e.c.start !== undefined && !e.c.flags.length && e.c.change !== null;
    const note = [proposal ? "предложение " + signedPercent(e.c.change) : "", ...e.notes].filter(Boolean).join(" · ");
    card.title = note;
    htmlNode(card, "span", "card-note" + (proposal ? " proposal" : ""), note || " ");
  }
  // Scroll only the card list, not the whole page: otherwise the keys would move away from the main plot.
  const active = box.querySelector?.(".card.active");
  if (active) {
    const a = active.getBoundingClientRect(), c = box.getBoundingClientRect();
    if (a.top < c.top) box.scrollTop -= c.top - a.top + 4;
    else if (a.bottom > c.bottom) box.scrollTop += a.bottom - c.bottom + 4;
  }
}

function suggestAllDrafts() {
  const drafts = channelPeaks().filter(p => p.review === "draft");
  if (!drafts.length) return;
  for (const p of drafts) storeCandidate(p);
  const results = drafts.map(p => candidates.get(p.id));
  const withBounds = results.filter(c => c.start !== undefined);
  const sure = reviewEntries().filter(readyToAccept).length;
  const reasons = {};
  for (const c of results) if (c.code) reasons[c.code] = (reasons[c.code] ?? 0) + 1;
  const reasonText = Object.entries(reasons).map(([k, n]) => SeriesTools.candidateText[k] + " — " + n).join(", ");
  el("reviewInfo").textContent = "Черновиков: " + drafts.length + ". Уверенных предложений: " + sure +
    ". С замечаниями: " + (withBounds.length - sure) + ". Без предложения: " + (results.length - withBounds.length) +
    (reasonText ? " (" + reasonText + ")" : "") + ". На графике и в карточках предложения показаны фиолетовым пунктиром. " +
    "Принятие меняет только границы. Статус остаётся «Черновик» до вашей проверки.";
  render();
}
function acceptConfident() {
  const ready = reviewEntries().filter(readyToAccept).map(e => e.p);
  if (!ready.length) return;
  remember();
  for (const p of ready) {
    const c = freshCandidate(p);
    p.start = c.start; p.end = c.end; p.origin = "proposal";
  }
  change(); render();
  el("reviewInfo").textContent = "Приняты предложенные границы для " + ready.length + " черновиков. Кнопка «Отменить» вернёт их одним действием.";
}
// One decision about the second maximum for all shown windows of the filter (except checked and background), as one undo step.
// "Together": a hump beyond the limit is included, a hump inside the window stays; "separately": a limit inside the window moves to the valley,
// a hump beyond the limit stays outside. Decided windows get the origin "manual", the hump note is no longer
// shown for them, other notes (RT, slope and so on) remain.
function applySecond(together) {
  const shown = visibleEntries(), list = shown.filter(batchSecond);
  if (!list.length) return;
  const left = shown.filter(e => (e.a.second || e.a.beyond) && !batchSecond(e)).length;
  remember();
  let moved = 0;
  for (const {p, a} of list) {
    const x = together ? a.beyond : a.second;
    if (x) { p[x.side > 0 ? "end" : "start"] = together ? x.stop : x.valley; moved++; }
    p.origin = "manual";
  }
  change(); render();
  el("reviewInfo").textContent = (together ? "Второй максимум считается вместе с пиком: расширено окон " : "Второй максимум считается отдельно: сужено окон ") +
    moved + ", без изменения границ подтверждено " + (list.length - moved) + "." +
    (left ? " Окна с другими замечаниями или уже проверенные (" + left + ") не тронуты — их решите по одному." : "") + " «Отменить» вернёт всё одним действием.";
}
// One baseline for all shown windows of the "Disputed baseline" filter (except checked and background), as one undo step.
// mode "hint" is the baseline the hint points to (SeriesTools.baseDispute: lean); windows without a hint do not change.
function applyBase(mode) {
  const shown = visibleEntries(), list = shown.filter(batchBase);
  if (!list.length) return;
  remember();
  let changed = 0;
  for (const {p, a} of list) {
    const target = mode === "hint" ? a.base.lean : mode;
    if (!target) continue;
    if (setBase(p, target)) changed++;
    if (candidates.has(p.id)) { if (SeriesTools.fresh(candidates.get(p.id), p)) storeCandidate(p); else candidates.delete(p.id); }
  }
  change(); render();
  el("reviewInfo").textContent = (mode === "hint" ? "База по подсказке у окон со спорной базой: изменено " + changed + ", без изменений " + (list.length - changed) + "." :
    "База «" + baseNames[mode] + "» у окон со спорной базой: изменено " + changed + ", уже была у " + (list.length - changed) + ".") +
    (shown.length > list.length ? " Проверенные окна и фон (" + (shown.length - list.length) + ") не тронуты." : "") + " «Отменить» вернёт всё одним действием.";
}
function markShownChecked() {
  const list = visibleEntries().filter(e => SeriesTools.unreviewed(e.p));
  if (!list.length || !confirm(I18n.t("Отметить " + list.length + " показанных окон как проверенные? Делайте это, только если вы просмотрели их карточки или графики."))) return;
  remember();
  for (const e of list) e.p.review = "checked";
  change(); render();
  el("reviewInfo").textContent = "Отмечено проверенными: " + list.length + ". Отмена доступна кнопкой «Отменить».";
}

function reviewKey(e) {
  if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !run) return;
  const tag = String(e.target?.tagName ?? "").toLowerCase();
  if (["input", "select", "textarea"].includes(tag) || e.target?.isContentEditable) return;
  if (el("kineticsDialog").open || el("calibrationDialog").open || el("summaryDialog").open) return;   // overview keys do not work behind tool windows
  const p = current();
  switch (e.code) {
    case "ArrowRight": navigate(1); break;
    case "ArrowLeft": navigate(-1); break;
    case "KeyC": if (!p) return; setReview("checked", true); break;
    case "KeyB": if (!p) return; setReview("background", true); break;
    case "KeyS": if (!p) return; el("suggest").click(); break;
    case "KeyA": if (!p || el("proposal").hidden) return; el("useSuggestion").click(); break;
    case "Escape": if (!suggestion) return; el("rejectSuggestion").click(); break;
    default: return;
  }
  e.preventDefault();
}

function setupReview() {
  const jump=key=>{
    const item=reviewEntries().find(reviewFilters[key].test);
    if(!item)return;
    reviewFilter=key;openPeak(item.p,false);
  };
  el("firstShown").onclick=()=>jump(reviewFilter);
  el("firstOpen").onclick=()=>jump("open");
  el("firstFlag").onclick=()=>jump("attention");
  el("clearFilter").onclick=()=>{reviewFilter="all";render()};
  el("toReview").onclick=()=>{el("results").focus?.({preventScroll:true});el("results").scrollIntoView?.({block:"start"})};
  el("toPlot").onclick=()=>{el("zoomMode").focus?.({preventScroll:true});el("analysis").scrollIntoView?.({block:"start"})};
  for (const key of Object.keys(reviewFilters)) {
    const button = htmlNode(el("filters"), "button", "chip", reviewFilters[key].name);
    button.type = "button";
    button.dataset.filter = key;
    button.onclick = () => { reviewFilter = key; render(); };
  }
  el("suggestAll").onclick = suggestAllDrafts;
  el("acceptAll").onclick = acceptConfident;
  el("markShown").onclick = markShownChecked;
  el("together").onclick = () => applySecond(true);
  el("apart").onclick = () => applySecond(false);
  el("baseLevel").onclick = () => applyBase("level");
  el("baseLine").onclick = () => applyBase("line");
  el("baseHint").onclick = () => applyBase("hint");
  el("viewCards").onclick = () => { reviewView = "cards"; render(); };
  el("viewTable").onclick = () => { reviewView = "table"; render(); };
  el("cardScale").onchange = e => { reviewScale = e.target.value; render(); };
  el("rtRef").onchange = e => { rtChoice.set(run.source, e.target.value); render(); };
  el("checkNext").onclick = () => setReview("checked", true);
  window.addEventListener("keydown", reviewKey);
}
