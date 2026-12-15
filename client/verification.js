// EN 1993-1-1:2005 6.2.9.1(3) for a solid, hole-free rectangle.
// Caller explicitly supplies verified shear areas and class. Local forces in kN, kNm.
export function rectangleChecks(bars,forces,fy,gamma,text){
 if(!text.trim())return []
 if(!(fy>0&&gamma>0))throw Error('fy / γM0')
 const byId=new Map(bars.map(({p},i)=>['P'+p.mark,i])),seen=new Set(),result=[]
 for(const line of text.trim().split(/\n/)){
  if(!line.trim())continue
  const [id,cls,y,z,...rest]=line.trim().toUpperCase().split(/[,\s]+/)
  if(!byId.has(id)||seen.has(id)||rest.length||!['1','2'].includes(cls))throw Error('6.32 · '+id)
  seen.add(id)
  const index=byId.get(id),p=bars[index].p,f=forces[index]
  const w=p[p[0]===1?6:4],h=p[p[0]===0?6:5],area=w*h
  if(p[7]||p.cage||p.miter||p.holes?.length||!/^S[0-9]/.test(p.grade||''))throw Error(id+' · solid steel rectangle only')
  if(![+y,+z].every(a=>Number.isFinite(a)&&a>0&&a<=area*1e6+1e-8))throw Error(id+' · Av')
  const N=area*fy*1000/gamma
  for(const k of [0,6]){
   const [n,vy,vz,tor,my,mz]=Array.from(f.slice(k,k+6),Math.abs)
   if(![n,vy,vz,tor,my,mz].every(Number.isFinite))throw Error(id+' · forces')
   const shear=Math.hypot(vy/y,vz/z)*1000*Math.sqrt(3)*gamma/fy
   const M=Math.max(my,mz),axis=my>mz?'y':'z',Mp=N*(axis==='y'?w:h)/4
   const prefix=[p.mark,k?'j':'i',axis,+cls,+y,+z,n,N,M,Mp,shear]
   if(tor>1e-8||Math.min(my,mz)>1e-8||Math.min(vy,vz)>1e-8||shear>=.5){
    result.push([...prefix,'—','—','NOT CHECKED · V / T / BIAXIAL']);continue
   }
   const cap=Mp*Math.max(0,1-(n/N)**2)
   const ratio=cap>0?M/cap:'—'
   result.push([...prefix,cap,ratio,n>N||M>cap?'OVER':'REVIEW'])
  }
 }
 return result
}
export function rectangleForm(form,el,t){
 const d=el('details',form)
 el('summary',d,'EN 1993-1-1:2005 · 6.31 / 6.32 · '+t('مستطيل فولاذي مصمت','Solid steel rectangle','מלבן פלדה מלא'))
 el('p',d,t('اختياري. أدخل فقط عناصر الفئة 1 أو 2 بعد التأكد من عدم وجود ثقوب أو انبعاج قص. تحقق من مساحتي القص. الفحص لطرفي المقطع، دون ثبات العضو.','Optional. Only verified Class 1 or 2 members without holes or shear buckling. Confirm both shear areas. End sections only, no member stability.','רק חתכים מאומתים מסוג 1 או 2 ללא חורים או קריסת גזירה. יש לאמת שטחי גזירה. בדיקת קצוות בלבד.'))
 el('p',d,'P, Class, Avy mm², Avz mm²')
 const input=el('textarea',d)
 input.id='rectEC';input.dir='ltr';input.style.width='100%';input.rows=3
 return input
}
async function digest(text){
 const a=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
 return [...new Uint8Array(a)].map(n=>n.toString(16).padStart(2,'0')).join('')
}
export function reviewRecord({form,model,data,out,t,btn,el,download}){
 const title=t('ملف مراجعة مستقل','Review record','קובץ בדיקה')
 const box=el('details',out);el('summary',box,title)
 el('p',box,t('البصمة تكشف تغيّر البيانات عند المقارنة. ليست توقيعًا أو اعتمادًا هندسيًا.','Checksum comparison only. No signature or engineering approval.','השוואת נתונים בלבד. ללא חתימה או אישור הנדסי.'))
 const capture=()=>Array.from(form.querySelectorAll('input,textarea,select')).map((f,i)=>[f.id||i,f.type==='checkbox'?f.checked:f.value])
 const snapshot=JSON.stringify({version:'MADAR-FRAME-98',approval:'UNSIGNED / ENGINEER REVIEW REQUIRED',model:JSON.parse(model()),controls:capture(),results:data})
 const msg=el('p',box)
 benchmarkUI(box,JSON.parse(snapshot).results,el,t,btn,download)
 btn(box,t('تنزيل سجل الحساب','Export calculation record','ייצוא רשומה'),async()=>{
  try{
   const sha256=await digest(snapshot)
   download('json',JSON.stringify({sha256,record:JSON.parse(snapshot)}))
   msg.textContent=sha256;msg.style.overflowWrap='anywhere'
  }catch{msg.textContent='SHA-256 unavailable'}
 }).id='exportRecord'
 const file=el('input',box);file.id='compareRecord';file.type='file';file.accept='.json'
 file.onchange=async()=>{
  const f=file.files[0];msg.textContent=''
  if(!f)return
  try{
   if(f.size>64000000)throw Error()
   const {sha256,record}=JSON.parse(await f.text()),raw=JSON.stringify(record)
   if(record.version!=='MADAR-FRAME-98'||await digest(raw)!==sha256)throw Error()
   if(file.files[0]!==f)return
   msg.textContent=raw===snapshot?t('تطابق البيانات دون اعتماد','Identical data, unsigned','נתונים זהים ללא אישור'):
    JSON.stringify(record.model)!==JSON.stringify(JSON.parse(snapshot).model)?t('تغيّر النموذج','Model differs','המודל שונה'):t('اختلفت المدخلات أو النتائج','Inputs or results differ','קלט או תוצאות שונים')
  }catch{if(file.files[0]===f)msg.textContent=t('الملف غير صالح أو البصمة غير متطابقة','Invalid record or checksum mismatch','קובץ פגום או אי התאמה')}
 }
}

