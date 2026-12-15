import {changePack} from './changePack.js'
import {diff} from './revisions.js'
import {taskId,taskMap} from './reviewTasks.js'
import {recordKey} from './register.js'

import {inventory} from './cutting.js'
import {fixtures} from './fabrication.js'

function shopItems(rows){
 const out=new Map()
 for(const p of rows){
  const id='P'+p.mark
  if(p[0]<3&&p[7]){
   out.set(id,[p[7],p.grade,p.finish,+(p[[5,4,6][p[0]]]*1000).toFixed(4),JSON.stringify(p.miter??[]),'',''])
  }else if([4,7,8].includes(p[0])){
   const {width,height,thickness,holes,windowCut}=inventory([p],fixtures).plates[0]
   out.set(id,['PL',p.grade,p.finish,[width,height,thickness].join(' × '),'',JSON.stringify(holes),JSON.stringify(windowCut??[])])
  }
 }
 return out
}
export function shopChanges(before,after){
 const a=shopItems(before),b=shopItems(after),out=[]
 for(const id of new Set([...a.keys(),...b.keys()])){
  const old=a.get(id),now=b.get(id)
  if(JSON.stringify(old)===JSON.stringify(now))continue
  const cols=['Profile','Grade','Finish','Size mm','Miter','Holes','Openings']
  const delta=old&&now?cols.filter((_,j)=>old[j]!==now[j]).join(' / '):old?'REMOVE':'ADD'
  if(old)out.push([id,delta,'BEFORE',...old])
  if(now)out.push([id,delta,'NOW',...now])
 }
 return out
}

// Compare part marks. F numbers depend on ordering and are not stable IDs.
export function impact(before,after,old,current,t){
 const {changes,counts}=diff(before,after,t)
 const ids=new Set(changes.filter(r=>r[0]!==4).map(r=>r[1]))
 const stages=current.stages.map((row,i)=>row.map((v,j)=>+(v-old.stages[i][j]).toFixed(4)))
 const delta=stages.reduce((sum,row)=>row.map((n,j)=>+(sum[j]+n).toFixed(4)),[0,0,0,0,0])
 const schedule=new Map()
 for(const [data,factor] of [[old,-1],[current,1]])for(const [stage,id,kind,d,n,l,kg] of data.schedule){
  const key=JSON.stringify([stage,id,kind,d,l])
  if(!schedule.has(key))schedule.set(key,[stage,id,kind,d,l,0,0])
  const row=schedule.get(key)
  row[5]+=n*factor;row[6]=+(row[6]+kg*factor).toFixed(4)
 }
 const bbs=[...schedule.values()].filter(row=>row[5])
 const drawings=[],views=new Set()
 const a=new Map(old.revisions.map(r=>[recordKey(r[0]),r]))
 const b=new Map(current.revisions.map(r=>[recordKey(r[0]),r]))
 for(const key of new Set([...a.keys(),...b.keys()])){
  const x=a.get(key),y=b.get(key)
  const label=r=>r?'R'+r[0].rev+' '+r[1]:'—'
  if(label(x)===label(y)&&x?.[0].hash===y?.[0].hash)continue
  const d=(y||x)[0]
  drawings.push([d.target,d.mode?'XYZ'[d.mode-1]+' '+d.plane:'3D',label(x),label(y)])
  if(y?.[1]==='STALE')views.add(key)
 }
 const findings=[],active=[],tasks=[]
 const prior=new Map(old.issues.map(r=>[taskId(r),r]))
 const now=new Map(current.issues.map(r=>[taskId(r),r]))
 const left=taskMap(before.reviewTasks),right=taskMap(after.reviewTasks)
 for(const key of new Set([...prior.keys(),...now.keys(),...left.keys(),...right.keys()])){
  const x=prior.get(key),y=now.get(key),r=y||x
  if(r&&(!x||!y||x[2]!==y[2])){
   findings.push([!x?'NEW':!y?'ABSENT':'CHANGED',r[1],r[0],x?.[2]??'—',y?.[2]??'—'])
   if(y)active.push(y)
  }
  const first=left.get(key),last=right.get(key)
  if(JSON.stringify(first)!==JSON.stringify(last)){
   const values=row=>row?row.slice(1,5):['—','—','—','—']
   tasks.push([r?.[1]||'—',r?.[0]||key,...values(first),...values(last)])
  }
 }
 const queue=current.issues.filter(r=>r[0]==='stale'?views.has(recordKey(r[3])):['sheet','cage'].includes(r[0])&&ids.has(r[1]))
 return {shop:shopChanges(before,after),changes,counts,ids,stages,delta,bbs,drawings,findings,active,tasks,queue}
}

