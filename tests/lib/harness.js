"use strict";
// Shared page stub for the JS tests. The built page ChromatoLab.html (its location is in lib/paths.js) runs in node:vm with a simple DOM: elements by id from the HTML,
// without layout or browser events. Rebuild the page (chromatolab.py) before the tests.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const paths = require("./paths.js");
const {root, examplePath} = paths;   // the example is the synthetic series from example_series.py
// CHROMATOLAB_PAGE: another build of the page (e.g. one from before an edit, for comparison).
const pagePath = process.env.CHROMATOLAB_PAGE || paths.pagePath;

class Element {
  constructor(tag) {
    this.tag = tag; this.children = []; this.dataset = {}; this.attributes = {}; this.style = {}; this.value = ""; this.textContent = "";
    this.clientWidth = 1000; this.clientHeight = 450; this.viewBox = {baseVal: {width: 1000, height: 450}};
  }
  get valueAsNumber() { return this.value === "" ? NaN : Number(this.value); }
  add(option) { if (!this.children.length) this.value = option.value; this.append(option); }
  append(item) { this.children.push(item); }
  insertCell() { const cell = new Element("td"); this.append(cell); return cell; }
  replaceChildren() { this.children = []; }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  setPointerCapture() {}
  getBoundingClientRect() { return {width: 1000, height: 450, left: 0, top: 0, bottom: 450}; }
  click() { this.onclick?.(); }
  remove() {}
}

const fileOf = file => typeof file === "string" ? new File([fs.readFileSync(file)], path.basename(file)) : file;

// options: files are paths or File objects to open (none by default); autoOpen is the "Process the file
// automatically on opening" checkbox (unchecked by default in the stub, no localStorage); level is the "background level" baseline, as on
// the page by default (otherwise the stub uses a straight line through the limits); storage is a localStorage object.
async function openPage(options = {}) {
  const page = fs.readFileSync(pagePath, "utf8");
  const ids = new Map(Array.from(page.matchAll(/\bid="([^"]+)"/g), m => [m[1], new Element(m[1])]));
  const el = id => { assert.ok(ids.has(id), id); return ids.get(id); };
  const scripts = [...page.matchAll(/<script(?: [^>]*)?>([\s\S]*?)<\/script>/g)].map(m => m[1]);
  el("data").textContent = scripts[0];
  const handlers = {}, state = {blob: null, confirm: true, asked: 0, timers: []};
  const document = {getElementById: el, createElement: t => new Element(t), createElementNS: (_, t) => new Element(t),
    body: Object.assign(new Element("body"), {classList: {add() {}, remove() {}}})};
  const context = vm.createContext({document, window: {addEventListener(k, fn) { handlers[k] = fn; }},
    TextDecoder, crypto: require("node:crypto").webcrypto, ResizeObserver: class { observe() {} }, Intl,
    Option: class { constructor(text, value) { this.textContent = text; this.value = value; } },
    confirm: () => { state.asked++; return state.confirm; },
    Blob, URL: {createObjectURL(b) { state.blob = b; return "blob:test"; }}, setTimeout(fn) { state.timers.push(fn); }, clearTimeout() {},
    // Existing UI tests assert Russian labels. Pass navigator: undefined to simulate an absent browser API.
    ...(Object.hasOwn(options, "navigator") ? (options.navigator ? {navigator: options.navigator} : {}) : {navigator: {language: "ru-RU"}}),
    ...(options.storage ? {localStorage: options.storage} : {})});
  if (options.level) el("baseMode").value = "level";
  scripts.slice(1).forEach(s => vm.runInContext(s, context));
  if (options.autoOpen) el("autoOpen").checked = true;
  const files = (options.files ?? []).map(fileOf);
  if (files.length) await el("cdfFiles").onchange({target: {files, value: ""}});
  return {el, handlers, state, context, js: code => vm.runInContext(code, context)};
}

module.exports = {Element, openPage, root, pagePath, examplePath, fileOf};
