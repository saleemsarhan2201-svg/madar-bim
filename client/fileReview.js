import {related} from './handover.js'
import {readReviewZip} from './reviewZip.js'
import {verifyNC,boreOrder} from './ncAudit.js'
import {inspect} from './delivery.js'
import {taskId,taskMap} from './reviewTasks.js'
import {recordKey} from './register.js'

export function reviewFile({key,w,h,d,p,holes,parts}){
 const num=x=>Number(x).toFixed(3)
 const row=(x,y,diam)=>'  v '+num(x).padStart(10)+'s '+num(y).padStart(10)+' '+num(diam).padStart(9)
 const lines=['ST','** MADAR '+key+' REVIEW ONLY','  MADAR','  '+key,'  1','  '+key,'  '+p.grade,'  '+parts.length,'  PL'+d+'*'+h,'  B',...[w,h,0,0,d,0,d*7.85,2,0,0,0,0].map(n=>'  '+num(n)),...Array(4).fill('  -'),'AK']
 for(const [x,y] of [[0,0],[w,0],[w,h],[0,h],[0,0]])lines.push(row(x,y,0)+' 0.000 0.000 0.000 0.000')
 const order=boreOrder(holes)
 if(order.length)lines.push('BO',...order.map(o=>row(...o.v)))
 const text=[...lines,'EN',''].join('\r\n')
 return {text,order,num}
}

// Compare only the review format emitted by this version of MADAR.
// Strict line comparison catches extra operations even when the reader skips them.
export function comparePlate(item,text,edge,gap){
 if(!item.p.grade||item.p.windowCut)return ['UNSUPPORTED']
 const expected=reviewFile(item)
 const split=s=>s.replace(/\r\n/g,'\n').replace(/\n+$/,'').split('\n')
 const a=split(expected.text),b=split(text),issues=new Set()
 const fields={3:'MARK',5:'MARK',6:'GRADE',7:'QTY',8:'SECTION',10:'WIDTH',11:'HEIGHT',14:'THICKNESS'}
 for(let i=0;i<Math.max(a.length,b.length);i++){
  if(a[i]!==b[i])issues.add(fields[i]||(i<26?'HEADER':i<=31?'AK':'BO / END'))
 }
 if(!issues.size){
  try{
   if(!verifyNC(text,item.w,item.h,expected.order,edge,gap))issues.add('CLEARANCE / GEOMETRY')
  }catch{issues.add('PARSE')}
 }
 return [...issues]
}

export async function compareFiles(entries,files,edge,gap){
 const pending=new Map(),result=[]
 for(const file of files){
  const key=file.name.toUpperCase()
  if(!pending.has(key))pending.set(key,[])
  pending.get(key).push(file)
 }
 for(const item of entries){
  const key=item.key+'.NC1',group=pending.get(key)||[]
  pending.delete(key)
  if(!group.length){result.push({item,name:key,errors:['MISSING']});continue}
  for(const file of group){
   const errors=group.length>1?['DUPLICATE']:[]
   let hash=''
   try{
    const bytes=await file.arrayBuffer()
    hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
    errors.push(...comparePlate(item,new TextDecoder('utf-8',{fatal:true}).decode(bytes),edge,gap))
   }catch{errors.push('READ')}
   result.push({item,name:file.name,errors,hash})
  }
 }
 for(const group of pending.values())for(const file of group)result.push({name:file.name,errors:['EXTRA']})
 return result
}

