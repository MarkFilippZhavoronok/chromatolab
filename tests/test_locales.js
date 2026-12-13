"use strict";
const test=require("node:test"),assert=require("node:assert/strict");
const {openPage,examplePath,pagePath}=require("./lib/harness.js");
const synthetic=()=>openPage({files:[examplePath],autoOpen:true,level:true});
const clean=s=>assert.doesNotMatch(s,/[А-Яа-яЁё]/);

test("Calibration examples, units and clipboard tables round-trip across locales",async()=>{
  const {js}=await openPage();
  const placeholder=require("fs").readFileSync(pagePath,"utf8").match(/id="calText"[^>]+placeholder="([^"]+)"/)[1].replaceAll("&#9;","\t").replaceAll("&#10;","\n");
  for(const lang of ["ru","en","de"]){
    js('I18n.set("'+lang+'")');
    const data=js('I18n.t('+JSON.stringify(placeholder)+')');
    if(lang!=="ru")clean(data);
    const read=s=>js("ConcTools.recognize(TableTools.fromText("+JSON.stringify(s)+"))");
    const result=read(data);
    assert.equal(result.kind,"standards");assert.equal(result.species.length,2);
    assert.equal(result.species[0].points[2].area,4000000);
    for(const unit of ["мкМ","мМ","нМ","мг/л","нг/мл","мкг/мл","custom"]){
      const table=js('localizedCoefficients({unit:"'+unit+'",species:{A:{mass:"144.0",blank:true,model:{type:"power",p1:12.345,p2:0.91}},B:{mass:"158.0",model:{type:"relative",of:"A",k:0.25}},C:{mass:"172.0",model:{type:"linear",a:3,b:-2.5}}}})');
      if(lang!=="ru")clean(table);
      assert.ok(table.includes(lang==="en"?"12.345":"12,345"));
      const r=read(table);
      assert.equal(r.unit,unit);assert.equal(r.species[0].blank,true);
      assert.equal(r.species[0].model.p2,0.91);assert.equal(r.species[1].model.of,"A");
      assert.equal(r.species[1].model.k,.25);assert.equal(r.species[2].model.b,-2.5);
    }
    const names=js('localizedCoefficients({unit:"мкМ",species:{"Площадь":{model:{type:"linear",a:4,b:0}},"=A1":{model:{type:"linear",a:1,b:0}}}})');
    assert.ok(names.includes("Площадь")&&names.includes("'=A1"));
  }
});

test("Rendered review cards, SVG titles, kinetics, calibration and import errors",async()=>{
  const {js,el}=await synthetic(),I=js("I18n"),values=new Set();
  function visit(n){
    if(!n||n.attributes?.translate==="no")return;
    for(const s of [typeof n==="string"?n:n.textContent,n.title,n.placeholder,...Object.values(n.attributes??{})])
      if(typeof s==="string"&&/[А-яЁё]/.test(s))values.add(s);
    n.children?.forEach(visit);
  }
  const ids=[...require("fs").readFileSync(pagePath,"utf8").matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]).filter(x=>x!=="data");
  const scan=()=>ids.forEach(x=>visit(el(x)));
  for(const m of js("Object.keys(run.channels)")){
    js('activateChannel("'+m+'");openPeak(channelPeaks()[2]);openKinetics()');scan();el("closeKinetics").click();
  }
  el("openCalibration").click();el("calPasteWay").click();
  el("calText").value="C, мкМ\tA (m/z 144)\tB (m/z 158)\n5\t1020000\t245000\n10\t1980000\t512000\n20\t4000000\t1010000";
  js("readDraft()");scan();el("calApply").click();scan();js("openKinetics()");scan();
  const concentrations=()=>js("JSON.stringify(peaks.map(p=>concOf(p)?.value))");
  const baseline=concentrations();
  assert.ok(JSON.parse(baseline).some(Number.isFinite));
  for(const lang of ["en","de","ru"]){
    js('I18n.set("'+lang+'")');assert.equal(concentrations(),baseline);
    if(lang!=="ru")clean(js("PeakTools.csv(peaks,runs,exportAnnotator(),extraColumns())"));
  }
  el("calText").value="error";js("readDraft()");scan();
  assert.ok(values.size>500);
  for(const lang of ["en","de"])for(const s of values)clean(I.lookup(s,lang)??s);
});

