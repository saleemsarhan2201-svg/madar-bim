// Flexural buckling only, EN 1993-1-1:2005 6.3.1, class 1–3.
export function flexural(A,I,Lcr,alpha,E,fy,gamma){
 const critical=Math.PI**2*E*1e6*I/Lcr**2
 const squash=A*fy*1000
 const lambda=Math.sqrt(squash/critical)
 const phi=(1+alpha*(lambda-.2)+lambda**2)/2
 const chi=lambda<=.2?1:Math.min(1,1/(phi+Math.sqrt(phi**2-lambda**2)))
 return [critical,lambda,chi,chi*squash/gamma]
}
export function stabilityUI({form,t,el,line,field,pick,bars}){
 const d=el('details',form)
 el('summary',d,'EN 1993-1-1 §6.3.1 · '+t('الانبعاج الانحنائي','Flexural buckling','קריסה בכפיפה'))
 el('p',d,t('للضغط المحوري المستقل فقط، فئات ١–٣. أدخل معاملات الطول الفعّال ومنحنيات المحورين لمجموعة متجانسة. لا يشمل الالتواء أو الانبعاج الجانبي أو تفاعل الضغط والعزم.','Isolated axial compression, classes 1–3. Specify effective length factors and both curves for a homogeneous group. Excludes torsional and lateral-torsional buckling and beam-column interaction.','לחיצה צירית בנפרד בסיווג 1–3. הגדירו מקדמי אורך ועקומות לשני הצירים לקבוצה אחידה. ללא קריסה בפיתול, קריסה צידית ושילוב כפיפה ולחיצה.'),'warn')
 const enabled=el('input',el('label',d,t('تفعيل الفحص','Enable check','הפעל')));enabled.type='checkbox';enabled.style.width='auto'
 const cfg=el('fieldset',d);cfg.disabled=true;cfg.style.minWidth=0
 enabled.onchange=()=>cfg.disabled=!enabled.checked
 const group=el('input',el('label',cfg,t('أرقام القطع بفواصل أو * للجميع','Comma separated part numbers or * for all','מספרי מוטות בפסיקים או * לכולם')))
 group.placeholder='1,2,3';group.required=true
 const gamma=field(cfg,'γM1','',.1,10)
 const curves=['—','a0','a','b','c','d'],alpha=[null,.13,.21,.34,.49,.76]
 const axes=['y','z'].map(x=>{
  const r=line(cfg),K=field(r,'Lcr,'+x+' / L','',.001,100)
  return {K,curve:pick(r,curves)}
 })
 return ({scope,fy,E,forces,add})=>{
  if(!enabled.checked)return
  if(!fy||scope!=='1'||axes.some(a=>!a.curve.selectedIndex))throw Error('Class 1–3 · fy · y,z')
  const ids=group.value.trim()==='*'?null:new Set(group.value.split(/[,،]/).map(v=>Number(v.trim().replace(/^P/i,''))))
  if(ids&&[...ids].some(id=>!bars.some(b=>b.p.mark===id)))throw Error('P ?')
  const checks=[]
  bars.forEach(({p,L,props},i)=>{
   if(ids&&!ids.has(p.mark))return
   const N=-forces[i][6]
   if(!p[7]&&!/^S[0-9]/.test(p.grade||'')){checks.push([p.mark,'STEEL ?']);return}
   if(N<=1e-8){checks.push([p.mark,'NO COMPRESSION']);return}
   axes.forEach(({K,curve},j)=>{
    const idx=curve.selectedIndex,len=L*K.value
    const values=flexural(props[0],props[1+j],len,alpha[idx],E,fy,+gamma.value)
    const ratio=N/values[3]
    checks.push([p.mark,'yz'[j],curves[idx],+gamma.value,len,N,...values,ratio,ratio>1?'OVER':'REVIEW'])
   })
  })
  checks.sort((a,b)=>(b[10]||0)-(a[10]||0))
  add('EN 1993-1-1 §6.3.1 · N / Nb,Rd',['P','Axis','Curve','γM1','Lcr m','NEd kN','Ncr kN','λ̄','χ','Nb,Rd kN','η','Status'],checks)
  const capacities=new Map()
  for(const r of checks)if(r.length===12){
   if(!capacities.has(r[0]))capacities.set(r[0],{gamma:+gamma.value})
   capacities.get(r[0])[r[1]]=r[9]
  }
  return capacities
 }
}
