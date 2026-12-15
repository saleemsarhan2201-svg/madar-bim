// Gross longitudinal fibers. Midpoint quadrature in straight strips and annular sectors.
// mm, MPa, kN. Independent monotonic deformation states, no unloading.
export function fibers(p){
 const f=[]
 let x=0,y=0,a=0
 for(const [i,L] of p.lengths.entries()){
  const s=Math.sin(a),c=Math.cos(a),t=p.t
  for(let j=0;j<64;j++)for(let k=0;k<8;k++){
   const u=L*(j+.5)/64,v=t*((k+.5)/8-.5)
   f.push([x+c*u-s*v,y+s*u+c*v,L*t/512])
  }
  x+=c*L;y+=s*L
  if(i===p.turns.length)break
  const b=p.turns[i]*Math.PI/180,sign=Math.sign(b),R=sign*(p.r+t/2)
  const cx=x-s*R,cy=y+c*R
  for(let j=0;j<32;j++)for(let k=0;k<8;k++){
   const angle=a+b*(j+.5)/32,r=p.r+t*(k+.5)/8
   f.push([cx+sign*r*Math.sin(angle),cy-sign*r*Math.cos(angle),Math.abs(b)*r*t/256])
  }
  a+=b;x=cx+R*Math.sin(a);y=cy-R*Math.cos(a)
 }
 return f
}
export function curve(f,E,fy,N,axis,limit){
 const A=f.reduce((s,v)=>s+v[2],0)
 if(Math.abs(N*1000)>=A*fy)throw Error('axial')
 const center=[0,1].map(i=>f.reduce((s,v)=>s+v[i]*v[2],0)/A)
 const arm=f.map(([x,y])=>axis==='X'?y-center[1]:center[0]-x)
 const span=Math.max(...arm.map(Math.abs))
 const series=[]
 for(let i=0;i<=20;i++){
  const k=limit*i/20000
  let hi=fy/E+k*span,lo=-hi,m=0,yielded=0,axial=0,e=0
  for(let iter=0;iter<48;iter++){
   e=(hi+lo)/2;axial=m=yielded=0
   for(let j=0;j<f.length;j++){
    const s=E*(e+arm[j]*k),da=f[j][2]
    const force=da*Math.max(-fy,Math.min(fy,s))
    axial+=force;m+=force*arm[j]
    if(Math.abs(s)>=fy)yielded+=da
   }
   if(Math.abs(axial-1000*N)<1e-7*A*fy)break
   if(axial>1000*N)hi=e
   else lo=e
  }
  if(Math.abs(axial-1000*N)>1e-6*A*fy)throw Error('equilibrium')
  series.push({kPerM:k*1000,mKNm:m/1e6,yieldPct:100*yielded/A,axialKN:axial/1000,strain:e})
 }
 return series
}
export function checks(p,plan,v){
 const {E,nu,fy,fu,g0,g2,N,limit,axis}=v
 if(![E,nu,fy,fu,g0,g2,N,limit].every(Number.isFinite)||E<1000||E>1e6||nu<0||nu>=.5||fy<1||fy>1000||fu<fy||fu>2000||g0<=0||g2<=0||limit<=0||limit>10||!['X','Y'].includes(axis))throw Error('input')
 const f=fibers(p),A=f.reduce((s,q)=>s+q[2],0)
 const An=A-plan.holes.filter(q=>q[1]===plan.holes[0][1]).reduce((s,q)=>s+2*q[2]*p.t,0)
 const grossKN=A*fy/(1000*g0),netKN=.9*An*fu/(1000*g2)
 const tensionKN=plan.holes.length?Math.min(grossKN,netKN):grossKN
 const panels=p.lengths.map((b,i)=>{
  const k=i===0||i===p.lengths.length-1?.43:4
  const perforated=i===0&&!!plan.holes.length
  const criticalMPa=perforated?null:k*Math.PI**2*E/(12*(1-nu*nu))*(p.t/b)**2
  return {id:i+1,b,k,perforated,criticalMPa,elasticSlenderness:perforated?null:Math.sqrt(fy/criticalMPa)}
 })
 return {grossMM2:A,netMM2:An,grossKN,netKN:plan.holes.length?netKN:null,tensionKN,ratio:N>0?N/tensionKN:null,panels,series:Math.abs(N)*1000>=A*fy?null:curve(f,E,fy,N,axis,limit)}
}
export function advancedUI(anchor,tr,download,current){
 const el=document.createElement('details')
 const title=tr('اللدونة والانبعاج الموضعي وفحوص EC3','Plasticity, local buckling and EC3','פלסטיות, קריסה מקומית ובדיקות EC3')
 const note=tr('قيم مثالية للمراجعة فقط. شد موجب. انحناء مفروض للمقطع الإجمالي عند قوة محورية ثابتة، مادة مرنة لدنة مثالية دون تفريغ أو تأثير هندسي غير خطي. فحص شد مستقل للثقوب العادية غير المتبادلة. الانبعاج لضغط منتظم على شرائح طويلة، طرف حر للشريحتين الخارجيتين وارتكاز بسيط لباقي الحواف الطولية. لا يشمل تفاعل الأحمال أو الملحق الوطني أو اعتمادًا.','Example inputs for review only. Positive tension. Gross section at prescribed curvature and fixed axial force, elastic-perfectly plastic without unloading or geometric nonlinearity. Independent tension check for ordinary aligned holes. Long strips under uniform compression, one free edge on outer strips, remaining longitudinal edges simply supported. No load interaction, national annex or approval.','ערכי דוגמה לבדיקה בלבד. מתיחה חיובית. חתך ברוטו בעקמומיות מוכתבת וכוח צירי קבוע, חומר אלסטי פלסטי אידאלי ללא פריקה או אי ליניאריות גאומטרית. בדיקת מתיחה נפרדת לחורים רגילים בשורה. רצועות ארוכות בלחיצה אחידה עם שפה חופשית ברצועות הקצה ושאר השפות האורכיות נתמכות פשוט. ללא שילוב עומסים, נספח לאומי או אישור.')
 const values={E:200000,nu:.3,fy:355,fu:510,g0:1,g2:1.25,N:10,limit:.05}
 const labels=['E MPa','ν','fy MPa','fu MPa','γM0','γM2','N kN','κ max 1/m']
 el.innerHTML=`<summary>${title}</summary><p>${note}</p><div dir="ltr" style="display:grid;grid-template-columns:1fr 1fr;gap:6px">${Object.values(values).map((x,i)=>'<label>'+labels[i]+'<input type="number" step="any" value="'+x+'"></label>').join('')}</div>
 <label>${tr('محور الانحناء','Bending axis','ציר כפיפה')} <select><option>X</option><option>Y</option></select></label>
 <button>${tr('احسب','Calculate','חישוב')}</button> <button disabled>JSON</button> <button disabled>CSV</button>
 <output style="display:block;overflow:auto"></output>`
 anchor.after(el)
 const [run,json,csv]=el.querySelectorAll('button'),out=el.querySelector('output')
 function reset(){json.disabled=csv.disabled=true;out.replaceChildren();run.disabled=!current()[1]}
 const fmt=x=>x==null?'—':Number(x.toPrecision(5))
 run.onclick=()=>{
  reset()
  const [plate,plan]=current()
  const inputs={...Object.fromEntries([...el.querySelectorAll('input')].map((x,i)=>[Object.keys(values)[i],x.valueAsNumber])),axis:el.querySelector('select').value}
  try{
   const result=checks(plate,plan,inputs)
   const {series,panels,grossKN,netKN,ratio}=result
   out.innerHTML='<p dir="ltr">EN 1993-1-1:2005 §6.2.3<br>Npl,Rd '+fmt(grossKN)+' kN · Nu,Rd '+fmt(netKN)+' kN<br>N / Nt,Rd = '+fmt(ratio)+'</p><p>'+tr('إجهاد الانبعاج المرن المرجعي. تُستثنى الشريحة المثقوبة.','Reference elastic buckling stress. Perforated strip excluded.','מאמץ קריסה אלסטי לייחוס. רצועה מחוררת מוחרגת.')+'</p><div dir="ltr">EN 1993-1-5:2006 · 4.1 / 4.2</div><table dir="ltr"><tr><th>#</th><th>b mm</th><th>kσ</th><th>σcr MPa</th><th>λp</th></tr>'+panels.map(q=>'<tr><td>'+q.id+'</td><td>'+q.b+'</td><td>'+q.k+'</td><td>'+fmt(q.criticalMPa)+'</td><td>'+fmt(q.elasticSlenderness)+'</td></tr>').join('')+'</table>'
   if(series){
    const peak=Math.max(...series.map(q=>Math.abs(q.mKNm)),1e-10)
    out.innerHTML+='<p>'+tr('العزم مقابل الانحناء ونسبة المساحة التي بلغت الخضوع','Moment vs curvature and yielded area fraction','מומנט מול עקמומיות ואחוז שטח בכניעה')+'</p><svg viewBox="0 0 350 140" style="width:100%;background:#102c40"><path d="M18 8V121H338" fill="none" stroke="white"/><polyline fill="none" stroke="#5ee4bd" stroke-width="3" points="'+series.map((q,i)=>[18+i*16,121-108*q.mKNm/peak].join(',')).join(' ')+'"/></svg><table dir="ltr"><tr><th>κ 1/m</th><th>M kN·m</th><th>fy %</th></tr>'+series.filter((_,i)=>i%4===0).map(q=>'<tr><td>'+fmt(q.kPerM)+'</td><td>'+fmt(q.mKNm)+'</td><td>'+fmt(q.yieldPct)+'</td></tr>').join('')+'</table>'
    csv.disabled=false
    csv.onclick=()=>download('csv',['k_per_m,M_kNm,Yield_pct,N_kN,Strain',...series.map(q=>Object.values(q).join(','))].join('\r\n'))
   }else out.append(tr('تجاوز الحمل حدّ نموذج الألياف','Force outside fiber model range','כוח מעבר לתחום מודל הסיבים'))
   json.disabled=false;json.onclick=()=>download('json',JSON.stringify({status:'UNAPPROVED',note,plate,inputs,result},null,2))
  }catch{out.textContent=tr('راجع القيم ومعاملات الأمان','Check inputs and factors','בדקו נתונים ומקדמים')}
 }
 return reset
}
