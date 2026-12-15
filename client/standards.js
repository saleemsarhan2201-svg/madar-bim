import {hash} from './evidence.js'
import {jointUI} from './jointCheck.js'
import {h1,scopeH1} from './beamColumn.js'
import {columnCheck,compressionSet,batchUI} from './columnCheck.js'
export const methods=['AISC 360-16 D2 LRFD','AISC 360-16 D2 ASD','EN 1993-1-1:2005 §6.2.3(2)','ACI 318-19 §9.6.1.2 SI','AISC 360-16 E3 LRFD','AISC 360-16 E3 ASD','AISC 360-16 H1.1 LRFD','AISC 360-16 H1.1 ASD']
export function clause(mode,values){
 if(mode===6||mode===7){
 if(values.length!==6)throw Error('H1')
 return h1(...values)
 }
 if(mode===4||mode===5)return columnCheck(mode,values)
 if(!Array.isArray(values)||values.length!==[5,5,7,5][mode]||!values.every(v=>Number.isFinite(v)&&v>0))throw Error('Values')
 let a,b,limit,ratio,unit,control
 if(mode===3){
 const [fc,fy,w,d,as]=values
 if(fy>550||as>=w*d)throw Error('fy ≤ 550 MPa / As')
 a=.25*Math.sqrt(fc)*w*d/fy;b=1.4*w*d/fy
 limit=Math.max(a,b);ratio=limit/as;unit='mm²';control=a>=b?'9.6.1.2(a)':'9.6.1.2(b)'
 }else{
 const [fy,fu,ag,ae,n,g0,g2]=values
 if(fu<fy||ae>ag)throw Error('Fu / Fy · A')
 a=fy*ag/1000*[.9,1/1.67,1/g0][mode]
 b=fu*ae/1000*[.75,.5,.9/g2][mode]
 limit=Math.min(a,b);ratio=n/limit;unit='kN';control=a<=b?'GROSS':'NET'
 }
 if(![a,b,ratio,limit].every(n=>Number.isFinite(n)&&n>0))throw Error('Range')
 return {a,b,limit,ratio,unit,control,state:ratio>1+1e-14?'OVER':'REVIEW'}
}
export function cageInput(p){
 if(![1,2].includes(p[0])||!p.cage||p[7])return null
 const [c,d,e]=p.cage
 return [p[p[0]===1?6:4]*1000,p[5]*1000-c-e-d/2,Math.PI*d*d/2]
}
export function standardsUI({parent,t,el,btn,download,rows=[],results,bars=[],pack}){
 const panel=el('details',parent)
 el('summary',panel,t('فحص بنود محددة للفولاذ والخرسانة','Steel and concrete clause checks','בדיקות סעיפים לפלדה ובטון')).style='cursor:pointer;font-weight:bold;padding:12px'
 const method=el('select',panel)
 for(const name of methods)method.add(new Option(name))
 const note=el('p',panel),pick=el('select',panel),fields=el('div',panel),out=el('p',panel)
 method.style.cssText=pick.style.cssText='width:100%;padding:9px;margin:6px 0'
 fields.style='display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px'
 const calc=btn(panel,t('احسب','Calculate','חישוב'),run)
 const save=btn(panel,'↓ JSON',()=>download('json',JSON.stringify(record,null,2)))
 const multi=el('details',panel)
 el('summary',multi,t('فحص دفعة للبند المحدد','Batch check selected clause','בדיקה קבוצתית לסעיף הנבחר'))
 const schema=el('p',multi),raw=el('textarea',multi),result=el('p',multi)
 raw.rows=5;raw.style='width:100%;direction:ltr'
 const process=btn(multi,'↓ JSON · 1–10000',()=>{
 try{
 const mode=method.selectedIndex,report=checkRows(mode,raw.value)
 const failed=report.filter(r=>r.error).length
 result.textContent='Σ '+report.length+' · OVER '+report.filter(r=>(r.result?.state||r.result?.status)==='OVER').length+' · ⚠ '+failed
 download('json',JSON.stringify({status:'PARTIAL / UNSIGNED',clause:methods[mode],scope:note.textContent,schema:schema.textContent,report},null,2))
 }catch(e){result.textContent='⚠ '+e.message}
 })
 raw.oninput=()=>{result.textContent=''}
 const members=results?compressionSet(bars,results):new Map()
 const batch=el('div',panel)
 let inputs=[],record,candidates
 const reset=()=>{save.disabled=true;out.textContent='';record=null}
 function setup(){
 const mode=method.selectedIndex,rc=mode===3,column=mode===4||mode===5,interaction=mode>=6
 reset();fields.replaceChildren()
 note.textContent=rc?t('كمرة مستطيلة غير مسبقة الإجهاد فقط. حد أدنى للتسليح دون استثناء 9.6.1.3 أو تحقق المقاومة. عند اختيار قفص يُحتسب قضيبان على وجه الشد.','Nonprestressed rectangular beam only. Minimum steel without 9.6.1.3 exception or capacity checks. Selected cages use two bars on the tension face.','קורה מלבנית ללא דריכה בלבד. זיון מינימלי ללא חריג 9.6.1.3 או בדיקת תסבולת. שני מוטות בפן המתוח.'):t('شد محوري فقط. تحقق من مساحة المقطع والحمل وطريقة التحميل المختارة. لا يشمل الوصلات أو القص الكتلي أو التفاعل أو الفئة C الأوروبية.','Axial tension only. Verify areas and demand for the selected load basis. Excludes joints, block shear, interaction and EC category C.','מתיחה צירית בלבד. אמתו שטחים ועומס לשיטה שנבחרה. ללא חיבורים, גזירת גוש, שילוב או קטגוריה C.')
 batch.replaceChildren()
 if(column){
 note.textContent=t('انبعاج بالانحناء فقط تحت ضغط محوري. تحقّق من عدم نحافة عناصر المقطع، المحاور والأطوال الفعّالة وأساس الأحمال. لا يشمل الالتواء أو التفاعل مع العزم. E = 200000 MPa.','Axial flexural buckling only. Verify nonslender elements, axes, effective lengths and load basis. Excludes torsion and moment interaction. E = 200000 MPa.','קריסה בכפיפה בלחיצה צירית בלבד. בדקו חלקי חתך לא תמירים, צירים, אורכים אפקטיביים ובסיס העומסים. ללא פיתול או שילוב עם מומנט. E = 200000 MPa.')
 if(members.size)batchUI({el,parent:batch,btn,download,t,members,method})
 }
 if(interaction)note.textContent=scopeH1(t)
 const labels=interaction?['Pr kN (+)','My kNm','Mz kNm','Pc kN','Mcy kNm','Mcz kNm']:column?['Fy MPa','Ag mm²','ry mm','rz mm','Lcy mm','Lcz mm','N kN (+)']:rc?["f′c MPa","fy MPa ≤ 550","bw mm","d mm","As mm²"]:['Fy MPa','Fu MPa','Ag mm²',mode===2?'Anet mm²':'Ae mm²','N kN',...(mode===2?['γM0','γM2']:[])]
 schema.textContent=labels.join(' , ');schema.dir='ltr';raw.value='';result.textContent=''
 inputs=labels.map(label=>{
 const f=el('input',el('label',fields,label));f.type='number';f.step='any';f.required=true;f.style='padding:8px;width:100%;box-sizing:border-box';f.dataset.label=label;f.oninput=reset;return f
 })
 candidates=[]
 if(column){
 for(const [id,{data,peak}] of members)candidates.push(['P'+id+' · '+peak.load+' · #'+peak.node+' · '+peak.end+' / '+peak.segment,data])
 }else if(rc){
 for(const p of rows){const data=cageInput(p);if(data)candidates.push(['P'+p.mark,{2:data[0],3:data[1],4:data[2]}])}
 }else if(results&&!interaction){
 for(const {p,props} of bars){
 const peak=results.memberVectors.get(p.mark)?.[1]
 if(!peak||peak.values[0]<=0||p.cage||!(p[7]||/^S[0-9]/.test(p.grade||'')))continue
 candidates.push(['P'+p.mark+' · '+peak.load+' · #'+peak.node+' · '+peak.end+' / '+peak.segment,{2:props[0]*1e6,4:peak.values[0]}])
 }
 }
 pick.replaceChildren(new Option(t('إدخال يدوي','Manual input','קלט ידני')),...candidates.map(([s])=>new Option(s)))
 }
 pick.onchange=()=>{
 reset()
 const data=candidates[pick.selectedIndex-1]?.[1]||{}
 inputs.forEach((f,i)=>{f.readOnly=i in data;f.value=data[i]??''})
 }
 function run(){
 reset()
 try{
 const mode=method.selectedIndex,values=inputs.map(f=>f.valueAsNumber),r=clause(mode,values)
 const fmt=n=>+n.toPrecision(7)
 out.style='white-space:pre-line;overflow-wrap:anywhere'
 out.textContent=mode>=6?[methods[mode],r.branch,'Pr/Pc · '+fmt(r.p),'|My|/Mcy · '+fmt(r.y),'|Mz|/Mcz · '+fmt(r.z),'η '+fmt(r.ratio)+' · '+r.status].join('\n'):[methods[mode],(mode>=4?'y / z':mode===3?'(a) / (b)':'Gross / Net')+' · '+fmt(r.a)+' / '+fmt(r.b)+' '+r.unit,r.control+' · '+fmt(r.limit)+' '+r.unit,'η '+fmt(r.ratio)+' · '+r.state].join('\n')
 if(r.axes)for(const v of r.axes)out.textContent+='\n'+v.axis+' · '+v.branch+' · Lc/r '+fmt(v.slenderness)+(v.reviewSlenderness?' ⚠ > 200':'')+' · Fe '+fmt(v.fe)+' MPa · Fcr '+fmt(v.critical)+' MPa'
 out.className=(r.status||r.state)==='OVER'?'warn':'result'
 record={status:'UNSIGNED / PARTIAL',method:methods[mode],scope:note.textContent,source:pick.selectedOptions[0].text,inputs:Object.fromEntries(inputs.map(f=>[f.dataset.label,f.valueAsNumber])),result:r,model:pick.selectedIndex&&pack?JSON.parse(pack()):undefined}
 save.disabled=false
 }catch(e){out.textContent=method.selectedIndex>=6?t('راجع الطلب والمقاومات والوحدات','Check demands, capacities and units','בדקו דרישות, תסבולות ויחידות'):t('تحقق من القيم الموجبة والوحدات','Check positive inputs and units','בדקו ערכים חיוביים ויחידות')+' · '+e.message}
 }
 method.onchange=setup;setup()
 el('p',panel,t('η أكبر من 1 تعني تجاوزًا في البند فقط. النتائج غير معتمدة. الأكواد الإسرائيلية غير مفحوصة.','η above 1 exceeds this check only. Unsigned. Israeli standards not checked.','יחס מעל 1 חורג בבדיקה זו בלבד. ללא אישור או בדיקת תקנים ישראליים.'))
 jointUI({panel,t,el,btn,download})
 referencesUI({el,panel,t,btn,download,pack})
 return panel
}