export function impactPanel({root,rows,data,holds,profiles,inspect,unpack,valid,classify,zip,pack,download,el,t,btn,line,grid,stages,fields,labels,open,isolate,csv,localAI}){
 const box=el('details',root);box.id='impact'
 const heading=el('summary',box,t('أثر التعديلات على التسليم','Delivery changes','השפעת שינויים על המסירה'))
 heading.style.cssText='padding:12px;cursor:pointer;background:#e1edf1;font-weight:bold'
 el('p',box,t('اختر نسخة JSON سابقة من المشروع نفسه. تُطابق القطع برقم P دون استبدال التصميم. غياب ملاحظة لا يثبت إصلاحها.','Choose an earlier JSON copy of this project. P marks identify parts. The design stays unchanged. Absent findings are not confirmed fixes.','בחרו גרסת JSON קודמת של אותו פרויקט. זיהוי לפי P ללא החלפת המודל. היעדר הערה אינו אישור לתיקון.'))
 btn(box,t('تنزيل النسخة الحالية','Download current snapshot','הורדת גרסה נוכחית'),()=>download('json',pack()))
 const file=el('input',box)
 Object.assign(file,{type:'file',accept:'.json',id:'impactFile'})
 const out=el('div',box)
 let token=0
 file.onchange=async()=>{
  const request=++token,source=file.files[0]
  out.replaceChildren()
  if(!source)return
  const caption=el('p',out,'…','result')
  try{
   if(source.size>32e6)throw Error()
   const raw=await source.text()
   if(JSON.parse(raw)?.version!==2)throw Error()
   const before=unpack(raw)
   if(!valid(before)||new Set(before.map(p=>p.mark)).size!==before.length||before.some(p=>!p.mark))throw Error()
   const old=await inspect(before,classify(before),profiles)
   if(request!==token||!out.isConnected)return
   const r=impact(before,rows,old,data,t)
   const [added,deleted,edited]=r.counts
   caption.textContent=t('مضاف / محذوف / معدّل','Added / removed / edited','נוסף / נמחק / עודכן')+' · '+[added,deleted,edited].join(' / ')
   const marks=new Set(rows.filter(p=>r.ids.has('P'+p.mark)).map(p=>p.mark))
   const actions=line(out)
   btn(actions,t('عزل التغييرات 3D','Isolate changes 3D','בידוד שינויים 3D'),()=>isolate(marks)).disabled=!marks.size
   btn(actions,t('فتح الرسومات المتأثرة','Open affected drawings','פתיחת שרטוטים מושפעים')+' · '+r.queue.length,()=>{
    open('shop',r.queue.map(([,id,,d])=>({id,index:data.index.get(id),mode:d?.mode||0,plane:d?.plane||0})))
   }).disabled=!r.queue.length
   const pending=r.active.filter(x=>x[0]==='end')
   btn(actions,t('مراجعة الأطراف الجديدة','Review new ends','בדיקת קצוות חדשים')+' · '+pending.length,()=>open('joints',pending)).disabled=!pending.length
   const shopMarks=new Set(r.shop.filter(v=>v[2]==='NOW').map(v=>+v[0].slice(1)))
   btn(actions,t('عزل تغييرات التصنيع','Isolate shop changes','בידוד שינויים לייצור')+' · '+shopMarks.size,()=>isolate(shopMarks)).disabled=!shopMarks.size
   const note=el('p',out)
   const counts={added,deleted,edited,currentShopChanges:shopMarks.size,newOrChangedFindings:r.active.length,drawings:r.queue.length,taskChanges:r.tasks.length,profileMetresDelta:r.delta[1],cageKgDelta:r.delta[4]}
   const ai=btn(actions,t('تلخيص الفروقات محليًا','Local change summary','סיכום שינויים מקומי'),async()=>{
    ai.disabled=true
    try{note.textContent=await localAI('In '+document.documentElement.lang+' summarize these BIM changes in 3 short points. No approval or design advice. '+JSON.stringify(counts))}
    catch{note.textContent=t('النموذج المحلي غير متاح. راجع الجداول أدناه.','Local model unavailable. See the tables below.','המודל המקומי לא זמין. ראו טבלאות.')}
    finally{ai.disabled=false}
   })
   const tables=[
    [t('تغيّر الكميات','Quantity changes','הפרשי כמויות'),fields,[...r.stages.map((v,i)=>[stages[i],...v]),['Σ Δ',...r.delta]]],
    [t('مراجعة القص والثقوب','Cut and hole review','בדיקת חיתוך וקדחים'),['P','Change','Version','Profile','Grade','Finish','Size mm','Miter','Holes XYØ mm (center)','Openings mm'],r.shop],
    [t('تغيّر التسليح التقديري','Estimated cage changes','שינויים משוערים בזיון'),['Stage','P','Type','Ø mm','Each mm','Δ Qty','Δ kg'],r.bbs.map(([i,...v])=>[stages[i],...v])],
    [t('تغيّر الرسومات','Drawing changes','שינויים בשרטוטים'),['ID','View','Before','Now'],r.drawings],
    [t('تغيّر الملاحظات','Finding changes','שינויים בהערות'),['Status','ID','Finding','Before','Now'],r.findings.map(([a,b,c,...v])=>[a,b,labels[c],...v])],
    [t('تغيّر المهام','Task changes','שינויים במשימות'),['ID','Code','Old owner','Old state','Old due','Old note','Owner','State','Due','Note'],r.tasks],
    [t('تفاصيل العناصر','Part details','פרטי רכיבים'),['Change','ID','Field','Before','Now'],r.changes.map(([k,...v])=>[['ADD','REMOVE','EDIT','','PROJECT'][k],...v])]
   ]
   changePack({out,el,btn,t,data,holds,zip,download,tables,before,rows,r,raw,pack})
   btn(actions,'Δ CSV',()=>csv([['PRELIMINARY · CURRENT MINUS PREVIOUS',source.name],['Task states','0 Open','1 In progress','2 Reviewed'],...tables.flatMap(([title,head,values])=>[[title],head,...values,[]])]))
   el('small',out,t('الحالي ناقص السابق. أوزان الأقفاص تقريبية دون خطافات أو تراكب. أول 100 صف لكل جدول، والملف كامل.','Current minus previous. Cage estimates exclude hooks and laps. First 100 rows shown per table, full CSV.','נוכחי פחות קודם. אומדן כלובים ללא ווים וחפיפות. 100 שורות ראשונות בכל טבלה וקובץ מלא.'))
   for(const [title,head,values] of tables){
    const panel=el('details',out);panel.open=values===tables[0][2]
    el('summary',panel,title+' · '+values.length).style.cssText='padding:9px;cursor:pointer;font-weight:bold'
    if(values.length)grid(panel,head,values.slice(0,100))
   }
  }catch{
   out.replaceChildren()
   el('p',out,t('تعذّرت المقارنة. اختر ملف مشروع MADAR بصيغة JSON حتى 32 ميغابايت بأرقام قطع فريدة.','Choose a MADAR JSON up to 32 MB with unique part marks.','בחרו קובץ JSON של MADAR עד 32 MB עם סימני חלק ייחודיים.'),'warn')
  }
 }
}
