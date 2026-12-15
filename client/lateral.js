// EN 1993-1-1:2005 6.3.2.2, general method. Input W in cm³ and Mcr in kNm.
export function lateral(M,W,fy,Mcr,curve,gamma){
 const alpha=({a:.21,b:.34,c:.49,d:.76})[curve]
 if(!Number.isFinite(alpha)||![W,fy,Mcr,gamma].every(x=>x>0&&Number.isFinite(x))||!Number.isFinite(M))throw Error('W / fy / Mcr / a–d / γM1')
 const MR=W*fy/1000,lambda=Math.sqrt(MR/Mcr)
 const phi=.5*(1+alpha*(lambda-.2)+lambda**2)
 const chi=Math.min(1,1/(phi+Math.sqrt(phi**2-lambda**2)))
 const Mb=chi*MR/gamma
 if(!(Mb>0&&Number.isFinite(Mb)))throw Error('Mb,Rd')
 return [lambda,chi,Mb,M/Mb,M>Mb?'OVER':'REVIEW']
}
export function lateralUI({form,el,t,bars}){
 const box=el('details',form)
 el('summary',box,'EN 1993-1-1 §6.3.2.2 · '+t('الانبعاج الجانبي الالتوائي','Lateral torsional buckling','קריסה צידית בפיתול'))
 el('p',box,t('لكل كمرة فولاذية غير مقيّدة جانبيًا، أدخل محور الانحناء الرئيسي المحلي ومعامل المقطع المناسب لفئته والعزم الحرج المحسوب مستقلًا لنفس التحميل والقيود. الطريقة العامة للحالة الساكنة فقط. لا تشمل تفاعل الضغط والانحناء.','For each laterally unrestrained steel beam enter its local major axis, section modulus appropriate to its class and independently determined critical moment for the same loads and restraints. General method for static load only. Excludes axial interaction.','לכל קורת פלדה ללא ריסון צידי הזינו ציר ראשי מקומי, מודול חתך לפי הסיווג ומומנט קריטי שחושב בנפרד לאותם עומסים וריסונים. שיטה כללית לעומס סטטי בלבד. ללא שילוב כוח צירי.'),'warn')
 el('p',box,'P, y/z, W (cm³), Mcr (kNm), a/b/c/d, γM1').dir='ltr'
 const text=el('textarea',box);text.id='ltbChecks';text.dir='ltr';text.rows=3;text.style='width:100%;box-sizing:border-box;padding:8px'
 const byMark=new Map(bars.map((b,i)=>[b.p.mark,i]))
 return ({scope,fy,forces,add})=>{
  const tested=new Set(),result=[]
  if(!text.value.trim())return tested
  if(!fy||scope!=='1')throw Error('fy · Class 1–3')
  for(const line of text.value.trim().split(/\r?\n/)){
   const [id,axis,W,Mcr,curve,gamma,...extra]=line.trim().split(/[,،;\s]+/)
   const key=Number(id.replace(/^P/i,'')),i=byMark.get(key),bar=bars[i]
   if(!bar||tested.has(key)||extra.length||!['y','z'].includes(axis)||!bar.p[0]||(!bar.p[7]&&!/^S[0-9]/.test(bar.p.grade||'')))throw Error('LTB · P / y,z · '+id)
   const [,Iy,Iz]=bar.props
   if(axis==='y'?Iy<Iz:Iz<Iy)throw Error('P'+key+' · '+t('اختر المحور الرئيسي','Select major axis','בחרו ציר ראשי'))
   const j=axis==='y'?4:5
   const demand=Math.max(Math.abs(forces[i][j]),Math.abs(forces[i][j+6]))
   const vals=lateral(demand,+W,fy,+Mcr,curve,+gamma)
   result.push([key,axis,+W,+Mcr,curve,+gamma,demand,...vals])
   tested.add(key)
  }
  add('EN 1993-1-1 §6.3.2.2 · LTB',['P','Axis','W cm³','Mcr kNm','Curve','γM1','MEd kNm','λLT','χLT','Mb,Rd kNm','η','Status'],result.sort((a,b)=>b[10]-a[10]))
  return tested
 }
}
