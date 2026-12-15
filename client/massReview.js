// EN 1998-1:2004 §4.3.3.3.1. Report both observations separately.
// Only for full modal lists ordered by descending period.
export function reviewMass(modes){
 let total=0,n90=0,largest=0
 const significant=[]
 if(!modes.length)throw Error('No modes')
 modes.forEach(({T,share},i)=>{
  if(!Number.isFinite(T)||T<=0||!Number.isFinite(share)||share<0||i&&T>modes[i-1].T)throw Error('Modal order / mass')
  total+=share
  if(total>=90&&!n90)n90=i+1
  if(share>5)significant.push(i+1)
  if(share>modes[largest].share)largest=i
 })
 if(Math.abs(total-100)>1e-5)throw Error('Incomplete modal mass')
 return {total,n90,significant,dominant:largest+1}
}

export function massReview({results,report,t,el,btn,out,csv,horizontal,vertical}){
 const all=results.map(r=>reviewMass(r.modes))
 const title='EN 1998-1:2004 · §4.3.3.3.1'
 const rows=all.map(({total,n90,significant,dominant},i)=>['XYZ'[i],results[i].modes.length,total,n90,significant.length,significant.join(' / ')||'—',dominant])
 const header=['Axis','Computed','Total %','First N ≥90%','Count >5%','Modes >5%','Max mass mode']
 report.push([title,'MASS REVIEW ONLY · ALL MODES RETAINED'],header,...rows)
 const box=el('details',out)
 box.open=true
 el('summary',box,t('الكتلة المشاركة حسب النمط','Mass participation by mode','השתתפות מסה לפי אופן'))
 el('p',box,title)
 el('p',box,t('مراجعة الكتلة فقط. الحساب يحتفظ بكل الأنماط. قد تختلف حصة كل نمط عند تساوي الترددات.','Mass review only. All modes retained. Individual shares may vary for repeated frequencies.','בדיקת מסה בלבד. כל האופנים נכללו. בתדרים חוזרים חלקו של כל אופן עשוי להשתנות.'))
 const controls=el('div',box,'','line')
 const axis=el('select',controls)
 axis.id='massAxis'
 axis.setAttribute('aria-label',t('اتجاه الإثارة','Excitation axis','כיוון עירור'))
 for(const a of 'XYZ')axis.add(new Option(a,a))
 const field=el('input',el('label',controls,t('النمط','Mode','אופן')))
 Object.assign(field,{type:'number',min:1,step:1,id:'massMode',required:true})
 field.style.width='90px'
 const stats=el('p',box),links=el('div',box,'','line')
 const chart=el('select',box)
 chart.id='modeChart'
 chart.setAttribute('aria-label',t('نوع الرسم','Chart','תרשים'))
 chart.add(new Option(t('الكتلة التراكمية','Cumulative mass','מסה מצטברת'),'mass'))
 chart.add(new Option(t('طيف التسارع','Acceleration spectrum','ספקטרום תאוצה'),'spectrum'))
 chart.style.width='100%'
 const canvas=el('canvas',box)
 canvas.id='modeCanvas'
 canvas.width=840;canvas.height=410
 canvas.style.cssText='width:100%;height:auto;cursor:crosshair;touch-action:pan-y'
 const ctx=canvas.getContext('2d')
 const range=el('input',box)
 Object.assign(range,{type:'range',min:1,step:1,dir:'ltr'})
 range.style.width='100%'
 range.setAttribute('aria-label',field.parentElement.textContent)
 const summary=el('p',box);summary.dir='ltr';summary.className='result'
 const key=t('تراكمي','Cumulative','מצטבר')
 const fmt=x=>Number(x.toPrecision(6))
 let modes,review
 function plotSpectrum(mode){
  const curve=axis.value==='Y'?vertical:horizontal
  const end=modes[0].T
  const points=curve.filter(([x])=>x<end)
  points.push([end,modes[0].sa])
  const ymax=Math.max(1e-10,...points.map(p=>p[1]))*1.1
  const X=x=>94+700*x/end,Y=y=>333-273*y/ymax
  ctx.fillStyle='#f6f9fc';ctx.fillRect(0,0,840,410)
  ctx.font='23px Arial';ctx.direction='ltr'
  ctx.textAlign='right'
  for(let i=0;i<=4;i++){
   const value=ymax*i/4
   ctx.fillStyle='#435d76';ctx.fillText(+value.toPrecision(3),84,Y(value)+7,79)
   ctx.fillStyle='#dce3eb';ctx.fillRect(94,Y(value),700,2)
  }
  ctx.textAlign='center';ctx.fillStyle='#435d76'
  for(let i=0;i<=4;i++)ctx.fillText(+(end*i/4).toPrecision(3),X(end*i/4),373,132)
  ctx.textAlign='left';ctx.fillText('Sa (g) · '+axis.value,94,36)
  ctx.textAlign='right';ctx.fillText('T (s)',794,405)
  ctx.strokeStyle='#08796b';ctx.lineWidth=5;ctx.beginPath()
  for(const [x,y] of points)ctx.lineTo(X(x),Y(y))
  ctx.stroke()
  ctx.fillStyle='#7745b5'
  for(const id of review.significant){
   const r=modes[id-1]
   ctx.beginPath();ctx.arc(X(r.T),Y(r.sa),6,0,2*Math.PI);ctx.fill()
  }
  if(mode){
   ctx.fillStyle='#142e47';ctx.fillText('#'+field.value+' · '+fmt(mode.T)+' s · '+fmt(mode.sa)+' g',794,36,490)
   ctx.fillRect(X(mode.T)-1,Y(mode.sa),2,333-Y(mode.sa))
   ctx.beginPath();ctx.arc(X(mode.T),Y(mode.sa),10,0,2*Math.PI);ctx.fill()
  }
 }
 function draw(){
  const selected=field.checkValidity()?+field.value-1:-1
  const mode=modes[selected]
  if(mode)range.value=selected+1
  summary.textContent=mode?'#'+(selected+1)+' · '+fmt(mode.T)+' s · '+fmt(1/mode.T)+' Hz · '+fmt(mode.sa)+' g · '+fmt(mode.V)+' kN · '+fmt(mode.share)+'% · Σ '+fmt(mode.percent)+'%':'1 – '+modes.length
  stats.textContent=chart.value==='spectrum'
   ?t('حتى أطول فترة محسوبة. البنفسجي لمساهمة تتجاوز ٥٪. اضغط لاختيار أقرب نمط.','Up to the longest period. Purple indicates over 5% mass. Tap for the nearest mode.','עד המחזור הארוך ביותר. סגול מציין מעל 5% מסה. לחצו לבחירת האופן הקרוב.')
   :t('عدد الأنماط لبلوغ ٩٠٪','Modes to reach 90%','אופנים להגעה ל־90%')+' · '+review.n90+' / '+modes.length+' · '+t('المحور الأفقي لوغاريتمي','Logarithmic mode axis','ציר אופנים לוגריתמי')
  if(chart.value==='spectrum')return plotSpectrum(mode)
  const X=i=>94+700*Math.log(1+i)/Math.log(modes.length)
  const Y=p=>333-2.73*p
  ctx.fillStyle='#f6f9fc';ctx.fillRect(0,0,840,410)
  ctx.font='24px Arial';ctx.direction='ltr';ctx.textAlign='right'
  for(const p of [0,25,50,75,90,100]){
   ctx.fillStyle=p===90?'#ba3535':'#56677a'
   ctx.fillText(p+'%',84,Y(p)+7)
   ctx.fillStyle=p===90?'#e99393':'#dce3eb';ctx.fillRect(94,Y(p),700,2)
  }
  ctx.textAlign='left';ctx.fillStyle='#126658';ctx.fillText(key+' · '+axis.value,95,34)
  ctx.textAlign='right';ctx.fillStyle='#7040ac';ctx.fillText('N₉₀ = '+review.n90,795,34)
  ctx.textAlign='center';ctx.fillStyle='#40536a'
  for(const i of new Set([1,Math.round(Math.sqrt(modes.length)),modes.length]))ctx.fillText('#'+i,X(i-1),382)
  ctx.strokeStyle='#08796b';ctx.lineWidth=4;ctx.beginPath()
  modes.forEach((m,i)=>{if(i)ctx.lineTo(X(i),Y(modes[i-1].percent));ctx.lineTo(X(i),Y(m.percent))})
  ctx.stroke()
  ctx.fillStyle='#7543b3';ctx.fillRect(X(review.n90-1)-1,60,3,273)
  if(mode){
   ctx.fillStyle='#142e47';ctx.fillRect(X(selected)-1,60,2,273)
   ctx.beginPath();ctx.arc(X(selected),Y(mode.percent),9,0,2*Math.PI);ctx.fill()
  }
 }
 function choose(i){field.value=i;draw()}
 function refresh(){
  modes=results[axis.selectedIndex].modes;review=all[axis.selectedIndex]
  field.max=range.max=modes.length
  links.replaceChildren()
  btn(links,'90%',()=>choose(review.n90))
  btn(links,t('أكبر مساهمة','Largest share','תרומה מרבית'),()=>choose(review.dominant))
  const list=el('select',links);list.style.maxWidth='100%'
  list.add(new Option(t('أنماط تتجاوز ٥٪','Modes over 5%','אופנים מעל 5%')+' · '+review.significant.length,''))
  for(const i of review.significant)list.add(new Option('#'+i+' · '+fmt(modes[i-1].share)+'%',i))
  list.onchange=()=>{if(list.value)choose(+list.value);list.selectedIndex=0}
  choose(review.dominant)
 }
 chart.onchange=field.oninput=draw
 range.oninput=()=>choose(+range.value)
 axis.onchange=refresh
 canvas.onclick=e=>{
  const b=canvas.getBoundingClientRect()
  const f=Math.max(0,Math.min(1,((e.clientX-b.left)*840/b.width-94)/700))
  if(chart.value==='spectrum'){
   const period=f*modes[0].T
   choose(1+modes.reduce((best,r,i)=>Math.abs(r.T-period)<Math.abs(modes[best].T-period)?i:best,0))
  }else choose(Math.round(modes.length**f))
 }
 btn(box,'Mass · CSV',()=>csv([[title,'MASS REVIEW ONLY'],header,...rows,['Axis','#','T s','Hz','Sa g','Mass %','Cumulative %','Modal V kN'],...results.flatMap(({modes},a)=>modes.map((r,i)=>['XYZ'[a],i+1,r.T,1/r.T,r.sa,r.share,r.percent,r.V]))]))
 refresh()
}
