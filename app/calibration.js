"use strict";
// "Calibration" window and conversion of areas to concentrations.
// Only declares functions; setupCalibration() is called from viewer.js. Uses viewer.js state (run, runs, mass,
// peaks, plans, remember, change, el, fmt, notice) and review.js helpers (htmlNode, svgNode, showSvg).
// Computation is in ConcTools (concentrations.js), tables in TableTools (tables.js).
// One calibration per annotation: it applies to the m/z channels of all open files and is part of undo and of the JSON (field calibration).
//   calibration = {unit, species: {name: {mass, model, points?, fit?, blank?, crosstalk?}}, substrate?, total?, skip?}
//   points are the standards [{c, area, off?}]; with fit the model is fitted to the points: {type: "auto" | "power" | "linear", weight};
//   without fit the model is given by numbers. skip is {"source|sample code": [species]}: do not compute a species in a sample (e.g. an inhibitor).
// Areas never change: a concentration is just another way to show them. The "in concentrations" checkbox (concView) is a view setting, not stored in JSON.
let calibration = null, concView = true, calSelected = null, calDraft = null, calSheets = [], calVersion = 0;
const calCache = new Map();
const MODEL_NAMES = {power: "степенная", linear: "прямая", relative: "доля от другого вещества"};
const WEIGHT_NAMES = {"1/c2": "1/C²", "1/c": "1/C", none: "без весов"};
const cloneCalibration = c => c ? JSON.parse(JSON.stringify(c)) : null;
// Three significant digits: the calibration (|RE| of a few percent) does not support more.
const concDigits = v => Math.abs(v) >= 100 ? 0 : Math.abs(v) >= 10 ? 1 : Math.abs(v) >= 1 ? 2 : 3;
const concText = v => Number.isFinite(v) ? fmt(v, concDigits(v)) : "—";

// Channel key as in the CDF ("195.0"): matched against the open files, otherwise in cdf.js format.
function massKey(value) {
  const m = typeof value === "number" ? value : TableTools.number(value);
  if (!Number.isFinite(m)) return "";
  const exact=allChannels().find(key=>Number(key)===m);
  return exact ?? (Number.isInteger(m) ? m.toFixed(1) : String(m));
}
const allChannels = () => [...new Set(runs.flatMap(r => Object.keys(r.channels)))].sort((a, b) => a - b);

// Species usable for computation: a model with finite parameters and a channel. The others are shown with an error.
function speciesProblem(name, s, species, path = []) {
  if (!s) return "вещество отсутствует в выбранной градуировке";
  if (path.includes(name)) return "циклическая ссылка между веществами";
  const next = [...path,name];
  if (!s.model) return "модель не задана";
  const subset = {[name]: s}, related = [s.model.type === "relative" ? s.model.of : null, s.crosstalk?.from].filter(Boolean);
  for (const other of related) if (species[other]) subset[other] = species[other];
  const errors = ConcTools.check({species: subset}).filter(e => e.startsWith(name + ":"));
  if (!errors.length && s.model.type === "relative" && speciesProblem(s.model.of, species[s.model.of], species, next))
    errors.push(name + ": у вещества «" + s.model.of + "» нет годной модели.");
  if (!errors.length && s.crosstalk && speciesProblem(s.crosstalk.from, species[s.crosstalk.from], species, next))
    errors.push(name + ": у источника поправки «" + s.crosstalk.from + "» нет годной модели или канала.");
  return errors[0]?.replace(/^[^:]+: /, "") ?? null;
}
// Calibration used for computation: only usable species; substrate, balance and corrections only if their species are usable.
function alternatives(cal) {
  const groups=new Map();
  for(const [name,s] of Object.entries(cal?.species ?? {})){
    if(!s.mass)continue;
    if(!groups.has(s.mass))groups.set(s.mass,[]);
    groups.get(s.mass).push(name);
  }
  return [...groups].filter(([,names])=>names.length>1);
}
function unresolved(cal){
  return alternatives(cal).filter(([key,names])=>!names.includes(cal.choice?.[key]));
}
function workingCalibration() {
  if (!calibration || unresolved(calibration).length) return null;
  const active = {...calibration.species};
  for(const [key,names] of alternatives(calibration))
    for(const name of names)if(name!==calibration.choice[key])delete active[name];
  const species = {};
  for (const [name, s] of Object.entries(active)) {
    if (speciesProblem(name, s, active)) continue;
    const {points, fit, ...rest} = s;
    species[name] = rest;
  }
  for (const s of Object.values(species)) if (s.crosstalk && !species[s.crosstalk.from]) delete s.crosstalk;
  if (!Object.keys(species).length || (calibration.substrate && !species[calibration.substrate.name])) return null;
  if(calibration.total && Object.keys(active).some(n=>!species[n]))return null;
  const cal = {unit: calibration.unit ?? "", species};
  if (calibration.substrate && species[calibration.substrate.name] && calibration.substrate.initial > 0) cal.substrate = {...calibration.substrate};
  if (calibration.total > 0) cal.total = calibration.total;
  return cal;
}
// Why the calibration as a whole cannot be used (workingCalibration() = null), as a readable sentence for the window; null if it can.
function calibrationBlocker(cal = calibration) {
  if (!cal || !Object.keys(cal.species ?? {}).length || workingCalibration()) return null;
  const open = unresolved(cal);
  if (open.length) return "выберите вещество реакции для m/z " + open.map(([key]) => fmt(+key, 8)).join(", ") + " (список ниже)";
  const active = {...cal.species};
  for (const [key, names] of alternatives(cal)) for (const name of names) if (name !== cal.choice[key]) delete active[name];
  const broken = Object.keys(active).filter(name => speciesProblem(name, active[name], active));
  if (cal.substrate && broken.includes(cal.substrate.name)) return "у субстрата «" + cal.substrate.name + "» нет годной модели";
  if (cal.total && broken.length) return "включён баланс масс, а у " + (broken.length > 1 ? "веществ «" + broken.join("», «") + "»" : "вещества «" + broken[0] + "»") +
    " нет годной модели: задайте модель или уберите вещество";
  return "нет ни одного вещества с годной моделью";
}
function speciesFor(key) {
  const cal = workingCalibration();
  if (!cal) return null;
  const name = Object.keys(cal.species).find(n => cal.species[n].mass === key);
  return name ? {name, s: cal.species[name], cal} : null;
}
const concShown = (key = mass) => concView && !!speciesFor(key);
const schemeActive = cal => !!(cal.substrate || cal.total !== undefined || Object.values(cal.species).some(s => s.blank));

