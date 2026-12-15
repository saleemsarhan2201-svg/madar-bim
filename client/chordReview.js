// Relative translations have already been combined by CQC at each member.
// They are not differences between absolute nodal peaks.
export function chordRows(x,z){
 if(x.length!==z.length)throw Error('Column count')
 return x.map(([lo,hi,h,dx,rx],i)=>{
  const [a,b,H,dz,rz]=z[i]
  if(a!==lo||b!==hi||H!==h||!(h>0)||![dx,dz,rx,rz].every(v=>Number.isFinite(v)&&v>=0))throw Error('Column response')
  return [lo,hi,h,dx,dz,rx,rz,Math.max(rx,rz),rx===rz?'X/Z':rx>rz?'X':'Z']
 }).sort((a,b)=>b[7]-a[7])
}

// EN 1998-1:2004 §4.4.3.2. Screening on mean floor translations, per axis.
// The user supplies displacement and reduction factors for the chosen spectra.
export function floorLimits(comparison,limit,qx,qz,nu){
 if(![.5,.75,1].includes(limit)||![qx,qz,nu].every(x=>Number.isFinite(x)&&x>0)||nu>1)throw Error('qd / ν')
 return comparison.map(([h,,,x,z])=>{
  const X=x*qx*nu,Z=z*qz*nu
  if(![X,Z].every(v=>Number.isFinite(v)&&v>=0))throw Error('Drift')
  return [h,x,z,X,Z,limit,Math.max(X,Z)/limit,X>limit?Z>limit?'X + Z':'X':Z>limit?'Z':'—']
 })
}

