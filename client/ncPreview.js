// Strict offline subset, never writes to a controller.
export function inspectNC(text,limits){
 if(!limits.every(x=>Number.isFinite(x)&&x>0)||limits.length!==3||text.length>500000)throw Error('limits')
 let mm=false,abs=false,feed=0,pos=[0,0,0],length=0
 const moves=[]
 const lines=text.split(/\r?\n/)
 for(let i=0;i<lines.length;i++){
  const line=lines[i].split(';')[0].trim().toUpperCase()
  if(!line)continue
  function reject(){throw Error('#'+(i+1))}
  if(line==='G21'){mm=true;continue}
  if(line==='G90'){abs=true;continue}
  if(!mm||!abs)reject()
  const words=line.split(/\s+/)
  if(!/^G0?[01]$/.test(words[0]))reject()
  const next=pos.slice(),seen=new Set(),cut=words[0].endsWith('1')
  for(const w of words.slice(1)){
   if(!/^[XYZF][+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(w)||seen.has(w[0]))reject()
   const k='XYZF'.indexOf(w[0]),v=Number(w.slice(1))
   if(!Number.isFinite(v))reject()
   seen.add(w[0])
   if(k===3){if(v<=0||!cut)reject();feed=v}
   else{if(v<0||v>limits[k])reject();next[k]=v}
  }
  if(![...'XYZ'].some(a=>seen.has(a))||cut&&!feed||moves.length>=10000)reject()
  length+=Math.hypot(...next.map((v,j)=>v-pos[j]))
  moves.push({from:pos,to:next,cut});pos=next
 }
 if(!moves.length)throw Error('empty')
 return {moves,length}
}
export async function digestNC(bytes){
 const data=await crypto.subtle.digest('SHA-256',bytes)
 return Array.from(new Uint8Array(data),x=>x.toString(16).padStart(2,'0')).join('')
}
export function compareNC(report,reference){
 if(reference?.status!=='PREVIEW_ONLY'||reference.transmitted!==false||!Array.isArray(reference.limitsMM)||reference.limitsMM.length!==3||!reference.limitsMM.every(Number.isFinite)||typeof reference.sha256!=='string'||!/^[a-f0-9]{64}$/.test(reference.sha256))throw Error('JSON')
 if(report.sha256!==reference.sha256||report.bytes!==reference.bytes)return 'content'
 if(report.limitsMM.some((v,i)=>v!==reference.limitsMM[i]))return 'bounds'
 if(report.moves!==reference.moves||report.lengthMM!==reference.lengthMM)return 'path'
 return 'same'
}
export function previewNC(cnc,tr,download){
 const el=document.createElement('section')
 el.innerHTML=`<p>${tr('معاينة محلية فقط من الصفر. حدود موجبة بالملم. سطر G21 ثم G90 ثم G0 أو G1 بكلمات مفصولة بمسافات. لا يفحص التثبيت أو التصادم أو الأداة ولا يرسل الملف.','Offline preview from zero. Positive limits in mm. G21 and G90 on separate lines then space-separated G0 or G1. No fixture, collision or tool checks. No transmission.','תצוגה מקומית מהאפס. גבולות חיוביים במ״מ. G21 ו-G90 בשורות נפרדות ואז G0 או G1 עם רווחים. ללא בדיקת קיבוע, התנגשות או כלי וללא שידור.')}</p>
 <div dir="ltr" style="display:flex;gap:6px">${['X','Y','Z'].map(x=>'<label>'+x+' max<input type="number" min="0" step="any"></label>').join('')}</div>
 <input type="file" accept=".nc,.gcode,.tap,.txt"><button>${tr('فحص الملف','Inspect file','בדיקת קובץ')}</button><output style="display:block;overflow-wrap:anywhere"></output><button disabled>SHA-256 · JSON</button><canvas width="660" height="330" style="display:none"></canvas>`
 cnc.append(el)
 const out=el.querySelector('output'),cv=el.querySelector('canvas'),file=el.querySelector('[type=file]')
 const manifest=el.querySelectorAll('button')[1]
 const label=document.createElement('label'),compare=document.createElement('input'),msg=document.createElement('output')
 label.textContent=tr('مقارنة مع تقرير سابق بعد الفحص، دون اعتماد أو إرسال','Compare previous report after inspection. No approval or transmission.','השוואה לדוח קודם אחרי בדיקה. ללא אישור או שידור.')
 compare.type='file';compare.accept='.json';compare.disabled=true
 label.append(compare);el.after(label,msg)
 let rev=0
 el.oninput=()=>{rev++;manifest.disabled=true;compare.disabled=true;compare.value='';msg.textContent='';cv.style.display='none';out.textContent=''}
 el.querySelector('button').onclick=async()=>{
  el.oninput()
  const id=rev
  try{
   const f=file.files[0],limits=[...el.querySelectorAll('[type=number]')].map(i=>i.valueAsNumber)
   if(!f||f.size>500000)throw Error('500 kB')
   const bytes=await f.arrayBuffer(),sha256=await digestNC(bytes)
   const data=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
   if(id!==rev)return
   const {moves,length}=inspectNC(data,limits)
   const ctx=cv.getContext('2d'),s=Math.min(630/limits[0],300/limits[1])
   ctx.fillStyle='#102c40';ctx.fillRect(0,0,660,330)
   for(const {from,to,cut} of moves){
    ctx.strokeStyle=cut?'#50e7ce':'#ffc269';ctx.lineWidth=2
    ctx.beginPath();ctx.moveTo(15+from[0]*s,315-from[1]*s);ctx.lineTo(15+to[0]*s,315-to[1]*s);ctx.stroke()
   }
   cv.style.display='block';out.textContent='XY · '+moves.length+' · '+length.toFixed(2)+' mm'
   out.textContent+=' · SHA-256 '+sha256
   const report={status:'PREVIEW_ONLY',transmitted:false,filename:f.name,sha256,bytes:f.size,limitsMM:limits,moves:moves.length,lengthMM:length,scope:'Offline G21 G90 G0 G1 only. No collision, fixture or controller validation.'}
   compare.disabled=false
   compare.onchange=async()=>{
    const ref=compare.files[0];msg.textContent=''
    if(!ref)return
    try{
     if(ref.size>100000)throw Error()
     const state=compareNC(report,JSON.parse(await ref.text()))
     if(id!==rev||ref!==compare.files[0])return
     msg.textContent={same:tr('تطابق البصمة والحدود والمسار','Digest, bounds and path match','החתימה, הגבולות והמסלול זהים'),bounds:tr('حدود مختلفة','Different travel bounds','גבולות שונים'),content:tr('محتوى مختلف','Different content','תוכן שונה'),path:tr('بيانات مسار مختلفة','Different path data','נתוני מסלול שונים')}[state]
    }catch{if(id===rev&&ref===compare.files[0])msg.textContent=tr('تقرير غير صالح','Invalid report','דוח לא תקין')}
   }
   manifest.disabled=false
   manifest.onclick=()=>download('json',JSON.stringify(report,null,2))
  }catch(e){if(id!==rev)return;out.textContent=tr('تعذرت المعاينة. راجع الحدود والصيغة','Preview unavailable. Check bounds and syntax','התצוגה נכשלה. בדקו גבולות ותחביר')+' '+e.message}
 }
}
