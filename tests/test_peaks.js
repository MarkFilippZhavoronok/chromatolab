"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const tools = require("../app/peaks.js");
const run = {source:"a".repeat(64), name:"тест.CDF", unit:"Counts", seconds:[0,1,3,7],
  channels:{"133.0":[2,9,10,16]}};
const peak = {id:1,source:run.source,mass:"133.0",start:0,end:3,label:'А; "проба"'};

test("Uneven step, sloped baseline, area and RT",()=>{
  // Baseline 2 + 2t. Excess over the baseline 0, 5, 2, 0. Area 2.5+7+4.
  const result=tools.integrate(run.seconds,run.channels[peak.mass],0,3);
  assert.equal(result.area,13.5);
  assert.equal(result.height,5);
  assert.equal(result.apex,1);
});
test("Triangle, sign change, negative and flat peak, equal maxima",()=>{
  const area=(y)=>tools.integrate(y.map((_,i)=>10+i*2),y,0,y.length-1);
  assert.equal(area([10,14,10]).area,8);
  assert.equal(area([0,5,-2,0]).area,6);
  assert.equal(area([0,-3,0]).area,-6);
  assert.equal(area([0,-3,0]).apex,null);
  assert.equal(area([1,4,7]).apex,null);
  assert.equal(area([1,9,9,1]).apex,1);
  assert.equal(area([4,8]).area,0);
  assert.throws(()=>tools.integrate([0,1],[0,2],1,1));
});
test("JSON keeps the source, channel, scans and label. Invalid import is rejected entirely",()=>{
  const roundtrip=JSON.parse(JSON.stringify(tools.project([peak])));
  assert.deepEqual(tools.restore(roundtrip,[run]),[peak]);
  for(const change of [{source:"b".repeat(64)},{mass:"toString"},{start:-1},{end:4},{start:3},{id:0},{label:1}]){
    assert.throws(()=>tools.restore(tools.project([peak,{...peak,id:2,...change}]),[run]));
  }
  assert.throws(()=>tools.restore(tools.project([peak,peak]),[run]));
  assert.throws(()=>tools.restore({...roundtrip,method:"другой"},[run]));
});
test("CSV export keeps quotes, negative area, local decimals and empty RT",()=>{
  const result=tools.csv([peak],[run]);
  assert.ok(result.startsWith("\uFEFF"));
  assert.ok(result.includes('"А; ""проба"""'));
  assert.ok(result.includes('"13,5"'));
  const other={...run,channels:{"133.0":[2,-1,2,2]}};
  const line=tools.csv([{...peak,label:"=A1"}],[other]).split("\r\n")[1];
  assert.ok(line.includes('";"\'=A1";"'));assert.ok(line.includes('"";"0";"-4,5"'));
});
test("Two-replicate template accounts for a gap and keeps the existing markup",()=>{
  const seconds=Array.from({length:2700},(_,i)=>i);
  const dataset={...run,seconds,channels:{"133.0":[],"147.0":[]}};
  const options={center:390,period:60,count:37,width:30,masses:["133.0","147.0"],omit:"19"};
  const result=tools.planWindows(dataset,[],options);
  assert.equal(result.entries.length,72);
  assert.equal(result.slots.length,36);
  assert.ok(result.entries.every(e=>e.review==="draft" && e.position!==19));
  assert.deepEqual(result.slots.at(-1),{position:37,start:2535,end:2565});
  const repeat=tools.planWindows(dataset,result.entries,options);
  assert.equal(repeat.entries.length,0);assert.equal(repeat.conflicts,72);
  for(const opt of [{omit:"6–3"},{omit:"38"},{omit:"a"},{center:4},{width:62},{count:1.2},{masses:[]}]){
    assert.throws(()=>tools.planWindows(dataset,[],{...options,...opt}));
  }
});
test("Boundary proposal for a single peak on a sloped background, refusal for noise, a spike and two peaks",()=>{
  const x=Array.from({length:41},(_,i)=>i);
  const bump=(i,c)=>Math.max(0,8-Math.abs(i-c))*5;
  const suggestion=f=>tools.proposeBounds(x,x.map((_,i)=>10+i+f(i)),0,40);
  // v2 (08.12.2026) moves away from the peak down to the background level and a few more scans: the whole peak is inside, the area is exact.
  const one=suggestion(i=>bump(i,20));
  assert.ok(one.start<=12 && one.end>=28 && one.start>0 && one.end<40,JSON.stringify(one));
  assert.equal(tools.integrate(x,x.map((_,i)=>10+i+bump(i,20)),one.start,one.end).area,320);
  assert.ok(suggestion(()=>0).reason);
  assert.ok(suggestion(i=>i%2===0?1:-1).reason);
  assert.ok(suggestion(i=>i===20?100:0).reason);
  assert.match(suggestion(i=>bump(i,12)+bump(i,29)).reason,/максимумов/);
});
test("Proposal v2: Gaussian without area underestimation, valley before a small peak, apex search near the expected time",()=>{
  const t=Array.from({length:240},(_,i)=>i);
  const g=(x,c,h)=>h*Math.exp(-((x-c)**2)/(2*3.8*3.8));
  const truth=10000*3.8*Math.sqrt(2*Math.PI);
  const share=(y,b)=>tools.integrate(t,y,b.start,b.end).area/truth-1;
  // Without noise on a sloped background v2 is almost exact; v1 cut off about 4 % of the area.
  const clean=t.map(x=>1000+2*x+g(x,100,10000));
  assert.ok(Math.abs(share(clean,tools.proposeBounds(t,clean,70,130)))<.001);
  assert.ok(share(clean,tools.proposeBoundsV1(t,clean,70,130))<-.03);
  // With noise (40 reproducible repeats, height 200 noise units) the v2 bias is on average below 1 %, v1 about −3 %.
  let mean2=0,mean1=0;
  for(let seed=1;seed<=40;seed++){
    let s=seed;
    const random=()=>{s|=0;s=s+0x6D2B79F5|0;let q=Math.imul(s^s>>>15,1|s);q=q+Math.imul(q^q>>>7,61|q)^q;return((q^q>>>14)>>>0)/4294967296};
    const y=t.map(x=>1000+2*x+g(x,100,10000)+50*Math.sqrt(-2*Math.log(Math.max(random(),1e-12)))*Math.cos(2*Math.PI*random()));
    mean2+=share(y,tools.proposeBounds(t,y,70,130))/40;mean1+=share(y,tools.proposeBoundsV1(t,y,70,130))/40;
  }
  assert.ok(Math.abs(mean2)<.01 && mean1<-.02,mean2+" "+mean1);
  // A small peak 30 s later does not fall within the boundaries of the main one.
  const rider=t.map(x=>1000+2*x+g(x,100,10000)+g(x,130,2000));
  const r=tools.proposeBounds(t,rider,70,150);
  assert.ok(r.start<90 && r.end>110 && r.end<122,JSON.stringify(r));
  // A higher neighbouring peak in the window: without an expected time the proposal outlines the neighbour,
  // with an expected time — the wanted peak down to the valley. An expected time outside the window — refusal with code rt.
  const pair=t.map(x=>1000+2*x+g(x,100,1000)+g(x,125,5000));
  const free=tools.proposeBounds(t,pair,70,150),aimed=tools.proposeBounds(t,pair,70,150,{expected:100,tolerance:3});
  assert.ok(free.start>100,JSON.stringify(free));
  assert.ok(aimed.start<95 && aimed.end>100 && aimed.end<125 && aimed.valley[1],JSON.stringify(aimed));
  assert.equal(tools.proposeBounds(t,pair,70,150,{expected:200,tolerance:3}).code,"rt");
});
test("Reading old v1 markup and keeping statuses in v2",()=>{
  assert.deepEqual(tools.restore({format:tools.project([]).format,version:1,method:tools.project([]).method,peaks:[peak]},[run]),[peak]);
  const data=tools.project([{...peak,review:"draft"}],[run]);
  assert.deepEqual(data.sources,[{source:run.source,name:run.name}]);
  assert.equal(tools.restore(data,[run])[0].review,"draft");
  assert.throws(()=>tools.restore({...data,peaks:[{...peak,review:"?"}]},[run]));
});

