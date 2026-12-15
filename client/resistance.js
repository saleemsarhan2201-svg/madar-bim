import {sectionClass} from './sectionClass.js'
// EN 1993-1-1:2005 gross and net tension and plastic shear. SI inputs except mm², MPa.
export function verifyAreas(A,forces,fy,g0,[Anet,fu,g2,Ay,Az]){
 if(![A,fy,g0,Anet,fu,g2,Ay,Az].every(n=>Number.isFinite(n)&&n>0)||fu<fy||Anet>A*1e6+1e-6||Math.max(Ay,Az)>A*1e6+1e-6)throw Error('A / fu / γ')
 const nt=Math.min(A*1000*fy/g0,.9*Anet*fu/(1000*g2))
 const vy=Ay*fy/(1000*Math.sqrt(3)*g0),vz=Az*fy/(1000*Math.sqrt(3)*g0)
 const n=Math.max(0,forces[6]),y=Math.max(Math.abs(forces[1]),Math.abs(forces[7])),z=Math.max(Math.abs(forces[2]),Math.abs(forces[8]))
 const eta=Math.max(n/nt,y/vy,z/vz)
 return [n,nt,n>1e-8?n/nt:'—',y,vy,y/vy,z,vz,z/vz,eta,eta>1?'OVER':Math.max(y/vy,z/vz)>=.5?'CHECK M–V':'REVIEW']
}
export function resistanceUI({form,t,el,bars,profiles={}}){
 const d=el('details',form)
 el('summary',d,'EN 1993-1-1 §6.2.3 / §6.2.6 · '+t('الشد الصافي والقص','Net tension and shear','מתיחה נטו וגזירה'))
 el('p',d,t('اختياري. أدخل سطرًا لكل عنصر فولاذي أو * لمجموعة متجانسة. أدخل المساحات الفعالة من مراجعة هندسية مستقلة. فحص منفصل لكل محور دون انبعاج القص أو تفاعل القص والعزم أو الوصلات الخاصة.','Optional. One row per steel member or * for a uniform group. Use independently verified areas. Separate axes only. No shear buckling, shear–moment interaction or special connections.','לא חובה. שורה לכל מוט פלדה או * לקבוצה אחידה. יש לאמת שטחים בנפרד. ללא קריסת גזירה, שילוב גזירה ומומנט או חיבורים מיוחדים.'),'warn')
 el('p',d,'P, Anet (mm²), fu (MPa), γM2, Avy (mm²), Avz (mm²)').dir='ltr'
 const text=el('textarea',d);text.id='areaChecks';text.rows=4;text.style='width:100%;box-sizing:border-box;padding:8px';text.dir='ltr'
 text.placeholder='P1, Anet, fu, γM2, Avy, Avz'
 el('p',d,t('اختياري §6.2.8 • أدخل فقط مقاطع I متساوية الجناحين فئة ١ أو ٢ بعد استبعاد انبعاج القص والثقوب والتحقق من مساحة القص أعلاه. محور العزم الرئيسي محلي.','Optional §6.2.8 • Only equal-flange I sections, Class 1 or 2. Exclude shear buckling and holes, verify shear area above. Use local major moment axis.','רשות §6.2.8 • חתכי I שווי אגפים מסוג 1 או 2 בלבד, ללא קריסת גזירה וחורים. בדקו שטח גזירה וציר ראשי מקומי.'))
 el('p',d,'P, y/z, Wpl cm³, Aw mm², tw mm').dir='ltr'
 const mv=el('textarea',d);mv.id='mvChecks';mv.rows=3;mv.dir='ltr';mv.style.cssText=text.style.cssText
 return ({scope,fy,g0,forces,add,buck,ltb,interaction})=>{
  const input=new Map(),steel=({p})=>p[7]||/^S[0-9]/.test(p.grade||'')
  if(text.value.trim()){
   if(!fy||scope!=='1')throw Error('fy · γM0 · Class 1–3')
   for(const line of text.value.trim().split(/\r?\n/)){
    const [id,...v]=line.trim().split(/[,،;\s]+/)
    const key=id==='*'?id:Number(id.replace(/^P/i,''))
    if(input.has(key)||v.length!==5||key!=='*'&&!bars.some(b=>b.p.mark===key&&steel(b)))throw Error('P / Anet / fu / γM2 / Avy / Avz · '+id)
    input.set(key,v.map(Number))
   }
  }
  const results=[],coverage=[],axial=[],reductions=[],tubeRows=[]
  bars.forEach((b,i)=>{
   const key=b.p.mark,ok=!!steel(b),params=input.get(key)||input.get('*')
   const tested=ok&&params
   const classified=ok&&fy&&scope==='1'
   if(classified)axial.push([key,...compression(b.props[0],forces[i][6],fy,g0)])
   if(tested){
    try{results.push([key,...params,...verifyAreas(b.props[0],forces[i],fy,g0,params)])}
    catch{throw Error('P'+key+' · A ≤ '+(b.props[0]*1e6).toFixed(2)+' mm² · fu ≥ fy · γM2 > 0')}
   }
   if(tested&&classified){
    const r=results.at(-1),T=Math.max(Math.abs(forces[i][3]),Math.abs(forces[i][9]))
    reductions.push([key,T,r[11],shearReduction(r[11],T),r[14],shearReduction(r[14],T)])
   }
   const name=b.p[7],tube=typeof name==='string'&&name.startsWith('CHS ')
   let vt=tube?'—':'N/A'
   if(tube&&classified){
    const section=sectionClass(name,profiles[name],fy)
    if(section&&section[3]<=3){
     const [D,,wall]=profiles[name],f=forces[i]
     const ends=[0,6].map(k=>{
      const V=Math.hypot(f[k+1],f[k+2]),T=Math.abs(f[k+3])
      return [key,k?'j':'i',D,wall,V,T,...tubeShear(D,wall,fy,g0,V,T)]
     })
     tubeRows.push(ends[0].at(-2)>=ends[1].at(-2)?ends[0]:ends[1])
     vt='CHECKED'
    }
   }
   coverage.push([key,ok?'STEEL':'UNASSIGNED',ok&&fy?(forces[i][6]>1e-8?'CHECKED':'N/A'):'—',ok&&fy&&scope==='1'?'CHECKED':'—',tested?(forces[i][6]>1e-8?'CHECKED':'N/A'):'—',tested?'CHECKED':'—',buck?.has(key)?'CHECKED':'—',ltb.has(key)?'CHECKED':'—',interaction.has(key)?'CHECKED':'—',classified?'CHECKED':'—','—',vt,'NOT CHECKED'])
  })
  const passed=new Set(),combined=[]
  const index=new Map(bars.map((b,i)=>[b.p.mark,i]))
  if(mv.value.trim())for(const line of mv.value.trim().split(/\r?\n/)){
   const [id,axis,...dims]=line.trim().split(/[,،;\s]+/)
   const mark=Number(id.replace(/^P/i,'')),i=index.get(mark),params=input.get(mark)||input.get('*')
   if(!params||i==null||!steel(bars[i])||passed.has(mark)||!['y','z'].includes(axis)||dims.length!==3)throw Error('§6.2.8 · P / Av / y,z / Wpl / Aw / tw · '+id)
   if(!dims.every(v=>Number.isFinite(+v)&&+v>0))throw Error('Wpl / Aw / tw')
   passed.add(mark)
   const f=forces[i],a=axis==='y'?4:5,v=axis==='y'?2:1
   const max=k=>Math.max(Math.abs(f[k]),Math.abs(f[k+6]))
   const V=max(v),M=max(a),Vpl=params[v+2]*fy/(1000*Math.sqrt(3)*g0)
   if(Math.max(max(0),max(3),max(9-a),max(3-v))>1e-8){
    combined.push([mark,axis,...dims.map(Number),V,Vpl,M,'—','—','—','—','OUTSIDE SCOPE · N/T/BIAXIAL'])
    continue
   }
   const values=momentShear(...dims.map(Number),fy,g0,V,Vpl,M)
   combined.push([mark,axis,...dims.map(Number),V,Vpl,M,...values])
   coverage[i][10]=values[4]==='V OVER'?'V OVER':'CHECKED'
  }
  if(tubeRows.length)add('EN 1993-1-1 §6.2.7 · 6.28 · CHS · V–T',['P','End','D mm','t mm','V kN','T kNm','Av mm²','τT MPa','τRd MPa','Vpl kN','Vpl,T kN','V/Vpl,T','η','Status'],tubeRows.sort((a,b)=>b[12]-a[12]))
  if(combined.length)add('EN 1993-1-1 §6.2.8 · 6.30',['P','Major','Wpl cm³','Aw mm²','tw mm','V kN','Vpl kN','M kNm','V/Vpl','ρ','MV,Rd kNm','η','Status'],combined)
  if(input.size&&!results.length)throw Error('Steel ?')
  if(axial.length)add('EN 1993-1-1 §6.2.4 · '+t('ضغط المقطع فقط','Section compression only','לחיצת חתך בלבד'),['P','Nc kN','Nc,Rd kN','ηc','Status'],axial.sort((a,b)=>b[3]-a[3]))
  if(reductions.length)add('§6.2.8 · '+t('معامل خفض عند غياب انبعاج القص. راجع جدول 6.30 لمقاومة العزم','Reduction only if shear buckling is excluded. See table 6.30 for moment resistance','מקדם בלבד ללא קריסת גזירה. ראו טבלה 6.30 לתסבולת מומנט'),['P','T kNm','Vy/Vpl','ρy','Vz/Vpl','ρz'],reductions)
  if(results.length)add('EN 1993-1-1 §6.2.3 / §6.2.6 · kN',['P','Anet mm²','fu MPa','γM2','Avy mm²','Avz mm²','N+','Nt,Rd','ηt','Vy','Vy,Rd','ηy','Vz','Vz,Rd','ηz','ηmax','Status'],results.sort((a,b)=>b[15]-a[15]))
  add(t('نطاق الفحص لكل عنصر • الحالة الساكنة','Check coverage by member • static case','כיסוי בדיקות למוט • מצב סטטי'),['P','Material','N+','N+My+Mz','Net N+','Vy / Vz','Flexural buckling','LTB','§6.3.3','Nc,Rd','M–V','CHS V–T','Connections'],coverage)
 }
}

