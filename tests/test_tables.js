"use strict";
// Calibration input: tables (TableTools, app/tables.js), model fitting and table recognition (ConcTools).
// The .xlsx workbook is assembled right here (ZIP with deflate compression). Compounds and constants are made up.
const assert = require("node:assert/strict");
const test = require("node:test");
const zlib = require("node:zlib");
const fs = require("node:fs");
const path = require("node:path");
const T = require("../app/tables.js");
const C = require("../app/concentrations.js");
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

// Minimal ZIP: local headers, central directory, end of central directory. CRC is not checked by the reader, hence 0.
function zip(files) {
  const parts = [], central = [];
  let offset = 0;
  for (const [name, text, deflate] of files) {
    const raw = Buffer.from(text, "utf8"), data = deflate ? zlib.deflateRawSync(raw) : raw, nameBytes = Buffer.from(name, "utf8");
    const local = Buffer.alloc(30); local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(deflate ? 8 : 0, 8);
    local.writeUInt32LE(data.length, 18); local.writeUInt32LE(raw.length, 22); local.writeUInt16LE(nameBytes.length, 26);
    const entry = Buffer.alloc(46); entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(deflate ? 8 : 0, 10);
    entry.writeUInt32LE(data.length, 20); entry.writeUInt32LE(raw.length, 24); entry.writeUInt16LE(nameBytes.length, 28); entry.writeUInt32LE(offset, 42);
    parts.push(local, nameBytes, data); central.push(entry, nameBytes);
    offset += 30 + nameBytes.length + data.length;
  }
  const dir = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, dir, end]);
}
const book = () => zip([
  ["xl/workbook.xml", '<workbook xmlns:r="r"><sheets><sheet name="Пусто" sheetId="1" r:id="rId1"/><sheet name="Grad &amp; MS" sheetId="2" r:id="rId2"/></sheets></workbook>', true],
  ["xl/_rels/workbook.xml.rels", '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Target="/xl/worksheets/sheet2.xml"/></Relationships>', false],
  ["xl/sharedStrings.xml", '<sst><si><t>Caffeine</t></si><si><t xml:space="preserve">195+ </t></si><si><r><t>C, </t></r><r><t>nM</t></r></si><si><t>t</t></si><si><t>Area</t></si><si><t>Theophylline</t></si><si><t>181+</t></si></sst>', true],
  ["xl/worksheets/sheet1.xml", "<worksheet><sheetData/></worksheet>", true],
  ["xl/worksheets/sheet2.xml", "<worksheet><sheetData>" +
    '<row r="1"><c r="C1" t="s"><v>0</v></c><c r="D1" t="s"><v>1</v></c><c r="E1" t="s"><v>5</v></c><c r="F1" t="s"><v>6</v></c></row>' +
    '<row r="2"><c r="B2" t="s"><v>2</v></c><c r="C2" t="s"><v>3</v></c><c r="D2" t="s"><v>4</v></c><c r="E2" t="s"><v>3</v></c><c r="F2" t="s"><v>4</v></c></row>' +
    [[10, 1000, 2000], [20, 2010, 3900], [50, 4990, 10100], [100, 10050, 19800], [200, 19900, 40500]].map(([c, a, b], i) =>
      `<row r="${i + 3}"><c r="B${i + 3}"><v>${c}</v></c><c r="C${i + 3}"><v>6.0380000000000003</v></c><c r="D${i + 3}"><v>${a}</v></c>` +
      `<c r="E${i + 3}"><v>3.5</v></c><c r="F${i + 3}"><f>X</f><v>${b}</v></c></row>`).join("") +
    '<row r="9"><c r="A9" t="inlineStr"><is><t>примечание &lt;1&gt;</t></is></c><c r="B9" t="b"><v>1</v></c></row>' +
    "</sheetData></worksheet>", true],
]);

test("Table numbers and text: comma, thousands spaces, fractions, CSV quotes, separators", () => {
  assert.equal(T.number("1 234,5"), 1234.5); assert.equal(T.number("1,234.5"), 1234.5); assert.equal(T.number("1.234,5"), 1234.5);
  near(T.number("1/12,5"), 2 / 25); near(T.number("=2/25"), 2 / 25);
  assert.equal(T.number("1,5E+06"), 1.5e6); assert.equal(T.number("−3"), -3); assert.ok(Number.isNaN(T.number("abc"))); assert.ok(Number.isNaN(T.number("")));
  assert.deepEqual(T.fromText("C, µM\tCaffeine\n10\t1,5\n\n"), [["C, µM", "Caffeine"], ["10", "1,5"]]);
  assert.deepEqual(T.fromText('a;"x;""y"""\n1;2'), [["a", 'x;"y"'], ["1", "2"]]);
  assert.deepEqual(T.fromText("C  Площадь Caffeine\n10  1500"), [["C", "Площадь Caffeine"], ["10", "1500"]]);
});

