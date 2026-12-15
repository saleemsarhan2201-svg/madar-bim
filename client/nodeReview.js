// Axis-specific component peaks. Do not combine these into a displacement vector.
export function peakComponents(results){
 return results.flatMap(({nodes},a)=>[0,1,2].map(d=>{
  const row=nodes.reduce((p,r)=>p[4+d]>=r[4+d]?p:r)
  return ['XYZ'[a],'XYZ'[d],row[0],row[4+d],...row.slice(1,4)]
 }))
}
export function nodeReview({out,el,t,btn,csv,results,report}){
 const peaks=peakComponents(results)
 const header=['Excitation','Component','Node','Peak mm','X m','Y m','Z m']
 report.push(['INDEPENDENT COMPONENT MAXIMA'],header,...peaks)
 const section=el('details',out)
 section.open=true
 el('summary',section,t('مراجعة إزاحات العقد','Nodal displacement review','בדיקת העתקי צמתים'))
 const controls=el('div',section,'','line')
 const field=el('input',el('label',controls,t('رقم العقدة','Node number','מספר צומת')))
 const count=results[0].nodes.length
 Object.assign(field,{type:'number',min:1,max:count,step:1,required:true,id:'reviewNode'})
 field.style.width='90px'
 const order=peaks.slice().sort((a,b)=>b[3]-a[3])
 const select=el('select',section)
 select.style.cssText='width:100%;max-width:100%;direction:ltr'
 select.add(new Option(t('اختر إحدى القمم','Choose a maximum','בחירת שיא'),''))
 const fmt=v=>Number(v.toPrecision(6))
 for(const [a,d,id,v] of order)select.add(new Option(a+' → U'+d+' · #'+id+' · '+fmt(v)+' mm',id))
 el('p',section,t('السهم من اتجاه الإثارة إلى مركّبة الإزاحة. القيم مستقلة بالملليمتر.','Arrow from excitation to component. Independent peaks in mm.','החץ מכיוון העירור לרכיב ההעתק. שיאים נפרדים במ״מ.'))
 const info=el('p',section);info.dir='ltr'
 const table=el('table',section)
 table.dir='ltr';table.style.cssText='width:100%;font-size:12px;text-align:center;font-variant-numeric:tabular-nums'
 const head=['Axis','Ux mm','Uy mm','Uz mm']
 let rows=[]
 function draw(){
  table.replaceChildren();rows=[]
  if(!field.checkValidity()){info.textContent='1 – '+count;return}
  const i=Number(field.value)-1
  const [id,x,y,z]=results[0].nodes[i]
  info.textContent='#'+id+' · X '+fmt(x)+' · Y '+fmt(y)+' · Z '+fmt(z)+' m'
  rows=results.map((r,k)=>['XYZ'[k],...r.nodes[i].slice(4)])
  const maximum=Math.max(...rows.flatMap(r=>r.slice(1)))
  for(const row of [head,...rows]){
   const tr=el('tr',table)
   for(const v of row){
    const cell=el(row===head?'th':'td',tr,typeof v==='number'?String(fmt(v)):v)
    cell.style.padding='5px 1px'
    if(maximum>0&&v===maximum)cell.style.cssText+=';background:#d7f4ec;color:#094b40;font-weight:bold'
   }
  }
 }
 field.oninput=()=>{select.selectedIndex=0;draw()}
 select.onchange=()=>{if(select.value){field.value=select.value;draw()}}
 btn(controls,'Node · CSV',()=>{
  if(!field.reportValidity())return
  draw()
  csv([['CQC · SEPARATE PEAKS'],['Node','X m','Y m','Z m'],results[0].nodes[+field.value-1].slice(0,4),head,...rows])
 })
 select.selectedIndex=1
 select.onchange()
}