test("Baseline «уровень фона»: horizontal baseline, vertical boundaries, level near the window, JSON and CSV",()=>{
  // Above level 1: 0, 2, 4, 2, 0 — area 8, height 4 at scan 2. The part below the level is subtracted.
  const t=[0,1,2,3,4],v=[1,3,5,3,1];
  assert.deepEqual([tools.integrate(t,v,0,4,1).area,tools.integrate(t,v,0,4,1).height,tools.integrate(t,v,0,4,1).apex],[8,4,2]);
  assert.equal(tools.integrate(t,v,0,4,2).area,4);
  assert.equal(tools.integrate(t,v,0,4,1).baseline(3),1);
  // The signal at the boundary is not zeroed: the apex may be right at the boundary.
  assert.deepEqual([tools.integrate([0,1,2],[5,3,1],0,2,0).apex,tools.integrate([0,1,2],[5,3,1],0,2,0).height],[0,5]);
  // Without a level — the former straight line through the boundaries.
  assert.equal(tools.integrate(t,v,0,4).area,tools.integrate(t,v,0,4,undefined).area);
  // Mean background: constant background 100 with white noise σ = 1 and a Gaussian peak in the middle. «low» — lower edge of the noise, «mean» — about 100.
  let s=7;
  const random=()=>{s|=0;s=s+0x6D2B79F5|0;let q=Math.imul(s^s>>>15,1|s);q=q+Math.imul(q^q>>>7,61|q)^q;return((q^q>>>14)>>>0)/4294967296};
  const times=Array.from({length:400},(_,i)=>i),noise=()=>Math.sqrt(-2*Math.log(Math.max(random(),1e-12)))*Math.cos(2*Math.PI*random());
  const means=[],lows=[];
  for(let k=0;k<30;k++){
    const y=times.map(x=>100+500*Math.exp(-((x-200)**2)/(2*16))+noise());
    means.push(tools.backgroundLevel(times,y,180,220));lows.push(tools.backgroundLevel(times,y,180,220,"low"));
  }
  const avg=a=>a.reduce((x,y)=>x+y,0)/a.length;
  assert.ok(Math.abs(avg(means)-100)<.3,String(avg(means)));
  assert.ok(avg(lows)<99.6,String(avg(lows)));
  // Window level: without the base field — straight line, auto — mean background, manual — the given number.
  const y=times.map(x=>100+500*Math.exp(-((x-200)**2)/(2*16)));
  assert.equal(tools.levelOf(times,y,undefined,180,220),undefined);
  assert.equal(tools.levelOf(times,y,{mode:"level",auto:true},180,220),tools.backgroundLevel(times,y,180,220));
  assert.equal(tools.levelOf(times,y,{mode:"level",auto:false,level:90},180,220),90);
  // JSON: the level is written, an automatic one is recomputed on reading, an invalid baseline is rejected.
  const r={source:"b".repeat(64),name:"f.CDF",unit:"Counts",seconds:times,channels:{"111.0":y}};
  const auto={id:1,source:r.source,mass:"111.0",start:180,end:220,label:"",base:{mode:"level"}};
  const manual={...auto,id:2,base:{mode:"level",auto:false,level:95.5}};
  const data=JSON.parse(JSON.stringify(tools.project([auto,manual,{...auto,id:3,base:undefined}],[r])));
  assert.equal(data.method,tools.method);
  assert.ok(Math.abs(data.peaks[0].base.level-tools.backgroundLevel(times,y,180,220))<1e-9);
  const back=tools.restore(data,[r]);
  assert.deepEqual(back.map(p=>p.base),[{mode:"level",auto:true},{mode:"level",auto:false,level:95.5},undefined]);
  for(const bad of [{mode:"slope"},{mode:"level",auto:false},{mode:"level",level:"1"},{mode:"level",auto:"да"}])
    assert.throws(()=>tools.restore({...data,peaks:[{...data.peaks[0],base:bad}]},[r]),/база/);
  // CSV: a window with a level has its own method and the «Уровень базы» (baseline level) column; for the straight line it is empty.
  const rows=tools.csv(back,[r]).split("\r\n").slice(1,4).map(row=>row.split(";"));
  assert.equal(rows[0][14],'"'+tools.levelMethod+'"');assert.equal(rows[2][14],'"'+tools.method+'"');
  assert.equal(rows[1][16],'"95,5"');assert.equal(rows[2][16],'""');
  const exact=tools.integrate(times,y,180,220,95.5).area;
  assert.equal(rows[1][11],'"'+String(exact).replace(".",",")+'"');
});