// Area of a window of file r, computed the same way as in the table.
const areaIn = (r, p) => PeakTools.integrate(r.seconds, r.channels[p.mass], p.start, p.end, PeakTools.peakBase(r.seconds, r.channels[p.mass], p)).area;
// Areas per channel at each position of a sample: the window of that position (without the "Background" status; if several, the first).
function positionAreas(r, plan) {
  const map = new Map();
  for (const p of peaks) {
    if (p.source !== r.source || p.review === "background") continue;
    const place = SampleTools.placeOf(plan, r.seconds, p);
    if (!place) continue;
    const row = map.get(place.position) ?? {};
    row[p.mass] = p.mass in row ? null : areaIn(r, p);
    map.set(place.position, row);
  }
  return map;
}
// Sample conversion by the scheme (blank, response factor, mass balance): ConcTools.series over the sample positions, the first is t = 0.
function groupResult(r, plan, index, cal) {
  const key = r.source + "|" + index;
  const hit = calCache.get(key);
  if (hit && hit.version === calVersion) return hit.result;
  const g = plan.groups[index], areas = positionAreas(r, plan), samples = [];
  for (let position = g.from; position <= g.to; position++) {
    const factor = plan.dilution?.[position];
    samples.push({id: position, dilution: Number.isFinite(factor) && factor > 0 ? factor : 1, areas: areas.get(position) ?? {}});
  }
  let result;
  try {
    result = ConcTools.series(samples, cal, {exclude: calibration.skip?.[r.source + "|" + g.code] ?? []});
  } catch (error) { result = {error: error.message}; }
  result.samples=samples;
  calCache.set(key, {version: calVersion, result});
  return result;
}
// Warnings about the reliability of the conversion only for a species with its own standard points (s comes from calibration:
// workingCalibration has no points):
// area outside the range of the standard areas (extrapolation) and a poor fit (median |RE| > 15 %, see renderCalibration).
function calibrationNotes(s, area, species) {
  const used = (s.points ?? []).filter(q => !q.off && Number.isFinite(q.c) && Number.isFinite(q.area));
  if(!s.model)return [];
  if(used.length<2){
    if(!s.range || !Number.isFinite(area))return [];
    const c=ConcTools.inverse(s.model,area,species);
    return c<s.range[0] || c>s.range[1] ? ["концентрация до разбавления и баланса вне диапазона стандартов ("+s.range.map(v=>fmt(v,6)).join("–")+"): экстраполяция"] : [];
  }
  const notes = [], low = Math.min(...used.map(q => q.area)), high = Math.max(...used.map(q => q.area));
  if (Number.isFinite(area) && (area < low || area > high))
    notes.push("площадь вне диапазона площадей стандартов (" + fmt(low, 0) + "–" + fmt(high, 0) + "): экстраполяция");
  const q = ConcTools.quality(s.model, s.points, species);
  if (q.median > 15) notes.push("градуировка неточна: медиана отклонений точек " + fmt(q.median, 1) + " %");
  return notes;
}
// Concentration of a window: {value, unit, name, how, note?} or null if the channel has no calibration.
function concOf(p, r = run, trialArea) {
  const found = speciesFor(p.mass);
  if (!found) return null;
  const {name, s, cal} = found, plan = plans.get(r.source), place = plan ? SampleTools.placeOf(plan, r.seconds, p) : null;
  const model = MODEL_NAMES[s.model.type];
  if(p.review==="background")return {value:null,unit:cal.unit,name,how:"окно отмечено как фон",excluded:true};
  if(!place && schemeActive(cal))return {value:null,unit:cal.unit,name,how:"для схемы нужна позиция окна в пробе"};
  if(place && (calibration.skip?.[r.source+"|"+place.code]??[]).includes(name))
    return {value:null,unit:cal.unit,name,how:"вещество исключено из пробы "+place.code,excluded:true};
  if (place && schemeActive(cal)) {
    let result = groupResult(r, plan, place.index, cal);
    if(trialArea!==undefined){
      const samples=result.samples, actual=samples.find(row=>row.id===place.position);
      if(!actual || !Number.isFinite(actual.areas[p.mass]))return null;
      const trial={...actual,areas:{...actual.areas,[p.mass]:trialArea}};
      // Only the zero point and the current position take part in the factor and balance of this position.
      try{result=ConcTools.series(actual===samples[0]?[trial]:[samples[0],trial],cal,
        {exclude:calibration.skip?.[r.source+"|"+place.code]??[]})}
      catch{return null}
    }
    if (result.error) return {value: null, unit: cal.unit, name, how: result.error};
    const row = result.rows.find(x => x.id === place.position), value = row?.conc[name];
    if (!row || !Number.isFinite(value))
      return {value: null, unit: cal.unit, name, how: row?.notes.find(note=>note.startsWith(name+":")) ?? "нет данных для пересчёта в позиции " + place.position};
    if(trialArea!==undefined)return {value};
    const steps = [model];
    if (s.blank) steps.push("минус бланк позиции " + plan.groups[place.index].from);
    if (cal.substrate) steps.push("фактор отклика пробы " + fmt(result.factor, 4));
    if (place.dilution !== 1) steps.push("× разбавление " + fmt(place.dilution, 4));
    if (cal.total !== undefined) steps.push("баланс масс × " + fmt(row.scale, 4));
    const notes = [...row.notes.filter(note=>note.startsWith(name+":") || note.startsWith("Баланс:")), ...calibrationNotes(calibration.species[name], row.modelArea[name], cal.species)];
    return {value, unit: cal.unit, name, how: steps.join(", "), note: notes.join("; "), notes};
  }
  let area = trialArea ?? areaIn(r, p), how = [model];
  if (s.crosstalk) {
    const source = cal.species[s.crosstalk.from], others = place ? peaks.filter(q => q.source === r.source && q.mass === source.mass &&
      q.review !== "background" && SampleTools.placeOf(plan, r.seconds, q)?.position === place.position) : [];
    const other=others.length===1 ? others[0] : null;
    if (!other) return {value: null, unit: cal.unit, name, how: "нет окна " + s.crosstalk.from + " в той же позиции для поправки канала"};
    area -= s.crosstalk.factor * areaIn(r, other);
    how.push("минус " + fmt(s.crosstalk.factor, 5) + " × " + s.crosstalk.from);
  }
  const dilution = place?.dilution ?? 1;
  if (dilution !== 1) how.push("× разбавление " + fmt(dilution, 4));
  if(trialArea!==undefined)return {value:ConcTools.inverse(s.model,area,cal.species)*dilution};
  const notes = calibrationNotes(calibration.species[name], area, cal.species);
  return {value: ConcTools.inverse(s.model, area, cal.species) * dilution, unit: cal.unit, name, how: how.join(", "), notes, ...(notes.length ? {note: notes.join("; ")} : {})};
}

