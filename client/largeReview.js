import {OBB} from './obb.js'
import {criteria,properties,editSpecs,quantities} from './largeProperties.js'
import {recordNote,noteIndex,noteStatus,notesCSV} from './linkNotes.js'
import {linkedData,linkedJSON,inspectLinks,alignmentPlan} from './linkedBatch.js'
import {projectCSV,reconcile} from './projectEdit.js'
import {bulkUI} from './bulkEdit.js'
import * as T from './three.module.js'
import {OrbitControls} from './orbit.js'
export function readParts(csv){
 const lines=csv.trim().split(/\r?\n/)
 if(!lines.shift()?.startsWith('mark,type,x_m,y_m,z_m,w_m,h_m,d_m')||lines.length>300000)throw Error('parts.csv · ≤ 300000')
 const data=new Float64Array(6*lines.length),ids=new Map(),types=new Uint8Array(lines.length)
 const angles=new Float64Array(2*lines.length),drawings=[]
 const marks=[],changes=[],stages=[],removed=new Set()
 let n=0
 for(const line of lines){
 const [mark,...fields]=line.split(',')
 if(removed.has(mark)||ids.has(mark)||!/^P[1-9]\d*$/.test(mark))throw Error('CSV · '+(n+removed.size+2))
 if(fields[9]==='removed'&&fields[0]===''){removed.add(mark);continue}
 const stage=fields[7]||'0',change=fields[9]||''
 if(!/^\d{1,9}$/.test(stage)||!['','added','modified','same'].includes(change))throw Error('CSV · '+(n+removed.size+2))
 const angle=Number(fields[10]||0),pitch=Number(fields[11]||0)
 if(![angle,pitch].every(v=>Number.isFinite(v)&&Math.abs(v)<=3600))throw Error('CSV · '+(n+removed.size+2))
 angles[n*2]=angle;angles[n*2+1]=pitch
 drawings.push(['SVG','SVG+DXF'].includes(fields[8])?fields[8]:'-')
 marks.push(mark);changes.push(change);stages.push(+stage)
 const v=fields.slice(0,7).map(x=>x.trim()?Number(x):NaN)
 if(v.length!==7||!Number.isInteger(v[0])||v[0]<0||v[0]>255||!v.slice(1).every((x,i)=>Number.isFinite(x)&&Math.abs(x)<=1e6&&(i<3||x>=.000001)))throw Error('CSV · '+(n+2))
 ids.set(mark,n);types[n]=v[0];data.set(v.slice(1),6*n++)
 }
 if(!n)throw Error('CSV')
 return {data,ids,types,n,angles,drawings,marks,changes,stages,removed}
}
export function subset(model,type='',low=-Infinity,high=Infinity,stage='',change='',match=null){
 if(!(low<=high))throw RangeError('Y min > Y max')

 const rows=new Int32Array(model.n),positions=new Int32Array(model.n).fill(-1)
 let count=0
 for(let i=0;i<model.n;i++){
 if(match&&!match(i))continue
 if(stage!==''&&model.stages[i]!==Number(stage)||change&&model.changes[i]!==change)continue
 const y=model.data[6*i+1]
 if((type===''||model.types[i]===Number(type))&&y>=low&&y<=high){
 positions[i]=count;rows[count++]=i
 }
 }
 return {rows:rows.subarray(0,count),positions}
}
export function visibleCSV(m,rows,full=false){
 const lines=['mark,type,x_m,y_m,z_m,w_m,h_m,d_m,stage,drawing,change,angle_deg,pitch_deg']
 for(const i of rows)lines.push([m.marks[i],m.types[i],...m.data.subarray(i*6,i*6+6),m.stages[i],m.drawings[i],m.changes[i],m.angles[i*2],m.angles[i*2+1]].join(','))
 if(full)for(const mark of m.removed)lines.push(mark+',,,,,,,,,,removed,,')
 return lines.join('\r\n')
}
export function region(m,bounds,inside=false){
 if(bounds.length!==6||!bounds.every(Number.isFinite)||bounds.slice(0,3).some((v,i)=>v>=bounds[i+3]))throw Error('XYZ min < max')
 const box=new T.Box3(new T.Vector3(...bounds.slice(0,3)),new T.Vector3(...bounds.slice(3)))
 const target=new OBB().fromBox3(box),part=new OBB(),rot=new T.Euler(),matrix=new T.Matrix4(),r=Math.PI/180
 const delta=new T.Vector3(),extent=new T.Vector3()
 return i=>{
 const j=6*i,d=m.data
 part.center.set(d[j],d[j+1]+d[j+4]/2,d[j+2])
 part.halfSize.fromArray(d,j+3).multiplyScalar(.5)
 part.rotation.setFromMatrix4(matrix.makeRotationFromEuler(rot.set(0,m.angles[i*2]*r,m.angles[i*2+1]*r,'YXZ')))
 if(!inside)return target.intersectsOBB(part,1e-12)
 const e=part.rotation.elements,h=part.halfSize
 delta.subVectors(part.center,target.center)
 for(let k=0;k<3;k++){
 extent.setComponent(k,Math.abs(e[k])*h.x+Math.abs(e[k+3])*h.y+Math.abs(e[k+6])*h.z)
 if(Math.abs(delta.getComponent(k))+extent.getComponent(k)>target.halfSize.getComponent(k)+1e-9)return false
 }
 return true
 }
}
export function placement(model,i,origin,matrix=new T.Matrix4(),rot=new T.Euler(),v=new T.Vector3()){
 const j=6*i,a=model.data,r=Math.PI/180
 matrix.makeRotationFromEuler(rot.set(0,model.angles[2*i]*r,model.angles[2*i+1]*r,'YXZ'))
 matrix.scale(v.fromArray(a,j+3))
 return matrix.setPosition(a[j]-origin.x,a[j+1]+a[j+4]/2-origin.y,a[j+2]-origin.z)
}
export function pickBox(mesh,ray){
 const local=new T.Ray(),inverse=new T.Matrix4(),matrix=new T.Matrix4(),point=new T.Vector3()
 const box=new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5))
 let best=-1,distance=Infinity
 for(let i=0;i<mesh.count;i++){
 mesh.getMatrixAt(i,matrix)
 local.copy(ray).applyMatrix4(inverse.copy(matrix).invert())
 if(!local.intersectBox(box,point))continue
 const d=point.applyMatrix4(matrix).distanceToSquared(ray.origin)
 if(d<distance){distance=d;best=i}
 }
 return best
}
export function largeReview({action,t,dialog,download,project}){
 const title=t('عرض المشاريع الكبيرة','Large project viewer','צפייה בפרויקטים גדולים')
 action(title,()=>{
 const {box,el,button}=dialog(title)
 box.style.width='min(950px,90vw)'
 el('p',t('اختر parts.csv من حزمة مراجعة المشروع. اضغط على عنصر لتحديده. عرض تقريبي يقرأ الدوران عند توفره دون القص والتفاصيل. يمكن تعديل نسخة CSV.','Select parts.csv from a project review ZIP. Tap a box to locate it. Rotations where available, no cuts or details. Editable CSV copy.','בחרו parts.csv מחבילת הסקירה. לחצו לבחירה. תיבות עם סיבוב אם קיים, ללא חיתוך או פרטים. ניתן לערוך עותק CSV.'))
 const file=el('input');file.type='file';file.accept='.csv,.json'
 el('p',t('ملف model.json من مدار v2 يدعم النقل وتعديل المرحلة وأطوال الكمرات ودورانها حتى 300 ألف عنصر. اختيار وصلة ينقل العنصر المضيف وكل وصلاته حتى المخفية. النقل يعيد المرحلة للصفر. احفظ JSON للاحتفاظ بالروابط. العرض تقريبي والمحرر الرئيسي محدود بعشرة آلاف.','Madar v2 model.json supports translation, stages, beam length and rotation up to 300k parts. Selecting a detail includes its host and all siblings, even hidden ones. Moving resets stage. Save JSON to preserve links. Approximate display. Main editor limit 10k.','קובץ model.json בגרסה 2 מאפשר הזזה, שינוי שלב, אורך וסיבוב קורות עד 300 אלף חלקים. הבחירה כוללת מארח וחיבורים מוסתרים. הזזה מאפסת שלב. שמרו JSON לשמירת הקשרים. תצוגה מקורבת. עורך ראשי עד 10,000.'))
 const nativeSave=button(t('حفظ النسخة المترابطة JSON','Save linked JSON','שמירת JSON מקושר'),()=>{
 try{const {text,count}=linkedJSON(model);download('json',text);status.textContent='JSON · Δ '+count}
 catch(e){status.textContent='⚠ '+e.message}
 })
 nativeSave.disabled=true
 const audit=el('details'),head=el('summary',t('مراجعة ارتباط الوصلات','Review linked details','בדיקת קשרי חיבורים'))
 audit.append(head);head.style='cursor:pointer;font-weight:bold;padding:9px'
 const hint=el('p',t('يفحص المركز والاتجاه للأنواع 4–7 في الملف كاملًا. تظهر العناصر غير المرتبطة وغير المدعومة للمراجعة. السماحية بالملم للمقارنة فقط.','Checks center and orientation for types 4–7 across the file. Unlinked and unsupported details are listed for review. Tolerance in mm for comparison only.','בדיקת מרכז וכיוון לסוגים 4–7 בכל הקובץ. פריטים ללא קישור או תמיכה מוצגים לבדיקה. סבולת במ״מ להשוואה בלבד.'))
 const tolerance=el('input');tolerance.type='number';tolerance.min=0;tolerance.step='any';tolerance.value='0.1';tolerance.style='width:80px;padding:8px'
 const result=el('p');result.style='white-space:pre-wrap';result.role='status'
 let report=null
 const check=button(t('فحص الروابط','Check links','בדיקת קשרים'),()=>{
 invalidate()
 try{
 report=inspectLinks(model,tolerance.valueAsNumber)
 result.textContent=[t('مفحوصة','Checked','נבדקו')+' '+report.checked,t('معدلة','Changed','שונו')+' '+report.changed,t('للمراجعة','Review','לבדיקה')+' '+report.flagged.length,t('منها غير مرتبطة أو غير مدعومة','Including unlinked or unsupported','כולל ללא קישור או תמיכה')+' '+report.excluded,...report.featured].join('\n')
 renderManual()
 preview.disabled=!report.eligible.length
 result.textContent+='\n'+t('متاحة للمحاذاة','Eligible for alignment','ניתן ליישור')+' · '+report.eligible.length
 exportAudit.disabled=false;isolate.disabled=!report.flagged.length
 }catch(e){result.textContent='⚠ '+e.message}
 })
 const exportAudit=button('↓ CSV',()=>download('csv',report.csv))
 const isolate=button(t('عرض عناصر المراجعة فقط','Show flagged only','הצגת חריגים בלבד'),()=>{
 stage.value=change.value=kind.value=lo.value=hi.value=''
 apply(report.flagged)
 })
 let plan=null
 const preview=button(t('معاينة المحاذاة','Preview alignment','תצוגת יישור'),()=>{
 try{
 plan=alignmentPlan(model,report)
 sample.textContent=plan.count+' × P · '+t('عينة من التغييرات','Sample changes','דוגמת שינויים')+'\n'+plan.sample
 applyPlan.disabled=downloadPlan.disabled=false
 }catch(e){sample.textContent='⚠ '+e.message}
 })
 const sample=el('pre');sample.style='direction:ltr;overflow:auto;font-size:12px'
 const downloadPlan=button('↓ Δ CSV',()=>download('csv',plan.csv))
 const applyPlan=button(t('تطبيق المحاذاة','Apply alignment','החלת יישור'),()=>{
 if(!plan||!confirm(t('تحديث جميع الوصلات المقترحة في الملف وإعادتها للمرحلة صفر؟','Update all proposed details in this file and reset their stages to zero?','לעדכן את כל החיבורים המוצעים ולאפס שלב?')+' × '+plan.count))return
 resetBulk.commit(plan.next)
 check.onclick()
 })
 const manual=el('details'),manualTitle=el('summary'),reason=el('select'),info=el('p')
 manualTitle.style='cursor:pointer;padding:8px;font-weight:bold'
 reason.style='max-width:100%;padding:8px'
 const labelsByCode={
 CUT:t('قص إضافي','Custom cut','חיתוך נוסף'),HOLES:t('ثقوب إضافية','Extra holes','חורים נוספים'),
 MITER:t('قص مائل في المضيف','Mitered host','חיתוך אלכסוני במארח'),
 AXIS:t('اختلاف محور التثبيت','Axis mismatch','אי התאמת ציר'),
 UNLINKED:t('دون مضيف','Unlinked','ללא מארח'),UNSUPPORTED:t('نوع غير مدعوم','Unsupported type','סוג לא נתמך'),
 INVALID_DETAIL:t('بيانات وصلة ناقصة','Invalid detail','נתוני חיבור לא תקינים'),
 GEOMETRY:t('أبعاد أو اتجاه خارج النطاق','Geometry out of range','גאומטריה מחוץ לטווח')}
 const form=el('div'),who=el('input'),decision=el('select'),note=el('textarea'),history=el('p')
 who.placeholder=t('اسم المراجع','Reviewer name','שם הבודק');who.maxLength=80
 note.placeholder=t('ملاحظة المراجعة','Review note','הערת בדיקה');note.maxLength=600;note.rows=3
 for(const f of [who,decision,note])f.style='width:100%;box-sizing:border-box;padding:9px;margin:4px 0'
 const options={OPEN:t('مفتوحة','Open','פתוח'),REWORK:t('تحتاج تعديلًا','Needs changes','נדרש שינוי'),REVIEWED:t('تمت المراجعة','Reviewed','נבדק'),STALE:t('تغيّرت البيانات، أعد المراجعة','Data changed, review again','הנתונים השתנו, בדקו שוב')}
 for(const key of ['OPEN','REWORK','REVIEWED'])decision.add(new Option(options[key],key))
 const prior=el('details'),priorHead=el('summary'),priorList=el('div')
 priorList.style='white-space:pre-wrap;overflow-wrap:anywhere;max-height:200px;overflow:auto'
 prior.append(priorHead,priorList)
 let entries=new Map(),logs=new Map()
 function displayNote(i){
 const entry=entries.get(model.marks[i]),state=noteStatus(model,i,tolerance.valueAsNumber,entries)
 decision.value=state==='STALE'?'OPEN':state
 who.value=entry?.name||'';note.value=entry?.note||''
 const past=logs.get(model.marks[i])||[]
 prior.hidden=!past.length
 priorHead.textContent=t('سجل الوصلة','Detail history','היסטוריית החיבור')+' · '+past.length
 priorList.textContent=past.slice().reverse().map(e=>[e.at,e.name,options[e.state],e.note].join(' · ')).join('\n\n')
 history.textContent=options[state]+(entry?' · '+entry.at:'')
 }
 const storeNote=button(t('تسجيل الملاحظة','Record note','שמירת הערה'),()=>{
 try{
 const i=chosen()[cursor]
 recordNote(model,i,tolerance.valueAsNumber,decision.value,who.value,note.value)
 entries.set(model.marks[i],model.linked.doc.linkReviewLog.at(-1))
 if(!logs.has(model.marks[i]))logs.set(model.marks[i],[])
 logs.get(model.marks[i]).push(entries.get(model.marks[i]))
 displayNote(i)
 }catch(e){history.textContent=e.message==='Log'?'⚠ JSON / 50000':t('أدخل الاسم والملاحظة','Enter name and note','הזינו שם והערה')}
 })
 const pending=button(t('التالي غير المكتمل','Next pending','הבא לטיפול'),()=>{
 const ids=chosen()
 for(let step=1;step<=ids.length;step++){
 const n=(cursor+step)%ids.length
 if(noteStatus(model,ids[n],tolerance.valueAsNumber,entries)!=='REVIEWED'){cursor=n;showManual();pair();return}
 }
 history.textContent=t('اكتملت مراجعة المجموعة','Group reviewed','בדיקת הקבוצה הושלמה')
 })
 const exportNotes=button('↓ CSV · '+t('سجل المجموعة','Group summary','סיכום הקבוצה'),()=>download('csv',notesCSV(model,chosen(),tolerance.valueAsNumber,entries)))
 form.append(el('p',t('سجّل الملاحظة قبل التنقل ثم احفظ النسخة المترابطة JSON للاحتفاظ بالسجل. المراجعة غير موقّعة ولا تعني اعتمادًا.','Record before navigating, then save linked JSON to keep history. Unsigned review only.','שמרו הערה לפני מעבר ואז שמרו JSON מקושר לשימור ההיסטוריה. ללא אישור חתום.')),history,who,decision,note,storeNote,pending,exportNotes,prior)
 let cursor=0
 const chosen=()=>report.groups.get(reason.value)||report.manual
 function showManual(){
 const list=chosen(),i=list[cursor],host=model.linked.roots[i]
 info.textContent=(cursor+1)+' / '+list.length+' · '+model.marks[i]+(host===i?'':' ↔ '+model.marks[host])
 displayNote(i)
 backItem.disabled=cursor===0;nextItem.disabled=cursor+1===list.length
 }
 function isolateList(ids){
 stage.value=change.value=kind.value=lo.value=hi.value=''
 apply(ids)
 }
 function pair(){
 const i=chosen()[cursor],host=model.linked.roots[i]
 isolateList(i===host?[i]:[i,host])
 }
 const backItem=button(t('السابق','Previous','הקודם'),()=>{cursor--;showManual();pair()})
 const nextItem=button(t('التالي','Next','הבא'),()=>{cursor++;showManual();pair()})
 const pairButton=button(t('عرض مع المضيف','View with host','הצגה עם המארח'),pair)
 const groupButton=button(t('عزل المجموعة','Isolate group','בידוד קבוצה'),()=>isolateList(chosen()))
 reason.onchange=()=>{cursor=0;showManual();pair()}
 function renderManual(){
 entries=noteIndex(model)
 const records=model.linked.doc.linkReviewLog
 if(Array.isArray(records))for(const e of records){
 if(!e||!entries.has(e.mark)||!Object.hasOwn(options,e.state)||typeof e.note!=='string'||typeof e.name!=='string'||typeof e.at!=='string')continue
 if(!logs.has(e.mark))logs.set(e.mark,[])
 logs.get(e.mark).push(e)
 }
 manual.hidden=!report.manual.length
 if(manual.hidden)return
 manualTitle.textContent=t('مراجعة يدوية','Manual review','בדיקה ידנית')+' · '+report.manual.length
 reason.replaceChildren(new Option(t('كل الأسباب','All reasons','כל הסיבות'),''))
 for(const [code,ids] of report.groups)reason.add(new Option(labelsByCode[code]+' · '+ids.length,code))
 cursor=0;showManual()
 }
 manual.append(manualTitle,el('p',t('تشمل التفاصيل الخاصة حتى لو تطابق المركز. قد يظهر العنصر تحت أكثر من سبب.','Includes special details even when centers match. Reasons may overlap.','כולל פרטים מיוחדים גם כשהמרכז תואם. הסיבות עשויות לחפוף.')),reason,info,backItem,pairButton,nextItem,groupButton,form)
 manual.hidden=true
 audit.append(hint,tolerance,el('span',' mm '),check,exportAudit,isolate,result,manual,preview,sample,downloadPlan,applyPlan)
 function invalidate(){entries.clear();logs.clear();priorList.textContent='';manual.hidden=true;plan=null;sample.textContent='';preview.disabled=applyPlan.disabled=downloadPlan.disabled=true;report=null;result.textContent='';exportAudit.disabled=isolate.disabled=true;audit.hidden=!model?.linked}
 tolerance.oninput=invalidate
 audit.hidden=true
 el('p',t('تصفية حسب النوع ومنسوب قاعدة العنصر بالمتر','Filter by type and base elevation in meters','סינון לפי סוג וגובה בסיס במטרים'))
 const kind=el('select'),lo=el('input'),hi=el('input')
 for(const [input,label] of [[lo,'Y min'],[hi,'Y max']]){
 input.type='number';input.step='any';input.placeholder=label;input.setAttribute('aria-label',label)
 input.style='width:92px;padding:8px;margin:4px'
 }
 kind.style='padding:8px'
 const stage=el('select'),change=el('select')
 for(const item of [stage,change])item.style='padding:8px;margin:3px'
 const labels={added:t('جديد','Added','נוסף'),modified:t('معدّل','Modified','שונה'),same:t('دون تغيير','Unchanged','ללא שינוי')}
 const filters=el('details'),filterTitle=el('summary',t('الموقع وخصائص العناصر','Location and properties','מיקום ומאפיינים'))
 filters.append(filterTitle);filters.style='padding:10px;background:#e0eff2;border-radius:9px;margin:8px 0'
 const fields={},grid=el('div')
 grid.style='display:grid;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));gap:8px;margin:8px 0'
 filters.append(el('p',t('حدود مراكز X وZ بالمتر. خصائص JSON تطابق القيم كاملة.','X and Z center bounds in meters. JSON properties match whole values.','גבולות מרכזי X ו-Z במטרים. התאמה מלאה למאפייני JSON.')),grid)
 const names=t(['أدنى X','أعلى X','أدنى Z','أعلى Z','المجموعة','المنسوب','المقطع','درجة المادة','التشطيب'],['X min','X max','Z min','Z max','Group','Level','Profile','Grade','Finish'],['X מינימום','X מקסימום','Z מינימום','Z מקסימום','קבוצה','מפלס','פרופיל','דרגה','גימור'])
 ;['X min','X max','Z min','Z max','Group','Level','Profile','Grade','Finish'].forEach((key,i)=>{
 const l=el('label',names[i]),f=fields[key]=el('input')
 f.style='display:block;width:100%;box-sizing:border-box;padding:7px';f.dir='ltr';l.append(f);grid.append(l)
 })
  const regionPanel=el('details')
 regionPanel.style='padding:10px;background:#e0eff2;border-radius:9px;margin:8px 0'
 regionPanel.append(el('summary',t('صندوق تحديد ثلاثي الأبعاد','3D selection box','תיבת בחירה תלת ממדית')))
 const mode=el('select')
 t(['معطّل','متقاطع أو داخل','داخل بالكامل'],['Off','Intersecting or inside','Fully inside'],['כבוי','חוצה או בפנים','בפנים בלבד']).forEach((word,i)=>mode.add(new Option(word,i)))
 regionPanel.append(mode,el('p',t('حدود بالمتر حسب صناديق العناصر الموجّهة. تضاف إلى التصفية الحالية.','Meters, using oriented part boxes. Combined with other filters.','במטרים לפי תיבות מכוונות, בשילוב שאר המסננים.')))
 const boundsGrid=el('div');boundsGrid.style='display:grid;grid-template-columns:repeat(3,1fr);gap:6px'
 regionPanel.append(boundsGrid)
 const bounds=['X min','Y min','Z min','X max','Y max','Z max'].map((label,i)=>{
 const f=el('input'),l=el('label',label);f.type='number';f.step='any';f.value=i<3?-1:5
 f.style='display:block;width:100%;box-sizing:border-box;padding:7px';l.append(f);boundsGrid.append(l);return f
 })
 regionPanel.append(button(t('حول العنصر المحدد ± 1 م','Around selection ± 1 m','סביב הבחירה ± מטר'),()=>{
 if(selected<0||!visible)return
 const matrix=placement(model,visible.rows[selected],new T.Vector3())
 const b=new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5)).applyMatrix4(matrix).expandByScalar(1)
 bounds.forEach((f,i)=>f.value=(i<3?b.min:b.max).getComponent(i%3))
 mode.value='1';apply()
 }),button(t('عرض النتيجة','Show result','הצגת תוצאה'),()=>apply()))
 function clearExtra(){mode.value="0";for(const f of Object.values(fields))f.value=''}
 const origin=new T.Vector3()
 let visible
 button(t('تطبيق','Apply','החלה'),()=>apply())
 button(t('إلغاء التصفية','Clear filters','ניקוי סינון'),()=>{stage.value=change.value=kind.value=lo.value=hi.value='';clearExtra();apply()})
 const save=button(t('تصدير المعروض CSV','Visible CSV','ייצוא תצוגה CSV'),()=>download('csv',visibleCSV(model,visible.rows)))
 const deleted=button(t('المحذوفات CSV','Removed CSV','נמחקו CSV'),()=>download('csv',['mark',...model.removed].join('\r\n')))
 save.disabled=deleted.disabled=true
 const status=el('p'),canvas=el('canvas')
 canvas.style='width:100%;height:45vh;display:block;background:#e8eff4'
 const field=el('input');field.placeholder='P125';field.style='padding:9px;width:100px'
 let renderer,controls,mesh,camera,scene,model,selected=-1,rev=0
 const table=el('details'),heading=document.createElement('summary'),area=document.createElement('div')
 heading.textContent=t('جدول العناصر بالمتر','Part table in meters','טבלת רכיבים במטרים')
 area.style='max-height:300px;overflow:auto;direction:ltr'
 table.append(heading,area)
 let offset=0
 function page(){
 area.replaceChildren()
 if(!visible||!table.open)return
 const grid=document.createElement('table')
 grid.style='white-space:nowrap;font:13px monospace;border-spacing:8px;color:#14324a'
 area.append(grid)
 const head=grid.insertRow()
 for(const key of ['P','Type','X','Y','Z','W','H','D','Yaw°','Pitch°','Stage',...(model.linked?names.slice(4):[])])head.insertCell().textContent=key
 for(let i=offset;i<Math.min(offset+50,visible.rows.length);i++){
 const index=visible.rows[i],row=grid.insertRow(),locate=document.createElement('button')
 locate.textContent=model.marks[index];locate.onclick=()=>{field.value=model.marks[index];focus(i)}
 if(i===selected)row.style.background='#fce4b5'
 row.insertCell().append(locate)
 for(const v of [model.types[index],...model.data.subarray(index*6,index*6+6),model.angles[2*index],model.angles[2*index+1],model.stages[index]])row.insertCell().textContent=+v.toFixed(6)
 if(model.linked){
 const p=properties(model,index)
 for(const v of [p.group,p.level,model.linked.doc.parts[index][7],p.grade,p.finish])row.insertCell().textContent=v??''
 }
 }
 area.scrollTop=0
 prev.disabled=offset===0;next.disabled=offset+50>=visible.rows.length
 }
 table.ontoggle=page
 const prev=button('− 50',()=>{offset=Math.max(0,offset-50);page()}),next=button('+ 50',()=>{if(visible&&offset+50<visible.rows.length)offset+=50;page()})
 table.append(prev,next)
 const resetBulk=bulkUI({el,button,t,download,current:()=>model,serialize:visibleCSV,
 selection:scope=>scope==='visible'?visible?.rows:selected<0?[]:[visible.rows[selected]],
 replace:next=>{
 const mark=selected>=0?visible.rows[selected]:-1
 model=next;invalidate()
 stage.value=change.value=lo.value=hi.value=kind.value=''
 clearExtra();updateLists();apply()
 if(mark>=0)focus(mark)
 }})
 resetBulk()
 const specs=el('details')
 specs.style='padding:10px;background:#e0eff2;border-radius:9px;margin:8px 0'
 specs.append(el('summary',t('المادة والتشطيب وحصر الكميات · JSON','Material, finish and quantities · JSON','חומר, גימור וכמויות · JSON')))
 specs.append(el('p',t('التعديل للمعروض فقط دون توسيع التحديد للوصلات. الحقل الفارغ لا يتغير. تعود العناصر المعدلة للمرحلة صفر. احفظ نسخة JSON. الكميات أطوال محورية دون خصم القص.','Visible rows only, no automatic inclusion of connections. Blank keeps current value. Changed parts reset to stage zero. Save as JSON. Axis lengths exclude cut deductions.','שורות מוצגות בלבד ללא צירוף חיבורים. שדה ריק נשמר. שינויים חוזרים לשלב אפס. שמרו JSON. אורכי ציר ללא הפחתות חיתוך.')))
 const grade=el('input'),finish=el('input'),feedback=el('p')
 grade.placeholder=names[7];finish.placeholder=names[8]
 for(const f of [grade,finish]){f.maxLength=24;f.style='padding:8px;width:45%;box-sizing:border-box;margin:4px';specs.append(f)}
 let proposal
 function cancelSpecs(){proposal=null;accept.disabled=true;feedback.textContent=''}
 const review=button(t('معاينة التعديل','Preview edit','תצוגה מקדימה'),()=>{
 cancelSpecs()
 try{
 proposal=editSpecs(model,visible?.rows,grade.value,finish.value)
 const first=visible.rows.find(i=>proposal.next.attributes[i]!==model.attributes?.[i])
 const old=properties(model,first),fresh=properties(proposal.next,first)
 feedback.style.whiteSpace='pre-wrap'
 feedback.textContent=model.marks[first]+' · '+(old.grade||'—')+' / '+(old.finish||'—')+' → '+(fresh.grade||'—')+' / '+(fresh.finish||'—')+'\nΔ '+proposal.count+' / '+visible.rows.length+' · '+[grade.value,finish.value].filter(Boolean).join(' · ')+' → S0'
 accept.disabled=false
 }catch(e){feedback.textContent='⚠ '+e.message}
 })
 const accept=button(t('تطبيق التعديل','Apply edit','החלת שינוי'),()=>{
 if(!proposal)return
 const {next,count}=proposal
 resetBulk.commit(next);feedback.textContent='✓ × '+count
 })
 grade.oninput=finish.oninput=cancelSpecs
 for(const f of [mode,...bounds,...Object.values(fields),lo,hi,kind,stage,change])f.addEventListener('input',cancelSpecs)
 accept.disabled=true
 const qty=button(t('حصر المعروض CSV','Visible quantities CSV','כמויות מוצגות CSV'),()=>{
 try{download('csv',quantities(model,visible.rows))}catch{feedback.textContent='⚠ model.json'}
 })
 specs.append(feedback,review,accept,qty)
 const palette=[0x376079,0x267986,0x4b71a0,0x99acba,0xd68141]
 function dispose(){
 cancelSpecs();clearExtra();grade.value=finish.value=""
 nativeSave.disabled=save.disabled=deleted.disabled=true;visible=null;area.replaceChildren();controls?.dispose();mesh?.geometry.dispose();mesh?.material.dispose();mesh?.dispose?.()
 renderer?.dispose();mesh=renderer=controls=model=scene=camera=null;selected=-1;invalidate();resetBulk()
 }
 const resize=new ResizeObserver(()=>{
 if(!camera||!canvas.clientHeight||!canvas.clientWidth)return
 camera.aspect=canvas.clientWidth/canvas.clientHeight
 camera.updateProjectionMatrix();renderer.setSize(canvas.clientWidth,canvas.clientHeight,false);draw()
 })
 resize.observe(canvas)
 box.addEventListener('close',()=>{rev++;resize.disconnect();dispose()})
 const draw=()=>renderer?.render(scene,camera)
 function fit(center,size){
 controls.target.copy(center)
 camera.position.copy(center).addScaledVector(new T.Vector3(1,.8,1),size*1.4/Math.min(1,camera.aspect))
 camera.near=size*.001;camera.far=size*100/Math.min(1,camera.aspect);camera.updateProjectionMatrix()
 controls.update();draw()
 }
 function focus(i){
 if(!model||!visible?.rows.length||i===undefined)return
 if(i>=0)field.value=model.marks[visible.rows[i]]
 if(!mesh){
 selected=i
 status.textContent=i<0?visible.rows.length+' / '+model.n:field.value+' · '+Array.from(model.data.subarray(visible.rows[i]*6,visible.rows[i]*6+6)).join(' · ')
 page();return
 }
 const color=new T.Color()
 if(selected>=0)mesh.setColorAt(selected,color.set(palette[model.types[visible.rows[selected]]]??0x596776))
 selected=i
 if(i===-1){
 status.textContent=mesh.count+' / '+model.n+' × P'
 const sphere=mesh.boundingSphere
 fit(sphere.center,sphere.radius*1.7)
 }else{
 mesh.setColorAt(i,color.set(0xf13826))
 const a=model.data.slice(visible.rows[i]*6,visible.rows[i]*6+6)
 status.textContent=field.value+' · '+Array.from(a.slice(3),x=>+x.toFixed(6)).join(' × ')+' m'
 fit(new T.Vector3(a[0],a[1]+a[4]/2,a[2]).sub(origin),Math.max(...a.slice(3)))
 }
 mesh.instanceColor.needsUpdate=true;draw();page()
 }
 let tap
 canvas.addEventListener('pointerdown',e=>{tap=e.isPrimary?[e.clientX,e.clientY]:null})
 canvas.addEventListener('pointerup',e=>{
 if(!mesh||!tap||Math.hypot(e.clientX-tap[0],e.clientY-tap[1])>5)return
 const b=canvas.getBoundingClientRect(),caster=new T.Raycaster()
 caster.setFromCamera({x:(e.clientX-b.left)/b.width*2-1,y:1-(e.clientY-b.top)/b.height*2},camera)
 const i=pickBox(mesh,caster.ray)
 if(i>=0){field.value=model.marks[visible.rows[i]];focus(i)}
 })
 button(t('تحديد','Locate','איתור'),()=>{
 const id=model?.ids.get(field.value.trim().toUpperCase())
 if(selected>=0){const typed=field.value;focus(-1);field.value=typed}
 if(id===undefined){status.textContent=t('رقم غير موجود','Mark not found','מספר לא נמצא');return}
 if(visible.positions[id]<0){status.textContent=t('العنصر خارج التصفية','Mark excluded by filters','הפריט מחוץ לסינון');return}
 offset=Math.floor(visible.positions[id]/50)*50;focus(visible.positions[id])
 })
 button(t('الكل','Fit all','הכול'),()=>focus(-1))
 function apply(flagged=null){
 if(!model)return
 const low=lo.value===''?-Infinity:+lo.value,high=hi.value===''?Infinity:+hi.value
 if(!lo.validity.valid||!hi.validity.valid||low>high){status.textContent='⚠ Y min ≤ Y max';return}
 cancelSpecs()
 if(Array.isArray(flagged))clearExtra()
 try{
 const match=criteria(model,Object.fromEntries(Object.entries(fields).map(([k,f])=>[k,f.value])))
 const boxTest=+mode.value?region(model,bounds.map(f=>f.valueAsNumber),mode.value==='2'):null
 visible=subset(model,kind.value,low,high,stage.value,change.value,boxTest?i=>match(i)&&boxTest(i):match);selected=-1
 }catch(e){status.textContent='⚠ '+e.message;return}
 if(Array.isArray(flagged)){
 visible.positions.fill(-1)
 visible.rows=Int32Array.from(flagged)
 flagged.forEach((id,i)=>visible.positions[id]=i)
 }
 offset=0;page()
 save.disabled=!visible.rows.length
 if(!mesh){status.textContent=visible.rows.length+' / '+model.n;return}
 if(visible.rows.length)origin.fromArray(model.data,visible.rows[0]*6)
  const matrix=new T.Matrix4(),color=new T.Color(),rot=new T.Euler(),scale=new T.Vector3()
 mesh.count=visible.rows.length
 for(let i=0;i<mesh.count;i++){
 mesh.setMatrixAt(i,placement(model,visible.rows[i],origin,matrix,rot,scale))
 mesh.setColorAt(i,color.set(palette[model.types[visible.rows[i]]]??0x596776))
 }

 mesh.instanceMatrix.needsUpdate=true
 mesh.computeBoundingSphere()
 if(mesh.count)focus(-1)
 else{status.textContent='0 / '+model.n;draw()}
 }
 function updateLists(){
 stage.replaceChildren(new Option(t('كل المراحل','All stages','כל השלבים'),''))
 const stages=[...new Set(model.stages)].sort((a,b)=>a-b)
 if(stages.filter(n=>n>5).length>1000)throw Error('Stages > 1000')
 for(const n of stages)stage.add(new Option('S'+n,n))
 change.replaceChildren(new Option(t('كل التغييرات','All revisions','כל השינויים'),''))
 for(const key of new Set(model.changes))if(key)change.add(new Option(labels[key],key))
 }
 let source=null
 if(project){
 el('p',t('حرّر عناصر المشروع المفتوح هنا. تتبع الوصلات عناصرها عند الحفظ. تعود العناصر المنقولة ووصلاتها للمرحلة صفر. لا يمكن تحجيم المقاطع المسماة أو العناصر ذات التفاصيل الخاصة.','Edit the open model. Linked details follow on save. Geometry changes reset affected stages to zero. Named profiles and special details cannot be scaled.','עריכת המודל הפתוח. החיבורים מתעדכנים בשמירה. שינוי גאומטריה מאפס שלב. אין שינוי גודל לפרופילים מוגדרים או פרטים מיוחדים.'))
 const msg=el('p');msg.role='status'
 button(t('تحميل المشروع المفتوح','Load open model','טעינת המודל הפתוח'),()=>{
 const text=projectCSV(project.get())
 if(!text.includes('\n')){msg.textContent=t('أضف عناصر أولًا','Add members first','הוסיפו רכיבים');return}
 if(model&&!confirm(t('استبدال نسخة الجدول؟','Replace table copy?','להחליף את הטבלה?')))return
 file.value='';msg.textContent=''
 loadTable(new Blob([text]),project.pack())
 })
 button(t('تطبيق على نموذج BIM','Apply to BIM','החלה על המודל'),()=>{
 if(!model||!source||source!==project.pack()){msg.textContent=t('حمّل المشروع المفتوح أولًا','Reload open model first','טענו את המודל הפתוח');return}
 try{
 const {next,count,linked}=reconcile(project.get(),model)
 if(!count){msg.textContent='Δ = 0';return}
 if(!confirm(t('حفظ التعديلات؟ العدد الإجمالي ثم الوصلات التابعة','Save changes? Total affected / linked details','לשמור שינויים? סה״כ / חיבורים')+' · '+count+' / '+linked.length))return
 if(project.save(next))box.close()
 else msg.textContent='⚠ BIM'
 }catch(e){msg.textContent=t('راجع الأبعاد والميل','Check dimensions and pitch','בדקו מידות ושיפוע')+' · '+e.message}
 })
 }
 file.onchange=()=>loadTable(file.files[0],null)
 async function loadTable(f,base){
 source=null
 const token=++rev
 dispose();status.textContent='…'
 try{
 if(!f||f.size>192000000)throw Error('192 MB')
 const csv=await f.text()
 if(token!==rev)return
 if(csv.trimStart().startsWith('{')){
 const linked=linkedData(JSON.parse(csv))
 model=readParts(linked.csv);delete linked.csv;model.linked=linked;nativeSave.disabled=false
 }else model=readParts(csv)
 source=base;invalidate()
 canvas.style.display='block'
 try{renderer=new T.WebGLRenderer({canvas,alpha:true})}catch{
 canvas.style.display='none';table.open=true
 }
 if(renderer){
 const w=canvas.clientWidth,h=canvas.clientHeight
 renderer.setSize(w,h,false)
 camera=new T.PerspectiveCamera(50,w/h,.01,1e5)
 controls=new OrbitControls(camera,canvas)
 scene=new T.Scene()
 mesh=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),model.n)
 }
 kind.replaceChildren(new Option(t('كل الأنواع','All types','כל הסוגים'),''))
 lo.value=hi.value=''
 updateLists()
 resetBulk()
 deleted.disabled=!model.removed.size
 deleted.textContent=t('المحذوفات','Removed','נמחקו')+' CSV · '+model.removed.size
 const counts=new Map()
 for(let i=0;i<model.n;i++)counts.set(model.types[i],(counts.get(model.types[i])||0)+1)
 for(const [id,n] of [...counts].sort((a,b)=>a[0]-b[0]))kind.add(new Option('#'+id+' ('+n+')',id))
 if(mesh){
 const sun=new T.DirectionalLight(0xffffff,2);sun.position.set(3,7,4)
 scene.add(mesh,sun,new T.AmbientLight(0xffffff,1))
 controls.addEventListener('change',draw)
 }
 apply()
 }catch(e){if(token===rev){dispose();status.textContent='⚠ '+e.message}}
 }
 })
}
