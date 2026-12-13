"use strict";
const assert=require("node:assert/strict");
const test=require("node:test");
const fs=require("node:fs");
const {openPage,examplePath}=require("./lib/harness.js");

test("The bundled preview opens exactly the published synthetic CDF through the import path",async()=>{
  const {js,el,context}=await openPage({autoOpen:true,level:true});
  Object.assign(context,{atob,File});
  assert.equal(el("actions").hidden,true);
  assert.deepEqual(Buffer.from(js("demoBytes()")),fs.readFileSync(examplePath));
  await el("demoOpen").onclick();
  assert.equal(js("peaks.length"),140);
  assert.equal(js("Object.keys(run.channels).length"),5);
  assert.equal(el("actions").hidden,false);
  assert.equal(js("peaks.every(p=>p.review==='draft')"),true);
  await el("demoOpen").onclick();
  assert.equal(js("runs.length"),1);
});

test("Queue, active filter and pan preserve boundaries, areas and review state",async()=>{
  const {js,el}=await openPage({autoOpen:true,level:true,files:[examplePath]});
  js("activateChannel('186.0')");
  const data=()=>js("JSON.stringify(peaks)"), initial=data();
  assert.equal(+el("flagCount").textContent,js("reviewEntries().filter(x=>x.attention).length"));
  el("firstFlag").click();
  assert.equal(js("current().id"),js("reviewEntries().find(x=>x.attention).p.id"));
  assert.equal(el("clearFilter").hidden,false);
  el("clearFilter").click();el("firstOpen").click();
  assert.equal(js("reviewFilter"),"open");
  const span=js("last-first"),start=js("first");
  el("pan").onpointerdown({button:0,pointerId:1,clientX:700,preventDefault(){}});
  el("pan").onpointerup();
  assert.ok(js("first")>start);assert.equal(js("last-first"),span);
  assert.equal(data(),initial);
  el("focus").click();
  const p=js("current()"), index=p.start;
  const event=i=>({button:0,pointerId:1,clientX:js("layout.x("+i+")"),clientY:js("layout.t+6")});
  js("showMode('zoom')");
  el("graph").onpointerdown(event(index));el("graph").onpointerup(event(index+1));
  assert.equal(js("current().start"),index+1);
  el("undo").click();assert.equal(data(),initial);
  el("reset").click();assert.equal(el("viewport").style.width,"100%");
});

test("A residual or the keyboard toggles the same fit point without editing integration",async()=>{
  const {js,el,state}=await openPage({autoOpen:true,level:true,files:[examplePath]});
  js("activateChannel('144.0');openKinetics()");
  const group=()=>el("kinetics").children.find(n=>n.attributes.class==="pt");
  const before=js("JSON.stringify(peaks)");
  group().onfocus();assert.match(el("residualInfo").textContent,/Δ =/);
  const hits=group().children.filter(n=>n.attributes.fill==="transparent");
  assert.equal(hits.length,2);
  assert.equal(hits[1].attributes.class,"residual-hit");
  state.timers.length=0;hits[1].onclick({detail:1});state.timers.splice(0).forEach(f=>f());
  assert.equal(js("samplePlan().excluded.length"),1);
  group().onkeydown({key:"Enter",preventDefault(){}});
  assert.equal(js("samplePlan().excluded.length"),0);
  assert.equal(js("JSON.stringify(peaks)"),before);
  state.timers.length=0;group().children.at(-1).onclick({detail:1});js("activateChannel('130.0')");
  state.timers.splice(0).forEach(f=>f());assert.equal(js("samplePlan().excluded.length"),0);
});

test("Common review and fit labels switch language in both directions",async()=>{
  const {js,el}=await openPage({autoOpen:true,level:true,files:[examplePath]});
  js("activateChannel('144.0');openPeak(channelPeaks()[2]);openKinetics()");
  const lookup=js("I18n.lookup");
  for(const id of ["navInfo","peakNotes","samplesInfo","activeFilter","viewRange"]){
    for(const lang of ["en","de"]){
      const ru=el(id).textContent, value=lookup(ru,lang);
      assert.ok(value && !/[А-Яа-яЁё]/.test(value),id+" "+lang+" "+value);
    }
  }
  assert.equal(lookup("Синтетическая серия","en"),"Synthetic series");
  assert.equal(lookup("Синтетическая серия","de"),"Synthetische Messreihe");
});