test("Workbook .xlsx: sheets in order, shared and inline strings, formulas — stored value, numbers without double tails", async () => {
  const sheets = await T.fromXlsx(book());
  assert.deepEqual(sheets.map(s => s.name), ["Пусто", "Grad & MS"]);
  const g = sheets[1].grid;
  assert.deepEqual(g[0], ["", "", "Caffeine", "195+ ", "Theophylline", "181+"]);
  assert.deepEqual(g[1], ["", "C, nM", "t", "Area", "t", "Area"]);
  assert.deepEqual(g[2], ["", "10", "6.038", "1000", "3.5", "2000"]);
  assert.deepEqual(g[8], ["примечание <1>", "ИСТИНА"]);
  await assert.rejects(T.fromXlsx(Buffer.from("not a zip")), /не похож на \.xlsx/);
});

test("Standards recognition: name and m/z above a «t | Area» pair, unit from the header, replicates; power and linear fitting", async () => {
  const r = C.recognize((await T.fromXlsx(book()))[1].grid);
  assert.equal(r.kind, "standards"); assert.equal(r.unit, "нМ");
  assert.deepEqual(r.species.map(s => [s.name, s.mass, s.points.length]), [["Caffeine", 195, 5], ["Theophylline", 181, 5]]);
  // Exact data: power A = 300·C^0.8 and linear A = 40·C + 100 are fitted without error.
  const power = [5, 10, 10, 50, 200].map(c => ({c, area: 300 * c ** 0.8})), line = [0, 2, 5, 10, 20].map(c => ({c, area: 40 * c + 100}));
  const p = C.fitPower(power); near(p.model.p1, 300, 1e-9); near(p.model.p2, 0.8, 1e-9); near(p.r2, 1, 1e-12);
  for (const weight of ["none", "1/c", "1/c2"]) { const l = C.fitLinear(line, weight); near(l.model.a, 40, 1e-9); near(l.model.b, 100, 1e-7); }
  assert.equal(C.fitLinear(line, "1/c2").n, 4);   // point C = 0 is not used with weights
  assert.equal(C.fitModel(power).model.type, "power"); assert.equal(C.fitModel(line, {type: "auto", weight: "none"}).model.type, "linear");
  const q = C.quality(p.model, power); assert.ok(q.max < 1e-9 && q.n === 5);
  // An excluded point does not take part; too few points — a clear refusal.
  const outlier = [...power, {c: 20, area: 1e9}];
  assert.ok(C.fitPower(outlier).r2 < 0.9); near(C.fitPower(outlier.map((x, i) => i === 5 ? {...x, off: true} : x)).model.p2, 0.8, 1e-9);
  assert.match(C.fitPower(power.slice(0, 2)).reason, /не меньше 3 точек/);
  assert.match(C.fitLinear([{c: 1, area: 5}, {c: 2, area: 4}, {c: 3, area: 3}], "none").reason, /не положительный/);
  // Russian headers: «Концентрация, мкМ», «Время, мин» is skipped, «Площадь Caffeine (m/z 195)» — name and channel.
  const ru = C.recognize(T.fromText("Концентрация, мкМ\tВремя, мин\tПлощадь Caffeine (m/z 195)\tПлощадь Theophylline (m/z 181)\n5\t3,4\t1000\t300\n10\t3,4\t2000\t610"));
  assert.equal(ru.unit, "мкМ"); assert.deepEqual(ru.species.map(s => [s.name, s.mass, s.points.length]), [["Caffeine", 195, 2], ["Theophylline", 181, 2]]);
  // Long layout: compound | C | area.
  const long = C.recognize(T.fromText("Вещество\tC, мкМ\tПлощадь\nCaffeine (m/z 195)\t1\t10\nCaffeine (m/z 195)\t2\t20\nTheophylline\t1\t5\nTheophylline\t2\t9"));
  assert.equal(long.unit, "мкМ"); assert.deepEqual(long.species.map(s => [s.name, s.mass, s.points.length]), [["Caffeine (m/z 195)", 195, 2], ["Theophylline", null, 2]]);
});