test("Channel noise from background segments and minimum depth: peaks do not inflate the noise, background level without bias",()=>{
  // Series: background 2000, white noise σ = 50, every 90 s a large peak (σ 3 s, height 4000) and a neighbour 20 s later at half height.
  let s=11;
  const random=()=>{s|=0;s=s+0x6D2B79F5|0;let q=Math.imul(s^s>>>15,1|s);q=q+Math.imul(q^q>>>7,61|q)^q;return((q^q>>>14)>>>0)/4294967296};
  const normal=()=>Math.sqrt(-2*Math.log(Math.max(random(),1e-12)))*Math.cos(2*Math.PI*random());
  const times=Array.from({length:1900},(_,i)=>i),bump=(x,c,h)=>h*Math.exp(-((x-c)**2)/18);
  const y=times.map(x=>{let v=2000+50*normal();for(let c=90;c<1900;c+=90)v+=bump(x,c,4000)+bump(x,c+20,2000);return v;});
  // The former estimate from first differences of the whole signal is inflated by peak slopes; from background segments — about 50.
  const quiet=tools.quietScans(y,times);
  assert.ok(Math.abs(tools.channelNoise(y,times)-50)<7.5,String(tools.channelNoise(y,times)));
  assert.ok(tools.diffNoise(y)>75,String(tools.diffNoise(y)));
  assert.ok(quiet.share>.2&&quiet.share<.9,String(quiet.share));
  assert.equal(quiet.ok.length,y.length);
  // Background gaps shorter than ~15 scans (peaks every 60 s): the estimate relies on 1–2 segments and is scattered, but not below
  // 0.85 of the white noise of quiet scans (for noise without negative correlation of neighbouring scans it is not less than white).
  for(let seed=1;seed<=5;seed++){
    s=seed;
    const z=times.map(x=>{let v=2000+50*normal();for(let c=90;c<1900;c+=60)v+=bump(x,c,4000)+bump(x,c+20,2000);return v;});
    const q=tools.quietScans(z,times);
    assert.ok(q.noise>=.85*q.white&&q.noise>35&&q.noise<75,String(q.noise));
  }
  // Flat noise without peaks: both estimates about σ.
  const flat=times.map(()=>2000+50*normal());
  assert.ok(Math.abs(tools.channelNoise(flat,times)-50)<5&&Math.abs(tools.diffNoise(flat)-50)<5);
  // Depth of the minimum of the 5-scan mean (in σ of the mean): grows with the number of positions; values from simulation
  // (checks/level_depth.js); between nodes — by the logarithm of the number of positions.
  assert.equal(tools.minimumDepth(5),.702);
  assert.equal(tools.minimumDepth(120),2.382);
  assert.ok(tools.minimumDepth(150)>2.382&&tools.minimumDepth(150)<2.540);
  for(const L of[1,3,10,45,300,1000,5000])assert.ok(tools.minimumDepth(L+1)>=tools.minimumDepth(L));
  // Background level between peaks: mean offset from 2000 is less than 0.3σ of the 5-scan mean (50/√5 ≈ 22).
  const levels=[];
  for(let c=90;c<1850;c+=90)levels.push(tools.backgroundLevel(times,y,c-12,c+12));
  const bias=levels.reduce((a,b)=>a+b,0)/levels.length-2000;
  assert.ok(Math.abs(bias)<.3*50/Math.sqrt(5),String(bias));
});
test("Neighbour-tail cut: exponential through the boundaries to the background level, limit — background level, JSON and CSV", () => {
  const times = Array.from({length: 600}, (_, i) => i * .5);
  const g = x => 300 * Math.exp(-((x - 160) ** 2) / (2 * 9)), truth = 300 * 3 * Math.sqrt(2 * Math.PI);
  // A peak (σ 3 s) on the exponential tail of a neighbour (τ 20 s) above background 100: the cut is exact, the level and the straight line are not.
  const tail = x => 4000 * Math.exp(-(x - 100) / 20), y = times.map(x => 100 + tail(x) + g(x));
  const a = 280, b = 360;   // 140–180 s: the peak is almost zero at the boundaries
  const skim = tools.integrate(times, y, a, b, {level: 100, skim: true});
  assert.equal(skim.skim, true); assert.equal(skim.level, 100);
  assert.ok(Math.abs(skim.area / truth - 1) < .01, String(skim.area / truth));
  assert.ok(Math.abs(skim.baseline(320) - (100 + tail(160))) / tail(160) < .02);
  assert.ok(tools.integrate(times, y, a, b, 100).area > 1.5 * truth);
  assert.ok(tools.integrate(times, y, a, b).area < .9 * truth);
  // Window edge on the background — the exponential degenerates to the background level (below the background it is undefined, baseline = level).
  const clean = times.map(x => 100 + g(x)), flatArea = tools.integrate(times, clean, a, b, 100).area;
  assert.ok(Math.abs(tools.integrate(times, clean, a, b, {level: 100, skim: true}).area - flatArea) < 1e-6 * flatArea);
  assert.equal(tools.integrate(times, clean, a, b, {level: 101, skim: true}).area, tools.integrate(times, clean, a, b, 101).area);
  // Window: base {mode: "skim"} — asymptote as for the background level (auto or manual), JSON write and read, method in CSV.
  const r = {source: "c".repeat(64), name: "s.CDF", unit: "Counts", seconds: times, channels: {"111.0": y}};
  const p = {id: 1, source: r.source, mass: "111.0", start: a, end: b, label: "", base: {mode: "skim", auto: true}};
  assert.equal(tools.peakLevel(times, y, p), tools.backgroundLevel(times, y, a, b));
  assert.deepEqual(tools.peakBase(times, y, {...p, base: {mode: "skim", auto: false, level: 100}}), {level: 100, skim: true});
  assert.equal(tools.peakBase(times, y, {...p, base: {mode: "level", auto: false, level: 100}}), 100);
  assert.equal(tools.peakBase(times, y, {...p, base: undefined}), undefined);
  const data = JSON.parse(JSON.stringify(tools.project([p, {...p, id: 2, base: {mode: "skim", auto: false, level: 100}}], [r])));
  assert.equal(data.peaks[0].base.mode, "skim"); assert.ok(Number.isFinite(data.peaks[0].base.level));
  const back = tools.restore(data, [r]);
  assert.deepEqual(back.map(q => q.base), [{mode: "skim", auto: true}, {mode: "skim", auto: false, level: 100}]);
  assert.throws(() => tools.restore({...data, peaks: [{...data.peaks[0], base: {mode: "skim", auto: false}}]}, [r]), /база/);
  const row = tools.csv(back, [r]).split("\r\n")[2].split(";");
  assert.equal(row[14], '"' + tools.skimMethod + '"'); assert.equal(row[16], '"100"');
  assert.equal(row[11], '"' + String(tools.integrate(times, y, a, b, {level: 100, skim: true}).area).replace(".", ",") + '"');
});
