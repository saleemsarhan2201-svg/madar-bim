// EN 1993-1-1:2005 §6.3.3, static nodal loads; y denotes major principal axis here.
export function beamColumn(N,My,Mz,Ny,Nz,fy,gamma,params){
 const [Wy,Wz,chiLT,kyy,kyz,kzy,kzz]=params
 if(params.length!==7||![N,Ny,Nz,fy,gamma,Wy,Wz,chiLT,kyy,kyz,kzy,kzz].every(x=>Number.isFinite(x)&&x>0)||chiLT>1||![My,Mz].every(x=>Number.isFinite(x)&&x>=0))throw Error('N / W / χLT / k')
 const ry=chiLT*Wy*fy/(1000*gamma),rz=Wz*fy/(1000*gamma)
 const a=N/Ny+kyy*My/ry+kyz*Mz/rz,b=N/Nz+kzy*My/ry+kzz*Mz/rz
 if(!Number.isFinite(a+b))throw Error('η')
 return [ry,rz,a,b,Math.max(a,b),Math.max(a,b)>1?'OVER':'REVIEW']
}
export function interactionUI({form,t,el,bars}){
 const box=el('details',form)
 el('summary',box,'EN 1993-1-1 §6.3.3 · '+t('ضغط وانحناء ثنائي المحور','Compression and biaxial bending','לחיצה וכפיפה דו־צירית'))
 el('p',box,t('فعّل فحص الانبعاج للمقاطع الفولاذية المتجانسة مزدوجة التماثل من الفئات ١–٣. أدخل رقم القطعة ومحورها الرئيسي المحلي ثم قيم المحور القوي والضعيف بالترتيب. استخدم معاملات مقطع لدنة للفئتين ١ و٢ ومرنة للفئة ٣. أدخل معاملات تفاعل وتخفيض تحقّق منها المهندس لنفس حالة التحميل. الفحص لعزوم الأطراف من أحمال عقدية فقط، ولا يشمل تأثيرات المرتبة الثانية.','Enable buckling for uniform doubly symmetric steel members, classes 1–3. Enter mark and local major axis, then strong and weak properties. Use plastic moduli for 1–2, elastic for 3. Provide engineer-verified reduction and interaction factors for the same load case. End moments from nodal loading only, no second-order effects.','הפעילו קריסה למוטות פלדה אחידים בעלי סימטריה כפולה בסיווג 1–3. הזינו מספר וציר ראשי מקומי ואז ערכים לציר חזק וחלש. מודולים פלסטיים לסיווג 1–2 ואלסטיים ל־3. מקדמי אינטראקציה והפחתה באישור מהנדס לאותו עומס. מומנטי קצה מעומסי צומת בלבד ללא סדר שני.'),'warn')
 el('p',box,'P, y/z, Wmajor cm³, Wminor cm³, χLT, kyy, kyz, kzy, kzz').dir='ltr'
 const text=el('textarea',box);text.id='combinedSteel';text.rows=3;text.dir='ltr';text.style='width:100%;box-sizing:border-box;padding:8px'
 const index=new Map(bars.map((b,i)=>[b.p.mark,i]))
 return ({buck,fy,forces,add})=>{
  const seen=new Set(),rows=[]
  if(!text.value.trim())return seen
  for(const line of text.value.trim().split(/\r?\n/)){
   const [id,axis,...raw]=line.trim().split(/[,،;\s]+/)
   const key=Number(id.replace(/^P/i,'')),i=index.get(key),b=bars[i]
   if(!b||seen.has(key)||!buck?.has(key)||!['y','z'].includes(axis))throw Error('§6.3.1 · P / y,z · '+id)
   const [,Iy,Iz]=b.props
   if(axis==='y'?Iy<Iz:Iz<Iy)throw Error('P'+key+' · '+t('راجع المحور الرئيسي','Check major axis','בדקו ציר ראשי'))
   const other=axis==='y'?'z':'y',cap=buck.get(key),f=forces[i]
   const moment=j=>Math.max(Math.abs(f[j]),Math.abs(f[j+6]))
   const demand=[-f[6],moment(axis==='y'?4:5),moment(axis==='y'?5:4)]
   const args=raw.map(Number)
   const values=beamColumn(...demand,cap[axis],cap[other],fy,cap.gamma,args)
   rows.push([key,axis,...args,...demand,cap[axis],cap[other],...values]);seen.add(key)
  }
  add('EN 1993-1-1 §6.3.3 · 6.61 / 6.62',['P','Major','W1 cm³','W2 cm³','χLT','kyy','kyz','kzy','kzz','N kN','M1 kNm','M2 kNm','Nb1 kN','Nb2 kN','Mb1 kNm','M2,Rd kNm','η 6.61','η 6.62','η max','Status'],rows.sort((a,b)=>b[18]-a[18]))
  return seen
 }
}
