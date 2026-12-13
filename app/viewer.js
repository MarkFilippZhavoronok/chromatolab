"use strict";
const runs=JSON.parse(document.getElementById("data").textContent);
const el=id=>document.getElementById(id);
const graph=el("graph");
const fmt=(n,d=2)=>n.toLocaleString("ru-RU",{maximumFractionDigits:d});
let run, mass, first, last, drag=null, layout;
let peaks=[], selected=null, mode="zoom", dirty=false;
let preview=null, batchMasses=new Set(), batchCustomized=false, importBusy=false;
let suggestion=null;
let baseMode="line";                  // baseline for new windows and the last global choice: line is a straight line through the limits, level is the background level (page default)
let autoOnly=false;                   // the annotation holds only the result of automatic processing on opening; the user changed nothing
const autoDone=new Set();             // series already processed automatically on opening (not processed again, e.g. after undo)
let autoShift=null, modeBeforePick="zoom", pickTarget="center";   // shift of the window center from the apex (automatic series detection); mode before "Point on the plot"
function clearSuggestion(){
  suggestion=null;el("suggestInfo").textContent="";el("proposal").hidden=true;
}
const past=[],future=[];
let labelEdit=null;
function snapshot(){
  return {peaks:peaks.map(p=>({...p})),plans:clonePlans(plans),calibration:cloneCalibration(calibration),source:run.source,mass,first,last,selected};
}
function historyButtons(){for(const id of ["undo","kineticUndo","calUndo"])el(id).disabled=!past.length;for(const id of ["redo","kineticRedo","calRedo"])el(id).disabled=!future.length}
function remember(){
  labelEdit=null;past.push(snapshot());if(past.length>25)past.shift();
  future.length=0;historyButtons();
}
function travel(from,to){
  if(!from.length)return;
  to.push(snapshot());
  const state=from.pop();
  peaks=state.peaks;plans=state.plans;calibration=state.calibration;labelEdit=null;syncBaseMode();
  el("runs").value=runs.findIndex(item=>item.source===state.source);
  selectRun();mass=state.mass;el("targetMass").value=mass;
  selected=state.selected;first=state.first;last=state.last;
  change();render();historyButtons();
}
el("undo").onclick=()=>travel(past,future);
el("redo").onclick=()=>travel(future,past);
function clearPreview(){
  preview=null;el("applyBatch").disabled=el("autoProcess").disabled=true;el("batchInfo").textContent="";el("fitInfo").textContent="";
}
// Channel noise from background stretches (PeakTools.channelNoise), to judge whether a preview window holds a peak.
const channelNoise=()=>PeakTools.channelNoise(run.channels[mass],run.seconds);
// How well a preview window fits a peak: ok means the peak is entirely inside, cut means the peak is cut by the window or merged with a neighboring signal,
// none means no noticeable peak. Only a visual hint.
const FIT_COLORS={ok:"#2f9e6e",cut:"#d19739",none:"#9aa7a4"};
function windowFit(signal,entry,noise){
  const v=[];
  for(let i=entry.start;i<=entry.end;i++){let sum=0,count=0;for(let j=Math.max(entry.start,i-2);j<=Math.min(entry.end,i+2);j++){sum+=signal[j];count++}v.push(sum/count)}
  const lo=Math.min(...v),top=Math.max(...v);
  // The apex is the interior maximum with the largest prominence (height above the higher of the minima on both sides):
  // this way the slope of a neighboring signal at the window edge and small wiggles on it are not taken for a peak.
  const lowLeft=[],lowRight=[];
  for(let k=0,m=Infinity;k<v.length;k++){m=Math.min(m,v[k]);lowLeft.push(m)}
  for(let k=v.length-1,m=Infinity;k>=0;k--){m=Math.min(m,v[k]);lowRight[k]=m}
  let apex=-1,best=-Infinity;
  for(let k=3;k<v.length-3;k++){
    if(v[k]<v[k-1] || v[k]<v[k+1])continue;
    const prominence=v[k]-Math.max(lowLeft[k],lowRight[k]);
    if(prominence>best){best=prominence;apex=k}
  }
  if(apex<0)return {kind:top-lo<6*noise?"none":"cut",apex:entry.start+v.indexOf(top)};
  // A peak is cut (or merged with a neighboring signal) if on some side of the apex the signal in the window does not fall to the window background.
  const height=v[apex]-lo,edge=Math.max(lowLeft[apex],lowRight[apex])-lo;
  return {kind:height<6*noise?"none":edge>.15*height?"cut":"ok",apex:entry.start+apex};
}
const current=()=>peaks.find(p=>p.id===selected && p.source===run.source && p.mass===mass);
const channelPeaks=()=>peaks.filter(p=>p.source===run.source && p.mass===mass);
const notice=message=>{el("notice").textContent=message;el("kineticNotice").textContent=el("kineticsDialog").open?message:""};
const calc=p=>PeakTools.integrate(run.seconds, run.channels[mass], p.start, p.end, PeakTools.peakBase(run.seconds, run.channels[mass], p));
const baseFor=()=>baseMode==="level"?{mode:"level",auto:true}:undefined;
// The baseline choice in the list reflects the majority of annotation windows (after undo and after opening a file).
// Window baseline: line (no base field), level, or skim along a neighbor's tail (chosen only for individual windows).
const baseModeOf=p=>p.base?.mode==="level" || p.base?.mode==="skim"?p.base.mode:"line";
const baseTitles={level:"горизонталь на уровне фона",line:"прямая через сигнал на границах",
  skim:"срез по хвосту соседа — экспонента через сигнал на границах окна к уровню фона (для пика на хвосте или фронте соседнего пика)"};
// Change the window baseline; a manually set level is kept (for a skim it is the asymptote of the exponential).
function setBase(p,mode){
  if(baseModeOf(p)===mode)return false;
  if(mode==="line")delete p.base;
  else p.base=p.base?.auto===false?{mode,auto:false,level:p.base.level}:{mode,auto:true};
  return true;
}
function syncBaseMode(){
  const counted=peaks.filter(p=>baseModeOf(p)!=="skim");
  if(counted.length)baseMode=counted.filter(p=>p.base).length*2>=counted.length?"level":"line";
  el("baseMode").value=baseMode;
}
// The browser draft (draft.js) is written after every edit; JSON is for transfer and archiving.
function change(){calVersion++;clearPreview();dirty=true;autoOnly=false;scheduleDraft();
  notice(draftOk===false?"Разметка изменена. Скачайте JSON, чтобы продолжить после закрытия (черновик в этом браузере сохранить не удалось).":
    "Разметка изменена. Черновик сохраняется в этом браузере; для переноса на другой компьютер и архива скачайте JSON.")}
