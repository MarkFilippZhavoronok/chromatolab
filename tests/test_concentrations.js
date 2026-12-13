"use strict";
// Concentration computation ConcTools (app/concentrations.js): models, calibration errors, series scheme, on
// invented constants.
const assert = require("node:assert/strict");
const test = require("node:test");
const C = require("../app/concentrations.js");
const near = (a, b, tol = 1e-9) => assert.ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), `${a} ≠ ${b}`);

test("Models: forward and inverse problems, relative response, negative area gives 0", () => {
  const species = {P: {mass: "1", model: {type: "power", p1: 1000, p2: 0.9}}, L: {mass: "2", model: {type: "linear", a: 50, b: 20}},
    R: {mass: "3", model: {type: "relative", of: "P", k: 0.25}}};
  for (const [name, c] of [["P", 37], ["L", 4.2], ["R", 12.5]]) near(C.inverse(species[name].model, C.forward(species[name].model, c, species), species), c);
  near(C.forward(species.R.model, 8, species), 0.25 * 1000 * 8 ** 0.9);
  assert.equal(C.inverse(species.P.model, -5, species), 0);
  assert.equal(C.inverse(species.L.model, 10, species), 0);   // below the intercept of the line: 0, not negative
  assert.equal(C.inverse(species.R.model, 0, species), 0);
});

test("Calibration check: readable errors instead of NaN", () => {
  const bad = {total: 0, substrate: {name: "X", initial: 200}, species: {
    A: {mass: "1", model: {type: "power", p1: -1, p2: 1}}, B: {model: {type: "linear", a: 0, b: 1}},
    D: {mass: "3", model: {type: "relative", of: "nope", k: 1}}, E: {mass: "4", model: {type: "spline"}}}};
  const errors = C.check(bad);
  assert.equal(errors.length, 7, errors.join(" | "));
  assert.throws(() => C.series([{areas: {}}], bad), /p1 и p2 должны быть больше нуля/);
});

test("Series scheme: blank, response factor from the substrate, dilution, mass balance, excluded species", () => {
  const cal = {total: 100, substrate: {name: "S", initial: 100}, species: {
    S: {mass: "10", model: {type: "power", p1: 2000, p2: 1}},
    P: {mass: "20", blank: true, model: {type: "linear", a: 1000, b: 0}},
    Q: {mass: "30", blank: true, model: {type: "relative", of: "S", k: 0.5}}}};
  // A "twice as strong" injection: response factor 2 removes this for all species.
  const samples = [{id: "t0", areas: {10: 400000, 20: 1000, 30: 0}},
                   {id: "t1", dilution: 1.25, areas: {10: 240000, 20: 41000, 30: 40000}},
                   {id: "t2", areas: {10: 200000, 20: 500, 30: null}}];
  const r = C.series(samples, cal);
  assert.equal(r.factor, 2);
  near(r.rows[0].conc.S, 100); assert.equal(r.rows[0].conc.P, 0);
  assert.doesNotMatch(r.rows[0].notes.join(), /не выше бланка/);   // at the blank position itself zero follows by construction, not a note
  // t1: S = 240000/2/2000 × 1.25 = 75; P = (41000 − 1000)/2/1000 × 1.25 = 25; Q = 40000/2/0.5/2000 × 1.25 = 25 → sum 125 → ×0.8.
  near(r.rows[1].raw.S, 75); near(r.rows[1].raw.P, 25); near(r.rows[1].raw.Q, 25);
  near(r.rows[1].scale, 0.8); near(r.rows[1].conc.S, 60); near(r.rows[1].conc.P + r.rows[1].conc.Q + r.rows[1].conc.S, 100);
  // t2: area of P below the blank gives 0 and a note; Q not measured (null) is not in the sum.
  assert.equal(r.rows[2].raw.P, 0); assert.match(r.rows[2].notes.join(), /P: площадь не выше бланка/);
  assert.equal(r.rows[2].conc.Q, null); near(r.rows[2].conc.S, 100);
  // An excluded species is not computed at all.
  assert.ok(!("P" in C.series(samples, cal, {exclude: ["P"]}).rows[1].conc));
  // Without substrate and balance: just calibration × dilution.
  const plain = C.series(samples, {species: cal.species});
  assert.equal(plain.factor, 1); near(plain.rows[1].conc.S, 240000 / 2000 * 1.25);
  assert.throws(() => C.series([{areas: {10: 0, 20: 1, 30: 1}}], cal), /нет площади субстрата S/);
});

test("Correction for the contribution of another channel, mass balance and excluded species", () => {
  // Q sits on a channel where the isotope tail of S contributes 1 % of its area: the correction subtracts 0.01 × area of S before calibration.
  const cal = {total: 100, substrate: {name: "S", initial: 100}, species: {
    S: {mass: "10", model: {type: "power", p1: 1000, p2: 1}},
    P: {mass: "20", blank: true, model: {type: "linear", a: 500, b: 0}},
    Q: {mass: "30", blank: true, model: {type: "relative", of: "S", k: 0.5}, crosstalk: {from: "S", factor: 0.01}},
    I: {mass: "40", blank: true, model: {type: "linear", a: 100, b: 0}}}};
  assert.deepEqual(C.check(cal), []);
  const samples = [{id: "t0", areas: {10: 100000, 20: 0, 30: 1000, 40: 0}},
                   {id: "t1", areas: {10: 60000, 20: 10000, 30: 600 + 10000, 40: 1000}}];
  // t1: S = 60, P = 10000/500 = 20, Q = (10600 − 600)/(0.5 × 1000) = 20, I = 1000/100 = 10 → sum 110 → ×100/110.
  const all = C.series(samples, cal);
  assert.equal(all.factor, 1); near(all.rows[0].conc.Q, 0);
  near(all.rows[1].raw.Q, 20); near(all.rows[1].raw.I, 10); near(all.rows[1].scale, 100 / 110); near(all.rows[1].conc.S, 6000 / 110);
  // I is excluded (e.g. an inhibitor, not a product): not computed and not in the balance.
  const without = C.series(samples, cal, {exclude: ["I"]});
  assert.ok(!("I" in without.rows[1].conc)); near(without.rows[1].scale, 1);
  for (const [name, v] of [["S", 60], ["P", 20], ["Q", 20]]) near(without.rows[1].conc[name], v);
  // Without the area of the source channel the correction cannot be made; no value is invented.
  assert.equal(C.series([samples[0], {id: "t2", areas: {10: null, 20: 1, 30: 500, 40: 0}}], {species: cal.species}).rows[1].conc.Q, null);
});

test("Missing blank, valid zero blank and area at the model input",()=>{
  const P={mass:"2",model:{type:"linear",a:5,b:0},blank:true};
  const go=initial=>C.series([{areas:{"2":initial}},{areas:{"2":30},dilution:2}],{species:{P}}).rows[1];
  assert.equal(go(null).conc.P,null);assert.match(go(null).notes[0],/бланк/);
  assert.equal(C.inverse({type:"linear",a:1,b:-10},0,{}),0);
  near(go(0).conc.P,12);near(go(10).modelArea.P,20);
  assert.throws(()=>C.series([],{species:{P,Q:{...P}}}),/одно вещество/);
});
