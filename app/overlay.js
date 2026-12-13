"use strict";
// Overlay on the main plot. Only declares functions; setupOverlay()
// is called from viewer.js and uses its global state (run, runs, mass, first, last, el, fmt, svg, draw, notice)
// and review.js helpers (htmlNode). The overlay is only a view: areas, annotation and JSON do not change, and it is not part of undo.
// Item: {source, mass, factor: display multiplier, shift: time shift in min (only for another file), color}.
let overlays = [], overlayMassPick = null;
// "Align lower level" (on by default): the overlay line is shifted so that its minimum in the shown
// range matches the minimum of the main channel; the multiplier then scales the peak, not the background under it.
const overlayAligned = () => el("overlayBase").checked !== false;
const OVERLAY_COLORS = ["#b0682a", "#6a4c93", "#c0392b", "#2f6fb0", "#8a7a24", "#9c4f86", "#3d7d3d", "#5b6770"];
const overlayRun = item => runs.find(r => r.source === item.source);
const shortName = r => r.name.replace(/(_Seg\d+Ev\d+)?\.(cdf|nc)$/i, "");
const sameSource = item => item.source === run?.source;
// Overlays are shown whose file is open and which differ from the main channel.
const shownOverlays = () => overlays.filter(o => overlayRun(o)?.channels[o.mass] && !(sameSource(o) && o.mass === mass));
const overlayLabel = o => "m/z " + fmt(+o.mass, 8) + (sameSource(o) ? "" : " · " + shortName(overlayRun(o)));
const factorLabel = f => f === 1 ? "" : " ×" + fmt(f, f < 1 ? 6 : 3);
// The multiplier is kept within 10⁻⁶…10⁶ and rounded to a readable number.
const clampFactor = f => Math.min(1e6, Math.max(1e-6, +f.toPrecision(6)));

