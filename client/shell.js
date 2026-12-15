import * as T from './three.module.js'
const lang=(ar,en,he)=>({ar,en,he})[document.documentElement.lang]||en
const cross=([a,b],[c,d],[x,y])=>(c-a)*(y-b)-(d-b)*(x-a)
const pairs=p=>p.map((v,i)=>[v,p[(i+1)%p.length]])
const area=p=>Math.abs(pairs(p).reduce((s,[[x,y],[u,v]])=>s+x*v-u*y,0))/2
function intersects(a,b,c,d){
 return [0,1].every(k=>Math.max(a[k],b[k])>=Math.min(c[k],d[k])&&Math.max(c[k],d[k])>=Math.min(a[k],b[k]))&&
 cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0
}
export function smoothCut(s){
 if(!s?.cut?.length||!usable(s)||s.cut.length>24)return null
 const cut=pairs(s.cut).flatMap(([a,b])=>[.25,.75].map(t=>a.map((v,i)=>v+(b[i]-v)*t)))
 return usable({...s,cut})?cut:null
}
export function usable(s){
 if(s==null)return true
 if(s.note!==undefined&&(typeof s.note!=="string"||s.note.length>180))return false
 const {w,h,l,x,y,z,cut}=s
 if(![w,h,l,x,y,z].every(v=>Number.isFinite(v)&&Math.abs(v)<=500)||w<.1||l<.1||h<.01||h>w/2)return false
 const thickness=s.mm??0,density=s.density??0
 if(!Number.isFinite(thickness)||thickness<0||thickness>=1000*(w*w/(8*h)+h/2)||!Number.isFinite(density)||density<0||density>50000)return false
 if(!Array.isArray(cut)||cut.length>48||!cut.every(p=>Array.isArray(p)&&p.length===2&&p.every(v=>Number.isFinite(v)&&v>0&&v<1)))return false
 if(!cut.length)return true
 if(cut.length<3||area(cut)<1e-7)return false
 const edges=pairs(cut)
 return edges.every(([a,b],i)=>Math.abs(cross(a,b,cut[(i+2)%cut.length]))>1e-10&&edges.every(([c,d],j)=>j<=i+1||i===0&&j===cut.length-1||!intersects(a,b,c,d)))
}
// Normalized coordinates on the exact developed cylinder. The GPU uses chords.
export function surface(s){
 const {x,y,z,w,h,l,cut}=s,R=w*w/(8*h)+h/2,A=2*Math.atan(2*h/w),width=2*A*R
 const xyz=(u,v)=>[x+R*Math.sin((2*u-1)*A),y+h-2*R*Math.sin((u-.5)*A)**2,z+l*v]
 const net=width*l*(1-area(cut)),depth=(s.mm||0)/1000
 const volume=net*depth*(1-depth/(2*R))
 return {R,A,width,xyz,net,volume,mass:volume*(s.density||0)}
}
// Dimensions and rotation in the developed plane, not in horizontal projection.
export function opening(s,shape,cx,cy,w,h,r,degrees){
 if(!usable({...s,cut:[]})||![cx,cy,w,h,r,degrees].every(Number.isFinite)||w<=0||h<=0||Math.abs(degrees)>360)throw Error('mm / °')
 const {width}=surface({...s,cut:[]}),points=[]
 const a=degrees*Math.PI/180,c=Math.cos(a),sn=Math.sin(a)
 const put=(x,y)=>points.push([(cx+c*x-sn*y)/(width*1000),(cy+sn*x+c*y)/(s.l*1000)])
 if(shape==='ellipse'){
 for(let i=0;i<48;i++){const q=i*Math.PI/24;put(w*Math.cos(q)/2,h*Math.sin(q)/2)}
 }else if(shape==='rounded'){
 if(r<0||2*r>=Math.min(w,h))throw Error('0 ≤ 2R < min(W,H)')
 for(let i=0;i<4;i++){
 const x=(i===0||i===3?1:-1)*(w/2-r),y=(i<2?1:-1)*(h/2-r)
 for(let j=0;j<=(r?11:0);j++){
 const angle=(i+j/11)*Math.PI/2
 put(x+r*Math.cos(angle),y+r*Math.sin(angle))
 }
 }
 }else throw Error('Shape')
 if(!usable({...s,cut:points}))throw Error('W / H / X / Y / R')
 return points
}
export function meshData(s){
 if(!usable(s)||!s)throw Error('surface')
 const {A,R,xyz}=surface(s)
 const n=Math.min(640,Math.max(32,Math.ceil(A/Math.acos(1-.0005/R))))
 const snap=x=>Math.round(x*1e12)/1e12,cut=s.cut.map(([x,y])=>[snap(x),snap(y)])
 const edges=pairs(cut),xs=[...new Set([...cut.map(p=>p[0]),...Array.from({length:n+1},(_,i)=>snap(i/n))])].sort((a,b)=>a-b)
 const vertices=[],normals=[],uv=[]
 function point(x,y){
  const a=(2*x-1)*A
  vertices.push(...xyz(x,y));normals.push(Math.sin(a),Math.cos(a),0);uv.push(x,y)
 }
 for(let i=1;i<xs.length;i++){
  const a=xs[i-1],b=xs[i],m=(a+b)/2
  const lines=[()=>0,()=>1]
  for(const [[u,v],[x,y]] of edges)if(m>Math.min(u,x)&&m<Math.max(u,x))lines.push(t=>v+(y-v)*(t-u)/(x-u))
  lines.sort((p,q)=>p(m)-q(m))
  for(let j=0;j<lines.length;j+=2){
   const lo=lines[j],hi=lines[j+1]
   // Split both sides of every seam at the same polygon vertices.
   function levels(x){
    const low=lo(x),high=hi(x)
    return [low,...cut.filter(p=>p[0]===x&&p[1]>low+1e-12&&p[1]<high-1e-12).map(p=>p[1]).sort((a,b)=>a-b),high]
   }
   const left=levels(a),right=levels(b)
   for(let k=1;k<left.length;k++)if(left[k]-left[k-1]>1e-12){
    point(a,left[k-1]);point(a,left[k]);point(b,right.at(-1))
   }
   for(let k=1;k<right.length;k++)if(right[k]-right[k-1]>1e-12){
    point(a,left[0]);point(b,right[k]);point(b,right[k-1])
   }
  }
 }
 return {vertices,normals,uv}
}
export function solid(s){
 const {vertices,normals,uv}=meshData(s)
 if(!s.mm)return {vertices,normals}
 const depth=s.mm/1000,count=vertices.length/3,edges=new Map()
 const key=i=>Math.round(uv[i*2]*1e12)+','+Math.round(uv[i*2+1]*1e12)
 const outer=i=>vertices.slice(i*3,i*3+3)
 const inner=i=>outer(i).map((v,j)=>v-depth*normals[i*3+j])
 for(let i=0;i<count;i+=3){
  for(const k of [i,i+2,i+1]){
   vertices.push(...inner(k))
   for(let j=0;j<3;j++)normals.push(-normals[k*3+j])
  }
  for(const [a,b] of [[i,i+1],[i+1,i+2],[i+2,i]]){
   const x=key(a),y=key(b)
   if(!edges.delete(y+'|'+x))edges.set(x+'|'+y,[a,b])
  }
 }
 function face(a,b,c){
  const n=new T.Triangle(...[a,b,c].map(v=>new T.Vector3(...v))).getNormal(new T.Vector3()).toArray()
  vertices.push(...a,...b,...c);normals.push(...n,...n,...n)
 }
 for(const [a,b] of edges.values()){
  face(outer(b),outer(a),inner(a));face(outer(b),inner(a),inner(b))
 }
 return {vertices,normals}
}
export function shellOBJ(s){
 const {vertices}=solid(s),out=['# MADAR curved surface | millimetres','o Shell'],indices=[],ids=new Map()
 for(let i=0;i<vertices.length;i+=3){
  const v=vertices.slice(i,i+3).map(n=>+(n*1000).toFixed(7)).join(' ')
  if(!ids.has(v)){ids.set(v,ids.size+1);out.push('v '+v)}
  indices.push(ids.get(v))
 }
 for(let i=0;i<indices.length;i+=3)out.push('f '+indices.slice(i,i+3).join(' '))
 return out.join('\n')
}
export function shellLayer(scene){
 let last='',mesh
 return s=>{
  const key=JSON.stringify(s||null)
  if(key===last)return mesh
  if(mesh){scene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();mesh=null}
  last=key
  if(s){
   const {vertices,normals}=solid(s),g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
   g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
   mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:0x158799,side:T.DoubleSide,transparent:!s.mm,opacity:s.mm?1:.82,roughness:.56}))
   scene.add(mesh)
  }
  return mesh
 }
}
export function shellDXF(s){
 const {width}=surface(s)
 const out=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'ENTITIES']
 for(const [name,poly] of [['OUTER',[[0,0],[1,0],[1,1],[0,1]]],['CUT',s.cut]]){
  if(!poly.length)continue
  out.push(0,'LWPOLYLINE',100,'AcDbEntity',8,name,100,'AcDbPolyline',90,poly.length,70,1)
  for(const [u,v] of poly)out.push(10,+(u*width*1000).toFixed(5),20,+(v*s.l*1000).toFixed(5))
 }
 return [...out,0,'ENDSEC',0,'EOF',''].join('\r\n')
}
export function supports(s,rows){
 const {xyz}=surface(s),columns=rows.filter(p=>p[0]===0)
 const counts=new Map()
 for(const p of rows)if(p.host)counts.set(p.host,(counts.get(p.host)||0)+1)
 return [[0,0],[1,0],[1,1],[0,1]].map(([u,v],i)=>{
  const [x,y,z]=xyz(u,v)
  let nearest=null,gap=Infinity
  for(const p of columns){
   const d=Math.hypot(x-p[1],y-p[2]-p[5],z-p[3])
   if(d<gap){nearest=p;gap=d}
  }
  return [i+1,...[x,y,z].map(x=>+x.toFixed(6)),nearest?.mark||'',nearest?+(gap*1000).toFixed(3):'',counts.get(nearest?.mark)||0]
 })
}
export function shellUI({action,get,save,download}){
 const t=lang,title=t('سطح منحني وقص حر','Curved surface & free cut','משטח מעוגל וחיתוך חופשי')
 action(title,()=>{
  const d=document.createElement('dialog');d.id='shellTool';document.body.append(d)
  d.style.cssText='border:0;border-radius:16px;background:#f4fafb;color:#11374b;padding:14px;width:min(520px,96vw);max-height:94dvh;overflow:auto;font:14px/1.5 Arial'
  d.onclose=()=>d.remove()
  function el(parent,tag,text=''){const e=document.createElement(tag);parent.append(e);e.textContent=text;return e}
  function button(parent,label,fn,id){
   const b=el(parent,'button',label);b.onclick=fn;if(id)b.id=id
   b.style.cssText='border-radius:8px;background:#10556a;color:white;margin:3px;padding:9px;font:600 13px Arial'
   return b
  }
  const initial=get().shell
  const s=initial?structuredClone(initial):{x:0,y:5,z:0,w:12,h:3,l:8,cut:[],note:'',mm:10,density:0}
  s.mm??=0;s.density??=0
  button(d,'×',()=>d.close()).style.float='left';el(d,'strong',title)
  el(d,'div',t('السماكة للداخل. الصفر لسطح بلا سماكة. أدخل الكثافة لحساب الكتلة. خارج التحليل والحصر العام.','Thickness inward, zero for a sheet. Enter density for mass. Separate from analysis and global totals.','עובי פנימה, אפס למשטח. הזינו צפיפות למסה. מחוץ לחישוב ולסיכומים הכלליים.'))
  const form=el(d,'div');form.style.cssText='display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:7px 0'
  const inputs={}
  for(const [k,label] of Object.entries({w:t('البحر','Span','מפתח'),h:t('الصعود','Rise','גובה'),l:t('العمق','Depth','עומק'),x:'X',y:'Y',z:'Z',mm:t('سماكة','Thickness','עובי'),density:t('كثافة','Density','צפיפות')})){
   const l=el(form,'label',label+(k==='mm'?' (mm)':k==='density'?' (kg/m³)':' (m)'));l.style.minWidth='0'
   const f=inputs[k]=el(l,'input')
   Object.assign(f,{type:'number',step:'any',value:s[k],id:'shell-'+k})
   f.style.cssText='width:100%;box-sizing:border-box;display:block;padding:6px;border:1px solid #b4cfd6;border-radius:6px;font-size:16px'
   f.oninput=()=>{s[k]=f.valueAsNumber;update()}
  }
  el(d,'div',t('اضغط داخل الفرد لتحديد رؤوس الفتحة. الإغلاق تلقائي.','Tap the development to draw a hole. It closes automatically.','לחצו בפריסה לקביעת קודקודי הפתח. הסגירה אוטומטית.'))
  const cv=el(d,'canvas');cv.width=900;cv.height=360;cv.style.cssText='display:block;width:100%;touch-action:none;border-radius:8px'
  const ctx=cv.getContext('2d'),stats=el(d,'div')
  let bounds
  cv.onpointerdown=e=>{
   if(!bounds||!e.isPrimary||s.cut.length>=48)return
   const r=cv.getBoundingClientRect(),[x,y,w,h]=bounds
   const u=((e.clientX-r.left)*900/r.width-x)/w,v=1-((e.clientY-r.top)*360/r.height-y)/h
   if(u>0&&v>0&&u<1&&v<1){s.cut.push([u,v]);update()}
  }
  button(d,t('تراجع نقطة','Undo point','ביטול נקודה'),()=>{s.cut.pop();update()},'shellUndo')
  button(d,t('مسح الفتحة','Clear cut','ניקוי חיתוך'),()=>{s.cut=[];update()})
  const param=el(d,'details')
  el(param,'summary',t('فتحة بيضاوية أو مستطيلة بزوايا دائرية','Ellipse or rounded rectangle','אליפסה או מלבן מעוגל')).style='cursor:pointer;font-weight:bold;padding:10px'
  el(param,'p',t('المركز من أسفل يسار الفرد بالملم، والدوران عكس الساعة. يستبدل الفتحة الحالية بمضلع تقريبي حتى 48 رأسًا.','Center from lower left of development in mm, counterclockwise rotation. Replaces current cut with up to 48 polygon vertices.','מרכז במ״מ משמאל למטה בפריסה וסיבוב נגד כיוון השעון. מחליף את הפתח במצולע עד 48 קודקודים.'))
  const kind=el(param,'select')
  kind.add(new Option(t('بيضاوية','Ellipse','אליפסה'),'ellipse'))
  kind.add(new Option(t('مستطيلة','Rectangle','מלבן'),'rounded'))
  const dims=el(param,'div');dims.style='display:grid;grid-template-columns:repeat(2,1fr);gap:6px'
  const fields=['X mm','Y mm','W mm','H mm','R mm','θ °'].map(k=>{
   const f=el(el(dims,'label',k),'input');f.type='number';f.step='any';f.style='width:100%;padding:7px;box-sizing:border-box'
   return f
  })
  const warn=el(param,'div');warn.role='status'
  function center(){
   if(!usable({...s,cut:[]}))return
   const w=surface({...s,cut:[]}).width*1000,h=s.l*1000
   ;[w/2,h/2,w*.3,h*.25,Math.min(w,h)*.04,0].forEach((v,i)=>fields[i].value=+v.toFixed(4))
  }
  kind.onchange=()=>{fields[4].disabled=kind.value==='ellipse'}
  center();kind.onchange()
  button(param,t('توسيط وإعادة ضبط','Center and reset','מרכוז ואיפוס'),center)
  button(param,t('تطبيق الفتحة','Apply opening','החלת פתח'),()=>{
   try{
    const values=fields.map(f=>f.disabled?0:f.valueAsNumber)
    s.cut=opening(s,kind.value,...values);update()
    const [,,w,h,r]=values,exact=kind.value==='ellipse'?Math.PI*w*h/4:w*h-(4-Math.PI)*r*r
    const actual=area(s.cut)*surface(s).width*s.l*1e6
    warn.textContent='Δ A ≈ '+(100*(actual/exact-1)).toFixed(4)+' %'
   }catch(e){warn.textContent='⚠ '+e.message}
  })
  const smooth=button(d,t('تنعيم زوايا الفتحة ×٢','Smooth cut corners ×2','החלקת פינות הפתח ×2'),()=>{
   const next=smoothCut(s)
   if(next){s.cut=next;update()}
  })
  el(d,'small',t('يغيّر حدود الفتحة ومساحتها بتقسيم الحواف.','Subdivision changes the opening outline and area.','החלוקה משנה את גבולות הפתח ושטחו.'))
  const circle=button(d,t('فتحة مثمنة','Octagon','מתומן'),()=>{
   const {width}=surface(s),r=.22*Math.min(width,s.l)
   s.cut=Array.from({length:8},(_,i)=>[.5+r*Math.cos(i*Math.PI/4)/width,.5+r*Math.sin(i*Math.PI/4)/s.l]);update()
  },'shellOct')
  button(d,t('فتحة مستطيلة','Rectangle','מלבן'),()=>{
   s.cut=[[.3,.3],[.7,.3],[.7,.7],[.3,.7]];update()
  },'shellRect')
  for(const [name,shape] of [
   ['L',[[.25,.25],[.7,.25],[.7,.45],[.45,.45],[.45,.75],[.25,.75]]],
   ['T',[[.2,.6],[.4,.6],[.4,.2],[.6,.2],[.6,.6],[.8,.6],[.8,.8],[.2,.8]]]
  ])button(d,t('فتحة','Opening','פתח')+' '+name,()=>{s.cut=structuredClone(shape);update()},'shell'+name)
  for(const oval of [false,true])button(d,oval?t('بيضاوية','Oval','אליפסה'):t('دائرية','Circle','עיגול'),()=>{
   if(!usable({...s,cut:[]}))return
   const {width}=surface(s),r=.24*Math.min(width,s.l)
   s.cut=Array.from({length:48},(_,i)=>[.5+r*Math.cos(i*Math.PI/24)/width,.5+r*(oval?.6:1)*Math.sin(i*Math.PI/24)/s.l])
   update()
  },oval?'shellOval':'shellCircle')
  el(d,'small',t('الدوائر والفتحات البيضاوية تقريب من 48 ضلعًا.','Circles and ellipses use 48 segments.','עיגולים ואליפסות בקירוב של 48 צלעות.'))
  const review=el(d,'details')
  el(review,'summary',t('زوايا السطح وأقرب الأعمدة','Corners and nearest columns','פינות ועמודים קרובים'))
  el(review,'div',t('مسافة إلى رأس العمود وعدد التفاصيل المرتبطة بالعمود كله. لا تثبت وجود اتصال أو سلامة الارتكاز.','Column-top distance and total linked details per column. Does not establish a connection or bearing capacity.','מרחק לראש העמוד ומספר פרטים לכל העמוד. אין בכך אימות חיבור או תסבולת.'))
  const report=el(review,'div')
  const note=el(d,'input');note.placeholder=t('ملاحظة للمراجع','Reviewer note','הערת ביקורת');note.value=s.note||'';note.maxLength=180
  note.style.cssText='width:100%;box-sizing:border-box;padding:7px;margin:6px 0;font-size:16px'
  note.oninput=()=>s.note=note.value
  el(d,'small',t('DXF للوجه الخارجي فقط · OBJ بالملليمتر','DXF outer face only · OBJ in mm','DXF לפנים החיצוניים בלבד · OBJ במ״מ'))
  const controls=el(d,'div')
  button(controls,t('حفظ السطح','Save surface','שמירה'),()=>{save(s);d.close()},'shellApply').style.background='#00785e'
  button(controls,'DXF',()=>download('dxf',shellDXF(s)),'shellDXF')
  button(controls,'CSV',()=>download('csv',['corner,x_m,y_m,z_m,column,top_gap_mm,column_details',...supports(s,get()).map(r=>r.join(','))].join('\n')))
  button(controls,'OBJ',()=>download('obj',shellOBJ(s)),'shellObj')
  button(controls,t('كميات','Quantities','כמויות'),()=>{
   const {net,volume,mass}=surface(s)
   download('csv','outside_m2,thickness_mm,volume_m3,density_kg_m3,mass_kg\n'+[net,s.mm,volume,s.density||'',s.density?mass:''].join(','))
  },'shellTotals')
  button(controls,'JSON',()=>download('json',JSON.stringify({type:'MADAR-SURFACE-1',surface:s})))
  const file=el(d,'input');file.type='file';file.accept='.json';file.hidden=true
  button(d,t('استيراد سطح','Import surface','ייבוא משטח'),()=>file.click())
  file.onchange=async()=>{
   try{
    const f=file.files[0];if(f.size>50000)throw Error()
    const data=JSON.parse(await f.text())
    if(data.type!=='MADAR-SURFACE-1'||!data.surface||!usable(data.surface))throw Error()
    const a=data.surface;a.mm??=0;a.density??=0
    for(const k in inputs)inputs[k].value=s[k]=a[k]
    s.cut=a.cut;note.value=s.note=a.note||'';update()
   }catch{alert(t('ملف غير صالح','Invalid file','קובץ לא תקין'))}
   file.value=''
  }
  if(initial)button(d,t('إزالة السطح','Remove surface','הסרת משטח'),()=>{save(null);d.close()},'shellRemove')
  function update(){
   const shape=usable({...s,cut:[]}),valid=usable(s)
   bounds=null;report.replaceChildren()
   ctx.fillStyle='#0f2f43';ctx.fillRect(0,0,900,360)
   circle.disabled=!shape;smooth.disabled=!smoothCut(s)
   for(const b of controls.children){b.disabled=!valid;b.style.opacity=valid?1:.35}
   if(shape){
    const {width,R,net}=surface(s),scale=Math.min(868/width,328/s.l),w=width*scale,h=s.l*scale,x=(900-w)/2,y=(360-h)/2
    bounds=[x,y,w,h];ctx.fillStyle='#5fd8c1';ctx.fillRect(...bounds)
    ctx.beginPath()
    for(const [u,v] of s.cut)ctx.lineTo(x+u*w,y+(1-v)*h)
    ctx.closePath();ctx.fillStyle='#0f2f43';ctx.fill();ctx.lineWidth=4;ctx.strokeStyle=valid?'white':'#c92d31';ctx.stroke()
    for(const [u,v] of s.cut){ctx.beginPath();ctx.arc(x+u*w,y+(1-v)*h,6,0,Math.PI*2);ctx.fillStyle='white';ctx.fill()}
    stats.textContent='R '+R.toFixed(3)+' m · '+width.toFixed(3)+' × '+s.l+' m · '+net.toFixed(3)+' m²'
    if(valid){
     const {volume,mass}=surface(s)
     stats.textContent+=' · '+volume.toFixed(6)+' m³'+(s.density?' · '+mass.toFixed(2)+' kg':'')
    }
    if(valid)for(const [i,,,,id,gap,num] of supports(s,get()))el(report,'div',id?'#'+i+' · P'+id+' · '+gap+' mm · '+num:'#'+i+' —')
   }
   if(!valid)stats.textContent=!shape&&usable({...s,cut:[],mm:0,density:0})?t('السماكة أقل من نصف القطر، والكثافة بين 0 و50000','Thickness below radius, density 0–50000','עובי קטן מהרדיוס, צפיפות 0–50000'):shape?t('اختر 3–48 نقطة دون تقاطع أو تكرار أو استقامة متتالية','Use 3–48 points without crossings, repeats or straight triples','בחרו 3–48 נקודות ללא חציות, כפילות או שלשות ישרות'):t('تحقق من الأبعاد، الصعود حتى نصف البحر','Check sizes, rise ≤ half span','בדקו מידות, גובה עד חצי המפתח')
  }
  update();d.showModal()
 })
}
export function scheduleShell(s){
 const {net,volume,mass}=surface(s)
 const row=Array(27).fill('')
 row.splice(0,9,'SHELL',s.x,s.y,s.z,s.w,s.h,s.l,'CYLINDER',volume)
 row[22]='S1';row[24]=net;row[25]=s.mm||0;row[26]=s.mm&&s.density?mass:''
 return row.join(',')
}
export function shopFiles(s,rows){
 if(!s?.mm||!usable(s))throw Error('Missing thickness')
 const {R,A,width,net,volume,mass}=surface(s)
 const cut=s.cut.map(([u,v],i)=>[i+1,+(u*width*1000).toFixed(5),+(v*s.l*1000).toFixed(5)])
 return [
 ['REVIEW.txt','REVIEW ONLY - NOT MACHINE INSTRUCTIONS\nOuter face development in mm. No neutral-axis, springback, kerf or tooling compensation. Validate material, supports, bend method and dimensions before fabrication. OBJ uses mm. S1 is separate from frame NC files.'],
 ['S1-outer.dxf',shellDXF(s)],['S1-mm.obj',shellOBJ(s)],
 ['S1-geometry.csv','radius_outer_mm,radius_inner_mm,arc_deg,outer_arc_mm,depth_mm,thickness_mm,net_outer_m2,volume_m3,density_kg_m3,mass_kg\n'+[R*1000,R*1000-s.mm,2*A*180/Math.PI,width*1000,s.l*1000,s.mm,net,volume,s.density||'',s.density?mass:''].join(',')],
 ['S1-opening.csv',['vertex,outer_arc_mm,depth_mm',...cut.map(r=>r.join(','))].join('\n')],
 ['S1-corners.csv',['corner,x_m,y_m,z_m,column,top_gap_mm,column_details',...supports(s,rows).map(r=>r.join(','))].join('\n')],
 ['S1.json',JSON.stringify({type:'MADAR-SURFACE-1',surface:s})]]
}
