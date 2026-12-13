"use strict";
// Interface translation RU → EN, DE: dictionary app/i18n_text.js and mechanism app/i18n.js.
// Public test, no data needed. Checked: every key has both translations without Cyrillic; numbers, m/z, {name} and symbols
// are the same as in the key; a paragraph with tags has the same tags; every key exists on the page or in the code (no extras); the static
// page is covered completely (help and explanations; a paragraph with inline tags as a whole or piece by piece);
// translating nodes and going back to Russian loses nothing; a string rewritten by the code is not overwritten.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const {openPage, examplePath} = require("./lib/harness.js");

const app = path.join(__dirname, "..", "app");
const read = name => fs.readFileSync(path.join(app, name), "utf8");
const CYR = /[А-Яа-яЁё]/;
const norm = s => s.replace(/\s+/g, " ").trim();
const decode = s => s.replace(/&#10;/g, "\n").replace(/&#9;/g, "\t").replace(/&quot;/g, "\"").replace(/&lt;/g, "<")
  .replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");

// Small DOM to check the walk: text (nodeType 3) and elements with attributes (nodeType 1).
const text = value => ({nodeType: 3, nodeValue: value});
const node = (tag, attrs = {}, ...childNodes) => ({nodeType: 1, tagName: tag, attrs, childNodes,
  getAttribute(name) { return name in this.attrs ? this.attrs[name] : null; }, setAttribute(name, value) { this.attrs[name] = String(value); }});

function load(document = {getElementById: () => null}) {
  const context = vm.createContext({document});
  vm.runInContext(read("i18n.js"), context);
  vm.runInContext(read("i18n_text.js"), context);
  return vm.runInContext("I18n", context);
}

// The static page as a tree (the same paragraph criterion as in i18n.js): elements with translate="no", scripts and styles
// are skipped. Returns paragraphs (an element with inline tags without id; the key is its innerHTML), text pieces outside paragraphs and
// title, placeholder, aria-label attributes with Cyrillic.
const INLINE = new Set(["b", "i", "em", "strong", "kbd", "code", "sup", "sub", "br", "small", "span", "a", "q", "abbr", "mark", "u", "s", "var", "samp"]);
const VOID = new Set(["br", "input", "img", "meta", "link", "hr", "source", "col", "wbr"]);
function staticStrings() {
  const html = read("viewer.html").replace(/<style[\s\S]*?<\/style>/g, "").replace(/<script[\s\S]*?<\/script>/g, "");
  const root = {tag: "#root", attrs: "", kids: [], start: 0}, stack = [root];
  for (const m of html.matchAll(/<(\/?)(\w+)([^>]*)>|[^<]+/g)) {
    const top = stack[stack.length - 1];
    if (!m[2]) { top.kids.push({text: m[0]}); continue; }
    const tag = m[2].toLowerCase();
    if (m[1]) { while (stack.length > 1) { const n = stack.pop(); n.inner = html.slice(n.start, m.index); if (n.tag === tag) break; } continue; }
    const node = {tag, attrs: m[3], kids: [], start: m.index + m[0].length};
    top.kids.push(node);
    if (!VOID.has(tag)) stack.push(node);
  }
  const paragraph = n => n.kids.some(k => k.tag) && n.kids.every(k => !k.tag || (INLINE.has(k.tag) && !/\bid=/.test(k.attrs) && paragraph2(k)));
  const paragraph2 = n => n.kids.every(k => !k.tag || (INLINE.has(k.tag) && !/\bid=/.test(k.attrs) && paragraph2(k)));
  const blocks = [], texts = new Set(), attrs = new Set();
  (function walk(n) {
    if (/\btranslate="no"/.test(n.attrs ?? "")) return;
    for (const m of (n.attrs ?? "").matchAll(/\b(?:title|placeholder|aria-label)="([^"]*)"/g)) if (CYR.test(m[1])) attrs.add(norm(decode(m[1])));
    if (n.tag !== "#root" && paragraph(n) && CYR.test(n.inner.replace(/<[^>]*>/g, ""))) {
      const texts = [];
      (function collect(k) { for (const c of k.kids) if (c.tag) { if (!/\btranslate="no"/.test(c.attrs)) collect(c); } else if (CYR.test(c.text)) texts.push(norm(decode(c.text))); })(n);
      blocks.push({key: norm(n.inner), texts});
      return;
    }
    for (const k of n.kids) if (k.tag) walk(k); else if (CYR.test(k.text)) texts.add(norm(decode(k.text)));
  })(root);
  return {blocks, texts: [...texts], attrs: [...attrs]};
}

// File names (translate="no") stay as they are; Cyrillic is allowed in them.
const names = s => s.replace(/<(\w+)[^>]*\btranslate="no"[^>]*>[\s\S]*?<\/\1>/g, "");
const tags = s => [...s.matchAll(/<[^>]+>/g)].map(m => m[0]).sort().join(" ");
const symbols = s => [...s.matchAll(/[⌖✎⬚＋↶↷▾→×±½…·%]|m\/z|\{\w+\}/g)].map(m => m[0]).sort().join(" ");
const numbers = s => [...s.matchAll(/\d+/g)].map(m => m[0]).sort().join(" ");
// Optional template parts [ … ]: for each one, its {names} (nested parts are parsed first).
function groups(s) {
  const out = [];
  let rest = s.replace(/\{(\w+)\}/g, "\uE000$1\uE001");
  for (let m; (m = rest.match(/\[([^[\]]*)\]/));) {
    out.push([...m[1].matchAll(/\uE000(\w+)\uE001/g)].map(x => x[1]).sort().join(","));
    rest = rest.slice(0, m.index) + rest.slice(m.index + m[0].length);
  }
  assert.ok(!/[[\]]/.test(rest), `unbalanced brackets [ ]: ${s}`);
  return out.sort().join(" | ");
}

test("Translation dictionary: every string has English and German without Cyrillic, numbers, m/z, {name} and symbols as in the key", () => {
  const i18n = load();
  const entries = i18n.entries();
  assert.ok(entries.length >= 190, `dictionary strings: ${entries.length}`);
  for (const [ru, tr] of entries) {
    assert.ok(Array.isArray(tr) && tr.length === 2, ru);
    for (const [k, s] of tr.entries()) {
      const lang = ["en", "de"][k];
      assert.ok(typeof s === "string" && s.trim(), `${lang}: ${ru}`);
      assert.ok(!CYR.test(names(s)), `${lang} with Cyrillic: ${s}`);
      assert.equal(tags(s), tags(ru), `${lang}, tags: ${ru} → ${s}`);
      assert.equal(numbers(s), numbers(ru), `${lang}, numbers: ${ru} → ${s}`);
      assert.equal(symbols(s), symbols(ru), `${lang}, symbols: ${ru} → ${s}`);
      if (/\{\w+\}/.test(ru)) assert.equal(groups(s), groups(ru), `${lang}, optional parts: ${ru} → ${s}`);
    }
    if (/\{\w+\}/.test(ru)) {
      // Names in a template are not repeated; an optional part has its own {name}, which shows whether it is present in the string.
      const slots = [...ru.matchAll(/\{(\w+)\}/g)].map(m => m[1]);
      assert.equal(new Set(slots).size, slots.length, `repeated name: ${ru}`);
      assert.ok(groups(ru).split(" | ").every(g => g !== "" || !/\[/.test(ru)), `part [ ] without a {name}: ${ru}`);
    }
  }
});

test("No extra strings: every dictionary key exists on the page or in the code", () => {
  const i18n = load();
  const html = read("viewer.html");
  // Some review labels come from the locale or the lower-case version of the saved origin.
  const generated = [...Object.values(require("../app/peaks.js").origins).map(s => s.toLowerCase()),
    ...[1e3,1e6,1e9].map(n => new Intl.NumberFormat("ru-RU", {notation:"compact"}).format(n))];
  const sources = norm(generated.join(" ")) + " " + norm(decode(html.replace(/<[^>]*>/g, " "))) + " " + norm(decode(html)) + " " +
    fs.readdirSync(app).filter(f => f.endsWith(".js") && !f.startsWith("i18n")).map(f => norm(read(f))).join(" ");
  // The code assembles a message from pieces («Черновик » + «этого файла» + « удалён…»): the constant text of a key is checked
  // piece by piece between punctuation marks; a piece must be present as a whole or as two parts, each of which is in the code.
  const present = chunk => sources.includes(chunk) ||
    [...chunk.matchAll(/ /g)].some(m => sources.includes(chunk.slice(0, m.index)) && sources.includes(chunk.slice(m.index + 1)));
  for (const [ru] of i18n.entries()) {
    if (sources.includes(ru)) continue;
    const chunks = ru.split(/\{\w+\}|[[\]]/).flatMap(part => part.split(/[.,;:?·—–()«»]/)).map(c => c.trim()).filter(c => CYR.test(c));
    assert.ok(chunks.every(present), `not on the page or in the code: ${ru} (${chunks.filter(c => !present(c)).join(" | ")})`);
  }
});

test("The static page is translated completely: labels, tooltips, help and explanations (a paragraph as a whole or piece by piece)", t => {
  const i18n = load();
  const {blocks, texts, attrs} = staticStrings();
  const both = s => i18n.lookup(s, "en") != null && i18n.lookup(s, "de") != null;
  // A paragraph is translated as a whole (the key is its HTML) or every text piece between tags is (labels with keys, buttons of the
  // "Calibration" window).
  const blockMissing = blocks.filter(b => !both(b.key) && !b.texts.every(both)).map(b => b.key);
  assert.deepEqual(blockMissing, [], "paragraphs without translation");
  assert.deepEqual(texts.filter(s => !both(s)), [], "text without translation");
  // Example table in the "Paste table" field: its headers must be understood by the table parser; the reverse import is checked too.
  const attrMissing = attrs.filter(s => !both(s));
  assert.deepEqual(attrMissing, [], "tooltips without translation");
  const whole = blocks.filter(b => both(b.key)).length;
  t.diagnostic(`абзацев со строчными тегами ${blocks.length} (целиком переведено ${whole}), кусков текста ${texts.length}, подсказок ${attrs.length}`);
  // Translation of the whole header: version and build fingerprint are variable parts.
  assert.equal(i18n.lookup("LC–MS / SIM · v0.9.0-beta.1 · сборка 10.12.2026 · 48d109", "de"), "LC–MS / SIM · v0.9.0-beta.1 · Build 10.12.2026 · 48d109");
  // Start of step 3: code strings that reach the page as a whole, and the filter counter: the name from the dictionary, the number as is.
  assert.equal(i18n.lookup("Требуют внимания · 5", "en"), "Need attention · 5");
  assert.equal(i18n.lookup("База спорная · 12", "de"), "Strittige Basislinie · 12");
  assert.equal(i18n.lookup("Неизвестно · 3", "en"), null);
  assert.equal(i18n.lookup("Ожидаемый фон", "de"), "Erwarteter Untergrund");
});

test("Translating page nodes and going back to Russian: surrounding spaces, translate=\"no\", scripts, code strings are not overwritten", () => {
  const button = text("\n  Открыть CDF "), zoom = node("button", {title: "Приблизить", "aria-label": "Приблизить"}, text("+"));
  const file = node("code", {translate: "no"}, text("Открыть CDF"));
  const script = node("script", {}, text("const s = \"Открыть CDF\";"));
  const unknown = text("Строка, которой нет в словаре"), build = text("LC–MS / SIM · v0.9.0-beta.1 · сборка 10.12.2026 · 48d109");
  const status = node("p", {title: "Вид списка"}, text("Вид списка"));
  const body = node("body", {}, node("button", {}, button), zoom, file, script, node("span", {}, unknown), node("span", {}, build), status);
  const root = node("html", {lang: "ru"}, body);
  const before = JSON.stringify(root);
  const i18n = load({getElementById: () => null, documentElement: root, body});
  i18n.set("en");
  assert.equal(i18n.lang, "en");
  assert.equal(root.lang, "en");
  assert.equal(button.nodeValue, "\n  Open CDF ");
  assert.equal(zoom.attrs.title, "Zoom in");
  assert.equal(zoom.attrs["aria-label"], "Zoom in");
  assert.equal(file.childNodes[0].nodeValue, "Открыть CDF");
  assert.equal(script.childNodes[0].nodeValue, "const s = \"Открыть CDF\";");
  assert.equal(unknown.nodeValue, "Строка, которой нет в словаре");
  assert.equal(build.nodeValue, "LC–MS / SIM · v0.9.0-beta.1 · build 10.12.2026 · 48d109");
  i18n.set("de");
  assert.equal(button.nodeValue, "\n  CDF öffnen ");
  assert.equal(zoom.attrs.title, "Vergrößern");
  assert.equal(build.nodeValue, "LC–MS / SIM · v0.9.0-beta.1 · Build 10.12.2026 · 48d109");
  i18n.set("ru");
  assert.equal(JSON.stringify({...root, lang: undefined}), JSON.stringify({...JSON.parse(before), lang: undefined}));
  // The code rewrote a string and a tooltip while in German: on a language switch the new string is the source, and the old Russian does not overwrite it.
  i18n.set("de");
  status.childNodes[0].nodeValue = "Таблица";
  status.attrs.title = "Отмена";
  i18n.set("en");
  assert.equal(status.childNodes[0].nodeValue, "Table");
  assert.equal(status.attrs.title, "Cancel");
  i18n.set("ru");
  assert.equal(status.childNodes[0].nodeValue, "Таблица");
  assert.equal(status.attrs.title, "Отмена");
  assert.equal(i18n.t("Отмена"), "Отмена");
  i18n.set("en");
  assert.equal(i18n.t("Отмена"), "Cancel");
  assert.equal(i18n.t("Нет в словаре: {n}", {n: 3}), "Нет в словаре: 3");
  i18n.set("xx");
  assert.equal(i18n.lang, "ru");
});

const blocked = {getItem() { throw Error("blocked"); }, setItem() { throw Error("blocked"); }};
for (const [label, navigator, saved, expected] of [
  ["English", {languages: ["en-GB"]}, null, "en"],
  ["German", {languages: ["de-DE"]}, null, "de"],
  ["Russian", {language: "ru-RU"}, null, "ru"],
  ["unsupported", {languages: ["fr-FR"]}, null, "en"],
  ["no navigator", undefined, null, "en"],
  ["saved choice", {language: "en-GB"}, "de", "de"],
  ["invalid saved value", {language: "de-DE"}, "xx", "de"],
  ["blocked storage", {language: "de-DE"}, blocked, "de"],
  ["first supported", {languages: ["pl-PL", "DE-at", "ru-RU"]}, null, "de"],
  ["empty list", {languages: [], language: "ru-RU"}, null, "ru"]
]) {
  test("Page language: " + label, async () => {
    const storage = saved === blocked ? blocked : {
      getItem: key => key === "chromatolab-lang" ? saved : null, setItem() {}, removeItem() {}
    };
    const page = await openPage({navigator, storage});
    assert.equal(page.js("I18n.lang"), expected);
    assert.equal(typeof page.el("uiLang").onchange, "function");
    assert.equal(page.el("uiLang").value, expected);
  });
}

// Message templates: optional parts, lists, nested translation, numbers in English.
test("Message templates: optional parts [ … ], lists, nested strings, numbers with a decimal point in English", () => {
  const i18n = load();
  const en = s => i18n.lookup(s, "en"), de = s => i18n.lookup(s, "de");
  // An optional part stays in the translation only if it is present in the string.
  assert.equal(en("Первый центр задан по вершине 12,35 мин. Проверьте цвет окон на графике."),
    "The first center is set at the apex at 12.35 min. Check the window colors on the chart.");
  assert.equal(de("Первый центр задан по вершине 12,35 мин со сдвигом окна на 4,5 с в сторону хвоста пика. Проверьте цвет окон на графике."),
    "Das erste Zentrum liegt am Scheitel bei 12,35 min, das Fenster ist um 4,5 s zum Peak-Tailing verschoben. Prüfen Sie die Farbe der Fenster im Diagramm.");
  // Nested optional parts and a nested sentence ({warn} is its own dictionary string).
  const body = "Границы уточнены по уверенному предложению в 20 окнах, в 3 окнах со слабым сигналом или без пика границы сужены " +
    "по образцу серии (в 1 из них край перенесён с соседнего пика в долину или на фон перед ним). Окон, требующих внимания, нет. " +
    "Все окна — «Черновик» до вашей проверки. «Отменить» вернёт всё одним действием.";
  assert.equal(en("Автообработка: окон 23 на каналах 150, 180,5. " + body),
    "Automatic processing: 23 windows on channels 150, 180.5. Limits refined by a confident suggestion in 20 windows, in 3 windows with a " +
    "weak signal or no peak the limits were narrowed to the series pattern (in 1 of them the edge was moved off the neighboring peak into " +
    "the valley or onto the background before it). No windows need attention. All windows are “Draft” until you check them. “Undo” reverts everything in one step.");
  // A list where each item is its own dictionary string; "file — message" line by line; a string of numbers only.
  assert.equal(en("150 (+12 с), 186 (−31 с)"), "150 (+12 s), 186 (−31 s)");
  assert.equal(de("Добавлено серий: 0. Уже открыто: 1.\nплохой.cdf — Нужны единицы массы m/z."),
    "Hinzugefügte Serien: 0. Bereits geöffnet: 1.\nплохой.cdf — Masseneinheiten m/z sind erforderlich.");
  assert.equal(en("1 234,5"), "1,234.5");
  assert.equal(de("1 234,5"), null);
  assert.equal(en("12,3 мин · 1 234 / 5 678 cps"), "12.3 min · 1,234 / 5,678 cps");
  // A file name with a comma is not a number and stays as is.
  assert.equal(en("Чтение S-1,2.CDF…"), "Reading S-1,2.CDF…");
  // An unknown part of a list does not translate the list piecewise (a template or nothing).
  assert.equal(en("Фон, неизвестное слово"), null);
  // A general template does not take a fragment of someone else's sentence or a long text (otherwise, with English saved, the page walk
  // would translate the script text «{n} из {total}» and break opening the page: scripts are skipped, and a general template
  // works only for short parts that translate on their own).
  assert.equal(en("Отмечено 3 из 5"), null);
  assert.equal(en("x".repeat(200) + " 3 из 5"), null);
  assert.equal(en("3 из 5"), "3 of 5");
});

// Messages written by the main-window code on the example: translation without Russian (except file names) and without a decimal
// comma in English. A message without translation here is a string missing from the dictionary.
test("Main-window messages on the example: opening, series, automatic processing, peak search, errors are translated completely", async () => {
  const page = await openPage({files: [examplePath], autoOpen: true, level: true});
  const {el, js} = page;
  const texts = [];
  const take = (...ids) => { for (const id of ids) if (el(id).textContent) texts.push([id, el(id).textContent]); };
  take("autoInfo", "batchInfo", "notice", "fitInfo", "meta", "legendNumbers", "hint", "total", "areaHeader", "importStatus");
  js("el('shifts').value='абв';previewBatch()"); take("batchInfo");
  js("el('shifts').value='999: 5';previewBatch()"); take("batchInfo");
  js("el('shifts').value='';el('omit').value='';previewBatch()"); take("batchInfo");
  js("el('singleSnr').value='1';findSinglePeaks()"); take("singleInfo");
  js("el('singleScope').value='all';el('singleSnr').value='10';el('singleShare').value='5';el('singleMax').value='3';findSinglePeaks()"); take("singleInfo");
  js("el('singleSnr').value='1000';findSinglePeaks()"); take("singleInfo");
  js("el('period').value='';el('pickSpan').click()"); take("hint", "autoInfo");
  js("selected=peaks[0].id;render()"); take("baseInfo", "levelInfo", "levelLabel", "areaUnit");
  js("el('baseMode').value='line';el('baseMode').onchange({target:el('baseMode')})"); take("notice");
  await el("cdfFiles").onchange({target: {files: [new File([Buffer.from("not a cdf at all, just text")], "плохой.cdf")], value: ""}});
  take("importStatus");
  const label = js("peaks.find(p=>p.label.startsWith('Пик'))?.label ?? ''");
  if (label) texts.push(["label", label]);
  assert.ok(texts.length >= 20, String(texts.length));
  for (const [lang, comma] of [["en", true], ["de", false]]) {
    for (const [id, ru] of texts) {
      const tr = i18nOf(page).lookup(ru, lang) ?? ru;
      assert.ok(!CYR.test(tr.replace(/плохой\.cdf/g, "")), `${lang}, ${id}: ${ru} → ${tr}`);
      if (comma) assert.ok(!/\d,(?!\d{3}(?!\d))\d/.test(tr), `${lang}, ${id}, decimal comma: ${tr}`);
    }
  }
  // Confirmation dialogs go through I18n.t: in English the text is English.
  js("I18n.set('en')");
  assert.equal(js("I18n.t('Удалить выбранный пик № {id}?',{id:5})"), "Delete the selected peak no. 5?");
  js("I18n.set('ru')");
});
const i18nOf = page => page.js("I18n");

