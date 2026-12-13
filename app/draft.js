"use strict";
// Autosave of the annotation draft in the browser. Loaded before
// viewer.js: when embedded data are opened, viewer immediately calls change() → scheduleDraft.
// Closing the page without "Download annotation" used to lose work. Now, one second after every edit (change), the annotation
// of the open files is written to this browser's localStorage: windows (as in the annotation JSON), sample descriptions
// and calibration. CDF files are not stored, only the annotation tied to the file fingerprint (source, SHA-256 of the content).
// When the same CDF is opened again, an offer to restore the draft appears above the workspace; the decision is
// the user's ("Restore" is an undo step, "Delete draft" erases the draft of these files).
// Until the offer is decided, the draft of these files is not overwritten, so new edits do not wipe earlier work.
// Drafts are kept for at most DRAFT_FILES files (the newest). Data stay on this computer; if storage
// is unavailable (e.g. blocked by the browser), everything works as before: a warning on closing and "Download annotation".
// Format: {format: "ChromatoLab-draft", version: 1, saved, files: {source: {name, saved, peaks, samples}}, calibration?}.
// On reading, everything is checked by the same functions as a JSON file (PeakTools.restore, SampleTools.restore,
// restoreCalibration): a damaged draft does not break the page but reports an error.
const DRAFT_KEY = "chromatolab.draft", DRAFT_FILES = 20;
let draftTimer = null, draftOffer = null, draftOk = null;

