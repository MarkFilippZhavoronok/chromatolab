"use strict";
// Series samples and kinetics. Computation from already computed areas only:
// window areas are not changed here and are not fitted to the curve.
// Series plan: {source, center: center of the window of the first series position, s; period: interval, s;
//   groups: [{code, from, to}]: samples, positions counted from 1 inclusive; excluded: ["m/z|position"]: points excluded from the fit}.
// In the annotation JSON this is the optional field samples (same file version, older files are read as before).
// The time of a point follows the series schedule: (position − first position of the sample) × interval. Manual injection scatter (usually ±1–3 s)
// hardly affects the rate constant at a 60 s interval; times from apexes are not used, so that time does not depend on the channel.
// Optional plan corrections: times {position: reaction time, min} (instead of the schedule),
// dilution {position: dilution factor} (point area × factor) and pooled: false on a sample (not included in the mean).
const SampleTools = (() => {
  // Sample codes in the file name: letters-digits between "_" (S-1, S-2, AB-102). "LC-MS" is not a code: no digits after the hyphen.
  function parseCodes(name) {
    const codes = [];
    for (const m of String(name).matchAll(/(?:^|[_\s])([A-Za-z]{1,3}-\d{1,5})(?=$|[_\s.])/g))
      if (!codes.includes(m[1])) codes.push(m[1]);
    return codes;
  }
  // Sample proposal for a series of count positions with gaps omit. If the gaps split the series into exactly as many
  // blocks as there are codes in the file name, the samples are these blocks (e.g. 1–18 and 20–37 with position 19 empty).
  // Otherwise the positions are split evenly and the remainder goes to the last sample (e.g. 3 samples of 17 positions).
  // Without codes in the name, one sample for the whole series. This is only a proposal: the user edits it in the panel.
  function suggest(name, count, omit = []) {
    const codes = parseCodes(name), skip = new Set(omit), blocks = [];
    for (let i = 1; i <= count; i++) {
      if (skip.has(i)) continue;
      if (blocks.length && blocks.at(-1).to === i - 1) blocks.at(-1).to = i;
      else blocks.push({from: i, to: i});
    }
    if (!codes.length) return count > 0 ? [{code: "Проба 1", ...(typeof I18n!=="undefined"?{autoCode:true}:{}), from: 1, to: count}] : [];
    if (blocks.length === codes.length) return blocks.map((b, k) => ({code: codes[k], ...b}));
    const size = Math.floor(count / codes.length);
    if (size < 1) return [{code: codes[0], from: 1, to: count}];
    return codes.map((code, k) => ({code, from: 1 + k * size, to: k === codes.length - 1 ? count : (k + 1) * size}));
  }
  // Position of a window in the series: the window middle relative to the series grid. A window narrowed around a peak is a few seconds away from the center
  // of the series window, so rounding to the nearest interval is robust. For a channel with shifted windows (plan.shifts:
  // the species elutes at a different point of the series interval) the channel grid is shifted by that amount.
  const shiftOf = (plan, key) => Number.isFinite(plan?.shifts?.[key]) ? plan.shifts[key] : 0;
  function positionOf(plan, times, peak) {
    const mid = (times[peak.start] + times[peak.end]) / 2;
    return Math.round((mid - plan.center - shiftOf(plan, peak.mass)) / plan.period) + 1;
  }
  const groupIndex = (plan, position) => plan.groups.findIndex(g => g.from <= position && position <= g.to);
  // Sample, position and time of a window, or null if the window falls into no sample.
  function placeOf(plan, times, peak) {
    if (!plan) return null;
    const position = positionOf(plan, times, peak), index = groupIndex(plan, position);
    if (index < 0) return null;
    const g = plan.groups[index], scheduled = (position - g.from) * plan.period / 60, own = plan.times?.[position];
    const factor = plan.dilution?.[position];
    return {index, code: g.code, position, scheduled, minutes: Number.isFinite(own) ? own : scheduled, manual: Number.isFinite(own),
            dilution: Number.isFinite(factor) && factor > 0 ? factor : 1};
  }
  // Points for the kinetics of one channel: series windows of this channel that fall into samples. Windows with the "Background" status are not used.
  // areaOf(p) is the window area computed the same way as in the table (supplied by the page).
  function points(plan, times, peaks, mass, areaOf) {
    const excluded = new Set(plan?.excluded ?? []), list = [];
    if (!plan) return list;
    for (const p of peaks) {
      if (p.mass !== mass || p.review === "background") continue;
      const place = placeOf(plan, times, p);
      if (!place) continue;
      const raw = areaOf(p);
      if (!Number.isFinite(raw)) continue;
      list.push({peak: p, ...place, raw, area: raw * place.dilution, excluded: excluded.has(mass + "|" + place.position)});
    }
    return list.sort((a, b) => a.position - b.position || a.peak.id - b.peak.id);
  }

  // Single exponential to a plateau: y = A∞ + (A₀ − A∞)·e^(−k·t), k > 0; t½ = ln 2 / k. Describes both loss and accumulation.
  // For fixed k the parameters A∞ and A₀ − A∞ are linear and found by least squares, so only k is searched: a grid of 400 values
  // on a log scale from 0.05/time span to 20/smallest step, then golden-section search. Uncertainties
  // come from the Jacobian at the optimum: cov = s²·(JᵀJ)⁻¹, s² = SSE/(n − 3). k at the edge of the search means the exponential is not determined.
  function linear(t, y, k) {
    const n = t.length, x = t.map(v => Math.exp(-k * v));
    const mx = x.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n;
    let sxx = 0, sxy = 0;
    for (let i = 0; i < n; i++) { sxx += (x[i] - mx) ** 2; sxy += (x[i] - mx) * (y[i] - my); }
    if (!(sxx > 1e-14)) return null;
    const b = sxy / sxx, c = my - b * mx;
    let sse = 0;
    for (let i = 0; i < n; i++) sse += (y[i] - c - b * x[i]) ** 2;
    return {b, c, sse};
  }
  function invert3(m) {
    const a = m.map((row, i) => [...row, ...[0, 1, 2].map(j => +(i === j))]);
    for (let col = 0; col < 3; col++) {
      let pivot = col;
      for (let r = col + 1; r < 3; r++) if (Math.abs(a[r][col]) > Math.abs(a[pivot][col])) pivot = r;
      if (!(Math.abs(a[pivot][col]) > 1e-300)) return null;
      [a[col], a[pivot]] = [a[pivot], a[col]];
      const d = a[col][col];
      for (let j = 0; j < 6; j++) a[col][j] /= d;
      for (let r = 0; r < 3; r++) if (r !== col) { const f = a[r][col]; for (let j = 0; j < 6; j++) a[r][j] -= f * a[col][j]; }
    }
    return a.map(row => row.slice(3));
  }
  function fitExponential(data) {
    const pts = data.filter(p => Number.isFinite(p.t) && Number.isFinite(p.y));
    const n = pts.length, t = pts.map(p => p.t), y = pts.map(p => p.y);
    if (n < 4) return {ok: false, reason: "Для подгонки нужно не меньше 4 точек."};
    const sorted = [...new Set(t)].sort((a, b) => a - b), span = sorted.at(-1) - sorted[0];
    let step = Infinity;
    for (let i = 1; i < sorted.length; i++) step = Math.min(step, sorted[i] - sorted[i - 1]);
    if (!(span > 0) || sorted.length < 3) return {ok: false, reason: "Нужны точки хотя бы в трёх разных моментах времени."};
    const my = y.reduce((s, v) => s + v, 0) / n, sst = y.reduce((s, v) => s + (v - my) ** 2, 0);
    if (!(sst > 0)) return {ok: false, reason: "Все площади одинаковы — изменения во времени нет."};
    const lo = Math.log(.05 / span), hi = Math.log(20 / step), steps = 400;
    const sse = u => linear(t, y, Math.exp(u))?.sse ?? Infinity;
    let best = 0, values = [];
    for (let i = 0; i <= steps; i++) { values.push(sse(lo + (hi - lo) * i / steps)); if (values[i] < values[best]) best = i; }
    let a = lo + (hi - lo) * Math.max(0, best - 1) / steps, b = lo + (hi - lo) * Math.min(steps, best + 1) / steps;
    const g = (Math.sqrt(5) - 1) / 2;
    for (let i = 0; i < 80; i++) {
      const u1 = b - g * (b - a), u2 = a + g * (b - a);
      if (sse(u1) <= sse(u2)) b = u2; else a = u1;
    }
    const k = Math.exp((a + b) / 2), fit = linear(t, y, k);
    if (!fit) return {ok: false, reason: "Экспонента не определяется по этим точкам."};
    // Edge of the search: "slow" means no curvature over the interval (almost linear change), "fast" means the change is faster than the point spacing.
    const edge = best === 0 ? "slow" : best === steps ? "fast" : false;
    const residuals = t.map((v, i) => y[i] - fit.c - fit.b * Math.exp(-k * v));
    let se = null;
    if (n > 3) {
      const jtj = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      for (const v of t) {
        const e = Math.exp(-k * v), row = [1, e, -fit.b * v * e];
        for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) jtj[i][j] += row[i] * row[j];
      }
      const inv = invert3(jtj), s2 = fit.sse / (n - 3);
      if (inv) {
        const sk = Math.sqrt(Math.max(0, s2 * inv[2][2]));
        se = {k: sk, half: Math.LN2 / (k * k) * sk, ainf: Math.sqrt(Math.max(0, s2 * inv[0][0])),
              a0: Math.sqrt(Math.max(0, s2 * (inv[0][0] + inv[1][1] + 2 * inv[0][1])))};
      }
    }
    return {ok: true, n, k, half: Math.LN2 / k, ainf: fit.c, a0: fit.c + fit.b, r2: 1 - fit.sse / sst, se, edge, residuals,
            curve: v => fit.c + fit.b * Math.exp(-k * v)};
  }

  // Straight line y = b0 + v·t (initial rate, zero order): least squares, standard errors, R², residuals.
  function fitLinear(data) {
    const pts = data.filter(p => Number.isFinite(p.t) && Number.isFinite(p.y));
    const n = pts.length, t = pts.map(p => p.t), y = pts.map(p => p.y);
    if (n < 3) return {ok: false, reason: "Для прямой нужно не меньше 3 точек."};
    const mt = t.reduce((s, v) => s + v, 0) / n, my = y.reduce((s, v) => s + v, 0) / n;
    let stt = 0, sty = 0, sst = 0;
    for (let i = 0; i < n; i++) { stt += (t[i] - mt) ** 2; sty += (t[i] - mt) * (y[i] - my); sst += (y[i] - my) ** 2; }
    if (!(stt > 0)) return {ok: false, reason: "Нужны точки хотя бы в двух разных моментах времени."};
    const slope = sty / stt, intercept = my - slope * mt;
    const residuals = t.map((v, i) => y[i] - intercept - slope * v), sse = residuals.reduce((s, v) => s + v * v, 0);
    const s2 = n > 2 ? sse / (n - 2) : NaN;
    return {ok: true, n, slope, intercept, r2: sst > 0 ? 1 - sse / sst : 1,
            se: {slope: Math.sqrt(s2 / stt), intercept: Math.sqrt(s2 * (1 / n + mt * mt / stt))}, residuals, curve: v => intercept + slope * v};
  }

  // Interior extremum: the area first rises and then falls ("max", as for an intermediate) or the reverse ("min").
  // Both branches must be monotonic (correlation with time at least 0.8) and contain at least 3 points, so that noise
  // around a constant level is not taken for an extremum. Used only to explain why the exponential does not fit.
  function extremum(data) {
    const pts = data.filter(p => Number.isFinite(p.t) && Number.isFinite(p.y)).sort((a, b) => a.t - b.t);
    if (pts.length < 5) return null;
    const corr = part => {
      const n = part.length, mt = part.reduce((s, p) => s + p.t, 0) / n, my = part.reduce((s, p) => s + p.y, 0) / n;
      let stt = 0, syy = 0, sty = 0;
      for (const p of part) { stt += (p.t - mt) ** 2; syy += (p.y - my) ** 2; sty += (p.t - mt) * (p.y - my); }
      return stt > 0 && syy > 0 ? sty / Math.sqrt(stt * syy) : 0;
    };
    for (const [kind, sign] of [["max", 1], ["min", -1]]) {
      let i = 0;
      pts.forEach((p, j) => { if (sign * (p.y - pts[i].y) > 0) i = j; });
      const before = pts.slice(0, i + 1), after = pts.slice(i);
      if (before.length >= 3 && after.length >= 3 && sign * corr(before) >= .8 && -sign * corr(after) >= .8) return {kind, t: pts[i].t};
    }
    return null;
  }

  // Comparison of samples (replicates) for one parameter: items is [{value, se}]. Mean ± SD between samples and a check
  // whether the scatter agrees with the fit uncertainties: χ² = Σ((v − v̄w)/se)², v̄w is the mean with weights 1/se², p = Q(χ²; n − 1).
  function compare(items) {
    const list = items.filter(i => Number.isFinite(i.value)), n = list.length;
    if (n < 2) return null;
    const mean = list.reduce((s, i) => s + i.value, 0) / n;
    const sd = Math.sqrt(list.reduce((s, i) => s + (i.value - mean) ** 2, 0) / (n - 1));
    const result = {n, mean, sd, chi2: null, dof: n - 1, p: null};
    if (list.every(i => Number.isFinite(i.se) && i.se > 0)) {
      const w = list.map(i => 1 / i.se ** 2), sw = w.reduce((s, v) => s + v, 0);
      const wmean = list.reduce((s, i, k) => s + w[k] * i.value, 0) / sw;
      result.chi2 = list.reduce((s, i, k) => s + w[k] * (i.value - wmean) ** 2, 0);
      result.p = gammaQ(result.dof / 2, result.chi2 / 2);
    }
    return result;
  }
  // ln Γ (Lanczos, g = 7) and the regularized upper incomplete gamma function Q(a, x) (series or continued fraction).
  function lnGamma(z) {
    const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059,
      12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    if (z < .5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - lnGamma(1 - z);
    z -= 1;
    let x = c[0];
    for (let i = 1; i < 9; i++) x += c[i] / (z + i);
    const t = z + 7.5;
    return .5 * Math.log(2 * Math.PI) + (z + .5) * Math.log(t) - t + Math.log(x);
  }
  function gammaQ(a, x) {
    if (!(x > 0)) return 1;
    const front = Math.exp(-x + a * Math.log(x) - lnGamma(a));
    if (x < a + 1) {
      let ap = a, del = 1 / a, sum = del;
      for (let i = 0; i < 1000 && Math.abs(del) > Math.abs(sum) * 1e-16; i++) { ap += 1; del *= x / ap; sum += del; }
      return Math.max(0, 1 - sum * front);
    }
    const tiny = 1e-300;
    let b = x + 1 - a, c = 1 / tiny, d = 1 / b, h = d;
    for (let i = 1; i < 1000; i++) {
      const an = -i * (i - a);
      b += 2; d = an * d + b; if (Math.abs(d) < tiny) d = tiny;
      c = b + an / c; if (Math.abs(c) < tiny) c = tiny;
      d = 1 / d; const del = d * c; h *= del;
      if (Math.abs(del - 1) < 1e-16) break;
    }
    return Math.min(1, front * h);
  }

  // Reaction time: "2:30" (min:s) or "2,5" (min). An empty string gives null (back to the schedule), an error gives NaN.
  function parseTime(text) {
    const value = String(text ?? "").trim().replace("−", "-");
    if (!value) return null;
    let m = value.match(/^(-?)(\d{1,5}):([0-5]?\d(?:[.,]\d+)?)$/);
    if (m) return (m[1] ? -1 : 1) * (+m[2] + +m[3].replace(",", ".") / 60);
    m = value.match(/^-?\d{1,5}(?:[.,]\d+)?$/);
    return m ? +value.replace(",", ".") : NaN;
  }
  // Minutes → "2:30" (to the second).
  function formatTime(minutes) {
    const total = Math.round(Math.abs(minutes) * 60), sign = minutes < 0 && total ? "−" : "";
    return sign + Math.floor(total / 60) + ":" + String(total % 60).padStart(2, "0");
  }
  // Dilution factor: "1,111" or a fraction "10/9". An empty string gives null (no correction), an error gives NaN.
  function parseFactor(text) {
    const value = String(text ?? "").trim().replace(/^[×x*]\s*/i, "");
    if (!value) return null;
    const m = value.match(/^(\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+(?:[.,]\d+)?))?$/);
    if (!m) return NaN;
    const factor = +m[1].replace(",", ".") / (m[2] === undefined ? 1 : +m[2].replace(",", "."));
    return Number.isFinite(factor) && factor > 0 && factor <= 1e6 ? factor : NaN;
  }

  // JSON: plans only for series that have annotation windows. Empty corrections are not written.
  function serialize(plans, sources) {
    const used = new Set(sources), filled = (key, o) => o && Object.keys(o).length ? {[key]: {...o}} : {};
    return [...plans.values()].filter(p => used.has(p.source)).map(p => ({source: p.source, center: p.center, period: p.period,
      groups: p.groups.map(g => ({code: g.code, ...(g.autoCode===true?{autoCode:true}:{}), from: g.from, to: g.to, ...(g.pooled === false ? {pooled: false} : {})})),
      excluded: [...(p.excluded ?? [])], ...filled("times", p.times), ...filled("dilution", p.dilution), ...filled("shifts", p.shifts)}));
  }
  // Check of the optional field samples. Plans for series that are not open are skipped (the annotation of such series
  // will not open anyway: PeakTools.restore requires the original CDF).
  function restore(data, runs) {
    const plans = new Map();
    if (data?.samples === undefined) return plans;
    if (!Array.isArray(data.samples) || data.samples.length > 1000) throw new Error("Некорректное описание проб в файле разметки.");
    const known = new Set(runs.map(r => r.source));
    data.samples.forEach((item, row) => {
      const bad = () => { throw new Error("Некорректное описание проб в строке " + (row + 1) + "."); };
      if (!item || typeof item !== "object" || typeof item.source !== "string" || !Number.isFinite(item.center) ||
          !(Number.isFinite(item.period) && item.period > 0) || !Array.isArray(item.groups) || item.groups.length > 200) bad();
      const groups = item.groups.map(g => {
        if (!g || typeof g.code !== "string" || !g.code.trim() || g.code.length > 40 || !Number.isSafeInteger(g.from) ||
            !Number.isSafeInteger(g.to) || g.from < 1 || g.to < g.from || g.to > 100000) bad();
        if (g.pooled !== undefined && typeof g.pooled !== "boolean") bad();
        return {code: g.code, ...(g.autoCode===true?{autoCode:true}:{}), from: g.from, to: g.to, ...(g.pooled === false ? {pooled: false} : {})};
      });
      // Per-position corrections: the key is the position number, the value a finite number (dilution greater than zero).
      const table = (value, ok) => {
        if (value === undefined) return {};
        if (!value || typeof value !== "object" || Array.isArray(value) || Object.keys(value).length > 100000) bad();
        for (const [key, v] of Object.entries(value)) if (!/^[1-9]\d{0,5}$/.test(key) || !ok(v)) bad();
        return {...value};
      };
      const times = table(item.times, v => Number.isFinite(v) && Math.abs(v) <= 1e5);
      const dilution = table(item.dilution, v => Number.isFinite(v) && v > 0 && v <= 1e6);
      // Channel window shift, s: the key is the channel m/z, the absolute value is less than the series interval (optional field).
      const shifts = item.shifts === undefined ? {} : item.shifts;
      if (!shifts || typeof shifts !== "object" || Array.isArray(shifts) || Object.keys(shifts).length > 1000 ||
          Object.entries(shifts).some(([key, v]) => !/^\d{1,6}(\.\d{1,4})?$/.test(key) || !Number.isFinite(v) || Math.abs(v) >= item.period)) bad();
      const excluded = item.excluded === undefined ? [] : item.excluded;
      if (!Array.isArray(excluded) || excluded.length > 100000 || excluded.some(x => typeof x !== "string" || !/^[^|]{1,40}\|\d{1,6}$/.test(x))) bad();
      if (known.has(item.source)) plans.set(item.source, {source: item.source, center: item.center, period: item.period, groups,
        excluded: [...excluded], times, dilution, ...(Object.keys(shifts).length ? {shifts: {...shifts}} : {})});
    });
    return plans;
  }
  // Text "1–18" ↔ {from, to}.
  function parseRange(text) {
    const m = String(text).trim().match(/^(\d{1,6})\s*(?:[-–—]\s*(\d{1,6}))?$/);
    if (!m) return null;
    const from = +m[1], to = m[2] === undefined ? from : +m[2];
    return from >= 1 && to >= from ? {from, to} : null;
  }
  return {parseCodes, suggest, shiftOf, positionOf, placeOf, points, fitExponential, fitLinear, extremum, compare, gammaQ, parseTime, formatTime,
          parseFactor, serialize, restore, parseRange};
})();
if (typeof module !== "undefined" && module.exports) module.exports = SampleTools;
