"use strict";
// Concentrations from areas. Computation only, no DOM; it goes into the page
// together with the calibration interface. The scheme generalizes the usual processing of a kinetic series in a summary
// spreadsheet, but knows nothing about specific species:
//   0. Correction for the contribution of another channel (crosstalk): area − f × area of the source channel in the same sample
//      (e.g. the isotope peak of one species falls into the channel of another and the peaks are not separated in time:
//      f is a fraction set by the user.)
//   1. Blank: the first sample of the series (t = 0) is subtracted from all species with blank: true; subtraction never goes below zero.
//   2. Response factor of the series: the substrate area in the first sample is divided by the area that the calibration would give for
//      the known initial concentration (initial). All areas of the series are divided by this factor, which removes
//      injection and day-to-day differences between series. Without a substrate the factor is 1.
//   3. Concentration from the species model × sample dilution.
//   4. Mass balance (if total is set): the sum of all determined species in a sample is scaled to total.
// Models (area as a function of concentration C):
//   power    — A = p1 · C^p2 (least squares in ln–ln);  linear — A = a · C + b (including the weighted line: same parameters);
//   relative — a species without a standard: A = k × parent model (of), i.e. concentration = inverse parent model of A / k.
// A negative or zero area (after the blank) gives concentration 0, as in the usual processing; such samples are flagged.
const ConcTools = (() => {
  // Area from the model (forward problem) and concentration from the area (inverse). species is a dictionary species → description.
  function forward(model, c, species) {
    if (model.type === "power") return model.p1 * Math.pow(c, model.p2);
    if (model.type === "linear") return model.a * c + model.b;
    if (model.type === "relative") return model.k * forward(species[model.of].model, c, species);
    throw new Error("Неизвестная модель: " + model.type);
  }
  function inverse(model, area, species) {
    if(area<=0)return 0;
    if (model.type === "power") return area > 0 ? Math.pow(area / model.p1, 1 / model.p2) : 0;
    if (model.type === "linear") return Math.max(0, (area - model.b) / model.a);
    if (model.type === "relative") return area > 0 ? inverse(species[model.of].model, area / model.k, species) : 0;
    throw new Error("Неизвестная модель: " + model.type);
  }

  // Calibration check: readable messages instead of NaN in the results.
  function check(calibration) {
    const errors = [], species = calibration?.species ?? {};
    const positive = v => Number.isFinite(v) && v > 0;
    const assigned=new Set();
    for (const [name, s] of Object.entries(species)) {
      if(s.mass && assigned.has(s.mass))errors.push(name+": на m/z "+s.mass+" выберите одно вещество реакции.");
      assigned.add(s.mass);
      const m = s.model ?? {};
      if (!s.mass) errors.push(name + ": не задан канал m/z.");
      if (m.type === "power" && !(positive(m.p1) && positive(m.p2))) errors.push(name + ": у степенной модели p1 и p2 должны быть больше нуля.");
      else if (m.type === "linear" && !(positive(m.a) && Number.isFinite(m.b))) errors.push(name + ": у прямой наклон a > 0 и число b.");
      else if (m.type === "relative" && !(positive(m.k) && species[m.of] && species[m.of].model?.type !== "relative"))
        errors.push(name + ": относительный отклик k > 0 к веществу со своей градуировкой.");
      else if (!["power", "linear", "relative"].includes(m.type)) errors.push(name + ": модель должна быть power, linear или relative.");
      if (s.crosstalk && !(species[s.crosstalk.from] || s.crosstalk.mass) ) errors.push(name + ": не задан канал-источник поправки.");
    }
    const sub = calibration?.substrate;
    if (sub && !(species[sub.name] && positive(sub.initial))) errors.push("Субстрат: нужно вещество из списка и начальная концентрация > 0.");
    if (calibration?.total !== undefined && !positive(calibration.total)) errors.push("Баланс масс: сумма должна быть больше нуля.");
    return errors;
  }

  // Area of a species in a sample corrected for the contribution of another channel. sample.areas is {m/z: area | null}.
  function areaOf(s, sample, species) {
    const own = sample.areas[s.mass];
    if (own === null || own === undefined || !Number.isFinite(own)) return null;
    if (!s.crosstalk) return own;
    const source = sample.areas[s.crosstalk.mass ?? species[s.crosstalk.from].mass];
    return Number.isFinite(source) ? own - s.crosstalk.factor * source : null;
  }

  // Series of samples of one reaction: samples = [{id, dilution?, areas: {m/z: area | null}}], the first is the blank (t = 0).
  // options.exclude: species that are not computed in this series (e.g. an inhibitor, not a product).
  // Returns {factor, rows: [{id, raw: {species: µM before balance}, conc: {species: µM | null}, sum, scale, notes}]}.
  function series(samples, calibration, options = {}) {
    const errors = check(calibration);
    if (errors.length) throw new Error(errors.join(" "));
    if (!samples.length) return {factor: NaN, rows: []};
    const species = calibration.species, names = Object.keys(species).filter(n => !(options.exclude ?? []).includes(n));
    const blank = samples[0], sub = calibration.substrate;
    let factor = 1;
    if (sub) {
      const a0 = areaOf(species[sub.name], blank, species);
      if (!(a0 > 0)) throw new Error("В первой пробе серии нет площади субстрата " + sub.name + ": фактор отклика не определить.");
      factor = a0 / forward(species[sub.name].model, sub.initial, species);
      if(!Number.isFinite(factor) || factor<=0)throw new Error("Модель субстрата при начальной концентрации не даёт положительного конечного фактора отклика.");
    }
    const rows = samples.map(sample => {
      const raw = {}, modelArea = {}, notes = [];
      for (const name of names) {
        const s = species[name], area = areaOf(s, sample, species);
        if (area === null) { raw[name] = null; continue; }
        let corrected = area;
        if (s.blank) {
          const b = areaOf(s, blank, species);
          if(b===null){raw[name]=null;notes.push(name+": отсутствует бланк первой позиции");continue}
          corrected = Math.max(0, area - b);
        }
        // At the blank position itself zero follows by construction; this is not a note (otherwise every t = 0 would land in "Need attention").
        if (corrected <= 0 && area !== 0 && !(s.blank && sample === blank)) notes.push(name + ": площадь не выше бланка");
        modelArea[name]=corrected/factor;
        raw[name] = inverse(s.model, modelArea[name], species) * (sample.dilution ?? 1);
      }
      const values = Object.values(raw).filter(v => v !== null), sum = values.reduce((a, b) => a + b, 0);
      const scale = calibration.total !== undefined ? (sum > 0 ? calibration.total / sum : NaN) : 1;
      const conc = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, v === null ? null : v * scale]));
      if(calibration.total!==undefined && values.length<names.length)notes.push("Баланс: сумма по неполному набору измеренных веществ");
      return {id: sample.id, raw, modelArea, conc, sum, scale, notes};
    });
    return {factor, rows};
  }

  // --- Fitting a model to the standards ---
  // points is [{c, area, off?}]; off means the user excluded the point. Power model: least squares in ln–ln (R² there as well).
  // Line: weighted least squares, weight = "none" | "1/c" | "1/c2" (with weights, points with C = 0 are not used); weighted R².
  const usable = points => points.filter(p => !p.off && Number.isFinite(p.c) && Number.isFinite(p.area));
  function fitPower(points) {
    const use = usable(points).filter(p => p.c > 0 && p.area > 0);
    if (use.length < 3 || new Set(use.map(p => p.c)).size < 2)
      return {ok: false, reason: "Для степенной модели нужно не меньше 3 точек при двух разных концентрациях (C > 0, площадь > 0)."};
    const x = use.map(p => Math.log(p.c)), y = use.map(p => Math.log(p.area)), n = use.length;
    const mx = x.reduce((a, b) => a + b) / n, my = y.reduce((a, b) => a + b) / n;
    let sxx = 0, sxy = 0, syy = 0;
    for (let i = 0; i < n; i++) { sxx += (x[i] - mx) ** 2; sxy += (x[i] - mx) * (y[i] - my); syy += (y[i] - my) ** 2; }
    const p2 = sxy / sxx, p1 = Math.exp(my - p2 * mx);
    if (!(p2 > 0)) return {ok: false, reason: "Площадь не растёт с концентрацией: степенная модель не подходит."};
    return {ok: true, n, model: {type: "power", p1, p2}, r2: syy > 0 ? sxy * sxy / (sxx * syy) : 1};
  }
  function fitLinear(points, weight = "1/c2") {
    const use = usable(points).filter(p => weight === "none" ? p.c >= 0 : p.c > 0);
    if (use.length < 3 || new Set(use.map(p => p.c)).size < 2)
      return {ok: false, reason: "Для прямой нужно не меньше 3 точек при двух разных концентрациях" + (weight === "none" ? "." : " (C > 0 при весах).")};
    const w = use.map(p => weight === "1/c" ? 1 / p.c : weight === "1/c2" ? 1 / (p.c * p.c) : 1);
    const sw = w.reduce((a, b) => a + b);
    const mx = use.reduce((s, p, i) => s + w[i] * p.c, 0) / sw, my = use.reduce((s, p, i) => s + w[i] * p.area, 0) / sw;
    let sxx = 0, sxy = 0, syy = 0;
    use.forEach((p, i) => { sxx += w[i] * (p.c - mx) ** 2; sxy += w[i] * (p.c - mx) * (p.area - my); syy += w[i] * (p.area - my) ** 2; });
    const a = sxy / sxx, b = my - a * mx;
    if (!(a > 0)) return {ok: false, reason: "Наклон прямой не положительный: площадь не растёт с концентрацией."};
    return {ok: true, n: use.length, model: {type: "linear", a, b}, weight, r2: syy > 0 ? sxy * sxy / (sxx * syy) : 1};
  }
  // Back-calculation of the standards: found by the model versus given, relative error RE, %.
  function quality(model, points, species = {}) {
    const rows = usable(points).filter(p => p.c > 0).map(p => {
      const found = inverse(model, p.area, species);
      return {c: p.c, area: p.area, found, re: (found - p.c) / p.c * 100};
    });
    const abs = rows.map(r => Math.abs(r.re)).sort((a, b) => a - b), m = abs.length >> 1;
    return {rows, n: rows.length, median: abs.length ? (abs.length % 2 ? abs[m] : (abs[m - 1] + abs[m]) / 2) : NaN, max: abs.length ? abs.at(-1) : NaN};
  }
  // Fit by description fit = {type: "power"} | {type: "linear", weight}; "auto" picks the model with the smaller median |RE|.
  function fitModel(points, fit = {type: "auto"}) {
    if (fit.type === "power") return fitPower(points);
    if (fit.type === "linear") return fitLinear(points, fit.weight ?? "1/c2");
    const tries = [fitPower(points), fitLinear(points, fit.weight ?? "1/c2")].filter(f => f.ok)
      .map(f => ({...f, median: quality(f.model, points).median}));
    if (!tries.length) return fitPower(points);
    return tries.reduce((best, f) => f.median < best.median - 1e-9 ? f : best);
  }

  // --- Recognizing a calibration table (grid of rows from TableTools) ---
  // Three kinds: (1) standards: a concentration column («C, мкМ», «Концентрация», «conc») and area columns per species,
  //   replicates are rows with the same concentration; time columns («t», «RT») are skipped; the name and m/z of a species are in the header
  //   or in the row above (e.g. «Caffeine | 195+» above the pair «t | Area»); long format «species | C | area»;
  // (2) ready coefficients as rows: «Species | m/z | Model | p1 | p2 | a | b | k | Relative to» (the application copies them the same way);
  // (3) parameters «p1_A | 1000» (sheet «Parameter | Value | Meaning»); m/z and «vs A» are taken from the row text.
  const toNumber = typeof TableTools !== "undefined" ? TableTools.number : require("./tables.js").number;
  const isNum = v => Number.isFinite(toNumber(v));
  const MASS_PATTERNS = [/m\/z\s*[:=]?\s*(\d{2,4}(?:[.,]\d+)?)/i, /^\s*(\d{2,4}(?:[.,]\d+)?)\s*\+\s*$/, /\((\d{2,4}(?:[.,]\d+)?)\+?\)/, /\b(\d{2,4}(?:[.,]\d+)?)\s*\+/];
  function massFrom(text) {
    for (const re of MASS_PATTERNS) { const m = String(text ?? "").match(re); if (m) return toNumber(m[1]); }
    return null;
  }
  function unitFrom(text) {
    const t = String(text ?? "").toLowerCase();
    if (/(мкм|µm|μm|\bum\b|мкмоль)/.test(t)) return "мкМ";
    if (/((?:^|[^а-я])нм(?![а-я])|\bnm\b|нмоль|nmol)/.test(t)) return "нМ";
    if (/((?:^|[^а-я])мм(?![а-я])|\bmm\b|ммоль|mmol)/.test(t)) return "мМ";
    if (/(мг\/л|mg\/l)/.test(t)) return "мг/л";
    if (/(мкг\/мл|µg\/ml|ug\/ml)/.test(t)) return "мкг/мл";
    if (/(нг\/мл|ng\/ml)/.test(t)) return "нг/мл";
    return "";
  }
  // \w in JS does not include Cyrillic, so endings of Russian words are written as [а-яё]*.
  const CONC = /^\s*(c|с|conc\w*\.?|konzentration|концентрац[а-яё]*|конц\.?)(\s*[,(\[/].*)?\s*$/i;
  // «Nominal S, µM», «Номинальная концентрация, мкМ», «Standard conc.»: S (substrate) only with such a qualifier.
  const NOMINAL = /^\s*(nominal|номинальн[а-яё]*|заданн[а-яё]*|standard|стандарт[а-яё]*|std\.?)\s+(c|с|s|conc\w*\.?|konzentration|концентрац[а-яё]*|конц\.?)(\s*[,(\[/].*)?\s*$/i;
  const isConc = t => CONC.test(t) || NOMINAL.test(t);
  // Derived columns that are not a standard area: ln(…), log(…).
  const DERIVED = /^\s*(ln|lg|log|log10)\b|\b(ln|lg|log)\s*\(/i;
  // Area already multiplied by the dilution: «Peak area × F», «Area*DF».
  const PRODUCT = /[×*]|\s[xх]\s/i;
  const INCLUDE = /^\s*(include[sd]?|in fit|use[sd]?|включ[а-яё]*|использ[а-яё]*|учитыв[а-яё]*|в подбор[а-яё]*|verwendet)\s*\??\s*$/i;
  const DILUTION = /(dilution|разбавл|разведен|verdünn)|^\s*df\s*$/i;
  // Generic words instead of a species name («Peak», «Parent peak», «Peak × F»): the name is then taken from the title row above the block.
  const GENERIC = /^\s*((parent|main)\s+)?(peak|пик[а-яё]*|signal|сигнал)?\s*([×*xх]\s*\w+)?\s*$/i;
  const TIME = /^\s*(t|rt|tr|zeit|время|time|ret\w*|r\.?t\.?)(\s*[,(\[].*)?\s*$/i;
  const AREA = /(area|площад[а-яё]*|fläche|flaeche)/i;
  const NAME = /^\s*(вещество|соединение|substanz|verbindung|name|compound|species|substance|analyte|аналит)\s*$/i;
  const HEAD = {unit:/^\s*(единица|unit|einheit)\s*$/i, mass: /^\s*(m\/z|mz|масса|mass|kanal|канал|channel)\s*$/i, model: /^\s*(модель|modell?)\s*$/i,
    p1: /^\s*(power\s+|степенн[а-яё]*\s+)?p1\s*(\(.*\))?\s*$/i, p2: /^\s*(power\s+|степенн[а-яё]*\s+)?p2\s*(\(.*\))?\s*$/i,
    a: /^\s*(linear\s+)?(a|наклон|slope)\s*$/i, b: /^\s*(linear\s+)?(b|отрезок|intercept)\s*$/i, background: /^\s*(background|фон|blank area)\s*$/i, k: /^\s*(k|отклик|относительный отклик|relative response)\s*$/i,
    of: /^\s*(of|relative to|relativ zu|относительно|родитель|parent)\s*$/i, blank: /^\s*(бланк|blank|blindwert)\s*$/i};
  const letter = c => { let s = ""; for (c++; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + (c - 1) % 26) + s; return s; };
  const yes = v => /^(да|ja|yes|1|true|истина|✓|x|\+)$/i.test(String(v ?? "").trim());
  const modelOf = (kind, v) => {
    const t = String(kind ?? "").toLowerCase();
    if (/(potenz|степ|power|ln)/.test(t) || (!t && Number.isFinite(v.p1) && Number.isFinite(v.p2))) return {type: "power", p1: v.p1, p2: v.p2};
    if (/(отн|relat|доля)/.test(t) || (!t && Number.isFinite(v.k))) return {type: "relative", of: v.of ?? null, k: v.k};
    if (/(прям|лин|linear)/.test(t) || (!t && Number.isFinite(v.a))) return {type: "linear", a: v.a, b: Number.isFinite(v.b) ? v.b : 0};
    return null;
  };

  function recognizeRows(grid) {
    for (let r = 0; r < grid.length; r++) {
      const row = grid[r] ?? [], col = {};
      row.forEach((cell, c) => {
        if (NAME.test(cell) && col.name === undefined) col.name = c;
        for (const [key, re] of Object.entries(HEAD)) if (re.test(cell) && col[key] === undefined) col[key] = c;
      });
      if (col.name === undefined || !["p1", "a", "k"].some(k => col[k] !== undefined)) continue;
      const species = [], notes = [], units = new Set();
      for (let i = r + 1; i < grid.length; i++) {
        const cells = grid[i] ?? [], name = String(cells[col.name] ?? "").trim();
        if (!name) { if (species.length) break; continue; }
        if (isNum(name)) break;   // numbers in the name column: the table has ended
        const v = Object.fromEntries(["p1", "p2", "a", "b", "k", "background"].map(k => [k, col[k] === undefined ? NaN : toNumber(cells[col[k]])]));
        v.of = col.of === undefined ? null : String(cells[col.of] ?? "").trim() || null;
        const model = modelOf(col.model === undefined ? "" : cells[col.model], v);
        if (!model) { notes.push(name + ": нет параметров модели — строка пропущена."); continue; }
        const u=String(cells[col.unit]??"").trim();
        if(u) units.add(typeof I18n==="undefined" ? unitFrom(u)||u : I18n.canonical(u));
        species.push({name, mass: col.mass === undefined ? massFrom(name) : toNumber(cells[col.mass]) || massFrom(cells[col.mass]),
          model, ...(col.blank !== undefined && yes(cells[col.blank]) ? {blank: true} : {}),
          ...(Number.isFinite(v.background) && v.background !== 0 ? {background: v.background} : {}),
          ...(model.type === "power" && Number.isFinite(v.a) ? {alsoLinear: true} : {})});
      }
      if(units.size>1) return {kind:null,reason:"Единицы таблиц различаются. Приведите их к одной единице или замените градуировку."};
      if (species.length) return {kind: "constants", species, notes, ...(units.size?{unit:[...units][0]}:{})};
    }
    return null;
  }

  function recognizeParameters(grid) {
    const found = new Map();
    grid.forEach(row => (row ?? []).forEach((cell, c) => {
      const m = String(cell ?? "").trim().match(/^(p1|p2|a|b|k)[_\s.-]+(\S.*)$/i);
      if (!m) return;
      const value = (row.slice(c + 1).find(isNum));
      if (value === undefined) return;
      const name = m[2].trim(), item = found.get(name) ?? {text: ""};
      item[m[1].toLowerCase()] = toNumber(value); item.text += " " + row.join(" ");
      found.set(name, item);
    }));
    if ([...found.values()].reduce((n, v) => n + Object.keys(v).length - 1, 0) < 2) return null;
    const names = [...found.keys()], species = [], notes = [];
    for (const [name, v] of found) {
      let of = null;
      if (Number.isFinite(v.k)) {
        const said = v.text.match(/(?:vs\.?|versus|относительно|к)\s+([A-Za-zА-Яа-я][\w-]*)/i)?.[1];
        of = names.includes(said) ? said : names.find(n => n !== name && name.startsWith(n)) ?? said ?? null;
      }
      const model = modelOf("", {...v, of});
      if (!model || (model.type === "power" && !Number.isFinite(v.p2))) { notes.push(name + ": неполный набор параметров."); continue; }
      species.push({name, mass: massFrom(v.text), model});
    }
    return species.length ? {kind: "constants", species, notes} : null;
  }

  // Continuous run of non-empty cells of the row around column c: the table bounds when other calculations are next to it on the sheet.
  function span(row, c) {
    const filled = i => String(row?.[i] ?? "").trim() !== "";
    let lo = c, hi = c;
    while (lo > 0 && filled(lo - 1)) lo--;
    while (hi + 1 < (row?.length ?? 0) && filled(hi + 1)) hi++;
    return [lo, hi];
  }
  // Block title above the header: the nearest non-empty row above in which exactly one cell is filled («Caffeine | t = 0 calibration»).
  function titleAbove(grid, r, lo, hi) {
    for (let up = r - 1; up >= Math.max(0, r - 2); up--) {
      const row = grid[up] ?? [], filled = [];
      row.forEach((v, c) => { if (String(v ?? "").trim()) filled.push(c); });
      if (!filled.length) continue;
      return filled.length === 1 && filled[0] >= lo - 1 && filled[0] <= hi && !isNum(row[filled[0]]) ? String(row[filled[0]]).trim() : null;
    }
    return null;
  }
  // Name from the title: up to the first «|», «:», «;» or dash; a long description (a sentence) is not taken as a name.
  const titleName = t => { const n = String(t ?? "").split(/\s*[|:;]\s*|\s+[-–—]\s+/)[0].replace(/\s*\(?m\/z\s*[\d.,]+\)?\s*/i, "").trim(); return n.length <= 30 ? n : ""; };
  // Columns that are never a species area: back-calculation, deviations, replicate number, dilution, fractions, statuses.
  const SKIP = /(back[- ]?calc|calculated|predicted|рассчит|обратн|найден|\bre\b|rel\.?\s*err|отклонен|residual|остат|replicate|повтор|^\s*(n|#|№)\s*$|fraction|ratio|доля|отношен|factor|фактор|status|статус|%)/i;
  const OFF = /^(0|нет|no|false|ложь|nein|n)$/i;

  // Standards: a sheet may hold several tables (blocks), each with its own header and possibly a species name above it.
  function recognizeStandards(grid, hints = []) {
    const cell = (r, c) => String(grid[r]?.[c] ?? "").trim();
    const species = [], notes = new Set(), units = [];
    for (let r = 0; r < grid.length; r++) {
      let last = r;
      for (let cc = 0; cc < (grid[r]?.length ?? 0); cc++) {
        if (!isConc(cell(r, cc))) continue;
        const [lo, hi] = span(grid[r], cc), head = c => cell(r, c), rows = [];
        for (let i = r + 1; i < grid.length; i++) {
          if (isNum(cell(i, cc))) rows.push(i);
          else if (rows.length && (grid[i] ?? []).slice(lo, hi + 1).some(v => String(v).trim())) break;
        }
        if (rows.length < 2) continue;
        const numeric = c => rows.filter(i => isNum(cell(i, c))).length >= 2;
        let columns = [];
        for (let c = lo; c <= hi; c++) if (c !== cc && numeric(c) && !TIME.test(head(c)) && !DERIVED.test(head(c)) && !isConc(head(c))) columns.push(c);
        const nameCol = (grid[r] ?? []).findIndex((v, c) => c >= lo && c <= hi && NAME.test(v));
        const within = test => { for (let c = lo; c <= hi; c++) if (test(head(c))) return c; return -1; };
        // A time column («Time, s», «Время, мин») that changes from row to row (0, 15, 30 … s) means kinetics, not
        // standards. Retention time («t», «RT», «Retention time») does not count: it may differ between standards.
        const reaction = t => /(time|время|zeit)/i.test(t) && !/(ret|удерж|^\s*r\.?t\.?\b)/i.test(t);
        let course = false;
        for (let c = lo; c <= hi; c++) {
          if (!reaction(head(c))) continue;
          const v = rows.map(i => toNumber(cell(i, c))).filter(Number.isFinite).sort((a, b) => a - b);
          if (v.length >= 3 && v.at(-1) - v[0] > .5 * Math.max(Math.abs(v[v.length >> 1]), 1e-9)) course = true;
        }
        if (course) { hints.push("«" + head(cc) + "» (строка " + (r + 1) + ") — похоже на кинетику: время в столбце «" + head(within(reaction)) + "» меняется от строки к строке."); continue; }
        const unit = unitFrom(head(cc)), include = within(t => INCLUDE.test(t));
        const pointOf = (i, c) => ({c: toNumber(cell(i, cc)), area: toNumber(cell(i, c)), ...(include >= 0 && OFF.test(cell(i, include)) ? {off: true} : {})});
        const found = [];
        if (nameCol >= 0) {   // long format: species | C | area
          const areaCol = columns.find(c => AREA.test(head(c))) ?? columns.find(c => !SKIP.test(head(c)) && !unitFrom(head(c)));
          if (areaCol === undefined) continue;
          const byName = new Map();
          for (const i of rows) {
            const name = cell(i, nameCol);
            if (!name) continue;
            if (!byName.has(name)) byName.set(name, {name, mass: massFrom(name), points: []});
            const point = pointOf(i, areaCol);
            if (Number.isFinite(point.area)) byName.get(name).points.push(point);
          }
          found.push(...byName.values());
        } else {
          if (columns.some(c => AREA.test(head(c)))) columns = columns.filter(c => AREA.test(head(c)));
          // Without the word "area" in the headers, a species column is a name or m/z, not a concentration, fraction or auxiliary column.
          else columns = columns.filter(c => !SKIP.test(head(c)) && !unitFrom(head(c)) && !INCLUDE.test(head(c)) && !DILUTION.test(head(c)));
          const generic = c => GENERIC.test(head(c).replace(AREA, "").replace(/^[\s,:;()\-–]+|[\s,:;()\-–]+$/g, ""));
          const product = columns.filter(c => PRODUCT.test(head(c)));
          if (product.length && columns.every(c => product.includes(c) || generic(c))) {
            columns = product;
            notes.add("Взята площадь «" + head(product[0]) + "» (уже с учётом разбавления, как в таблице), а не исходная.");
          } else if (within(t => DILUTION.test(t) && !AREA.test(t)) >= 0)
            notes.add("В таблице есть столбец разбавления: площади взяты как есть. Если стандарты разводили перед вводом, дайте введённую концентрацию (C ÷ разбавление) или площадь × разбавление.");
          const title = titleAbove(grid, r, lo, hi);
          for (const c of columns) {
            const texts = [head(c).replace(AREA, "").replace(/^[\s,:;()\-–]+|[\s,:;()\-–]+$/g, "")];
            for (let up = r - 1; up >= Math.max(0, r - 3); up--) {
              texts.push(cell(up, c));
              if (c - 1 >= 0 && c - 1 !== cc && TIME.test(cell(r, c - 1))) texts.push(cell(up, c - 1));
            }
            const mass = texts.map(massFrom).find(Number.isFinite) ?? (title ? massFrom(title) : null) ?? null;
            let own = texts.find(t => t && !isNum(t) && !GENERIC.test(t) && !/^\s*\d{2,4}(?:[.,]\d+)?\s*\+\s*$/.test(t))?.replace(/\s*\(?m\/z\s*[\d.,]+\)?\s*/i, " ")
              .replace(/^[\s·•,:;|\-–—]+|[\s·•,:;|\-–—]+$/g, "").trim();
            // Header of the file summary «m/z 150 · 2,33 мин — площадь»: the name is the channel and retention time.
            const time = own?.match(/^(\d+(?:[.,]\d+)?)\s*(мин|min)\.?$/i);
            if (time) own = mass ? "m/z " + mass + " · " + time[1] + " мин" : "";
            const name = (columns.length === 1 && titleName(title)) || own || titleName(title) || head(c) || (mass ? "m/z " + mass : "Столбец " + letter(c));
            found.push({name, mass, points: rows.map(i => pointOf(i, c)).filter(p => Number.isFinite(p.area))});
          }
        }
        const kept = found.filter(s => s.points.filter(p => p.area > 0).length >= 2);
        if (!kept.length) continue;
        // ln(C) and ln(area) in the same table: the user fits a power model (ln–ln), so we fit that.
        const logs = within(t => DERIVED.test(t)) >= 0;
        for (const s of kept) {
          if (logs) s.fit = "power";
          const off = s.points.filter(p => p.off).length;
          if (off) notes.add("Точки с 0 в столбце «" + head(include) + "» не участвуют в подборе (вернуть — щелчком по точке на графике).");
        }
        if (logs) notes.add("В таблице есть логарифмы (ln) — подбирается степенная модель A = p1·C^p2 по ln–ln, как в таблице; другую можно выбрать в таблице веществ.");
        species.push(...kept); units.push(unit);
        last = Math.max(last, rows.at(-1)); cc = hi;
      }
      r = last;
    }
    if (!species.length) return null;
    const unit = units.find(Boolean) ?? "";
    if (new Set(units.filter(Boolean)).size > 1) notes.add("В блоках разные единицы концентрации (" + [...new Set(units.filter(Boolean))].join(", ") + "): взята " + unit + ". Приведите их к одной.");
    if (!unit) notes.add("Единица концентрации в заголовке не указана — задайте её.");
    return {kind: "standards", unit, species, notes: [...notes]};
  }
  // Result: {kind: "standards" | "constants", unit?, species: [{name, mass | null, points? | model}], notes} or {kind: null, reason}.
  function recognize(grid) {
    const rows = (grid ?? []).map(row => (row ?? []).map(v => String(v ?? "")));
    const hints = [], standards = recognizeStandards(rows, hints), constants = recognizeRows(rows) ?? recognizeParameters(rows);
    let result = standards ?? constants;
    // The same sheet holds both standard points and a coefficient table (blocks per species and a row of one more species below):
    // species with points use the points, the others come from the coefficients.
    if (standards && constants?.kind) {
      const key = n => String(n).trim().toLowerCase(), have = new Set(standards.species.map(s => key(s.name)));
      const extra = constants.species.filter(s => !have.has(key(s.name))), same = constants.species.filter(s => have.has(key(s.name)));
      result = {kind: "standards", unit: standards.unit, species: [...standards.species, ...extra], notes: [...standards.notes, ...constants.notes.filter(n => extra.some(s => n.startsWith(s.name + ":")))]};
      if (same.length) result.notes.push(same.map(s => s.name).join(", ") + ": на листе есть и точки стандартов, и готовые коэффициенты — взяты точки, модель подберётся по ним.");
      if (extra.length) result.notes.push("Из таблицы коэффициентов: " + extra.map(s => s.name).join(", ") + ".");
    }
    if (result) {
      for (const s of result.species) {
        if (s.background) result.notes.push(s.name + ": в таблице есть фон (" + s.background + "), приложение его не вычитает — проверьте, нужен ли он.");
        if (s.alsoLinear) result.notes.push(s.name + ": в строке есть и степенная, и прямая модель — взята степенная (сменить можно в таблице веществ).");
      }
      const seen = new Map();
      for (const s of result.species) {
        const key = s.name;
        if (seen.has(key)) { s.name = key + " (" + (seen.get(key) + 1) + ")"; seen.set(key, seen.get(key) + 1); } else seen.set(key, 1);
      }
      return result;
    }
    return {kind: null, reason: "Таблица не распознана. Нужна строка заголовков: столбец концентрации («C, мкМ» или «Концентрация») и столбцы площадей " +
      "по веществам — или готовые коэффициенты («Вещество | m/z | p1 | p2 …», «p1_A | 1000»)." + (hints.length ? " Пропущено: " + hints.slice(0, 2).join(" ") : "") +
      " Если градуировка на другом листе книги — выберите его в списке листов."};
  }
  // Coefficients as rows (the reverse format for recognizeRows): copying the calibration to Excel or to another project.
  function constantsTable(calibration) {
    const rows = [["Вещество", "m/z", "Модель", "p1", "p2", "a", "b", "k", "Относительно", "Бланк", "Единица"]];
    const num = v => Number.isFinite(v) ? String(v).replace(".", ",") : "";
    for (const [name, s] of Object.entries(calibration?.species ?? {})) {
      const m = s.model ?? {};
      rows.push([name, s.mass ? String(+s.mass).replace(".", ",") : "", {power: "степенная", linear: "прямая", relative: "относительная"}[m.type] ?? "",
        num(m.p1), num(m.p2), num(m.a), num(m.b), num(m.k), m.of ?? "", s.blank ? "да" : "", calibration.unit ?? ""]);
    }
    return rows;
  }

  return {forward, inverse, check, areaOf, series, fitPower, fitLinear, fitModel, quality, recognize, massFrom, unitFrom, constantsTable};
})();
if (typeof module !== "undefined" && module.exports) module.exports = ConcTools;