export function chordReview({out,x,z,t,el,btn,block,csv,report,comparison}){
 const rows=chordRows(x.local,z.local)
 const title=t('الحركة النسبية لطرفي العمود','Column end displacement differences','הפרשי העתק בקצות העמוד')
 const header=['Lower #','Upper #','H m','ΔX mm','ΔZ mm','X %','Z %','Max %','Axis']
 if(rows.length){
  const panel=el('details',out)
  panel.id='columnReview'
  const top=rows[0]
  el('summary',panel,title+' · '+rows.length)
  el('p',panel,t('الأعمدة الرأسية فقط. النسبة محسوبة على طول العمود، وقد يمتد عبر أكثر من طابق. الاتجاهان منفصلان.','Vertical members only. Ratios use the entire member height, which may span multiple storeys. Axes are independent.','עמודים אנכיים בלבד. היחס לפי גובה העמוד המלא, שעשוי לכלול מספר קומות. הצירים נפרדים.'))
  const fmt=v=>Number(v.toPrecision(5))
  el('p',panel,t('أعلى نسبة','Highest ratio','יחס מרבי')+' · '+fmt(top[7])+'% · '+top[8]+' · #'+top[0]+' ↔ #'+top[1],'result')
  columnPlan({el,t,panel,rows,nodes:x.nodes,fmt})
  const controls=el('div',panel,'','line')
  const id=el('input',el('label',controls,t('رقم إحدى العقدتين','Either node number','מספר אחד הצמתים')))
  Object.assign(id,{type:'number',min:1,max:x.nodes.length,step:1,id:'columnNode'})
  id.style.width='100px'
  const limit=el('input',el('label',controls,t('حد اختياري %','Optional limit %','סף אופציונלי %')))
  Object.assign(limit,{type:'number',min:0,step:'any',id:'columnLimit'})
  limit.style.width='100px'
  const detail=el('div',panel)
  function filter(){
   if(!id.checkValidity()||!limit.checkValidity())return []
   return rows.filter(r=>(!id.value||r[0]===+id.value||r[1]===+id.value)&&(!limit.value||r[7]>+limit.value))
  }
  function render(){
   detail.replaceChildren()
   const selected=filter()
   if(!selected.length){el('p',detail,t('لا توجد نتائج مطابقة','No matching results','אין תוצאות תואמות'));return}
   const r=selected[0]
   el('p',detail,'#'+r[0]+' ↔ #'+r[1]+' · X '+fmt(r[3])+' mm · Z '+fmt(r[4])+' mm').dir='ltr'
   block(detail,title,header,selected)
  }
  id.oninput=limit.oninput=render
  btn(controls,'Columns · CSV',()=>{
   const selected=filter()
   if(!selected.length){render();return}
   csv([['CQC · VERTICAL MEMBERS · RAW'],['Node','Above %'],[id.value,limit.value],header,...selected])
  })
  render()
  report.push(['CQC · VERTICAL MEMBERS · RAW'],header,...rows)
 }else el('p',out,t('لا توجد أعمدة رأسية لمراجعة طرفيها.','No vertical members to review.','אין עמודים אנכיים לבדיקה.'))
 const box=el('details',out)
 box.id='ec8Review'
 el('summary',box,'EN 1998-1:2004 §4.4.3.2 · '+t('مراجعة انجراف الطوابق','Storey drift review','בדיקת סחיפת קומות'))
 el('p',box,t('فحص أولي لمتوسطات الطوابق حسب كل اتجاه. تحقّق من نوع الطيف والملحق الوطني. لا تكرر عوامل مطبقة مسبقًا. لا يشمل الالتواء العرضي أو تجميع الاتجاهات.','Preliminary floor-average check per axis. Verify spectrum type and National Annex. Do not reapply factors already included. Accidental torsion and directional combinations excluded.','בדיקה ראשונית של ממוצעי הקומות לכל ציר. בדקו את סוג הספקטרום והנספח הלאומי. אין להחיל מקדמים פעמיים. ללא פיתול מקרי או שילוב כיוונים.'),'warn')
 const kind=el('select',box);kind.id='driftCategory'
 const labels=[t('العناصر غير الإنشائية','Nonstructural elements','רכיבים לא מבניים'),t('هشّة ومثبتة بالمنشأ','Brittle and attached','פריכים ומחוברים'),t('مطيلة','Ductile','משיכים'),t('معزولة عن التشوّه أو غير موجودة','Non-interfering or absent','ללא הפרעה לעיוות או ללא רכיבים')]
 ;['','0.5','0.75','1'].forEach((v,i)=>kind.add(new Option(labels[i]+(v?' · '+v+'%':''),v)))
 const inputs=el('div',box,'','fields')
 const factors=['qd X','qd Z','ν'].map((label,i)=>{
  const field=el('input',el('label',inputs,label))
  Object.assign(field,{type:'number',min:0,step:'any',required:true,id:['qdX','qdZ','driftNu'][i]})
  if(i===2)field.max=1
  return field
 })
 const result=el('div',box)
 const head=['H m','Raw X %','Raw Z %','ν qdX X %','ν qdZ Z %','Limit %','Max ratio','Exceeded']
 function refresh(){
  result.replaceChildren()
  let levels
  const values=factors.map(e=>+e.value)
  try{levels=floorLimits(comparison,+kind.value,...values)}
  catch{el('p',result,t('اختر الفئة وأدخل عوامل موجبة، ν ≤ 1.','Select a category and positive factors, ν ≤ 1.','בחרו קטגוריה ומקדמים חיוביים, ν ≤ 1.'));return}
  const worst=levels.reduce((a,b)=>a[6]>=b[6]?a:b)
  const count=levels.filter(r=>r[7]!=='—').length
  el('p',result,t('طوابق تتجاوز الحد','Levels above limit','קומות מעל הסף')+' · '+count+' / '+levels.length+' · η '+Number(worst[6].toPrecision(5))+' @ '+worst[0]+' m',count?'warn':'result')
  block(result,'ν · qd · Δ / H',head,levels)
  btn(result,'EC8 · CSV',()=>csv([['EN 1998-1:2004 4.4.3.2 · PRELIMINARY · SEPARATE AXES'],['Category','qd X','qd Z','ν'],[labels[kind.selectedIndex],...values],head,...levels]))
 }
 kind.onchange=refresh
 for(const field of factors)field.oninput=refresh
 refresh()
}