export function benchmarks(data,text){
 const lines=text.trim().split(/\r?\n/).filter(s=>s.trim())
 if(!lines.length||lines.length>10000)throw Error()
 return lines.map(line=>{
 const a=line.split(',').map(s=>s.trim())
 if(a.length!==5||a.some(s=>!s||!Number.isFinite(Number(s))))throw Error()
 const [i,j,ref,abs,percent]=a.map(Number)
 if(!Number.isSafeInteger(i)||!Number.isSafeInteger(j)||i<1||j<1||abs<0||percent<0)throw Error()
 const actual=data[i-1]?.[j-1]
 if(!Number.isFinite(actual))throw Error()
 const limit=abs+Math.abs(ref)*percent/100,delta=Math.abs(actual-ref)
 if(!Number.isFinite(limit+delta))throw Error()
 return [i,j,actual,ref,delta,limit,delta<=limit?'WITHIN':'OUTSIDE']
 })
}
function benchmarkUI(box,data,el,t,btn,download){
 const panel=el('details',box)
 el('summary',panel,t('مقارنة بقيم مرجعية','Reference values','ערכי ייחוס'))
 el('p',panel,t('راجع الوحدات وترتيب النتائج. ترقيم الصف والعمود يبدأ من 1. أدخل سطرًا لكل قيمة رقمية.','Verify units and row order. One numeric reference per line. Rows and columns start at 1.','בדקו יחידות וסדר. שורה לכל ערך מספרי. מספור מתחיל ב־1.'))
 const list=el('pre',panel);list.style='max-height:180px;overflow:auto;direction:ltr'
 let page=0
 function show(){list.textContent=data.slice(page,page+100).map((row,i)=>[page+i+1,...row].join(' | ')).join('\n')}
 btn(panel,'−100',()=>{page=Math.max(0,page-100);show()})
 btn(panel,'+100',()=>{if(page+100<data.length)page+=100;show()})
 panel.ontoggle=()=>{if(panel.open)show()}
 el('p',panel,t('صف، عمود، مرجع، سماح مطلق، سماح نسبي ٪','Row, column, reference, absolute tolerance, relative tolerance %','שורה, עמודה, ייחוס, סבילות מוחלטת, סבילות יחסית %'))
 el('p',panel,'|Δ| ≤ abs + |ref| × % / 100')
 const input=el('textarea',panel);input.dir='ltr';input.style.width='100%';input.rows=4
 const msg=el('pre',panel);msg.style='max-height:180px;overflow:auto;direction:ltr'
 let result
 btn(panel,t('قارن','Compare','השוואה'),()=>{
 try{
 result=benchmarks(data,input.value)
 msg.textContent='OUTSIDE '+result.filter(r=>r.at(-1)==='OUTSIDE').length+' / '+result.length+'\n'+result.slice(0,100).map(r=>r.join(' | ')).join('\n')
 save.disabled=false
 }catch{msg.textContent=t('تحقق من الصف والعمود والقيم الرقمية','Check rows, columns and numeric values','בדקו שורות עמודות וערכים');save.disabled=true}
 })
 const save=btn(panel,'↓ CSV',()=>download('csv',['Row,Column,Actual,Reference,AbsoluteDifference,Limit,Status',...result.map(r=>r.join(','))].join('\r\n')))
 save.disabled=true
 input.oninput=()=>{save.disabled=true;msg.textContent=''}
}