// For diagnostics extend one boundary at a time, keeping the original level of the horizontal baseline.
// Window of the first position of a sample under a conversion scheme: its area is the blank of the species and (for the substrate) the response factor,
// so it enters the concentrations of all positions of the sample. Returns the largest change of concentration over the positions and
// species of the sample if the area of this window is replaced by trialArea, or null.
function firstPositionEffect(p, r, trialArea) {
  const found = speciesFor(p.mass), plan = plans.get(r.source);
  if (!found || !plan || !schemeActive(found.cal)) return null;
  const place = SampleTools.placeOf(plan, r.seconds, p);
  if (!place || place.position !== plan.groups[place.index].from) return null;
  const actual = groupResult(r, plan, place.index, found.cal);
  if (actual.error || !actual.samples?.length) return null;
  const samples = actual.samples.map((row, k) => k ? row : {...row, areas: {...row.areas, [p.mass]: trialArea}});
  let trial;
  try { trial = ConcTools.series(samples, found.cal, {exclude: calibration.skip?.[r.source + "|" + place.code] ?? []}); } catch { return null; }
  let best = null;
  for (const row of actual.rows.slice(1)) {
    const other = trial.rows.find(x => x.id === row.id);
    for (const [name, value] of Object.entries(row.conc ?? {})) {
      const next = other?.conc?.[name];
      if (!Number.isFinite(value) || !Number.isFinite(next)) continue;
      if (!best || Math.abs(next - value) > Math.abs(best.delta)) best = {name, position: row.id, delta: next - value, value};
    }
  }
  return best && {...best, code: place.code, unit: found.cal.unit};
}
// Windows of the first sample position with a disputed baseline (over all channels of the scheme): [{mass, other, otherMode}]. Cached until the next redraw.
const firstCache = new Map();
function firstDisputes(r, plan, index, cal) {
  const key = r.source + "|" + index, hit = firstCache.get(key);
  if (hit && hit.version === calVersion) return hit.list;
  const from = plan.groups[index].from, masses = new Set(Object.values(cal.species).map(s => s.mass)), list = [];
  for (const q of peaks) {
    if (q.source !== r.source || q.review === "background" || !masses.has(q.mass)) continue;
    if (SampleTools.placeOf(plan, r.seconds, q)?.position !== from) continue;
    const d = SeriesTools.baseDispute(r.seconds, r.channels[q.mass], q.start, q.end, q.base);
    if (d.disputed) list.push({mass: q.mass, other: d.other, otherMode: d.otherMode});
  }
  firstCache.set(key, {version: calVersion, list});
  return list;
}
// Concentration of window p (not at the first position) with the other baseline of the disputed first-position windows of its sample: largest change.
function dependentEffect(p, r, c) {
  const found = speciesFor(p.mass), plan = plans.get(r.source);
  if (!found || !plan || !schemeActive(found.cal)) return null;
  const place = SampleTools.placeOf(plan, r.seconds, p);
  if (!place || place.position === plan.groups[place.index].from) return null;
  const actual = groupResult(r, plan, place.index, found.cal);
  if (actual.error || !actual.samples?.length) return null;
  let best = null;
  for (const d of firstDisputes(r, plan, place.index, found.cal)) {
    const samples = actual.samples.map((row, k) => k ? row : {...row, areas: {...row.areas, [d.mass]: d.other}});
    let trial;
    try { trial = ConcTools.series(samples, found.cal, {exclude: calibration.skip?.[r.source + "|" + place.code] ?? []}); } catch { continue; }
    const value = trial.rows.find(x => x.id === place.position)?.conc?.[found.name];
    if (Number.isFinite(value) && (!best || Math.abs(value - c.value) > Math.abs(best.value - c.value))) best = {...d, value};
  }
  return best && {...best, code: place.code, from: plan.groups[place.index].from};
}
// base is SeriesTools.baseDispute of the window (from the overview); info is the information about the other baseline for a disputed baseline (card and CSV),
// it does not affect "Need attention".
function concentrationReview(p,r,base){
  const c=concOf(p,r);
  if(!c || c.excluded)return {c,warnings:[],info:[]};
  const info=[];
  const alt=base ?? SeriesTools.baseDispute(r.seconds,r.channels[p.mass],p.start,p.end,p.base),altName="«"+baseNames[alt.otherMode]+"»";
  const effect=alt.disputed ? firstPositionEffect(p,r,alt.other) : null;
  if(effect && Math.abs(effect.delta)>Math.max(Math.abs(effect.value)*SeriesTools.SENSITIVE/100,1e-9))
    info.push("Первая позиция пробы "+effect.code+" (бланк и опорная точка схемы): с базой "+altName+" этого окна концентрации пробы изменятся до "+
      (effect.delta>0?"+":"−")+concText(Math.abs(effect.delta))+" "+effect.unit+" ("+effect.name+", позиция "+effect.position+")");
  if(!Number.isFinite(c.value))return {c,warnings:["Концентрация: "+c.how],info};
  // "Calibration is imprecise" is a property of the calibration, not of a window: shown in the card and in the "Calibration" window, but it does not move the window
  // to "Need attention" (otherwise a poor curve would put every window of the species there and real issues would be lost).
  const warnings=(c.notes??[]).filter(n=>!n.startsWith("градуировка неточна")),signal=r.channels[p.mass],times=r.seconds;
  const level=PeakTools.peakBase(times,signal,p);   // baseline of the window: level, skim or straight line (the same for other boundaries)
  let largest=0;
  for(const [a,b] of [[p.start-SeriesTools.SHIFT,p.end],[p.start,p.end+SeriesTools.SHIFT]]){
    if(a<0 || b>=times.length)continue;
    const trial=concOf(p,r,PeakTools.integrate(times,signal,a,b,level).area);
    if(Number.isFinite(trial?.value))largest=Math.max(largest,Math.abs(trial.value-c.value));
  }
  if(largest>Math.abs(c.value)*SeriesTools.SENSITIVE/100){
    const percent=c.value ? " ("+fmt(100*largest/Math.abs(c.value),1)+" %)":" (исходно 0)";
    warnings.push("Сдвиг границы на "+SeriesTools.SHIFT+" скана: изменение концентрации до "+concText(largest)+" "+c.unit+percent);
  }
  // Second maximum in the window or just past a boundary: what the concentration would be with the other decision about it.
  const {second,beyond}=neighbourPeaks(r,signal,p,level);
  for(const [x,bounds,text] of [[second,second && (second.side>0?[p.start,second.valley]:[second.valley,p.end]),"Граница в долине у второго максимума"],
                                [beyond,beyond && (beyond.side>0?[p.start,beyond.stop]:[beyond.stop,p.end]),"Со вторым максимумом за границей"]]){
    if(!x)continue;
    const trial=concOf(p,r,PeakTools.integrate(times,signal,bounds[0],bounds[1],level).area);
    if(Number.isFinite(trial?.value) && Math.abs(trial.value-c.value)>Math.abs(c.value)*SeriesTools.SENSITIVE/100)
      warnings.push(text+": концентрация "+concText(trial.value)+" "+c.unit+
        (c.value?" ("+signedPercent(100*(trial.value-c.value)/Math.abs(c.value))+")":" (исходно 0)"));
  }
  // First sample position (blank, response factor) with a disputed baseline: how the concentration of this window would change.
  const dependent=dependentEffect(p,r,c);
  if(dependent && Math.abs(dependent.value-c.value)>Math.abs(c.value)*SeriesTools.SENSITIVE/100)
    info.push("У первой позиции пробы "+dependent.code+" (позиция "+dependent.from+", m/z "+dependent.mass+") база спорная: с базой «"+
      baseNames[dependent.otherMode]+"» там концентрация этого окна "+concText(dependent.value)+" "+c.unit+
      (c.value?" ("+signedPercent(100*(dependent.value-c.value)/Math.abs(c.value))+")":" (исходно 0)"));
  // The same concentration with the other baseline of the window (information only).
  const other=alt.disputed ? concOf(p,r,alt.other) : null;
  if(Number.isFinite(other?.value) && Math.abs(other.value-c.value)>Math.abs(c.value)*SeriesTools.SENSITIVE/100)
    info.push("С базой "+altName+": концентрация "+concText(other.value)+" "+c.unit+(c.value?" ("+signedPercent(100*(other.value-c.value)/Math.abs(c.value))+")":" (исходно 0)"));
  return {c,warnings,info};
}

// --- Calibration edits: each one is an undo step ---
function editCalibration(apply) {
  remember();
  calibration ??= {unit: "мкМ", species: {}};
  apply(calibration);
  if(calibration.choice){
    for(const [key,name] of Object.entries(calibration.choice))
      if(!alternatives(calibration).some(([m,names])=>m===key && names.includes(name)))delete calibration.choice[key];
    if(!Object.keys(calibration.choice).length)delete calibration.choice;
  }
  refitAll();
  calVersion++;
  change(); render(); renderCalibration();
}
function refitAll() {
  for (const s of Object.values(calibration?.species ?? {})) {
    if (!s.fit || !s.points?.length) continue;
    const result = ConcTools.fitModel(s.points, s.fit);
    s.model = result.ok ? result.model : null;
    s.fitNote = result.ok ? undefined : result.reason;
    if (s.fitNote === undefined) delete s.fitNote;
  }
}
function renameSpecies(cal, from, to) {
  const entries = Object.entries(cal.species).map(([k, v]) => [k === from ? to : k, v]);
  cal.species = Object.fromEntries(entries);
  for (const s of Object.values(cal.species)) {
    if (s.model?.of === from) s.model.of = to;
    if (s.crosstalk?.from === from) s.crosstalk.from = to;
  }
  if (cal.substrate?.name === from) cal.substrate.name = to;
  for (const list of Object.values(cal.skip ?? {})) list.forEach((v, i) => { if (v === from) list[i] = to; });
  for(const key of Object.keys(cal.choice??{}))if(cal.choice[key]===from)cal.choice[key]=to;
  if (calSelected === from) calSelected = to;
}
function removeSpecies(cal, name) {
  delete cal.species[name];
  for (const s of Object.values(cal.species)) {
    if (s.model?.of === name) s.model = null;
    if (s.crosstalk?.from === name) delete s.crosstalk;
  }
  if (cal.substrate?.name === name) delete cal.substrate;
  for (const [key, list] of Object.entries(cal.skip ?? {})) { cal.skip[key] = list.filter(v => v !== name); if (!cal.skip[key].length) delete cal.skip[key]; }
}

