import {MAX_PARTS,MAX_DETAILS} from './limits.js'
import {inspectionUI} from './inspectionCSV.js'
import {gate,gateFiles} from './plateGate.js'
import {screen} from './evidence.js'
import {holesOk,validWindow} from './fabrication.js'

function plateIndex(model){
 const map=new Map()
 model.parts.forEach((p,i)=>{
 if(![4,7].includes(p[0]))return
 const m=model.metadata[i],a=p[8]
 map.set('P'+m.mark,{
 type:p[0],size_mm:a.slice(3,6),grade:m.grade,finish:m.finish||'',
 pattern:a.slice(6,14),holes_mm:model.holes[i],cut:m.windowCut??null,
 placement:[...a.slice(0,3),a[14],model.angles?.[i]||0,m.pitch||0],
 host:[m.host||0,m.end??1]
 })
 })
 return map
}
export function plateChanges(before,after){
 const a=plateIndex(before),b=plateIndex(after),changes=[]
 for(const mark of new Set([...a.keys(),...b.keys()])){
 const old=a.get(mark),current=b.get(mark)
 if(!old||!current){
 changes.push({mark,state:old?'removed':'added',before:old??null,after:current??null})
 continue
 }
 const fields={}
 for(const k of Object.keys(old)){
 if(JSON.stringify(old[k])!==JSON.stringify(current[k]))fields[k]={before:old[k],after:current[k]}
 }
 if(Object.keys(fields).length)changes.push({mark,state:'changed',fields})
 }
 return changes
}