function readMarkupDraft() {
  try {
    const text = localStorage.getItem(DRAFT_KEY);
    if (!text) return null;
    const d = JSON.parse(text);
    return d && d.format === "ChromatoLab-draft" && d.version === 1 && d.files && typeof d.files === "object" && !Array.isArray(d.files) ? d : null;
  } catch { return null; }
}
const draftTime = iso => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("ru-RU", {day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit"});
};

// Write the draft of the open files now. true: written (or nothing to write), false: storage unavailable.
function writeDraft() {
  if (draftTimers) clearTimeout(draftTimer);
  draftTimer = null;
  // Only the result of automatic processing on opening (the user changed nothing) is easy to get again, so it is not written:
  // otherwise it would overwrite the draft of the previous session.
  if (autoOnly) return true;
  const old = readMarkupDraft(), files = {...(old?.files ?? {})}, now = new Date().toISOString();
  const project = PeakTools.project(peaks, runs), samples = SampleTools.serialize(plans, peaks.map(p => p.source));
  const pending = new Set(draftOffer?.sources ?? []);
  for (const r of runs) {
    if (pending.has(r.source)) continue;
    const own = project.peaks.filter(p => p.source === r.source);
    if (!own.length && !files[r.source]) continue;
    files[r.source] = {name: r.name, saved: now, peaks: own, samples: samples.filter(s => s.source === r.source)};
  }
  const kept = Object.entries(files).sort((a, b) => String(b[1]?.saved).localeCompare(String(a[1]?.saved))).slice(0, DRAFT_FILES);
  const cal = pending.size && old?.calibration ? old.calibration : serializeCalibration();
  const draft = {format: "ChromatoLab-draft", version: 1, saved: now, files: Object.fromEntries(kept), ...(cal ? {calibration: cal} : {})};
  try { localStorage.setItem(DRAFT_KEY, JSON.stringify(draft)); draftOk = true; }
  catch { draftOk = false; }
  return draftOk;
}
// Timers exist in every browser; in simplified test environments without them the draft is simply not written.
const draftTimers = typeof setTimeout === "function" && typeof clearTimeout === "function";
function scheduleDraft() {
  if (!draftTimers) return;
  clearTimeout(draftTimer);
  draftTimer = setTimeout(writeDraft, 1000);
}
// Before closing: write what is pending. true: the work is saved in the draft, no warning needed.
function flushDraft() {
  if (draftTimer !== null) writeDraft();
  return draftOk === true && !draftOffer;
}

// Whether the draft of a file matches its current annotation (then there is nothing to offer).
function sameAsDraft(entry, source) {
  const key = p => [p.mass, p.start, p.end, p.review ?? "", p.base?.mode ?? "line", p.label].join("|");
  const now = peaks.filter(p => p.source === source).map(key).sort(), saved = (entry.peaks ?? []).map(key).sort();
  return now.length === saved.length && now.every((k, i) => k === saved[i]);
}
// After opening files: is there a draft for the newly added ones (added are their sources). Files that were already open are not
// offered: their draft is the current work. An undecided offer for files opened earlier stays in force.
function offerDraft(added) {
  const d = readMarkupDraft(), fresh = new Set(added);
  const opened = runs.map(r => r.source).filter(s => fresh.has(s) || draftOffer?.sources.includes(s));
  const sources = d ? opened.filter(s => Array.isArray(d.files[s]?.peaks) && !sameAsDraft(d.files[s], s)) : [];
  draftOffer = sources.length ? {sources} : null;
  // Deferred write of edits to other files, after the offered files are protected from overwriting.
  if (draftTimer !== null) writeDraft();
  el("draftBar").hidden = !draftOffer;
  if (!draftOffer) return;
  const items = sources.map(s => {
    const f = d.files[s];
    return (runs.find(r => r.source === s)?.name ?? f.name) + " — окон " + f.peaks.length + (draftTime(f.saved) ? ", " + draftTime(f.saved) : "");
  });
  I18n.protect(el("draftInfo"),...sources.map(s=>runs.find(r=>r.source===s)?.name??d.files[s].name));
  el("draftInfo").textContent = "В этом браузере сохранён черновик разметки: " + items.join("; ") +
    ". Восстановить его вместо текущей разметки " + (sources.length > 1 ? "этих файлов" : "этого файла") + "? Пока вы не решите, черновик не перезаписывается.";
}
function restoreDraft() {
  const d = readMarkupDraft();
  if (!d || !draftOffer) { el("draftBar").hidden = true; draftOffer = null; return; }
  const sources = draftOffer.sources.filter(s => runs.some(r => r.source === s) && d.files[s]);
  let next, nextPlans, nextCal;
  try {
    // Window numbers from different sessions may coincide: renumber before checking.
    const keep = peaks.filter(p => !sources.includes(p.source));
    let id = keep.reduce((max, p) => Math.max(max, p.id), 0);
    const entries = sources.flatMap(s => d.files[s].peaks).map(p => ({...p, id: ++id}));
    next = PeakTools.restore({...PeakTools.project([], runs), peaks: entries}, runs);
    nextPlans = SampleTools.restore({samples: sources.flatMap(s => d.files[s].samples ?? [])}, runs);
    nextCal = calibration ? null : restoreCalibration(d.calibration);
    remember();
    peaks = [...keep, ...next];
  } catch (error) {
    notice("Черновик не восстановлен: " + error.message + " Его можно удалить кнопкой «Удалить черновик».");
    return;
  }
  for (const s of sources) plans.delete(s);
  for (const [s, plan] of nextPlans) plans.set(s, plan);
  if (nextCal) { calibration = nextCal; refitAll(); concView = true; }
  clearPreview(); candidates.clear(); searched.clear(); selected = null; syncBaseMode();
  draftOffer = null; el("draftBar").hidden = true;
  change(); render();
  notice("Черновик восстановлен: окон " + next.length + (nextCal ? ", с градуировкой" : "") + ". «Отменить» вернёт прежнюю разметку.");
}
function dropDraft() {
  const d = readMarkupDraft(), sources = draftOffer?.sources ?? [];
  draftOffer = null; el("draftBar").hidden = true;
  if (d) {
    for (const s of sources) delete d.files[s];
    try {
      if (Object.keys(d.files).length) localStorage.setItem(DRAFT_KEY, JSON.stringify(d)); else localStorage.removeItem(DRAFT_KEY);
    } catch {}
  }
  if (dirty) scheduleDraft();
  notice("Черновик " + (sources.length > 1 ? "этих файлов" : "этого файла") + " удалён из браузера.");
}
// Buttons are wired from viewer.js (the script loads before it, like review.js and calibration.js).
function setupDraft() {
  el("draftRestore").onclick = restoreDraft;
  el("draftDrop").onclick = dropDraft;
  window.addEventListener("pagehide", () => { if (draftTimer !== null) writeDraft(); });
}
