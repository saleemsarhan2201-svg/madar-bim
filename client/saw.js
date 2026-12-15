import {miterEdges} from './sections.js'
const round=x=>+x.toFixed(4)
export function corners(p,x){
 return [-.5,.5].flatMap(side=>{
  const [a,b,c,d]=miterEdges(p,side)
  return [[d,c],[a,b]].map(([start,end],j)=>[side<0?'W−':'W+',j?'D+':'D−',round(x+1000*start),round(x+1000*end),round((end-start)*1000)])
 })
}
export function sawReview({inspection,stock,rejected,project,panel,t,button,downloadTable,download,W,margin,kerf}){
 panel.replaceChildren()
 const append=(tag,text='',parent=panel)=>{const node=document.createElement(tag);node.textContent=text;parent.append(node);return node}
 const lookup=new Map(project.map(p=>['P'+p.mark,p]))
 const parts=stock.flatMap((bin,i)=>bin.parts.map((part,j)=>({part,p:lookup.get(part.id),bin,i,j})))
 append('h3',t('بطاقة قص وفحص الأطوال','Cut and length inspection','כרטיס חיתוך ובדיקת אורך'))
 append('p',t('إحداثيات من بداية الخام بالملليمتر عند أركان الغلاف المستطيل للمقطع. W للعرض وD للعمق المحلي. الزوايا في النموذج وليست إعدادات منشار. راجع سماحية القطع المائل. صدّر القياسات قبل الإغلاق.','Distances from stock origin in mm at bounding rectangle corners. W local width, D local depth. Model angles are not saw settings. Review miter allowances. Export measurements before closing.','מידות מתחילת המוט במ״מ בפינות המלבן החוסם. W רוחב, D עומק מקומי. זוויות מודל אינן כיווני מסור. בדקו פחת בחיתוך אלכסוני. ייצאו מדידות לפני סגירה.'))
 const line=append('section'),pick=append('select','',line)
 parts.forEach(({part,i,j},n)=>pick.add(new Option('#'+(i+1)+' / '+(j+1)+' · '+part.id,n)))
 const tol=append('input','',append('label',t('السماحية','Tolerance','סבולת')+' ± mm ',line))
 tol.type='number';tol.min=0;tol.step='any';tol.required=true;tol.style.width='95px'
 const info=append('p'),wrap=append('div');wrap.style.overflow='auto'
 const measured=inspection
 const key=(n,k)=>parts[n].part.id+':'+k
 tol.value=inspection.get('tol')??''
 const summary=append('p')
 function counts(){
  let entered=0,failed=0
  parts.forEach(({p,part},i)=>{
   if(![0,1,2,3].some(k=>measured.has(key(i,k))))return
   corners(p,part.x).forEach((r,k)=>{
    if(measured.has(key(i,k)))entered++
    if(check(i,k,r[4])[2]==='OUT')failed++
   })
  })
  summary.textContent=t('قياسات مسجّلة','Measured','נמדדו')+' '+entered+' / '+parts.length*4+' · '+t('خارج السماحية','Outside tolerance','מחוץ לסבולת')+' '+(tol.checkValidity()?failed:'—')
 }

 const angles=p=>[0,1,2,3].map(i=>p.miter?.[i]||0)
 function check(n,k,target){
  const v=measured.get(key(n,k))
  if(v==null)return ['','','OPEN']
  const diff=round(v-target)
  return [v,diff,!tol.checkValidity()?'SET ±':Math.abs(diff)<=tol.valueAsNumber?'IN':'OUT']
 }
 function draw(){
  const n=+pick.value,{p,part,bin}=parts[n]
  info.textContent=part.section+' · '+part.length+' mm · D° / W° = '+angles(p).join(' / ')+' · '+t('باقي الخام','Remnant','שארית')+' '+round(bin.left)+' mm'
  wrap.replaceChildren()
  const grid=append('table','',wrap);grid.dir='ltr'
  const head=grid.insertRow()
  for(const h of ['W','D','X₁','X₂','L',t('المقاس','Actual','נמדד'),'Δ','±'])head.insertCell().textContent=h
  corners(p,part.x).forEach((row,k)=>{
   const tr=grid.insertRow()
   row.forEach(v=>tr.insertCell().textContent=v)
   const input=append('input','',tr.insertCell());input.type='number';input.step='any';input.min=0;input.style.width='95px';input.value=measured.get(key(n,k))??''
   const delta=tr.insertCell(),state=tr.insertCell()
   function update(){
    if(input.value&&input.checkValidity())measured.set(key(n,k),input.valueAsNumber);else measured.delete(key(n,k))
    const [,d,s]=check(n,k,row[4]);delta.textContent=d;state.textContent=s;state.style.color=s==='OUT'?'#b22024':s==='IN'?'#067055':'#546b78'
   }
   input.oninput=()=>{update();counts()};update()
  })
  counts()
 }
 pick.onchange=draw
 tol.oninput=()=>{inspection.set('tol',tol.value);draw()}
 button(line,'CSV',()=>{
  const rows=[['Stock','Sequence','Part','Assembly','Section','Stock mm','Margin','Kerf','D start deg','D end deg','W start deg','W end deg','W side','D side','Stock X1','Stock X2','L mm','Tolerance','Measured','Delta','Review']]
  parts.forEach(({p,part,i,j},n)=>corners(p,part.x).forEach((r,k)=>rows.push([i+1,j+1,part.id,part.group,part.section,W,margin,kerf,...angles(p),...r,tol.checkValidity()?tol.valueAsNumber:'',...check(n,k,r[4])])))
  rejected.forEach(p=>rows.push(['','',p.id,p.group,p.section,...Array(15).fill(''),'UNPLACED']))
  downloadTable(rows,download)
 })
 draw();panel.scrollIntoView({block:'nearest'})
}
