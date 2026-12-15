// Separate CQC peaks for two orthogonal excitation cases. No directional combination.
export function driftPanel({out,el,t,btn,csv,format,comparison,result}){
 const title=el('strong',out,t('انجراف الطوابق في الاتجاهين','Floor drift by direction','סחיפה בשני הכיוונים'))
 title.style.display='block'
 const controls=el('div',out,'','line')
 const limit=el('input',el('label',controls,t('حدّ المراجعة %','Review threshold %','סף לבדיקה %')))
 Object.assign(limit,{type:'number',min:0,step:'any'})
 limit.style.width='105px';limit.id='driftLimit'
 const kpi=el('p',out),cv=el('canvas',out)
 cv.width=900;cv.height=480;cv.style.cssText='width:100%;height:auto;border-radius:8px;cursor:crosshair;touch-action:pan-y'
 const ctx=cv.getContext('2d')
 const pick=el('input',out);pick.type='range';pick.dir='ltr';pick.min=1;pick.max=comparison.length;pick.step=1;pick.value=1
 pick.setAttribute('aria-label',t('رقم المستوى','Level index','מספר מפלס'))
 const current=el('p',out);current.dir='ltr'
 const peak=Math.max(...comparison.map(r=>Math.max(r[3],r[4])))
 const worst=comparison.findIndex(r=>Math.max(r[3],r[4])===peak)
 pick.value=worst+1
 const fmt=x=>+x.toPrecision(5)
 function getLimit(){return limit.value!==''&&limit.checkValidity()?+limit.value:null}
 const flag=(r,L)=>L===null?'—':r[3]>L?r[4]>L?'X + Z':'X':r[4]>L?'Z':'—'
 function draw(){
  const threshold=getLimit(),k=+pick.value-1,r=comparison[k]
  const count=comparison.filter(p=>flag(p,threshold)!=='—').length
  const max=Math.max(peak,threshold||0,1e-12)*1.08,top=comparison.at(-1)[0]
  const X=v=>105+750*v/max,Y=h=>410-335*h/top
  kpi.textContent=t('أعلى انجراف','Peak drift','סחיפה מרבית')+' · '+fmt(peak)+'% @ '+comparison[worst][0]+' m'+(threshold===null?'':' · '+t('مستويات تتجاوز الحد','Levels above threshold','מפלסים מעל הסף')+' '+count+' / '+comparison.length)
  kpi.className=count?'warn':'result'
  current.textContent='H '+r[0]+' m   ·   X '+fmt(r[3])+'%   ·   Z '+fmt(r[4])+'%'
  ctx.fillStyle='#fff';ctx.fillRect(0,0,900,480)
  ctx.direction='ltr';ctx.font='24px sans-serif';ctx.textAlign='right'
  for(let i=0;i<=4;i++){
   const h=top*i/4
   ctx.fillStyle='#627688';ctx.fillText(+h.toFixed(2)+'',93,Y(h)+8)
   ctx.fillStyle='#d7e3e9';ctx.fillRect(105,Y(h),750,2)
  }
  ctx.fillStyle='#19364a';ctx.fillText('H m',96,42)
  ctx.textAlign='center'
  for(let i=0;i<=3;i++)ctx.fillText((peak||threshold?+(max*i/3).toPrecision(3):0)+'%',X(max*i/3),452)
  ctx.fillStyle='#a0bbca';ctx.fillRect(105,Y(r[0])-1,750,3)
  if(threshold!==null){
   ctx.strokeStyle='#c41b34';ctx.setLineDash([9,7]);ctx.lineWidth=4
   ctx.beginPath();ctx.moveTo(X(threshold),62);ctx.lineTo(X(threshold),413);ctx.stroke();ctx.setLineDash([])
  }
  for(const [i,color,label] of [[3,'#06796c','X'],[4,'#7651bf','Z']]){
   ctx.fillStyle=color;ctx.fillText(label+'  '+fmt(r[i])+'%',i===3?310:640,41)
   ctx.strokeStyle=color;ctx.lineWidth=5;ctx.beginPath()
   ctx.beginPath()
   comparison.forEach((p,j)=>{ctx.moveTo(105,Y(p[0])+(i===3?-4:4));ctx.lineTo(X(p[i]),Y(p[0])+(i===3?-4:4))})
   ctx.stroke()
   ctx.beginPath();ctx.arc(X(r[i]),Y(r[0])+(i===3?-4:4),8,0,2*Math.PI);ctx.fill()
  }
 }
 cv.onclick=e=>{
  const b=cv.getBoundingClientRect(),h=(410-480*(e.clientY-b.top)/b.height)*comparison.at(-1)[0]/335
  pick.value=1+comparison.reduce((best,r,i)=>Math.abs(r[0]-h)<Math.abs(comparison[best][0]-h)?i:best,0)
  draw()
 }
 limit.oninput=pick.oninput=draw;draw()
 btn(controls,'XZ · CSV',()=>{
  if(!limit.reportValidity())return
  const L=getLimit()
  csv(format([['SEPARATE PEAKS · PRELIMINARY'],['Vx kN','Vz kN','Review %'],[result.x.base,result.z.base,L??''],['H m','X mm','Z mm','X drift %','Z drift %','Above threshold'],...comparison.map(r=>[...r,flag(r,L)])]))
 })
}