// --- Input: paste, file, CDF of standards ---
function showWay(way) {
  for (const [id, name] of [["calPasteWay", "paste"], ["calFileWay", "file"], ["calCdfWay", "cdf"]]) el(id).setAttribute("aria-pressed", way === name);
  el("calInput").hidden = way === "cdf" || !way;
  el("calCdf").hidden = way !== "cdf";
  if (way === "cdf") { if (calibration?.unit && !el("calStdUnit").dataset.edited) el("calStdUnit").value = I18n.unit(calibration.unit); renderStandards(); }
}
function readDraft() {
  const text = el("calText").value;
  calDraft = text.trim() ? ConcTools.recognize(TableTools.fromText(text)) : null;
  renderDraft();
}
async function openTableFile(file) {
  try {
    if (/\.xls$/i.test(file.name)) throw new Error("Старый формат .xls не читается. Сохраните книгу как .xlsx или скопируйте ячейки и вставьте их в поле.");
    if (/\.(xlsx|xlsm)$/i.test(file.name)) {
      calSheets = await TableTools.fromXlsx(await file.arrayBuffer());
      const best = Math.max(0, calSheets.findIndex(sheet => ConcTools.recognize(sheet.grid).kind));
      const select = el("calSheet");
      select.replaceChildren();
      calSheets.forEach((sheet, i) => select.add(dataOption(sheet.name, String(i))));
      select.value = String(best); select.hidden = calSheets.length < 2;
      el("calText").value = TableTools.toText(calSheets[best].grid);
    } else {
      calSheets = []; el("calSheet").hidden = true;
      el("calText").value = await file.text();
    }
    showWay("file"); I18n.protect(el("calSource"),file.name); el("calSource").textContent = "Файл: " + file.name;
    readDraft();
  } catch (error) { calNotice(error.message); }
}
function renderDraft() {
  const box = el("calPreview"), info = el("calRecognized");
  box.replaceChildren();
  el("calApply").disabled = !calDraft?.kind;
  I18n.protect(info);
  if (!calDraft) { info.textContent = ""; return; }
  if (!calDraft.kind) { info.textContent = calDraft.reason; return; }
  const words = n => n + " " + (n % 10 === 1 && n % 100 !== 11 ? "вещество" : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? "вещества" : "веществ");
  const pts = calDraft.species.filter(s => s.points).length, fixed = calDraft.species.length - pts;
  I18n.protect(info,...calDraft.species.map(s=>s.name).filter(n=>/[А-я]/.test(n)));
  info.textContent = [pts ? "Распознаны стандарты: " + words(pts) + ", концентрация в " + (calDraft.unit || "единицах таблицы") +
      ". Модель подберётся по точкам; точки можно исключить на графике." : "",
    fixed ? (pts ? "Готовые коэффициенты: " : "Распознаны готовые коэффициенты: ") + words(fixed) + "." : "",
    "Проверьте имена и каналы m/z, затем «Применить».", ...calDraft.notes].filter(Boolean).join(" ");
  const table = htmlNode(box, "table", "cal-draft"), head = htmlNode(htmlNode(table, "thead"), "tr");
  for (const name of ["", "Вещество", "m/z", "Данные"]) htmlNode(head, "th", "", name);
  const body = htmlNode(table, "tbody"), channels = allChannels();
  // Channel: from the table; if it has no m/z and a species with the same name is already in the calibration, use its channel.
  for (const s of calDraft.species) { s.use ??= true; s.key ??= s.mass ? massKey(s.mass) : calibration?.species?.[s.name]?.mass ?? ""; }
  calDraft.species.forEach((s, i) => {
    const tr = htmlNode(body, "tr"), use = htmlNode(htmlNode(tr, "td"), "input");
    I18n.protect(use,s.name); use.type = "checkbox"; use.checked = s.use; use.setAttribute("aria-label", "Взять " + s.name);
    use.onchange = e => { s.use = e.target.checked; renderDraft(); };
    const name = htmlNode(htmlNode(tr, "td"), "input"); name.value = s.name; name.setAttribute("aria-label", "Имя вещества " + (i + 1));
    name.onchange = e => { s.name = e.target.value.trim() || s.name; renderDraft(); };
    massSelect(htmlNode(tr, "td"), s.key, channels, key => { s.key = key; renderDraft(); }, "Канал вещества " + s.name);
    const off = s.points?.filter(p => p.off).length;
    const plural = (n, one, few, many) => n + " " + (n % 10 === 1 && n % 100 !== 11 ? one : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? few : many);
    const what = s.points ? plural(s.points.length, "точка", "точки", "точек") + (off ? " (" + plural(off, "исключена", "исключены", "исключено") + " из подбора)" : "") + ", C от " + fmt(Math.min(...s.points.map(p => p.c)), 4) + " до " +
      fmt(Math.max(...s.points.map(p => p.c)), 4) + (s.fit === "power" ? " · степенная" : "") :
      modelText(s.model);
    const same = calDraft.species.find(o => o !== s && o.use && s.use && o.key && o.key === s.key);
    htmlNode(tr, "td", same ? "warn" : "muted", what + (same ? " · тот же m/z, что у «" + same.name + "»: после импорта выберите вещество реакции" : ""));
  });
}
function massSelect(parent, value, channels, onchange, label) {
  const select = htmlNode(parent, "select");
  select.add(new Option("—", ""));
  for (const key of channels) select.add(new Option(fmt(+key, 8), key));
  if (value && !channels.includes(value)) select.add(new Option(fmt(+value, 8) + " (нет в файлах)", value));
  select.value = value ?? ""; select.setAttribute("aria-label", label);
  select.onchange = e => onchange(e.target.value);
  return select;
}
const modelText = m => !m ? "модель не задана" : m.type === "power" ? "A = " + fmt(m.p1, 6) + " · C^" + fmt(m.p2, 6) :
  m.type === "linear" ? "A = " + fmt(m.a, 6) + " · C " + (m.b < 0 ? "− " : "+ ") + fmt(Math.abs(m.b), 6) :
  "A = " + fmt(m.k, 6) + " × отклик " + (m.of ?? "?");
function applyDraft() {
  if (!calDraft?.kind) return;
  const chosen = calDraft.species.filter(s => s.use);
  if (!chosen.length) { calNotice("Отметьте хотя бы одно вещество."); return; }
  const replace = el("calReplace").checked || !calibration;
  if(new Set(chosen.map(s=>s.name)).size!==chosen.length){calNotice("Имена выбранных веществ должны различаться.");return}
  if(!replace && calDraft.unit && calibration.unit && calDraft.unit!==calibration.unit){calNotice("Единицы таблиц различаются. Приведите их к одной единице или замените градуировку.");return}
  editCalibration(cal => {
    if (replace) { cal.species = {}; delete cal.substrate; delete cal.total; delete cal.skip; delete cal.choice; }
    if (calDraft.unit) cal.unit = calDraft.unit;
    for (const s of chosen) {
      cal.species[s.name] = s.points ? {mass: s.key, model: null, points: s.points.map(p => ({c: p.c, area: p.area, ...(p.off ? {off: true} : {})})),
        fit: {type: s.fit === "power" ? "power" : "auto", weight: "1/c2"}} :
        {mass: s.key, model: {...s.model}, ...(s.blank ? {blank: true} : {})};
    }
    calSelected = chosen[0].name;
  });
  concView = true;
  calNotice("Градуировка применена: " + chosen.map(s => s.name).join(", ") + ". Проверьте модели и каналы в таблице ниже.",...chosen.map(s=>s.name));
  calDraft = null; el("calText").value = ""; showWay(null); renderDraft();
}

