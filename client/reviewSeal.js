import {hash,verifyExternal} from './evidence.js'
import {auditArchive} from './verifyPackage.js'
import {compareMeasured} from './inspectionCSV.js'
const text=bytes=>new TextDecoder('utf-8',{fatal:true}).decode(bytes)
export async function reviewSeal({model,archive,csv,center,diameter,certificate}){
 if(!model||model.size>192e6||csv&&!archive||csv?.size>32e6||certificate?.size>16e6||certificate?.size===0)throw Error('JSON / ZIP / CSV / PDF')
 const raw=await model.arrayBuffer(),doc=JSON.parse(text(raw))
 if(doc.version!==2||!Array.isArray(doc.parts)||!doc.parts.length||doc.parts.length>300000||!Array.isArray(doc.metadata)||doc.metadata.length!==doc.parts.length)throw Error('MADAR v2')
 const log=doc.linkReviewLog??[]
 if(!Array.isArray(log)||log.length>50000)throw Error('Log')
 const modelHash=await hash(raw)
 const manifest={format:'MADAR-REVIEW-1',status:'REVIEW ONLY / NO CERTIFICATION OR MACHINE RELEASE',modelHash,parts:doc.parts.length,reviewLog:{entries:log.length,sha256:await hash(JSON.stringify(log))},archive:null,measurements:null,attachment:null}
 if(archive){
 const report=await auditArchive(archive)
 delete doc.linkReviewLog
 if(report.modelHash!==modelHash&&report.modelHash!==await hash(JSON.stringify(doc)))throw Error('MODEL ≠ ZIP')
 manifest.archive={sha256:report.archiveHash,modelHash:report.modelHash,drafts:report.drafts,excluded:report.excluded,holes:report.verifiedHoles}
 if(csv){
 const bytes=await csv.arrayBuffer()
 const result=compareMeasured(report,text(bytes),center,diameter)
 manifest.measurements={sha256:await hash(bytes),center_mm:center,diameter_mm:diameter,count:result.values.length,outside:result.outside,origin:'USER SUPPLIED / MACHINE RUN NOT VERIFIED'}
 }
 }
 if(certificate)manifest.attachment={sha256:await hash(await certificate.arrayBuffer()),status:'UNVERIFIED ATTACHMENT'}
 return JSON.stringify(manifest,null,2)
}
export async function verifySeal(content,key,sig){
 if(!key||key.size>4096||sig?.size!==64)throw Error('SPKI / SIG')
 const bytes=await key.arrayBuffer()
 if(!await verifyExternal(new TextEncoder().encode(content),bytes,await sig.arrayBuffer()))throw Error('ECDSA')
 return {manifestSHA256:await hash(content),keySHA256:await hash(bytes),status:'MATCHES PROVIDED KEY ONLY / NOT APPROVED'}
}
export function sealUI({action,dialog,t,download}){
 const title=t('توثيق المراجعة والقياسات','Review and measurement record','תיעוד בדיקה ומדידות')
 action(title,()=>{
 const {el,button}=dialog(title)
 el('p',t('اختر نموذج مدار. أضف حزمة تدقيق الصفائح وقياساتها إن توفرت. نزّل السجل وأرسله للتوقيع خارج الموقع. للتحقق أعد اختيار الملفات والقيم نفسها مع مفتاح عام موثوق والتوقيع. لا ترفع مفتاحًا خاصًا.','Choose the model and optional plate review ZIP and measurements. Download the record for external signing. Verify with the same inputs, a trusted public key and signature. Never upload private keys.','בחרו מודל וחבילת בדיקת לוחות ומדידות לפי הצורך. הורידו לחתימה חיצונית ואמתו עם אותם קבצים וערכים, מפתח ציבורי מהימן וחתימה. אין להעלות מפתח פרטי.'))
 function input(label,ext){
 el('div',label)
 const f=el('input');f.style='max-width:100%;padding:6px'
 if(ext){f.type='file';f.accept=ext}else{f.type='number';f.step='any';f.min=0}
 return f
 }
 const model=input('model.json *','.json'),archive=input('MADAR ZIP','.zip'),csv=input('CNC CSV','.csv')
 const center=input(t('انحراف المركز بالملم','Center offset mm','סטיית מרכז במ״מ')),diameter=input('± Ø mm')
 const cert=input(t('مستند داعم اختياري','Optional supporting document','מסמך תומך אופציונלי'),'.pdf')
 const key=input('P-256 SPKI DER','.der,.spki'),sig=input('ECDSA SHA-256 · raw 64 B','.sig,.bin')
 const info=el('p');info.style='white-space:pre-wrap;overflow-wrap:anywhere'
 el('small',t('التطابق يخص المفتاح المرفق فقط. لا يثبت الترخيص أو صحة المستند أو تشغيل ماكينة.','Key match only. License, attachment and machine run unverified.','התאמה למפתח בלבד. אין אימות לרישיון, למסמך או להפעלת מכונה.'))
 let version=0,record,proof
 function reset(){version++;record=proof=null;info.textContent='';save.disabled=receipt.disabled=true}
 button(t('إنشاء وفحص','Build and check','יצירה ובדיקה'),async()=>{
 reset();const id=version;info.textContent='…'
 try{
 const [m,a,c,d,k,s]=[model,archive,csv,cert,key,sig].map(f=>f.files[0])
 const json=await reviewSeal({model:m,archive:a,csv:c,certificate:d,center:center.valueAsNumber,diameter:diameter.valueAsNumber})
 const digest=await hash(json),verified=k||s?await verifySeal(json,k,s):null
 if(id!==version)return
 record=json;proof=verified;save.disabled=false;receipt.disabled=!proof
 const r=JSON.parse(json)
 info.textContent=['SHA-256 · '+digest,t('قيود المراجعة','Review entries','רשומות')+' · '+r.reviewLog.entries,
 r.archive?t('صفائح مستبعدة','Excluded plates','לוחות מוחרגים')+' · '+r.archive.excluded:'',
 r.measurements?t('خارج السماحية','Outside tolerance','מחוץ לסבולת')+' · '+r.measurements.outside+' / '+r.measurements.count:t('لا قياسات','No measurements','ללא מדידות'),
 verified?t('تطابق التوقيع مع المفتاح','Signature matches key','החתימה תואמת למפתח')+' · '+proof.keySHA256:t('دون توقيع','Unsigned','ללא חתימה')].filter(Boolean).join('\n')
 }catch(e){if(id===version)info.textContent='⚠ '+String(e.message).slice(0,100)}
 })
 const save=button('↓ JSON',()=>download('json',record))
 const receipt=button('↓ ECDSA · JSON',()=>download('json',JSON.stringify(proof,null,2)))
 for(const f of [model,archive,csv,center,diameter,cert,key,sig])f.oninput=f.onchange=reset
 reset()
 })
}
