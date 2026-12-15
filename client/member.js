// Section integrals about the model origin. Holes cross the first straight leg.
export function properties(loop,slots=[],t=0){
 let A=0,X=0,Y=0,xx=0,yy=0,xy=0
 loop.forEach(([x,y],i)=>{
  const [u,v]=loop[(i+1)%loop.length],q=x*v-y*u
  A+=q/2;X+=q*(x+u)/6;Y+=q*(y+v)/6
  xx+=q*(y*y+y*v+v*v)/12;yy+=q*(x*x+x*u+u*u)/12
  xy+=q*(2*x*y+x*v+u*y+2*u*v)/24
 })
 const sign=Math.sign(A)
 A*=sign;X*=sign;Y*=sign;xx*=sign;yy*=sign;xy*=sign
 for(const [x,,r] of slots){
  const a=2*r*t
  A-=a;X-=a*x;xx-=a*t*t/12;yy-=a*(x*x+r*r/3)
 }
 X/=A;Y/=A
 const Ix=xx-A*Y*Y,Iy=yy-A*X*X,Ixy=xy-A*X*Y
 const D=Ix*Iy-Ixy*Ixy
 const Imax=(Ix+Iy+Math.hypot(Ix-Iy,2*Ixy))/2,Imin=D/Imax
 if(!(A>0&&Imin>0&&Number.isFinite(Imax)))throw Error('section')
 return {A,X,Y,Ix,Iy,Ixy,D,Imin,Imax}
}
export function group(holes,Vx,Vz,M){
 if(!holes.length)return []
 const n=holes.length,avg=k=>holes.reduce((s,h)=>s+h[k],0)/n
 const x=avg(0),z=avg(1),J=holes.reduce((s,[u,v])=>s+(u-x)**2+(v-z)**2,0)
 if(M&&!J)throw Error('single')
 return holes.map(([u,v],i)=>{
  const fx=Vx/n-(M*1000/(J||1))*(v-z),fz=Vz/n+(M*1000/(J||1))*(u-x)
  return {id:i+1,x:u,z:v,fx,fz,resultant:Math.hypot(fx,fz)}
 })
}
export function analyzeMember(p,{outline,holes},loads){
 const {E,K,N,Mx,My,Vx,Vz,M}=loads
 if(![E,K,N,Mx,My,Vx,Vz,M].every(x=>Number.isFinite(x)&&Math.abs(x)<=1e8)||K<.01||E<=0)throw Error('input')
 const gross=properties(outline)
 const net=properties(outline,holes.filter(h=>h[1]===holes[0][1]),p.t)
 const force=group(holes,Vx,Vz,M)
 // Tension positive. Mx = integral(y*sigma), My = -integral(x*sigma).
 function stress({A,X,Y,Ix,Iy,Ixy,D}){
  const sx=(-My*Ix-Mx*Ixy)*1e6/D,sy=(Mx*Iy+My*Ixy)*1e6/D
  return outline.map(([x,y])=>1000*N/A+sx*(x-X)+sy*(y-Y))
 }
 const s=stress(net),g=stress(gross)
 const span=v=>[Math.min(...v),Math.max(...v)]
 let start=1
 const bends=p.turns.map((angle,i)=>{
  const end=start+Math.ceil(Math.abs(angle)/6)
  const limits=span([...s.slice(start,end+1),...s.slice(s.length-1-end,s.length-start)])
  start=end+1
  return {id:i+1,angle,limits}
 })
 const slenderness=K*p.depth*Math.sqrt(gross.A/gross.Imin)
 const eulerKN=Math.PI**2*E*gross.Imin/(K*p.depth)**2/1000
 return {gross,net,slenderness,eulerKN,grossMPa:span(g),netMPa:span(s),bends,force}
}
export function memberUI(anchor,tr,download,current){
 const el=document.createElement('details')
 const name=tr('المقطع والثنيات والبراغي والانبعاج','Section, bends, bolts and buckling','חתך, כיפופים, ברגים וקריסה')
 const note=tr('قيم تجريبية. شد موجب وعزوم حول مركز كل مقطع. المقطع الصافي يمر بمراكز صف ثقوب. إجهادات طولية اسمية دون تركيز محلي. أويلر للمقطع الإجمالي المثالي بطول الصفيحة ومعامل طول فعّال K، دون انبعاج موضعي أو التوائي. قص مستقل لبراغٍ متساوية الصلابة، برغي لكل ثقب وعزم موجب من X إلى Z. لا يتحقق من المقاومة أو الكود.','Example loads. Positive tension, moments at each centroid. Net section through a hole row. Nominal longitudinal stress without local concentration. Ideal gross Euler load over plate depth with effective length factor K, no local or torsional buckling. Separate equal-stiffness bolt shear, one per hole, positive moment from X to Z. No capacity or code check.','עומסים לדוגמה. מתיחה חיובית ומומנטים סביב מרכז כל חתך. חתך נטו דרך שורת חורים. מאמץ אורכי נומינלי ללא ריכוז מקומי. אוילר לחתך ברוטו אידאלי לאורך הפלטה עם מקדם אורך K, ללא קריסה מקומית או פיתול. גזירה נפרדת לברגים שווי קשיחות, אחד לכל חור, מומנט חיובי מ-X ל-Z. ללא בדיקת תסבולת או תקן.')
 const defaults={E:200000,K:1,N:10,Mx:0,My:0,Vx:0,Vz:10,M:0}
 el.innerHTML=`<summary>${name}</summary><p>${note}</p><div dir="ltr" style="display:grid;grid-template-columns:1fr 1fr;gap:6px">${Object.entries(defaults).map(([k,v])=>'<label>'+k+' '+(k==='E'?'MPa':k==='K'?'':k.startsWith('M')?'kN·m':'kN')+'<input type="number" step="any" value="'+v+'"></label>').join('')}</div>
 <output style="display:block;overflow:auto"></output><button>JSON</button> <button>${tr('قوى البراغي','Bolt forces','כוחות ברגים')} CSV</button>`
 anchor.after(el)
 const out=el.querySelector('output'),[report,csv]=el.querySelectorAll('button')
 const fields=[...el.querySelectorAll('input')]
 const fmt=x=>Number(x.toPrecision(5)),range=a=>a.map(fmt).join(' … ')
 function table(head,rows){
  return '<table dir="ltr"><tr>'+head.map(k=>'<th>'+k+'</th>').join('')+'</tr>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+fmt(x)+'</td>').join('')+'</tr>').join('')+'</table>'
 }
 function render(){
  report.disabled=csv.disabled=true
  if(!el.open)return
  const [p,plan]=current()
  const loads=Object.fromEntries(Object.keys(defaults).map((k,i)=>[k,fields[i].valueAsNumber]))
  try{
   const result=analyzeMember(p,plan,loads)
   const {gross,net,slenderness,eulerKN,grossMPa,netMPa,bends,force}=result
   const rows=force.map(f=>[f.id,f.fx,f.fz,f.resultant])
   out.innerHTML='<p>'+tr('إجمالي / صافي','Gross / net','ברוטו / נטו')+'</p><div dir="ltr">A '+fmt(gross.A)+' / '+fmt(net.A)+' mm²<br>σ '+range(grossMPa)+' / '+range(netMPa)+' MPa<br>Imin '+fmt(gross.Imin)+' mm⁴ · λ '+fmt(slenderness)+'<br>Euler '+fmt(eulerKN)+' kN</div><p>'+tr('الثنيات','Bends','כיפופים')+' · MPa</p>'+table(['#','°','σ min','σ max'],bends.map(b=>[b.id,b.angle,...b.limits]))+(rows.length?'<p>'+tr('البراغي','Bolts','ברגים')+' · kN</p>'+table(['#','Fx','Fz','|F|'],rows):'<p>'+tr('أضف ثقوبًا لحساب قوى البراغي','Add holes for bolt forces','הוסיפו חורים לחישוב כוחות ברגים')+'</p>')
   report.disabled=false;csv.disabled=!rows.length
   report.onclick=()=>download('json',JSON.stringify({status:'UNAPPROVED',note,plate:p,loads,units:'mm,MPa,kN,kN·m',result},null,2))
   csv.onclick=()=>download('csv',['Bolt,X_mm,Z_mm,Fx_kN,Fz_kN,Resultant_kN',...force.map(f=>[f.id,f.x,f.z,f.fx,f.fz,f.resultant].join(','))].join('\r\n'))
  }catch(e){out.textContent=e.message==='single'?tr('ثقب واحد لا يوزّع العزم.','One bolt cannot distribute torque.','בורג יחיד אינו מחלק מומנט.'):tr('راجع الأبعاد والأحمال','Review dimensions and loads','בדקו מידות ועומסים')}
 }
 el.ontoggle=render
 return render
}