// CDF of standards: series positions of the selected file, concentrations entered by the user, areas from the windows.
let standardsSource = null, standardsLevels = {};
function renderStandards() {
  const select = el("calRun");
  select.replaceChildren();
  runs.forEach(r => select.add(dataOption(r.name, r.source)));
  standardsSource = runs.some(r => r.source === standardsSource) ? standardsSource : run?.source ?? null;
  select.value = standardsSource ?? "";
  const r = runs.find(x => x.source === standardsSource), body = el("calStdRows"), head = el("calStdHead");
  body.replaceChildren(); head.replaceChildren();
  const plan = r ? plans.get(r.source) : null;
  if (!r || !plan) { el("calStdInfo").textContent = "Откройте файл серии стандартов (кнопка «Открыть CDF»): серия определится и обработается сама. Затем вернитесь сюда."; return; }
  const areas = positionAreas(r, {...plan, groups: [{code: "", from: 1, to: 100000}]}), positions = [...areas.keys()].sort((a, b) => a - b);
  const channels = Object.keys(r.channels).filter(k => positions.some(p => Number.isFinite(areas.get(p)[k]))).sort((a, b) => a - b);
  el("calStdInfo").textContent = positions.length ? "Позиций с окнами: " + positions.length + ". Впишите концентрацию стандарта у каждой позиции (пустое — не стандарт) " +
    "или заполните уровнями ниже; столбец из Excel можно вставить в первую ячейку." : "В этом файле пока нет окон. Обработайте серию в основном окне.";
  const top = htmlNode(head, "tr");
  for (const name of ["Позиция", "Концентрация, " + (el("calStdUnit").value.trim() || "мкМ"), ...channels.map(k => "m/z " + fmt(+k, 8))]) htmlNode(top, "th", "", name);
  const levels = standardsLevels[r.source] ??= {};
  positions.forEach((position, row) => {
    const tr = htmlNode(body, "tr");
    htmlNode(tr, "td", "num", String(position));
    const input = htmlNode(htmlNode(tr, "td"), "input");
    input.value = displayDecimal(Number.isFinite(levels[position]) ? fmt(levels[position], 6) : ""); input.dataset.decimal="1"; input.setAttribute("aria-label", "Концентрация, позиция " + position);
    input.onchange = e => {
      const v = TableTools.number(e.target.value);
      if (e.target.value.trim() && !(v>=0 && Number.isFinite(v))) {calNotice("Введите неотрицательную концентрацию.");renderStandards();return}
      if (Number.isFinite(v)) levels[position] = v; else delete levels[position];
      updateStandardsButton();
    };
    input.onpaste = e => {
      const lines = String(e.clipboardData?.getData("text") ?? "").replace(/[\r\n]+$/, "").split(/\r\n|\r|\n/);
      if (lines.length < 2) return;
      e.preventDefault?.();
      const pasted=lines.slice(0,positions.length-row).map(line=>line.split("\t")[0].trim());
      if(pasted.some(text=>text && !(Number.isFinite(TableTools.number(text)) && TableTools.number(text)>=0))){
        calNotice("Вставка отменена: есть некорректная или отрицательная концентрация.");return;
      }
      pasted.forEach((text,k)=>{
        const v = TableTools.number(text);
        if (Number.isFinite(v)) levels[positions[row + k]] = v; else delete levels[positions[row + k]];
      });
      renderStandards();
    };
    for (const key of channels) htmlNode(tr, "td", "num", !Number.isFinite(areas.get(position)[key]) ? "—" : compact.format(areas.get(position)[key]));
  });
  updateStandardsButton();
}
function updateStandardsButton() {
  const levels = standardsLevels[standardsSource] ?? {}, n = Object.keys(levels).length;
  el("calFromStandards").disabled = n < 3;
  el("calFromStandards").textContent = "Подобрать градуировку по " + n + " " + (n % 10 === 1 && n % 100 !== 11 ? "стандарту" : "стандартам");
}
function fillLevels() {
  const r = runs.find(x => x.source === standardsSource), plan = r && plans.get(r.source);
  if (!plan) return;
  const values = el("calLevels").value.trim().split(/[;\s]+/).map(TableTools.number);
  const repeat = Math.max(1, Math.round(el("calRepeat").valueAsNumber || 1)), first = Math.max(1, Math.round(el("calFirst").valueAsNumber || 1));
  if (!values.length || values.some(v=>!Number.isFinite(v) || v<0)) { calNotice("Уровни — числа через пробел или «;», например 5 10 20 50 100."); return; }
  const last=first+values.length*repeat-1;
  const positions=positionAreas(r,{...plan,groups:[{code:"",from:1,to:100000}]});
  if(last>Math.max(0,...positions.keys())){calNotice("Последняя позиция заполнения выходит за пределы серии.");return}
  const levels = standardsLevels[r.source] = {};
  values.forEach((v, i) => { for (let k = 0; k < repeat; k++) levels[first + i * repeat + k] = v; });
  renderStandards();
  calNotice("Заполнено позиций: " + values.length * repeat + " (с " + first + "-й, по " + repeat + " подряд на уровень). Проверьте таблицу.");
}
function fitFromStandards() {
  const r = runs.find(x => x.source === standardsSource), plan = r && plans.get(r.source), levels = standardsLevels[standardsSource] ?? {};
  if (!plan) return;
  const areas = positionAreas(r, {...plan, groups: [{code: "", from: 1, to: 100000}]}), unit = I18n.canonical(el("calStdUnit").value.trim()) || "мкМ";
  const channels = Object.keys(r.channels).filter(k => Object.keys(levels).some(p => Number.isFinite(areas.get(+p)?.[k])));
  if (!channels.length) { calNotice("В позициях со стандартами нет окон."); return; }
  if(unresolved(calibration).some(([key])=>channels.includes(key))){calNotice("Сначала выберите вещество для общего канала в таблице градуировки.");return}
  if(calibration?.unit && calibration.unit!==unit){calNotice("Единицы стандартов и текущей градуировки различаются.");return}
  editCalibration(cal => {

    const targets=Object.fromEntries(channels.map(key=>[key,cal.choice?.[key] ?? Object.keys(cal.species).find(n=>cal.species[n].mass===key)]));
    cal.unit = unit;
    for (const key of channels) {
      const name = targets[key] ?? "m/z " + fmt(+key, 8);
      const points = Object.entries(levels).filter(([p]) => Number.isFinite(areas.get(+p)?.[key])).map(([p, c]) => ({c, area: areas.get(+p)[key], position: +p}));
      cal.species[name] = {...(cal.species[name] ?? {}), mass: key, model: null, points, fit: {type: "auto", weight: "1/c2"}, standards: r.name};
    }
    calSelected = Object.keys(cal.species).find(n => cal.species[n].mass === mass) ?? calSelected;
  });
  concView = true;
  calNotice("Градуировка подобрана по стандартам файла " + r.name + " для каналов " + channels.map(k => fmt(+k, 8)).join(", ") + ". Задайте имена веществ в таблице.",r.name);
}