// Overlay scans that fall into the shown range [t0, t1] of the main plot (with one extra scan at each edge).
function overlayWindow(o, t0, t1) {
  const times = overlayRun(o).seconds, shift = (o.shift || 0) * 60;
  let lo = 0, hi = times.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (times[m] + shift < t0) lo = m + 1; else hi = m; }
  let from = Math.max(0, lo - 1), to = from;
  while (to < times.length - 1 && times[to] + shift <= t1) to++;
  return {times, shift, from, to: Math.max(from, to)};
}
// Minimum and maximum of the signal over the scans in [t0, t1] (the extra scans beyond the edge do not count).
function overlayRange(o, t0, t1) {
  const {times, shift, from, to} = overlayWindow(o, t0, t1), signal = overlayRun(o).channels[o.mass];
  let low = Infinity, high = -Infinity;
  for (let i = from; i <= to; i++) {
    if (times[i] + shift < t0 || times[i] + shift > t1) continue;
    if (signal[i] < low) low = signal[i]; if (signal[i] > high) high = signal[i];
  }
  return {low, high};
}
function mainRange() {
  const signal = run.channels[mass];
  let low = Infinity, high = -Infinity;
  for (let i = first; i <= last; i++) { if (signal[i] < low) low = signal[i]; if (signal[i] > high) high = signal[i]; }
  return {low, high};
}
// Displayed value: original × multiplier; when aligned, measured from its own minimum to the minimum of the main channel.
function overlayScale(o, t0, t1) {
  if (!overlayAligned()) return v => v * o.factor;
  const own = overlayRange(o, t0, t1).low, base = mainRange().low;
  if (!Number.isFinite(own)) return v => v * o.factor;
  return v => (v - own) * o.factor + base;
}
// Overlay limits (already with the multiplier) in the shown range, so that the axis fits all lines.
function overlayExtent(t0, t1) {
  let low = Infinity, high = -Infinity;
  for (const o of shownOverlays()) {
    const range = overlayRange(o, t0, t1), scale = overlayScale(o, t0, t1);
    if (!(range.low <= range.high)) continue;
    low = Math.min(low, scale(range.low)); high = Math.max(high, scale(range.high));
  }
  return low <= high ? {low, high} : null;
}
// Polyline over screen columns: both extremes in each column, as for the main trace.
function overlayPoints(o, t0, t1, xTime, y) {
  const {times, shift, from, to} = overlayWindow(o, t0, t1), signal = overlayRun(o).channels[o.mass], points = [];
  const scale = overlayScale(o, t0, t1);
  const add = i => points.push(xTime(times[i] + shift).toFixed(2) + "," + y(scale(signal[i])).toFixed(2));
  let column = null, min = from, max = from;
  for (let i = from; i <= to; i++) {
    const c = Math.floor(xTime(times[i] + shift));
    if (c !== column) {
      if (column !== null) { add(Math.min(min, max)); if (min !== max) add(Math.max(min, max)); }
      column = c; min = i; max = i;
    } else {
      if (signal[i] < signal[min]) min = i;
      if (signal[i] > signal[max]) max = i;
    }
  }
  if (column !== null) { add(Math.min(min, max)); if (min !== max) add(Math.max(min, max)); }
  return points.join(" ");
}
// Overlay lines (under the main trace), clipped to the plot area. view = {l, r, t, b, t0, t1, x: time → px, y}.
function drawOverlays(view) {
  const list = shownOverlays();
  if (!list.length) return;
  const clip = svg("clipPath", {id: "overlayClip"});
  clip.append(svg("rect", {x: view.l, y: view.t, width: view.r - view.l, height: view.b - view.t}));
  for (const o of list)
    svg("polyline", {points: overlayPoints(o, view.t0, view.t1, view.x, view.y), stroke: o.color, "stroke-width": 1.4,
      "stroke-dasharray": "5 3", fill: "none", class: "overlay-trace", "clip-path": "url(#overlayClip)"});
}
// Line labels go above the plot area, to the right of the axis title; what does not fit wraps to further lines
// (the plot area then moves down by extra pixels) so that the labels do not cover the peak apexes.
function overlayLegendLayout(l, r, title) {
  const list = shownOverlays();
  if (!list.length) return {extra: 0, items: []};
  const entries = [{label: "m/z " + fmt(+mass, 8), color: "#11756a", dash: ""},
    ...list.map(o => ({label: overlayLabel(o) + factorLabel(o.factor) + (o.shift ? ", сдвиг " + SampleTools.formatTime(o.shift) : ""), color: o.color, dash: "5 3"}))];
  const widthOf = e => 26 + 6.6 * e.label.length, gap = 14, lines = [[]];   // text width is an estimate: 11.5 px font
  let free = r - l - (7 * title.length + 24);
  for (const e of entries) {
    if (widthOf(e) > free && (lines.at(-1).length || lines.length === 1)) { lines.push([]); free = r - l; }
    lines.at(-1).push(e); free -= widthOf(e) + gap;
  }
  const items = [];
  lines.forEach((line, k) => {
    let x = r - line.reduce((sum, e) => sum + widthOf(e) + gap, -gap);
    for (const e of line) { items.push({...e, x, y: 16 + 16 * k}); x += widthOf(e) + gap; }
  });
  return {extra: 16 * (lines.length - 1), items};
}
function drawOverlayLegend(layout) {
  for (const item of layout.items) {
    svg("line", {x1: item.x, x2: item.x + 20, y1: item.y - 4, y2: item.y - 4, stroke: item.color, "stroke-width": 2, "stroke-dasharray": item.dash});
    svg("text", {x: item.x + 26, y: item.y, class: "overlay-legend"}, item.label);
  }
}
// Overlay values at time (s) for the line under the plot: original value and multiplier.
function overlayReadout(time) {
  return shownOverlays().map(o => {
    const r = overlayRun(o), target = time - (o.shift || 0) * 60;
    if (target < r.seconds[0] || target > r.seconds.at(-1)) return null;
    let lo = 0, hi = r.seconds.length - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (r.seconds[m] < target) lo = m + 1; else hi = m; }
    if (lo > 0 && target - r.seconds[lo - 1] < r.seconds[lo] - target) lo--;
    return overlayLabel(o) + ": " + fmt(r.channels[o.mass][lo], 4) + (o.factor === 1 ? "" : " (" + factorLabel(o.factor).trim() + ")");
  }).filter(Boolean);
}

