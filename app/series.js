"use strict";
// Window diagnostics for batch review of a series. Only hints for checking:
// the area is always computed by PeakTools.integrate(); nothing is fitted or subtracted here.
const SeriesTools = (() => {
  const Tools = typeof PeakTools !== "undefined" ? PeakTools : require("./peaks.js");
  // The thresholds are heuristic: developed on synthetic data and explored on a few real series (private data, not
  // included); there is no independent reference for real peaks.
  const SHIFT = 2;        // by how many scans each limit is extended outward
  const SENSITIVE = 10;   // %, change of area above which a limit is considered to lie on a slope

  const flagText = Object.freeze({
    flat: "нет высоты над базой",
    negative: "площадь < 0",
    edge: "вершина у границы",
    sensitive: "граница на склоне",
    rt: "RT вне ряда",
    second: "второй максимум в окне",
    beyond: "второй максимум за границей",
  });
  const candidateText = Object.freeze({
    short: "окно короче 11 сканов",
    weak: "сигнал на уровне шума",
    edge: "вершина у края окна",
    open: "пик не возвращается к фону",
    narrow: "слишком узкий пик",
    multi: "несколько максимумов",
    same: "границы уже совпадают",
    rt: "нет вершины в ожидаемое время",
  });

  // Largest relative change of the area when one of the limits is extended outward by SHIFT scans.
  // An inward shift is not considered: on a steep front it always changes the area a lot and says nothing about quality.
  // level is the level of the window's horizontal baseline (the same when extended), otherwise a straight line through the limits.
  function sensitivity(times, signal, start, end, area, level) {
    if (!(area > 0)) return null;
    let worst = null;
    for (const [a, b] of [[start - SHIFT, end], [start, end + SHIFT]]) {
      if (a < 0 || b >= times.length) continue;
      const change = Math.abs(Tools.integrate(times, signal, a, b, level).area - area) / area * 100;
      worst = worst === null ? change : Math.max(worst, change);
    }
    return worst;
  }

  function assess(times, signal, start, end, level) {
    const m = Tools.integrate(times, signal, start, end, level);
    const flags = [];
    if (m.apex === null) flags.push("flat");
    else if (m.apex <= start + 1 || m.apex >= end - 1) flags.push("edge");
    if (m.area < 0) flags.push("negative");
    const s = sensitivity(times, signal, start, end, m.area, level);
    if (s !== null && s > SENSITIVE) flags.push("sensitive");
    return {area: m.area, height: m.height, apex: m.apex, sensitivity: s, flags};
  }

  // Second maximum in the window. Beyond a valley the signal rises again: another signal adjoins
  // the peak (a neighboring species, a split peak, a hump on the tail). Whether it belongs to the species is the user's decision,
  // so this is only an overview note: limits and area do not change, and it does not affect automatic processing or batch acceptance.
  // Typical case: a hump on the tail 10–15 s after the apex with about a fifth of the peak height; the v2 proposal passes
  // through a shallow valley (a rise of 1–2 % of the height at a 2 % threshold), and the window area is noticeably larger than with the limit in the valley.
  // Criterion: in the smoothed residual above the window baseline (smoothing as in v2), after a minimum the rise exceeds max(4σ, 0.5 % of the height),
  // the hump is higher than 3 % of the height, and a limit in this valley changes the area by more than SENSITIVE %. σ is the first-difference noise
  // of the signal within ±60 s around the window. Returns {side: 1 (after the apex) | −1 (before it), valley, top as scan indices,
  // change: area change with the limit in the valley, %, overlap: the peaks overlap strongly (overlapped below)} or null.
  function secondary(times, signal, start, end, level) {
    if (end - start + 1 < 7) return null;
    const P = profile(times, signal, start, end, level, 0), s = P.s, n = s.length;
    if (!(P.peak > 0)) return null;
    const rise = Math.max(4 * P.sigma, .005 * P.peak);
    const area = Tools.integrate(times, signal, start, end, level).area;
    if (!(area > 0)) return null;
    for (const side of [1, -1]) {
      let low = P.apex;
      for (let i = P.apex + side; i >= 0 && i < n; i += side) {
        if (s[i] < s[low]) low = i;
        if (s[i] - s[low] <= rise || s[i] <= .03 * P.peak) continue;
        let top = i;
        while (top + side >= 0 && top + side < n && s[top + side] >= s[top]) top += side;
        const [a, b] = side > 0 ? [start, start + low] : [start + low, end];
        const change = (Tools.integrate(times, signal, a, b, level).area - area) / area * 100;
        if (Math.abs(change) <= SENSITIVE) break;
        return {side, valley: start + low, top: start + top, change, overlap: overlapped(s[low], s[top], P.peak)};
      }
    }
    return null;
  }

  // "Strongly overlapped" (such peaks are often integrated together, but this is a habit, not a rule; the decision stays with
  // the user): between the apexes the signal does not drop below 10 % of the main peak height or below half the height of the second
  // maximum. The thresholds are heuristic: humps after a peak with a valley at 11–26 % of the height (valley/hump 0.5–0.9)
  // pass, small background humps after a peak (valley 2–9 %) do not.
  const overlapped = (valley, top, peak) => valley >= .1 * peak && valley >= .5 * top;

  // Window baseline for integrate(): a number (level), {level, skim} (exponential skim) or undefined (straight line).
  // For the residual above a skim baseline its asymptote, the background level, is used.
  const numeric = level => level !== null && typeof level === "object" ? level.level : level;
  // Residual of the signal above the window baseline (level or the straight line through the limits, extended outward) over the window
  // extended by margin scans on each side; smoothing 2h+1 with h from the width of the window's main peak (as in v2),
  // σ is the first-difference noise of the signal within ±60 s divided by √(2h+1). apex and indices are counted from the start of the segment (from).
  function profile(times, signal, start, end, level, margin) {
    const from = Math.max(0, start - margin), to = Math.min(signal.length - 1, end + margin), n = to - from + 1;
    const flat = numeric(level);
    const base = i => flat ?? signal[start] + (signal[end] - signal[start]) * (times[i] - times[start]) / (times[end] - times[start] || 1);
    const r = Array.from({length: n}, (_, k) => signal[from + k] - base(from + k));
    const a = start - from, b = end - from;
    let raw = a;
    for (let k = a + 1; k <= b; k++) if (r[k] > r[raw]) raw = k;
    let fl = raw, fr = raw;
    while (fl > a && r[fl - 1] > r[raw] / 2) fl--;
    while (fr < b && r[fr + 1] > r[raw] / 2) fr++;
    const h = Math.min(4, Math.max(1, Math.round((fr - fl + 1) / 4)));
    const s = r.map((_, i) => {
      let sum = 0, count = 0;
      for (let j = Math.max(0, i - h); j <= Math.min(n - 1, i + h); j++) { sum += r[j]; count++; }
      return sum / count;
    });
    const dt = (times[times.length - 1] - times[0]) / (times.length - 1), reach = Math.max(10, Math.round(60 / dt));
    const d = [];
    for (let i = Math.max(1, start - reach); i < Math.min(signal.length, end + reach); i++) d.push(signal[i] - signal[i - 1]);
    const m = median(d), sigma = 1.4826 * median(d.map(v => Math.abs(v - m))) / Math.SQRT2 / Math.sqrt(2 * h + 1);
    let apex = a;
    for (let k = a + 1; k <= b; k++) if (s[k] > s[apex]) apex = k;
    return {from, s, apex, peak: s[apex], sigma};
  }

  // Second maximum just beyond a limit is the opposite case: the limit is in a valley,
  // and beyond it a hump rises without returning to the background. In manual processing strongly overlapped peaks
  // are often integrated together, but what these humps are is unknown. Automatic processing decides by the valley depth (v2 threshold), so within one series
  // some windows include the hump and some do not; together with secondary this shows both sides so that the channel can be decided consistently.
  // Criterion: beyond the limit (no farther than the window width) the signal rises by more than max(4σ, 0.5 % of the height) to a hump lower than
  // the main peak, the peaks overlap strongly (overlapped), after the hump the signal returns to the background (max(σ, 0.1 % of the height))
  // or to the next valley, and extending the window to that point changes the area by more than SENSITIVE %. Small separated humps
  // and neighboring peaks higher than the main one do not qualify: including them is not proposed.
  // Returns {side, valley, top, stop: the new limit (scan index), change, %, overlap: true} or null.
  function beyond(times, signal, start, end, level) {
    const width = end - start;
    if (width < 6) return null;
    // The shape beyond the limit is examined above a horizontal (the window level or the lower of the edges): a straight line through the edge in the valley,
    // extended outward, would "eat" the hump. The area of the extension is computed with the window's own baseline.
    const P = profile(times, signal, start, end, numeric(level) ?? Math.min(signal[start], signal[end]), width), s = P.s, n = s.length;
    if (!(P.peak > 0)) return null;
    const area = Tools.integrate(times, signal, start, end, level).area;
    if (!(area > 0)) return null;
    const rise = Math.max(4 * P.sigma, .005 * P.peak), floor = Math.max(P.sigma, .001 * P.peak);
    for (const side of [1, -1]) {
      const edge = (side > 0 ? end : start) - P.from;
      let low = edge;
      for (let k = edge + side; k >= 0 && k < n; k += side) {
        if (s[k] < s[low]) low = k;
        if (s[low] < .1 * P.peak) break;
        if (s[k] - s[low] <= rise || s[k] <= .03 * P.peak) continue;
        let top = k;
        while (top + side >= 0 && top + side < n && s[top + side] >= s[top]) top += side;
        if (s[top] >= P.peak || !overlapped(s[low], s[top], P.peak)) break;
        let j = top, least = top, closed = false;
        while (j + side >= 0 && j + side < n) {
          j += side;
          if (s[j] < s[least]) least = j;
          if (s[j] - s[least] > rise) { j = least; closed = true; break; }
          if (s[j] <= floor) { closed = true; break; }
        }
        if (!closed) break;
        const stop = P.from + j, [a, b] = side > 0 ? [start, stop] : [stop, end];
        const change = (Tools.integrate(times, signal, a, b, level).area - area) / area * 100;
        if (change <= SENSITIVE) break;
        return {side, valley: P.from + low, top: P.from + top, stop, change, overlap: true};
      }
    }
    return null;
  }

  // Proposal for a window together with an assessment of the proposed limits. window keeps the original limits,
  // so that the proposal becomes stale as soon as the window is changed. options are passed to PeakTools.proposeBounds.
  // base is the window baseline (the peak's base field): the area before and after is computed the same way as for the window.
  function propose(times, signal, start, end, options = {}, base) {
    const c = Tools.proposeBounds(times, signal, start, end, options);
    if (c.reason) return {window: [start, end], code: c.code, reason: c.reason};
    const before = Tools.integrate(times, signal, start, end, Tools.baseOf(times, signal, base, start, end)).area;
    const check = assess(times, signal, c.start, c.end, Tools.baseOf(times, signal, base, c.start, c.end));
    return {window: [start, end], start: c.start, end: c.end, area: check.area,
            change: before !== 0 ? (check.area - before) / Math.abs(before) * 100 : null,
            flags: check.flags, sensitivity: check.sensitivity};
  }

  const fresh = (candidate, peak) =>
    !!candidate && candidate.window[0] === peak.start && candidate.window[1] === peak.end;
  const confident = candidate => !!candidate && candidate.start !== undefined && !candidate.flags.length;
  const unreviewed = peak => peak.review !== "checked" && peak.review !== "background";

  // Short notes for a window: on the current limits and on the fresh proposal, if there is one.
  function notes(assessment, candidate) {
    const list = assessment.flags.map(f => flagText[f]);
    if (candidate) {
      if (candidate.code && candidate.code !== "same") list.push("без предложения: " + candidateText[candidate.code]);
      else if (!candidate.code && candidate.flags.length)
        list.push("предложение: " + candidate.flags.map(f => flagText[f]).join(", "));
    }
    return list;
  }

  // A window needs attention if it is not checked and there is a reason to look at it.
  // With a fresh proposal, the assessment of the proposed limits matters, not that of the original template window.
  function attention(peak, assessment, candidate) {
    if (!unreviewed(peak)) return false;
    // An RT shift concerns the signal itself, not the limits, so a proposal does not clear it.
    if (assessment.flags.includes("rt")) return true;
    if (candidate && candidate.code !== "same") return candidate.code ? true : candidate.flags.length > 0;
    return assessment.flags.length > 0;
  }

  // RT check across the series. For each window take the apex of the channel and the apex of the reference channel in the same scans
  // (or the window center if there is no reference). The difference is nearly constant for one species; a manual injection shift
  // cancels in it. Outlying windows often contain another or a background signal.
  // windows: [{id, start, end}]; reference: signal array of the reference channel or null.
  const RT_MIN_WINDOWS = 5, RT_MIN_TOLERANCE = 3;   // windows; seconds
  // lag is the shift of the channel windows relative to the reference channel windows, s (plan.shifts): the apex of the reference channel
  // is searched in the same scans shifted back by lag. Without a shift, in the same scans as the channel window.
  const back = (times, i, lag) => lag ? Tools.nearestScan(times, times[i] - lag) : i;
  function rtCheck(times, signal, reference, windows, lag = 0) {
    const offsets = new Map();
    for (const w of windows) {
      const apex = Tools.integrate(times, signal, w.start, w.end).apex;
      if (apex === null) continue;
      const anchor = reference ? Tools.integrate(times, reference, back(times, w.start, lag), back(times, w.end, lag)).apex : null;
      if (reference && anchor === null) continue;
      offsets.set(w.id, times[apex] - (reference ? times[anchor] : (times[w.start] + times[w.end]) / 2));
    }
    if (offsets.size < RT_MIN_WINDOWS) return null;
    const center = median([...offsets.values()]);
    const spread = 1.4826 * median([...offsets.values()].map(v => Math.abs(v - center)));
    const tolerance = Math.max(RT_MIN_TOLERANCE, 4 * spread);
    const deviations = new Map([...offsets].map(([id, v]) => [id, v - center]));
    return {center, tolerance, deviations, offsets};
  }
  // Expected apex time of each window for the limit search: the apex of the reference channel in the same scans
  // plus the usual RT difference of the series (without a reference: window center plus the usual shift). null if there are too few windows.
  // For research only so far (check synthetic_peaks.js all): not used in the interface.
  function expectedApex(times, signal, reference, windows) {
    const rt = rtCheck(times, signal, reference, windows);
    if (!rt) return null;
    const result = new Map();
    for (const w of windows) {
      let anchor = (times[w.start] + times[w.end]) / 2;
      if (reference) {
        const a = Tools.integrate(times, reference, w.start, w.end).apex;
        if (a === null) continue;
        anchor = times[a];
      }
      result.set(w.id, {expected: anchor + rt.center, tolerance: rt.tolerance});
    }
    return result;
  }
  // Second pass of automatic processing over a series. The channel peak is the signal at the injection:
  // the apex of the reference channel in the series window plus the usual delay of the channel. The delay and the typical shape ("before" and "after"
  // the apex) are taken from windows accepted by the first pass whose apex is no farther than a quarter interval from the reference one
  // (a signal midway between injections does not belong to an injection); at least RT_MIN_WINDOWS such windows are required.
  // For windows not accepted: a v2 proposal with the apex searched near the expected time (tolerance max(3 s, 4·1.4826·MAD of the delay));
  // a confident one is accepted if it is not narrower than 60 % of the usual width; if near the expected time the peak is weak, at the edge or absent
  // (weak, edge, rt) or the proposal is too narrow (shape), narrow limits are set from the series template around the expected apex.
  // Such windows remain "Series template" drafts, and their notes are computed as usual. A wide series window on a weak
  // channel captures a neighboring signal and gives an area many times larger than that of the peak itself.
  // windows: [{id, window: [start, end]: series window, start, end: current limits, accepted}]; reference: signal array of the reference
  // channel; period: series interval, s; base: window baseline (the peak's base field). Returns {shape, result: Map id → {start, end, how}},
  // how is "proposal" (a confident proposal near the expected time) or "template" (narrow limits from the template, code is the reason;
  // clipped: edges moved to the valley before a neighboring peak, clipFront below).
  // lag is the shift of the channel windows relative to the reference channel windows, s (as in rtCheck): the reference apex is searched in the window
  // shifted back by lag, and the usual channel delay is counted from lag.
  const NARROW_CODES = new Set(["weak", "edge", "rt"]), SHORT_SHARE = .6;
  function seriesPass(times, signal, reference, windows, period, base, lag0 = 0) {
    const result = new Map();
    if (!reference || !(period > 0)) return {shape: null, result};
    const anchors = new Map(windows.map(w => [w.id, Tools.integrate(times, reference, back(times, w.window[0], lag0), back(times, w.window[1], lag0)).apex]));
    const shape = [];
    for (const w of windows) {
      const anchor = anchors.get(w.id);
      if (!w.accepted || anchor === null) continue;
      const apex = Tools.integrate(times, signal, w.start, w.end, Tools.baseOf(times, signal, base, w.start, w.end)).apex;
      if (apex === null) continue;
      const lag = times[apex] - times[anchor];
      if (Math.abs(lag - lag0) <= period / 4) shape.push({lag, before: times[apex] - times[w.start], after: times[w.end] - times[apex]});
    }
    if (shape.length < RT_MIN_WINDOWS) return {shape: null, result};
    const lag = median(shape.map(v => v.lag));
    const tolerance = Math.max(RT_MIN_TOLERANCE, 4 * 1.4826 * median(shape.map(v => Math.abs(v.lag - lag))));
    const before = median(shape.map(v => v.before)), after = median(shape.map(v => v.after));
    for (const w of windows) {
      const anchor = anchors.get(w.id);
      if (w.accepted || anchor === null) continue;
      const expected = times[anchor] + lag, [a, b] = w.window;
      const c = propose(times, signal, a, b, {expected, tolerance}, base);
      // A proposal noticeably narrower than the usual peak of the series indicates a spoiled preliminary background (a foreign
      // signal at the window edge): such limits are not accepted and are set from the series template instead.
      const short = confident(c) && times[c.end] - times[c.start] < SHORT_SHARE * (before + after);
      if (confident(c) && !short) { result.set(w.id, {start: c.start, end: c.end, how: "proposal"}); continue; }
      if (!short && !NARROW_CODES.has(c.code)) continue;
      const clip = clipFront(times, signal, Math.max(a, Tools.nearestScan(times, expected - before)), Math.min(b, Tools.nearestScan(times, expected + after)),
        Tools.nearestScan(times, expected), tolerance);
      const {start, end} = clip;
      if (end - start >= 4 && (start !== a || end !== b))
        result.set(w.id, {start, end, how: "template", code: short ? "shape" : c.code, ...(clip.moved.length ? {clipped: clip.moved} : {})});
    }
    return {shape: {lag, tolerance, before, after, count: shape.length}, result};
  }

  // Template edge on a neighboring peak. Narrow limits from the series template are set with the usual
  // width for the channel and know nothing about neighbors: the window may capture the front or tail of a neighboring peak. Example: a weak peak or
  // a blank on a channel where a large foreign peak elutes 20–30 s later: the area with the background level is then many times larger.
  // The signal is smoothed over 5 scans; σ5 = σ·√(2/5) is the noise of the difference of two such means (σ is the channel noise from background stretches,
  // PeakTools.channelNoise).
  // Own apex: the maximum nearest to the expected time (climbing along the signal, no farther than max(2 tolerances, 6 s) and no closer than
  // 3 scans to the edges; if the climb runs into the window edge, the apex is on the neighbor's front and the edge is left alone).
  // (1) Own peak: from the apex toward the edge the signal falls by more than 3σ5, reaches a valley and rises beyond it by more than
  // 3σ5. The edge moves to the valley if a foreign peak lies beyond it: the signal keeps rising beyond the edge (edge on a front) or rises
  // inside the window to at least its own apex. A smaller hump inside the window is left alone: whether to integrate it together is the user's decision
  // ("Second maximum" filter); the same for a peak merged with the neighbor's front without a valley ("Need attention" notes).
  // (2) Blank: within the tolerance of the expected time the signal is not more than 3σ5 above the background level, farther toward the edge it
  // rises more than 6σ5 above the level, and the apex of this rise is not inside the window (the signal rises toward the edge or beyond it).
  // The edge moves to where the signal before the rise is still at the background (not more than σ5 above the level). A peak whose apex is inside
  // the window is left alone: it may be the species' own peak with a time shift.
  // expected is the index of the expected apex inside the window, tolerance the tolerance in s. Returns {start, end, moved: [−1 and/or 1]}.
  function clipFront(times, signal, start, end, expected, tolerance = RT_MIN_TOLERANCE) {
    const unchanged = {start, end, moved: []};
    if (!(expected > start + 2 && expected < end - 2)) return unchanged;
    const n = signal.length, h = 2, limit = 3 * Math.sqrt(2 / 5) * channelNoise(signal, times), reach = Math.max(2 * tolerance, 6);
    const s = i => { let sum = 0, k = 0; for (let j = Math.max(0, i - h); j <= Math.min(n - 1, i + h); j++) { sum += signal[j]; k++; } return sum / k; };
    let apex = expected;
    const step = s(expected + 1) >= s(expected - 1) ? 1 : -1;
    while (apex + step >= start + 3 && apex + step <= end - 3 && s(apex + step) > s(apex)) apex += step;
    if (s(apex + step) > s(apex) || Math.abs(times[apex] - times[expected]) > reach) return unchanged;
    let level = null, own = null;
    const background = () => level ??= Tools.backgroundLevel(times, signal, start, end);
    const blank = () => own ??= (() => {
      let top = -Infinity;
      for (let i = Math.max(start, Tools.nearestScan(times, times[expected] - tolerance)); i <= Math.min(end, Tools.nearestScan(times, times[expected] + tolerance)); i++) top = Math.max(top, s(i));
      return top - background() <= limit;
    })();
    let a = start, b = end;
    const moved = [];
    for (const side of [-1, 1]) {
      const edge = side > 0 ? end : start, out = edge + 3 * side, front = out >= 0 && out <= n - 1 && s(out) - s(edge) > limit;
      let top = s(apex), topAt = apex, low = null, lowValue = Infinity, rise = null;
      for (let i = apex + side; i !== edge + side; i += side) {
        const v = s(i);
        if (low === null) { if (v > top) { top = v; topAt = i; } else if (top - v > limit) { low = i; lowValue = v; } }
        else if (v < lowValue) { low = i; lowValue = v; }
        else if (v - lowValue > limit) { rise = i; break; }
      }
      let to = null;
      if (Math.abs(times[topAt] - times[expected]) <= reach) {
        if (rise !== null) {
          let foreign = -Infinity;
          for (let i = rise; i !== edge + side; i += side) foreign = Math.max(foreign, s(i));
          if (front || foreign >= top) to = low;
        }
      }
      if (to === null && (low === null || Math.abs(times[topAt] - times[expected]) > reach) && blank()) {
        const L = background();
        let jump = null, peak = null;
        for (let i = expected + side; i !== edge + side; i += side) {
          if (jump === null && s(i) - L > 2 * limit) jump = i;
          if (jump !== null && (peak === null || s(i) > s(peak))) peak = i;
        }
        if (jump !== null && (front || (edge - peak) * side <= 2)) {
          let j = jump;
          while (j !== expected && s(j) - L > limit / 3) j -= side;
          if ((j - expected) * side >= 3) to = j;
        }
      }
      if (to === null) continue;
      if (side > 0) b = to; else a = to;
      moved.push(side);
    }
    return b - a >= 4 ? {start: a, end: b, moved} : unchanged;
  }
  // Default reference channel: the channel from which the series is detected (it has one apex per injection);
  // if no series can be detected, the channel with the largest range. The "largest range" rule does not suit a series: it may
  // pick a channel whose apex in most windows is the signal of the next cycle, and the RT flag would be set wrongly.
  function seriesReference(times, channels) {
    const best = detectBest(times, channels);
    return best.reason ? referenceChannel(channels) : best.mass;
  }
  // Channel with the largest signal range above the trace median.
  function referenceChannel(channels) {
    let best = null, score = -Infinity;
    for (const [key, values] of Object.entries(channels)) {
      let max = -Infinity;
      for (const v of values) if (v > max) max = v;
      const s = max - median(values);
      if (s > score) { score = s; best = key; }
    }
    return best;
  }
  function median(values) {
    const s = Array.from(values).sort((a, b) => a - b), m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
  }

  // log10 of the probability of at least k successes out of n with success probability q (binomial tail).
  function tailLog10(n, k, q) {
    if (k <= 0) return 0;
    if (q <= 0) return -Infinity;
    if (q >= 1) return 0;
    const lf = [0];
    for (let i = 1; i <= n; i++) lf.push(lf[i - 1] + Math.log(i));
    const terms = [];
    for (let x = k; x <= n; x++) terms.push(lf[n] - lf[x] - lf[n - x] + x * Math.log(q) + (n - x) * Math.log(1 - q));
    const top = Math.max(...terms);
    return Math.min(0, (top + Math.log(terms.reduce((a, t) => a + Math.exp(t - top), 0))) / Math.LN10);
  }
  // Automatic detection of an injection series from one channel (usually the strongest, see referenceChannel):
  // peak apexes → interval, first position, number of positions, positions without a peak and window width from the averaged peak shape.
  // Only a hint for the "Annotate injection series" panel: windows are still checked by a person.
  // Returns {center, period, width, shift (s), count, omit: [position numbers], apexes, found, jitter} or {reason}.
  // Synthetic data (check series_detection.js): the apex height is measured above the local background (otherwise, on a long
  // record with a drifting background, noise maxima near the end of the record became peaks and the series grew by an empty position);
  // the interval is chosen among several candidates (medians of sums of 1, 2 and 3 adjacent gaps), and the grid is anchored to the
  // largest group of apexes with the same phase within the interval; with two peaks per injection on all channels the earlier computation
  // found half the interval and rejected the series.
  function detectSeries(times, signal) {
    const n = signal.length;
    if (n < 30) return {reason: "запись слишком короткая"};
    const steps = [], diffs = [];
    for (let i = 1; i < n; i++) { steps.push(times[i] - times[i - 1]); diffs.push(signal[i] - signal[i - 1]); }
    const dt = median(steps), dm = median(diffs);
    const noise = 1.4826 * median(diffs.map(v => Math.abs(v - dm))) / Math.SQRT2;
    const h = Math.max(1, Math.round(1.5 / dt));          // smoothing over about 3 s
    const s = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let sum = 0, count = 0;
      for (let j = Math.max(0, i - h); j <= Math.min(n - 1, i + h); j++) { sum += signal[j]; count++; }
      s[i] = sum / count;
    }
    const sorted = Array.from(s).sort((a, b) => a - b), base = sorted[Math.floor(.2 * (n - 1))], top = sorted[n - 1] - base;
    if (!(top > 10 * noise)) return {reason: "в канале нет выраженных пиков"};
    // Apex height above the local background: above the larger of the minima of the smoothed signal within 40 s to the left and right.
    const reachBase = Math.max(2, Math.round(40 / dt)), sides = new Map();
    const side = i => {
      if (!sides.has(i)) {
        let left = s[i], right = s[i];
        for (let j = Math.max(0, i - reachBase); j < i; j++) left = Math.min(left, s[j]);
        for (let j = i + 1; j <= Math.min(n - 1, i + reachBase); j++) right = Math.min(right, s[j]);
        sides.set(i, [left, right]);
      }
      return sides.get(i);
    };
    const rise = i => s[i] - Math.max(...side(i));
    // Local maxima: within 15 s only the highest one is kept.
    const candidates = [];
    for (let i = 1; i < n - 1; i++)
      if (s[i] >= s[i - 1] && s[i] > s[i + 1] && s[i] - base > Math.max(6 * noise, .02 * top) && rise(i) > Math.max(6 * noise, .02 * top))
        candidates.push(i);
    candidates.sort((a, b) => s[b] - s[a]);
    const kept = [];
    for (const i of candidates) if (kept.every(k => Math.abs(times[k] - times[i]) >= 15)) kept.push(i);
    kept.sort((a, b) => a - b);
    const strong = kept.filter(i => rise(i) >= Math.max(10 * noise, .1 * top));
    if (strong.length < 3) return {reason: "найдено меньше трёх пиков"};
    // Interval candidates: median of sums of m adjacent gaps between strong apexes (m = 1…3), refined to account for
    // missing positions (multiple intervals).
    const gaps = strong.slice(1).map((i, k) => times[i] - times[strong[k]]);
    const refine = start => {
      let period = start;
      for (let pass = 0; pass < 2; pass++) {
        const per = [];
        for (const gap of gaps) {
          const m = Math.round(gap / period);
          if (m >= 1 && Math.abs(gap / m - period) <= .15 * period) per.push(gap / m);
        }
        if (per.length) period = median(per);
      }
      return period;
    };
    // Refining the interval by scanning ±15 %: the interval at which most strong apexes fall into one phase (±cluster);
    // on a tie, the middle of such intervals. The scan step shifts the phase by ≤ 0.5 s over the whole record: with
    // an injection scatter of σ 4 s the median of adjacent gaps is off by 5–7 % and the grid drifted away already by the middle of the series.
    const clusterOf = period => Math.max(4, Math.min(.15 * period, 12));
    const span = times[strong[strong.length - 1]] - times[strong[0]];
    const crowd = period => {
      const cluster = clusterOf(period), phases = strong.map(i => ((times[i] % period) + period) % period).sort((a, b) => a - b);
      const ring = phases.concat(phases.map(v => v + period));
      let most = 0;
      for (let a = 0, b = 0; a < phases.length; a++) {
        while (b < ring.length && ring[b] - ring[a] <= 2 * cluster) b++;
        most = Math.max(most, b - a);
      }
      return most;
    };
    const scan = start => {
      if (!(span > 0)) return start;
      const step = Math.max(1e-3, .5 * start / Math.max(span, start)), found = [];
      let most = 0;
      for (let p = .85 * start; p <= 1.15 * start; p += step) {
        const c = crowd(p);
        if (c > most) { most = c; found.length = 0; }
        if (c === most) found.push(p);
      }
      return found.length ? median(found) : start;
    };
    const periods = [];
    for (let m = 1; m <= 3 && m <= gaps.length; m++) {
      const sums = [];
      for (let k = 0; k + m <= gaps.length; k++) sums.push(gaps.slice(k, k + m).reduce((a, b) => a + b, 0));
      const p = refine(median(sums));
      if (p > 0 && periods.every(q => Math.abs(q - p) > .05 * p)) periods.push(p);
    }
    // Grid t = c + period·k: least squares over the apexes, then all apexes that fall on the grid.
    const regress = (pairs, period) => {
      const mk = pairs.reduce((a, q) => a + q.k, 0) / pairs.length, mt = pairs.reduce((a, q) => a + q.t, 0) / pairs.length;
      let sxy = 0, sxx = 0;
      for (const q of pairs) { sxy += (q.k - mk) * (q.t - mt); sxx += (q.k - mk) ** 2; }
      const p = sxx > 0 ? sxy / sxx : period;
      return {p, c: mt - p * mk};
    };
    const gridAt = (period, scanned) => {
      // The grid is anchored to the largest group of strong apexes with one phase within the interval (on a tie, the highest).
      const cluster = clusterOf(period);
      const phase = i => ((times[i] % period) + period) % period;
      const apart = (a, b) => { const d = Math.abs(a - b) % period; return Math.min(d, period - d); };
      let group = null;
      for (const i of strong) {
        const members = strong.filter(j => apart(phase(j), phase(i)) <= cluster), weight = members.reduce((a, j) => a + rise(j), 0);
        if (!group || members.length > group.members.length || members.length === group.members.length && weight > group.weight) group = {members, weight};
      }
      if (group.members.length < 3) return {reason: "найдено меньше трёх пиков"};
      const anchor = group.members;
      let grid = regress(anchor.map(i => ({k: Math.round((times[i] - times[anchor[0]]) / period), t: times[i]})), period);
      // Matching apexes to the grid and refining the grid by least squares over all matched apexes until stable
      // (with a large injection scatter the first step is imprecise and the grid drifts toward the end of a long series).
      const strongSet = new Set(strong), anchorSet = new Set(anchor);
      let tolerance, byPosition, first, last;
      for (let pass = 0; pass < 5; pass++) {
        tolerance = Math.max(4, Math.min(.15 * grid.p, 20));
        byPosition = new Map();
        for (const i of kept) {
          const k = Math.round((times[i] - grid.c) / grid.p), offset = times[i] - (grid.c + grid.p * k);
          if (Math.abs(offset) > tolerance) continue;
          const old = byPosition.get(k);
          if (!old || Math.abs(offset) < Math.abs(old.offset)) byPosition.set(k, {i, offset, strong: (pass ? strongSet : anchorSet).has(i)});
        }
        // Continuous block of positions around the anchor apexes; a gap of more than two empty positions at the ends ends the series.
        const strongK = [...byPosition].filter(([, v]) => v.strong).map(([k]) => k);
        if (!strongK.length) return {reason: "найдено меньше трёх пиков"};
        first = Math.min(...strongK); last = Math.max(...strongK);
        while (byPosition.has(first - 1) || byPosition.has(first - 2) || byPosition.has(first - 3)) {
          first = [first - 1, first - 2, first - 3].find(k => byPosition.has(k));
        }
        while (byPosition.has(last + 1) || byPosition.has(last + 2) || byPosition.has(last + 3)) {
          last = [last + 1, last + 2, last + 3].find(k => byPosition.has(k));
        }
        const used = [...byPosition].filter(([k]) => k >= first && k <= last);
        if (used.length < 2) return {reason: "найдено меньше трёх пиков"};
        const next = regress(used.map(([k, v]) => ({k, t: times[v.i]})), grid.p);
        const moved = Math.abs(next.p - grid.p) * Math.max(Math.abs(first), Math.abs(last)) + Math.abs(next.c - grid.c);
        grid = next;
        if (moved < .05) break;
      }
      // Peak shape: median normalized profile of the strong apexes on the grid above the common background; the edges are where it falls to 3 % of the height. The peak takes at most 70 % of the window, so that background remains at the window edges for the boundary proposal.
      const reach = Math.max(3, Math.round(.5 * grid.p / dt));
      const onGrid = [...byPosition].filter(([k, v]) => k >= first && k <= last && strongSet.has(v.i)).map(([, v]) => v.i);
      const extent = direction => {
        for (let j = 1; j <= reach; j++) {
          const v = [];
          for (const i of onGrid) {
            const k = i + direction * j;
            if (k >= 0 && k < n && s[i] > base) v.push((s[k] - base) / (s[i] - base));
          }
          if (v.length && median(v) <= .03) return j * dt;
        }
        return reach * dt;
      };
      const before = extent(-1), after = extent(1);
      // Margin for injection scatter: if the median deviation of apexes from the grid exceeds 2 s, the window is wider by 2·(2.5·deviation − 5 s).
      const spread = median([...byPosition].filter(([k]) => k >= first && k <= last).map(([k, v]) => Math.abs(times[v.i] - grid.c - grid.p * k)));
      const room = 2 * Math.max(0, 2.5 * spread - 5);
      const width = Math.max(Math.min(30, 5 * Math.floor(.9 * grid.p / 5)),
                             Math.min(5 * Math.floor(.9 * grid.p / 5), 5 * Math.ceil((before + after + room) / .7 / 5)));
      const shift = Math.max(-width / 2 + 2, Math.min(width / 2 - 2, Math.round((after - before) / 2)));
      // Windows must not extend beyond the record.
      const centerOf = k => grid.c + grid.p * k + shift;
      while (first < last && centerOf(first) - width / 2 < times[0]) first++;
      while (last > first && centerOf(last) + width / 2 > times[n - 1]) last--;
      if (centerOf(first) - width / 2 < times[0] || centerOf(last) + width / 2 > times[n - 1])
        return {reason: "окна серии не умещаются в запись"};
      const omit = [], apexes = [], residuals = [], heights = [];
      for (let k = first; k <= last; k++) {
        const v = byPosition.get(k);
        if (!v) { omit.push(k - first + 1); continue; }
        const offset = times[v.i] - (grid.c + grid.p * k);
        apexes.push({position: k - first + 1, time: times[v.i], offset});
        residuals.push(Math.abs(offset)); heights.push(rise(v.i));
      }
      // Randomness of the grid: the probability that apexes scattered over the record without any series, at the same density,
      // fall into at least as many positions within ≤ a of the grid, multiplied by the number of distinguishable grid positions
      // within the interval (interval / 2a: the grid offset is fitted to the apexes themselves). a is 2.5 or 4 median deviations
      // (the smaller probability is taken, with a ×2 correction for this choice): with 8–10 positions and the usual scatter one or two
      // apexes lie farther than 2.5 medians.
      const jitterMedian = median(residuals), density = kept.length / (times[n - 1] - times[0]);
      const chance = Math.min(0, Math.log10(2) + Math.min(...[2.5, 4].map(m => {
        const a = Math.min(tolerance, Math.max(2, m * jitterMedian)), hit = 1 - Math.exp(-2 * a * density);
        return tailLog10(last - first + 1, residuals.filter(v => v <= a).length, hit) + Math.log10(Math.max(1, grid.p / (2 * a)));
      })));
      // Step in the deviations: one grid versus two parts with a common interval and their own offsets (F-test at the best
      // split point). If after a pause that is not a whole number of intervals the grid is fitted to both parts with a slope, the deviations
      // form a step; such a grid is chosen only if there is no other convincing one.
      let step = null;
      if (apexes.length >= 8) {
        const k = apexes.map(a => a.position), r = apexes.map(a => a.offset), total = r.reduce((a, v) => a + v * v, 0);
        const fit = (from, to) => {
          const ks = k.slice(from, to), rs = r.slice(from, to), mk = ks.reduce((a, v) => a + v, 0) / ks.length, mr = rs.reduce((a, v) => a + v, 0) / rs.length;
          return {mk, mr, sxy: ks.reduce((a, v, q) => a + (v - mk) * (rs[q] - mr), 0), sxx: ks.reduce((a, v) => a + (v - mk) ** 2, 0)};
        };
        for (let cut = 3; cut <= apexes.length - 3; cut++) {
          const a = fit(0, cut), b = fit(cut, apexes.length), slope = (a.sxy + b.sxy) / ((a.sxx + b.sxx) || 1);
          let rss = 0;
          apexes.forEach((x, q) => { const g = q < cut ? a : b; rss += (r[q] - g.mr - slope * (k[q] - g.mk)) ** 2; });
          const F = (total - rss) / (rss / (apexes.length - 3) || 1e-9), jump = (b.mr - slope * b.mk) - (a.mr - slope * a.mk);
          if (Math.abs(jump) > Math.max(4, 3 * Math.sqrt(rss / (apexes.length - 3))) && F > 25 && (!step || F > step.F))
            step = {F, jump, after: apexes[cut - 1].position};
        }
      }
      return {center: centerOf(first), period: grid.p, width, shift, count: last - first + 1, omit, apexes,
              found: apexes.length, jitter: {median: jitterMedian, max: Math.max(...residuals)}, snr: median(heights) / noise, chance, step,
              ...(scanned ? {scanned: true} : {})};
    };
    // Scanning the interval only if the grid from the gaps is not convincing (scanning fits the interval to random apexes of a dense
    // record, so its grid also needs a lower randomness, see credible).
    const results = [];
    for (const period of periods) {
      const r = gridAt(period, false);
      results.push(r);
      if (r.reason || !credible(r)) {
        const p = scan(period);
        if (Math.abs(p - period) > .003 * period) results.push(gridAt(p, true));
      }
    }
    // Pairs "fine grid q, coarse grid r as its multiple" (interval r ≈ m·interval q, m ≥ 2). If the apexes of q, grouped by the position number
    // modulo m, form groups with different mean deviations, q is an overlay of several peaks of one injection
    // (two species a fraction of the interval apart) and is rejected; otherwise the coarse grid, which catches noticeably fewer apexes, is
    // a thinned real series (every second injection with a large scatter of injection times), and it is rejected.
    const multiple = (q, r) => {
      const m = Math.round(r.period / q.period);
      return m >= 2 && Math.abs(r.period / q.period - m) <= .03 * m ? m : 0;
    };
    const interleaved = (q, m) => {
      const groups = Array.from({length: m}, () => []);
      for (const a of q.apexes) groups[(a.position - 1) % m].push(a.offset);
      if (groups.some(g => g.length < 3)) return false;
      const means = groups.map(g => g.reduce((x, y) => x + y, 0) / g.length);
      const spread = Math.sqrt(groups.reduce((acc, g, k) => acc + g.reduce((x, y) => x + (y - means[k]) ** 2, 0), 0) / (q.apexes.length - m));
      const least = Math.min(...groups.map(g => g.length));
      return Math.max(...means) - Math.min(...means) > Math.max(4, 6 * spread / Math.sqrt(least));
    };
    const alias = q => results.some(r => r !== q && !r.reason && multiple(q, r) && interleaved(q, multiple(q, r)));
    const thinned = r => results.some(q => !q.reason && q !== r && multiple(q, r) && !alias(q) && q.found >= 1.5 * r.found);
    // Among the interval candidates: a convincing series first, then more positions found, then a smaller scatter of apexes.
    const score = r => r.reason || thinned(r) || alias(r) ? [-1, 0, 0] : [credible(r) ? (r.step ? 1 : 2) : 0, r.found, -r.jitter.median];
    const better = (a, b) => { for (let k = 0; k < 3; k++) if (a[k] !== b[k]) return a[k] > b[k]; return false; };
    let best = results[0];
    for (const r of results.slice(1)) if (better(score(r), score(best))) best = r;
    return best;
  }
  // The series is detected on each channel. The interval is common to channels with a regular series (≥ 85 % of positions with a peak;
  // on a tie of votes the larger interval wins: two species in one injection give a false half interval).
  // Among channels with this interval and almost the largest number of positions found, the strongest (median height to noise) is taken.
  // Only a convincing grid counts as a series: at least SERIES_MIN positions found, a peak in ≥ 80 % of positions,
  // median deviation of the apexes from the grid not above the limit. Without this, an ordinary HPLC record with 3+ peaks was taken for a series
  // in 2 of 3 cases (synthetic data: 400 records with 3–10 random peaks). Scatter limit min(5 s, 8 % of the interval): a series
  // of manual injections with scatter σ 4 s at a 60 s interval is almost always found (check series_detection.js); a long series
  // (≥ 16 positions found) allows 70 % of positions with a peak; the grid must not arise by chance (chance ≤ −5, for
  // a grid from interval scanning ≤ −7; see gridAt). False series on synthetic data: 1 of 2000 HPLC records with 3–90 random peaks.
  // A short series (fewer than 8 injections) is set manually; without a series the file is processed by peak search (findPeaks).
  const SERIES_MIN = 8;
  const credible = r => r.found >= SERIES_MIN && r.jitter.median <= Math.min(5, .08 * r.period) &&
    (r.found / r.count >= .8 || r.found >= 2 * SERIES_MIN && r.found / r.count >= .7) && !(r.chance > CHANCE - (r.scanned ? 2 : 0));
  const CHANCE = -5;
  function detectBest(times, channels) {
    const all = [];
    for (const [mass, signal] of Object.entries(channels)) {
      const r = detectSeries(times, signal);
      if (!r.reason && credible(r)) all.push({...r, mass});
    }
    if (!all.length) return {reason: "ни в одном канале нет серии инъекций (нужно не меньше " + SERIES_MIN + " пиков через равный шаг)", single: true};
    // Series interval by votes of convincing channels (groups with intervals within 3 %). On a tie: more
    // regular channels (≥ 85 % of positions with a peak), then an interval that is a multiple of another group's interval (two species in one injection
    // give a false half interval on a channel), then the group with more positions found (the median interval of regular channels
    // does not work: a weak channel with a random grid of 1.5 or 2 intervals outweighs it).
    const groups = [], regular = g => g.list.filter(r => r.found / r.count >= .85).length;
    for (const r of all) {
      const group = groups.find(g => Math.abs(r.period - g.period) <= .03 * g.period);
      if (group) group.list.push(r); else groups.push({period: r.period, list: [r]});
    }
    const harmonic = (a, b) => { const m = Math.round(a.period / b.period); return m >= 2 && Math.abs(a.period / b.period - m) <= .03 * m; };
    const most = g => Math.max(...g.list.map(r => r.found));
    groups.sort((a, b) => b.list.length - a.list.length || regular(b) - regular(a) ||
      (harmonic(a, b) ? -1 : harmonic(b, a) ? 1 : most(b) - most(a)));
    const consensus = median(groups[0].list.map(r => r.period));
    const fit = all.filter(r => Math.abs(r.period - consensus) <= .1 * consensus);
    // Series channel: almost the largest number of positions found, apex scatter not above max(1.5 × the smallest, smallest + 1 s)
    // (a channel with two peaks of the species and an interference per injection gives a grid with a large scatter and moves the windows toward the end of the series),
    // and among them the strongest (median height to noise).
    const top = Math.max(...fit.map(r => r.found)), near = fit.filter(r => r.found >= .9 * top);
    const tight = Math.min(...near.map(r => r.jitter.median));
    const best = near.filter(r => r.jitter.median <= Math.max(1.5 * tight, tight + 1)).sort((a, b) => b.snr - a.snr)[0];
    return joinChannels(times, best, fit.filter(r => r !== best));
  }
  // Positions where the series channel has no peak but other channels with the same interval do: for example sample t = 0, where
  // the product channel has no peak yet. This is an injection: it belongs to the series and is not a gap. A channel counts if
  // its peaks are no farther than a quarter interval from the peaks of the series channel (otherwise it is unclear which injection they belong to).
  function joinChannels(times, best, others) {
    const p = best.period, start = best.center - best.shift, seen = new Map();
    for (const r of others) {
      if (Math.abs(r.period - p) > .01 * p) continue;
      const own = r.center - r.shift;
      let lag = ((own - start) % p + p) % p;
      if (lag > p / 2) lag -= p;
      if (Math.abs(lag) > p / 4) continue;
      const base = Math.round((own - lag - start) / p);
      for (const a of r.apexes) {
        const k = base + a.position;
        if (!seen.has(k)) seen.set(k, new Set());
        seen.get(k).add(r.mass);
      }
    }
    const own = new Set(best.apexes.map(a => a.position)), has = k => own.has(k) || seen.has(k);
    let first = 1, last = best.count;
    while (has(first - 1) || has(first - 2) || has(first - 3)) first = [first - 1, first - 2, first - 3].find(has);
    while (has(last + 1) || has(last + 2) || has(last + 3)) last = [last + 1, last + 2, last + 3].find(has);
    const centerOf = k => best.center + p * (k - 1);
    while (first < 1 && centerOf(first) - best.width / 2 < times[0]) first++;
    while (last > best.count && centerOf(last) + best.width / 2 > times[times.length - 1]) last--;
    const added = [], omit = [];
    for (let k = first; k <= last; k++) if (!own.has(k)) (seen.has(k) ? added : omit).push(k);
    if (!added.length) return best;
    const move = 1 - first;
    return {...best, center: centerOf(first), count: last - first + 1, omit: omit.map(k => k + move),
            apexes: best.apexes.map(a => ({...a, position: a.position + move})),
            joined: {positions: added.map(k => k + move), masses: [...new Set(added.flatMap(k => [...seen.get(k)]))]}};
  }

  // Where within the series interval the channel peak elutes. Synchronous averaging: the profile
  // of the signal averaged over the series positions on an interval-long segment around each window center. The profile apex is the usual position of the most prominent peak
  // of the channel relative to the window center; positions with the highest peaks dominate the average (for a calibration, the upper
  // levels, where the species peak is best visible). Species of one file may elute tens of seconds after the peak
  // from which the series was detected, and then the windows sit on a foreign peak. Only a hint: which
  // channel peak is the species is known to the user (channel window shift: plan.shifts).
  // grid = {center, period, count, omit: [numbers]}. Returns {offset: s from the window center (−interval/2…interval/2), contrast:
  // (apex − median) / (apex − minimum) of the profile} or null.
  function channelPhase(times, signal, grid) {
    const n = times.length, dt = (times[n - 1] - times[0]) / (n - 1), half = Math.round(grid.period / 2 / dt);
    if (!(dt > 0) || half < 3) return null;
    const skip = new Set(grid.omit ?? []), sum = new Float64Array(2 * half), count = new Float64Array(2 * half);
    for (let k = 0; k < grid.count; k++) {
      if (skip.has(k + 1)) continue;
      const c = Tools.nearestScan(times, grid.center + grid.period * k);
      for (let j = -half; j < half; j++) { const i = c + j; if (i >= 0 && i < n) { sum[j + half] += signal[i]; count[j + half]++; } }
    }
    if (count.some(v => !v)) return null;
    const mean = Array.from(sum, (v, i) => v / count[i]), m = mean.length;
    const smooth = mean.map((_, i) => { let s = 0; for (let j = -2; j <= 2; j++) s += mean[(i + j + m) % m]; return s / 5; });
    let top = 0, low = Infinity;
    smooth.forEach((v, i) => { if (v > smooth[top]) top = i; if (v < low) low = v; });
    const middle = [...smooth].sort((a, b) => a - b)[m >> 1];
    return {offset: (top - half) * dt, contrast: smooth[top] > low ? (smooth[top] - middle) / (smooth[top] - low) : 0};
  }
  // Position numbers in the form "2, 5–7" for the gaps field.
  // --- Single injections: significant peaks in the whole channel record, without a series ---
  // For a file without a series of ≥ 3 injections (a standard, a single sample), or via the "Find peaks in the record" button.
  // Background: "opening" of the smoothed signal (running minimum, then maximum over ±W scans) and smoothing over ±W: it passes
  // under peaks narrower than ~2W and follows slow drift. W = 4 widths at half height of the highest peak (at least 10 s).
  // A peak is a local maximum of the residual above snr·σ (σ is the first-difference noise, as in detectSeries) that stands out above the neighboring
  // valleys by at least max(snr·σ/2, 2 % of its height) and is not lower than minFraction of the highest peak of the channel; at most maxPeaks
  // of the highest. Limits: see below. Knows nothing about analytes or file names.
  // Returns {peaks: [{start, end, apex, height, snr, window, how: "proposal"|"residual", flags|code, open}], noise,
  // width (FWHM of the highest peak, s)} or {peaks: [], reason}.
  function findPeaks(times, signal, options = {}) {
    const {snr = 10, minFraction = .005, maxPeaks = 10} = options, n = signal.length;
    if (n < 30) return {peaks: [], reason: "запись слишком короткая"};
    const steps = [], diffs = [];
    for (let i = 1; i < n; i++) { steps.push(times[i] - times[i - 1]); diffs.push(signal[i] - signal[i - 1]); }
    const dt = median(steps), dm = median(diffs);
    let noise = 1.4826 * median(diffs.map(v => Math.abs(v - dm))) / Math.SQRT2;
    // A count signal with many equal values gives MAD = 0: then the mean absolute difference is used.
    if (!(noise > 0)) noise = diffs.reduce((sum, v) => sum + Math.abs(v - dm), 0) / diffs.length / Math.SQRT2;
    if (!(noise > 0) || !(dt > 0)) return {peaks: [], reason: "сигнал без шума и без пиков"};
    const smooth = (x, h) => {
      const out = new Float64Array(n), sum = new Float64Array(n + 1);
      for (let i = 0; i < n; i++) sum[i + 1] = sum[i] + x[i];
      for (let i = 0; i < n; i++) { const a = Math.max(0, i - h), b = Math.min(n - 1, i + h); out[i] = (sum[b + 1] - sum[a]) / (b - a + 1); }
      return out;
    };
    // Running minimum/maximum in O(n) (index queue).
    const slide = (x, w, pick) => {
      const out = new Float64Array(n), q = [];
      let head = 0;
      for (let i = 0, j = 0; i < n; i++) {
        for (; j <= Math.min(n - 1, i + w); j++) { while (q.length > head && !pick(x[q[q.length - 1]], x[j])) q.pop(); q.push(j); }
        while (q[head] < i - w) head++;
        out[i] = x[q[head]];
      }
      return out;
    };
    const baseline = (s, w) => smooth(slide(slide(s, w, (a, b) => a < b), w, (a, b) => a > b), w);
    let sm = null;
    const residual = (h, w) => { sm = smooth(signal, h); const b = baseline(sm, w); return sm.map((v, i) => v - b[i]); };
    // First pass: background window 30 s; the width of the highest peak sets the smoothing and the background window of the second pass.
    let e = residual(1, Math.max(5, Math.round(30 / dt))), top = 0;
    for (let i = 1; i < n; i++) if (e[i] > e[top]) top = i;
    if (!(e[top] >= snr * noise)) return {peaks: [], noise, reason: "нет пиков выше " + snr + " шумов"};
    let lo = top, hi = top;
    while (lo > 0 && e[lo - 1] > e[top] / 2) lo--;
    while (hi < n - 1 && e[hi + 1] > e[top] / 2) hi++;
    const fwhm = Math.max(1, hi - lo + 1), h = Math.min(4, Math.max(1, Math.round(fwhm / 4)));
    e = residual(h, Math.max(Math.round(10 / dt), 4 * fwhm));
    const sigma = noise / Math.sqrt(2 * h + 1);
    // Candidates and prominence above the neighboring valleys.
    const found = [];
    for (let i = 1; i < n - 1; i++) {
      if (!(e[i] > e[i - 1] && e[i] >= e[i + 1] && e[i] >= snr * noise)) continue;
      let left = e[i], right = e[i];
      for (let k = i - 1; k >= 0 && e[k] <= e[i]; k--) left = Math.min(left, e[k]);
      for (let k = i + 1; k < n && e[k] <= e[i]; k++) right = Math.min(right, e[k]);
      if (e[i] - Math.max(left, right) >= Math.max(snr * noise / 2, .02 * e[i])) found.push(i);
    }
    if (!found.length) return {peaks: [], noise, reason: "нет пиков выше " + snr + " шумов"};
    const tallest = Math.max(...found.map(i => e[i]));
    const kept = found.filter(i => e[i] >= minFraction * tallest).sort((a, b) => e[b] - e[a]).slice(0, maxPeaks).sort((a, b) => a - b);
    // Limit search window around each apex: 5 half-widths to the left and 8 to the right (tail), but not beyond the valley to the neighboring
    // apex found or the edge of the record. Inside it the same v2 boundary proposal as in a series (SeriesTools.propose):
    // the limits of one species do not depend on whether the file holds one injection or a series. If there is no proposal (peak at the edge
    // of the window, several maxima, a side does not fall to the background), limits come from the residual above the file background (fallback).
    const valley = (i, j) => { let low = i; for (let k = i; k <= j; k++) if (e[k] < e[low]) low = k; return low; };
    const peaks = kept.map((apex, k) => {
      const H = e[apex], half = d => { let i = apex; while (i + d >= 0 && i + d < n && e[i + d] > H / 2) i += d; return Math.abs(i - apex) + 1; };
      const from = k > 0 ? valley(kept[k - 1], apex) : 0, to = k < kept.length - 1 ? valley(apex, kept[k + 1]) : n - 1;
      const a = Math.max(from, apex - Math.max(8, 5 * half(-1))), b = Math.min(to, apex + Math.max(8, 8 * half(1)));
      const c = propose(times, signal, a, b, {});
      if (c.start !== undefined && c.start <= apex && apex <= c.end)
        return {start: c.start, end: c.end, apex, height: H, snr: H / noise, window: [a, b], how: "proposal", flags: c.flags};
      // Fallback: from the apex down to the noise level max(σs, 0.1 % of the height) plus h+1 scans, or to a valley beyond which the rise
      // exceeds max(4σs, 2 % of the height).
      const stop = Math.max(sigma, .001 * H), rise = Math.max(4 * sigma, .02 * H), bound = {};
      for (const d of [-1, 1]) {
        const limit = d < 0 ? from : to;
        let low = apex, at = null;
        for (let i = apex + d; d < 0 ? i >= limit : i <= limit; i += d) {
          if (e[i] < e[low]) low = i;
          if (e[i] <= stop) { at = Math.max(Math.min(i + d * (h + 1), limit === to ? to : n - 1), limit === from ? from : 0); break; }
          if (e[i] - e[low] > rise) { at = low; break; }
        }
        bound[d] = at ?? low;
        bound["open" + d] = at === null;
      }
      return {start: bound[-1], end: bound[1], apex, height: H, snr: H / noise, window: [a, b], how: "residual", code: c.code,
              open: bound["open-1"] || bound.open1};
    });
    // Neighboring windows do not overlap: on intersection both limits go to the valley between the apexes.
    for (let k = 1; k < peaks.length; k++) {
      const a = peaks[k - 1], b = peaks[k];
      if (a.end <= b.start) continue;
      a.end = b.start = valley(a.apex, b.apex);
    }
    // A peak must also stand out above the chord between its limits (smoothed signal): the apex by at least snr·σ/2,
    // as in the prominence rule, and the area above the chord must be positive. A hump on the convex decay of a large peak's tail stands out above
    // the file background, but its area from the straight line through the limits is negative.
    for (const p of peaks) {
      let top = -Infinity, net = 0;
      for (let i = p.start; i <= p.end; i++) {
        const d = sm[i] - (sm[p.start] + (sm[p.end] - sm[p.start]) * (times[i] - times[p.start]) / (times[p.end] - times[p.start] || 1));
        top = Math.max(top, d); net += d;
      }
      p.chord = net > 0 ? top : 0;
    }
    return {peaks: peaks.filter(p => p.end - p.start >= 3 && p.chord >= snr * noise / 2), noise, width: fwhm * dt};
  }

  // Disputed baseline. Window area with the other baseline: "background level" (horizontal, backgroundLevel or a level
  // set manually) versus "straight line through the limits". They differ when a window edge is not on the background: the window ends on the tail
  // of the peak, on the slope of a neighboring peak or on drift. The program does not know which baseline is right (the tail of its own peak favors the level,
  // the decay of a foreign peak under a blank favors the line), so this is an overview note: it does not affect automatic processing or "Need attention".
  // A difference is disputed if it exceeds BASE_DISPUTE % of the larger absolute area and is larger than 10·σ·W (σ is the channel noise from
  // background stretches, PeakTools.channelNoise; W is the window duration, s): for tiny areas in the noise a relative difference
  // means nothing. The first-difference noise of the whole signal does not work for this: peak slopes inflate it many times and
  // suppress the note for windows whose edge is on a tail shoulder. A typical disputed case: the right edge of the window is noticeably above
  // the background (tail cut off) or the edge is on a tail shoulder; weak channels have more such windows.
  const BASE_DISPUTE = 20, channelNoise = Tools.channelNoise;   // noise of the whole channel (peaks.js, cached per array)
  // base is the window baseline (p.base): {mode: "level" | "skim", auto, level} or absent (straight line). Disputedness is judged on level versus line, as
  // before; the area with the exponential skim is always computed (areas.skim). Returns mode (current baseline),
  // current, areas {level, line, skim}, otherMode: the baseline to compare with (the hinted one if it is not current, otherwise
  // the usual alternative: level ↔ line, from skim to level), other: its area, change: area change on switching
  // to it (% of the current one, null for zero), spread, disputed and, if disputed, the hint baseLean.
  function baseDispute(times, signal, start, end, base) {
    const mode = base?.mode === "level" || base?.mode === "skim" ? base.mode : "line";
    const level = mode !== "line" ? Tools.levelOf(times, signal, base, start, end) : Tools.backgroundLevel(times, signal, start, end);
    const flat = Tools.integrate(times, signal, start, end, level).area, line = Tools.integrate(times, signal, start, end).area;
    const areas = {level: flat, line, skim: Tools.integrate(times, signal, start, end, {level, skim: true}).area};
    const current = areas[mode], diff = Math.abs(flat - line);
    const spread = Math.max(Math.abs(flat), Math.abs(line)) > 0 ? diff / Math.max(Math.abs(flat), Math.abs(line)) * 100 : 0;
    const disputed = spread > BASE_DISPUTE && diff > 10 * channelNoise(signal, times) * (times[end] - times[start]);
    let hint = disputed ? baseLean(times, signal, start, end, level, flat, line) : {};
    // A hint toward a baseline with area ≤ 0 makes no sense: the line (or skim) runs above the signal. If the area with the line is ≤ 0,
    // the window edge is usually on the slope of another peak (e.g. the front of the next peak at the window limit of an empty channel),
    // and only the "skim" hint is kept: for a peak on a neighbor's tail the line through the valley may also run above the signal.
    if (hint.lean && (!(areas[hint.lean] > 0) || (!(line > 0) && hint.lean !== "skim"))) hint = {lean: null, cause: "negative", side: hint.side};
    const otherMode = hint.lean && hint.lean !== mode ? hint.lean : mode === "level" ? "line" : "level", other = areas[otherMode];
    return {mode, current, areas, other, otherMode, level, spread,
            change: current !== 0 ? (other - current) / Math.abs(current) * 100 : null, disputed, ...hint};
  }
  // Hint about which baseline is closer (only for a disputed one). Look beyond the higher window limit, 30 s outward:
  //  • the signal immediately falls toward the background (below a quarter of the limit's height above the background): the window cuts the edge of the same peak;
  //    the background level is closer, and widening the limit is better (lean "level", cause "tail");
  //  • the signal rises to the apex of a neighboring peak and falls again after it: the limit is in the valley between peaks. Usually the
  //    background level is closer: this is a perpendicular drop from the valley, and the losses and gains from the neighbors nearly cancel
  //    (lean "level", cause "valley"). But if the neighbor has a long tail toward the window (asymmetry at half height
  //    above TAIL), the window peak sits on this tail: the level overestimates the area and the line underestimates it, so the exponential
  //    skim along the neighbor's tail is closer (lean "skim", cause "rider"; exploration on synthetic data: median |error|
  //    8 % versus 38–39 % for level and line; for a Gaussian neighbor without a tail the skim is worse than the level, cause "valley" there);
  //  • the signal does not return to the background and there is no neighbor apex within 30 s: background drift or a long decay of the neighbor:
  //    for a linear rise the straight line through the limits is closer (lean "line"), for a convex one (neighbor's exponential) the skim
  //    (lean "skim"), cause "rise";
  //  • area with the background level ≤ 0, area of the hinted baseline ≤ 0, or area with the line ≤ 0 while the hint is not "skim":
  //    no hint (lean null, cause "negative"; checked in baseDispute). A skim with a line area ≤ 0 stays
  //    (for a peak on a neighbor's tail the line through the valley is often above the signal while the skim is right: check base_dispute.js,
  //    scenario 9).
  // The thresholds were chosen on synthetic data (check base_dispute.js) and are not standard values; the same check shows how often
  // the hint is right in each scenario. tail is the neighbor's asymmetry (for the checks).
  const TAIL = 1.25;
  function baseLean(times, signal, start, end, level, flat, line) {
    if (!(flat > 0)) return {lean: null, cause: "negative"};
    const n = signal.length, h = 2, mean = i => {
      let sum = 0, k = 0;
      for (let j = Math.max(0, i - h); j <= Math.min(n - 1, i + h); j++) { sum += signal[j]; k++; }
      return sum / k;
    };
    const a = mean(start) - level, b = mean(end) - level, side = b >= a ? 1 : -1, edge = side > 0 ? end : start, rise = Math.max(a, b);
    const dt = (times[n - 1] - times[0]) / (n - 1), reach = Math.round(30 / dt);
    if (!(rise > 0) || (side > 0 ? edge + h + 1 > n - 1 : edge - h - 1 < 0)) return {lean: null, cause: null};
    let height = 0;
    for (let i = start; i <= end; i++) height = Math.max(height, mean(i) - level);
    const margin = .05 * rise + 3 * channelNoise(signal, times);
    let top = -Infinity, topAt = edge, risen = false;
    for (let k = 1; k <= reach; k++) {
      const i = edge + side * k;
      if (i < 0 || i > n - 1) break;
      const v = mean(i) - level;
      if (!risen && v < rise / 4) return {lean: "level", cause: "tail", side};
      if (v > rise + margin) risen = true;
      if (v > top) { top = v; topAt = i; }
      if (risen && v < .8 * top) {   // neighbor apex passed
        // Whether the neighbor has a long tail under the window: the neighbor's asymmetry at half height, the decay toward the window (d50)
        // versus the rise on the far side (a50). A Gaussian peak gives 1, a peak tailing toward the window more.
        // Above TAIL the window peak sits on the neighbor's tail: the background level captures the tail, the line cuts its own peak,
        // and the exponential skim is closer. If the neighbor does not fall to half height before the valley, the peaks overlap strongly and the background level is closer.
        let d50 = null, a50 = null;
        for (let i = topAt; i !== edge; i -= side) if (mean(i) - level <= top / 2) { d50 = Math.abs(times[i] - times[topAt]); break; }
        for (let k = 1; k <= 2 * reach; k++) {
          const i = topAt + side * k;
          if (i < 0 || i > n - 1) break;
          if (mean(i) - level <= top / 2) { a50 = Math.abs(times[i] - times[topAt]); break; }
        }
        const tail = d50 !== null && a50 > 0 ? d50 / a50 : null;
        // Height rules like those of manual choice in processing software ("skim only a peak lower than the neighbor", "neighbor 2–5 times higher")
        // are not used here: on synthetic data the exponential skim is more accurate also for a peak higher than a tailing neighbor, and such rules lowered the share
        // of correct hints (check base_dispute.js, scenarios 9–11).
        const tailing = tail !== null && tail > TAIL;
        return tailing ? {lean: "skim", cause: "rider", side, tail} : {lean: "level", cause: "valley", side, tail};
      }
    }
    // Did not return to the background and there is no neighbor apex: background drift (line) or a long exponential slope of the neighbor (skim).
    // Distinguished by the convexity of the signal beyond the limit: means over three 10 s segments (v1, v2, v3); for linear drift
    // v3 − 2v2 + v1 ≈ 0, for an exponential with τ 10–40 s it is 0.12–0.46 of (v3 − v1). Skim only with significant convexity
    // (more than 0.1 · (v3 − v1) and more than 3 noise units of this difference), otherwise the line.
    const third = Math.floor(reach / 3);
    if (third >= 3 && (side > 0 ? edge + 3 * third <= n - 1 : edge - 3 * third >= 0)) {
      const part = q => { let sum = 0; for (let k = q * third + 1; k <= (q + 1) * third; k++) sum += signal[edge + side * k]; return sum / third - level; };
      const v1 = part(0), v2 = part(1), v3 = part(2), bend = v3 - 2 * v2 + v1;
      if (v3 > v1 && bend > .1 * (v3 - v1) && bend > 3 * Math.sqrt(6 / third) * channelNoise(signal, times))
        return {lean: "skim", cause: "rise", side, bend: bend / (v3 - v1)};
      return {lean: "line", cause: "rise", side, bend: v3 > v1 ? bend / (v3 - v1) : null};
    }
    return {lean: "line", cause: "rise", side};
  }

  // Matching peaks of one channel across files ("one injection per file"): the peak of a species in different files
  // elutes at almost the same time. items: [{file, mass, rt (s), …}]. For each channel, peaks in increasing RT: a peak joins
  // the group of this channel nearest by median RT that does not yet contain its file and whose median is no farther than tolerance (s); otherwise
  // it starts a new one. Two peaks of one file never go into one group. Returns [{mass, rt (median, s), members:
  // Map(file → item)}] in increasing m/z, then RT.
  function matchPeaks(items, tolerance) {
    const byMass = new Map(), result = [];
    for (const item of items) { if (!byMass.has(item.mass)) byMass.set(item.mass, []); byMass.get(item.mass).push(item); }
    for (const mass of [...byMass.keys()].sort((a, b) => a - b)) {
      const groups = [];
      for (const item of byMass.get(mass).sort((a, b) => a.rt - b.rt)) {
        let best = null, distance = Infinity;
        for (const g of groups) {
          const d = Math.abs(item.rt - median(g.times));
          if (!g.members.has(item.file) && d <= tolerance && d < distance) { best = g; distance = d; }
        }
        if (best) { best.members.set(item.file, item); best.times.push(item.rt); }
        else groups.push({mass, members: new Map([[item.file, item]]), times: [item.rt]});
      }
      result.push(...groups.map(g => ({mass, rt: median(g.times), members: g.members})).sort((a, b) => a.rt - b.rt));
    }
    return result;
  }

  function omitText(list) {
    const parts = [];
    for (let i = 0; i < list.length; i++) {
      let j = i;
      while (j + 1 < list.length && list[j + 1] === list[j] + 1) j++;
      parts.push(j > i ? list[i] + "–" + list[j] : String(list[i]));
      i = j;
    }
    return parts.join(", ");
  }

  return {findPeaks, matchPeaks, baseDispute, channelNoise, BASE_DISPUTE, assess, secondary, beyond, propose, sensitivity, notes, attention, fresh, confident, unreviewed, rtCheck, expectedApex, referenceChannel,
          seriesReference, seriesPass, clipFront, detectSeries, detectBest, credible, channelPhase, SERIES_MIN, omitText, flagText, candidateText, SHIFT, SENSITIVE, RT_MIN_WINDOWS, RT_MIN_TOLERANCE};
})();
if (typeof module !== "undefined" && module.exports) module.exports = SeriesTools;
