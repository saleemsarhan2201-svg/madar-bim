import {jointCoords} from './links.js'
import {mesh} from './space.js'
const mm=v=>+(v*1000).toFixed(4)
const clean=v=>+v.toFixed(6)
export function spanPlan(a,b,{width,height,plate,top,profile}){
 if(!a||!b||a===b||a[0]||b[0]||a[7]||b[7]||a.miter||b.miter||a.pitch||b.pitch)throw Error('columns')
 const dx=b[1]-a[1],dz=b[3]-a[3],span=Math.hypot(dx,dz)
 if(!span)throw Error('axis')
 const angle=-Math.atan2(dz,dx)*180/Math.PI
 function extent(p){
  const rel=(angle-(p.angle||0))/90
  if(Math.abs(rel-Math.round(rel))>1e-8)throw Error('axis')
  const along=Math.abs(Math.round(rel))%2
  return [p[along?6:4],p[along?4:6]]
 }
 const [left,w1]=extent(a),[right,w2]=extent(b)
 if(![width,height,plate,top].every(Number.isFinite)||Math.min(width,height,plate)<=0||width>Math.min(w1,w2)+1e-9||top>Math.min(a[2]+a[5],b[2]+b[5])+1e-9||top-height<Math.max(a[2],b[2])-1e-9)throw Error('fit')
 const start=left/2+plate,end=span-right/2-plate,L=end-start
 if(L<.001)throw Error('fit')
 const mid=(start+end)/2
 const beam=Object.assign([1,a[1]+dx*mid/span,top-height,a[3]+dz*mid/span,L,height,width],{angle,stage:0})
 if(profile)beam.push(profile)
 return {a:a.mark,b:b.mark,span,left,right,width,height,plate,top,L,angle,beam}
}
export function createBay(rows,plan,jointRow){
 const {beam,width,height,plate}=plan
 const mark=Math.max(...rows.map(r=>r.mark||0))+1,group=Math.max(...rows.map(r=>r.group||0))+1
 if(mark+2>=1e9||group>=1e9)throw Error('limit')
 for(const r of rows){
  if(r[0]!==1&&r[0]!==2)continue
  const diff=(r.angle||0)-(r[0]===2?90:0)-beam.angle
  if(Math.abs(Math.sin(diff*Math.PI/180))<1e-7&&Math.hypot(r[1]-beam[1],r[2]+r[5]/2-beam[2]-height/2,r[3]-beam[3])<1e-6)throw Error('duplicate')
 }
 const host=Object.assign(beam.slice(),beam,{mark,group})
 return [host,...[-1,1].map((end,i)=>{
  const a=[0,0,0,mm(width),mm(height),mm(plate),2,2,80,80,16,60,120,6,1]
  jointCoords(4,a,host,end)
  return Object.assign(jointRow(4,a),{fitBeam:true,mark:mark+i+1,group,angle:host.angle,host:mark,end,stage:0})
 })]
}
export function drawBay(p,title){
 const {span,left,right,L,width,height,plate,a,b}=p
 const k=630/(span+(left+right)/2),x=45+left*k,y=x+(L+2*plate)*k
 const block=(u,v,w,h,c)=>'<rect x="'+u+'" y="'+v+'" width="'+w+'" height="'+h+'" fill="'+c+'" stroke="#14364c"/>'
 const text=(x,y,v)=>'<text x="'+x+'" y="'+y+'" text-anchor="middle">'+v+'</text>'
 const dim=(x,y,w,v)=>'<path d="M'+x+' '+y+'h'+w+'m0 -7v14m-'+w+' 0v-14" stroke="#165b70" fill="none"/>'+text(x+w/2,y-10,v)
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 310" direction="ltr" style="width:100%;background:white;border-radius:10px;font:17px Arial;fill:#12364c">'+
 text(360,26,title+' · mm')+block(45,96,left*k,135,'#a7bdc8')+block(y,96,right*k,135,'#a7bdc8')+
 block(x+plate*k,128,L*k,62,'#38c5b3')+block(x,128,plate*k,62,'#ff9351')+block(y-plate*k,128,plate*k,62,'#ff9351')+
 dim(x+plate*k,90,L*k,'L '+mm(L))+dim(45+left*k/2,270,span*k,mm(span))+
 text(90,116,'P'+a)+text(630,116,'P'+b)+text(360,165,mm(width)+' × '+mm(height))+text(360,220,'2 × PL '+mm(width)+' × '+mm(height)+' × '+mm(plate))+'</svg>'
}
function drawingDXF(plan,exportDXF){
 const lines=[]
 function box(layer,x,y,w,h){
  const points=[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
  points.forEach((p,i)=>lines.push([layer,...p,...points[(i+1)%4]]))
 }
 const H=mm(plan.height),L=mm(plan.L),T=mm(plan.plate)
 box(1,T,0,L,H);box(4,0,0,T,H);box(4,T+L,0,T,H)
 box(4,0,H+100,mm(plan.width),H)
 return exportDXF(lines,[],true)
}
export function bayUI({rows,body,el,t,line,field,pick,btn,note,apply,valid,profiles,jointRow,localAI,download,zip,exportDXF}){
 const columns=rows.filter(r=>r[0]===0&&!r[7]&&!r.miter&&!r.pitch)
 note(t('اختر عمودين مستطيلين مصمتين بوجهين متوازيين ومتعامدين مع محور الكمرة. الصفيحتان تتبعان أبعاد الكمرة بلا براغٍ أو لحام.','Select solid rectangular columns with parallel faces normal to the beam. Plates follow beam dimensions, without bolts or welds.','בחרו שני עמודים מלבניים מלאים בעלי פאות מקבילות וניצבות לקורה. הפלטות מתאימות למידות הקורה ללא ברגים או ריתוכים.'))
 if(columns.length<2)return note(t('أضف عمودين مصمتين أولاً','Add two solid columns first','הוסיפו שני עמודים מלאים תחילה'),'warn')
 const title=t('مخطط مراجعة غير مقيّس','Review sketch · NTS','סקיצה לבדיקה ללא קנה מידה')
 const form=el('form',body,'','fields');form.id='bayForm'
 const options=columns.map(c=>'P'+c.mark+' · X '+clean(c[1])+' · Z '+clean(c[3]))
 const select=label=>pick(el('label',form,label),options)
 const from=select(t('البداية','Start','התחלה')),to=select(t('النهاية','End','סיום'))
 to.value=1
 const section=pick(el('label',form,t('المقطع','Section','חתך')),[t('مستطيل','Rectangle','מלבן'),...Object.keys(profiles)])
 const width=field(form,t('العرض','Width','רוחב')+' mm',150,1,5000)
 const height=field(form,t('الارتفاع','Height','גובה')+' mm',300,1,5000)
 const plate=field(form,t('السماكة','Thickness','עובי')+' mm',12,1,5000)
 const top=field(form,t('منسوب أعلى الكمرة','Beam top','מפלס עליון')+' m',0,-500,500)
 const setTop=()=>{top.value=clean(Math.min(...[from,to].map(e=>{const p=columns[e.value];return p[2]+p[5]})))}
 setTop()
 const controls=line(body)
 const msg=el('p',body,'','result'),sketch=el('div',body),info=el('p',body)
 const details=el('details',body);el('summary',details,t('مساعد اختيار الأعمدة','Column selection assistant','עוזר לבחירת עמודים'))
 const prompt=el('input',details);prompt.placeholder=t('اربط P1 مع P2','Connect P1 to P2','חבר P1 עם P2')
 const response=el('p',details)
 const review=el('input',body);review.placeholder=t('ملاحظة للمراجع','Review note','הערה לבדיקה');review.maxLength=200
 const warnings={
  columns:t('اختر عمودين مختلفين','Select distinct columns','בחרו שני עמודים שונים'),
  axis:t('محور الكمرة غير عمودي على الوجهين','Beam not normal to both faces','הקורה אינה ניצבת לשתי הפאות'),
  fit:t('راجع البحر ومنسوب الكمرة وعرض الوجه','Check span, elevation and face width','בדקו מפתח, מפלס ורוחב הפנים'),
  duplicate:t('توجد كمرة على المحور نفسه في هذا المركز','A beam already occupies this center and axis','קורה קיימת במרכז ובציר זה'),
  limit:t('راجع القياسات وحدود المشروع','Check dimensions and project limits','בדקו מידות ומגבלות המודל')}
 let plan,added
 const accept=btn(controls,t('إضافة وتجميع','Add assembly','הוספת מכלול'),()=>{if(plan)apply(rows.concat(added))},true);accept.id='bayApply'
 const pack=btn(controls,'SVG + DXF + CSV · ZIP',()=>{
  if(!plan)return
  const {beam,L,height,width,plate,top,angle}=plan
  const csv='from,to,profile,length_mm,width_mm,height_mm,plate_mm,plates,top_m,angle_deg\n'+[plan.a,plan.b,beam[7]||'RECT',mm(L),mm(width),mm(height),mm(plate),2,top,angle].join(',')
  download('zip',zip([['review.svg',drawBay(plan,title)],['elevation-mm.dxf',drawingDXF(plan,exportDXF)],['schedule.csv',csv],['review.json',JSON.stringify({status:'NOT FOR FABRICATION',note:review.value,plan,columns:[columns[from.value],columns[to.value]].map(r=>({mark:r.mark,angle:r.angle||0,geometry:r.slice()}))})]]))
 });pack.id='bayPack'
 function update(){
  plan=null;sketch.replaceChildren();info.textContent='';accept.disabled=pack.disabled=true
  try{
   const name=section.selectedIndex?section.selectedOptions[0].text:null
   width.disabled=height.disabled=!!name
   if(name){height.value=profiles[name][0];width.value=profiles[name][1]}
   if(!form.checkValidity())throw Error('limit')
   const p=spanPlan(columns[from.value],columns[to.value],{profile:name,width:+width.value/1000,height:+height.value/1000,plate:+plate.value/1000,top:+top.value})
   const a=createBay(rows,p,jointRow)
   if(!valid(rows.concat(a)))throw Error('limit')
   sketch.innerHTML=drawBay(p,title)
   msg.textContent='L = '+mm(p.L)+' mm · '+clean(p.angle)+'°'
   info.textContent=t('الوصلات تتبع الكمرة فقط. الفاصل بين محاور التحليل يحتاج مراجعة مستقلة.','Plates follow the beam only. Review analytical axis offsets separately.','הפלטות עוקבות רק אחרי הקורה. בדקו בנפרד היסטי צירים במודל החישוב.')
   plan=p;added=a;accept.disabled=pack.disabled=false
  }catch(e){msg.textContent=warnings[e.message]||warnings.limit}
 }
 form.onsubmit=e=>e.preventDefault()
 form.oninput=e=>{if(e.target===from||e.target===to)setTop();update()}
 btn(controls,t('فحص اتصال الإطار','Frame connectivity','בדיקת חיבוריות'),()=>{
  if(!plan)return
  try{
   const m=mesh(rows.concat(added),profiles,0),b=m.bars.find(r=>r.p.mark===added[0].mark)
   info.textContent+=m.free.includes(b.i+1)||m.free.includes(b.j+1)?t(' لا يوجد مسار عقدي للمساند.',' No nodal path to supports.',' אין מסלול צמתים לתמיכות.'):t(' يوجد مسار عقدي فقط.',' Nodal path only.',' קיים מסלול צמתים בלבד.')
  }catch(e){info.textContent=e.message}
 }).id='bayCheck'
 btn(details,t('اقتراح محلي','Local suggestion','הצעה מקומית'),async e=>{
  const b=e.currentTarget,text=prompt.value.trim()
  if(!text)return
  b.disabled=true
  try{
   let ids=text.toUpperCase().match(/P\d+/g),ai=false
   if(!ids?.length){
    const answer=await localAI('Extract two explicit column IDs from this text. Reply only Pnumber Pnumber or NONE. Do not infer missing numbers. Text: '+text)
    if(!/^P\d+ P\d+$/.test(answer))throw Error()
    ids=answer.split(' ');ai=true
    if(ids.some(id=>!text.match(/\d+/g)?.includes(id.slice(1))))throw Error()
   }
   if(text!==prompt.value.trim())return
   const indices=ids.map(id=>columns.findIndex(p=>'P'+p.mark===id))
   if(indices.length!==2||indices.includes(-1)||indices[0]===indices[1])throw Error()
   from.value=indices[0];to.value=indices[1];setTop();update()
   response.textContent=(ai?'AI · ':'')+ids.join(' → ')+' · '+t('معاينة فقط','Preview only','תצוגה בלבד')
  }catch{response.textContent=t('اكتب معرّفين مثل P1 وP2','Enter two IDs like P1 and P2','הזינו שני מזהים כמו P1 ו־P2')}
  finally{b.disabled=false}
 }).id='baySuggest'
 update()
}