test("Exports and language switches retain labels, bounds, areas, fits and exclusions",async()=>{
  const {js,el,state}=await synthetic();
  js('activateChannel("144.0"); openPeak(channelPeaks()[2]);openKinetics();toggleExcluded(kineticPoints(samplePlan())[1])');
  const snapshot=()=>js("JSON.stringify([channelPeaks().map(p=>[p.start,p.end,calc(p).area,p.review]),samplePlan(),kineticResults(samplePlan(),kineticPoints(samplePlan())).map(r=>r.fit)])");
  assert.equal(js("kineticPoints(samplePlan()).filter(p=>p.excluded).length"),1);
  const initial=snapshot();
  for(const lang of ["ru","en","de","ru"]){
    js('I18n.set("'+lang+'")');assert.equal(snapshot(),initial);
    for(const id of ["csv","kineticCsv","summaryCsv"]){
      el(id).click();const output=await state.blob.text();
      if(lang!=="ru")clean(output);
      assert.ok(output.includes('";"'));if(id==="csv")assert.equal(output.trim().split("\n").length,141);
    }
  }
  js('I18n.set("en");peaks[0].label="Инъекция 1";delete peaks[0].autoLabel;peaks[1].label="=1+1";delete peaks[1].autoLabel;run.name="Площадь 1,2.CDF"');
  el("csv").click();const csv=await state.blob.text();
  for(const s of ["Площадь 1,2.CDF","Инъекция 1","'=1+1","Injection 3"])assert.ok(csv.includes(s),s);
});

test("Literal filenames, compound names, nested errors and custom units survive translation",async()=>{
  const {js,el}=await openPage();
  const file="Площадь 1,2.CDF";
  await el("cdfFiles").onchange({target:{files:[new File(["bad data"],file)]}});
  const I=js("I18n");
  const node={nodeType:3,nodeValue:el("importStatus").textContent,parentNode:el("importStatus")};
  const source=node.nodeValue;
  for(const lang of ["en","de"]){
    I.apply(node,lang);
    assert.ok(node.nodeValue.includes(file),node.nodeValue);
    clean(node.nodeValue.replace(file,""));
    const msg=I.lookup("Сахар: у степенной модели p1 и p2 должны быть больше нуля.",lang,["Сахар"]);
    assert.ok(msg.startsWith("Сахар:"));clean(msg.slice(6));
    clean(I.lookup("Черновик не восстановлен: Некорректная градуировка в файле разметки. Его можно удалить кнопкой «Удалить черновик».",lang));
    const u="ед. пробы";
    assert.equal(I.lookup("Концентрация, "+u,lang,[I.customUnit(u)]),(lang==="en"?"Concentration, ":"Konzentration, ")+u);
  }
  I.apply(node,"ru");assert.equal(node.nodeValue,source);
});

test("Replace invalid pasted standards twice without losing series or previous calibration",async()=>{
  const {js,el}=await synthetic();
  js('I18n.set("de");activateChannel("144.0");openPeak(channelPeaks()[2])');
  const area=js("calc(current()).area");
  for(const factor of [12000,10000]){
    el("openCalibration").click();el("calCdfWay").click();el("calLevels").value="bad";el("calFill").click();
    const before=js("JSON.stringify(calibration)");
    el("calPasteWay").click();el("calText").value="not a table";el("calText").oninput();
    assert.equal(el("calApply").disabled,true);
    assert.match(js('I18n.t(el("calRecognized").textContent)'),/Tabelle nicht erkannt/);
    assert.equal(js("JSON.stringify(calibration)"),before);
    el("calReplace").checked=true;
    el("calText").value="Substanz\tm/z\tModell\tp1\tp2\tEinheit\nSub\t144\tPotenzfunktion\t"+factor+"\t0,95\tµM";
    el("calText").oninput();assert.equal(el("calApply").disabled,false);
    el("calApply").click();el("closeCalibration").click();
    assert.equal(js("peaks.length"),140);assert.equal(js("calc(current()).area"),area);
    assert.ok(Math.abs(js("concOf(current()).value")-(area/factor)**(1/.95))<1e-8);
  }
});
