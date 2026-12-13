"use strict";
// Subset of NetCDF classic for one-dimensional SIM vectors.
// Header structure and record variables: Unidata, NetCDF File Format Specifications.
const SimCDF = (() => {
  const size = [0,1,1,2,4,4,8];
  const get = ["","getInt8","getUint8","getInt16","getInt32","getFloat32","getFloat64"];
  const defaultFill = [0,-127,0,-32767,-2147483647,9.969209968386869e36,9.969209968386869e36];
  const pad = n => 4*Math.ceil(n/4);
  function check(condition, message) {
    if (!condition) throw new Error(message);
  }
  function parse(buffer) {
    const view=new DataView(buffer);
    let pos=0;
    function take(n) {
      check(Number.isSafeInteger(n) && n>=0 && n<=view.byteLength-pos,"Оборван заголовок CDF.");
      const at=pos; pos+=n; return at;
    }
    const u32=()=>view.getUint32(take(4));
    const text=new TextDecoder();
    function chars(n) {
      return text.decode(new Uint8Array(buffer,take(pad(n)),n)).replace(/\0+$/,"").trim();
    }
    function list(tag,read) {
      const actual=u32(), count=u32();
      check((actual===tag || (actual===0 && count===0)) && count<=(view.byteLength-pos)/4,
            "Некорректный список полей CDF.");
      const values=[];
      for(let i=0;i<count;i++)values.push(read());
      return values;
    }
    function typeCode() {
      const type=u32();
      check(type>=1 && type<=6,"Неизвестный тип данных CDF.");
      return type;
    }
    function attributes() {
      return Object.fromEntries(list(12,()=>{
        const name=chars(u32()),type=typeCode(),count=u32();
        if(type===2)return [name,chars(count)];
        const at=take(pad(count*size[type]));
        if(count===1)return [name,view[get[type]](at)];
        // A multi-valued missing_value may also list missing values.
        if(name==="missing_value")return [name,Array.from({length:count},(_,i)=>view[get[type]](at+i*size[type]))];
        return [name,null];
      }));
    }
    const magic=u32();
    check(magic===0x43444601 || magic===0x43444602,"Нужен экспорт SIM в NetCDF classic (CDF-1 или CDF-2).");
    const records=u32();
    check(records!==0xffffffff,"Потоковый файл с незавершённым числом записей не поддерживается.");
    const dims=list(10,()=>({name:chars(u32()),length:u32()}));
    check(new Set(dims.map(d=>d.name)).size===dims.length,"Повторяется имя измерения CDF.");
    check(dims.filter(d=>!d.length).length<=1,"В CDF повторяется неограниченное измерение.");
    const global=attributes();
    check(global.test_scan_function==="Selected Ion Detection","В CDF требуется режим Selected Ion Detection (SIM).");
    const variables=list(11,()=>{
      const name=chars(u32()),rank=u32(),shape=[];
      check(rank<=(view.byteLength-pos)/4,"Некорректное число измерений CDF.");
      for(let i=0;i<rank;i++){
        const d=dims[u32()];
        check(d && (i===0 || d.length),"Некорректная ссылка на измерение CDF.");
        shape.push(d);
      }
      const attr=attributes(),type=typeCode(),stored=u32();
      const high=magic===0x43444602?u32():0,begin=high*2**32+u32();
      const record=shape[0]?.length===0;
      const bytes=shape.reduce((v,d)=>v*(d.length||1),size[type]);
      check(Number.isSafeInteger(bytes) && Number.isSafeInteger(begin) && stored===pad(bytes),
            "Размер или смещение переменной CDF не поддерживается.");
      return {name,shape,attr,type,begin,bytes,record};
    });
    const byName=new Map(variables.map(v=>[v.name,v]));
    check(byName.size===variables.length,"Повторяется имя переменной CDF.");
    const recordVars=variables.filter(v=>v.record);
    const stride=recordVars.length===1 ? recordVars[0].bytes : recordVars.reduce((a,v)=>a+pad(v.bytes),0);
    // Gaps between sections are allowed, but the regions must not overlap.
    let occupied=pos;
    for(const v of variables.filter(v=>!v.record).sort((a,b)=>a.begin-b.begin)){
      check(v.begin>=occupied && v.begin+v.bytes<=view.byteLength,"Повреждена область данных CDF.");
      occupied=v.begin+v.bytes;
    }
    let next;
    for(const v of recordVars.slice().sort((a,b)=>a.begin-b.begin)){
      check(v.begin>=occupied && (next===undefined || v.begin===next),"Некорректная раскладка записей CDF.");
      if(records)check(v.begin+(records-1)*stride+v.bytes<=view.byteLength,"Оборваны записи CDF.");
      next=v.begin+pad(v.bytes);
    }
    function vector(name,dim,integer=false) {
      const v=byName.get(name);
      check(v && v.shape.length===1 && v.shape[0].name===dim && v.type!==2,
            "Отсутствует ожидаемый массив "+name+".");
      const scale=v.attr.scale_factor===undefined?1:v.attr.scale_factor;
      const offset=v.attr.add_offset===undefined?0:v.attr.add_offset;
      check(Number.isFinite(scale) && Number.isFinite(offset),"Некорректное масштабирование "+name+".");
      if(integer)check(v.type<=4 && scale===1 && offset===0,"Индексы сканов должны быть целыми.");
      const missing=new Set([v.attr._FillValue??defaultFill[v.type]].concat(v.attr.missing_value??[]));
      const n=v.record?records:v.shape[0].length,step=v.record?stride:size[v.type];
      const values=new Float64Array(n);
      for(let i=0;i<n;i++){
        const raw=view[get[v.type]](v.begin+i*step),value=raw*scale+offset;
        check(!missing.has(raw) && Number.isFinite(value),"Пропущенные или бесконечные значения в "+name+".");
        values[i]=value;
      }
      return values;
    }
    const seconds=vector("scan_acquisition_time","scan_number");
    const unit=byName.get("scan_acquisition_time").attr.units??global.units;
    check(["seconds","second","s"].includes(String(unit).toLowerCase()),"Единица времени в CDF должна быть указана в секундах.");
    check(seconds.length>=2 && seconds.every((v,i)=>!i || v>seconds[i-1]),"Требуется возрастающее время хотя бы двух сканов.");
    const starts=vector("scan_index","scan_number",true),counts=vector("point_count","scan_number",true);
    const masses=vector("mass_values","point_number"),signal=vector("intensity_values","point_number");
    check(String(byName.get("mass_values").attr.units).toLowerCase()==="m/z","Нужны единицы массы m/z.");
    const channels=Object.create(null),keys=new Map();
    let point=0;
    for(let i=0;i<seconds.length;i++){
      check(starts[i]===point && counts[i]===counts[0] && counts[i]>0 && point+counts[i]<=masses.length,
            "Нарушена последовательность точек или число каналов SIM.");
      const seen=new Set();
      for(let j=0;j<counts[i];j++,point++){
        const mass=masses[point];
        check(!seen.has(mass),"Масса повторяется в одном скане.");
        seen.add(mass);
        if(!keys.has(mass)){
          check(!i,"Набор масс меняется между сканами.");
          // Integer masses are written the same way as in existing Python annotations.
          const key=Number.isInteger(mass)?mass.toFixed(1):String(mass);
          keys.set(mass,key);channels[key]=[];
        }
        channels[keys.get(mass)].push(signal[point]);
      }
    }
    check(point===signal.length && point===masses.length,"Лишние точки за последним сканом.");
    return {seconds,channels,polarity:global.test_ionization_polarity||"",unit:byName.get("intensity_values").attr.units||"ед. файла"};
  }
  async function read(file){
    const buffer=await file.arrayBuffer(),run=parse(buffer);
    check(globalThis.crypto?.subtle,"Для идентификации CDF нужен браузер с поддержкой Web Crypto.");
    const hash=new Uint8Array(await crypto.subtle.digest("SHA-256",buffer));
    return {...run,name:file.name,source:Array.from(hash,b=>b.toString(16).padStart(2,"0")).join("")};
  }
  return {parse,read};
})();
if(typeof module!=="undefined" && module.exports)module.exports=SimCDF;