function showMode(value){
  mode=value;drag=null;
  el("zoomMode").setAttribute("aria-pressed",mode==="zoom");
  el("peakMode").setAttribute("aria-pressed",mode==="peak");
  el("pickCenter").setAttribute("aria-pressed",mode==="pick" && pickTarget==="center");
  el("pickShift").setAttribute("aria-pressed",mode==="pick" && pickTarget==="shift");
  el("pickSpan").setAttribute("aria-pressed",mode==="pick" && pickTarget==="span");
  if(!(mode==="pick" && pickTarget==="span"))spanStart=null;
  el("hint").textContent=mode==="zoom"?"Протяните по графику рамку, чтобы приблизить интервал.":
    mode==="pick" && pickTarget==="shift"?"Щёлкните по пику первой позиции серии на текущем канале: окна этого канала сдвинутся к нему. Повторное нажатие «⌖ Сдвиг канала» отменяет выбор.":
    mode==="pick" && pickTarget==="span"?"Щёлкните по первому пику серии, затем по последнему. Число позиций посчитается по примерному шагу из поля «Шаг», точный шаг — по двум вершинам. Повторное нажатие «⌖ Первый и последний пик» — отмена.":
    mode==="pick"?"Щёлкните по первому пику серии: время его вершины станет центром первого окна. Повторное нажатие «Указать на графике» — отмена.":
    "Протяните от начала пика до конца. Чтобы уточнить границу, потяните за её линию.";
}
function syncBatchChannel(){
  if(batchCustomized || preview)return;
  batchMasses=new Set([mass]);
  for(const button of el("batchMasses").children)button.setAttribute("aria-pressed",button.dataset.mass===mass);
}
function activateChannel(key){
  mass=key;el("targetMass").value=mass;selected=null;drag=null;
  render();
}
function render(){calVersion++;syncBatchChannel();clearSuggestion();restoreCandidate();renderOverlayControls();draw();panel();table();renderKinetics();renderCalibration();renderSummary()}
function svg(tag,attrs,caption){
  const node=document.createElementNS("http://www.w3.org/2000/svg",tag);
  for(const [key,value] of Object.entries(attrs)) node.setAttribute(key,value);
  if(caption!==undefined) node.textContent=caption;
  graph.append(node);
  return node;
}
function reset(){first=0;last=run.seconds.length-1;draw()}
function selectRun(){
  clearSuggestion();clearPreview();selected=null;drag=null;
  run=runs[+el("runs").value];
  el("channels").replaceChildren();
  const keys=Object.keys(run.channels).sort((a,b)=>a-b);
  mass=keys[0];
  batchCustomized=false;batchMasses=new Set([mass]);
  el("batchMasses").replaceChildren();
  for(const key of keys){
    const button=document.createElement("button");button.type="button";button.dataset.mass=key;button.textContent=fmt(+key,8);
    button.setAttribute("aria-pressed",batchMasses.has(key));
    button.onclick=()=>{
      batchCustomized=true;
      if(batchMasses.has(key))batchMasses.delete(key);else batchMasses.add(key);
      button.setAttribute("aria-pressed",batchMasses.has(key));previewBatch();
    };
    el("batchMasses").append(button);
  }
  el("targetMass").replaceChildren();
  for(const key of keys)el("targetMass").add(new Option(fmt(+key,8),key));
  for(const key of keys){
    const button=document.createElement("button");
    button.textContent=fmt(+key,8);button.dataset.mass=key;
    button.onclick=()=>activateChannel(key);
    el("channels").append(button);
  }
  renderOverlayControls();reset();panel();table();autoSeries(true);
}
// Automatic detection of an injection series in the record: fills the "Annotate injection series" panel and shows the windows at once.
// initial: call on opening a series; if it already has an annotation, the windows are not shown, only the values.
function autoSeries(initial){
  const result=SeriesTools.detectBest(run.seconds,run.channels);
  autoShift=null;
  if(result.reason){
    el("autoInfo").textContent="Автоопределение серии: "+result.reason+". Серию можно задать вручную: примерный шаг между инъекциями в поле «Шаг», затем «⌖ Первый и последний пик» и щелчки по первому и последнему пику серии. Отдельные пики файла (одна инъекция на файл) ищет раздел «Найти пики в записи».";
    // A file without a series (a standard, a single sample): significant peaks on all channels are searched right on opening.
    if(initial && result.single && el("autoOpen").checked && !autoDone.has(run.source) && !peaks.some(p=>p.source===run.source)){
      autoDone.add(run.source);el("singlePanel").open=true;findSinglePeaks(true);
    }
    return;
  }
  autoShift=result.shift;ensurePlan(result);
  el("center").value=+(result.center/60).toFixed(3);el("period").value=+result.period.toFixed(2);
  el("positions").value=result.count;el("width").value=result.width;el("omit").value=SeriesTools.omitText(result.omit);
  el("shifts").value=shiftsText(samplePlan()?.shifts);
  batchCustomized=true;batchMasses=new Set(Object.keys(run.channels));
  for(const b of el("batchMasses").children)b.setAttribute("aria-pressed",true);
  el("autoInfo").textContent="Значения определены автоматически по m/z "+fmt(+result.mass,8)+": пиков "+result.found+" на "+result.count+
    " позиций, шаг "+fmt(result.period,2)+" с"+(result.omit.length?", без пика позиции "+SeriesTools.omitText(result.omit):"")+
    ". Вершины отстоят от сетки в среднем на "+fmt(result.jitter.median,1)+" с, самое большее на "+fmt(result.jitter.max,1)+" с."+
    (result.joined?(result.joined.positions.length>1?" Позиции ":" Позиция ")+SeriesTools.omitText(result.joined.positions)+" (на m/z "+fmt(+result.mass,8)+
      " пика нет) "+(result.joined.positions.length>1?"взяты":"взята")+" в серию по пикам m/z "+result.joined.masses.map(k=>fmt(+k,8)).join(", ")+" через тот же шаг.":"")+
    " Выбраны все каналы. Проверьте цвет окон на графике, при необходимости поправьте значения и нажмите «Обработать автоматически»."+
    farChannels(result);
  if(!initial || !peaks.some(p=>p.source===run.source)){
    // When a series is opened, the channel from which the series was detected is shown: the windows are best visible on it.
    if(initial && result.mass!==mass)activateChannel(result.mass);
    previewBatch();el("batchPanel").open=true;
    if(initial && el("autoOpen").checked && !autoDone.has(run.source) && preview?.entries.length){
      autoDone.add(run.source);applyPlan(true,true);
    }
  }
}
// Window shift of individual channels: text "150: 35; 180: −20" ↔ {"150.0": 35, "180.0": -20}.
// The channel is looked up by m/z among the file's channels; the absolute shift is less than the interval; zero is not written.
function shiftsFromText(text){
  const out={},period=el("period").valueAsNumber;
  for(const part of String(text).split(/[;\n]/)){
    if(!part.trim())continue;
    const m=part.trim().replace(/[−–—]/g,"-").replace(/\s*с\.?$/,"").match(/^(\d+(?:[.,]\d+)?)\s*(?::|\s)\s*([-+]?\d+(?:[.,]\d+)?)$/);
    if(!m)throw new Error("Сдвиг окон каналов: «m/z: секунды» через «;», например 150: 35; 180: −20.");
    const value=+m[1].replace(",","."),shift=+m[2].replace(",",".");
    const key=Object.keys(run.channels).find(k=>Math.abs(+k-value)<1e-6);
    if(!key)throw new Error("Сдвиг окон каналов: в файле нет канала m/z "+m[1]+".");
    if(!(Math.abs(shift)<period))throw new Error("Сдвиг окон канала m/z "+m[1]+" должен быть меньше шага серии.");
    if(shift)out[key]=shift;
  }
  return out;
}
const signed=(v,d=1)=>(v>0?"+":v<0?"−":"")+fmt(Math.abs(v),d);
function shiftsText(shifts){return Object.entries(shifts??{}).map(([k,v])=>fmt(+k,8)+": "+signed(v)).join("; ")}
// Hint after automatic detection: channels whose highest average peak (SeriesTools.channelPhase) lies at the edge
// of the windows or between them. The windows are not moved automatically: which channel peak is the species is known to the user.
function farChannels(result){
  const plan=samplePlan(),far=[];
  for(const key of Object.keys(run.channels)){
    const shift=SampleTools.shiftOf(plan,key);
    const phase=SeriesTools.channelPhase(run.seconds,run.channels[key],{center:result.center+shift,period:result.period,count:result.count,omit:result.omit});
    if(phase && phase.contrast>=.5 && Math.abs(phase.offset)>result.width/2-5)far.push(fmt(+key,8)+" ("+signed(phase.offset,0)+" с)");
  }
  return far.length?" На m/z "+far.join(", ")+" самый высокий в среднем по позициям пик лежит у края окон или между ними (в скобках — "+
    "расстояние от центра окна). Если это пик вещества канала, сдвиньте окна канала: «⌖ Сдвиг канала» и щелчок по его пику "+
    "в первой позиции серии или число в поле «Сдвиг окон каналов».":"";
}
function pickChannelShift(i){
  const times=run.seconds,signal=run.channels[mass],dt=(times.at(-1)-times[0])/(times.length-1),period=el("period").valueAsNumber;
  const reach=Math.max(2,Math.min(Math.round((last-first)*.02),Math.round(.3*(period||60)/dt)));
  let apex=i;
  for(let k=Math.max(0,i-reach);k<=Math.min(times.length-1,i+reach);k++)if(signal[k]>signal[apex])apex=k;
  const center=el("center").valueAsNumber*60,shift=Math.round((times[apex]+(autoShift??0)-center)*10)/10;
  showMode(modeBeforePick);
  if(!Number.isFinite(center) || !(period>0) || !(Math.abs(shift)<period)){
    el("autoInfo").textContent="Сдвиг не задан: щёлкните по пику первой позиции серии на этом канале (не дальше одного шага от центра первого окна).";
    draw();return;
  }
  let shifts={};
  try{shifts=shiftsFromText(el("shifts").value)}catch{}
  if(shift)shifts[mass]=shift;else delete shifts[mass];
  el("shifts").value=shiftsText(shifts);
  previewBatch();
  el("autoInfo").textContent="Окна m/z "+fmt(+mass,8)+" сдвинуты на "+signed(shift)+" с от окон серии: первое окно канала — у вершины "+
    fmt(times[apex]/60,4)+" мин. Проверьте окна на графике и нажмите «Обработать автоматически».";
}
// Apex near a click: the highest point of the current channel within 2 % of the visible range (no farther than 0.3 interval).
function apexNear(i){
  const times=run.seconds,signal=run.channels[mass],dt=(times.at(-1)-times[0])/(times.length-1);
  const reach=Math.max(2,Math.min(Math.round((last-first)*.02),Math.round(.3*(el("period").valueAsNumber||60)/dt)));
  let apex=i;
  for(let k=Math.max(0,i-reach);k<=Math.min(times.length-1,i+reach);k++)if(signal[k]>signal[apex])apex=k;
  return apex;
}
function pickFirstPeak(i){
  const times=run.seconds,apex=apexNear(i),shift=autoShift??0;
  el("center").value=+((times[apex]+shift)/60).toFixed(3);
  showMode(modeBeforePick);previewBatch();
  el("autoInfo").textContent="Первый центр задан по вершине "+fmt(times[apex]/60,4)+" мин"+
    (shift?" со сдвигом окна на "+fmt(shift,1)+" с в сторону хвоста пика":"")+". Проверьте цвет окон на графике.";
}
// Manual series from two clicks: the first and last peaks of the series and the approximate interval from the "Interval" field give
// the number of positions (span / approximate interval, rounded, + 1) and the exact interval (span / (positions − 1)).
// For a series that automatic detection did not find (few injections, large scatter, pauses) or found wrongly.
let spanStart=null;
function pickSpan(i){
  const t=run.seconds[apexNear(i)];
  if(spanStart===null){
    spanStart=t;
    el("hint").textContent="Первый пик серии — "+fmt(t/60,4)+" мин. Теперь щёлкните по последнему пику серии. Повторное нажатие «⌖ Первый и последний пик» — отмена.";
    draw();return;
  }
  const a=Math.min(spanStart,t),b=Math.max(spanStart,t),step=el("period").valueAsNumber;
  spanStart=null;showMode(modeBeforePick);
  if(!(step>0) || b-a<step/2){
    el("autoInfo").textContent="Серия не задана: "+(step>0?"между пиками меньше половины шага ("+fmt(b-a,1)+" с). Щёлкните по первому и последнему пику серии.":
      "сначала введите в поле «Шаг» примерный шаг между инъекциями в секундах (например, 150 для 2,5 мин).");
    draw();return;
  }
  const count=Math.round((b-a)/step)+1,period=(b-a)/(count-1),shift=autoShift??0,width=el("width").valueAsNumber;
  el("center").value=+((a+shift)/60).toFixed(3);el("period").value=+period.toFixed(2);el("positions").value=count;
  if(!(width>0) || width>.9*period)el("width").value=Math.max(5,5*Math.floor(.9*period/5));
  previewBatch();
  el("autoInfo").textContent="Серия задана по двум пикам: первый "+fmt(a/60,4)+" мин, последний "+fmt(b/60,4)+" мин, позиций "+count+
    ", шаг "+fmt(period,2)+" с (примерный шаг был "+fmt(step,2)+" с"+(Math.abs(period-step)>.1*step?"; точный отличается больше чем на 10 % — проверьте число позиций":"")+
    "). Позиции без инъекции укажите в «Пропустить позиции». Проверьте окна на графике.";
}
function draw(){
  if(!run)return;
  const times=run.seconds, signal=run.channels[mass];
  graph.replaceChildren();el("point").textContent="";
  el("heading").textContent="m/z "+fmt(+mass,8);
  const sign={"Positive Polarity":"положительная","Negative Polarity":"отрицательная"}[run.polarity];
  el("meta").textContent=(sign?"Полярность "+sign+" · ":"")+fmt(times.length,0)+" сканов";
  for(const b of el("channels").children)b.setAttribute("aria-pressed",b.dataset.mass===mass);
  const w=Math.max(graph.clientWidth,240),h=graph.clientHeight,l=w<600?62:82,r=w-16;
  const legend=overlayLegendLayout(l,r,"Интенсивность · "+run.unit),t=32+legend.extra,b=h-52;
  graph.setAttribute("viewBox",[0,0,w,h].join(" "));
  let low=signal[first],high=low;
  for(let i=first;i<=last;i++){low=Math.min(low,signal[i]);high=Math.max(high,signal[i])}
  const extent=overlayExtent(times[first],times[last]);
  if(extent){low=Math.min(low,extent.low);high=Math.max(high,extent.high)}
  let peak=current();
  if(drag?.edge && peak)peak={...peak,[drag.edge]:drag.index};
  if(drag?.type==="peak" && drag.index!==drag.anchor){
    peak={start:Math.min(drag.index,drag.anchor),end:Math.max(drag.index,drag.anchor),base:baseFor()};
  }
  const metrics=peak ? calc(peak) : null;
  if(peak && peak.end>=first && peak.start<=last){
    const y0=metrics.baseline(Math.max(first,peak.start)), y1=metrics.baseline(Math.min(last,peak.end));
    low=Math.min(low,y0,y1);high=Math.max(high,y0,y1);
  }
  const pad=(high-low)*.04 || Math.max(1,Math.abs(high)*.01);
  // Reserve space above the trace for area labels when a window is enlarged.
  const labelSpace=showAreas() && channelPeaks().some(q=>q.end>=first && q.start<=last &&
    (times[Math.min(q.end,last)]-times[Math.max(q.start,first)])/(times[last]-times[first])*(r-l)>54);
  low-=pad;high+=labelSpace ? pad*Math.max(1,530/Math.max(100,b-t)) : pad;
  const x=i=>l+(times[i]-times[first])/(times[last]-times[first])*(r-l);
  const y=v=>b-(v-low)/(high-low)*(b-t);
  const ticks=Math.min(9,Math.max(2,Math.floor((r-l)/100)));
  const axisDigits=Math.min(9,Math.max(0,Math.ceil(-Math.log10((high-low)/4))+1));
  for(let k=0;k<=4;k++){
    const v=low+(high-low)*k/4, yy=y(v);
    svg("line",{x1:l,x2:r,y1:yy,y2:yy,stroke:"#dce6e3"});
    svg("text",{x:l-6,y:yy+4,"text-anchor":"end"},axisLabel(v,axisDigits,w<600?7:10));
  }
  for(let k=0;k<=ticks;k++){
    const xx=l+(r-l)*k/ticks;
    const time=times[first]+(times[last]-times[first])*k/ticks;
    svg("text",{x:xx,y:b+19,"text-anchor":k===ticks?"end":"middle"},fmt(time/60,Math.min(9,Math.max(3,Math.ceil(-Math.log10((times[last]-times[first])/60/ticks))+1))));
  }
  svg("text",{x:l,y:16},"Интенсивность · "+run.unit);
  svg("text",{x:(l+r)/2,y:h-5,"text-anchor":"middle"},"Время, мин");
  if(preview){
    const noise=channelNoise(),counts={ok:0,cut:0,none:0};
    for(const entry of preview.entries){
      if(entry.mass!==mass)continue;
      const fit=windowFit(signal,entry,noise);counts[fit.kind]++;
      if(entry.end<first || entry.start>last)continue;
      const a=x(Math.max(first,entry.start)),right=x(Math.min(last,entry.end));
      svg("rect",{x:a,y:t,width:Math.max(1,right-a),height:b-t,fill:FIT_COLORS[fit.kind],opacity:.2});
      if(fit.kind!=="none" && fit.apex>=first && fit.apex<=last)
        svg("circle",{cx:x(fit.apex),cy:y(signal[fit.apex]),r:3.5,fill:FIT_COLORS[fit.kind],stroke:"white"});
    }
    el("fitInfo").textContent=counts.ok+counts.cut+counts.none?"Окна на m/z "+fmt(+mass,8)+": зелёные — пик целиком внутри ("+counts.ok+
      "), жёлтые — пик обрезан окном или слит с соседним сигналом ("+counts.cut+"), серые — заметного пика нет ("+counts.none+
      "). Точка — вершина в окне. Другой канал — кнопкой m/z над графиком.":"";
  }
  // The area of each channel window is shaded the way it enters the computation: above the baseline it is added, below it is subtracted.
  const areas=showAreas(),labels=[],own=channelPeaks();
  el("areaLegend").hidden=!own.length;el("areaLegend").setAttribute("data-areas",areas?"on":"off");
  el("legendBackground").hidden=!own.some(p=>p.review==="background");
  I18n.protect(el("legendNumbers"),concShown()?speciesFor(mass).name:null,I18n.customUnit(concShown()?calibration.unit:run.unit));
  el("legendNumbers").textContent=concShown()?"число над окном — концентрация ("+speciesFor(mass).name+", "+calibration.unit+"), при увеличении":
    "число над окном — площадь, "+run.unit+" × с (при увеличении)";
  for(const item of own){
    if(item.id===selected || item.end<first || item.start>last)continue;
    const a=x(Math.max(item.start,first)), z=x(Math.min(item.end,last));
    svg("rect",{x:a,y:t,width:Math.max(1,z-a),height:b-t,fill:"#72ae90",opacity:areas?.07:.12});
    svg("line",{x1:a,x2:z,y1:t,y2:t,stroke:"#639f88","stroke-width":3});
    if(areas)labels.push(paintArea(item,calc(item),x,y,t));
  }
  if(suggestion && !drag){
    for(const i of [suggestion.start,suggestion.end]){
      if(i>=first && i<=last)svg("line",{x1:x(i),x2:x(i),y1:t,y2:b,stroke:"#74439b","stroke-width":2,"stroke-dasharray":"6 3"});
    }
  }
  if(peak && peak.start<=last && peak.end>=first){
    paintPeak(peak,metrics,x,y,t,b);
    if(areas)labels.push(areaLabel(peak,metrics,x,y,t,true));
  }
  const view={l,r,t,b,t0:times[first],t1:times[last],x:time=>l+(time-times[first])/(times[last]-times[first])*(r-l),y};
  drawOverlays(view);
  svg("polyline",{points:tracePoints(signal,x,y,r-l),stroke:"#11756a","stroke-width":1.5,fill:"none"});
  for(const label of labels)if(label)svg("text",label.attrs,label.text);
  drawOverlayLegend(legend);
  const cursor=svg("line",{y1:t,y2:b,stroke:"#658786","stroke-dasharray":"3 4",visibility:"hidden"});
  if(drag?.type==="zoom"){
    const left=Math.min(x(drag.anchor),x(drag.index)), width=Math.abs(x(drag.anchor)-x(drag.index));
    svg("rect",{x:left,y:t,width,height:b-t,fill:"#137568",opacity:.13});
  }
  layout={l,r,t,b,x,cursor};
  if(drag && metrics)displayMetrics(metrics);
  const full=last-first===times.length-1;
  el("reset").disabled=el("pan").disabled=el("zoomOut").disabled=full;
  el("zoom").disabled=last-first<=1;
  el("pan").max=times.length-1-(last-first);el("pan").value=first;
  renderOverview(times,signal);
}
function tracePoints(signal,x,y,width){
  const points=[];
  const point=i=>points.push(x(i).toFixed(2)+","+y(signal[i]).toFixed(2));
  if(last-first<=4*width){
    for(let i=first;i<=last;i++)point(i);
  }else{
    // Show both extremes of each screen column in scan order.
    point(first);
    let bucket=Math.floor(x(first)),min=first,max=first;
    for(let i=first+1;i<=last;i++){
      const column=Math.floor(x(i));
      if(column!==bucket){
        point(Math.min(min,max));if(min!==max)point(Math.max(min,max));
        bucket=column;min=i;max=i;
      }else{
        if(signal[i]<signal[min])min=i;if(signal[i]>signal[max])max=i;
      }
    }
    point(Math.min(min,max));if(min!==max)point(Math.max(min,max));point(last);
  }
  return points.join(" ");
}
// Outline of the shaded area: rectangles per scan (as in areaPaths) are too heavy when the whole series is shown,
// so for dense data the extreme values of each screen column are used. Intersections with the baseline use linear
// interpolation between neighboring points. The baseline is linear in time in both methods, so the outline closes with a straight line.
function areaOutline(signal,baseline,from,to,x,y){
  const indices=[];
  if(to-from<=2*(x(to)-x(from))){
    for(let i=from;i<=to;i++)indices.push(i);
  }else{
    let bucket=Math.floor(x(from)),min=from,max=from;
    const flush=()=>{indices.push(Math.min(min,max));if(min!==max)indices.push(Math.max(min,max))};
    for(let i=from+1;i<=to;i++){
      const column=Math.floor(x(i)),d=signal[i]-baseline(i);
      if(column!==bucket){flush();bucket=column;min=max=i}
      else{if(d<signal[min]-baseline(min))min=i;if(d>signal[max]-baseline(max))max=i}
    }
    flush();if(indices.at(-1)!==to)indices.push(to);
  }
  const above=[],below=[];let previous=null,negative=false;
  for(const i of indices){
    const xi=x(i),base=baseline(i),d=signal[i]-base;
    if(previous && previous.d*d<0){
      const f=previous.d/(previous.d-d),point=(previous.x+(xi-previous.x)*f).toFixed(2)+","+y(previous.base+(base-previous.base)*f).toFixed(2);
      above.push(point);below.push(point);
    }
    above.push(xi.toFixed(2)+","+y(Math.max(signal[i],base)).toFixed(2));
    below.push(xi.toFixed(2)+","+y(Math.min(signal[i],base)).toFixed(2));
    if(d<0)negative=true;
    previous={x:xi,base,d};
  }
  const close=points=>"M"+x(from).toFixed(2)+","+y(baseline(from)).toFixed(2)+"L"+points.join(" ")+
    " "+x(to).toFixed(2)+","+y(baseline(to)).toFixed(2)+"Z";
  return [close(above),negative?close(below):""];
}
const showAreas=()=>el("showAreas").checked;
// Window baseline line: a segment for level and straight line, a curve for a tail skim (at most ~300 points).
function basePath(m,from,to,x,y){
  if(!m.skim || m.level===null)return "M"+x(from).toFixed(2)+","+y(m.baseline(from)).toFixed(2)+"L"+x(to).toFixed(2)+","+y(m.baseline(to)).toFixed(2);
  const step=Math.max(1,Math.ceil((to-from)/300)),points=[];
  for(let i=from;i<to;i+=step)points.push(x(i).toFixed(2)+","+y(m.baseline(i)).toFixed(2));
  points.push(x(to).toFixed(2)+","+y(m.baseline(to)).toFixed(2));
  return "M"+points.join("L");
}
function paintArea(p,m,x,y,top){
  const from=Math.max(first,p.start),to=Math.min(last,p.end);
  if(x(to)-x(from)<1)return null;
  const [above,below]=areaOutline(run.channels[mass],m.baseline,from,to,x,y);
  svg("path",{d:above,fill:p.review==="background"?"#8f9b98":"#2f9e6e",opacity:.36,class:"area-fill"});
  if(below)svg("path",{d:below,fill:"#3f6fc4",opacity:.34,class:"area-fill negative"});
  svg("path",{d:basePath(m,from,to,x,y),fill:"none",stroke:"#a3552d","stroke-width":1.1,"stroke-dasharray":"4 3",opacity:.8});
  return areaLabel(p,m,x,y,top,false);
}
// Area label above the window if the window is wide enough on screen for the number.
function areaLabel(p,m,x,y,top,chosen){
  const from=Math.max(first,p.start),to=Math.min(last,p.end);
  const conc=concShown()?concOf(p):null;
  const text=conc?(conc.value===null?"—":concText(conc.value)+" "+conc.unit):fmt(m.area,Math.abs(m.area)>=100?0:2),width=6.4*text.length+8;
  if(x(to)-x(from)<width)return null;
  const apex=m.apex!==null && m.apex>=from && m.apex<=to?m.apex:null;
  const above=apex===null?top:Math.min(y(run.channels[mass][apex]),y(m.baseline(apex)));
  return {text,attrs:{x:(x(from)+x(to))/2,y:Math.max(top+11,above-7),"text-anchor":"middle",
    class:"area-label"+(chosen?" chosen":"")+(p.review==="background"?" background":"")}};
}
function nearest(event){
  const rect=graph.getBoundingClientRect();
  const p=Math.max(0,Math.min(1,((event.clientX-rect.left)*graph.viewBox.baseVal.width/rect.width-layout.l)/(layout.r-layout.l)));
  return scanAt(run.seconds[first]+p*(run.seconds[last]-run.seconds[first]));
}
function paintPeak(p,m,x,y,top,bottom){
  const from=Math.max(first,p.start),to=Math.min(last,p.end);
  const signal=run.channels[mass];
  svg("rect",{x:x(from),y:top,width:Math.max(1,x(to)-x(from)),height:bottom-top,fill:"#f4ad45",opacity:.085});
  areaPaths(signal,m.baseline,from,to,x,y).forEach((d,i)=>{if(d)svg("path",{d,fill:i?"#adcaf2":"#99d6bc"})});
  svg("path",{d:basePath(m,from,to,x,y),fill:"none",stroke:"#a3552d","stroke-width":1.8,"stroke-dasharray":"5 3"});
  for(const i of [p.start,p.end]){
    if(i<first || i>last)continue;
    svg("line",{x1:x(i),x2:x(i),y1:top,y2:bottom,stroke:"#ac572e","stroke-dasharray":"3 3"});
    if(x(to)-x(from)>32 && (mode==="zoom" || mode==="peak")){
      const handle=svg("rect",{x:x(i)-6,y:top,width:12,height:18,rx:4,fill:"#a95123",stroke:"white"});
      handle.style.cursor="ew-resize";
      svg("path",{d:"M"+(x(i)-1.5)+" "+(top+5)+"v8m3 -8v8",stroke:"white",fill:"none","pointer-events":"none"});
    }
    svg("circle",{cx:x(i),cy:y(signal[i]),r:4.5,fill:"#a3552d",stroke:"white"});
  }
}
function graphPosition(event){
  const rect=graph.getBoundingClientRect();
  return {x:(event.clientX-rect.left)*graph.viewBox.baseVal.width/rect.width,
          y:(event.clientY-rect.top)*graph.viewBox.baseVal.height/rect.height};
}
function boundaryIndex(edge,i,p){
  return edge==="start"?Math.max(0,Math.min(p.end-1,i)):Math.min(run.seconds.length-1,Math.max(p.start+1,i));
}
graph.onpointerdown=e=>{
  if(e.button!==0 || drag)return;
  const pos=graphPosition(e);
  if(pos.x<layout.l || pos.x>layout.r || pos.y<layout.t || pos.y>layout.b)return;
  const anchor=nearest(e),p=current();
  let edge=null;
  if(p && (mode==="peak" || (mode==="zoom" && pos.y<=layout.t+18 && layout.x(Math.min(last,p.end))-layout.x(Math.max(first,p.start))>32))){
    edge=["start","end"].filter(k=>p[k]>=first && p[k]<=last && Math.abs(layout.x(p[k])-pos.x)<=8)
      .sort((a,b)=>Math.abs(layout.x(p[a])-pos.x)-Math.abs(layout.x(p[b])-pos.x))[0];
  }
  drag={type:edge?"edge":mode,edge,anchor,index:edge?p[edge]:anchor,pointer:e.pointerId};
  graph.setPointerCapture(e.pointerId);
};
graph.onpointermove=e=>{
  const i=nearest(e);
  if(drag){
    if(drag.pointer!==e.pointerId)return;
    const index=drag.edge?boundaryIndex(drag.edge,i,current()):i;
    if(index!==drag.index){drag.index=index;draw()}
  }
  const x=layout.x(i);
  layout.cursor.setAttribute("x1",x);layout.cursor.setAttribute("x2",x);
  layout.cursor.setAttribute("visibility","visible");
  const values=["m/z "+fmt(+mass,8)+": "+fmt(run.channels[mass][i],4),...overlayReadout(run.seconds[i])];
  el("point").textContent=fmt(run.seconds[i]/60,4)+" мин · "+values.join(" / ")+" "+run.unit;
};
graph.onpointerup=e=>{
  if(!drag || drag.pointer!==e.pointerId)return;
  const action=drag, i=nearest(e);
  drag=null;
  if(action.type==="pick"){({shift:pickChannelShift,span:pickSpan}[pickTarget]??pickFirstPeak)(i);return}
  if(action.edge){
    const p=current(), value=boundaryIndex(action.edge,i,p);
    moveBoundary(p,action.edge,value);
  }else if(i!==action.anchor){
    const a=Math.min(i,action.anchor), b=Math.max(i,action.anchor);
    if(action.type==="zoom"){first=a;last=b}else addPeak(a,b);
  }else{
    const hit=channelPeaks().filter(p=>p.start<=i && p.end>=i)
      .sort((a,b)=>(a.end-a.start)-(b.end-b.start) || a.id-b.id)[0];
    if(hit)selected=hit.id;
  }
  render();
};
graph.onpointercancel=graph.onlostpointercapture=()=>{if(drag){drag=null;render()}};
graph.onpointerleave=()=>{layout.cursor.setAttribute("visibility","hidden");el("point").textContent=""};
// Mouse wheel and trackpad pinch (ctrlKey) zoom at the cursor; a horizontal swipe or Shift+wheel pans.
graph.onwheel=e=>{
  if(!run || !layout)return;
  const pos=graphPosition(e);
  if(pos.x<layout.l || pos.x>layout.r || pos.y<layout.t || pos.y>layout.b)return;
  e.preventDefault();
  const n=run.seconds.length-1,span=last-first,unit=e.deltaMode===1?16:e.deltaMode===2?400:1;
  let dx=e.deltaX*unit,dy=e.deltaY*unit;
  if(e.shiftKey && !dx){dx=dy;dy=0}
  if(!e.ctrlKey && Math.abs(dx)>Math.abs(dy)){
    const step=Math.round(dx/(layout.r-layout.l)*span);
    if(!step)return;
    first=Math.max(0,Math.min(n-span,first+step));last=first+span;draw();return;
  }
  const anchor=nearest(e),share=(anchor-first)/Math.max(1,span);
  const next=Math.round(Math.max(10,Math.min(n,span*Math.exp(dy*(e.ctrlKey?.01:.0015)))));
  if(next===span)return;
  first=Math.max(0,Math.min(n-next,Math.round(anchor-share*next)));last=first+next;draw();
};
function addPeak(start,end,origin="manual"){
  remember();
  const id=peaks.reduce((max,p)=>Math.max(max,p.id),0)+1;
  const base=baseFor();
  peaks.push({id,source:run.source,mass,start,end,label:"",origin,...(base?{base}:{})});
  selected=id;change();
}
function displayMetrics(m){
  el("area").textContent=fmt(m.area,4);el("rt").textContent=m.apex===null?"—":fmt(run.seconds[m.apex]/60,4);
  I18n.protect(el("areaUnit"),I18n.customUnit(run.unit));
  el("areaUnit").textContent=run.unit+" × с";
  const p=current(),conc=p && !drag?concOf(p):null;
  el("concBox").hidden=!conc;
  if(conc){
    el("conc").textContent=conc.value===null?"—":concText(conc.value);I18n.protect(el("concUnit"),conc.name,I18n.customUnit(conc.unit));el("concUnit").textContent=conc.unit+" · "+conc.name;
    el("concHow").textContent=(conc.value===null?"Не пересчитано: ":"Пересчёт: ")+conc.how+".";
    el("concNote").hidden=!conc.note;el("concNote").textContent=conc.note?"Внимание: "+conc.note+".":"";
  }
}
function panel(){
  const p=current();
  el("blank").hidden=!!p;el("editor").hidden=!p;
  if(!p)return;
  displayMetrics(calc(p));
  const level=PeakTools.peakLevel(run.seconds,run.channels[mass],p),kind=baseModeOf(p);
  el("levelBox").hidden=level===undefined;
  el("baseInfo").textContent="База площади этого окна: "+baseTitles[kind]+". Для всех окон — список «База площади» над карточками окон.";
  el("windowBase").value=kind;
  if(level!==undefined){
    el("levelLabel").textContent=kind==="skim"?"Уровень фона (к нему спадает экспонента)":"Уровень базы";
    if(document.activeElement!==el("level"))el("level").value=+level.toPrecision(7);
    el("levelAuto").disabled=p.base.auto!==false;
    el("levelInfo").textContent=p.base.auto===false?"Уровень задан вручную.":
      "Средний фон около окна (±30 с от границ), пересчитывается при изменении границ.";
  }
  el("label").value=p.autoLabel?I18n.t(p.label):p.label;
  el("review").value=p.review??"manual";
  el("prior").disabled=!neighbor(-1);el("next").disabled=!neighbor(1);
  for(const edge of ["start","end"]){
    const lower=edge==="start"?0:p.start+1,upper=edge==="end"?run.seconds.length-1:p.end-1;
    const field=el(edge);
    field.value=run.seconds[p[edge]];field.min=run.seconds[lower];field.max=run.seconds[upper];
    el(edge+"Prev").disabled=p[edge]<=lower;el(edge+"Next").disabled=p[edge]>=upper;
  }
}
function focusPeak(p){
  const margin=Math.max(2,Math.ceil((p.end-p.start)*.45));
  first=Math.max(0,p.start-margin);last=Math.min(run.seconds.length-1,p.end+margin);
}
function table(){
  const entries=reviewEntries(),list=visibleEntries(entries);
  el("rows").replaceChildren();el("count").textContent="· "+entries.length;
  el("csv").disabled=peaks.length===0;
  el("total").textContent="Всего в разметке: "+peaks.length;
  const asConc=concShown();
  I18n.protect(el("areaHeader"),I18n.customUnit(asConc?calibration.unit:run.unit));
  el("areaHeader").textContent=asConc?"Концентрация, "+calibration.unit:"Площадь, "+run.unit+" × с";
  for(const {p,a:m,notes,concentration} of list){
    const tr=document.createElement("tr"), button=document.createElement("button");
    if(p.id===selected)tr.className="active";
    button.textContent="№ "+p.id;
    button.setAttribute("aria-label","Открыть пик "+p.id);button.setAttribute("aria-pressed",p.id===selected);
    button.onclick=()=>{selected=p.id;focusPeak(p);render()};
    tr.insertCell().append(button);
    for(const v of [p.label||"—",PeakTools.states[p.review??"manual"],fmt(run.seconds[p.start]/60,4),fmt(run.seconds[p.end]/60,4),
                    m.apex===null?"—":fmt(run.seconds[m.apex]/60,4),asConc?concText(concentration?.value):fmt(m.area,4),
                    m.sensitivity===null?"—":fmt(m.sensitivity,1),notes.join(", ")||"—"]){
      const cell=tr.insertCell();cell.textContent=v;if(v===p.label&&!p.autoLabel)cell.setAttribute("translate","no");
    }
    el("rows").append(tr);
  }
  renderReview(entries);
}
function scanAt(time){return PeakTools.nearestScan(run.seconds,time)}
function moveBoundary(p,edge,index){
  if(index===p[edge])return;
  remember();p[edge]=index;p.origin="manual";
  if(p.review==="checked")p.review="draft";
  change();
}
for(const edge of ["start","end"]){
  const field=el(edge);
  field.onchange=()=>{
    const p=current(),value=field.valueAsNumber;
    if(!Number.isFinite(value) || value<Number(field.min) || value>Number(field.max)){
      notice("Граница должна находиться внутри серии и сохранять порядок сканов.");panel();return;
    }
    const index=scanAt(value);
    moveBoundary(p,edge,index);
    render();
  };
  for(const [suffix,delta] of [["Prev",-1],["Next",1]]){
    el(edge+suffix).onclick=()=>{const p=current();moveBoundary(p,edge,boundaryIndex(edge,p[edge]+delta,p));render()};
  }
}
el("create").onsubmit=e=>{
  e.preventDefault();
  const a=el("from").valueAsNumber*60,b=el("to").valueAsNumber*60;
  if(!Number.isFinite(a) || !Number.isFinite(b) || a<run.seconds[0] || b>run.seconds.at(-1) || scanAt(a)>=scanAt(b)){
    notice("Введите интервал внутри серии, охватывающий минимум два разных скана.");return;
  }
  addPeak(scanAt(a),scanAt(b));focusPeak(current());showMode("peak");render();
};
el("copy").onsubmit=e=>{
  e.preventDefault();
  const p=current(),target=el("targetMass").value,offset=el("offset").valueAsNumber;
  const times=run.seconds,a=times[p.start]+offset,b=times[p.end]+offset;
  if(!Number.isFinite(offset) || a<times[0] || b>times.at(-1) || scanAt(a)>=scanAt(b)){
    notice("После сдвига окно должно целиком помещаться в серии и содержать два разных скана.");return;
  }
  const start=scanAt(a),end=scanAt(b);
  if(peaks.some(other=>other.source===run.source && other.mass===target && other.start===start && other.end===end)){
    notice("На этом канале уже есть окно с такими границами.");return;
  }
  addPeak(start,end,"copy");peaks.at(-1).mass=target;mass=target;
  if(offset===0){current().label=p.label;if(p.autoLabel)current().autoLabel=true}
  focusPeak(current());showMode("peak");render();
  notice("Окно скопировано. Проверьте границы по кривой и сохраните разметку.");
};
el("label").onblur=()=>{labelEdit=null};
el("label").oninput=e=>{
  const p=current();
  if(labelEdit!==p.id){remember();labelEdit=p.id}
  delete p.autoLabel;p.label=e.target.value;change();table();
};
el("focus").onclick=()=>{focusPeak(current());draw()};
el("remove").onclick=()=>{
  if(!confirm(I18n.t("Удалить выбранный пик № {id}?",{id:selected})))return;
  remember();peaks=peaks.filter(p=>p.id!==selected);selected=null;change();render();
};
function download(content,name,type){
  const url=URL.createObjectURL(new Blob([content],{type})),link=document.createElement("a");
  link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
el("save").onclick=()=>{
  const data=PeakTools.project(peaks,runs),saved=SampleTools.serialize(plans,peaks.map(p=>p.source)),cal=serializeCalibration();
  if(saved.length)data.samples=saved;
  if(cal)data.calibration=cal;
  download(JSON.stringify(data,null,2),"ChromatoLab-peaks.json","application/json");
  dirty=false;notice("Разметка подготовлена к скачиванию. Сохраните файл JSON.");
};
// Additional CSV columns: samples (kinetics.js) and concentrations (calibration.js), if present.
function extraColumns(){
  const parts=[sampleColumns(),concentrationColumns()].filter(Boolean);
  return parts.length?{header:parts.flatMap(x=>x.header),cells:(p,r)=>parts.flatMap(x=>x.cells(p,r))}:null;
}
el("csv").onclick=()=>download(PeakTools.csv(peaks,runs,exportAnnotator(),extraColumns()),"ChromatoLab-peaks.csv","text/csv;charset=utf-8");
el("load").onclick=()=>el("file").click();
el("file").onchange=async e=>{
  const file=e.target.files[0];e.target.value="";if(!file)return;
  try{
    let data;
    try{data=JSON.parse(await file.text())}catch{throw new Error("Не удалось прочитать файл JSON.")}
    const next=PeakTools.restore(data,runs),nextPlans=SampleTools.restore(data,runs),nextCalibration=restoreCalibration(data.calibration);
    if(peaks.length && !autoOnly && !confirm(I18n.t("Заменить всю текущую разметку ({now}) записями из файла ({next})?",{now:peaks.length,next:next.length})))return;
    // An annotation from a file is the user's work, not automatic processing: the next load will ask for confirmation,
    // and the browser draft will be updated (draft.js).
    remember();clearPreview();candidates.clear();searched.clear();peaks=next;selected=null;dirty=false;autoOnly=false;syncBaseMode();scheduleDraft();
    for(const [source,plan] of nextPlans)plans.set(source,plan);
    if(nextCalibration){calibration=nextCalibration;refitAll();concView=true}
    if(next.length){
      const p=next[0];el("runs").value=runs.findIndex(r=>r.source===p.source);
      selectRun();mass=p.mass;el("targetMass").value=mass;selected=p.id;focusPeak(p);showMode("peak");
    }
    render();notice("Разметка открыта. Записей: "+next.length+".");
  }catch(error){notice(error.message)}
};
// Warning on closing only if the work could not be written to the browser draft (draft.js).
window.addEventListener("beforeunload",e=>{if(dirty && !flushDraft()){e.preventDefault();e.returnValue=""}});
el("zoomMode").onclick=()=>{showMode("zoom");draw()};
el("peakMode").onclick=()=>{showMode("peak");draw()};
el("zoom").onclick=()=>{const span=Math.max(1,Math.floor((last-first)/2));first+=Math.floor((last-first-span)/2);last=first+span;draw()};
el("zoomOut").onclick=()=>{
  const n=run.seconds.length-1,span=Math.min(n,(last-first)*2);
  first=Math.max(0,Math.min(n-span,Math.round((first+last)/2-span/2)));last=first+span;draw();
};
for(const [button,target] of [["pickCenter","center"],["pickShift","shift"],["pickSpan","span"]])el(button).onclick=()=>{
  if(mode==="pick" && pickTarget===target)showMode(modeBeforePick);
  else{if(mode!=="pick")modeBeforePick=mode;pickTarget=target;showMode("pick");graph.scrollIntoView?.({behavior:"smooth",block:"center"})}
  draw();
};
el("autoSeries").onclick=()=>autoSeries(false);
el("level").onchange=e=>{
  const p=current(),value=e.target.valueAsNumber;
  if(!p || !Number.isFinite(value)){panel();return}
  remember();p.base={mode:baseModeOf(p)==="skim"?"skim":"level",auto:false,level:value};candidates.delete(p.id);change();render();
};
el("windowBase").onchange=e=>{
  const p=current(),next=e.target.value;
  if(!p || !Object.hasOwn(baseTitles,next) || baseModeOf(p)===next){panel();return}
  remember();setBase(p,next);
  if(candidates.has(p.id)){if(SeriesTools.fresh(candidates.get(p.id),p))storeCandidate(p);else candidates.delete(p.id)}
  change();render();
  notice("База окна — "+baseTitles[next]+". «Отменить» вернёт прежнюю.");
};
el("levelAuto").onclick=()=>{const p=current();if(!p)return;remember();p.base={mode:baseModeOf(p)==="skim"?"skim":"level",auto:true};candidates.delete(p.id);change();render()};
// Global baseline choice: changes all annotation windows in one undo step. Boundary proposals are recomputed
// because their area is computed with the same baseline.
el("baseMode").onchange=e=>{
  const next=e.target.value;
  // Windows with a skim along a neighbor's tail are a per-peak decision; the global choice does not change them.
  const skims=peaks.filter(p=>baseModeOf(p)==="skim").length;
  if(next===baseMode && peaks.every(p=>[next,"skim"].includes(baseModeOf(p)))){store("baseMode",next);return}
  remember();baseMode=next;el("baseMode").value=next;store("baseMode",next);
  let changed=0;
  for(const p of peaks){
    if(next==="level" && !p.base){p.base={mode:"level",auto:true};changed++}
    if(next==="line" && p.base?.mode==="level"){delete p.base;changed++}
  }
  for(const id of [...candidates.keys()]){
    const p=peaks.find(q=>q.id===id);
    if(p?.source===run.source && SeriesTools.fresh(candidates.get(id),p))storeCandidate(p);else candidates.delete(id);
  }
  change();render();
  notice((next==="level"?"База площади — уровень фона":"База площади — прямая через границы")+". Изменено окон: "+changed+
    (skims?". Окна со срезом по хвосту соседа ("+skims+") не изменены":"")+". «Отменить» вернёт прежнюю базу.");
};
// The "process on opening" choice and the collapsed hint are remembered in the browser (if storage is available).
const stored=(key,fallback)=>{try{return localStorage.getItem("chromatolab."+key)??fallback}catch{return fallback}};
const store=(key,value)=>{try{localStorage.setItem("chromatolab."+key,value)}catch{}};
el("autoOpen").checked=stored("autoOpen",el("autoOpen").checked?"1":"0")==="1";
el("autoOpen").onchange=e=>store("autoOpen",e.target.checked?"1":"0");
el("guide").open=stored("guide","closed")==="open";
el("helpToggle").setAttribute("aria-expanded",el("guide").open);
el("helpToggle").onclick=()=>{el("guide").open=!el("guide").open};
// Default: the background level (selected in the page markup). In the DOM stub of the tests the value is empty: straight line through the limits.
baseMode=stored("baseMode",el("baseMode").value||"line")==="level"?"level":"line";el("baseMode").value=baseMode;
el("guide").ontoggle=e=>{store("guide",e.target.open?"open":"closed");el("helpToggle").setAttribute("aria-expanded",e.target.open)};
el("pan").oninput=e=>{const span=last-first;first=+e.target.value;last=first+span;draw()};
el("reset").onclick=reset;
function runOptions(){
  el("runs").replaceChildren();
  const names=new Set(),repeated=new Set();
  for(const item of runs){if(names.has(item.name))repeated.add(item.name);names.add(item.name)}
  runs.forEach((s,i)=>{
    const label=repeated.has(s.name)?s.name+" · "+s.source.slice(0,8):s.name;
    el("runs").add(dataOption(label,String(i)));
  });
}
function displayWorkspace(){
  const empty=!runs.length;
  el("actions").hidden=empty;el("welcome").hidden=!empty;el("workspace").hidden=empty;
  el("load").disabled=el("save").disabled=empty;
  if(empty)el("csv").disabled=true;
}
async function importFiles(files){
  if(!files.length || importBusy)return;
  importBusy=true;el("demoOpen").disabled=el("addCDF").disabled=el("chooseCDF").disabled=true;
  notice("");
  const status=el("importStatus");status.hidden=false;status.dataset.ok="false";
  const issues=[];
  let added=0,duplicates=0,chosen=-1;const fresh=[];
  try{
    for(const file of files){
      I18n.protect(status,file.name);
      status.textContent="Чтение "+file.name+"…";
      try{
        const data=await SimCDF.read(file);
        let index=runs.findIndex(item=>item.source===data.source);
        if(index<0){index=runs.length;runs.push(data);added++;fresh.push(data.source)}else duplicates++;
        if(chosen<0)chosen=index;
      }catch(error){issues.push(file.name+" — "+error.message)}
    }
    if(chosen>=0){
      runOptions();el("runs").value=String(chosen);displayWorkspace();selectRun();offerDraft(fresh);
    }
    status.dataset.ok=String(!issues.length && !duplicates);
    I18n.protect(status,...files.map(f=>f.name));
    status.textContent=["Добавлено серий: "+added+". Уже открыто: "+duplicates+".",...issues].join("\n");
  }finally{importBusy=false;el("demoOpen").disabled=el("addCDF").disabled=el("chooseCDF").disabled=false}
}
el("addCDF").onclick=el("chooseCDF").onclick=()=>el("cdfFiles").click();
el("cdfFiles").onchange=e=>{
  const files=Array.from(e.target.files);e.target.value="";return importFiles(files);
};
window.addEventListener("dragover",e=>{
  if(e.dataTransfer.types.includes("Files")){e.preventDefault();document.body.classList.add("dragging")}
});
window.addEventListener("dragleave",e=>{if(!e.relatedTarget)document.body.classList.remove("dragging")});
window.addEventListener("drop",e=>{
  if(!e.dataTransfer.types.includes("Files"))return;
  e.preventDefault();document.body.classList.remove("dragging");return importFiles(Array.from(e.dataTransfer.files));
});
for(const [key,name] of Object.entries(PeakTools.states))el("review").add(new Option(name,key));
// The proposal is stored in the series overview and shown as long as the window limits have not changed.
el("suggest").onclick=()=>{storeCandidate(current());render()};
el("useSuggestion").onclick=()=>{
  if(!suggestion)return;
  remember();const p=current();
  p.start=suggestion.start;p.end=suggestion.end;p.review="draft";p.origin="proposal";change();render();
};
el("rejectSuggestion").onclick=()=>{candidates.delete(selected);render()};
// Second maximum in the window (SeriesTools.secondary): the limit moves to the valley before it, as a manual edit.
el("cutSecond").onclick=()=>{
  const p=current(),signal=p && run.channels[p.mass];
  const s=p && neighbourPeaks(run,signal,p,PeakTools.peakBase(run.seconds,signal,p)).second;
  if(!s)return;
  moveBoundary(p,s.side>0?"end":"start",s.valley);render();
};
// Second maximum just beyond the limit (SeriesTools.beyond): the limit moves past it, as a manual edit.
el("addSecond").onclick=()=>{
  const p=current(),signal=p && run.channels[p.mass];
  const s=p && neighbourPeaks(run,signal,p,PeakTools.peakBase(run.seconds,signal,p)).beyond;
  if(!s)return;
  moveBoundary(p,s.side>0?"end":"start",s.stop);render();
};
el("showAreas").onchange=draw;
el("review").onchange=e=>{remember();current().review=e.target.value;change();render()};
el("prior").onclick=()=>navigate(-1);
el("next").onclick=()=>navigate(1);
// The preview updates immediately when values are edited, so one can see how the windows fall on the peaks.
el("batchForm").oninput=()=>previewBatch();
el("batchForm").onsubmit=e=>{e.preventDefault();previewBatch()};
// Unchecked template windows and accepted proposals can be rebuilt: a new series window at the same place
// replaces such a window. Manual, copied and checked windows are not touched; new windows on top of them are skipped.
const replaceable=p=>p.source===run.source && p.review==="draft" && (p.origin==="template" || p.origin==="proposal");
function previewBatch(){
  clearPreview();
  try{
    preview=PeakTools.planWindows(run,peaks.filter(p=>!replaceable(p)),{
      center:el("center").valueAsNumber*60,period:el("period").valueAsNumber,
      count:el("positions").valueAsNumber,width:el("width").valueAsNumber,
      masses:[...batchMasses],omit:el("omit").value,shifts:shiftsFromText(el("shifts").value)});
    const {entries,slots,conflicts,omitted,outside}=preview;
    const shifted=Object.entries(shiftsFromText(el("shifts").value)).map(([k,v])=>"m/z "+fmt(+k,8)+" на "+signed(v)+" с").join(", ");
    // Unchecked automatic windows of the same channel are replaced if they intersect the new ones or occupy the same series position
    // in the previous plan (after a channel window shift the new window of a position may not intersect the old one).
    const plan=samplePlan(),positionOf=p=>plan?SampleTools.positionOf(plan,run.seconds,p):null;
    preview.replaced=peaks.filter(p=>replaceable(p) && entries.some(e=>e.mass===p.mass && (p.start<e.end && e.start<p.end || positionOf(p)===e.position)));
    const spans=slots.length?" Границы серии окон: "+fmt(run.seconds[slots[0].start]/60,3)+"–"+
      fmt(run.seconds[slots.at(-1).end]/60,3)+" мин.":"";
    const own=shifted?" Окна сдвинуты: "+shifted+(outside?" (за пределами записи — не ставятся: "+outside+")":"")+".":"";
    el("batchInfo").textContent="Будет добавлено: "+entries.length+
      (preview.replaced.length?" (заменят непроверенные автоматические окна: "+preview.replaced.length+")":"")+
      ". Пропущено позиций: "+omitted+". Пересекаются с ручной или проверенной разметкой: "+conflicts+"."+spans+own+
      " Окна строятся по расписанию. Наличие сигнала оценивается при просмотре.";
    el("applyBatch").disabled=el("autoProcess").disabled=!entries.length;
  }catch(error){el("batchInfo").textContent=error.message}
  draw();
}
// Series windows from the preview. accept means automatic processing: on each channel boundary proposals are computed right away
// and the confident ones are accepted (like "Accept confident"). All in one undo step; the status stays "Draft".
// Processing on opening must not clear the unsaved-edits flag of other files (earlier, opening a second
// file reset dirty, and both the closing warning and the draft lost the edits of the first). openingState is what it was before.
const openingState=()=>({dirty,auto:autoOnly || !peaks.length});
function afterOpening(before){dirty=before.dirty;autoOnly=!before.dirty && before.auto}
function applyPlan(accept,opening=false){
  if(!preview?.entries.length)return;
  const before=openingState();
  const {entries,replaced}=preview,gone=new Set(replaced);
  let id=peaks.reduce((max,p)=>Math.max(max,p.id),0);
  const added=entries.map(({position,...entry})=>({...entry,id:++id,...(baseFor()?{base:baseFor()}:{})}));
  remember();peaks=peaks.filter(p=>!gone.has(p)).concat(added);planFromForm();
  const replacedText=gone.size?" Заменено прежних непроверенных автоматических окон: "+gone.size+".":"";
  if(!accept){
    const chosen=added.find(entry=>entry.mass===mass)??added[0];
    mass=chosen.mass;el("targetMass").value=mass;selected=chosen.id;focusPeak(chosen);showMode("peak");
    change();render();el("batchInfo").textContent="Добавлено черновиков: "+added.length+"."+replacedText;
    // Show boundary proposals for the drafts of the current channel right away (the annotation does not change).
    suggestAllDrafts();
    return;
  }
  const shown=added.some(p=>p.mass===mass)?mass:added[0].mass,keys=[...new Set(added.map(p=>p.mass))];
  let accepted=0,second=0,narrowed=0,clipped=0;const warn=[],period=el("period").valueAsNumber;
  for(const key of keys){
    mass=key;
    const mine=added.filter(p=>p.mass===key),frames=new Map(mine.map(p=>[p.id,[p.start,p.end]]));
    for(const p of mine)storeCandidate(p);
    const ready=reviewEntries(false).filter(e=>readyToAccept(e) && added.includes(e.p)),done=new Set(ready.map(e=>e.p.id));
    for(const {p} of ready){const c=freshCandidate(p);p.start=c.start;p.end=c.end;p.origin="proposal"}
    accepted+=ready.length;
    // Second pass over the series (SeriesTools.seriesPass): the channel peak is searched near the expected time, the apex of the reference
    // channel plus the usual channel delay from accepted windows; where the peak is missing or weak, narrow limits from the series template.
    const ref=rtReference(run,key);
    if(ref){
      const lag=SampleTools.shiftOf(samplePlan(),key)-SampleTools.shiftOf(samplePlan(),ref);
      const {result}=SeriesTools.seriesPass(run.seconds,run.channels[key],run.channels[ref],
        mine.map(p=>({id:p.id,window:frames.get(p.id),start:p.start,end:p.end,accepted:done.has(p.id)})),period,baseFor(),lag);
      for(const p of mine){
        const r=result.get(p.id);
        if(!r)continue;
        p.start=r.start;p.end=r.end;
        if(r.how==="proposal"){p.origin="proposal";second++}else{narrowed++;if(r.clipped)clipped++}
        storeCandidate(p);
      }
    }
    const attention=reviewEntries(false).filter(e=>e.attention && added.includes(e.p)).length;
    if(attention)warn.push(fmt(+key,8)+" — "+attention);
  }
  accepted+=second;
  mass=shown;el("targetMass").value=mass;selected=null;
  change();render();
  const rest=added.length-accepted-narrowed;
  el("batchInfo").textContent="Автообработка: окон "+added.length+" на каналах "+keys.map(key=>fmt(+key,8)).join(", ")+
    ". Границы уточнены по уверенному предложению в "+accepted+" окнах"+(second?" (из них "+second+" — у ожидаемого времени пика в серии)":"")+
    (narrowed?", в "+narrowed+" окнах со слабым сигналом или без пика границы сужены по образцу серии"+
      (clipped?" (в "+clipped+" из них край перенесён с соседнего пика в долину или на фон перед ним)":""):"")+
    (rest?", в остальных "+rest+" остались границы окна серии":"")+". "+
    (warn.length?"Требуют внимания по m/z: "+warn.join(", ")+" (фильтр «Требуют внимания» под графиком).":
    "Окон, требующих внимания, нет.")+replacedText+" Все окна — «Черновик» до вашей проверки. «Отменить» вернёт всё одним действием.";
  if(opening){
    // Automatic processing on opening is reproducible, so it does not count as an unsaved edit.
    afterOpening(before);
    el("batchInfo").textContent="Серия обработана автоматически при открытии. "+el("batchInfo").textContent.replace(/^Автообработка: окон/,"Окон");
    notice("Серия обработана автоматически: окна на всех каналах — черновики. Проверьте окна с фильтром «Требуют внимания».");
  }
}
// Single injections: significant peaks in the whole record of the selected channels (SeriesTools.findPeaks) as draft windows with limits.
// Peaks that intersect manual or checked annotation are skipped. Unchecked automatic windows are replaced
// if they intersect new peaks, as are unchecked windows of a previous search on the same channels (a repeated search with another threshold
// replaces its earlier result). All in one undo step. opening means automatic processing on opening a file without a series
// (not counted as an unsaved edit).
const searched=new Set();             // ids of windows placed by peak search in this session
function findSinglePeaks(opening=false){
  const before=openingState();
  const info=el("singleInfo"),snr=el("singleSnr").valueAsNumber,share=el("singleShare").valueAsNumber,most=el("singleMax").valueAsNumber;
  if(!(snr>=3) || !(share>=0 && share<=100) || !(Number.isInteger(most) && most>=1 && most<=50)){
    info.textContent="Проверьте значения: сигнал/шум не меньше 3, доля от 0 до 100 %, пиков на канал от 1 до 50.";return;
  }
  const keys=el("singleScope").value==="current"?[mass]:Object.keys(run.channels);
  let id=peaks.reduce((max,p)=>Math.max(max,p.id),0),conflicts=0,best=null;
  const added=[],gone=new Set(),empty=[];
  for(const key of keys){
    const found=SeriesTools.findPeaks(run.seconds,run.channels[key],{snr,minFraction:share/100,maxPeaks:most}).peaks;
    const mine=peaks.filter(p=>p.source===run.source && p.mass===key);
    for(const p of mine)if(searched.has(p.id) && replaceable(p))gone.add(p);
    if(!found.length){empty.push(key);continue}
    for(const f of found){
      const overlap=mine.filter(p=>p.start<f.end && f.start<p.end);
      if(overlap.some(p=>!replaceable(p) && !gone.has(p))){conflicts++;continue}
      for(const p of overlap)gone.add(p);
      if(!best || f.snr>best.snr)best={snr:f.snr,mass:key};
      added.push({id:++id,source:run.source,mass:key,start:f.start,end:f.end,autoLabel:true,label:"Пик "+fmt(run.seconds[f.apex]/60,2)+" мин",
        review:"draft",origin:"proposal",...(baseFor()?{base:baseFor()}:{})});
    }
  }
  const emptyText=empty.length?" Без пиков выше порога: m/z "+empty.map(key=>fmt(+key,8)).join(", ")+".":"";
  const conflictText=conflicts?" Пропущено пиков, пересекающихся с ручной или проверенной разметкой: "+conflicts+".":"";
  if(!added.length && !gone.size){info.textContent="Новых пиков не найдено."+emptyText+conflictText+" Порог можно снизить.";return}
  remember();peaks=peaks.filter(p=>!gone.has(p)).concat(added);
  for(const p of added){storeCandidate(p);searched.add(p.id)}
  if(!added.length){selected=null;change();render();
    info.textContent="Новых пиков не найдено, окна прошлого поиска убраны: "+gone.size+"."+emptyText+conflictText+" «Отменить» вернёт их.";return}
  const keysFound=[...new Set(added.map(p=>p.mass))];
  // On opening, show the channel with the most prominent peak; otherwise stay on the current one if it has findings.
  if(opening || !keysFound.includes(mass)){mass=opening?best.mass:keysFound[0];el("targetMass").value=mass}
  selected=null;change();render();
  info.textContent="Найдено пиков: "+added.length+" на каналах "+keysFound.map(key=>fmt(+key,8)+" ("+added.filter(p=>p.mass===key).length+")").join(", ")+"."+
    emptyText+conflictText+(gone.size?" Заменено прежних непроверенных автоматических окон: "+gone.size+".":"")+
    " Все окна — «Черновик». Лишние удалите кнопкой «Удалить пик», недостающие разметьте мышью («✎ Разметить пик»). «Отменить» вернёт всё одним действием.";
  if(opening){
    afterOpening(before);
    info.textContent="Серии инъекций в файле нет — пики найдены автоматически при открытии. "+info.textContent;
    notice("Серии инъекций в файле нет: найдены отдельные пики на каналах, окна — черновики. Проверьте их в списке окон канала.");
  }
}
el("singleForm").onsubmit=e=>{e.preventDefault();findSinglePeaks()};
// --- Summary of files without a series: file × species, channel peaks matched by retention time (SeriesTools.matchPeaks).
// Only files without a series plan and with an annotation; "background" windows are excluded; the area is as in the CSV (window baseline).
const summaryRuns=()=>runs.filter(r=>!plans.has(r.source) && peaks.some(p=>p.source===r.source));
function summaryData(){
  const minutes=el("summaryTol").valueAsNumber,tolerance=(minutes>0?minutes:.1)*60,list=summaryRuns(),items=[];
  for(const r of list)for(const p of peaks){
    if(p.source!==r.source || p.review==="background")continue;
    const signal=r.channels[p.mass],m=PeakTools.integrate(r.seconds, signal, p.start, p.end, PeakTools.peakBase(r.seconds, signal, p));
    if(m.apex!==null)items.push({file:r.source,mass:p.mass,rt:r.seconds[m.apex],area:m.area,peak:p,run:r});
  }
  return {list,tolerance,groups:SeriesTools.matchPeaks(items,tolerance)};
}
const summaryName=g=>"m/z "+fmt(+g.mass,8)+" · "+fmt(g.rt/60,2)+" мин";
function renderSummary(){
  el("openSummary").disabled=!summaryRuns().length;
  if(!el("summaryDialog").open)return;
  const {list,groups,tolerance}=summaryData(),head=el("summaryHead"),body=el("summaryRows");
  head.replaceChildren();body.replaceChildren();
  el("summaryInfo").textContent=list.length?"Файлов: "+list.length+" · столбцов (пиков по каналам): "+groups.length+" · допуск "+fmt(tolerance,1)+" с":
    "Нет открытых файлов без серии инъекций с размеченными окнами.";
  const top=htmlNode(head,"tr");htmlNode(top,"th","","Файл");
  for(const g of groups)htmlNode(top,"th","",summaryName(g)).title="Медиана времени выхода по файлам; пиков в столбце: "+g.members.size;
  for(const r of list){
    const row=htmlNode(body,"tr");htmlNode(row,"th","",r.name).setAttribute("translate","no");
    for(const g of groups){
      const item=g.members.get(r.source),cell=htmlNode(row,"td");
      if(!item){cell.textContent="—";continue}
      const draft=SeriesTools.unreviewed(item.peak),button=htmlNode(cell,"button","link"+(draft?" draft":""),fmt(item.area,0));
      button.type="button";button.title="RT "+fmt(item.rt/60,3)+" мин"+(draft?" · не проверено":"")+" — открыть окно";
      button.onclick=()=>{closeSummary();el("runs").value=String(runs.indexOf(r));selectRun();activateChannel(item.peak.mass);openPeak(item.peak,true)};
    }
  }
  const foot=htmlNode(body,"tr","summary-count");htmlNode(foot,"th","","файлов с пиком");
  for(const g of groups)htmlNode(foot,"td","",g.members.size+" из "+list.length);
}
function summaryCsv(){
  const {list,groups}=summaryData(),number=n=>String(n).replace(".",","),safe=s=>/^[\s]*[=+@-]|^[\t\r\n]/.test(s)?"'"+s:s;
  const rows=[["Файл","SHA-256 CDF",...groups.flatMap(g=>{
    const name="m/z "+number(+g.mass)+" · "+number(+(g.rt/60).toFixed(3))+" мин";
    return [name+" — площадь",name+" — RT, мин",name+" — статус"];
  })]];
  for(const r of list)rows.push([safe(r.name),r.source,...groups.flatMap(g=>{
    const item=g.members.get(r.source);
    return item?[number(item.area),number(item.rt/60),PeakTools.states[item.peak.review??"manual"]]:["","",""];
  })]);
  return "\uFEFF"+rows.map((row,i)=>row.map((cell,j)=>'"'+String(i&&j<2?cell:I18n.cell(cell)).replaceAll('"','""')+'"').join(";")).join("\r\n")+"\r\n";
}
function openSummary(){const box=el("summaryDialog");if(!box.open){if(box.showModal)box.showModal();else box.open=true}renderSummary()}
function closeSummary(){const box=el("summaryDialog");if(box.close)box.close();else box.open=false}
el("openSummary").onclick=openSummary;el("closeSummary").onclick=closeSummary;el("summaryTol").onchange=renderSummary;
el("summaryCsv").onclick=()=>download(summaryCsv(),"ChromatoLab-summary.csv","text/csv;charset=utf-8");
el("applyBatch").onclick=()=>applyPlan(false);
el("autoProcess").onclick=()=>applyPlan(true);
// Overview is a display-only envelope. Keep both extrema, in acquisition order, per time bin.
function condensedTrace(times,signal,width,height){
  let low=Infinity,high=-Infinity;
  for(const v of signal){low=Math.min(low,v);high=Math.max(high,v)}
  const x=i=>(times[i]-times[0])/(times.at(-1)-times[0])*width;
  const point=i=>x(i).toFixed(2)+","+(height-3-(height-6)*(signal[i]-low)/(high-low||1)).toFixed(2);
  const pts=[];
  for(let i=0;i<times.length;){
    const column=Math.floor(x(i));let lo=i,hi=i;
    do{if(signal[i]<signal[lo])lo=i;if(signal[i]>signal[hi])hi=i;i++}while(i<times.length && Math.floor(x(i))===column);
    pts.push(point(Math.min(lo,hi)));if(lo!==hi)pts.push(point(Math.max(lo,hi)));
  }
  return pts.join(" ");
}
function axisLabel(v,precision,space){
  const label=fmt(v,precision);
  return label.length<=space ? label : v.toExponential(Math.max(1,space-6));
}
let overviewSignal=null,panDrag=null;
function renderOverview(times,signal){
  if(overviewSignal!==signal){
    el("overview").replaceChildren();
    svgNode(el("overview"),"polyline",{points:condensedTrace(times,signal,1000,40),fill:"none",stroke:"#307d78","stroke-width":1.1,"vector-effect":"non-scaling-stroke"});
    overviewSignal=signal;
  }
  const span=times.at(-1)-times[0],view=el("viewport");
  view.style.left=100*(times[first]-times[0])/span+"%";
  view.style.width=100*(times[last]-times[first])/span+"%";
  const digits=Math.min(9,Math.max(4,Math.ceil(-Math.log10((times[last]-times[first])/60))+1));
  el("viewRange").textContent=fmt(times[first]/60,digits)+" – "+fmt(times[last]/60,digits)+" мин";
  el("pan").setAttribute("aria-valuetext",el("viewRange").textContent);
}
function overviewIndex(e){
  const rect=el("pan").getBoundingClientRect(),times=run.seconds;
  return scanAt(times[0]+(times.at(-1)-times[0])*(e.clientX-rect.left)/rect.width);
}
function moveOverview(e){
  if(!panDrag || panDrag.id!==e.pointerId)return;
  const limit=run.seconds.length-1-panDrag.span;
  first=Math.min(limit,Math.max(0,overviewIndex(e)-panDrag.offset));last=first+panDrag.span;draw();
}
el("pan").onpointerdown=e=>{
  if(e.button!==0 || !run || el("pan").disabled)return;
  e.preventDefault();el("pan").setPointerCapture(e.pointerId);
  const i=overviewIndex(e),span=last-first;
  panDrag={id:e.pointerId,span,offset:i>=first && i<=last?i-first:Math.round(span/2)};
  moveOverview(e);
};
el("pan").onpointermove=moveOverview;
el("pan").onpointerup=el("pan").onpointercancel=el("pan").onlostpointercapture=()=>{panDrag=null};
function demoBytes(){return Uint8Array.from(atob("__DEMO_CDF__"),c=>c.charCodeAt(0))}
el("demoOpen").onclick=()=>importFiles([new File([demoBytes()],"example_series_S-1_S-2.CDF")]);
if(!runs.length && typeof atob==="function"){
  const demo=SimCDF.parse(demoBytes().buffer);
  svgNode(el("demoGraph"),"polyline",{points:condensedTrace(demo.seconds,demo.channels["144.0"],480,126),fill:"none",stroke:"#00766c","stroke-width":1.7,"vector-effect":"non-scaling-stroke"});
}
runOptions();displayWorkspace();
el("runs").onchange=selectRun;
setupReview();setupKinetics();setupOverlay();setupCalibration();setupDraft();
showMode("zoom");if(runs.length)selectRun();
new ResizeObserver(draw).observe(graph);
new ResizeObserver(()=>{if(run)renderReview()}).observe(el("profile"));

function displayDecimal(raw) {
  const s=String(raw).replace(/[ \u00a0\u202f]/g,"");
  return I18n.lang==="en"?s.replace(",","."):s.replace(".",",");
}
I18n.onChange(()=>{
  document.querySelectorAll?.("input[data-decimal]").forEach(input=>{
    if(/^[-+]?\d+(?:[.,]\d+)?(?:e[+-]?\d+)?$/i.test(input.value))input.value=displayDecimal(input.value);
  });
  const p=run && current();
  if(p?.autoLabel) el("label").value=I18n.t(p.label);
  for(const id of ["calUnit","calStdUnit"]) {
    const field=el(id);
    if(field) field.value=I18n.unit(field.value);
  }
  document.querySelectorAll?.("input[data-auto-code]").forEach(input=>input.value=I18n.t(input.dataset.autoCode));
});