async function rebuild(files,{edge_mm:edge,gap_mm:gap,machineProfile:profile}){
 const {version,parts,metadata,holes}=JSON.parse(decode(files.get('model.json')))
 if(version!==2||!Array.isArray(parts)||parts.length>MAX_PARTS||![metadata,holes].every(a=>Array.isArray(a)&&a.length===parts.length))throw Error('model.json')
 const rows=[],ids=new Set()
 parts.forEach((p,i)=>{
 const {mark,grade,windowCut}=metadata[i]
 if(!Array.isArray(p)||!Number.isSafeInteger(mark)||mark<1||ids.has(mark))throw Error('Mark')
 ids.add(mark)
 if(![4,7].includes(p[0]))return
 const a=p[8],invalid=()=>{throw Error('MODEL · P'+mark)}
 if(rows.length>=300||p.length!==9||p[7]!==null||!Array.isArray(a)||a.length!==15||!a.every((n,j)=>Number.isFinite(n)&&(j<3?Math.abs(n)<=500:j===14?[0,1,2].includes(n):n>=1&&n<=5000)))invalid()
 const [,,,w,h,t,c,r,u,v,d,l,b,f]=a
 if(![c,r].every(n=>Number.isInteger(n)&&n<=6))invalid()
 if(p[0]===7&&(c!==2||u<=2*(d+f)||w<u+2*d||h<(r-1)*v+2*d||l<t+1.2*d||b>h||r>1&&v<2*d))invalid()
 if(typeof grade!=='string'||! /^(?:[a-zA-Z0-9][a-zA-Z0-9 ._-]{0,23})?$/.test(grade)||!Array.isArray(holes[i]))invalid()
 Object.assign(p,{mark,grade,windowCut,holes:holes[i]})
 if(!holesOk(p)||!validWindow(p))invalid()
 rows.push(p)
 })
 let results=gate(rows,edge,gap)
 if(profile!==null){
 if(!profile?.machine?.trim()||profile.tools?.length>1024)throw Error('Machine')
 results=screen(results,profile)
 }
 const expected=gateFiles(results,edge,gap)
 if(expected.length+4!==files.size)throw Error('MODEL ↔ ZIP')
 for(const [name,content] of expected){
 if(!files.has(name)||await hash(content)!==await hash(files.get(name)))throw Error('MODEL ↔ '+name)
 }
 return {
 verifiedHoles:results.reduce((n,r)=>n+(r.text?r.item.holes.length:0),0),
 plates:results.map(({item,state,flags,text})=>({
 mark:item.key,size_mm:[item.w,item.h,item.d],state,flags,draft:!!text,
 holes_mm:item.holes,origin:'lower left',machineLimitsApplied:profile!==null
 }))
 }
}
import {readGateZip} from './archiveCore.js'
import {hash,verifyExternal} from './evidence.js'
const decode=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes)
export async function auditArchive(file,source=null){
 const pairs=await readGateZip(file),files=new Map(pairs)
 if(files.size!==pairs.length||!['manifest.json','review.json','model.json','README.txt','clearances.csv'].every(k=>files.has(k)))throw Error('ZIP')
 const manifest=JSON.parse(decode(files.get('manifest.json')))
 if(manifest.format!=='MADAR-1'||manifest.status!=='DRAFT / NO MACHINE RELEASE'||!Array.isArray(manifest.entries)||manifest.entries.length!==files.size-1)throw Error('Manifest')
 const seen=new Set(),report=[]
 for(const {name,sha256} of manifest.entries){
 if(name==='manifest.json'||seen.has(name)||!files.has(name)||typeof sha256!=='string'||!/^[a-f0-9]{64}$/.test(sha256))throw Error('Manifest')
 seen.add(name)
 const actual=await hash(files.get(name))
 if(actual!==sha256)throw Error('SHA-256 · '+name)
 report.push({name,sha256:actual})
 }
 const modelHash=await hash(files.get('model.json'))
 const meta=JSON.parse(decode(files.get('review.json')))
 if(meta.sha256!==modelHash||meta.status!=='UNVERIFIED')throw Error('review.json')
 const pending=new Set([...files.keys()].filter(k=>k.startsWith('review/')))
 const marks=new Set(),blocked=new Set()
 for(const line of decode(files.get('clearances.csv')).trim().split(/\r?\n/).slice(1)){
 const [mark,state]=line.split(',')
 if(!/^P[1-9]\d{0,9}$/.test(mark)||!state)throw Error('clearances.csv')
 const filename='review/'+mark+'.nc1.txt'
 if(state==='REVIEW'){
 if(blocked.has(mark)||!pending.delete(filename))throw Error('NC1 · '+mark)
 const raw=decode(files.get(filename))
 if(!raw.startsWith('ST\r\n** MADAR '+mark+' REVIEW ONLY\r\n')||!raw.endsWith('\r\nEN\r\n'))throw Error('NC1 · '+mark)
 marks.add(mark)
 }else{
 if(marks.has(mark))throw Error('NC1 · '+mark)
 blocked.add(mark)
 }
 }
 if(pending.size||!marks.size&&!blocked.size)throw Error('NC1')
 const {verifiedHoles,plates}=await rebuild(files,meta)
 const currentHash=source===null?null:await hash(source)
 const matches=currentHash===null?null:modelHash===currentHash
 const changes=matches===false?plateChanges(JSON.parse(decode(files.get('model.json'))),JSON.parse(source)):[]
 return {verifiedHoles,plates,changes,currentHash,matches,machineProfile:meta.machineProfile,
 limits_mm:{edge:meta.edge_mm,gap:meta.gap_mm},files:report,modelHash,
 archiveHash:await hash(await file.arrayBuffer()),drafts:marks.size,excluded:blocked.size}
}
export function packageUI({dialog,action,download,t,pack}){
 const title=t('تدقيق حزمة التصنيع','Audit fabrication ZIP','בדיקת חבילת ייצור')
 action(title,()=>{
 const {el,button}=dialog(title)
 el('p',t('اختر حزمة ZIP من مراجعة الصفائح. البصمات تكشف اختلاف المحتوى عن الفهرس. لإثبات مطابقة توقيع خارجي اختر مفتاحًا عامًا موثوقًا وتوقيع ملف ZIP كاملًا. لا يشمل الاعتماد أو تشغيل الماكينة.','Select a plate review ZIP. Hashes compare files to the manifest. Optionally verify a signature of the entire ZIP using a separately trusted public key. No certification or machine release.','בחרו חבילת ZIP מסקירת הלוחות. הגיבובים מושווים לאינדקס. אפשר לאמת חתימה על כל הקובץ מול מפתח ציבורי אמין. ללא אישור או הפעלת מכונה.'))
 const fields=['ZIP · MADAR','P-256 · SPKI DER','ECDSA SHA-256 · r ‖ s (64 B)'].map(label=>{
 el('div',label);const f=el('input');f.type='file';f.style='max-width:100%;margin:7px 0';return f
 })
 fields[0].accept='.zip'
 const msg=el('p');msg.style='white-space:pre-wrap;overflow-wrap:anywhere'
 const detail=el('div')
 detail.style='max-height:32vh;overflow:auto;overflow-wrap:anywhere'
 const names={
 added:t('مضافة','Added','נוסף'),removed:t('محذوفة','Removed','הוסר'),changed:t('معدّلة','Changed','שונה'),
 type:t('النوع','Type','סוג'),size_mm:t('الأبعاد','Dimensions','מידות'),grade:t('المادة','Grade','חומר'),
 finish:t('التشطيب','Finish','גימור'),pattern:t('نمط الوصلة','Joint pattern','תבנית חיבור'),
 holes_mm:t('الثقوب','Holes','חורים'),cut:t('القص','Cuts','חיתוכים'),placement:t('الموقع والدوران','Placement','מיקום וסיבוב'),host:t('العنصر المرتبط','Host','רכיב מארח')
 }
 let revision=0,result,checkedSource
 const clear=()=>{resetInspection();revision++;result=null;checkedSource=null;detail.replaceChildren();save.disabled=true;msg.textContent=''}
 button(t('تدقيق','Audit','בדיקה'),async()=>{
 clear();const token=revision
 msg.textContent='…'
 try{
 const [file,key,sig]=fields.map(f=>f.files[0])
 if(!file||!!key!==!!sig||key?.size>4096||sig&&sig.size!==64)throw Error('ZIP / DER / SIG')
 const source=pack?.()??null
 const r=await auditArchive(file,source)
 r.signature='NOT VERIFIED'
 if(key){
 const bytes=await key.arrayBuffer()
 if(!await verifyExternal(await file.arrayBuffer(),bytes,await sig.arrayBuffer()))throw Error('ECDSA')
 r.signature='MATCHES PROVIDED KEY';r.publicKeyHash=await hash(bytes)
 }
 if(token!==revision)return
 if(pack&&pack()!==source)throw Error('MODEL')
 checkedSource=source
 result={...r,checkedAt:new Date().toISOString(),status:r.matches===false?'MODEL MISMATCH / NOT APPROVED':'DRAFT / NOT APPROVED'}
 const heading=document.createElement('p')
 heading.textContent=r.machineProfile?t('حدود الماكينة المدخلة','Entered limits','מגבלות שהוזנו')+' · '+r.machineProfile.machine:t('لم تُفحص حدود ماكينة','Machine limits not checked','מגבלות מכונה לא נבדקו')
 detail.append(heading)
 for(const plate of r.plates.filter(p=>!p.draft)){
 const line=document.createElement('div')
 line.style='direction:ltr;color:#9d291a;overflow-wrap:anywhere'
 line.textContent=plate.mark+' · '+plate.state
 detail.append(line)
 }
 if(r.matches===false){
 const warning=document.createElement('p')
 warning.style.color='#ae231f'
 warning.textContent=r.changes.length?t('اختلافات الصفائح من الحزمة إلى المشروع المفتوح','Plate changes from archive to open model','שינויי לוחות מהחבילה למודל הפתוח')+' · '+r.changes.length:t('تختلف نسخة المشروع دون تغيّر حقول الصفائح المقارنة','Project differs outside the compared plate fields','הפרויקט שונה מחוץ לשדות הלוחות שנבדקו')
 detail.append(warning)
 for(const change of r.changes){
 const row=document.createElement('details'),head=document.createElement('summary'),body=document.createElement('pre')
 head.textContent=[change.mark,names[change.state],...Object.keys(change.fields||{}).map(k=>names[k])].join(' · ')
 head.style='padding:8px;cursor:pointer'
 body.style='direction:ltr;white-space:pre-wrap;overflow-wrap:anywhere'
 body.textContent=JSON.stringify(change.fields||change,null,1)
 row.append(head,body);detail.append(row)
 }
 }
 msg.textContent=[t('تطابقت البصمات','Hashes match','גיבובים תואמים')+' · '+r.files.length,t('ثقوب مطابقة للنموذج المرفق','Holes matching the enclosed model','חורים תואמים למודל המצורף')+' · '+r.verifiedHoles,'NC1 · '+r.drafts+' / '+(r.drafts+r.excluded),r.matches===null?'':r.matches?t('مطابق للمشروع المفتوح','Current model matches','התאמה למודל הפתוח'):t('⚠ يختلف عن المشروع المفتوح','⚠ Current model differs','⚠ המודל הפתוח שונה'),r.signature,'SHA-256 · '+r.archiveHash,r.publicKeyHash||''].filter(Boolean).join('\n')
 resetInspection(result);save.disabled=false
 }catch(e){if(token===revision)msg.textContent=t('تعذر التحقق','Verification failed','האימות נכשל')+' · '+String(e.message).slice(0,90)}
 })
 const save=button('↓ JSON',()=>{
 if(!result||pack&&pack()!==checkedSource){
 clear()
 msg.textContent=t('تغيّر المشروع. أعد التدقيق قبل تنزيل التقرير.','Project changed. Audit again before downloading.','הפרויקט השתנה. יש לבדוק שוב לפני ההורדה.')
 return
 }
 download('json',JSON.stringify(result,null,2))
 })
 const resetInspection=inspectionUI({el,button,t,download,current:()=>pack&&pack()!==checkedSource?null:result})
 fields.forEach(f=>f.onchange=clear);clear()
 })
}