// --- Species table ---
function renderCalibration() {
  renderConcToggle();
  if (!el("calibrationDialog").open) return;
  const cal = calibration, species = cal?.species ?? {}, names = Object.keys(species);
  if (!species[calSelected]) calSelected = names.find(n => species[n].points?.length) ?? names[0] ?? null;
  el("calUnit").value = I18n.unit(cal?.unit ?? "мкМ");
  el("calCopy").disabled = el("calClear").disabled = !names.length;
  const blocker = calibrationBlocker(cal);
  el("calSummary").textContent = !names.length ? "Градуировки пока нет." : blocker ? "Веществ: " + names.length + ". Концентрации не считаются: " + blocker + "." :
    "Веществ: " + names.length + ". Пересчитываются каналы " + Object.values(workingCalibration().species).map(s => fmt(+s.mass, 8)).join(", ") + ".";
  const choices=el("calChoices");choices.replaceChildren();
  for(const [key,names] of alternatives(cal)){
    const label=htmlNode(choices,"label","","Вещество реакции для m/z "+fmt(+key,8)+" · все файлы проекта ");
    const select=htmlNode(label,"select");select.add(new Option("Выберите вещество",""));
    for(const name of names)select.add(dataOption(name,name));
    select.value=cal.choice?.[key]??"";
    select.onchange=e=>editCalibration(c=>{c.choice??={};c.choice[key]=e.target.value});
  }
  if(unresolved(cal).length)htmlNode(choices,"p","warn","Для одного канала есть разные кривые. Выберите вещество для пересчёта концентраций.");
  else if(blocker)htmlNode(choices,"p","warn","Концентрации не считаются: "+blocker+".");
  const body = el("calRows"), channels = allChannels();
  body.replaceChildren();
  el("calTable").hidden = !names.length;
  for (const name of names) {
    const s = species[name], tr = htmlNode(body, "tr", name === calSelected ? "chosen" : "");
    tr.onclick = e => { if (e?.target?.tagName === "INPUT" || e?.target?.tagName === "SELECT" || e?.target?.tagName === "BUTTON") return; calSelected = name; renderCalibration(); };
    const nameInput = htmlNode(htmlNode(tr, "td"), "input");
    I18n.protect(nameInput,name);nameInput.value = name; nameInput.setAttribute("aria-label", "Имя вещества " + name);
    nameInput.onchange = e => {
      const next = e.target.value.trim();
      if (!next || next === name) { I18n.protect(nameInput,name);nameInput.value = name; return; }
      if (species[next]) { calNotice("Вещество «" + next + "» уже есть.",next); I18n.protect(nameInput,name);nameInput.value = name; return; }
      editCalibration(c => renameSpecies(c, name, next));
    };
    massSelect(htmlNode(tr, "td"), s.mass, channels, key => editCalibration(c => { c.species[name].mass = key; }), "Канал " + name);
    const modelCell = htmlNode(tr, "td"), model = htmlNode(modelCell, "select");
    for (const [key, text] of Object.entries(MODEL_NAMES)) model.add(new Option(text, key));
    I18n.protect(model,name);model.value = s.model?.type ?? s.fit?.type ?? "power"; model.setAttribute("aria-label", "Модель " + name);
    model.onchange = e => editCalibration(c => {
      const t = c.species[name], type = e.target.value;
      if (type === "relative") { delete t.fit; t.model = {type, of: Object.keys(c.species).find(n => n !== name && c.species[n].model?.type !== "relative") ?? null, k: 1}; }
      else if (t.points?.length) t.fit = {type, weight: t.fit?.weight ?? "1/c2"};
      else t.model = type === "power" ? {type, p1: NaN, p2: 1} : {type, a: NaN, b: 0};
    });
    if (s.points?.length && s.fit) {
      const how = htmlNode(modelCell, "small", "muted", s.fit.type === "auto" ? " подобрана по точкам" : " по точкам");
      how.title = "Модель пересчитывается при исключении точек. Чтобы задать параметры числами, измените их в соседних полях.";
    }
    renderParams(htmlNode(tr, "td", "params"), name, s, species);
    const quality = htmlNode(tr, "td", "quality");
    const problem = speciesProblem(name, s, species);
    if (problem) htmlNode(quality, "span", "warn", s.fitNote ?? problem);
    else if (s.points?.length) {
      const q = ConcTools.quality(s.model, s.points, species), fitted = s.fit ? ConcTools.fitModel(s.points, s.fit) : null;
      htmlNode(quality, "span", "", "n " + q.n + (fitted?.r2 !== undefined ? " · R² " + fmt(fitted.r2, 4) : "") + " · |RE| медиана " + fmt(q.median, 1) + " %, макс " + fmt(q.max, 1) + " %");
      // 15 % is the usual acceptance limit for calibration points in bioanalytical method validation (FDA/EMA: ±15 %, ±20 % at the lower limit).
      if (q.median > 15) htmlNode(quality, "div", "warn", "Точки плохо ложатся на модель (медиана отклонений больше 15 %): концентрации по ней ненадёжны. Проверьте стандарты, их окна и модель.");
      if (!s.fit) {
        const again = htmlNode(quality, "button", "link", "подобрать по точкам");
        again.onclick = () => editCalibration(c => { c.species[name].fit = {type: c.species[name].model?.type === "linear" ? "linear" : "power", weight: "1/c2"}; });
      }
    } else {
      htmlNode(quality,"span","muted","Диапазон стандартов, "+(cal.unit||"ед."));
      const bounds=["от","до"].map((key,i)=>{
        const input=htmlNode(quality,"input");input.placeholder=key;input.size=6;
        input.value=s.range?String(s.range[i]):"";input.setAttribute("aria-label","Диапазон "+name+" "+key);
        return input;
      });
      const save=htmlNode(quality,"button","","Сохранить диапазон");
      save.onclick=()=>{
        if(bounds.every(b=>!b.value.trim())){editCalibration(c=>{delete c.species[name].range});return}
        const range=bounds.map(b=>TableTools.number(b.value));
        if(!range.every(Number.isFinite) || range[0]<0 || range[1]<=range[0]){calNotice("Введите обе границы: 0 ≤ нижняя < верхняя.");return}
        editCalibration(c=>{c.species[name].range=range});
      };
    }
    const remove = htmlNode(htmlNode(tr, "td"), "button", "", "×");
    I18n.protect(remove,name);remove.title = "Убрать вещество"; remove.setAttribute("aria-label", "Убрать " + name);
    remove.onclick = () => editCalibration(c => removeSpecies(c, name));
  }
  drawCalibration();
  renderScheme();
}
function renderParams(cell, name, s, species) {
  const m = s.model ?? {}, type = m.type ?? s.fit?.type;
  const field = (label, key, title) => {
    const wrap = htmlNode(cell, "label", "param", label + " ");
    const input = htmlNode(wrap, "input");
    input.value = displayDecimal(Number.isFinite(m[key]) ? String(+m[key].toPrecision(7)).replace(".", ",") : ""); input.dataset.decimal="1"; input.title = title;
    input.setAttribute("aria-label", label + " " + name);
    input.onchange = e => {
      const v = TableTools.number(e.target.value);
      if (!Number.isFinite(v)) { calNotice(label + " — число, например 1000 или 0,9."); input.value = displayDecimal(Number.isFinite(m[key]) ? String(m[key]).replace(".", ",") : ""); input.dataset.decimal="1"; return; }
      editCalibration(c => { const t = c.species[name]; delete t.fit; t.model = {...(t.model ?? {type}), type, [key]: v}; });
    };
  };
  if (type === "power") { field("p1", "p1", "A = p1 · C^p2"); field("p2", "p2", "показатель степени"); }
  else if (type === "linear") {
    field("a", "a", "наклон: A = a · C + b"); field("b", "b", "отрезок при C = 0");
    if (s.fit && s.points?.length) {
      const weight = htmlNode(htmlNode(cell, "label", "param", "вес "), "select");
      for (const [key, text] of Object.entries(WEIGHT_NAMES)) weight.add(new Option(text, key));
      weight.value = s.fit.weight ?? "1/c2"; weight.setAttribute("aria-label", "Вес точек прямой " + name);
      weight.title = "Веса взвешенного МНК: 1/C² выравнивает вклад низких и высоких концентраций (обычно для LC–MS)";
      weight.onchange = e => editCalibration(c => { c.species[name].fit = {...c.species[name].fit, type: "linear", weight: e.target.value}; });
    }
  } else if (type === "relative") {
    field("k", "k", "отклик этого вещества на единицу концентрации относительно выбранного (например, подобранный по балансу масс)");
    const of = htmlNode(htmlNode(cell, "label", "param", "от "), "select");
    of.add(new Option("—", ""));
    for (const other of Object.keys(species)) if (other !== name && species[other].model?.type !== "relative") of.add(dataOption(other, other));
    of.value = m.of ?? ""; of.setAttribute("aria-label", "Относительно какого вещества " + name);
    of.onchange = e => editCalibration(c => { c.species[name].model = {...c.species[name].model, of: e.target.value || null}; });
  }
}
// Calibration plot of the selected species: standard points and the model; clicking a point excludes it from the fit.
function drawCalibration() {
  const box = el("calGraph"), s = calibration?.species[calSelected], points = s?.points ?? [];
  box.replaceChildren();
  showSvg(box, points.length > 0);
  I18n.protect(el("calGraphNote"),calSelected);
  el("calGraphNote").textContent = !s ? "" : points.length ? "«" + calSelected + "»: точки — стандарты, линия — модель" +
    (s.model ? "." : " (не подобрана).") + " Щелчок по точке исключает её из подбора или возвращает; при наведении — найденная по модели концентрация и отклонение RE." :
    "«" + calSelected + "» задано числами, точек стандартов нет.";
  if (!points.length) return;
  const w = Math.max(box.clientWidth, 240), h = Math.max(box.clientHeight, 160), l = 70, r = w - 14, t = 12, b = h - 34;
  box.setAttribute("viewBox", [0, 0, w, h].join(" "));
  const cs = points.map(p => p.c).filter(c => c > 0), as = points.map(p => p.area).filter(a => a > 0);
  const log = cs.length >= 2 && as.length >= 2 && Math.max(...cs) / Math.min(...cs) >= 20;
  const fx = log ? Math.log10 : v => v, cLow = log ? Math.min(...cs) : Math.min(0, ...points.map(p => p.c)), cHigh = Math.max(...points.map(p => p.c));
  const aLow = log ? Math.min(...as) : Math.min(0, ...points.map(p => p.area)), aHigh = Math.max(...points.map(p => p.area));
  const pad = (lo, hi) => log ? [fx(lo) - .08 * (fx(hi) - fx(lo) || 1), fx(hi) + .08 * (fx(hi) - fx(lo) || 1)] : [lo, hi + .06 * (hi - lo || 1)];
  const [x0, x1] = pad(cLow, cHigh), [y0, y1] = pad(aLow, aHigh);
  const x = c => l + (fx(c) - x0) / (x1 - x0) * (r - l), y = a => b - (fx(a) - y0) / (y1 - y0) * (b - t);
  const ticks = (lo, hi) => log ? Array.from({length: Math.floor(hi) - Math.ceil(lo) + 1}, (_, k) => 10 ** (Math.ceil(lo) + k)) :
    Array.from({length: 5}, (_, k) => lo + (hi - lo) * k / 4);
  for (const v of ticks(y0, y1)) { svgNode(box, "line", {x1: l, x2: r, y1: y(v), y2: y(v), stroke: "#e1e9e5"}); svgNode(box, "text", {x: l - 6, y: y(v) + 4, "text-anchor": "end"}, compact.format(v)); }
  for (const v of ticks(x0, x1)) svgNode(box, "text", {x: x(v), y: h - 16, "text-anchor": "middle"}, compact.format(v));
  const concentrationAxis=svgNode(box, "text", {x: r, y: h - 3, "text-anchor": "end", class: "axis-note"}, "концентрация, " + (calibration.unit || "ед.") + (log ? " · логарифмические оси" : ""));
  I18n.protect(concentrationAxis,I18n.customUnit(calibration.unit));
  svgNode(box, "text", {x: l, y: t + 2, class: "axis-note"}, "площадь, " + (run?.unit ?? "") + " × с");
  if (s.model && !speciesProblem(calSelected, s, calibration.species)) {
    const path = [];
    for (let k = 0; k <= 80; k++) {
      const c = log ? 10 ** (fx(Math.min(...cs)) + (fx(cHigh) - fx(Math.min(...cs))) * k / 80) : cLow + (cHigh - cLow) * k / 80;
      const a = ConcTools.forward(s.model, c, calibration.species);
      if (Number.isFinite(a) && (!log || a > 0)) path.push(x(c).toFixed(1) + "," + Math.min(b, Math.max(t, y(a))).toFixed(1));
    }
    svgNode(box, "polyline", {points: path.join(" "), fill: "none", stroke: "#1f6f8b", "stroke-width": 1.8});
  }
  const q = s.model ? ConcTools.quality(s.model, points.filter(p => !p.off), calibration.species) : null;
  points.forEach((p, i) => {
    if (log && !(p.c > 0 && p.area > 0)) return;
    const group = svgNode(box, "g", {class: "pt"});
    svgNode(group, "circle", {cx: x(p.c), cy: y(p.area), r: 4.2, fill: p.off ? "white" : "#c0612b", stroke: "#c0612b", "stroke-width": 1.5});
    const re = q?.rows.find(row => row.c === p.c && row.area === p.area)?.re;
    svgNode(group, "title", {}, "C = " + fmt(p.c, 6) + " · площадь " + fmt(p.area, 0) + (p.position ? " · позиция " + p.position : "") +
      (Number.isFinite(re) ? "\nПо модели " + fmt(p.c * (1 + re / 100), 4) + " (RE " + (re > 0 ? "+" : "") + fmt(re, 1) + " %)" : "") +
      "\n" + (p.off ? "Исключена. Щелчок — вернуть." : "Щелчок — исключить из подбора."));
    const hit = svgNode(group, "circle", {cx: x(p.c), cy: y(p.area), r: 10, fill: "transparent"});
    hit.onclick = () => editCalibration(c => { const point = c.species[calSelected].points[i]; if (point.off) delete point.off; else point.off = true; });
  });
}
// Per-sample conversion scheme and channel correction.
function renderScheme() {
  const box = el("calSchemeBody"), species = calibration?.species ?? {}, names = Object.keys(species);
  box.replaceChildren();
  if (!names.length) { htmlNode(box, "p", "muted", "Сначала задайте вещества."); return; }
  const line = (cls) => htmlNode(box, "div", "scheme-line " + (cls ?? ""));
  // Blank.
  const blank = line();
  htmlNode(blank, "span", "label", "Бланк — первая позиция пробы (t = 0) вычитается у:");
  for (const name of names) {
    const chip = htmlNode(blank, "button", "", name); chip.type = "button"; chip.setAttribute("translate","no");
    chip.setAttribute("aria-pressed", !!species[name].blank);
    chip.onclick = () => editCalibration(c => { if (c.species[name].blank) delete c.species[name].blank; else c.species[name].blank = true; });
  }
  // Normalization to the substrate.
  const sub = line(), subLabel = htmlNode(sub, "label", "check"), on = htmlNode(subLabel, "input");
  on.type = "checkbox"; on.checked = !!calibration.substrate; on.setAttribute("aria-label", "Нормировать на субстрат");
  subLabel.append(" Нормировать на субстрат");
  const subName = htmlNode(sub, "select");
  for (const name of names.filter(n => species[n].model?.type !== "relative" || calibration.substrate?.name === n)) subName.add(dataOption(name, name));
  subName.value = calibration.substrate?.name ?? names.find(n => species[n].model?.type === "power") ?? names[0];
  subName.setAttribute("aria-label", "Субстрат");
  htmlNode(sub, "span", "", "в первой позиции пробы");
  const initial = htmlNode(sub, "input"); initial.value = displayDecimal(calibration.substrate ? fmt(calibration.substrate.initial, 6) : ""); initial.dataset.decimal="1";
  initial.placeholder = "200"; initial.setAttribute("aria-label", "Концентрация субстрата в первой позиции");
  htmlNode(sub, "span", "", calibration.unit ?? "");
  const setSubstrate = () => {
    const v = TableTools.number(initial.value || initial.placeholder);
    if (!on.checked) return editCalibration(c => { delete c.substrate; });
    if (!(v > 0)) { calNotice("Концентрация субстрата — число больше нуля."); return; }
    editCalibration(c => { c.substrate = {name: subName.value, initial: v}; });
  };
  on.onchange = initial.onchange = subName.onchange = setSubstrate;
  htmlNode(box, "p", "muted", "Фактор отклика пробы = площадь субстрата в первой позиции / площадь, которую по градуировке даёт заданная концентрация. Все площади пробы делятся на него — так снимаются различия инъекции и дня между пробами.");
  // Mass balance.
  const total = line(), totalLabel = htmlNode(total, "label", "check"), tOn = htmlNode(totalLabel, "input");
  tOn.type = "checkbox"; tOn.checked = calibration.total > 0; tOn.setAttribute("aria-label", "Баланс масс");
  totalLabel.append(" Баланс масс: сумма веществ в каждой позиции =");
  const tValue = htmlNode(total, "input"); tValue.value = displayDecimal(calibration.total > 0 ? fmt(calibration.total, 6) : ""); tValue.dataset.decimal="1"; tValue.placeholder = "200";
  tValue.setAttribute("aria-label", "Сумма веществ");
  htmlNode(total, "span", "", calibration.unit ?? "");
  tOn.onchange = tValue.onchange = () => {
    const v = TableTools.number(tValue.value || tValue.placeholder);
    if (!tOn.checked) return editCalibration(c => { delete c.total; });
    if (!(v > 0)) { calNotice("Сумма — число больше нуля."); return; }
    editCalibration(c => { c.total = v; });
  };
  // Correction for the contribution of another channel.
  htmlNode(box, "p", "label", "Поправка на вклад другого канала (например, изотопный пик соседнего вещества: из площади одного вещества вычесть долю площади другого):");
  for (const name of names) {
    const s = species[name];
    if (!s.crosstalk) continue;
    const row = line("crosstalk");
    htmlNode(row, "span", "", "из «" + name + "» вычесть");
    const factor = htmlNode(row, "input"); factor.value = displayDecimal(String(+s.crosstalk.factor.toPrecision(6)).replace(".", ",")); factor.dataset.decimal="1"; factor.setAttribute("aria-label", "Множитель поправки " + name);
    factor.title = "Доля площади другого вещества; можно дробью, например 1/100";
    htmlNode(row, "span", "", "× площадь");
    const from = htmlNode(row, "select");
    for (const other of names) if (other !== name) from.add(dataOption(other, other));
    from.value = s.crosstalk.from; from.setAttribute("aria-label", "Источник поправки " + name);
    const set = () => {
      const v = TableTools.number(factor.value);
      if (!(v >= 0)) { calNotice("Множитель — число, например 0,01 или 1/100."); return; }
      editCalibration(c => { c.species[name].crosstalk = {from: from.value, factor: v}; });
    };
    factor.onchange = from.onchange = set;
    const remove = htmlNode(row, "button", "", "×"); remove.setAttribute("aria-label", "Убрать поправку " + name);
    remove.onclick = () => editCalibration(c => { delete c.species[name].crosstalk; });
  }
  const add = line(), target = htmlNode(add, "select");
  for (const name of names) if (!species[name].crosstalk) target.add(dataOption(name, name));
  target.setAttribute("aria-label", "Вещество для новой поправки");
  const addButton = htmlNode(add, "button", "", "＋ Поправка"); addButton.type = "button";
  addButton.disabled = names.length < 2 || !target.children.length;
  addButton.onclick = () => editCalibration(c => { c.species[target.value].crosstalk = {from: names.find(n => n !== target.value), factor: 0}; });
  // A species that is not computed in a sample (e.g. added as an inhibitor).
  const plan = samplePlan();
  if (plan?.groups.length) {
    I18n.protect(htmlNode(box, "p", "label", "Не считать в пробе (например, вещество добавлено как ингибитор) — файл " + run.name + ":"),run.name);
    for (const g of plan.groups) {
      const row = line(), key = run.source + "|" + g.code, skipped = calibration.skip?.[key] ?? [];
      const code=htmlNode(row, "span", "code", g.code);
      if(!g.autoCode)code.setAttribute("translate","no");
      for (const name of names) {
        const chip = htmlNode(row, "button", "", name); chip.type = "button"; chip.setAttribute("translate","no"); chip.setAttribute("aria-pressed", skipped.includes(name));
        chip.onclick = () => editCalibration(c => {
          c.skip ??= {};
          const list = c.skip[key] ?? [];
          c.skip[key] = list.includes(name) ? list.filter(v => v !== name) : [...list, name];
          if (!c.skip[key].length) delete c.skip[key];
          if (!Object.keys(c.skip).length) delete c.skip;
        });
      }
    }
  }
}

