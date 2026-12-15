const rad=Math.PI/180
const round=v=>+v.toFixed(6)
const mm=v=>round(v*1000)
// Trim the two incident centerlines in their shared plane.
export function corners(pts,kind,size,steps){
 const delta=(p,q)=>p.map((v,i)=>v-q[i]),shift=(p,u,k)=>p.map((v,i)=>v+u[i]*k)
 const lengths=pts.slice(1).map((q,i)=>Math.hypot(...delta(q,pts[i])))
 if(!(size>0)||!Number.isInteger(steps)||steps<2||steps>48||lengths.some(l=>l<.001))throw Error('trim')
 let previous=0,exact=lengths.reduce((v,w)=>v+w,0)
 const result=[pts[0]]
 for(let i=1;i<pts.length-1;i++){
  const p=pts[i],unit=(q,l)=>delta(q,p).map(x=>x/l)
  const u=unit(pts[i-1],lengths[i-1]),v=unit(pts[i+1],lengths[i])
  const cos=u.reduce((s,x,j)=>s+x*v[j],0)
  if(cos<-.999999999){result.push(p);previous=0;continue}
  if(cos>.999999999)throw Error('trim')
  const theta=Math.acos(cos),turn=Math.PI-theta
  const d=kind==='round'?size/Math.tan(theta/2):size
  if(previous+d>lengths[i-1]-.001||d>lengths[i]-.001)throw Error('trim')
  const a=shift(p,u,d),b=shift(p,v,d)
  result.push(a)
  exact-=2*d
  if(kind==='round'){
   const center=shift(p,u.map((x,j)=>x+v[j]),size/Math.sin(theta))
   const first=delta(a,center),last=delta(b,center)
   for(let j=1;j<steps;j++){
    const k=turn*j/steps
    result.push(center.map((x,l)=>x+(first[l]*Math.sin(turn-k)+last[l]*Math.sin(k))/Math.sin(turn)))
   }
   exact+=size*turn
  }else exact+=Math.hypot(...delta(a,b))
  result.push(b);previous=d
 }
 result.push(pts.at(-1))
 if(result.length>241)throw Error('points')
 return {path:result,exact}
}
export function route({mode,points,radius,start,sweep,rise,n,origin,tilt,heading,mirror,corner='none',trim,steps}){
 let raw=points,exact=0
 if(mode!=='poly'){
  if(!Number.isInteger(n)||n<2||n>240||radius<=0||!sweep||Math.abs(sweep)/n>90||Math.abs(sweep)>360&&(!rise||mode!=='helix'))throw Error('curve')
  const height=mode==='helix'?rise:0
  raw=Array.from({length:n+1},(_,i)=>{
   const a=(start+sweep*i/n)*rad
   return [radius*Math.cos(a),height*i/n,radius*Math.sin(a)]
  })
  exact=Math.hypot(radius*sweep*rad,height)
 }
 if(!Array.isArray(raw)||raw.length<2||raw.length>241)throw Error('points')
 const ct=Math.cos(tilt*rad),st=Math.sin(tilt*rad),c=Math.cos(heading*rad),s=Math.sin(heading*rad)
 const path=raw.map(p=>{
  if(p.length!==3||!p.every(Number.isFinite))throw Error('points')
  const [x,y,z]=p,side=(z*ct-y*st)*(mirror?-1:1)
  const q=[origin[0]+x*c+side*s,origin[1]+y*ct+z*st,origin[2]-x*s+side*c]
  if(q.some(x=>!Number.isFinite(x)||Math.abs(x)>500))throw Error('range')
  return q
 })
 if(mode==='poly'&&corner!=='none')return corners(path,corner,trim/1000,corner==='round'?steps:2)
 return {path,exact}
}
export function pathMembers(path,width,height,profile,group){
 const edges=new Set()
 return path.slice(1).map((p,i)=>{
  const a=path[i],d=p.map((v,j)=>v-a[j]),length=Math.hypot(...d)
  const key=[a,p].map(v=>v.map(round).join(',')).sort().join('|')
  if(length<.001||edges.has(key))throw Error('edge')
  edges.add(key)
  const row=[1,a[0]+d[0]/2,a[1]+d[1]/2-height/2,a[2]+d[2]/2,length,height,width]
  if(profile)row.push(profile)
  return Object.assign(row,{angle:Math.atan2(-d[2],d[0])/rad,pitch:Math.atan2(d[1],Math.hypot(d[0],d[2]))/rad,group,stage:0})
 })
}
export function mats(p,cover,d,step,group){
 if(!p||p[0]!==3||p.role||p.pitch||p.windowCut||p.holes?.length||![cover,d,step].every(v=>v>=1&&Number.isFinite(v)))throw Error('slab')
 const [w,h,l]=p.slice(4,7).map(mm)
 if(h<=2*cover+4*d||Math.min(w,l)<=2*cover+2*d)throw Error('cover')
 const count=v=>1+Math.ceil((v-2*cover-d)/step)
 const n=count(l),m=count(w)
 if(Math.max(n,m)>50||n*d>l-2*cover||m*d>w-2*cover)throw Error('bars')
 return [cover,h-cover-2*d].map(delta=>{
  const y=p[2]+delta/1000
  return Object.assign([9,p[1],y,p[3],p[4],2*d/1000,p[6],null,[p[1],y,p[3],w,l,h,cover,d,n,m,1,1,1]],{angle:p.angle||0,group,stage:0})
 })
}
function dxf(path){
 const out=[0,'SECTION',2,'HEADER',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'ENTITIES']
 for(let i=1;i<path.length;i++){
  out.push(0,'LINE',8,'AXIS')
  for(const [k,p] of [path[i-1],path[i]].entries())out.push(10+k,mm(p[0]),20+k,mm(p[2]),30+k,mm(p[1]))
 }
 return [...out,0,'ENDSEC',0,'EOF',''].join('\r\n')
}
export function pathUI({action,t,get,profiles,valid,save,download,totals}){
 const title=t('مسارات ثلاثية الأبعاد','3D paths','מסלולי תלת־ממד')
 function dialog(label){
  const d=document.createElement('dialog');document.body.append(d)
  d.onclose=()=>d.remove()
  d.style.cssText='width:min(540px,96vw);max-height:93dvh;overflow:auto;padding:14px;border:none;border-radius:16px;background:#f4fafb;color:#17384b;font:14px/1.5 Arial'
  const make=(root,tag,text='')=>{const e=document.createElement(tag);e.textContent=text;root.append(e);return e}
  function button(text,go,id){
   const b=make(d,'button',text);b.type='button';b.onclick=go;b.id=id||''
   b.style.cssText='background:#105268;color:white;border-radius:8px;padding:10px;margin:4px;font-size:14px'
   return b
  }
  button('×',()=>d.close()).style.float='left'
  make(d,'h3',label)
  const grid=make(d,'div');grid.style.cssText='display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px'
  const input=(name,id,value,options)=>{
   const l=make(grid,'label',name),e=make(l,options?'select':'input')
   e.id='path-'+id;e.style.cssText='display:block;width:100%;box-sizing:border-box;border:1px solid #a7c6d1;border-radius:7px;font:16px Arial;padding:7px;color:#12344b;background:white'
   if(options)options.forEach(([key,text])=>e.add(new Option(text,key)))
   else Object.assign(e,{type:'number',required:true,step:'any'})
   e.value=value;return e
  }
  d.showModal()
  return {d,make,button,grid,input}
 }
 const errors={trim:t('راجع نصف القطر أو مسافة الشطف وأطوال القطع','Check radius or chamfer setback and segment lengths','בדקו רדיוס או קטימה ואורכי מקטעים'),curve:t('راجع نصف القطر والزاوية وعدد القطع','Check radius, sweep and segment count','בדקו רדיוס, זווית ומספר מקטעים'),points:t('أدخل نقطتين إلى 241 نقطة','Enter 2–241 points','הזינו 2–241 נקודות'),edge:t('قطعة مكررة أو أقصر من 1 ملم','Duplicate or sub-mm segment','מקטע כפול או קצר ממ״מ'),cover:t('لا توجد مساحة كافية للغطاء والطبقتين','Insufficient space for cover and two mats','אין מקום לכיסוי ושתי רשתות'),bars:t('راجع التباعد، حتى 50 قضيبًا بالاتجاه','Check spacing, up to 50 bars per direction','בדקו מרווח, עד 50 מוטות לכיוון')}
 const invalid=t('راجع القياسات وحدود المشروع','Check dimensions and model limits','בדקו מידות ומגבלות המודל')
 const group=()=>1+Math.max(0,...get().map(p=>p.group||0))
 action(title,()=>{
  const {d,make,button,grid,input}=dialog(title)
  d.id='pathTool'
  const mode=input(t('المسار','Path','מסלול'),'mode','poly',[['poly',t('متعدد النقاط','Polyline','קו שבור')],['arc',t('قوس','Arc','קשת')],['helix',t('حلزون','Helix','סליל')]])
  const profile=input(t('المقطع','Profile','חתך'),'profile','',[['',t('مستطيل','Rectangle','מלבן')],...Object.keys(profiles).map(p=>[p,p])])
  const text=make(grid,'textarea');text.id='path-points';text.dir='ltr';text.value='0, 0, 0\n4, 0, 0\n6, 1, 2';text.rows=3
  text.style.cssText='grid-column:1/-1;font:16px monospace;border-radius:7px;padding:8px;width:100%;box-sizing:border-box'
  const help=make(grid,'small',t('نقطة X,Y,Z بالمتر في كل سطر','One X,Y,Z point per line in metres','נקודת X,Y,Z במטרים בכל שורה'));help.style.gridColumn='1/-1'
  const corner=input(t('الزوايا','Corners','פינות'),'corner','none',[['none','—'],['round',t('تدوير','Fillet','עיגול')],['chamfer',t('شطف','Chamfer','קטימה')]])
  const f={}
  for(const [id,label,v] of [
   ['trim',t('نصف القطر أو الشطف','Radius or setback','רדיוס או קטימה')+' mm',300],['steps',t('قطع الزاوية','Corner segments','מקטעים בפינה'),6],
   ['radius',t('نصف القطر','Radius','רדיוס')+' m',3],['n',t('القطع','Segments','מקטעים')+' 2–240',24],
   ['start',t('البداية','Start','התחלה')+' °',0],['sweep',t('زاوية القوس','Sweep','זווית')+' °',180],['rise',t('الصعود','Rise','עלייה')+' m',3],
   ['width',t('العرض','Width','רוחב')+' mm',150],['height',t('الارتفاع','Height','גובה')+' mm',250],
   ['x','X₀ m',0],['y','Y₀ m',0],['z','Z₀ m',0],['tilt',t('ميل المستوى','Plane tilt','הטיית מישור')+' °',0],
   ['heading',t('الدوران','Rotation','סיבוב')+' °',0]])f[id]=input(label,id,v)
  const mirror=input(t('انعكاس محلي','Local reflection','שיקוף מקומי'),'mirror','0',[[0,'—'],[1,'Z → −Z']])
  const cv=make(d,'canvas');cv.width=800;cv.height=310;cv.style.cssText='width:100%;border-radius:10px;margin-top:8px'
  const stats=make(d,'div')
  make(d,'small',t('قطع مستقيمة مجمّعة. راجع التقاء الأطراف والتداخلات. تصدير المحاور بالملم وارتفاع Z في DXF.','Grouped straight segments. Review joints and overlaps. DXF axis lines in mm, Z up.','מקטעים ישרים מקובצים. בדקו חיבורים וחפיפות. צירים במ״מ, גובה Z ב־DXF.'))
  make(d,'br')
  let batch,path
  const add=button(t('إضافة المجموعة','Add group','הוספת קבוצה'),()=>{if(batch&&save(batch))d.close()},'pathApply')
  const cad=button('DXF',()=>download('dxf',dxf(path)),'pathDXF')
  const list=button('CSV',()=>download('csv',['segment,X1_m,Y1_m,Z1_m,X2_m,Y2_m,Z2_m,length_mm,angle_deg,pitch_deg',...batch.map((p,i)=>[i+1,...path[i],...path[i+1],mm(p[4]),p.angle,p.pitch].map(round).join(','))].join('\n')),'pathCSV')
  function update(){
   const ctx=cv.getContext('2d');ctx.fillStyle='#102f44';ctx.fillRect(0,0,800,310)
   batch=null;add.disabled=cad.disabled=list.disabled=true
   text.hidden=help.hidden=corner.parentElement.hidden=mode.value!=='poly'
   f.trim.parentElement.hidden=text.hidden||corner.value==='none'
   f.steps.parentElement.hidden=text.hidden||corner.value!=='round'
   for(const k of ['radius','n','start','sweep','rise'])f[k].parentElement.hidden=mode.value==='poly'||k==='rise'&&mode.value!=='helix'
   f.width.disabled=f.height.disabled=!!profile.value
   if(profile.value)[f.height.value,f.width.value]=profiles[profile.value]
   try{
    const values={}
    for(const [k,e] of Object.entries(f)){
     if(!e.parentElement.hidden&&!e.checkValidity())throw Error()
     values[k]=e.valueAsNumber
    }
    const {x,y,z,width,height}=values
    const data=route({...values,corner:corner.value,mode:mode.value,origin:[x,y,z],mirror:mirror.value==='1',points:text.value.trim().split(/\n+/).map(l=>l.trim().split(/\s*,\s*|\s+/).map(x=>x===''?NaN:Number(x)))})
    path=data.path
    const rows=pathMembers(path,width/1000,height/1000,profile.value,group())
    if(!valid(get().concat(rows))||rows[0].group>=1e9)throw Error()
    const L=rows.reduce((v,p)=>v+p[4],0),mass=rows.reduce((v,p)=>v+totals(p)[1],0)
    stats.textContent=rows.length+' × · Σ L '+mm(L)+' mm'+(data.exact?' · Δ '+mm(data.exact-L)+' mm':'')+(mass?' · '+mass.toFixed(2)+' kg':'')
    const flat=path.map(([x,y,z])=>[x-.55*z,-y+.32*x+.43*z])
    const bounds=[0,1].map(i=>flat.map(p=>p[i])),[u,v]=bounds.map(a=>Math.min(...a))
    const scale=Math.min(720/(Math.max(...bounds[0])-u||1),230/(Math.max(...bounds[1])-v||1))
    ctx.beginPath();ctx.strokeStyle='#46dfc2';ctx.lineWidth=5
    flat.forEach(([x,y])=>ctx.lineTo(40+(x-u)*scale,40+(y-v)*scale));ctx.stroke()
    flat.forEach(([x,y],i)=>{ctx.fillStyle=i?'white':'#ff9d46';ctx.beginPath();ctx.arc(40+(x-u)*scale,40+(y-v)*scale,i?3:8,0,2*Math.PI);ctx.fill()})
    batch=rows;add.disabled=cad.disabled=list.disabled=false
   }catch(e){stats.textContent=errors[e.message]||invalid}
  }
  grid.oninput=update;update()
 })
 const label=t('تسليح البلاطة بطبقتين','Two-layer slab reinforcement','זיון תקרה בשתי שכבות')
 action(label,()=>{
  const {d,make,button,grid,input}=dialog(label)
  const slabs=get().filter(p=>p[0]===3&&!p.role&&!p.pitch&&!p.windowCut&&!p.holes?.length)
  if(!slabs.length)return make(d,'p',t('أضف بلاطة مستطيلة أولاً','Add a rectangular slab first','הוסיפו תחילה תקרה מלבנית'))
  const target=input(t('البلاطة','Slab','תקרה'),'slab',0,slabs.map((p,i)=>[i,'P'+p.mark+' · '+p[4]+' × '+p[6]]))
  const cover=input(t('الغطاء','Cover','כיסוי')+' mm','cover',''),dia=input('Ø mm','dia',''),step=input(t('التباعد الأقصى','Maximum spacing','מרווח מרבי')+' mm','step','')
  const info=make(d,'p')
  make(d,'p',t('توزيع هندسي فقط دون حساب المقاومة. الشبكتان مستقلتان بعد الإضافة.','Geometry only, no resistance check. Mats remain independent after creation.','גאומטריה בלבד ללא בדיקת חוזק. הרשתות נשארות עצמאיות לאחר הוספה.'))
  let rows
  const add=button(t('إضافة الشبكتين','Add mats','הוספת רשתות'),()=>{if(rows&&save(rows))d.close()},'matAdd')
  function update(){
   add.disabled=true;rows=null
   try{
    const result=mats(slabs[target.value],+cover.value,+dia.value,+step.value,group())
    if(!valid(get().concat(result))||result[0].group>=1e9)throw Error()
    if(get().some(p=>p[0]===9&&result.some(q=>Math.hypot(p[1]-q[1],p[2]-q[2],p[3]-q[3])<1e-6)))throw Error()
    const [,,,w,l,,c,d,n,m]=result[0][8]
    info.textContent='2 × ('+n+' + '+m+') · '+round(2*(n*(w-2*c)+m*(l-2*c))/1000)+' m · Δ '+round((l-2*c-d)/(n-1))+' / '+round((w-2*c-d)/(m-1))+' mm'
    rows=result;add.disabled=false
   }catch(e){info.textContent=errors[e.message]||invalid}
  }
  grid.oninput=update;update()
 })
}