// EN 1993-1-1:2005 §6.2.4. Gross section only, verified classes 1–3.
export function compression(A,N,fy,g0){
 if(![A,fy,g0].every(x=>Number.isFinite(x)&&x>0)||!Number.isFinite(N))throw Error('A / N / fy / γM0')
 const demand=Math.max(0,-N),capacity=A*1000*fy/g0
 return [demand,capacity,demand/capacity,demand>capacity?'OVER':demand?'REVIEW':'N/A']
}
// §6.2.8 reduction parameter, not the final bending capacity.
export function shearReduction(ratio,torque){
 if(!Number.isFinite(ratio)||ratio<0||!Number.isFinite(torque))throw Error('V / T')
 if(Math.abs(torque)>1e-8)return 'TORSION'
 if(ratio>1)return 'OVER'
 return Math.max(0,2*ratio-1)**2
}

// Equal flanges, Class 1/2, no torsion, axial demand or weak-axis bending.
// Wpl cm³, web area mm², web thickness mm, shear kN, moment kNm.
export function momentShear(W,Aw,tw,fy,g0,V,Vpl,M){
 if(![W,Aw,tw,fy,g0,Vpl].every(x=>Number.isFinite(x)&&x>0)||![V,M].every(Number.isFinite)||Aw*Aw/(4*tw)>W*1000)throw Error('Wpl / Aw / tw / Vpl')
 const ratio=Math.abs(V)/Vpl
 if(ratio>1)return [ratio,'—','—','—','V OVER']
 const rho=shearReduction(ratio,0)
 const cap=(1000*W-rho*Aw*Aw/(4*tw))*fy/(1e6*g0)
 if(!(cap>0&&Number.isFinite(cap)))throw Error('MV,Rd')
 const eta=Math.abs(M)/cap
 return [ratio,rho,cap,eta,eta>1?'OVER':'REVIEW']
}