// "By height": the multiplier at which the largest overlay value in the shown range matches the largest
// value of the main channel there; with the lower level aligned, the ranges (maximum − minimum) are compared.
// Rounded to 3 significant digits so that the number is readable.
function fitHeight(o) {
  const main = mainRange(), other = overlayRange(o, run.seconds[first], run.seconds[last]), aligned = overlayAligned();
  const mine = aligned ? main.high - main.low : main.high, theirs = aligned ? other.high - other.low : other.high;
  if (!(mine > 0 && theirs > 0)) { notice("«По высоте»: в показанном интервале не с чем сравнить — " + (aligned ? "сигнал ровный." : "нет положительного сигнала.")); return; }
  o.factor = clampFactor(+(mine / theirs).toPrecision(3));
}
// "By series": the shift that aligns the first series position of the overlay line with the first series position of the main channel. The series is searched
// in the line's own channel (peaks of one injection elute at different times in different channels); if the channel has no series,
// the file's window grid is used (sample plan or automatic detection on the best channel). The times found are shown in the message.
const seriesCenters = new Map();
function seriesCenter(r, key) {
  const id = r.source + "|" + key;
  if (!seriesCenters.has(id)) {
    const own = SeriesTools.detectSeries(r.seconds, r.channels[key]);
    const center = !own.reason ? own.center : plans.get(r.source)?.center ?? SeriesTools.detectBest(r.seconds, r.channels).center;
    seriesCenters.set(id, {center, own: !own.reason});
  }
  return seriesCenters.get(id);
}
function alignSeries(o) {
  const mine = seriesCenter(run, mass), other = seriesCenter(overlayRun(o), o.mass);
  if (!Number.isFinite(mine.center) || !Number.isFinite(other.center)) { notice("Серию инъекций в одном из файлов определить не удалось: задайте сдвиг вручную."); return; }
  o.shift = +((mine.center - other.center) / 60).toFixed(3);
  const at = (c, key, own) => SampleTools.formatTime(c.center / 60) + (own ? "" : ", по сетке окон файла: в m/z " + fmt(+key, 8) + " серия не найдена");
  notice("Сдвиг " + SampleTools.formatTime(o.shift) + ": первая позиция серии " + overlayLabel(o) + " (" + at(other, o.mass, other.own) +
    ") совмещена с первой позицией m/z " + fmt(+mass, 8) + " здесь (" + at(mine, mass, mine.own) + "). Проверьте на графике.");
}

function addOverlay(source, key) {
  if (overlays.some(o => o.source === source && o.mass === key)) return;
  const used = new Set(overlays.map(o => o.color));
  overlays.push({source, mass: key, factor: 1, shift: 0, color: OVERLAY_COLORS.find(c => !used.has(c)) ?? OVERLAY_COLORS[overlays.length % OVERLAY_COLORS.length]});
}
function removeOverlay(o) { overlays = overlays.filter(item => item !== o); }
function updateOverlay(apply) { apply(); renderOverlayControls(); draw(); }