// "In concentrations" checkbox above the plot and in the kinetics window: shown if the calibration covers the current channel.
function renderConcToggle() {
  const covered = !!run && !!speciesFor(mass), any = !!workingCalibration();
  const selection=unresolved(calibration).map(([key])=>fmt(+key,8)).join(", ");
  el("calRequired").hidden=!selection;
  el("calRequired").textContent=selection?"В «Градуировке» выберите вещество для m/z "+selection+".":"";

  el("concLabel").hidden = !any;
  el("concToggle").checked = concView; el("kineticConc").checked = concView;
  el("kineticConcLabel").hidden = !covered;
  el("concLabel").title = covered ? "Показывать концентрации вместо площадей: подписи окон на графике и кинетика" :
    "Для m/z " + (mass ? fmt(+mass, 8) : "") + " в градуировке нет вещества — показываются площади";
  el("openCalibration").disabled = !run;
}
const calNotice = (message,...names) => {
  const box=el("calibrationNotice");
  I18n.protect(box,...names);
  box.textContent=message;
};
function openCalibration() {
  const box = el("calibrationDialog");
  if (!run) return;
  if (!box.open) { if (box.showModal) box.showModal(); else box.open = true; }
  calNotice("");
  renderCalibration();
}
function closeCalibration() {
  const box = el("calibrationDialog");
  if (box.close) box.close(); else box.open = false;
}