// X–Z plan, grouped by actual upper node elevation. No interpolation
// between supports. The colour scale is fixed across all elevations.
function columnPlan({el,t,panel,rows,nodes,fmt}){
 const box=el('div',panel)
 const select=el('select',el('label',box,t('منسوب الطرف العلوي','Upper end elevation','מפלס הקצה העליון')))
 select.id='columnLevel'
 const groups=new Map()
 const positions=rows.map(row=>{
  const [,x,y,z]=nodes[row[1]-1]
  const key=y.toFixed(6),point={x,z,row}
  if(!groups.has(key))groups.set(key,[])
  groups.get(key).push(point)
  return point
 })
 for(const y of [...groups.keys()].sort((a,b)=>+a-+b))select.add(new Option('Y = '+Number(y)+' m · '+groups.get(y).length,y))
 select.value=nodes[rows[0][1]-1][2].toFixed(6)
 const minX=Math.min(...positions.map(p=>p.x)),maxX=Math.max(...positions.map(p=>p.x))
 const minZ=Math.min(...positions.map(p=>p.z)),maxZ=Math.max(...positions.map(p=>p.z))
 const scale=Math.min(660/(maxX-minX||1e-9),310/(maxZ-minZ||1e-9))
 const X=v=>420+(v-(minX+maxX)/2)*scale
 const Z=v=>208-(v-(minZ+maxZ)/2)*scale
 const peak=rows[0][7]
 const cv=el('canvas',box)
 cv.id='columnPlan';cv.width=840;cv.height=480
 cv.style.cssText='width:100%;height:auto;touch-action:pan-y;cursor:pointer'
 const ctx=cv.getContext('2d')
 const detail=el('p',box);detail.dir='ltr';detail.id='columnSelection'
 el('p',box,t('اضغط على عمود لعرض قيمه. اللون يعبّر عن النسبة مقارنة بأعلى قيمة في النموذج، ولا يحكم على سلامة العمود.','Tap a column for details. Colour is relative to the model maximum and does not indicate structural safety.','לחצו על עמוד לפרטים. הצבע יחסי לערך המרבי במודל ואינו קובע בטיחות.'))
 function draw(point){
  const list=groups.get(select.value)
  ctx.fillStyle='#f6f9fc';ctx.fillRect(0,0,840,480)
  ctx.font='30px Arial';ctx.direction='ltr';ctx.textAlign='center'
  ctx.fillStyle='#3a5064';ctx.fillText('Z ↑',40,31);ctx.fillText('X →',795,405)
  const grid=(values,alongX)=>{
   let prev=-Infinity
   for(const value of [...new Set(values)].sort((a,b)=>a-b)){
    const p=alongX?X(value):Z(value)
    if(Math.abs(p-prev)<(alongX?96:42))continue
    prev=p
    ctx.fillStyle='#d3dee7';ctx.fillRect(alongX?p:75,alongX?40:p,alongX?2:690,alongX?336:2)
    ctx.fillStyle='#526a7d';ctx.fillText(fmt(value),alongX?p:38,alongX?414:p+10,alongX?80:68)
   }
  }
  grid(list.map(p=>p.x),true);grid(list.map(p=>p.z),false)
  const radius=Math.max(5,Math.min(16,95/Math.sqrt(list.length)))
  for(const p of list){
   const u=X(p.x),v=Z(p.z)
   const ratio=peak?p.row[7]/peak:0
   ctx.beginPath();ctx.arc(u,v,radius,0,Math.PI*2)
   ctx.fillStyle='hsl('+(185-180*ratio)+' 72% 40%)';ctx.fill()
  }
  const u=X(point.x),v=Z(point.z)
  ctx.beginPath();ctx.arc(u,v,radius+6,0,Math.PI*2)
  ctx.lineWidth=4;ctx.strokeStyle='#142e47';ctx.stroke()
  for(let i=0;i<=100;i++){
   ctx.fillStyle='hsl('+(185-1.8*i)+' 72% 40%)';ctx.fillRect(190+4*i,445,5,14)
  }
  ctx.fillStyle='#142e47';ctx.fillText('0%',135,462)
  ctx.fillText(fmt(peak)+'%',701,462,189)
  const r=point.row
  detail.textContent='#'+r[0]+' ↔ #'+r[1]+' · X '+fmt(r[3])+' mm ('+fmt(r[5])+'%) · Z '+fmt(r[4])+' mm ('+fmt(r[6])+'%)'
 }
 select.onchange=()=>draw(groups.get(select.value)[0])
 cv.onclick=e=>{
  const b=cv.getBoundingClientRect(),u=(e.clientX-b.left)*840/b.width,v=(e.clientY-b.top)*480/b.height
  const distance=p=>Math.hypot(X(p.x)-u,Z(p.z)-v)
  const p=groups.get(select.value).reduce((a,c)=>distance(a)<=distance(c)?a:c)
  if(distance(p)<45)draw(p)
 }
 select.onchange()
}
