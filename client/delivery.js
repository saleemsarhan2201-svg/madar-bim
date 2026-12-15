import {incoming} from './incoming.js'
import {impactPanel} from './impact.js'
import {junctions,related,report} from './handover.js'
import {taskId,taskMap,stockPanel} from './reviewTasks.js'
import {mesh} from './space.js'
import {cage} from './factory.js'
import {fingerprint,recordKey,viewTargets} from './register.js'

export async function inspect(rows,ref,profiles){
 const issues=[],targets=viewTargets(rows,ref),index=new Map(targets.map(([s],i)=>[s.split(' ')[0],i]))
 const revisions=[],latest=new Map(),hashes=new Map(),drawn=new Set()
 for(const d of rows.records||[])latest.set(recordKey(d),d)
 for(const d of latest.values()){
  const i=index.get(d.target)
  if(i==null){revisions.push([d,'REMOVED']);issues.push(['removed',d.target,'R'+d.rev,d]);continue}
  drawn.add(d.target)
  if(!hashes.has(i))hashes.set(i,await fingerprint(targets[i],ref))
  revisions.push([d,hashes.get(i)===d.hash?'CURRENT':'STALE'])
  if(hashes.get(i)!==d.hash)issues.push(['stale',d.target,'R'+d.rev+' · '+(d.mode?'XYZ'[d.mode-1]+' '+d.plane:'3D'),d])
 }
 const ends=new Set(rows.filter(p=>p.host&&[4,7,8].includes(p[0])).map(p=>p.host+'/'+p.end))
 const schedule=[]
 const stages=Array.from({length:6},()=>[0,0,0,0,0])
 for(const p of rows){
  const id='P'+p.mark,r=stages[p.stage||0]
  r[0]++
  if(p[0]<3&&p[7]){
   r[1]+=p[[5,4,6][p[0]]]
   if(!p.grade)issues.push(['grade',id,p[7]])
   if(!drawn.has(id))issues.push(['sheet',id,p[7]])
  }
  if([4,7,8].includes(p[0])){
   if(!drawn.has(id))issues.push(['sheet',id,'PL'])
   if(p[0]!==8&&!p.grade)issues.push(['grade',id,'PL'])
  }
  if(p[0]===7){r[2]++;r[3]+=p[8][6]*p[8][7]}
  if(p.cage){
   const {l,n,w,h,d,e}=cage(p)
   for(const [type,diameter,count,length] of [['long',d,4,l],['link',e,n,2*(w+h)]]){
    schedule.push([p.stage||0,id,type,diameter,count,length,+((length*count*diameter**2*Math.PI*.00785)/4000).toFixed(4)])
   }
   r[4]+=(4*l*d*d+2*(w+h)*n*e*e)*Math.PI*.00785/4000
   if(!drawn.has(id))issues.push(['cage',id,'4 × Ø'+d+' · '+n+' × Ø'+e])
  }
 }
 let summary=''
 if(rows.some(p=>p[0]<3))try{
  const m=mesh(rows,profiles,0),free=new Set(m.free),degree=new Uint32Array(m.nodes.length)
  for(const {i,j} of m.bars){degree[i]++;degree[j]++}
  const joints=junctions(m)
  issues.push(...joints)
  if(joints.length===5000)issues.push(['mesh','—','Junction limit 5000'])
  const seen=new Map()
  for(const {i,j,p} of m.bars){
   const key=Math.min(i,j)+'/'+Math.max(i,j)
   if(seen.has(key))issues.push(['duplicate','P'+p.mark,'P'+seen.get(key)])
   else seen.set(key,p.mark)
  }
  // Endpoints near each other are flagged without moving or merging nodes.
  const tip=new Map()
  for(const {i,j,p} of m.bars)for(const k of [i,j])if(degree[k]===1)tip.set(k,p.mark)
  for(const [i,mark] of tip){
   let closest=-1,dist=.0050000001
   for(let j=0;j<m.nodes.length;j++)if(i!==j){
    const d=m.nodes[i].distanceTo(m.nodes[j])
    if(d<dist){dist=d;closest=j}
   }
   if(closest>=0&&(!tip.has(closest)||i<closest))
    issues.push(['gap','P'+mark,(i+1)+' ↔ '+(closest+1)+' · '+(dist*1000).toFixed(3)+' mm'])
  }
  summary=[m.nodes.length,m.fixed.length,m.free.length].join(' / ')
  for(const {i,j,p} of m.bars){
   const id='P'+p.mark
   if(free.has(i+1)||free.has(j+1))issues.push(['free',id,[i+1,j+1].join(' — ')])
   if(p[7]&&p[0]>0)for(const [node,sign] of [[i,-1],[j,1]]){
    const side=sign<0?0:1
    if(degree[node]>1&&!ends.has(p.mark+'/'+sign)&&!p.miter?.[side]&&!p.miter?.[side+2])
     issues.push(['end',id,sign<0?'−':'+'])
   }
  }
 }catch(e){issues.push(['mesh','—',e.message])}
 async function stamp(id){
  const i=index.get(id)
  if(i==null)return ''
  if(!hashes.has(i))hashes.set(i,await fingerprint(targets[i],ref))
  return hashes.get(i)
 }
 async function issueStamp(r){
  if(!['junction','duplicate'].includes(r[0]))return stamp(r[1])
  const other=r[2].split(' ')[0]
  const pair=await Promise.all([stamp(r[1]),stamp(other)])
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(pair.join('/')))
  return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
 }
 return {issues,stages,index,summary,schedule,stamp,issueStamp,targets,revisions}
}

