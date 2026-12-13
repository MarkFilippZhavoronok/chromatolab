"use strict";
// Tables for calibration input. No DOM: clipboard text and
// .xlsx/.csv/.txt files become a grid of rows grid[row][column]. The .xlsx reader is built in, without libraries or network:
// the file is a ZIP, parts are deflate-compressed (unpacked with the browser's built-in DecompressionStream), cells are XML.
// Formulas are not evaluated: the value saved by Excel when writing the file is used. Old binary .xls is not read.
const TableTools = (() => {
  // Number from a cell: comma or point as decimal separator, spaces as thousands separators,
  // exponent («1,5E+06») and fraction («2/25», «1/100»). Otherwise NaN.
  function number(value) {
    if (typeof value === "number") return value;
    let s = String(value ?? "").replace(/[\s   ']/g, "").replace(/^=/, "").replace(/[−–]/g, "-");
    if (!s) return NaN;
    const fraction = s.match(/^([^/]+)\/([^/]+)$/);
    if (fraction) { const a = number(fraction[1]), b = number(fraction[2]); return b ? a / b : NaN; }
    if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replace(/\./g, "").replace(",", ".") : s.replace(/,/g, "");
    else s = s.replace(",", ".");
    return /^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(s) ? Number(s) : NaN;
  }

  // Table text: from Excel it comes tab-separated; CSV uses «;» or «,»; otherwise columns are separated by spaces.
  function fromText(text) {
    const lines = String(text ?? "").replace(/^﻿/, "").split(/\r\n|\r|\n/);
    while (lines.length && !lines.at(-1).trim()) lines.pop();
    const sample = lines.slice(0, 50).join("\n");
    const sep = sample.includes("\t") ? "\t" : sample.includes(";") ? ";" : /"[^"]*"\s*,/.test(sample) ? "," : null;
    const wide = /\S\s{2,}\S/.test(sample);
    return lines.map(line => sep ? splitQuoted(line, sep) : line.trim().split(wide ? /\s{2,}/ : /\s+/).filter(Boolean))
      .map(row => row.map(cell => cell.trim()));
  }
  function splitQuoted(line, sep) {
    const cells = [];
    let cell = "", quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') { cell += '"'; i++; }
        else if (ch === '"') quoted = false;
        else cell += ch;
      } else if (ch === '"' && !cell.trim()) quoted = true;
      else if (ch === sep) { cells.push(cell); cell = ""; }
      else cell += ch;
    }
    cells.push(cell);
    return cells;
  }

  // --- .xlsx ---
  const u16 = (b, i) => b[i] | b[i + 1] << 8, u32 = (b, i) => (b[i] | b[i + 1] << 8 | b[i + 2] << 16 | b[i + 3] << 24) >>> 0;
  async function inflate(data) {
    if (typeof DecompressionStream === "undefined") throw new Error("Этот браузер не умеет распаковывать .xlsx. Скопируйте ячейки из Excel и вставьте их в поле.");
    const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }
  // ZIP contents: name → function returning the bytes of the part.
  function zipEntries(bytes) {
    let end = -1;
    for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) if (u32(bytes, i) === 0x06054b50) { end = i; break; }
    if (end < 0) throw new Error("Файл не похож на .xlsx (нет оглавления ZIP). Старый формат .xls не читается — сохраните книгу как .xlsx или скопируйте ячейки.");
    const count = u16(bytes, end + 10), entries = new Map(), decoder = new TextDecoder();
    let at = u32(bytes, end + 16);
    for (let k = 0; k < count && u32(bytes, at) === 0x02014b50; k++) {
      const method = u16(bytes, at + 10), size = u32(bytes, at + 20), nameLength = u16(bytes, at + 28);
      const skip = nameLength + u16(bytes, at + 30) + u16(bytes, at + 32), local = u32(bytes, at + 42);
      const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
      entries.set(name, async () => {
        const start = local + 30 + u16(bytes, local + 26) + u16(bytes, local + 28), data = bytes.subarray(start, start + size);
        if (method === 0) return data;
        if (method === 8) return inflate(data);
        throw new Error("Неизвестный способ сжатия в .xlsx (" + method + ").");
      });
      at += 46 + skip;
    }
    return entries;
  }
  const entity = s => s.replace(/&(#x[0-9a-f]+|#\d+|lt|gt|amp|quot|apos);/gi, (_, e) =>
    e[0] === "#" ? String.fromCodePoint(e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) :
    ({lt: "<", gt: ">", amp: "&", quot: '"', apos: "'"})[e.toLowerCase()]);
  const texts = xml => [...xml.matchAll(/<(?:\w+:)?t(?:\s[^>]*)?>([\s\S]*?)<\/(?:\w+:)?t>|<(?:\w+:)?t(?:\s[^>]*)?\/>/g)].map(m => entity(m[1] ?? "")).join("");
  const attribute = (tag, name) => { const m = tag.match(new RegExp("\\s" + name + "=\"([^\"]*)\"")); return m ? entity(m[1]) : null; };
  function column(ref) {
    let n = 0;
    for (const ch of ref.replace(/\d+$/, "")) n = n * 26 + ch.charCodeAt(0) - 64;
    return n - 1;
  }
  function sheetGrid(xml, shared) {
    const grid = [];
    for (const row of xml.matchAll(/<(?:\w+:)?row\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?row>)/g)) {
      const r = Number(attribute(row[1], "r")) - 1;
      if (!(r >= 0) || !row[2]) continue;
      const cells = [];
      for (const c of row[2].matchAll(/<(?:\w+:)?c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/(?:\w+:)?c>)/g)) {
        const ref = attribute(c[1], "r"), type = attribute(c[1], "t"), body = c[2] ?? "";
        const v = body.match(/<(?:\w+:)?v>([\s\S]*?)<\/(?:\w+:)?v>/)?.[1];
        let value = "";
        if (type === "s") value = shared[Number(v)] ?? "";
        else if (type === "inlineStr") value = texts(body);
        else if (type === "b") value = v === "1" ? "ИСТИНА" : "ЛОЖЬ";
        else if (type === "str" || type === "e") value = v === undefined ? "" : entity(v);
        // Excel stores a number as a double («6.0380000000000003»): the shortest notation of the same number is shown.
        else if (v !== undefined) value = Number.isFinite(Number(v)) ? String(Number(v)) : entity(v);
        if (ref) cells[column(ref)] = value; else cells.push(value);
      }
      grid[r] = Array.from(cells, v => v ?? "");
    }
    return Array.from(grid, row => row ?? []);
  }
  // Sheets of the workbook in order: [{name, grid}].
  async function fromXlsx(buffer) {
    const entries = zipEntries(new Uint8Array(buffer)), decoder = new TextDecoder();
    const read = async name => { const get = entries.get(name); return get ? decoder.decode(await get()) : null; };
    const book = await read("xl/workbook.xml");
    if (!book) throw new Error("В файле нет книги Excel (xl/workbook.xml).");
    const rels = await read("xl/_rels/workbook.xml.rels") ?? "", targets = new Map();
    for (const m of rels.matchAll(/<Relationship\b[^>]*>/g)) targets.set(attribute(m[0], "Id"), attribute(m[0], "Target"));
    const sharedXml = await read("xl/sharedStrings.xml") ?? "";
    const shared = [...sharedXml.matchAll(/<(?:\w+:)?si>([\s\S]*?)<\/(?:\w+:)?si>/g)].map(m => texts(m[1].replace(/<(?:\w+:)?rPh\b[\s\S]*?<\/(?:\w+:)?rPh>/g, "")));
    const sheets = [];
    for (const m of book.matchAll(/<(?:\w+:)?sheet\b[^>]*>/g)) {
      const target = targets.get(attribute(m[0], "r:id"));
      if (!target) continue;
      const path = target.startsWith("/") ? target.slice(1) : "xl/" + target.replace(/^\.\//, "");
      const xml = await read(path);
      if (xml !== null) sheets.push({name: attribute(m[0], "name") ?? "Лист " + (sheets.length + 1), grid: sheetGrid(xml, shared)});
    }
    if (!sheets.length) throw new Error("В книге не найдено листов.");
    return sheets;
  }
  // Grid back to tab-separated text (for the input field and the clipboard).
  const toText = grid => grid.map(row => row.map(cell => String(cell ?? "")).join("\t")).join("\n");

  return {number, fromText, fromXlsx, toText, zipEntries};
})();
if (typeof module !== "undefined" && module.exports) module.exports = TableTools;
