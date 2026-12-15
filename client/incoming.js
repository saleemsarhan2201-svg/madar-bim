import {plateSheet} from './changePack.js'
import {contours} from './clearances.js'
// Redraw from validated numbers. Do not render markup supplied in the archive.
function plateChanges(shop){
 const pairs=new Map()
 for(const [id,,version,profile,grade,finish,size,,bo,ak] of shop.slice(1)){
  if(profile!=='PL')continue
  requireValid(/^P[1-9]\d{0,9}$/.test(id)&&['BEFORE','NOW'].includes(version))
  const dims=size.split(' × ').map(Number)
  requireValid(dims.length===3&&dims.every(n=>n>0&&n<=500000))
  const holes=JSON.parse(bo),cut=JSON.parse(ak)
  const point=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<=500000)
  requireValid(Array.isArray(holes)&&holes.every(h=>point(h,3)&&h[2]>0))
  requireValid(Array.isArray(cut)&&(!cut.length||contours(cut).every(loop=>Array.isArray(loop)&&loop.every(v=>point(v,2)))))
  if(!pairs.has(id))pairs.set(id,{id})
  const pair=pairs.get(id)
  requireValid(!pair[version])
  pair[version]={grade,finish,width:dims[0],height:dims[1],thickness:dims[2],holes,windowCut:cut.length?cut:null}
 }
 return [...pairs.values()]
}
import {readChangeZip} from './reviewZip.js'

function requireValid(ok){if(!ok)throw Error('Package')}
async function hash(bytes){
 const digest=await crypto.subtle.digest('SHA-256',bytes)
 return Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('')
}
// The exporter quotes every field, including multiline notes.
export function parseTable(text){
 const rows=[]
 let row=[],pos=0
 while(pos<text.length){
  requireValid(text[pos++]==='"')
  let field=''
  for(;;){
   const end=text.indexOf('"',pos)
   requireValid(end!==-1)
   field+=text.slice(pos,end);pos=end+1
   if(text[pos]!=='"')break
   field+='"';pos++
  }
  row.push(field)
  requireValid(row.length<=32)
  if(text[pos]===','){pos++;continue}
  if(pos<text.length){
   if(text[pos]==='\r')pos++
   requireValid(text[pos++]==='\n')
  }
  requireValid(rows.length<250000)
  rows.push(row);row=[]
 }
 requireValid(!row.length&&rows.length)
 return rows
}
const names=['quantities','shop','cages','drawings','findings','tasks','parts','review']
export async function receive(file,snapshot){
 const items=await readChangeZip(file),files=new Map(items)
 requireValid(items.length===files.size)
 const csv=name=>parseTable(new TextDecoder('utf-8',{fatal:true}).decode(files.get(name+'.csv')))
 const manifest=csv('checksums')
 const seen=new Set(['checksums.csv'])
 for(const [path,expected] of manifest.slice(1)){
  requireValid(!seen.has(path)&&files.has(path)&&await hash(files.get(path))===expected)
  seen.add(path)
 }
 requireValid(seen.size===files.size)
 const index=csv('index')
 requireValid(index[0][0]==='MADAR BIM'&&index[2][0]==='Previous JSON SHA-256'&&index[3][0]==='Current JSON SHA-256')
 const previous=index[2][1],current=index[3][1]
 requireValid([previous,current].every(v=>/^[a-f0-9]{64}$/.test(v)))
 const table=new Map()
 for(const row of index.slice(8)){
  requireValid(files.has(row[0])&&!table.has(row[0]))
  table.set(row[0],row)
 }
 requireValid(table.size===files.size-2&&!table.has('index.csv')&&!table.has('checksums.csv'))
 const tables={}
 for(const name of names){
  const data=csv(name),record=table.get(name+'.csv')
  requireValid(record&&data.length-1===Number(record[2])&&data.every(r=>r.length===data[0].length))
  tables[name]=data
 }
 const ids=new Set()
 for(const [id,state,,,path] of tables.review.slice(1)){
  requireValid(/^P[1-9]\d{0,9}$/.test(id)&&!ids.has(id)&&['CURRENT','REMOVED'].includes(state))
  ids.add(id)
  requireValid(path===(files.has('plates/'+id+'.svg')?'plates/'+id+'.svg':'—'))
 }
 const local=await hash(new TextEncoder().encode(snapshot))
 const pairs=plateChanges(tables.shop)
 requireValid(pairs.length===files.size-10&&pairs.every(p=>ids.has(p.id)&&files.has('plates/'+p.id+'.svg')))
 return {pairs,tables,local,current,previous,created:index[1][1],count:files.size,match:local===current?'CURRENT':local===previous?'PREVIOUS':'DIFFERENT'}
}