export async function delivery({rows,ref,profiles,body,t,el,line,btn,pick,csv,open,localAI,stages,apply,download,isolate,valid,unpack,classify,zip,pack}){
 const root=el('div',body);root.id='delivery'
 const title=el('p',root,t('جارٍ فحص النموذج…','Checking model…','בודק מודל…'),'result')
 const data=await inspect(rows,ref,profiles)
 if(!root.isConnected)return
 const labels={
 junction:t('طرف على محور عضو دون عقدة مشتركة','Endpoint on member without shared node','קצה על ציר רכיב ללא צומת משותף'),
 duplicate:t('عضوان بنقطتي طرف متطابقتين','Members sharing both endpoints','רכיבים בעלי קצוות זהים'),
 gap:t('فجوة طرفية حتى 5 مم','Endpoint gap up to 5 mm','פער קצה עד 5 מ״מ'),
 free:t('عضو غير متصل بالقاعدة','Disconnected member','רכיב מנותק מהבסיס'),
 mesh:t('تعذّر تكوين الإطار','Frame unavailable','בניית המסגרת נכשלה'),
 stale:t('تغيّر الرسم','Drawing changed','שרטוט השתנה'),
 removed:t('مرجع محذوف','Removed reference','הפניה נמחקה'),
 sheet:t('دون رسم قطعة مسجّل','No registered part drawing','ללא שרטוט חלק רשום'),
 grade:t('الخامة غير مسجلة','Missing grade','חומר חסר'),
 cage:t('قفص دون رسم قطعة','Cage without part drawing','כלוב ללא שרטוט חלק'),
 end:t('طرف مشترك بلا تفصيلة مرتبطة','Shared end without linked detail','קצה משותף ללא פרט מקושר')}
 title.textContent=rows.length+' '+t('عنصر','parts','רכיבים')+' · '+data.issues.length+' '+t('بند مراجعة','review items','פריטים לבדיקה')
 el('p',root,t('العقد / المثبتة / غير المتصلة بالقاعدة','Nodes / fixed / disconnected','צמתים / רתומים / מנותקים')+' · '+(data.summary||'—'))
 el('p',root,t('فحص هندسي أولي بتطابق نقاط الأطراف وتثبيت أدنى منسوب. راجع الحاجة لكل وصلة. لا يعتمد التصميم أو التصنيع.','Endpoint matching with lowest level fixed. Review each joint suggestion. No design or production approval.','התאמת קצוות וריתום המפלס הנמוך. יש לבדוק כל הצעה. אין אישור לתכן או לייצור.'),'warn')
 function grid(parent,head,items){
  const table=el('table',el('div',parent,'','scroll'))
  for(const row of [head,...items]){
   const tr=table.insertRow()
   for(const v of row){const c=tr.insertCell();if(v instanceof Node)c.append(v);else c.textContent=v}
  }
 }
 const totals=data.stages.map((s,i)=>[stages[i],...s.map(x=>+x.toFixed(3))])
 const fields=[t('المرحلة','Stage','שלב'),'P',t('مقاطع م','Profiles m','פרופילים מ׳'),t('وصلات','Joints','חיבורים'),t('براغي الوصلات','Joint bolts','ברגי חיבור'),t('أقفاص ≈ kg','Cages ≈ kg','כלובים ≈ ק״ג')]
 grid(root,fields,totals)
 el('small',root,t('وزن الأقفاص النظري دون خطافات أو تراكب، بكثافة 7850 كغ/م³.','Cages at 7850 kg/m³ excluding hooks and laps.','משקל כלובים לפי 7850 ק״ג למ״ק ללא ווים וחפיפות.'))
 const tasks=taskMap(rows.reviewTasks)
 const states=[t('مفتوحة','Open task','פתוחה'),t('قيد العمل','In progress','בטיפול'),t('تمت المراجعة','Reviewed','נבדקה')]
 const changed=new Set()
 for(const r of data.issues){
  const key=taskId(r),saved=tasks.get(key)
  if(!saved||!data.index.has(r[1]))continue
  if(saved[5]!==await data.issueStamp(r))changed.add(key)
 }
 if(!root.isConnected)return
 const records=new Map(data.issues.map(r=>{
  const key=taskId(r),row=tasks.get(key)||[key,'',0,'','']
  return [r,changed.has(key)?[key,row[1],0,row[3],row[4]]:row]
 }))
 const record=r=>records.get(r)
 const now=new Date(),today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-')
 const late=r=>{const [,,state,date]=record(r);return state!==2&&date&&date<today}
 const holds=new Set()
 for(const r of data.issues)if(record(r)[2]!==2){
  for(const n of related(r,data))holds.add('P'+n)
 }
 stockPanel({rows,schedule:data.schedule,root,el,t,line,pick,btn,stages,csv,grid,holds})
 const again=t('إعادة المراجعة','Recheck','בדיקה חוזרת'),overdue=t('متأخرة','Overdue','באיחור')
 const recheck=r=>changed.has(taskId(r))
 if(changed.size)el('p',root,t('تغيّرت بيانات القطعة أو حُفظت المهمة قبل تفعيل التتبع. أُعيد فتحها مع الاحتفاظ بالمسؤول والملاحظات.','Part data changed or the task predates tracking. Reopened with owner and notes retained.','נתוני החלק השתנו או שהמשימה קדמה למעקב. נפתחה מחדש עם האחראי וההערות.'),'warn')
 const metrics=line(root)
 function quick(title,rows,n){
  const b=btn(metrics,title+' · '+rows.length,()=>{stateFilter.selectedIndex=n;filter.selectedIndex=0;search.value='';refresh()})
  b.disabled=!rows.length
 }
 quick(overdue,data.issues.filter(late),4)
 quick(again,data.issues.filter(recheck),5)
 quick(t('دون مسؤول','Unassigned','ללא אחראי'),data.issues.filter(r=>!record(r)[1]),6)
 const bar=line(root),keys=Object.keys(labels),filter=pick(bar,[t('كل البنود','All items','כל הפריטים'),...Object.values(labels)])
 const search=el('input',bar);search.placeholder='P12 / A3'
 const stateFilter=pick(bar,[t('جميع الحالات','All statuses','כל המצבים'),...states,overdue,again,t('دون مسؤول','Unassigned','ללא אחראי')])
 stateFilter.id='reviewStatus'
 const editor=el('details',root)
 el('summary',editor,t('إسناد مهمة ومتابعتها','Assign and track a task','הקצאה ומעקב')).style.cssText='cursor:pointer;padding:10px;font-weight:bold'
 const select=el('select',editor);select.id='reviewTarget'
 const form=el('div',editor,'','fields')
 const state=pick(form,states);state.id='reviewState'
 const due=el('input',form);due.type='date';due.id='reviewDate'
 const comment=el('input',form);comment.maxLength=200;comment.placeholder=t('ملاحظة','Note','הערה')
 const owner=el('input',form);owner.placeholder=t('المسؤول عن القائمة','List owner','אחראי לרשימה');owner.maxLength=70
 const save=btn(editor,t('حفظ المهمة في المشروع','Save task in project','שמירת משימה בפרויקט'),async()=>{
  const row=items[+select.value]
  if(!row||!due.reportValidity())return
  const key=taskId(row),updated=new Map(tasks)
  const saved=[key,owner.value.trim(),+state.value,due.value,comment.value.trim()]
  const stamp=await data.issueStamp(row)
  if(!root.isConnected||items[+select.value]!==row)return
  if(stamp)saved.push(stamp)
  updated.set(key,saved)
  if(updated.size>10000)return alert('10,000')
  const next=rows.slice();next.reviewTasks=[...updated.values()]
  apply(next)
 },true)
 el('small',editor,t('المراجعة لا تلغي التنبيه. تُحفظ البيانات مع نسخة المشروع وتظهر لمن تشاركها معه.','Review keeps the finding visible. Task details travel with shared project copies.','בדיקה אינה מסתירה התראה. פרטי משימות נשמרים בעותק המשותף.'))
 function loadTask(){
  const row=items[+select.value]
  const [,who,step,date,text]=row?record(row):['','',0,'','']
  owner.value=who;state.value=step;due.value=date;comment.value=text;save.disabled=!row
 }
 select.onchange=loadTask
 const actions=line(root),status=el('p',root),view=el('div',root)
 let items=[],page=0
 const prev=btn(actions,'−',()=>{page--;render()}),next=btn(actions,'+',()=>{page++;render()})
 const head=['ID',t('المراجعة','Review','בדיקה'),t('تفاصيل','Details','פרטים')]
 btn(actions,t('تصدير المهام','Export tasks','יצוא משימות')+' · CSV',()=>csv([[...head,'Owner','Code','State','Due','Note','Recheck','Overdue'],...items.map((r,i)=>{
  const [k,id,v]=r,[,who,step,date,text]=record(r)
  return [id,labels[k],v,i===+select.value?owner.value:who,k,states[i===+select.value?+state.value:step],i===+select.value?due.value:date,i===+select.value?comment.value:text,!!recheck(r),!!late(r)]
 })]))
 btn(actions,'Σ CSV',()=>csv([fields,...totals]))
 if(data.schedule.length)btn(actions,'BBS · CSV',()=>csv([['CAGE ESTIMATE ONLY · NO HOOKS OR LAPS'],['Stage','P','Type','Diameter mm','Qty','Each mm','Approx kg'],...data.schedule.map(([s,...row])=>[stages[s],...row])]))
 const batch=btn(actions,t('تجهيز الوصلات المحددة','Prepare filtered joints','הכנת חיבורים מסוננים'),()=>open('joints',items.filter(r=>r[0]==='end')))
 const drawing=r=>['sheet','stale','cage'].includes(r[0])
 const queue=btn(actions,t('مراجعة الرسومات بالتتابع','Review drawings in sequence','סקירת שרטוטים ברצף'),()=>{
  open('shop',items.filter(drawing).map(([,id,,d])=>({id,index:data.index.get(id),mode:d?.mode||0,plane:d?.plane||0})))
 })
 const focus=btn(actions,t('عزل نتائج البحث 3D','Isolate filtered results 3D','בידוד תוצאות בתלת־ממד'),()=>{
  const marks=new Set(items.flatMap(r=>related(r,data)))
  if(marks.size)isolate(marks)
 })
 const assistant=el('p',root)
 const ai=btn(actions,t('ملخص ذكي محلي','Local AI summary','סיכום AI מקומי'),async()=>{
  const counts=keys.map(k=>[k,items.filter(r=>r[0]===k).length]).filter(r=>r[1])
  const pending=items.filter(r=>record(r)[2]!==2)
  const priority=pending.filter(r=>['duplicate','gap','free','mesh','junction'].includes(r[0])).slice(0,6).map(r=>r[1])
  const focus=priority.length?t('ابدأ بفحص اتصال','Check connectivity first','בדיקת חיבורים תחילה')+' '+priority.join(', ')+' · ':''
  const fallback=focus+counts.map(([k,n])=>labels[k]+' × '+n).join(' · ')
  const token=++request
  assistant.textContent='…'
  try{
   const answer=await localAI('Reply in '+document.documentElement.lang+'. Prioritize connectivity and drawing updates. Summarize BIM findings in three sentences. No safety conclusions or design values. '+JSON.stringify({counts,pending:pending.length,overdue:items.filter(late).length,recheck:items.filter(recheck).length,connectivity:priority}))
   if(token===request)assistant.textContent=answer
  }catch{if(token===request)assistant.textContent=t('النموذج المحلي غير متاح. إحصاء البنود','Local model unavailable. Item counts','המודל אינו זמין. ספירה')+' · '+fallback}
 })
 const exportBar=line(root)
 root.insertBefore(exportBar,title.nextSibling)
 el('small',exportBar,t('التقرير يشمل المشروع كاملًا وأسماء المسؤولين والملاحظات المحفوظة.','Report includes the full project, owners and saved notes.','הדוח כולל את כל הפרויקט, האחראים וההערות השמורות.'))
 const handover=btn(exportBar,t('تنزيل تقرير التسليم','Download handover report','הורדת דוח מסירה')+' · HTML',()=>{
  const summary=brief.textContent
  const html=report({rows,ref,data,t,stages,states,labels,record,recheck,late,totals,fields,summary})
  download('html',new Blob([html],{type:'text/html;charset=utf-8'}))
 },true)
 handover.id='handoverDownload'
 const brief=el('p',exportBar)
 const pending=data.issues.filter(r=>record(r)[2]!==2)
 const overview={pending:pending.length,overdue:data.issues.filter(late).length,recheck:changed.size,
  byCategory:Object.fromEntries(keys.map(k=>[k,pending.filter(r=>r[0]===k).length])),
  affectedParts:holds.size,cageKg:+data.schedule.reduce((a,r)=>a+r[6],0).toFixed(3)}
 const base=t('ملاحظات مفتوحة','Pending findings','ממצאים פתוחים')+' '+overview.pending+' · '+overdue+' '+overview.overdue+' · '+again+' '+overview.recheck+' · P '+holds.size
 brief.textContent=base
 const enrich=btn(exportBar,t('تلخيص التقرير محليًا','Summarize report locally','סיכום דוח מקומי'),async()=>{
  enrich.disabled=true
  try{
   const text=await localAI('In '+document.documentElement.lang+' give three short BIM review priorities using only these aggregate counts. No design advice or approvals. '+JSON.stringify(overview))
   brief.textContent=base+' · AI · '+text
  }catch{brief.textContent=base+' · '+t('الملخص العددي فقط، النموذج المحلي غير متاح','Counts only, local model unavailable','ספירה בלבד, המודל המקומי לא זמין')}
  finally{enrich.disabled=false}
 })
 incoming({root,el,t,btn,line,grid,rows,data,pack,open,isolate,csv,localAI,holds})
 root.insertBefore(root.querySelector("#incoming"),bar)
 impactPanel({root,rows,data,holds,profiles,inspect,unpack,valid,classify,zip,pack,download,el,t,btn,line,grid,stages,fields,labels,open,isolate,csv,localAI})
 root.insertBefore(root.querySelector('#impact'),bar)
 let request=0
 function render(){
  focus.disabled=!items.some(r=>data.index.has(r[1]))
  batch.hidden=!items.some(r=>r[0]==='end')
  queue.hidden=!items.some(drawing)
  prev.disabled=page===0;next.disabled=(page+1)*40>=items.length;ai.disabled=!items.length
  status.textContent=items.length?1+page*40+'–'+Math.min(items.length,(page+1)*40)+' / '+items.length:'0'
  select.replaceChildren()
  items.slice(page*40,page*40+40).forEach((r,i)=>select.add(new Option(r[1]+' · '+labels[r[0]]+' · '+r[2],page*40+i)))
  loadTask()
  view.replaceChildren()
  grid(view,[...head,'',t('المهمة','Task','משימה')],items.slice(page*40,page*40+40).map((r,i)=>{
   const [k,id,v,d]=r
   const cell=document.createElement('span')
   btn(cell,t('فتح','Open','פתיחה'),()=>{
    if(k==='end'){
     open('joints')
     const list=body.querySelector('select[multiple]')
     list.value=id.slice(1);body.querySelector('#jointEnd').value=v==='−'?'1':'0'
    }else if(['sheet','stale','cage'].includes(k)){
     open('shop');const sel=body.querySelector('select');sel.selectedIndex=data.index.get(id);if(d){
      const cut=body.querySelectorAll('select')[1];cut.value=d.mode
      body.querySelector('input').value=d.plane
     }
     sel.dispatchEvent(new Event('change'))
    }else if(k==='grade')open(0,+id.slice(1))
    else open(k==='removed'?12:20)
   })
   const [,who,step,date]=record(r),task=document.createElement('a')
   if(late(r)||recheck(r))task.className='warn'
   task.textContent=[states[step],recheck(r)?again:'',late(r)?overdue:'',who,date].filter(Boolean).join(' · ')
   task.href='#reviewTarget'
   task.onclick=e=>{e.preventDefault();editor.open=true;select.value=page*40+i;loadTask();select.focus()}
   return [id,labels[k],v,cell,task]
  }))
 }
 function refresh(){
  request++;assistant.textContent='';page=0
  const q=search.value.trim().toUpperCase()
  items=data.issues.filter(r=>{const [k,id]=r;return [true,record(r)[2]===0,record(r)[2]===1,record(r)[2]===2,late(r),recheck(r),!record(r)[1]][stateFilter.selectedIndex]&&(!filter.selectedIndex||k===keys[filter.selectedIndex-1])&&(id.includes(q)||record(r)[1].toUpperCase().includes(q))})
  render()
 }
 stateFilter.onchange=filter.onchange=search.oninput=refresh;refresh()
}