// JSON: optional field calibration (B12). Structure check: a readable error instead of a broken calibration.
function serializeCalibration() {
  if (!calibration || !Object.keys(calibration.species).length) return null;
  const copy = cloneCalibration(calibration);
  for (const s of Object.values(copy.species)) delete s.fitNote;
  return copy;
}
function restoreCalibration(value) {
  if (value === undefined || value === null) return null;
  const bad = () => { throw new Error("Некорректная градуировка в файле разметки."); };
  const isObject = v => v && typeof v === "object" && !Array.isArray(v), text = (v, n = 120) => typeof v === "string" && v.length <= n;
  const finite = v => typeof v === "number" && Number.isFinite(v);
  if (!isObject(value) || !isObject(value.species) || Object.keys(value.species).length > 200 || (value.unit !== undefined && !text(value.unit, 20))) bad();
  const species = {};
  for (const [name, s] of Object.entries(value.species)) {
    if (!name.trim() || name.length > 80 || !isObject(s) || !text(s.mass ?? "", 20)) bad();
    const m = s.model, item = {mass: s.mass ?? ""};
    if (m !== null && m !== undefined) {
      if (!isObject(m) || !["power", "linear", "relative"].includes(m.type)) bad();
      const keys = {power: ["p1", "p2"], linear: ["a", "b"], relative: ["k"]}[m.type];
      if (keys.some(k => !finite(m[k])) || (m.type === "relative" && m.of !== null && !text(m.of, 80))) bad();
      item.model = {type: m.type, ...Object.fromEntries(keys.map(k => [k, m[k]])), ...(m.type === "relative" ? {of: m.of ?? null} : {})};
    } else item.model = null;
    if (s.points !== undefined) {
      if (!Array.isArray(s.points) || s.points.length > 10000) bad();
      item.points = s.points.map(p => {
        if (!isObject(p) || !finite(p.c) || !finite(p.area) || (p.off !== undefined && p.off !== true) || (p.position !== undefined && !Number.isSafeInteger(p.position))) bad();
        return {c: p.c, area: p.area, ...(p.position ? {position: p.position} : {}), ...(p.off ? {off: true} : {})};
      });
    }
    if(s.range!==undefined){
      if(!Array.isArray(s.range) || s.range.length!==2 || !s.range.every(finite) || s.range[0]<0 || s.range[1]<=s.range[0])bad();
      item.range=[...s.range];
    }
    if (s.fit !== undefined) {
      if (!isObject(s.fit) || !["auto", "power", "linear"].includes(s.fit.type) || (s.fit.weight !== undefined && !WEIGHT_NAMES[s.fit.weight])) bad();
      item.fit = {type: s.fit.type, weight: s.fit.weight ?? "1/c2"};
    }
    if (s.blank !== undefined) { if (typeof s.blank !== "boolean") bad(); if (s.blank) item.blank = true; }
    if (s.crosstalk !== undefined) {
      if (!isObject(s.crosstalk) || !text(s.crosstalk.from, 80) || !finite(s.crosstalk.factor)) bad();
      item.crosstalk = {from: s.crosstalk.from, factor: s.crosstalk.factor};
    }
    if (s.standards !== undefined) { if (!text(s.standards, 300)) bad(); item.standards = s.standards; }
    species[name] = item;
  }
  const result = {unit: value.unit ?? "", species};
  if(value.choice!==undefined){
    if(!isObject(value.choice))bad();
    result.choice={};
    for(const [key,name] of Object.entries(value.choice)){
      if(!text(name,80) || !alternatives(result).some(([mass,names])=>mass===key && names.includes(name)))bad();
      result.choice[key]=name;
    }
  }
  if (value.substrate !== undefined) {
    if (!isObject(value.substrate) || !text(value.substrate.name, 80) || !(finite(value.substrate.initial) && value.substrate.initial > 0)) bad();
    result.substrate = {name: value.substrate.name, initial: value.substrate.initial};
  }
  if (value.total !== undefined) { if (!(finite(value.total) && value.total > 0)) bad(); result.total = value.total; }
  if (value.skip !== undefined) {
    if (!isObject(value.skip)) bad();
    result.skip = {};
    for (const [key, list] of Object.entries(value.skip)) { if (!text(key, 400) || !Array.isArray(list) || !list.every(v => text(v, 80))) bad(); result.skip[key] = [...list]; }
  }
  return result;
}

// Columns of the main CSV: species, concentration and how it was obtained (only if there is a calibration).
function concentrationColumns() {
  if (!workingCalibration()) return null;
  const number = v => Number.isFinite(v) ? String(v).replace(".", ",") : "";
  return {header: ["Вещество", "Концентрация, " + (calibration.unit || "ед."), "Пересчёт в концентрацию"], cells: (p, r) => {
    const c = concOf(p, r);
    if(!c)return ["", "", ""];
    const reason=c.how + (c.note ? "; " + c.note : "");
    const names=Object.keys(calibration.species).filter(n=>/[А-я]/.test(n));
    return [c.name,number(c.value),I18n.lookup(reason,I18n.lang,names)??reason];
  }};
}

function setupCalibration() {
  el("openCalibration").onclick = openCalibration;
  el("closeCalibration").onclick = closeCalibration;
  el("calUndo").onclick = () => el("undo").click();
  el("calRedo").onclick = () => el("redo").click();
  el("calPasteWay").onclick = () => { showWay("paste"); I18n.protect(el("calSource")); el("calSource").textContent = "Вставьте таблицу в поле (Ctrl+V или ⌘V)."; el("calText").focus?.(); };
  el("calFileWay").onclick = () => el("calFile").click();
  el("calCdfWay").onclick = () => showWay("cdf");
  el("calFile").onchange = e => { const file = e.target.files?.[0]; e.target.value = ""; if (file) openTableFile(file); };
  el("calSheet").onchange = e => { el("calText").value = TableTools.toText(calSheets[+e.target.value].grid); readDraft(); };
  el("calText").oninput = readDraft;
  el("calApply").onclick = applyDraft;
  el("calRun").onchange = e => { standardsSource = e.target.value; renderStandards(); };
  el("calFill").onclick = fillLevels;
  el("calFromStandards").onclick = fitFromStandards;
  el("calStdUnit").onchange = () => { el("calStdUnit").dataset.edited = "1"; renderStandards(); };
  el("calUnit").onchange = e => { const v = e.target.value.trim(); if (calibration) editCalibration(c => { c.unit = I18n.canonical(v); }); };
  el("calCopy").onclick = async () => {
    const text = localizedCoefficients(calibration);
    try { await navigator.clipboard.writeText(text); calNotice("Коэффициенты скопированы: их можно вставить в Excel или в «Вставить таблицу» другого проекта."); }
    catch { download(text, "ChromatoLab-calibration.txt", "text/plain;charset=utf-8"); calNotice("Буфер обмена недоступен — коэффициенты сохранены файлом."); }
  };
  el("calClear").onclick = () => { if (confirm(I18n.t("Удалить градуировку? Площади и разметка не изменятся. Отменить можно кнопкой «Отменить»."))) editCalibration(c => { c.species = {}; delete c.substrate; delete c.total; delete c.skip; }); };
  for (const id of ["concToggle", "kineticConc"]) el(id).onchange = e => { concView = e.target.checked; render(); renderCalibration(); };
}

function localizedCoefficients(cal) {
  return TableTools.toText(ConcTools.constantsTable(cal).map((row,i)=>row.map((v,j)=>{
    if(i && [0,8,10].includes(j)){
      let s=j===10?I18n.unit(v):v;
      if(/^\s*[=+@-]|^[\t\r\n]/.test(s)) s="'"+s;
      return /[\t"]/.test(s)?'"'+s.replaceAll('"','""')+'"':s;
    }
    return I18n.cell(v);
  })));
}

function dataOption(name,value) {
  const option=new Option(name,value);
  option.setAttribute?.("translate","no");
  return option;
}