// Summarise only computed static checks. A missing result is never a zero.
export function steelSummary(tables){
 const coverage=tables.find(t=>t.head[1]==='Material')
 if(!coverage)return []
 const state=new Map(coverage.rows.map(r=>[r[0],{mark:r[0],material:r[1],ratio:null,rule:'—',flags:new Set(),pending:coverage.head.slice(2).filter((_,i)=>['—','NOT CHECKED'].includes(r[i+2]))}]))
 for(const {label,head,rows} of tables){
  if(head[0]!=='P')continue
  const col=head.findIndex(h=>['η','η max','ηmax','ηc','N+ / Npl,Rd'].includes(h))
  if(col<0)continue
  for(const row of rows){
   const s=state.get(row[0])
   if(!s)continue
   const status=head.at(-1)==='Status'?row.at(-1):''
   if(typeof status==='string'&&/OVER|OUTSIDE|CHECK M/.test(status))s.flags.add(status)
   const v=status==='V OVER'?row[head.indexOf('V/Vpl')]:row[col]
   if(Number.isFinite(v)&&(s.ratio===null||s.ratio<v)){
    s.ratio=v
    s.rule=label+(head[1]==='Axis'?' · '+row[1]:'')
   }
  }
 }
 return [...state.values()].sort((a,b)=>(b.ratio??-1)-(a.ratio??-1)).map(s=>[
  s.mark,s.material,s.ratio??'—',s.rule,s.ratio>1?'OVER':s.ratio===null?'NOT CHECKED':'REVIEW',
  [...s.flags].join(' / ')||'—',s.pending.join(' / ')||'—'
 ])
}

// EN 1993-1-1:2005 §6.2.6(3)g and §6.2.7(9) Eq 6.28.
// Uniform circular tube. Saint-Venant elastic stress at outer radius.
// The proportional load index is V/Vpl + tau/tauRd. It is distinct
// from the shear ratio evaluated at a fixed applied torque.
export function tubeShear(D,t,fy,g0,V,T){
 if(![D,t,fy,g0].every(x=>Number.isFinite(x)&&x>0)||D<=2*t||![V,T].every(Number.isFinite))throw Error('CHS D / t / fy / γM0 / V / T')
 const A=Math.PI*t*(D-t),Av=2*A/Math.PI
 const J=Math.PI*(D**4-(D-2*t)**4)/32
 const limit=fy/(Math.sqrt(3)*g0),tau=Math.abs(T)*1e6*(D/2)/J
 const nominal=Av*limit/1000,ratio=tau/limit
 const reduced=nominal*Math.max(0,1-ratio),index=Math.abs(V)/nominal+ratio
 if(![Av,tau,limit,nominal,reduced,index].every(Number.isFinite))throw Error('CHS')
 return [Av,tau,limit,nominal,reduced,reduced>0?Math.abs(V)/reduced:'—',index,index>1?'OVER':'REVIEW']
}
