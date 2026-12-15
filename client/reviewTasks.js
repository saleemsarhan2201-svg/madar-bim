// A task is linked to a specific finding, including the drawing view and revision.
// A description such as the section name can change on the same part.
export const taskId=([code,id,value,d])=>JSON.stringify([code,id,['sheet','grade','cage','free'].includes(code)?null:value,d?.mode,d?.plane,d?.rev])
export function taskMap(input){
 const map=new Map()
 for(const row of input||[]){
  let key=row[0]
  try{
   const [code,id]=JSON.parse(key)
   if(['sheet','grade','cage','free'].includes(code))key=taskId([code,id])
  }catch{continue}
  map.set(key,[key,...row.slice(1)])
 }
 return map
}
export function cleanTasks(input){
 if(!Array.isArray(input))return []
 const map=new Map()
 for(const r of input.slice(0,10000)){
  if(!Array.isArray(r)||![5,6].includes(r.length))continue
  const [key,owner,state,due,note]=r
  if(typeof key!=='string'||key.length>240||typeof owner!=='string'||typeof note!=='string'||![0,1,2].includes(state)||typeof due!=='string'||due&&!/^\d{4}-\d\d-\d\d$/.test(due))continue
  const item=[key,owner.slice(0,70),state,due,note.slice(0,200)]
  if(typeof r[5]==='string'&&/^[0-9a-f]{64}$/.test(r[5]))item.push(r[5])
  map.set(key,item)
 }
 return [...map.values()]
}
export function stockPlan(rows,schedule,length,kerf,phase,holds=new Set()){
 if(!Number.isFinite(length)||!Number.isFinite(kerf)||length<=0||kerf<0||kerf>=length)throw Error('mm')
 const pieces=[],excluded=[]
 const stock=Math.round(length*1000),loss=Math.round(kerf*1000)
 function add(id,section,grade,finish,size){
  const cut=Math.ceil(size*1000-1e-7)
  if(cut<=0||cut+loss>stock){excluded.push([id,section,size,'Length']);return}
  pieces.push({id,section,grade,finish,cut,key:JSON.stringify([section,grade,finish])})
 }
 for(const p of rows){
  if(p[0]>2||!p[7]||(p.stage||0)!==phase)continue
  const id='P'+p.mark,size=p[[5,4,6][p[0]]]*1000
  if(holds.has(id)){excluded.push([id,p[7],size,'Review']);continue}
  if(p.miter?.some(Boolean)||!p.grade){excluded.push([id,p[7],size,!p.grade?'Grade':'Miter']);continue}
  add(id,p[7],p.grade,p.finish||'',size)
 }
 for(const [s,id,type,d,n,l] of schedule)if(s===phase&&type==='long'){
  if(holds.has(id)){excluded.push([id,'Ø '+d,l,'Review × '+n]);continue}
  for(let i=0;i<n;i++)add(id,'Ø '+d,'?','',l)
 }
 const groups=new Map(),bins=[]
 for(const p of pieces.sort((a,b)=>b.cut-a.cut)){
  if(!groups.has(p.key))groups.set(p.key,[])
  const group=groups.get(p.key)
  let bin=group.find(b=>b.left>=p.cut+loss)
  if(!bin){
   bin={id:bins.length+1,section:p.section,grade:p.grade,finish:p.finish,left:stock,parts:[]}
   bins.push(bin);group.push(bin)
  }
  bin.parts.push([p.id,p.cut/1000]);bin.left-=p.cut+loss
 }
 return {bins,excluded,count:pieces.length,rest:bins.reduce((s,b)=>s+b.left,0)/1000}
}
export function stockPanel({rows,schedule,root,el,t,line,pick,btn,stages,csv,grid,holds}){
 const box=el('details',root)
 el('summary',box,t('تخطيط القص حسب المرحلة','Cut planning by stage','תכנון חיתוך לפי שלב')).style.cssText='cursor:pointer;font-weight:bold;padding:12px;background:#e1edf1'
 const bar=line(box),phase=pick(bar,stages)
 phase.id='cutPhase'
 function field(title,value){
  const input=el('input',el('label',bar,title))
  Object.assign(input,{type:'number',min:0,step:0.001,required:true,value})
  input.style.width='110px'
  return input
 }
 const length=field(t('طول الخام مم','Stock mm','מוט מ״מ'),12000)
 const kerf=field(t('فاقد لكل قطعة مم','Loss per piece mm','פחת ליחידה מ״מ'),3)
 el('p',box,t('تقدير للمقاطع المستقيمة وقضبان الأقفاص الطولية فقط. يجمع التسليح حسب القطر؛ تحقّق من درجته. تُستبعد المقاطع المائلة القطع أو المجهولة الخامة.','Straight profiles and longitudinal cage bars only. Rebar grouped by diameter, verify grade. Miters and ungraded profiles excluded.','פרופילים ישרים ומוטות אורך בלבד. זיון לפי קוטר, יש לבדוק דרגה. ללא חיתוכים אלכסוניים או פרופילים ללא דרגה.'))
 const label=el('label',box)
 const exclude=el('input',label);exclude.type='checkbox';exclude.id='excludePending';exclude.style.width='auto'
 label.append(t('استبعاد القطع ذات الملاحظات المفتوحة','Exclude parts with pending findings','החרגת חלקים עם הערות פתוחות'))
 const out=el('div',box);out.id='stockPreview'
 function draw(){
  out.replaceChildren()
  let plan
  try{
   if(!length.checkValidity()||!kerf.checkValidity())throw Error()
   plan=stockPlan(rows,schedule,+length.value,+kerf.value,+phase.value,exclude.checked?holds:undefined)
  }catch{return el('p',out,'0 ≤ Δ < L','warn')}
  const {bins,excluded,count,rest}=plan
  el('p',out,t('قطع / قضبان خام / مستبعد','Pieces / stock bars / excluded','חלקים / מוטות / חריגים')+' · '+[count,bins.length,excluded.length].join(' / ')+' · '+t('المتبقي','Remainder','יתרה')+' '+rest+' mm','result')
  const pending=[...new Set(bins.flatMap(b=>b.parts.map(p=>p[0])).filter(id=>holds.has(id)))]
  if(pending.length)el('p',out,t('قطع في الخطة تحتاج مراجعة','Parts in plan needing review','חלקים בתוכנית לבדיקה')+' · '+pending.length+' · '+pending.slice(0,8).join(', '),'warn')
  const head=['#','Profile','Grade','Finish','P × mm','Left mm']
  const lines=bins.map(b=>[b.id,b.section,b.grade,b.finish,b.parts.map(([id,l])=>id+' × '+l).join(' · '),b.left/1000])
  const skip=['P','Profile','mm','Excluded']
  btn(out,'Cut · CSV',()=>csv([['ESTIMATE',stages[+phase.value],'Stock mm',length.value,'Loss per piece mm',kerf.value,'Exclude pending',exclude.checked,'Pending in plan',pending.length],head,...lines,skip,...excluded,...(pending.length?[['Pending part IDs'],...pending.map(id=>[id])]:[])]))
  grid(out,head,lines.slice(0,60))
  if(excluded.length)grid(out,skip,excluded.slice(0,60))
  if(Math.max(lines.length,excluded.length)>60)el('small',out,t('أول 60 سطرًا لكل جدول. الملف كامل.','First 60 per table. Complete CSV.','60 שורות ראשונות לכל טבלה. קובץ מלא.'))
 }
 box.ontoggle=()=>{if(box.open)draw()};bar.oninput=draw;exclude.onchange=draw
}
