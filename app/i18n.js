"use strict";
// Interface translation RU → EN, DE.
// The source text of the page and code is Russian. The dictionary (i18n_text.js) maps a Russian string to English and German:
// the key is the string with whitespace collapsed to one space; {name} in a key is a variable part (number, date, build fingerprint) that
// is carried into the translation as is. A Russian string without a translation stays Russian: the interface does not break, it is only mixed.
// Translating the page: walk the document nodes, text and the attributes title, placeholder, aria-label. The source string
// is remembered on the node, so one can go back to Russian or switch to another language; if the page code has since rewritten
// the node, it is left alone (a translation never overwrites a new value). Elements with translate="no" (file names, the language
// switch) and their descendants are not translated. In a non-Russian language, new nodes created by the code are translated with the same
// dictionary (MutationObserver): a string that matches a key is translated wherever the code inserted it.
// A paragraph with inline markup (b, kbd, code, sup… without id) is translated as a whole if the dictionary has a key for all of its
// HTML (as innerHTML, whitespace collapsed); otherwise piece by piece between the tags, so that the grammar
// of the translation does not depend on where the tags sit in the Russian sentence. The translation of such a key contains the same tags.
// Translated are the labels of the static page (buttons, fields, lists, headings), tooltips, the "How to use"
// help, long explanations and the main-window strings assembled by the code. The code writes Russian as
// before and translation happens at the page level, so computation does not depend on translation and switching language works for everything:
//   • template: {name} is a variable part (non-empty); [ … ] is an optional part: it stays in the translation only if
//     its {names} were found in the string. A variable part with Cyrillic is itself translated by the dictionary (baseline name, reason,
//     nested sentence); without Cyrillic it is carried over as is;
//   • a list (lines, "; ", ", ") is translated item by item if every item with Cyrillic translates; "file — message"
//     part by part;
//   • numbers: English uses a decimal point and a comma between thousands (12,5 → 12.5; 1 981 → 1,981) for a string made only of
//     numbers and for a numeric variable part; German uses the same notation as Russian;
//   • strings outside the page (confirmation dialogs, labels that become data) use I18n.t(ru, params): substitution
//     of values and translation with the same dictionary.
const I18n = (() => {
  const LANGS = ["ru", "en", "de"], STORE = "chromatolab-lang", ATTRS = ["title", "placeholder", "aria-label", "aria-valuetext"];
  const CYR = /[А-Яа-яЁё]/;
  // A number in Russian notation (comma as decimal sign, space between thousands) and in English notation.
  const NUMERIC = /^[\s\d,.:+\-−–×/%()]*\d[\s\d,.:+\-−–×/%()]*$/;
  // A number with a unit at the end («1 234 / 5 678 cps») is still a number; a file name («S-1,2.CDF») is not.
  const numeric = s => NUMERIC.test(s) || NUMERIC.test(s.replace(/\s+[^\s\d]+$/, ""));
  const enNumber = s => s.replace(/(\d),(?=\d)/g, "$1.").replace(/(\d)[ \u00a0\u202f](?=\d{3}(?!\d))/g, "$1,");
  const TOKEN = /(\{\w+\}|\[|\])/, SLOT = /^\{(\w+)\}$/;
  const exact = new Map(), patterns = [];
  const norm = s => String(s).replace(/\s+/g, " ").trim();
  let lang = "ru", observer = null;

  function add(dict) {
    for (const [ru, tr] of Object.entries(dict)) {
      const key = norm(ru);
      if (!/\{\w+\}/.test(key)) { exact.set(key, tr); continue; }
      const names = [], tokens = key.split(TOKEN).filter(Boolean);
      const source = tokens.map(part => {
        const name = part.match(SLOT)?.[1];
        if (name) { names.push(name); return "(.+?)"; }
        if (part === "[") return "(?:";
        if (part === "]") return ")?";
        return part.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      }).join("");
      const literal = part => part !== undefined && !TOKEN.test(part);
      // head/tail is the fixed text at the start and end, for quick rejection; weight is the length of the fixed text: templates
      // are tried from the most specific to the most general («{name} · {n}» last).
      patterns.push({key, re: new RegExp("^" + source + "$"), names, tr,
        head: literal(tokens[0]) ? tokens[0] : "", tail: tokens.length > 1 && literal(tokens.at(-1)) ? tokens.at(-1) : "",
        weight: tokens.filter(literal).join("").length});
    }
    patterns.sort((a, b) => b.weight - a.weight);
  }

  // Substituting values into a translation: a group [ … ] stays if all its {names} were found (values[j] !== undefined).
  function fill(template, names, values) {
    let s = template.replace(/\{(\w+)\}/g, (m, name) => "\uE000" + names.indexOf(name) + "\uE001");
    for (let m; (m = s.match(/\[([^[\]]*)\]/));) {
      const keep = [...m[1].matchAll(/\uE000(-?\d+)\uE001/g)].every(x => values[+x[1]] !== undefined);
      s = s.slice(0, m.index) + (keep ? m[1] : "") + s.slice(m.index + m[0].length);
    }
    return s.replace(/\uE000(-?\d+)\uE001/g, (m, j) => values[+j] ?? "");
  }

  // Part of a string: surrounding spaces are kept; without Cyrillic it stays as is (in English a number gets a decimal point).
  function piece(value, to, depth) {
    const core = value.trim();
    if (!CYR.test(core)) return to === "en" && numeric(core) ? value.replace(core, enNumber(core)) : value;
    const tr = translate(core, to, depth);
    return tr == null ? null : value.match(/^\s*/)[0] + tr + value.match(/\s*$/)[0];
  }

  // Translate the string text into language to (null if there is no translation or the language is Russian): whole string from the dictionary; a list if
  // every item with Cyrillic translates; a template; "name — message" part by part. A string without Cyrillic: numbers only.
  function translate(text, to, depth = 0) {
    const i = LANGS.indexOf(to) - 1, raw = String(text).trim(), key = norm(raw);
    if (i < 0 || !key) return null;
    if (!CYR.test(key)) return to === "en" && numeric(key) && enNumber(key) !== key ? enNumber(key) : null;
    const hit = exact.get(key);
    if (hit) return hit[i];
    if (depth > 5) return null;
    for (const sep of ["\n", " · ", "; ", ", "]) {
      if (!raw.includes(sep)) continue;
      const items = raw.split(sep).map(item => piece(item, to, depth + 1));
      if (items.every(item => item != null)) return items.join(sep);
    }
    if (key.length > 5000) return null;
    for (const p of patterns) {
      if (!key.startsWith(p.head) || !key.endsWith(p.tail)) continue;
      const m = key.match(p.re);
      if (!m) continue;
      const found = m.slice(1), values = found.map(v => v === undefined ? undefined : piece(v, to, depth + 1));
      // A general template («{name} · {n}», «{n} из {total}») is used only if its variable parts are short and
      // translate on their own: otherwise it would translate a fragment of someone else's sentence.
      if (p.weight < 16 && found.some((v, j) => v !== undefined && (v.length > 120 || values[j] == null))) continue;
      return fill(p.tr[i], p.names, values.map((v, j) => v ?? found[j]));
    }
    // Review notes combine several independent diagnostics in one paragraph.
    if (depth < 3 && raw.includes(". ")) {
      const parts=raw.split(/(?<=\.) (?=[А-ЯЁA-Z])/);
      if(parts.length>1){
        const translated=parts.map(part=>piece(part,to,depth+1));
        if(translated.some((t,j)=>t!=null && t!==parts[j]))return translated.map((t,j)=>t??parts[j]).join(" ");
      }
    }
    const dash = raw.indexOf(" — ");
    if (dash > 0) {
      const left = raw.slice(0, dash), right = raw.slice(dash + 3);
      const a = piece(left, to, depth + 1), b = piece(right, to, depth + 1);
      if ((CYR.test(left) && a != null) || (CYR.test(right) && b != null)) return (a ?? left) + " — " + (b ?? right);
    }
    return null;
  }
  // Compose diagnostics from the same exact entries, longest literal first.
  // Never publish a partial match for an unknown sentence.
  let parts;
  const fragments = new Map();
  const changes = new Set();
  function lookup(text, to, data=[]) {
    if(!data.length || to==="ru") return composed(text,to);
    // Keep literal data out of both dictionary matching and number conversion.
    const values=[], token="\uE201";
    let masked=String(text);
    if(masked.includes(token))return null;
    for(const value of data){
      if(!value || !masked.includes(value))continue;
      masked=masked.replaceAll(value,()=>token+values.push(value)+token);
    }
    const result=composed(masked,to);
    return result?.replace(/\uE201(\d+)\uE201/g,(_,n)=>values[n-1])??null;
  }
  function composed(text, to) {
    const raw=String(text).trim(), first=translate(raw,to);
    if(to==="ru" || !CYR.test(first ?? raw) || raw.length>10000) return first;
    if(!parts) {
      for(const [key,pair] of exact) {
        if(!CYR.test(key)||key==="из"||key.includes("<")) continue;
        const clean=s=>s.replace(/^[.,;:]\s+/,"");
        const short=clean(key);
        if(!fragments.has(short)||short===key) fragments.set(short,pair.map(clean));
      }
      const literals=[...fragments.keys()].sort((a,b)=>b.length-a.length);
      parts=new RegExp("(?<![А-Яа-яЁё])(?:"+literals.map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|")+")(?![А-Яа-яЁё])","g");
    }
    const idx=to==="en"?0:1;
    for(const src of new Set([first,raw])) {
      if(!src) continue;
      const result=src.split("\n").map(line=>line.replace(/[ \u00a0\u202f]+/g," ").replace(parts,k=>fragments.get(k)[idx])).join("\n");
      if(!CYR.test(result)) return to==="en"?enNumber(result):result;
    }
    return first;
  }
  const unitKeys=["мкМ","нМ","мМ","мг/л","мкг/мл","нг/мл","ед."];
  function canonical(s) {return unitKeys.find(k=>exact.get(k)?.includes(s))??s}
  function customUnit(s) {
    return s && !unitKeys.includes(canonical(s)) && /[А-яЁё]|\d,\d/.test(s) ? s : null;
  }
  function unit(s) {const k=canonical(s);return unitKeys.includes(k)?t(k):s}
  function cell(s) {return typeof s==="string" ? t(s) : s}
  function onChange(fn) {changes.add(fn);fn()}


  // String outside the page: t("Удалить пик № {n}?", {n: 5}) substitutes values and translates with the dictionary (as on the page).
  function t(ru, params = {}) {
    const s = String(ru).replace(/\{(\w+)\}/g, (m, name) => name in params ? String(params[name]) : m);
    const tr = lookup(s, lang);
    return tr == null ? s : s.match(/^\s*/)[0] + tr + s.match(/\s*$/)[0];
  }

  const shownText = new WeakMap(), shownAttr = new WeakMap(), shownHtml = new WeakMap();
  // Text of scripts, styles and input fields, and everything inside translate="no", is not translated. Walking from the root handles this itself;
  // for nodes added by the code or by the page parser (MutationObserver) the ancestors are checked.
  const SKIP = new Set(["SCRIPT", "STYLE", "TEXTAREA"]);
  function outside(node) {
    for (let n = node.nodeType === 1 ? node : node.parentNode; n && n.nodeType === 1; n = n.parentNode)
      if (SKIP.has(tagOf(n)) || n.getAttribute("translate") === "no") return true;
    return false;
  }
  const INLINE = new Set(["B", "I", "EM", "STRONG", "KBD", "CODE", "SUP", "SUB", "BR", "SMALL", "SPAN", "A", "Q", "ABBR", "MARK", "U", "S", "VAR", "SAMP"]);
  const tagOf = el => String(el.tagName).toUpperCase();
  // Paragraph: it has child elements and all descendants are inline tags without id (the code does not refer to them).
  function paragraph(el) {
    let kids = 0;
    const inline = node => Array.from(node.childNodes).every(c => c.nodeType !== 1 ||
      (kids++, INLINE.has(tagOf(c)) && !c.getAttribute("id") && inline(c)));
    return inline(el) && kids > 0;
  }
  // Whole paragraph: true means it was translated or restored to Russian as a whole, so do not continue piece by piece.
  function block(el, to) {
    const now = el.innerHTML, record = shownHtml.get(el);
    const ru = record && now === record.shown ? record.ru : now;
    shownHtml.delete(el);
    const i = LANGS.indexOf(to) - 1, tr = i >= 0 && CYR.test(ru) ? exact.get(norm(ru))?.[i] ?? null : null;
    if (tr == null) {
      if (ru === now) return false;
      el.innerHTML = ru;
      return true;
    }
    el.innerHTML = tr;
    shownHtml.set(el, {ru, shown: el.innerHTML});
    return true;
  }
  // One string of a node: the original Russian (ru) and the displayed one (shown); if the code has since rewritten the node, the new
  // string is taken as the original.
  const literalData=new WeakMap();
  function protect(node,...data){literalData.set(node,data);return node}
  function swap(record, now, to, node) {
    const ru = record && now === record.shown ? record.ru : now;
    const tr = lookup(ru, to,literalData.get(node));
    const shown = tr == null ? ru : ru.match(/^\s*/)[0] + tr + ru.match(/\s*$/)[0];
    return {ru, shown};
  }
  function text(node, to) {
    const now = node.nodeValue, next = swap(shownText.get(node), now, to,node.parentNode);
    if (next.shown !== now) node.nodeValue = next.shown;
    if (next.shown === next.ru) shownText.delete(node); else shownText.set(node, next);
  }
  function attrs(el, to) {
    for (const name of ATTRS) {
      const now = el.getAttribute(name);
      if (now == null) continue;
      const map = shownAttr.get(el) ?? {}, next = swap(map[name], now, to,el);
      if (next.shown !== now) el.setAttribute(name, next.shown);
      if (next.shown === next.ru) delete map[name]; else map[name] = next;
      shownAttr.set(el, map);
    }
  }
  function apply(node, to = lang) {
    if (node.nodeType === 3) { text(node, to); return; }
    if (node.nodeType !== 1) return;
    const tag = tagOf(node);
    if (tag === "SCRIPT" || tag === "STYLE" || node.getAttribute("translate") === "no") return;
    attrs(node, to);
    if (tag === "TEXTAREA") return;   // field text is user data
    if (paragraph(node) && block(node, to)) return;
    for (const child of Array.from(node.childNodes)) apply(child, to);
  }

  function watch(on) {
    if (typeof MutationObserver === "undefined" || !document.body) return;
    if (!on) { observer?.disconnect(); observer = null; return; }
    if (observer) return;
    observer = new MutationObserver(records => {
      for (const r of records) {
        if (r.type === "childList") r.addedNodes.forEach(node => { if (!outside(node)) apply(node); });
        else if (!outside(r.target)) apply(r.target);
      }
    });
    observer.observe(document.body, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS});
  }

  function set(to) {
    if (!LANGS.includes(to)) to = "ru";
    const from = lang;
    lang = to;
    try { localStorage.setItem(STORE, to); } catch (error) { /* storage blocked: the language lasts only until the page is closed */ }
    const picker = document.getElementById("uiLang"), note = document.getElementById("langNote");
    if (picker) picker.value = to;
    if (note) note.hidden = to === "ru";   // English and German are still incomplete; this is shown in the header
    if (from === to && to === "ru") return;
    for(const fn of changes) fn();
    watch(false);
    const root = document.documentElement;
    if (!root) return;
    root.lang = to;
    apply(root, to);
    watch(to !== "ru");
  }

  function start() {
    let saved = null;
    try { saved = localStorage.getItem(STORE); } catch (error) { saved = null; }
    const picker = document.getElementById("uiLang");
    if (picker) picker.onchange = () => set(picker.value);
    const nav = typeof navigator === "undefined" ? {} : navigator;
    const preferred = (nav.languages?.length ? nav.languages : [nav.language])
      .map(code => String(code).toLowerCase().split("-")[0])
      .find(code => LANGS.includes(code));
    set(LANGS.includes(saved) ? saved : (preferred || "en"));
  }

  return {add, lookup, t, protect, cell, unit, customUnit, canonical, onChange, apply, set, start, norm, get lang() { return lang; }, get size() { return exact.size + patterns.length; },
    entries: () => [...exact.entries(), ...patterns.map(p => [p.key, p.tr])]};
})();