function renderOverlayControls() {
  if (!run) return;
  const shown = shownOverlays().length;
  // The number of lines is a badge in the button corner, so the button width does not change and the toolbar does not jump.
  const toggle = el("overlayToggle");
  toggle.textContent = "Наложение" + (el("overlayPanel").hidden ? " ▾" : " ▴");
  toggle.dataset.count = shown ? String(shown) : "";
  toggle.setAttribute("aria-label", "Наложение" + (shown ? ", линий на графике: " + shown : ""));
  toggle.setAttribute("aria-expanded", !el("overlayPanel").hidden);
  // Channels of this file: the button turns the overlay on and off; the main channel is unavailable.
  const chips = el("overlayChannels");
  chips.replaceChildren();
  for (const key of Object.keys(run.channels).sort((a, b) => a - b)) {
    const item = overlays.find(o => sameSource(o) && o.mass === key);
    const button = htmlNode(chips, "button", "", fmt(+key, 8));
    button.type = "button"; button.dataset.mass = key; button.disabled = key === mass;
    button.title = key === mass ? "Основной канал графика" : item ? "Убрать наложение" : "Наложить m/z " + fmt(+key, 8);
    button.setAttribute("aria-pressed", !!item && key !== mass);
    if (item && key !== mass) button.style.boxShadow = "inset 0 -3px 0 " + item.color;
    button.onclick = () => updateOverlay(() => item ? removeOverlay(item) : addOverlay(run.source, key));
  }
  // Another open file: the same or any channel, with a time shift.
  const others = runs.filter(r => r.source !== run.source);
  el("overlayFileRow").hidden = !others.length;
  if (others.length) {
    const select = el("overlayRun"), keep = select.value;
    select.replaceChildren();
    for (const r of others) select.add(dataOption(shortName(r), r.source));
    select.value = others.some(r => r.source === keep) ? keep : others[0].source;
    // The channel of another file defaults to the main channel; a manually chosen one is kept until the main channel changes.
    const target = runs.find(r => r.source === select.value), massSelect = el("overlayMass"), keys = Object.keys(target.channels).sort((a, b) => a - b);
    massSelect.replaceChildren();
    for (const key of keys) massSelect.add(new Option(fmt(+key, 8), key));
    massSelect.value = overlayMassPick?.main === mass && target.channels[overlayMassPick.key] ? overlayMassPick.key : target.channels[mass] ? mass : keys[0];
  }
  // Overlay rows: multiplier, shift for another file, remove.
  const box = el("overlayRows");
  box.replaceChildren();
  for (const o of overlays) {
    if (!overlayRun(o)) continue;
    const row = htmlNode(box, "div", "overlay-row" + (sameSource(o) && o.mass === mass ? " muted" : ""));
    const swatch = htmlNode(row, "span", "swatch"); swatch.style.borderColor = o.color;
    const overlayName=htmlNode(row, "span", "overlay-name", overlayLabel(o) + (sameSource(o) && o.mass === mass ? " (основной канал — не показан)" : ""));
    if(!sameSource(o))I18n.protect(overlayName,shortName(overlayRun(o)));
    // Controls form one block: on a narrow screen they wrap as a whole under the title.
    const controls = htmlNode(row, "span", "overlay-controls");
    htmlNode(controls, "span", "muted", "×");
    const factor = htmlNode(controls, "input"); factor.value = fmt(o.factor, 6); factor.setAttribute("aria-label", "Множитель для " + overlayLabel(o));
    factor.title = "Множитель только для вида: число, «×10» или «1/100»";
    factor.onchange = event => {
      const v = SampleTools.parseFactor(event.target.value);   // empty field means no multiplier (×1)
      if (Number.isNaN(v)) { notice("Множитель — число больше нуля, например 10 или 1/100."); factor.value = fmt(o.factor, 6); return; }
      updateOverlay(() => { o.factor = v === null ? 1 : clampFactor(v); });
    };
    for (const [text, title, apply] of [["÷10", "Уменьшить в 10 раз", () => { o.factor = clampFactor(o.factor / 10); }],
                                        ["×10", "Увеличить в 10 раз", () => { o.factor = clampFactor(o.factor * 10); }],
                                        ["по высоте", "Множитель, при котором наибольшие значения в показанном интервале совпадают", () => fitHeight(o)]]) {
      const button = htmlNode(controls, "button", "", text); button.type = "button"; button.title = title;
      button.onclick = () => updateOverlay(apply);
    }
    if (!sameSource(o)) {
      const label = htmlNode(controls, "label", "", "сдвиг ");
      const shown = () => o.shift ? SampleTools.formatTime(o.shift) : "";
      const shift = htmlNode(label, "input"); shift.value = shown(); shift.placeholder = "0:00";
      shift.title = "Сдвиг по времени, мин:с или минуты («1,5», «−0:30»); плюс — линия правее";
      shift.setAttribute("aria-label", "Сдвиг по времени для " + overlayLabel(o));
      shift.onchange = event => {
        const v = SampleTools.parseTime(event.target.value);
        if (Number.isNaN(v)) { notice("Сдвиг — минуты: «1,5», «−0:30»."); shift.value = shown(); return; }
        updateOverlay(() => { o.shift = v ?? 0; });
      };
      const align = htmlNode(controls, "button", "", "по серии"); align.type = "button";
      align.title = "Совместить первую позицию серии этой линии с первой позицией серии основного канала";
      align.onclick = () => updateOverlay(() => alignSeries(o));
    }
    const remove = htmlNode(row, "button", "close", "×"); remove.type = "button"; remove.setAttribute("aria-label", "Убрать " + overlayLabel(o));
    remove.onclick = () => updateOverlay(() => removeOverlay(o));
  }
  el("overlayClear").hidden = !overlays.length;
}

function setupOverlay() {
  el("overlayToggle").onclick = () => { el("overlayPanel").hidden = !el("overlayPanel").hidden; renderOverlayControls(); };
  el("overlayRun").onchange = renderOverlayControls;
  el("overlayMass").onchange = event => { overlayMassPick = {main: mass, key: event.target.value}; };
  el("overlayAdd").onclick = () => updateOverlay(() => addOverlay(el("overlayRun").value, el("overlayMass").value));
  el("overlayClear").onclick = () => updateOverlay(() => { overlays = []; });
  el("overlayBase").onchange = draw;
}