test("Coefficient recognition: «p1_Caffeine | number» with m/z and «vs» from the text, rows «Вещество | m/z | p1 …» and back", () => {
  const params = T.fromText(["Parameter\tValue\tMeaning", "p1_Caffeine\t150000,123456\tArea = p1 × C^p2 for Caffeine (m/z 195)", "p2_Caffeine\t0,912345\texponent",
    "a_Theophylline\t21000,5\tArea = a × C + b (m/z 181)", "b_Theophylline\t1500,25\tintercept", "k_Caffeine-d3\t0,25\trelative response of Caffeine-d3 vs Caffeine", "C0\t200\tdesign"].join("\n"));
  const r = C.recognize(params);
  assert.equal(r.kind, "constants");
  assert.deepEqual(r.species, [{name: "Caffeine", mass: 195, model: {type: "power", p1: 150000.123456, p2: 0.912345}},
    {name: "Theophylline", mass: 181, model: {type: "linear", a: 21000.5, b: 1500.25}}, {name: "Caffeine-d3", mass: null, model: {type: "relative", of: "Caffeine", k: 0.25}}]);
  // The coefficient table copied by the app is recognised back without loss.
  const cal = {unit: "мкМ", species: {Caffeine: {mass: "195.0", model: r.species[0].model}, Theophylline: {mass: "181.0", blank: true, model: r.species[1].model},
    "Caffeine-d3": {mass: "198.0", blank: true, model: r.species[2].model}}};
  const back = C.recognize(T.fromText(T.toText(C.constantsTable(cal))));
  assert.deepEqual(back.species.map(s => [s.name, s.mass, s.model, !!s.blank]),
    [["Caffeine", 195, r.species[0].model, false], ["Theophylline", 181, r.species[1].model, true], ["Caffeine-d3", 198, r.species[2].model, true]]);
  assert.equal(C.recognize(T.fromText("просто текст\nбез таблицы")).kind, null);
});

test("Sheet with blocks per compound: name above the header, «Nominal S», «Площадь × F», Include, ln columns and coefficients below", () => {
  // Layout as in working Excel workbooks: a block per compound, to the right after an empty column — fit statistics, below — a table
  // of coefficients with background and both models. Areas are synthetic: A×F = 1000·S^0.9 (Caffeine has one point excluded and corrupted).
  const head = ["Replicate", "Nominal S, µM", "Parent peak area", "F", "Peak area × F", "ln(S)", "ln(Peak area × F)", "Include", "Back-calculated, µM", "RE, %", "", "p2 (exponent)", "0,9"];
  const block = (title, p1, bad) => [[title], head, ...[5, 10, 50, 100, 500, 1000].map((S, i) => {
    const F = S >= 500 ? 10 : 1, product = (bad && i === 0 ? 5 : 1) * p1 * S ** 0.9;
    return ["1", String(S), String(product / F), String(F), String(product), String(Math.log(S)), String(Math.log(product)), bad && i === 0 ? "0" : "1", "", "", "", "p1 (scale factor)", String(p1)];
  }), []];
  const grid = [["Заголовок книги"], ["Длинное пояснение: как получены точки и почему одна исключена из подбора по решению автора таблицы."], [],
    ...block("Caffeine | t = 0 calibration", 1000, true), ...block("Theophylline | t = 0 calibration", 300, false),
    ["Concentration calculation coefficients"], ["", "Analyte", "Background", "Power p1", "Power p2", "Linear slope", "Linear intercept"],
    ["", "Caffeine", "20000", "600000", "0,6", "250000", "5000"], ["", "Paraxanthine", "", "", "", "26000,5", "2000,25"], ["Power model crossover", "10", "µM"]];
  const r = C.recognize(grid.map(row => row.map(String)));
  assert.equal(r.kind, "standards"); assert.equal(r.unit, "мкМ");
  assert.deepEqual(r.species.map(s => [s.name, s.points ? s.points.length : s.model.type]), [["Caffeine", 6], ["Theophylline", 6], ["Paraxanthine", "linear"]]);
  const first = r.species[0];
  assert.equal(first.fit, "power"); assert.equal(first.points.filter(p => p.off).length, 1);
  near(first.points[5].area, 1000 * 1000 ** 0.9, 1e-12);   // area × F is taken, not the original
  const fit = C.fitPower(first.points); near(fit.model.p1, 1000, 1e-9); near(fit.model.p2, 0.9, 1e-9); assert.equal(fit.n, 5);
  near(r.species[2].model.a, 26000.5, 1e-12);
  const notes = r.notes.join(" ");
  assert.match(notes, /Взята площадь «Peak area × F»/); assert.match(notes, /столбце «Include» не участвуют/); assert.match(notes, /логарифмы/);
  assert.match(notes, /Caffeine: на листе есть и точки стандартов, и готовые коэффициенты — взяты точки/); assert.match(notes, /Из таблицы коэффициентов: Paraxanthine\./);
  assert.doesNotMatch(notes, /фон/);   // the Caffeine background from the table is not used — and there is no remark about it
  // Coefficients only: background and two models in one row are named.
  const only = C.recognize([["Analyte", "Background", "Power p1", "Power p2", "Linear slope", "Linear intercept"], ["Caffeine", "20000", "600000", "0,6", "250000", "5000"]]);
  assert.equal(only.kind, "constants"); assert.deepEqual(only.species[0].model, {type: "power", p1: 600000, p2: 0.6});
  assert.match(only.notes.join(" "), /Caffeine: в таблице есть фон \(20000\).+Caffeine: в строке есть и степенная, и прямая модель — взята степенная/);
});

