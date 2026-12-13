// Limits are inclusive scan indices. Time is in seconds.
"use strict";
const PeakTools = (() => {
  const format = "ChromatoLab/manual-peaks";
  const method = "linear-endpoints/signed-trapezoid/v1";
  // A window with the field base = {mode: "level"} is computed from a horizontal baseline at the background level with vertical limits.
  // The field is optional: without it the baseline is a straight line through the signal at the limits (method). In the CSV such a window has its own method.
  const levelMethod = "level-dropline/signed-trapezoid/v1";
  // A window with base = {mode: "skim"} is a peak on the tail (or front) of a neighboring peak:
  // the baseline is an exponential through the signal at the window limits with an asymptote at the background level (exponential skim,
  // like the "Exponential" model in Agilent OpenLab: a curve through the start and end of the child peak). The signal at the limits is the mean
  // over 5 scans (end-point noise affects the curve less); the limits are vertical, as for the background level.
  // If the window edge is at or below the background, the exponential is undefined and the baseline equals the background level (also its limit).
  const skimMethod = "exp-skim-dropline/signed-trapezoid/v1";

  // level is a number: horizontal baseline at this level and vertical limits (the signal at the limits is not set to zero).
  // level is {level: number, skim: true}: an exponential through the window limits above this level (skimMethod).
  // Otherwise the baseline is a straight line through the raw points at the limits.
  function integrate(times, signal, start, end, level) {
    if (!Number.isInteger(start) || !Number.isInteger(end) ||
        start < 0 || start >= end || end >= times.length || signal.length !== times.length)
      throw new Error("Проверьте границы пика.");
    const skim = level !== null && typeof level === "object" && level.skim === true && Number.isFinite(level.level);
    if (skim) level = level.level;
    const flat = Number.isFinite(level);
    const width = times[end] - times[start];
    const slope = (signal[end] - signal[start]) / width;
    let baseline = flat ? () => level : i => i === end ? signal[end] : signal[start] + slope * (times[i] - times[start]);
    if (skim) {
      const ys = edgeMean(signal, start) - level, ye = edgeMean(signal, end) - level;
      if (ys > 0 && ye > 0) baseline = i => level + ys * Math.pow(ye / ys, (times[i] - times[start]) / width);
    }
    let area = 0, height = 0, apex = start, previous = flat ? signal[start] - baseline(start) : 0;
    if (previous > 0) height = previous;
    for (let i = start + 1; i <= end; i++) {
      const current = !flat && i === end ? 0 : signal[i] - baseline(i);
      area += (current + previous) * (times[i] - times[i-1]) / 2;
      if (current > height) { height = current; apex = i; }
      previous = current;
    }
    return {area, height, apex: height > 0 ? apex : null, baseline, level: flat ? level : null, skim};
  }
  // Mean of the signal over 5 scans around i (at the edge of the record, over the available ones).
  function edgeMean(signal, i, h = 2) {
    let sum = 0, k = 0;
    for (let j = Math.max(0, i - h); j <= Math.min(signal.length - 1, i + h); j++) { sum += signal[j]; k++; }
    return sum / k;
  }

  // Channel noise from the first differences of the whole signal (the earlier estimate): 1.4826·MAD/√2. It is too high when peaks take a noticeable
  // share of the record (in the example 2 times for the standard, 40–55 times for channels with two peaks per injection). It remains a fallback
  // for channelNoise when there are too few background stretches, and for comparison in the checks.
  function diffNoise(signal) {
    const d = [];
    for (let i = 1; i < signal.length; i++) d.push(signal[i] - signal[i - 1]);
    const c = median(d);
    return d.length ? 1.4826 * median(d.map(v => Math.abs(v - c))) / Math.SQRT2 : 0;
  }
  // Running minimum or maximum over ±h points (van Herk–Gil–Werman, O(n)); at the edges over the available points.
  function rolling(values, h, pick, identity) {
    const n = values.length, k = 2 * h + 1, m = n + 2 * h, a = new Float64Array(m), left = new Float64Array(m), right = new Float64Array(m);
    for (let i = 0; i < m; i++) a[i] = i < h || i >= n + h ? identity : values[i - h];
    for (let i = 0; i < m; i++) left[i] = i % k === 0 ? a[i] : pick(left[i - 1], a[i]);
    for (let i = m - 1; i >= 0; i--) right[i] = i % k === k - 1 || i === m - 1 ? a[i] : pick(right[i + 1], a[i]);
    const out = new Float64Array(n);
    for (let i = 0; i < n; i++) out[i] = pick(right[i], left[i + 2 * h]);
    return out;
  }
  // Channel noise from background stretches only, without peak slopes. Needed by the thresholds that compare means over 5
  // scans (moving a window edge, "disputed baseline", background level correction, coloring of preview windows).
  //  1. Lower envelope: mean over 5 scans, running minimum, then running maximum over ±30 s (morphological
  //     opening: removes peaks narrower than ~60 s, follows the background).
  //  2. "Loud" scans: the 5-scan mean is more than 6σ₅ above the envelope (σ₅ is the noise of a 5-scan mean). Quiet scans are
  //     more than 3 s (and 2 scans) away from loud ones: peak slopes and tails do not enter the estimate.
  //  3. Noise from second differences of 5-scan means on quiet stretches (15 quiet scans in a row, three adjacent means):
  //     m₃ − 2m₂ + m₁, σ = 1.4826·MAD/√(6/5). For white noise this is the usual single-scan σ; for correlated noise (slow
  //     background fluctuations, common in real records) it is the noise on the scale the thresholds see.
  //     The second difference is insensitive to the background slope: on the exponential slope of a large neighbor the first difference of means
  //     overestimated the noise about 15-fold, the second difference about 3-fold (exploration on synthetic data).
  //  4. Start: noise of the residual of a 7-scan quadratic smoothing; steps 2–3 repeat with the new σ until convergence (2 %,
  //     at most 16 times). If quiet stretches give fewer than 30 differences, σ is doubled (the "loud" threshold is too low).
  //  5. The noise is not below 0.85 of the white noise of the quiet scans: for noise without negative correlation between neighboring scans, the noise of 5-scan means
  //     on this scale is not smaller than the white noise. Needed when background gaps between peaks are shorter than ~15 scans: the estimate then
  //     rests on 1–2 stretches (start and end of the record) and scatters by ±20–25 % (tests/test_peaks.js).
  // If no background stretches are found, the noise comes from the first differences of the whole signal (diffNoise). Checked on synthetic data
  // (example: 39, 61, 52, 33, 49 for true 40, 60, 50, 30, 50; synthetic series with frequent peaks, tails, scan intervals
  // of 0.2–1 s and AR(1) noise: check level_depth.js). With correlated noise the estimate is below the true noise of the 5-scan
  // mean (φ 0.5 by 9 %, φ 0.7 by 25 %, φ 0.8 by 37 %): neighboring means are correlated too.
  // Cached per signal array; times is the time in s (without it the step is taken as 1 s). Returns {noise, white, share, ok}:
  // white is the white noise from first differences of quiet scans, share the fraction of quiet scans, ok the mask of quiet scans (or null).
  const QUIET_REACH = 30, QUIET_K = 6, QUIET_GAP = 3;
  const noiseCache = new WeakMap();
  function quietScans(signal, times) {
    if (noiseCache.has(signal)) return noiseCache.get(signal);
    const n = signal.length, mad = v => { const c = median(v); return 1.4826 * median(v.map(x => Math.abs(x - c))); };
    const dt = times && times.length === n && n > 1 ? (times[n - 1] - times[0]) / (n - 1) : 1;
    let result = {noise: diffNoise(signal), white: null, share: 0, ok: null};
    if (n >= 40 && dt > 0) {
      const mean5 = new Float64Array(n);
      for (let i = 0; i < n; i++) mean5[i] = edgeMean(signal, i);
      const w = Math.max(2, Math.round(QUIET_REACH / dt)), gap = 2 + Math.round(QUIET_GAP / dt);
      const lower = rolling(rolling(mean5, w, Math.min, Infinity), w, Math.max, -Infinity);
      const r = [];
      for (let i = 3; i < n - 3; i++) r.push(signal[i] - (7 * signal[i] + 6 * (signal[i - 1] + signal[i + 1]) + 3 * (signal[i - 2] + signal[i + 2]) - 2 * (signal[i - 3] + signal[i + 3])) / 21);
      let sigma = mad(r) / Math.sqrt(2 / 3), found = null;
      for (let step = 0; step < 16 && sigma > 0; step++) {
        const limit = QUIET_K * sigma / Math.sqrt(5), ok = new Uint8Array(n), before = new Float64Array(n);
        let last = -Infinity, next = Infinity;
        for (let i = 0; i < n; i++) { if (mean5[i] - lower[i] > limit) last = i; before[i] = last; }
        for (let i = n - 1; i >= 0; i--) { if (mean5[i] - lower[i] > limit) next = i; ok[i] = i - before[i] > gap && next - i > gap ? 1 : 0; }
        const d = [], b = [];
        for (let i = 1, run = 1; i < n; i++) {
          run = ok[i] ? (ok[i - 1] ? run + 1 : 1) : 0;
          if (run >= 2) d.push(signal[i] - signal[i - 1]);
          if (run >= 15) {
            let a = 0, m = 0, c = 0;
            for (let j = 0; j < 5; j++) { a += signal[i - 14 + j]; m += signal[i - 9 + j]; c += signal[i - 4 + j]; }
            b.push((c - 2 * m + a) / 5);
          }
        }
        if (b.length < 30) { sigma *= 2; continue; }
        let share = 0; for (let i = 0; i < n; i++) share += ok[i];
        const white = mad(d) / Math.SQRT2;
        found = {noise: Math.max(mad(b) / Math.sqrt(6 / 5), .85 * white), white, share: share / n, ok};
        if (!(found.noise > 0) || Math.abs(found.noise / sigma - 1) < .02) break;
        sigma = found.noise;
      }
      if (found && found.noise > 0) result = found;
    }
    noiseCache.set(signal, result);
    return result;
  }
  const channelNoise = (signal, times) => quietScans(signal, times).noise;

  // Mean background level near a window (checks on synthetic data: synthetic_peaks.js and level_depth.js):
  // minimum of the 5-scan moving average within ±30 s of the limits (lower edge of the background, how = "low") plus the expected
  // depth of this minimum below the mean background (how = "mean"): D(L)·σ₅.
  //  • D(L) is the expected depth of the minimum of a 5-scan moving average of white noise over L positions, in σ of the mean
  //    (table DEPTH, simulation in check level_depth.js; linear in ln L between points). The earlier
  //    Gumbel approximation for L/5 independent stretches underestimated the depth by 0.5–0.6 σ₅ (for L = 60–120: 1.46–1.79
  //    instead of 2.08–2.38), the level fell below the background and weak peaks were overestimated (height 10σ: +8 %). This was masked
  //    by the overestimated channel noise.
  //  • L is the number of quiet positions of the stretch (outside peaks and their slopes, quietScans): the minimum can only lie on the background. If there are
  //    neighboring peaks within ±30 s, fewer positions are at the background, and counting all L raised the level above the background (a product with a neighbor
  //    20 s away: −20 % area; with quiet positions +1 %). Without a quiet mask, all positions.
  //  • σ₅ is the noise of a 5-scan mean: on the 5-scan scale (second differences of means, as for the channel noise) on this stretch,
  //    but not above the channel noise: near the slopes of neighboring peaks the local estimate is too high. First differences (white noise) would
  //    underestimate the correction for correlated noise (AR(1), φ = 0.5: level 0.8 σ₅ below the background, weak-peak area +18 %).
  // Synthetic data (check level_depth.js, peak height 10σ, window ±12 s): white noise −0.05 σ₅ (+0.8 % area), AR(1)
  // φ = 0.5 −0.16 σ₅ (+3.5 %), φ = 0.8 −0.52 σ₅ (+14 %), neighbor 20 s away +0.31 σ₅ (+0.2 %). Limitation: with dense weak
  // peaks (a small peak every 30 s, below the "loud" threshold) some quiet positions lie on the humps, the level is above the background by
  // 0.4–0.9 σ₅, and the area of a weak peak (SNR < 10) is 10–18 % too low (check synthetic_peaks.js).
  const DEPTH = [[1, 0], [2, .252], [3, .431], [4, .576], [5, .702], [7, .907], [10, 1.121], [15, 1.354], [20, 1.521], [30, 1.737],
    [45, 1.939], [60, 2.078], [90, 2.258], [120, 2.382], [180, 2.540], [240, 2.646], [360, 2.798], [600, 2.984], [1200, 3.200],
    [2400, 3.416], [4800, 3.594]];
  function minimumDepth(L) {
    if (!(L > 1)) return 0;
    let k = 1;
    while (k < DEPTH.length - 1 && DEPTH[k][0] < L) k++;
    const [l0, d0] = DEPTH[k - 1], [l1, d1] = DEPTH[k];
    return d0 + (d1 - d0) * (Math.log(L) - Math.log(l0)) / (Math.log(l1) - Math.log(l0));
  }
  function backgroundLevel(times, signal, start, end, how = "mean", seconds = 30) {
    const h = 2, n = signal.length, dt = (times[n - 1] - times[0]) / (n - 1);
    const reach = Math.max(h + 1, Math.round(seconds / dt));
    const from = Math.max(h, start - reach), to = Math.min(n - 1 - h, end + reach);
    let low = Infinity;
    for (let i = from; i <= to; i++) low = Math.min(low, edgeMean(signal, i));
    if (how === "low") return low;
    const b = [];
    for (let i = from + 5; i + 5 <= to; i++) b.push(edgeMean(signal, i + 5) - 2 * edgeMean(signal, i) + edgeMean(signal, i - 5));
    const center = median(b), quiet = quietScans(signal, times);
    const local = b.length >= 5 ? 1.4826 * median(b.map(v => Math.abs(v - center))) / Math.sqrt(6 / 5) : Infinity;
    const noise = Math.min(local, quiet.noise);
    const sigma5 = noise / Math.sqrt(5);
    let positions = to - from + 1;
    if (quiet.ok) { positions = 0; for (let i = from; i <= to; i++) positions += quiet.ok[i]; }
    return low + minimumDepth(Math.max(5, positions)) * sigma5;
  }
  // Baseline level of a window: undefined means a straight line through the limits; otherwise a manually set level or the mean background near the limits
  // (for the exponential skim, the asymptote of the exponential).
  function levelOf(times, signal, base, start, end) {
    if (base?.mode !== "level" && base?.mode !== "skim") return undefined;
    return base.auto === false && Number.isFinite(base.level) ? base.level : backgroundLevel(times, signal, start, end);
  }
  const peakLevel = (times, signal, p) => levelOf(times, signal, p.base, p.start, p.end);
  // Baseline of a window as the last argument of integrate(): undefined (straight line), a number (level) or {level, skim: true}.
  function baseOf(times, signal, base, start, end) {
    const level = levelOf(times, signal, base, start, end);
    return base?.mode === "skim" && level !== undefined ? {level, skim: true} : level;
  }
  const peakBase = (times, signal, p) => baseOf(times, signal, p.base, p.start, p.end);
  const methodOf = base => base?.mode === "skim" ? skimMethod : base?.mode === "level" ? levelMethod : method;

  function median(values){
    const sorted=Array.from(values).sort((a,b)=>a-b);
    const mid=Math.floor(sorted.length/2);
    return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
  }

  // Boundary proposal v2. Only a proposal: the final integral is always computed by integrate().
  // v1 (below) put the limit at 2 % of the height. A baseline through such points cut off a band under the peak:
  // on the synthetic reference the area was 4–11 % too low, and even more for a weak signal.
  // v2 lowers the limit to the noise level of the smoothed residual and then moves h+1 more scans outward,
  // so that end-point noise does not take part in the stopping decision. The nearest valley between peaks
  // and the window edge bound the search: if the signal at the edge has already been at the noise level for a few scans, the limit is the window edge,
  // otherwise the result is "open" (the window cuts the peak). Check: synthetic_peaks.js (synthetic reference with known areas).
  // options.expected / options.tolerance (s): search for the apex only near the expected time,
  // e.g. from a reference channel. Not used in the interface yet: the benefit on the reference is mixed.
  // floorNoise, floorHeight, offset are for research only.
  function proposeBounds(times,signal,start,end,options={}) {
    const {expected=null,tolerance=0,floorNoise=1,floorHeight=.001,offset=true}=options;
    const n=end-start+1;
    if(n<11)return {code:"short",reason:"Для оценки фона нужно не менее 11 отсчётов."};
    // Preliminary background: a straight line through the medians of the outer 15 % of the window, as in v1.
    const flank=Math.max(3,Math.floor(n*.15));
    const leftTime=median(times.slice(start,start+flank)),rightTime=median(times.slice(end-flank+1,end+1));
    const level=median(signal.slice(start,start+flank));
    const slope=(median(signal.slice(end-flank+1,end+1))-level)/(rightTime-leftTime);
    const r=new Float64Array(n);
    for(let i=0;i<n;i++)r[i]=signal[start+i]-(level+slope*(times[start+i]-leftTime));
    // Noise from first differences inside each edge: a slope and a shallow tail in the edge hardly affect the estimate.
    const deviations=[];
    for(const from of [0,n-flank]){
      const d=[];
      for(let i=from+1;i<from+flank;i++)d.push(r[i]-r[i-1]);
      const m=median(d);
      for(const v of d)deviations.push(Math.abs(v-m));
    }
    const noise=1.4826*median(deviations)/Math.SQRT2;
    // Where to search for the apex.
    let lo=0,hi=n-1;
    if(expected!==null){
      lo=n;hi=-1;
      for(let i=0;i<n;i++)if(Math.abs(times[start+i]-expected)<=tolerance){lo=Math.min(lo,i);hi=Math.max(hi,i)}
      if(lo>hi)return {code:"rt",reason:"Ожидаемое время вершины вне окна. Сдвиньте окно."};
    }
    let raw=lo;
    for(let i=lo+1;i<=hi;i++)if(r[i]>r[raw])raw=i;
    // Smoothing with a 2h+1 moving average based on the rough width at half height: h ≈ FWHM/4, from 1 to 4 scans.
    let fl=raw,fr=raw;
    while(fl>0 && r[fl-1]>r[raw]/2)fl--;
    while(fr<n-1 && r[fr+1]>r[raw]/2)fr++;
    const h=Math.min(4,Math.max(1,Math.round((fr-fl+1)/4)));
    const s=new Float64Array(n);
    for(let i=0;i<n;i++){
      let sum=0,count=0;
      for(let j=Math.max(0,i-h);j<=Math.min(n-1,i+h);j++){sum+=r[j];count++}
      s[i]=sum/count;
    }
    const sigma=noise/Math.sqrt(2*h+1);
    let apex=lo;
    for(let i=lo+1;i<=hi;i++)if(s[i]>s[apex])apex=i;
    if(expected!==null && ((apex===lo && lo>0 && s[lo-1]>s[lo]) || (apex===hi && hi<n-1 && s[hi+1]>s[hi])))
      return {code:"rt",reason:"В ожидаемое время нет отдельной вершины: сигнал растёт к соседнему пику."};
    let height=-Infinity;
    for(let i=Math.max(0,apex-h);i<=Math.min(n-1,apex+h);i++)height=Math.max(height,r[i]);
    const peak=s[apex];
    if(peak<=0 || height<=Math.max(6*noise,8*Number.EPSILON*Math.max(1,Math.abs(level),Math.abs(signal[start+apex]))))
      return {code:"weak",reason:"Высота над оценённым фоном недостаточна для предложения границ."};
    if(apex<flank || apex>n-1-flank)return {code:"edge",reason:"Вершина у края окна. Уточните исходный интервал."};
    // Only one scan above half height: this is a spike, not a chromatographic peak.
    if(fl===fr)return {code:"narrow",reason:"Слишком мало отсчётов для устойчивого выделения пика."};
    const floor=Math.max(floorNoise*sigma,floorHeight*peak);
    const rise=Math.max(4*sigma,.02*peak);   // a rise after a minimum, taken as the start of a neighboring peak
    function walk(d){
      let i=apex,low=apex;
      for(;;){
        // The window edge comes before the background level. Near the edge the shortened smoothing picks up the peak front, so the decision
        // uses the raw residual: if the last max(2, h) scans at the edge are already at the noise level, the limit is the window edge.
        // Otherwise the peak is cut by the window (e.g. by a long tail) and there is no proposal.
        if(i+d<0 || i+d>=n){
          for(let k=0;k<Math.max(2,h);k++)if(r[i-d*k]>Math.max(2*noise,floorHeight*peak))return null;
          return {at:i,valley:false};
        }
        i+=d;
        if(s[i]<s[low])low=i;
        if(s[i]-s[low]>rise)return {at:low,valley:true};
        if(s[i]<=floor)break;
      }
      if(!offset)return {at:i,valley:false};
      let k=i,least=i;
      for(let step=0;step<=h;step++){
        if(k+d<0 || k+d>=n)break;
        k+=d;
        if(s[k]<s[least])least=k;
        if(s[k]-s[least]>rise)return {at:least,valley:true};
      }
      return {at:k,valley:false};
    }
    const left=walk(-1),right=walk(1);
    if(!left || !right)return {code:"open",reason:"Внутри окна не видны обе стороны пика до уровня фона."};
    const a=left.at,b=right.at;
    if(b-a<3)return {code:"narrow",reason:"Слишком мало отсчётов для устойчивого выделения пика."};
    // Without an expected time, two comparable rises separated by a pronounced valley are considered ambiguous.
    if(expected===null){
      for(const direction of [-1,1]){
        let valley=peak;
        for(let i=apex+direction;i>=0 && i<n;i+=direction){
          valley=Math.min(valley,s[i]);
          if(s[i]>=.45*peak && s[i]-valley>=Math.max(.25*peak,3*sigma))
            return {code:"multi",reason:"В окне несколько выраженных максимумов. Выберите границы вручную."};
        }
      }
    }
    if(a===0 && b===n-1)return {code:"same",reason:"Пик уже умещается в окне до уровня фона: предложение совпадает с текущими границами."};
    return {start:start+a,end:start+b,valley:[left.valley,right.valley]};
  }

  // The earlier variant v1. Kept only for comparison in the check synthetic_peaks.js.
  function proposeBoundsV1(times,signal,start,end,options={}) {
    const {heightFraction=.02,noiseFactor=2}=options;
    const n=end-start+1;
    if(n<11)return {code:"short",reason:"Для оценки фона нужно не менее 11 отсчётов."};
    function median(values){
      const sorted=values.slice().sort((a,b)=>a-b);
      const mid=Math.floor(sorted.length/2);
      return sorted.length%2?sorted[mid]:(sorted[mid-1]+sorted[mid])/2;
    }
    const flank=Math.max(3,Math.floor(n*.15));
    const left=Array.from(signal.slice(start,start+flank)),right=Array.from(signal.slice(end-flank+1,end+1));
    const leftTime=median(Array.from(times.slice(start,start+flank)));
    const rightTime=median(Array.from(times.slice(end-flank+1,end+1)));
    const level=median(left),slope=(median(right)-level)/(rightTime-leftTime);
    const residual=i=>signal[i]-(level+slope*(times[i]-leftTime));
    const edges=[];
    for(let k=0;k<flank;k++)edges.push(residual(start+k),residual(end-k));
    const center=median(edges), noise=1.4826*median(edges.map(v=>Math.abs(v-center)));
    let apex=start;
    for(let i=start+1;i<=end;i++)if(residual(i)>residual(apex))apex=i;
    const height=residual(apex);
    if(height<=Math.max(6*noise,8*Number.EPSILON*Math.max(1,Math.abs(level),Math.abs(signal[apex]))))
      return {code:"weak",reason:"Высота над оценённым фоном недостаточна для предложения границ."};
    if(apex<start+flank || apex>end-flank)return {code:"edge",reason:"Вершина у края окна. Уточните исходный интервал."};
    const threshold=Math.max(noiseFactor*noise,heightFraction*height);
    let a=apex,b=apex;
    while(a>start && residual(a)>threshold)a--;
    while(b<end && residual(b)>threshold)b++;
    if(residual(a)>threshold || residual(b)>threshold)
      return {code:"open",reason:"Внутри окна не видны обе стороны пика до уровня фона."};
    if(b-a<3)return {code:"narrow",reason:"Слишком мало отсчётов для устойчивого выделения пика."};
    // Two comparable rises separated by a pronounced valley are considered ambiguous.
    for(const direction of [-1,1]){
      let valley=height;
      for(let i=apex+direction;i>=start && i<=end;i+=direction){
        const value=residual(i);
        valley=Math.min(valley,value);
        if(value>=.45*height && value-valley>=Math.max(.25*height,3*noise))
          return {code:"multi",reason:"В окне несколько выраженных максимумов. Выберите границы вручную."};
      }
    }
    if(a===start && b===end)return {code:"same",reason:"По этому порогу получились те же границы окна."};
    return {start:a,end:b};
  }

  const states = Object.freeze({manual:"Ручная разметка", draft:"Черновик", checked:"Проверено", background:"Ожидаемый фон"});
  // Origin of the limits: an optional field of JSON v2. Older files do not have it.
  const origins = Object.freeze({template:"Шаблон серии", proposal:"Предложение алгоритма", manual:"Вручную", copy:"Копия окна"});
  function nearestScan(times,time) {
    let a=0,b=times.length-1;
    while(b-a>1){
      const mid=Math.floor((a+b)/2);
      if(times[mid]<time)a=mid;else b=mid;
    }
    return time-times[a]<=times[b]-time?a:b;
  }

  // shifts is the shift of the windows of individual channels from the series grid, in s ({m/z: s}): the species of the channel elutes at a different point
  // of the interval. Windows of a shifted channel that fall outside the record are not placed (their number is outside).
  function planWindows(run, peaks, options) {
    const {center,period,count,width,masses,omit,shifts={}}=options;
    const times=run.seconds;
    if(!Number.isFinite(center) || !Number.isInteger(count) || count<1 || count>1000 ||
       !Number.isFinite(period) || !Number.isFinite(width) || width<=0 || period<=0 || width>period)
      throw new Error("Проверьте центр, шаг, ширину и число позиций (1–1000). Ширина не может превышать шаг.");
    if(!masses.length || new Set(masses).size!==masses.length || masses.some(m=>!Object.hasOwn(run.channels,m)))
      throw new Error("Выберите каналы для разметки.");
    const skip=new Set();
    if(omit.trim()){
      for(const field of omit.split(/[,;]/)){
        const bounds=field.trim().match(/^(\d+)(?:\s*[-–—]\s*(\d+))?$/);
        if(!bounds)throw new Error("Укажите номера пропусков через запятую или диапазоном, например 2, 5–7.");
        const from=Number(bounds[1]),to=Number(bounds[2]??bounds[1]);
        if(from<1 || to>count || to<from)throw new Error("Номер пропуска вне диапазона позиций.");
        for(let i=from;i<=to;i++)skip.add(i);
      }
    }
    const slots=[];
    for(let i=0;i<count;i++){
      if(skip.has(i+1))continue;
      const mid=center+period*i, a=mid-width/2,b=mid+width/2;
      if(a<times[0] || b>times.at(-1))throw new Error("Окно позиции "+(i+1)+" выходит за пределы серии.");
      const start=nearestScan(times,a),end=nearestScan(times,b);
      if(end<=start || (slots.length && start<slots.at(-1).end))
        throw new Error("Проверьте ширину и шаг окон относительно частоты сканирования.");
      slots.push({position:i+1,start,end});
    }
    const entries=[];
    let conflicts=0,outside=0;
    for(const mass of masses){
      const occupied=peaks.filter(p=>p.source===run.source && p.mass===mass)
        .sort((a,b)=>a.start-b.start);
      const shift=Number.isFinite(shifts[mass])?shifts[mass]:0;
      if(Math.abs(shift)>=period)throw new Error("Сдвиг окон канала m/z "+mass+" должен быть меньше шага серии.");
      const own=!shift?slots:slots.flatMap(slot=>{
        const mid=center+period*(slot.position-1)+shift,a=mid-width/2,b=mid+width/2;
        if(a<times[0] || b>times.at(-1)){outside++;return []}
        return [{position:slot.position,start:nearestScan(times,a),end:nearestScan(times,b)}];
      });
      let index=0;
      for(const slot of own){
        while(index<occupied.length && occupied[index].end<=slot.start)index++;
        if(index<occupied.length && occupied[index].start<slot.end){conflicts++;continue}
        entries.push({...slot,mass,source:run.source,label:"Инъекция "+slot.position,autoLabel:true,review:"draft",origin:"template"});
      }
    }
    return {entries,slots,conflicts,omitted:skip.size,outside};
  }

  // For a window with a background level, the level used is also written to the file (for an automatic level for reference only;
  // on reading it is recomputed from the data in the same way).
  function project(peaks, runs=[]) {
    const used=new Set(peaks.map(p=>p.source));
    const sources=runs.filter(r=>used.has(r.source)).map(({source,name})=>({source,name}));
    const saved=peaks.map(p=>{
      if(p.base?.mode!=="level" && p.base?.mode!=="skim")return p;
      const run=runs.find(r=>r.source===p.source);
      const level=run?peakLevel(run.seconds,run.channels[p.mass],p):p.base.level;
      return {...p,base:{mode:p.base.mode,auto:p.base.auto!==false,level}};
    });
    return {format, version: 2, method, sources, peaks: saved};
  }

  function restore(data, runs) {
    if (data?.format !== format || ![1,2].includes(data.version) || data.method !== method || !Array.isArray(data.peaks))
      throw new Error("Нужен файл разметки ChromatoLab версии 1 или 2.");
    const known = new Map(runs.map(run => [run.source, run]));
    const ids = new Set();
    return data.peaks.map((entry, pos) => {
      const {id, source, start, end, label} = entry || {};
      let mass=entry?.mass;
      const run = known.get(source);
      if(!run){
        const item=Array.isArray(data.sources)?data.sources.find(r=>r?.source===source):null;
        const hint=typeof item?.name==="string"?item.name:String(source).slice(0,12);
        throw new Error("Среди открытых серий отсутствует CDF для строки "+(pos+1)+". Откройте исходный CDF ("+hint+") и повторите загрузку JSON.");
      }
      if(typeof mass==="string" && !Object.hasOwn(run.channels,mass) && /^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(mass))
        mass=Object.keys(run.channels).find(key=>Number(key)===Number(mass));
      if (typeof mass !== "string" || !Object.hasOwn(run.channels, mass))
        throw new Error("Среди открытых CDF отсутствует исходный файл или канал для строки " + (pos+1) + ".");
      if (!Number.isSafeInteger(id) || id < 1 || id >= Number.MAX_SAFE_INTEGER || ids.has(id) ||
          !Number.isInteger(start) || !Number.isInteger(end) || start < 0 || start >= end ||
          end >= run.seconds.length || typeof label !== "string" || label.length > 120)
        throw new Error("Некорректная запись в строке " + (pos+1) + ".");
      ids.add(id);
      const result={id, source, mass, start, end, label};
      if(entry.autoLabel===true) result.autoLabel=true;
      if(data.version===2 && entry.review!==undefined){
        if(!Object.hasOwn(states,entry.review) || typeof entry.review!=="string")
          throw new Error("Неизвестный статус окна в строке "+(pos+1)+".");
        result.review=entry.review;
      }
      if(data.version===2 && entry.base!==undefined){
        const b=entry.base;
        // mode "skim" is an optional value of the same field: older files are read as before.
        if(!b || typeof b!=="object" || (b.mode!=="level" && b.mode!=="skim") || (b.auto!==undefined && typeof b.auto!=="boolean") ||
           (b.level!==undefined && !Number.isFinite(b.level)) || (b.auto===false && !Number.isFinite(b.level)))
          throw new Error("Некорректная база окна в строке "+(pos+1)+".");
        result.base=b.auto===false?{mode:b.mode,auto:false,level:b.level}:{mode:b.mode,auto:true};
      }
      if(data.version===2 && entry.origin!==undefined){
        if(typeof entry.origin!=="string" || !Object.hasOwn(origins,entry.origin))
          throw new Error("Неизвестное происхождение границ в строке "+(pos+1)+".");
        result.origin=entry.origin;
      }
      return result;
    });
  }

  // annotate(p, run) is optional and adds diagnostic columns after the main ones.
  // extra = {header: [...], cells: (p, run) => [...]} is optional: columns at the end of the row (sample, position, time from samples.js).
  function csv(peaks, runs, annotate, extra) {
    const rows = [["ID","Исходный CDF","SHA-256 CDF","m/z","Метка","Скан начала (с 0)","Скан конца (с 0)","Начало (с)","Конец (с)","RT (мин)","Высота над базой","Площадь со знаком","Единица сигнала","Единица площади","Метод","Статус","Уровень базы"]];
    if (annotate) rows[0].push("Происхождение границ","Изменение площади при расширении границ на 2 скана, %","Замечания");
    if (extra) rows[0].push(...extra.header);
    const number = n => String(n).replace(".", ",");
    const safeText = s => /^[\s]*[=+@-]|^[\t\r\n]/.test(s) ? "'"+s : s;
    for (const p of peaks) {
      const run = runs.find(r => r.source === p.source);
      const signal = run.channels[p.mass], level = peakLevel(run.seconds, signal, p);
      const {area, height, apex} = integrate(run.seconds, signal, p.start, p.end, peakBase(run.seconds, signal, p));
      rows.push([p.id,safeText(run.name),run.source,number(+p.mass),safeText(p.label),p.start,p.end,
        number(run.seconds[p.start]),number(run.seconds[p.end]),apex === null ? "" : number(run.seconds[apex]/60),
        number(height),number(area),safeText(run.unit),safeText(run.unit+" × с"),methodOf(p.base),
        states[p.review??"manual"],level === undefined ? "" : number(level)]);
      if (annotate) {
        const note = annotate(p, run);
        rows.at(-1).push(origins[p.origin] ?? "Не записано", note.sensitivity === null ? "" : number(+note.sensitivity.toFixed(2)), safeText(note.notes));
      }
      if (extra) rows.at(-1).push(...extra.cells(p, run).map(cell => typeof cell === "string" ? safeText(cell) : cell));
    }
    if(typeof I18n!=="undefined" && I18n.lang!=="ru"){
      const headers=rows[0].slice();
      rows.forEach((row,i)=>row.forEach((v,j)=>{
        if(i && ([1,2,14].includes(j) || j===4&&!peaks[i-1].autoLabel || ["Проба","Вещество","Пересчёт в концентрацию"].includes(headers[j]))) return;
        if(i && (j===12||j===13)) row[j]=safeText(I18n.unit(runs.find(r=>r.source===peaks[i-1].source).unit)+(j===13?" × s":""));
        else if(!i && v.startsWith("Концентрация, ")) {
          const u=v.slice("Концентрация, ".length);
          row[j]=I18n.t("Концентрация,")+" "+I18n.unit(u);
        } else row[j]=I18n.cell(v);
      }));
    }
    return "\uFEFF"+rows.map(row => row.map(cell => '"'+String(cell).replaceAll('"','""')+'"').join(";")).join("\r\n")+"\r\n";
  }
  return {integrate, channelNoise, quietScans, diffNoise, minimumDepth, backgroundLevel, levelOf, peakLevel, baseOf, peakBase, methodOf, skimMethod, project, restore, csv, nearestScan, planWindows, proposeBounds, proposeBoundsV1,
          states, origins, method, levelMethod};
})();
if (typeof module !== "undefined" && module.exports) module.exports = PeakTools;