export function batchPanel({open,body,rows,ref,profiles,t,el,btn,line,csv,table,edge,gap,getEntries}){
 const box=el('details',body)
 box.id='fileReview'
 const title=el('summary',box,t('مطابقة دفعة ملفات NC1','Compare NC1 batch','השוואת קובצי NC1'))
 title.style.cssText='padding:12px;background:#dae9ef;cursor:pointer;font-weight:bold'
 el('p',box,t('اختر حزمة ZIP الأصلية من MADAR أو ملفات NC1 منفردة. المقارنة تخص الصفائح المعروضة بالمرشّح الحالي. تطابق النص لا يعني اعتماد التشغيل.','Select one original MADAR ZIP or individual NC1 files. Comparison uses the current plate filter. A text match does not authorize machining.','בחרו ZIP מקורי של MADAR או קובצי NC1 נפרדים. ההשוואה לפי סינון הפלטות הנוכחי. התאמה אינה אישור הפעלה.'),'warn')
 const bar=line(box),input=el('input',bar)
 Object.assign(input,{type:'file',multiple:true,accept:'.nc1,.zip',id:'reviewNCFiles'})
 const output=el('div',box)
 let request=0
 function reset(){request++;output.replaceChildren()}
 btn(bar,t('فحص الدفعة','Compare batch','בדיקת אצווה'),async()=>{
  reset()
  const token=request,entries=getEntries(),files=[...input.files]
  const info=el('p',output,'…','result')
  if(!entries.length||!files.length){info.textContent=t('اختر صفائح وملفات للمقارنة','Select plates and files','בחרו פלטות וקבצים');return}
  if(files.some(f=>/\.zip$/i.test(f.name))){
   if(files.length!==1){info.textContent=t('اختر حزمة ZIP واحدة فقط','Select a single ZIP','בחרו ZIP אחד בלבד');return}
   try{
    const parts=await readReviewZip(files[0])
    if(token!==request||!box.isConnected)return
    files.splice(0,1,...parts)
    el('p',output,'ZIP · '+files.length+' NC1')
   }catch{
    info.className='warn'
    info.textContent=t('حزمة ZIP تالفة أو غير مدعومة. اختر حزمة NC1 الأصلية من MADAR حتى 32 ميغابايت.','Invalid or unsupported ZIP. Select an original MADAR NC1 package up to 32 MB.','ZIP פגום או לא נתמך. בחרו חבילת NC1 מקורית של MADAR עד 32 MB.')
    return
   }
  }
  if(files.length>600||files.some(f=>f.size>2e6)||files.reduce((n,f)=>n+f.size,0)>32e6){info.textContent='≤ 600 · 2 MB / file · 32 MB';return}
  if(!edge.value||!gap.value||!edge.checkValidity()||!gap.checkValidity()){info.textContent='mm ≥ 0';return}
  const limits=[+edge.value,+gap.value]
  try{
   const [audit,results]=await Promise.all([inspect(rows,ref,profiles),compareFiles(entries,files,...limits)])
   if(token!==request||!box.isConnected)return
   const tasks=taskMap(rows.reviewTasks),holds=new Map(),latest=new Map()
   for(const d of rows.records||[])latest.set(recordKey(d),d)
   const drawings=new Map()
   for(const d of latest.values()){
    if(!drawings.has(d.target))drawings.set(d.target,[])
    drawings.get(d.target).push(d)
   }
   for(const issue of audit.issues){
    const [code,id]=issue,task=tasks.get(taskId(issue))
    if(task?.[2]===2&&task[5]&&task[5]===await audit.issueStamp(issue))continue
    for(const mark of related(issue,audit)){
     if(!holds.has(mark))holds.set(mark,new Set())
     holds.get(mark).add(id+' '+code)
    }
   }
   const head=['File','F','P','Grade','Qty','NC1','Drawing','Pending','SHA-256']
   const data=[],queue=new Map()
   let flagged=0
   for(const {item,name,errors,hash} of results){
    if(!item){data.push([name,'—','—','—','—','EXTRA','—','—','']);continue}
    for(const p of item.parts){
     const id='P'+p.mark,revs=drawings.get(id)||[],notes=[...(holds.get(p.mark)||[])]
     const stamp=revs.length?await audit.stamp(id):''
     const state=revs.map(d=>[d.mode?'XYZ'[d.mode-1]+'='+d.plane:'3D','R'+d.rev,d.hash===stamp?'CURRENT':'STALE'].join(' ')).join(' / ')||'NO PART DRAWING'
     if(!revs.length||revs.some(d=>d.hash!==stamp)||notes.length)flagged++
     if(!revs.length)queue.set(id,{index:audit.index.get(id),id,mode:0,plane:0})
     for(const d of revs)if(d.hash!==stamp)queue.set(recordKey(d),{index:audit.index.get(id),id,mode:d.mode,plane:d.plane})
     data.push([name,item.key,id,p.grade||'—',item.parts.length,errors.join(' / ')||'MATCH',state,notes.join(' / ')||'—',hash||''])
    }
   }
   if(token!==request||!box.isConnected)return
   const matches=results.filter(r=>!r.errors.length).length
   info.textContent=t('مطابق','Matched','תואם')+' '+matches+' / '+results.length+' · '+t('صفوف تحتاج مراجعة الرسم أو المهام','Rows needing drawing or task review','שורות הדורשות בדיקת שרטוט או משימות')+' '+flagged
   if(flagged||matches!==results.length)info.className='warn'
   btn(output,'NC1 · CSV',()=>csv([['MADAR REVIEW ONLY','Edge mm',limits[0],'Gap mm',limits[1]],head,...data]))
   if(queue.size&&open)btn(output,t('فتح الرسومات الناقصة والمتغيّرة','Open missing and changed drawings','פתיחת שרטוטים חסרים וכאלה שהשתנו')+' · '+queue.size,()=>open('shop',[...queue.values()]))
   output.append(table(head,data.slice(0,300)))
   if(data.length>300)el('small',output,'300 / '+data.length+' · CSV '+data.length)
  }catch{if(token===request)info.textContent=t('تعذر إتمام الفحص','Comparison incomplete','ההשוואה לא הושלמה')}
 },true)
 input.onchange=reset
 return reset
}