test("Not a calibration: kinetics with reaction time and calculated concentrations right of the areas are not recognised as standards", () => {
  const kinetics = C.recognize(T.fromText(["Time, s\tNominal S, µM\tParent peak area\tTheophylline peak area",
    ...[0, 15, 30, 60, 120, 300].map((t, i) => `${t}\t200\t${5e6 - i * 4e5}\t${1000 + i * 9e4}`)].join("\n")));
  assert.equal(kinetics.kind, null); assert.match(kinetics.reason, /похоже на кинетику: время в столбце «Time, s»/);
  // Areas on the left, after an empty column — concentrations calculated from them: these are results, not standards.
  const results = C.recognize(T.fromText(["\tCaffeine\tTheophylline\t\t", "Sample\tPeak area\tPeak area\t\tc(Caffeine), µM\tc(Theophylline), µM\tParent fraction vs. t = 0",
    "1\t250000\t60000\t\t0\t0\t1", "2\t50000\t20000\t\t1,2\t0,5\t0,7", "3\t40000\t18000\t\t2,4\t0,8\t0,5"].join("\n")));
  assert.equal(results.kind, null);
  // Retention times of the standards differ — this is not kinetics (layout «t | Area» under the compound name).
  const rt = C.recognize(T.fromText(["\tCaffeine 195+\t", "C, nM\tt\tArea", "10\t6,04\t7000", "10\t3,52\t2700", "20\t3,55\t2900"].join("\n")));
  assert.equal(rt.kind, "standards"); assert.equal(rt.species[0].points.length, 3);
});

test("Summary over files as a standards table: concentration column next to it, names — channel and retention time", () => {
  // The user downloaded the «Сводка CSV» (summary CSV) for the standards files and entered the concentration of each file.
  const head = ["Файл", "SHA-256 CDF", "C, мкМ", ...["m/z 150 · 2,333 мин", "m/z 180 · 5,5 мин"].flatMap(n => [n + " — площадь", n + " — RT, мин", n + " — статус"])];
  const rows = [["std_1.cdf", "ab", "5", "208664,1", "2,33", "Черновик", "127825", "5,5", "Проверено"],
                ["std_2.cdf", "cd", "10", "402467", "2,33", "Проверено", "252980", "5,5", "Черновик"],
                ["std_3.cdf", "ef", "20", "777188", "2,34", "Черновик", "", "", ""]];
  const r = C.recognize(T.fromText([head, ...rows].map(row => row.join("\t")).join("\n")));
  assert.equal(r.kind, "standards");
  assert.deepEqual(r.species.map(s => [s.name, s.mass, s.points.length]), [["m/z 150 · 2,333 мин", 150, 3], ["m/z 180 · 5,5 мин", 180, 2]]);
  assert.deepEqual(r.species[0].points.map(p => [p.c, p.area]), [[5, 208664.1], [10, 402467], [20, 777188]]);
});