export function incoming({root,el,t,btn,line,grid,rows,data,pack,open,isolate,csv,localAI,holds}){
 const box=el('details',root);box.id='incoming'
 el('summary',box,t('فحص حزمة تغييرات واردة','Check incoming change package','בדיקת חבילת שינויים נכנסת')).style.cssText='padding:12px;background:#dbe9ef;cursor:pointer;font-weight:bold'
 el('p',box,t('اختر ZIP تغييرات الورشة الأصلي حتى 32 ميغابايت. الفحص محلي ولا يغيّر المشروع. البصمات لا تثبت هوية المرسل أو صلاحية التصنيع.','Choose an original workshop change ZIP up to 32 MB. Local read-only review. Checksums do not verify the sender or authorize production.','בחרו ZIP שינויים מקורי עד 32 MB. בדיקה מקומית לקריאה בלבד. הבדיקה אינה מאמתת את השולח או מאשרת ייצור.'))
 const file=el('input',box);Object.assign(file,{type:'file',accept:'.zip',id:'incomingFile'})
 const out=el('div',box)
 let token=0
 file.onchange=async()=>{
  const request=++token,f=file.files[0]
  out.replaceChildren()
  if(!f)return
  const state=el('p',out,'…','result')
  try{
   const {pairs,tables,local,current,previous,created,count,match}=await receive(f,pack())
   if(token!==request||!out.isConnected)return
   const labels={CURRENT:t('تطابق النسخة الحالية','Current version matches','הגרסה הנוכחית תואמת'),PREVIOUS:t('المشروع المفتوح هو النسخة السابقة','Open model matches previous version','המודל הפתוח תואם לגרסה הקודמת'),DIFFERENT:t('المشروع لا يطابق أيًا من النسختين','Neither version matches','אין התאמה לאף גרסה')}
   state.textContent=labels[match]+' · '+count+' · '+created
   state.dataset.match=match
   if(match!=='CURRENT')state.className='warn'
   const review=tables.review.slice(1),affected=new Set(review.filter(r=>r[1]==='CURRENT').map(r=>r[0]))
   for(const [id] of tables.drawings.slice(1))affected.add(id)
   for(const [,id] of tables.cages.slice(1))affected.add(id)
   for(const [,id] of tables.findings.slice(1))affected.add(id)
   for(const [id] of tables.tasks.slice(1))affected.add(id)
   const marks=new Set()
   if(match==='CURRENT')for(const id of affected){
    for(const p of data.targets[data.index.get(id)]?.[1]||[])marks.add(p.mark)
   }
   const queue=data.issues.filter(([k,id])=>['sheet','cage','stale'].includes(k)&&affected.has(id))
   const actions=line(out)
   btn(actions,t('عزل القطع المعنية 3D','Isolate affected parts 3D','בידוד רכיבים 3D'),()=>isolate(marks)).disabled=!marks.size
   btn(actions,t('مراجعة الرسومات المعنية','Review affected drawings','בדיקת שרטוטים מושפעים'),()=>{
    open('shop',queue.map(([,id,,d])=>({id,index:data.index.get(id),mode:d?.mode||0,plane:d?.plane||0})))
   }).disabled=match!=='CURRENT'||!queue.length
   const receipt=[['MADAR · REVIEW ONLY',match],['Package',f.name],['UTC',new Date().toISOString()],['Files',count],['Local SHA-256',local],['Current SHA-256',current],['Previous SHA-256',previous],['Part','Package state','Package findings','Local findings'],...review.map(([id,s,p])=>[id,s,p,match!=='CURRENT'||s!=='CURRENT'?'—':holds.has(id)?'PENDING':'NONE FLAGGED'])]
   btn(actions,t('إيصال الفحص','Review receipt','אישור בדיקה')+' · CSV',()=>csv(receipt))
   const counts=Object.fromEntries(names.map(n=>[n,tables[n].length-1]))
   counts.pending=review.filter(r=>r[2]==='PENDING').length
   counts.removed=review.filter(r=>r[1]==='REMOVED').length
   const summary=el('p',out,t('صفوف التصنيع / التسليح / المهام','Shop / rebar / task rows','שורות ייצור / זיון / משימות')+' · '+[counts.shop,counts.cages,counts.tasks].join(' / '))
   const ai=btn(actions,t('ملخص محلي للحزمة','Local package summary','סיכום חבילה מקומי'),async()=>{
    ai.disabled=true
    try{
     const result=await localAI('In '+document.documentElement.lang+' summarize BIM review table row counts in two sentences. No approvals or design advice. '+JSON.stringify({match,counts}))
     summary.textContent=result
    }catch{summary.textContent=t('ملخص عددي · قطع معلقة / محذوفة','Counts · pending / removed','ספירה · בהמתנה / הוסרו')+' · '+counts.pending+' / '+counts.removed}
    finally{ai.disabled=false}
   })
   if(pairs.length){
    const picker=el('select',out)
    picker.setAttribute('aria-label',t('الصفيحة','Plate','פלטה'))
    pairs.forEach((p,i)=>picker.add(new Option(p.id,i)))
    const preview=el('img',out)
    preview.style.cssText='display:block;width:100%;max-width:860px;height:auto'
    picker.onchange=()=>{
     const pair=pairs[+picker.value]
     preview.alt=pair.id
     preview.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(plateSheet(pair,t))
    }
    picker.onchange()
   }
   const titles=[t('الكميات','Quantities','כמויות'),t('التصنيع','Fabrication','ייצור'),t('التسليح','Cages','זיון'),t('الرسومات','Drawings','שרטוטים'),t('الفحوص','Findings','ממצאים'),t('المهام','Tasks','משימות'),t('العناصر','Parts','רכיבים'),t('المراجعة','Review','סקירה')]
   for(const [i,key] of names.entries()){
    const panel=el('details',out),rows=tables[key]
    el('summary',panel,titles[i]+' · '+counts[key]).style.cssText='cursor:pointer;padding:8px'
    if(!counts[key])continue
    const nav=line(panel),area=el('div',panel)
    let offset=0
    const prev=btn(nav,'−',()=>{offset-=40;render()}),label=el('span',nav),next=btn(nav,'+',()=>{offset+=40;render()})
    function render(){
     area.replaceChildren()
     prev.disabled=!offset;next.disabled=offset+40>=counts[key]
     label.textContent=(offset+1)+'–'+Math.min(offset+40,counts[key])
     grid(area,rows[0],rows.slice(offset+1,offset+41))
    }
    panel.ontoggle=()=>{if(panel.open)render()}
   }
  }catch{
   if(token!==request)return
   out.replaceChildren()
   el('p',out,t('تعذّر التحقق من الحزمة. راجع نوع الملف وحجمه وسلامة محتوياته.','Package verification failed. Check file type, size and contents.','בדיקת החבילה נכשלה. בדקו סוג קובץ, גודל ותוכן.'),'warn')
  }
 }
}
