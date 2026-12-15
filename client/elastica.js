import {properties} from './member.js'
import {flexural} from './stability.js'
// Inextensible planar cantilever under fixed-direction end forces.
// Cell-centred tangent angles; doubled spring at the half-cell clamp.
export function elastica(L,EI,P,H,n){
 if(![L,EI,P,H].every(Number.isFinite)||L<=0||EI<=0||P<0||![32,64,128,256].includes(n))throw Error('input')
 const ds=L/n,k=EI/ds,a=new Float64Array(n),steps=[]
 const critical=Math.PI**2*EI/(4*L*L)
 if(P>=critical)throw Error('limit')
 for(let step=1;step<=20;step++){
  const p=P*step/20,h=H*step/20
  let iterations=0,residual=Infinity
  for(;iterations<60;iterations++){
   const diag=new Float64Array(n),rhs=new Float64Array(n)
   residual=0
   for(let i=0;i<n;i++){
    const s=Math.sin(a[i]),c=Math.cos(a[i])
    const spring=(i?a[i]-a[i-1]:2*a[i])+(i<n-1?a[i]-a[i+1]:0)
    rhs[i]=ds*(p*s+h*c)-k*spring
    residual=Math.max(residual,Math.abs(rhs[i]))
    diag[i]=(i===0?3:i===n-1?1:2)*k+ds*(h*s-p*c)
    if(i){
     const factor=k/diag[i-1]
     diag[i]-=factor*k;rhs[i]+=factor*rhs[i-1]
    }
    if(!(diag[i]>0))throw Error('limit')
   }
   if(residual<=Math.max(1,ds*(p+Math.abs(h)),k*1e-5)*1e-8)break
   let max=0
   for(let i=n-1;i>=0;i--){
    rhs[i]=(rhs[i]+(i<n-1?k*rhs[i+1]:0))/diag[i]
    max=Math.max(max,Math.abs(rhs[i]))
   }
   for(let i=0;i<n;i++)a[i]+=rhs[i]*Math.min(1,.2/(max||1))
  }
  if(iterations===60)throw Error('iteration')
  let x=0,y=0
  const points=[[0,0]]
  for(const angle of a){x+=ds*Math.cos(angle);y+=ds*Math.sin(angle);points.push([x,y])}
  if(Math.max(...a.map(Math.abs))>=Math.PI/2)throw Error('limit')
  const moment=h*x+p*y
  if(Math.abs(2*k*a[0]-moment)>Math.max(1,Math.abs(moment))*1e-5)throw Error('iteration')
  steps.push({step,P_N:p,H_N:h,x_mm:x,y_mm:y,M_Nmm:moment,iterations,residual_Nmm:residual,points})
 }
 return {critical,steps}
}
export function memberReview(plate,plan,v){
 const {E,P,H,fy,gamma,alpha}=v
 if(![E,P,H,fy,gamma].every(Number.isFinite)||E<1000||E>1e6||fy<1||fy>1000||gamma<=0||alpha!==null&&![.13,.21,.34,.49,.76].includes(alpha)||Math.abs(H)>1e6||P<0||P>1e6)throw Error('input')
 const sec=properties(plan.outline),L=plate.depth,EI=E*sec.Imin
 const solve=n=>elastica(L,EI,P*1000,H*1000,n)
 const coarse=solve(64).steps.at(-1),fine=solve(128),end=fine.steps.at(-1)
 const diff=Math.abs(end.y_mm-coarse.y_mm)
 const [Ncr,lambda,chi,NbRd]=flexural(sec.A/1e6,sec.Imin/1e12,2*L/1000,alpha,E/1000,fy,gamma)
 const eligible=alpha!==null&&v.classConfirmed===true&&!plan.holes.length&&H===0&&P>0
 return {section:sec,linearMM:H*1000*L**3/(3*EI),diffMM:diff,criticalKN:fine.critical/1000,steps:fine.steps,
 check:eligible?{NcrKN:Ncr,lambda,chi,NbRdKN:NbRd,ratio:P/NbRd}:null}
}
export function elasticaUI(anchor,tr,download,current){
 const el=document.createElement('details')
 const title=tr('تحليل هندسي غير خطي للكابولي','Geometrically nonlinear cantilever','ניתוח גאומטרי לא ליניארי לזיז')
 const note=tr('مثال مستقل على المحور الضعيف. كابولي مستوٍ مرن دون استطالة، طوله عرض الفرد. ضغط طرفي P موجب وحمل عرضي H ثابت الاتجاه. صلابة المقطع الإجمالي دون أثر الثقوب. لا يشمل اللدونة أو الالتواء أو العيوب أو ما بعد الانبعاج.','Independent weak-axis example. Inextensible elastic planar cantilever of blank width length. Positive end compression P and fixed-direction transverse load H. Gross stiffness ignores holes. No plasticity, torsion, imperfections or post-buckling.','דוגמה נפרדת בציר החלש. זיז מישורי אלסטי ללא התארכות באורך רוחב הפריסה. לחיצה חיובית P ועומס רוחבי H בכיוון קבוע. קשיחות ברוטו ללא חורים. ללא פלסטיות, פיתול, פגמים או התנהגות לאחר קריסה.')
 const scope=tr('فحص مستقل للضغط المحوري فقط، دون ثقوب ومع H = 0. اختر منحنى الانبعاج بعد التحقق من التصنيف والملحق الوطني. لا يشمل تفاعل الضغط والعزم.','Axial compression check only. No holes and H = 0. Verify classification and national annex before choosing the curve. No bending interaction.','בדיקת לחיצה צירית בלבד ללא חורים ועם H = 0. יש לאמת סיווג ונספח לאומי לפני בחירת עקומה. אין שילוב כפיפה.')
 const labels=['E MPa','P kN','H kN','fy MPa','γM1']
 el.innerHTML=`<summary>${title}</summary><p>${note}</p><div dir="ltr" style="display:grid;grid-template-columns:1fr 1fr;gap:6px">${[200000,10,1,355,1].map((v,i)=>'<label>'+labels[i]+'<input type="number" value="'+v+'" step="any"></label>').join('')}</div>
 <p>EN 1993-1-1:2005 §6.3.1 · Lcr = 2L<br>${scope}</p>
 <label>α <select><option value="">—</option>${[.13,.21,.34,.49,.76].map((x,i)=>'<option value="'+x+'">'+['a0','a','b','c','d'][i]+' · '+x+'</option>').join('')}</select></label>
 <label><input type="checkbox" style="width:auto;min-height:auto">${tr('تحققت من الفئة 1–3','I verified class 1–3','אימתתי סיווג 1–3')}</label>
 <div><button>${tr('حل تدريجي','Incremental solve','פתרון מדורג')}</button> <button disabled>JSON</button> <button disabled>CSV</button></div>
 <output style="display:block;overflow:auto"></output>`
 anchor.after(el)
 const [run,json,csv]=el.querySelectorAll('button'),out=el.querySelector('output')
 const alpha=el.querySelector('select'),confirmed=el.querySelector('[type=checkbox]')
 const fmt=x=>Number(x.toPrecision(6))
 function reset(){
  out.replaceChildren();run.disabled=!current()[1];json.disabled=csv.disabled=true
  const signature=JSON.stringify(current()[0])
  if(signature!==el.dataset.model){confirmed.checked=false;alpha.value='';el.dataset.model=signature}
 }
 run.onclick=()=>{
  reset()
  const [plate,plan]=current()
  const [E,P,H,fy,gamma]=[...el.querySelectorAll('[type=number]')].map(f=>f.valueAsNumber)
  const inputs={E,P,H,fy,gamma,alpha:alpha.value?Number(alpha.value):null,classConfirmed:confirmed.checked}
  try{
   const result=memberReview(plate,plan,inputs)
   const {linearMM,diffMM,criticalKN,steps,check}=result
   const end=steps.at(-1),scale=165/plate.depth
   const mag=Math.max(1,Math.min(10000,Math.floor(145/Math.max(1e-10,Math.abs(end.y_mm)*scale))))
   const path=end.points.map(([x,y])=>[96+x*scale,180-y*scale*mag].join(',')).join(' ')
   out.innerHTML='<p>'+tr('إزاحة الطرف بالملم، خطية ثم غير خطية','Tip displacement in mm, linear then nonlinear','תזוזת קצה במ״מ, ליניארית ואז לא ליניארית')+'</p><div dir="ltr">'+fmt(linearMM)+' → '+fmt(end.y_mm)+' mm<br>Δ (64 / 128) = '+fmt(diffMM)+' mm<br>M = '+fmt(end.M_Nmm/1e6)+' kN·m · Pcr = '+fmt(criticalKN)+' kN</div>'+
   '<svg viewBox="0 0 360 360" style="width:100%;max-height:240px;background:#102c40"><path d="M96 154V206 M96 180H261" stroke="#a4bfd1" stroke-dasharray="4 3"/><polyline fill="none" stroke="#5ee4bd" stroke-width="3" points="'+path+'"/><text x="12" y="22" fill="white">Y × '+mag+'</text></svg>'+
   (check?'<div dir="ltr">χ = '+fmt(check.chi)+' · Nb,Rd = '+fmt(check.NbRdKN)+' kN<br>P / Nb,Rd = '+fmt(check.ratio)+'</div>':'<p>'+tr('لم يُجرَ فحص الضغط المستقل. راجع شروطه أعلاه.','Axial check omitted. See conditions above.','בדיקת לחיצה לא בוצעה. ראו תנאים לעיל.')+'</p>')+
   '<table dir="ltr"><tr><th>%</th><th>δ mm</th><th>M kN·m</th></tr>'+steps.filter(q=>q.step%4===0).map(q=>'<tr><td>'+q.step*5+'</td><td>'+fmt(q.y_mm)+'</td><td>'+fmt(q.M_Nmm/1e6)+'</td></tr>').join('')+'</table>'
   csv.disabled=json.disabled=false
   csv.onclick=()=>download('csv',['Step,P_N,H_N,X_mm,Y_mm,M_Nmm,Iterations,Residual_Nmm',...steps.map(q=>[q.step,q.P_N,q.H_N,q.x_mm,q.y_mm,q.M_Nmm,q.iterations,q.residual_Nmm].join(','))].join('\r\n'))
   json.onclick=()=>download('json',JSON.stringify({status:'UNAPPROVED',note,scope,plate,inputs,result},null,2))
  }catch(e){out.textContent=e.message==='input'?tr('راجع المدخلات','Review inputs','בדקו ערכים'):tr('توقف الحل عند حد الاستقرار أو عدم التقارب. لا توجد نتيجة قابلة للاستخدام.','Stability or convergence limit. No usable result.','גבול יציבות או התכנסות. אין תוצאה לשימוש.')}
 }
 return reset
}
