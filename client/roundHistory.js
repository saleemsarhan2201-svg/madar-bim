import {roundPlot} from './roundPlot.js'
export function historyReport(report,rounds){
 if(!rounds.length||rounds.length>20)throw Error('1–20')
 const ids=new Set(),rows=new Map(),first=rounds[0]
 for(const p of report.plates)if(p.draft)p.holes_mm.forEach((_,i)=>rows.set(p.mark+'/H'+(i+1),{states:Array(rounds.length).fill('MISSING'),firstOut:0,lastOut:0,recurrences:0,recoveries:0}))
 for(const [index,r] of rounds.entries()){
 if(r.archiveHash!==report.archiveHash||r.centerTolerance!==first.centerTolerance||r.diameterTolerance!==first.diameterTolerance)throw Error('ZIP / ± mm')
 if(!r.measurementSHA256||ids.has(r.measurementSHA256))throw Error('CSV × 2')
 ids.add(r.measurementSHA256)
 for(const v of r.values){
 const row=rows.get(v.key)
 if(!row||row.states[index]!=='MISSING')throw Error('CSV')
 row.states[index]=v.outside?'OUT':'IN'
 if(v.outside){
 if(row.firstOut&&row.last==='IN')row.recurrences++
 row.firstOut ||= index+1
 row.lastOut=index+1
 }else if(row.last==='OUT')row.recoveries++
 row.last=row.states[index]
 }
 }
 const columns=['Hole','FirstOutside','LastOutside','Recoveries','Recurrences','Latest','CenterLimit_mm','DiameterLimit_mm',...rounds.map((_,i)=>'R'+(i+1))]
 const lines=[columns.join(',')],repeated=[],pending=[]
 for(const [key,row] of rows){
 const latest=row.states.at(-1)
 if(row.recurrences)repeated.push(key)
 if(latest!=='IN')pending.push(key)
 lines.push([key,row.firstOut||'',row.lastOut||'',row.recoveries,row.recurrences,latest,first.centerTolerance,first.diameterTolerance,...row.states].join(','))
 }
 return {csv:lines.join('\r\n'),repeated,pending,rows}
}
export function reopen(report,file,compare,header){
 if(file?.format!=='MADAR-INSPECTION-1'||!Array.isArray(file.rounds)||!file.rounds.length||file.rounds.length>20)throw Error('JSON')
 return file.rounds.map(r=>{
 if(r.archiveHash!==report.archiveHash||!Array.isArray(r.values)||!/^([a-f0-9]{64})$/.test(r.measurementSHA256))throw Error('ZIP / JSON')
 const lines=[header]
 for(const v of r.values){
 if(!/^P[1-9]\d*\/H[1-9]\d*$/.test(v.key)||![v.target,v.measured].every(a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite)))throw Error('JSON')
 lines.push([r.archiveHash,...v.key.split('/'),...v.target,...v.measured].join(','))
 }
 const next=compare(report,lines.join('\n'),r.centerTolerance,r.diameterTolerance,true)
 return {...next,measurementSHA256:r.measurementSHA256,origin:'RECALCULATED FROM USER JSON / SOURCE HASH UNVERIFIED'}
 })
}
export function historyUI({el,button,t,download,current,reading,compare,header}){
 const panel=el('details'),head=el('summary',t('سجل جولات القياس','Measurement history','היסטוריית מדידות'))
 const help=el('p',t('أضف نتيجة المقارنة الحالية بترتيب الجولات من الأقدم إلى الأحدث بنفس السماحيات. الحد 20 جولة و200 ألف قراءة إجمالًا. نزّل السجل قبل إغلاق النافذة أو تغيير الحزمة.','Add current results oldest first using identical tolerances. Up to 20 rounds and 200,000 total readings. Export before closing or switching archives.','הוסיפו תוצאות לפי הסדר מהישן לחדש באותן סבולות. עד 20 סבבים ו-200,000 מדידות. ייצאו לפני סגירה או שינוי חבילה.'))
 const status=el('p'),query=el('input'),details=el('pre')
 status.style=details.style='white-space:pre-wrap;overflow-wrap:anywhere'
 query.placeholder='P1/H1'
 let rounds=[],summary
 let plot
 const chart=el('div')
 const caption=el('p',t('الأعلى مسافة انحراف المركز، والأسفل فرق القطر بإشارته. التظليل يبيّن السماحية، والفجوة تعني غياب القياس.','Top: center distance. Bottom: signed diameter error. Shading indicates tolerance and gaps indicate missing readings.','למעלה מרחק המרכז, למטה הפרש הקוטר עם סימן. הצללה מציינת סבולת ופער מציין מדידה חסרה.'))
 const svg=button('↓ SVG',()=>{if(current()&&plot)download('svg',plot.svg)})
 const seriesCSV=button('↓ P / H · CSV',()=>{if(current()&&plot)download('csv',plot.csv)})
 function advance(ids){
 if(!ids?.length)return
 query.value=ids[(ids.indexOf(query.value.trim().toUpperCase())+1)%ids.length];locate()
 }
 const again=button(t('التجاوز المتكرر التالي','Next recurrence','חריגה חוזרת הבאה'),()=>advance(summary?.repeated))
 const next=button(t('الثقب التالي للمراجعة','Next pending hole','חור הבא לבדיקה'),()=>advance(summary?.pending))
 function locate(){
 const key=query.value.trim().toUpperCase(),row=summary?.rows.get(key)
 plot=row?roundPlot(key,rounds):null
 chart.innerHTML=plot?.svg||''
 caption.hidden=svg.disabled=seriesCSV.disabled=!plot
 again.disabled=!summary?.repeated.length;next.disabled=!summary?.pending.length
 details.textContent=!key?'':!row?'—':row.states.map((s,i)=>{
 const v=plot.values[i]
 return 'R'+(i+1)+' · '+s+(v?' · '+v.offset.toFixed(5)+' / ΔØ '+v.delta.toFixed(5)+' mm':'')
 }).join('\n')
 }
 query.oninput=locate
 function update(next){
 const report=current()
 if(next.reduce((sum,r)=>sum+r.values.length,0)>200000)throw Error("200000")
 const data=next.length?historyReport(report,next):null
 rounds=next;summary=data
 status.textContent=t('الجولات','Rounds','סבבים')+' · '+rounds.length
 if(data)status.textContent+='\n'+t('تكرّر التجاوز بعد عودة القياس للنطاق','Outside again after recovery','חריגה חוזרת לאחר חזרה לטווח')+' · '+data.repeated.length+'\n'+data.repeated.slice(0,12).join(', ')+'\n'+t('ناقصة أو مخالفة في الجولة الأخيرة','Missing or outside in latest round','חסרות או חורגות בסבב האחרון')+' · '+data.pending.length
 if(data&&!query.value)query.value=data.repeated[0]||data.pending[0]||data.rows.keys().next().value||''
 undo.disabled=save.disabled=log.disabled=!data
 locate()
 }
 const add=button(t('أضف نتيجة الجولة الحالية','Add current result','הוספת תוצאה נוכחית'),()=>{
 const r=reading()
 if(!r||!current()){status.textContent=t('قارن القياسات أولًا','Compare measurements first','השוו מדידות תחילה');return}
 try{update([...rounds,r])}catch(e){status.textContent='⚠ '+(e.message==='CSV × 2'?t('هذه القراءات مسجلة مسبقًا','Readings already recorded','המדידות כבר נרשמו'):e.message)}
 })
 const undo=button(t('حذف آخر جولة من السجل','Remove last round','הסרת הסבב האחרון'),()=>update(rounds.slice(0,-1)))
 const save=button('↓ CSV',()=>{if(current()&&summary)download('csv',summary.csv)})
 const log=button('↓ JSON',()=>{if(current()&&summary)download('json',JSON.stringify({format:'MADAR-INSPECTION-1',status:'REVIEW ONLY',rounds}))})
 const label=el('p',t('استعادة JSON مع إعادة الحساب. مصدر القراءات غير موثّق.','Restore JSON and recalculate. Source unverified.','שחזור JSON וחישוב מחדש. המקור לא מאומת.'))
 const input=el('input');input.type='file';input.accept='.json';input.style='max-width:100%'
 let rev=0
 input.onchange=async()=>{
 const f=input.files[0],r=current(),id=++rev
 input.value=''
 try{
 if(!r||!f||f.size>64000000)throw Error('ZIP / JSON ≤ 64 MB')
 const text=await f.text()
 if(rev!==id||r!==current())return
 const next=reopen(r,JSON.parse(text),compare,header)
 if(rounds.length&&!confirm(t('استبدال سجل الجولات؟','Replace current history?','להחליף היסטוריה?')))return
 update(next)
 }catch(e){if(id===rev)status.textContent='⚠ '+String(e.message).slice(0,80)}
 }
 panel.append(head,help,label,input,add,undo,status,query,again,next,caption,chart,svg,seriesCSV,details,save,log)
 return ()=>{rev++;query.value='';update([])}
}