export function referencesUI({el,panel,t,btn,download,pack}){
 const box=el('details',panel)
 el('summary',box,t('سجل المراجعة اليدوية ومستنداتها','Manual review and evidence log','יומן בדיקה ידנית ואסמכתאות'))
 const a=el('a',box,'SI 1225 · 1.1 ↗')
 a.href='https://www.sii.org.il/lobby/standardization/standard-page/?atch=10350&id=4431';a.target='_blank';a.rel='noopener noreferrer'
 el('p',box,t('مراجع أولية. حدّد الإصدار والبند والدليل لكل مراجعة. تسجّل الملاحظات فقط في الملف الذي تنزله.','Initial references. Record edition, clause and evidence. Notes persist only in the downloaded file.','רשימה ראשונית. הזינו מהדורה, סעיף ואסמכתה. הערות נשמרות רק בקובץ להורדה.'))
 const source=pack?.()
 el('p',box,t('يُحفظ اسم المستند وبصمته فقط. لا يثبت السجل صحة المستند أو اعتماد المشروع.','Only document names and hashes are saved. The log does not authenticate documents or certify the project.','נשמרים רק שם המסמך והגיבוב. היומן אינו מאמת מסמכים או מאשר את הפרויקט.'))
 const reviewer=el('input',el('label',box,t('اسم المراجع','Reviewer','שם הבודק')))
 reviewer.maxLength=120
 const items=['SI 1225-1.1','SI 1225-1.8','SI 412-1.1','SI 412-1.2','SI 413','SI 414','EN 1993-1-1','EN 1993-1-8','AISC 360','ACI 318'].map(id=>{
 const row=el('details',box)
 el('summary',row,id)
 const values=[t('الإصدار','Edition','מהדורה'),t('البند','Clause','סעיף'),t('الدليل أو الملاحظة','Evidence or note','אסמכתה או הערה')].map(label=>{
 const f=el('input',el('label',row,label));f.maxLength=250;f.style='display:block;width:95%;padding:6px';return f
 })
 const doc=el('input',row);doc.type='file';doc.style='max-width:100%'
 return ()=>{const [edition,clause,evidence]=values.map(f=>f.value.trim());return {id,edition,clause,evidence,file:doc.files[0]}}
 })
 const msg=el('p',box)
 let revision=0
 box.addEventListener('input',()=>{revision++;msg.textContent=''})
 const save=btn(box,'↓ JSON',async()=>{
 const token=revision
 save.disabled=true
 try{
 const report=await reviewLog(source,reviewer.value.trim(),items.map(read=>read()))
 if(token!==revision||pack?.()!==source)throw Error('MODEL')
 download('json',JSON.stringify(report,null,2))
 msg.textContent=t('مستندات مرتبطة','Linked documents','מסמכים מקושרים')+' · '+report.references.filter(r=>r.document).length
 }catch(e){msg.textContent=e.message==='MODEL'?t('أعد فتح المراجعة بعد التعديل','Reopen review after edits','פתחו מחדש לאחר שינוי'):'⚠ '+e.message}
 finally{save.disabled=false}
 })
}
export async function reviewLog(source,reviewer,entries){
 const references=[]
 for(const {file,...entry} of entries){
 if(file&&(!file.size||file.size>32e6))throw Error('0 < file ≤ 32 MB')
 const document=file?{name:file.name,size:file.size,sha256:await hash(await file.arrayBuffer())}:null
 const missing=['edition','clause','evidence'].filter(k=>!entry[k])
 if(!document)missing.push('document')
 if(!reviewer)missing.push('reviewer')
 references.push({...entry,document,missing,status:'NOT VERIFIED'})
 }
 return {scope:'Manual only / unsigned',created:new Date().toISOString(),reviewer,references,modelHash:await hash(source),model:JSON.parse(source)}
}

export function checkRows(mode,text){
 const lines=text.trim().split(/\r?\n/)
 if(!methods[mode]||!text.trim()||lines.length>10000||text.length>3000000)throw Error('1–10000')
 return lines.map((line,i)=>{
 const tokens=line.split(/[,،;]/).map(s=>s.trim())
 try{
 if(tokens.some(s=>!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(s)))throw Error('Number')
 const values=tokens.map(Number)
 if(values.length!==[5,5,7,5,7,7,6,6][mode]||!values.every(Number.isFinite))throw Error('Columns')
 const result=clause(mode,values)
 if(!Number.isFinite(result.ratio))throw Error('Range')
 return {row:i+1,values,result}
 }catch(e){return {row:i+1,error:e.message,line}}
 })
}
