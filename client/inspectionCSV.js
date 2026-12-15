import {historyUI} from './roundHistory.js'
import {mapUI} from './inspectionMap.js'
import {hash} from './evidence.js'
const header='ArchiveSHA256,Plate,Hole,TargetX_mm,TargetY_mm,TargetD_mm,MeasuredX_mm,MeasuredY_mm,MeasuredD_mm'
function targets(report){
 const rows=new Map()
 for(const p of report.plates)if(p.draft)p.holes_mm.forEach((a,i)=>rows.set(p.mark+'/H'+(i+1),[report.archiveHash,p.mark,'H'+(i+1),...a]))
 return rows
}
export function inspectionTemplate(report){
 return [header,...Array.from(targets(report).values(),r=>r.join(',')+',,,')].join('\r\n')
}
export function compareMeasured(report,text,centerTolerance,diameterTolerance,partial=false){
 if(![centerTolerance,diameterTolerance].every(v=>Number.isFinite(v)&&v>=0))throw Error('± mm')
 const expected=targets(report),lines=text.trim().split(/\r?\n/)
 if(!expected.size||lines.shift()!==header||(partial?lines.length>expected.size:lines.length!==expected.size))throw Error('CSV / '+expected.size)
 const values=[]
 for(const line of lines){
 const f=line.split(','),key=f[1]+'/'+f[2],ref=expected.get(key)
 const empty=partial&&f.slice(6).every(v=>!v.trim())
 if(f.length!==9||!ref||ref[0]!==f[0]||f.slice(3,empty?6:9).some(v=>!/^\d+(?:\.\d+)?$/.test(v.trim())||!Number.isFinite(+v)))throw Error('CSV · '+key)
 const [x,y,d,mx,my,md]=f.slice(3).map(Number)
 if(x!==ref[3]||y!==ref[4]||d!==ref[5]||(!empty&&md<=0))throw Error(key)
 expected.delete(key)
 if(empty)continue
 const offset=Math.hypot(mx-x,my-y),delta=md-d
 values.push({key,target:[x,y,d],measured:[mx,my,md],offset,delta,outside:offset>centerTolerance+1e-9||Math.abs(delta)>diameterTolerance+1e-9})
 }
 if(!values.length)throw Error('CSV · 0')
 const missing=expected.size+lines.length-values.length
 return {missing,status:missing?'INCOMPLETE / NO MACHINE RELEASE':'USER MEASUREMENTS / NO MACHINE RELEASE',archiveHash:report.archiveHash,centerTolerance,diameterTolerance,outside:values.filter(v=>v.outside).length,values}
}
export function mergeReadings(texts){
 if(!texts.length)throw Error('CSV')
 const combined=[header]
 for(const text of texts){
 const lines=text.trim().split(/\r?\n/)
 if(lines.shift()!==header||!lines.length)throw Error('CSV')
 for(const line of lines)combined.push(line)
 }
 return combined.join('\r\n')
}
export function coverage(report,result=null){
 if(result&&result.archiveHash!==report.archiveHash)throw Error('ZIP')
 const by=new Map((result?.values||[]).map(v=>[v.key,v]))
 let missing=0,excluded=0,measured=0,outside=0
 const rows=['Plate,Hole,State,Reason,TargetX_mm,TargetY_mm,TargetD_mm,MeasuredX_mm,MeasuredY_mm,MeasuredD_mm,Offset_mm,DiameterDelta_mm,CenterLimit_mm,DiameterLimit_mm,ArchiveSHA256,MeasurementSHA256']
 const pending=[header]
 for(const p of report.plates){
 const reason=String(p.state||'').replace(/[,\r\n]/g,' ')
 const emit=(hole,status,target=[],v)=>rows.push([p.mark,hole,status,reason,...(target.length?target:['','','']),...(v?.measured||['','','']),v?.offset,v?.delta,result?.centerTolerance,result?.diameterTolerance,report.archiveHash,result?.measurementSHA256].join(','))
 if(!p.draft)excluded+=p.holes_mm.length
 if(!p.holes_mm.length)emit('',p.draft?'NO_HOLES':'EXCLUDED')
 p.holes_mm.forEach((target,i)=>{
 const hole='H'+(i+1),v=by.get(p.mark+'/'+hole)
 if(!p.draft){emit(hole,'EXCLUDED',target);return}
 if(!v){
 missing++;emit(hole,'MISSING',target)
 pending.push([report.archiveHash,p.mark,hole,...target,'','',''].join(','))
 return
 }
 measured++;if(v.outside)outside++
 emit(hole,v.outside?'OUTSIDE':'WITHIN',target,v)
 })
 }
 return {missing,excluded,measured,outside,csv:rows.join('\r\n'),pending:pending.join('\r\n')}
}
export function compareRounds(report,prior,now){
 if([prior,now].some(r=>r.archiveHash!==report.archiveHash)||prior.centerTolerance!==now.centerTolerance||prior.diameterTolerance!==now.diameterTolerance)throw Error('ZIP / ± mm')
 const [a,b]=[prior,now].map(r=>new Map(r.values.map(v=>[v.key,v])))
 const counts={},retry=[header],lines=['Plate,Hole,Change,BeforeOffset_mm,AfterOffset_mm,BeforeDiameterError_mm,AfterDiameterError_mm,CenterLimit_mm,DiameterLimit_mm,ArchiveSHA256,BeforeSHA256,AfterSHA256']
 for(const [key,target] of targets(report)){
 const old=a.get(key),cur=b.get(key)
 const state=!cur?(old?'NOT_RECHECKED':'MISSING_BOTH'):!old?(cur.outside?'FIRST_OUT':'FIRST_IN'):old.outside?(cur.outside?'STILL_OUT':'RECOVERED'):(cur.outside?'NEW_OUT':'STILL_IN')
 counts[state]=(counts[state]||0)+1
 lines.push([target[1],target[2],state,old?.offset,cur?.offset,old?.delta,cur?.delta,now.centerTolerance,now.diameterTolerance,report.archiveHash,prior.measurementSHA256,now.measurementSHA256].join(','))
 if(!cur||cur.outside)retry.push(target.join(',')+',,,')
 }
 return {counts,csv:lines.join('\r\n'),retry:retry.join('\r\n'),pending:retry.length-1}
}
export function inspectionUI({el,button,download,t,current}){
 el('p',t('قياسات ثقوب الصفائح ذات المسودات فقط. املأ آخر ثلاثة أعمدة بالملم من أسفل اليسار. أدخل سماحية بُعد المركز وسماحية القطر. المقارنة لا تثبت تشغيل الماكينة.','Draft plates only. Enter measured X, Y and diameter in the last columns, mm from lower left. Compare center distance and diameter against your tolerances. Machine operation unverified.','לוחות בטיוטה בלבד. מלאו שלוש עמודות אחרונות במ״מ משמאל למטה. השוואת מרחק מרכז וקוטר לסבולות שהוזנו. פעולת המכונה אינה מאומתת.'))
 const template=button('↓ CNC · CSV',()=>{const r=current();if(r)download('csv',inspectionTemplate(r))})
 const file=el('input');file.type='file';file.accept='.csv';file.multiple=true;file.style='max-width:100%'
 el('p',t('يمكن اختيار عدة ملفات من الحزمة نفسها مع صف واحد فقط لكل ثقب.','Select multiple files from one archive, one row per hole.','ניתן לבחור מספר קבצים מאותה חבילה, שורה אחת לכל חור.'))
 const fields=[t('انحراف المركز','Center offset','סטיית מרכז'),'± Ø'].map(name=>{
 const input=el('input');input.type='number';input.min=0;input.step='any';input.placeholder=name+' mm';input.style='width:45%;padding:7px';return input
 })
 const partial=el('input');partial.type='checkbox'
 el('label',t('قبول ملف جزئي للمراجعة فقط. اترك القياسات الثلاث فارغة للثقب غير المقاس.','Allow partial review. Leave all three readings blank for unmeasured holes.','בדיקה חלקית. השאירו את שלוש המדידות ריקות לחור שלא נמדד.')).append(partial)
 const info=el('p')
 const overview=el('p')
 const summary=button(t('تقرير كل الثقوب CSV','All holes CSV','דוח כל החורים CSV'),()=>{const r=current();if(r)download('csv',coverage(r,result).csv)})
 const pending=button(t('قياسات ناقصة CSV','Missing readings CSV','מדידות חסרות CSV'),()=>{const r=current();if(r)download('csv',coverage(r,result).pending)})
 const renderMap=mapUI({el,button,download,t,current})
 function refresh(r){
 renderMap(r,result)
 summary.disabled=!r
 pending.disabled=!r||!r.verifiedHoles||result?.missing===0
 overview.textContent=r?[t('مقاسة','Measured','נמדדו')+' '+(result?.values.length||0),t('ناقصة','Missing','חסרות')+' '+(result?.missing??r.verifiedHoles),t('ثقوب مستبعدة','Excluded holes','חורים מוחרגים')+' '+r.plates.reduce((n,p)=>n+(p.draft?0:p.holes_mm.length),0)].join(' · '):''
 }
 let result,combined,token=0
 const section=el('details')
 const title=el('summary',t('مقارنة جولتي قياس','Compare measurement rounds','השוואת סבבי מדידה'))
 const note=el('p',t('بعد مقارنة القياسات الحالية، اختر CSV المجمّع للجولة السابقة من الحزمة نفسها. تُطبّق السماحيات الحالية على الجولتين. يشمل طلب إعادة القياس كل ثقب ناقص أو مخالف حاليًا.','After checking current readings, choose the previous combined CSV for this archive. Current tolerances apply to both rounds. Recheck covers missing and out-of-tolerance holes.','לאחר בדיקת המדידות הנוכחיות בחרו CSV מאוחד קודם של אותה חבילה. הסבולות הנוכחיות חלות בשני הסבבים. מדידה חוזרת כוללת חורים חסרים וחורגים.'))
 const previous=el('input');previous.type='file';previous.accept='.csv';previous.style='max-width:100%'
 const labels={
 RECOVERED:t('عادت ضمن السماحية','Back within tolerance','חזרו לטווח'),
 NEW_OUT:t('تجاوزات جديدة','New deviations','חריגות חדשות'),
 STILL_OUT:t('لا تزال مخالفة','Still outside','עדיין חורגים'),
 STILL_IN:t('بقيت ضمن السماحية','Still within','עדיין בטווח'),
 FIRST_OUT:t('أول قراءة خارج السماحية','First reading outside','קריאה ראשונה חורגת'),
 FIRST_IN:t('أول قراءة ضمن السماحية','First reading within','קריאה ראשונה בטווח'),
 NOT_RECHECKED:t('لم تُعد قياساتها','Not rechecked','לא נמדדו שוב'),
 MISSING_BOTH:t('ناقصة في الجولتين','Missing both rounds','חסרות בשני הסבבים')}
 let delta=null,revision=0
 const results=el('p');results.style='white-space:pre-line';results.role='status'
 function resetRounds(){revision++;delta=null;results.textContent='';exportDiff.disabled=retry.disabled=true;run.disabled=!result}
 const run=button(t('قارن الجولتين','Compare rounds','השוואת סבבים'),async()=>{
 resetRounds();const id=revision
 try{
 const r=current(),f=previous.files[0],now=result
 if(!r||!now||!f||f.size>32e6)throw Error('CSV / ZIP')
 const bytes=await f.arrayBuffer(),digest=await hash(bytes)
 if(id!==revision||r!==current())return
 const old=compareMeasured(r,new TextDecoder().decode(bytes),now.centerTolerance,now.diameterTolerance,true)
 old.measurementSHA256=digest
 delta=compareRounds(r,old,now)
 results.textContent=Object.entries(labels).map(([k,label])=>label+' · '+(delta.counts[k]||0)).join('\n')
 exportDiff.disabled=false;retry.disabled=!delta.pending
 }catch(e){if(id===revision)results.textContent='⚠ '+String(e.message).slice(0,80)}
 })
 const exportDiff=button('↓ Δ CSV',()=>{if(delta&&current())download('csv',delta.csv)})
 const retry=button(t('إعادة القياس CSV','Recheck CSV','מדידה חוזרת CSV'),()=>{if(delta&&current())download('csv',delta.retry)})
 previous.onchange=resetRounds
 section.append(title,note,previous,run,results,exportDiff,retry)
 const clear=()=>{token++;result=null;resetRounds();combined=null;mergedSave.disabled=true;info.textContent='';save.disabled=true;refresh(current())}
 const compare=button(t('مقارنة القياسات','Compare measurements','השוואת מדידות'),async()=>{
 clear();const rev=token
 try{
 const r=current(),files=Array.from(file.files)
 if(!r||!files.length||files.length>100||files.reduce((a,b)=>a+b.size,0)>32e6)throw Error('ZIP / CSV ≤ 100 · 32 MB')
 const data=await Promise.all(files.map(f=>f.arrayBuffer()))
 const merged=mergeReadings(data.map(bytes=>new TextDecoder().decode(bytes)))
 const inputs=await Promise.all(data.map(hash))
 const parsed=compareMeasured(r,merged,...fields.map(v=>v.valueAsNumber),partial.checked)
 const readings=merged.split('\r\n').filter((line,i)=>!i||line.split(',')[6].trim()).join('\r\n')
 const digest=await hash(readings)
 if(rev!==token||r!==current())return
 result=parsed;resetRounds();result.sourceSHA256=inputs
 result.measurementSHA256=digest;combined=readings;mergedSave.disabled=false;refresh(r)
 info.textContent=t('خارج السماحية','Outside tolerance','מחוץ לסבולת')+' · '+result.outside+' / '+result.values.length+' · '+result.values.filter(v=>v.outside).slice(0,10).map(v=>v.key).join(', ')
 save.disabled=false
 }catch(e){if(rev===token)info.textContent='⚠ '+String(e.message).slice(0,80)}
 })
 const mergedSave=button(t('تنزيل القياسات المجمعة','Download combined readings','הורדת מדידות מאוחדות')+' CSV',()=>{if(combined&&current()?.archiveHash===result.archiveHash)download('csv',combined)})
 const save=button('↓ CNC · JSON',()=>{if(result&&current()?.archiveHash===result.archiveHash)download('json',JSON.stringify(result,null,2))})
 for(const input of [file,partial,...fields])input.oninput=clear
 const resetHistory=historyUI({el,button,t,download,current,compare:compareMeasured,header,reading:()=>result})
 return r=>{resetHistory();clear();refresh(r);previous.value='';file.value='';template.disabled=compare.disabled=!r?.verifiedHoles}
}
