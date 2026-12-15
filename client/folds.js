import {review} from './plateReview.js'
import * as T from './three.module.js'
const round=x=>+x.toFixed(5)
const degrees=Math.PI/180
function overlaps(points){
 const sign=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x)
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length]
  for(let j=i+2;j<points.length;j++){
   if(!i&&j===points.length-1)continue
   const c=points[j],d=points[(j+1)%points.length]
   if([0,1].some(k=>Math.max(a[k],b[k])+1e-8<Math.min(c[k],d[k])||Math.max(c[k],d[k])+1e-8<Math.min(a[k],b[k])))continue
   if(sign(a,b,c)*sign(a,b,d)<=1e-10&&sign(c,d,a)*sign(c,d,b)<=1e-10)return true
  }
 }
 return false
}
export function foldPlan(p){
 const {lengths,turns,t,r,k,depth,x,y,z,rotation}=p
 if(!Array.isArray(lengths)||!Array.isArray(turns)||lengths.length<2||lengths.length>13||turns.length!==lengths.length-1||
 ![...lengths,...turns,t,r,k,depth,x,y,z,rotation].every(Number.isFinite)||
 lengths.some(a=>a<1||a>50000)||turns.some(a=>Math.abs(a)>170||Math.abs(a)<1)||
 t<.1||t>500||r<.1||r>10000||depth<1||depth>50000||k<0||k>1||Math.max(Math.abs(x),Math.abs(y),Math.abs(z))>500||Math.abs(rotation)>360)throw Error('input')
 const left=[],right=[],bends=[]
 let u=0,v=0,a=0,flat=0
 function push(){
  left.push([u-Math.sin(a)*t/2,v+Math.cos(a)*t/2])
  right.push([u+Math.sin(a)*t/2,v-Math.cos(a)*t/2])
 }
 push()
 for(const [i,L] of lengths.entries()){
  flat+=L;u+=L*Math.cos(a);v+=L*Math.sin(a);push()
  if(i===turns.length)break
  const angle=turns[i]*degrees,R=Math.sign(angle)*(r+t/2),initial=a
  const cx=u-R*Math.sin(a),cy=v+R*Math.cos(a)
  const allowance=Math.abs(angle)*(r+k*t),segments=Math.ceil(Math.abs(turns[i])/6)
  bends.push([i+1,turns[i],flat,flat+allowance/2,flat+allowance,allowance])
  flat+=allowance
  for(let j=1;j<=segments;j++){
   a=initial+angle*j/segments
   u=cx+R*Math.sin(a);v=cy-R*Math.cos(a);push()
  }
 }
 const outline=left.concat(right.reverse())
 if(overlaps(outline))throw Error('overlap')
 const holes=drillGrid(p)
 const net=(flat*depth-holes.reduce((s,[,,r])=>s+Math.PI*r*r,0))/1e6
 return {holes,net,outline,bends,flat,area:flat*depth/1e6,volume:flat*depth*t/1e9}
}
export function foldDXF(p){
 const {flat,bends}=foldPlan(p)
 const out=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'ENTITIES',0,'LWPOLYLINE',100,'AcDbEntity',8,'OUTER',100,'AcDbPolyline',90,4,70,1]
 for(const [x,y] of [[0,0],[flat,0],[flat,p.depth],[0,p.depth]])out.push(10,round(x),20,y)
 for(const [,angle,,x] of bends)out.push(0,'LINE',100,'AcDbEntity',8,angle>0?'BEND_UP':'BEND_DOWN',100,'AcDbLine',10,round(x),20,0,30,0,11,round(x),21,p.depth,31,0)
 for(const [x,z,r] of drillGrid(p))out.push(0,'CIRCLE',100,'AcDbEntity',8,'HOLES',100,'AcDbCircle',10,round(x),20,round(z),30,0,40,r)
 return [...out,0,'ENDSEC',0,'EOF',''].join('\r\n')
}
export function foldGeometry(p){
 const {outline,holes}=foldPlan(p)
 if(holes.length)return pierced(p,outline,holes)
 const g=new T.ExtrudeGeometry(new T.Shape(outline.map(([x,y])=>new T.Vector2(x,y))),{depth:p.depth,bevelEnabled:false})
 return g.scale(.001,.001,.001)
}
export function foldLayer(scene){
 const group=new T.Group()
 scene.add(group)
 let last=''
 return rows=>{
  const key=JSON.stringify(rows)
  if(key===last)return group
  group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});group.clear()
  for(const p of rows){
   const m=new T.Mesh(foldGeometry(p),new T.MeshStandardMaterial({color:0x168c94,roughness:.58}))
   m.position.set(p.x,p.y,p.z);m.rotation.y=p.rotation*degrees
   m.add(new T.LineSegments(new T.EdgesGeometry(m.geometry,12),new T.LineBasicMaterial({color:0x143449})))
   group.add(m)
  }
  last=key
  return group
 }
}
export function readFolds(rows=[]){
 if(!Array.isArray(rows)||rows.length>60)throw Error('fold count')
 return rows.map(p=>{
  foldPlan(p)
  const {lengths,turns,t,r,k,depth,x,y,z,rotation}=p
  return {lengths,turns,t,r,k,depth,x,y,z,rotation,grid:p.grid||[0,0,18,40,100]}
 })
}
function draw(cv,p,plan){
 const ctx=cv.getContext('2d')
 ctx.fillStyle='#102c40';ctx.fillRect(0,0,900,380)
 if(!plan)return
 const {outline,bends,flat}=plan
 const coords=outline.flatMap(([x,y])=>[[x,y,0],[x,y,p.depth]])
 const project=([x,y,z])=>[x-.55*z,-y+.25*x+.4*z]
 const pts=coords.map(project)
 const bounds=[0,1].map(i=>pts.map(q=>q[i]))
 const [x,y]=bounds.map(a=>Math.min(...a))
 const scale=Math.min(420/(Math.max(...bounds[0])-x),310/(Math.max(...bounds[1])-y))
 const faces=[]
 function face(vertices,color){
  faces.push({vertices,color,depth:vertices.reduce((s,i)=>s+coords[i][0]*.55+coords[i][1]*.5375+coords[i][2],0)/vertices.length})
 }
 const front=outline.map((_,i)=>2*i)
 face(front,'#74e4d1');face(front.map(i=>i+1),'#46cdbf')
 for(const i of front){
  const j=(i+2)%pts.length
  face([i,i+1,j+1,j],i%4?'#198e9a':'#259daa')
 }
 for(const f of faces.sort((a,b)=>a.depth-b.depth)){
  ctx.beginPath()
  for(const i of f.vertices)ctx.lineTo(24+(pts[i][0]-x)*scale,25+(pts[i][1]-y)*scale)
  ctx.closePath();ctx.fillStyle=f.color;ctx.fill();ctx.strokeStyle='#083941';ctx.stroke()
 }
 const sc=Math.min(380/flat,265/p.depth),w=flat*sc,h=p.depth*sc
 const l=690-w/2,b=180-h/2
 ctx.fillStyle='#e6f2fa';ctx.fillRect(l,b,w,h)
 for(const [,angle,lo,mid,hi] of bends){
  ctx.fillStyle=angle>0?'#62ddbb':'#ffb36c';ctx.fillRect(l+lo*sc,b,(hi-lo)*sc,h)
  ctx.fillStyle='#17334a';ctx.fillRect(l+mid*sc,b,2,h)
 }
 for(const [x,z,r] of plan.holes){
  ctx.fillStyle='#102c40';ctx.beginPath();ctx.arc(l+x*sc,b+z*sc,r*sc,0,2*Math.PI);ctx.fill()
 }
 ctx.font='20px Arial';ctx.textAlign='center';ctx.fillStyle='white'
 ctx.fillText(round(flat)+' × '+p.depth+' mm',690,354)
}
export function foldUI({action,get,save,download}){
 const tr=(a,e,h)=>({ar:a,he:h}[document.documentElement.lang]||e)
 const title=tr('صفائح مطوية','Bent plates','פלטות מכופפות')
 action(title,()=>{
  const rows=get(),d=document.createElement('dialog')
  d.id='foldPanel'
  d.innerHTML=`<style>
  #foldPanel{box-sizing:border-box;width:min(530px,96vw);max-height:92dvh;overflow:auto;border:none;border-radius:16px;background:#f5f9fc;color:#123247;padding:16px;font:14px/1.6 system-ui}
  #foldPanel::backdrop{background:#06182788}
  #foldPanel :is(button,input,select){background:white;color:#17374a;border:1px solid #c4d6e2;padding:8px;border-radius:8px;min-height:40px;font:inherit;box-sizing:border-box}
  #foldPanel input{width:100%;direction:ltr}
  #foldPanel label{min-width:0}
  #foldPanel canvas{display:block;position:static;width:100%;height:auto;border-radius:10px;margin:10px 0}
  #foldPanel button:disabled{opacity:.4}
  #foldPanel #foldSave{background:#087779;color:white}
  #foldPanel table{width:100%;text-align:center;font-size:13px}
  </style><button style="float:inline-end">×</button><strong>${title}</strong><br>
  <select><option value="-1">+ ${tr('جديدة','New','חדשה')}</option>${rows.map((p,i)=>'<option value="'+i+'">FP-'+(i+1)+' · '+p.t+' mm</option>').join('')}</select>
  <div dir="ltr" style="display:flex;gap:5px;margin-top:8px">${['L','U','Z','Ω'].map(s=>'<button class="profile">'+s+'</button>').join('')}</div>
  <canvas width="900" height="380"></canvas>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:7px"></div>
  <fieldset style="border:1px solid #c4d6e2;border-radius:10px;margin:12px 0;min-width:0">
  <legend>${tr('ثقوب الوصلة • الجزء الأول','Connection holes • first leg','חורי חיבור • מקטע ראשון')}</legend>
  <button id="autoH">${tr('توزيع مركزي','Center pattern','פריסה ממורכזת')}</button>
  <button id="clearH">${tr('بلا ثقوب','No holes','ללא חורים')}</button>
  <label style="display:block">${tr('أعمدة، صفوف، قطر، تباعد X ثم Z بالملم','Columns, rows, diameter, X and Z pitch (mm)','עמודות, שורות, קוטר, מרווח X ואז Z במ״מ')}<input id="gridH" value="0,0,18,40,100"></label></fieldset>
  <article aria-live="polite"></article>
  <p>${tr('الأطوال المستقيمة بين نقاط التماس بالملم، مفصولة بفواصل. زاوية موقّعة لكل ثنية. K افتراضي للمراجعة. خارج تحليل المنشأ العام، ولا يصلح للتشغيل المباشر.','Comma-separated straight tangent lengths in mm. One signed angle per bend. Verify default K. Excluded from global analysis. No direct machine use.','אורכים ישרים בין נקודות השקה במ״מ, מופרדים בפסיקים. זווית עם סימן לכל כיפוף. יש לאמת K. מחוץ לניתוח הכולל וללא הפעלה ישירה.')}</p>
  <button id="foldSave">${tr('حفظ','Save','שמירה')}</button> <button id="foldDXF">DXF</button> <button id="foldCSV">CSV</button> <button id="holeCSV">${tr("مراكز الثقوب","Hole centers","מרכזי חורים")} CSV</button> <button id="foldDelete">${tr('حذف','Delete','מחיקה')}</button>
  <button id="mirrorB">${tr('عكس الثنيات','Reverse bends','היפוך כיפופים')}</button>
  <button id="sheetB">${tr('لوحة الأبعاد','Dimension sheet','גיליון מידות')} SVG</button>
  <details><summary>${tr('نسخ خطي للقيم المعروضة','Linear copies of current values','העתקה קווית של הערכים המוצגים')}</summary>
  <select id="axisB"><option>X</option><option>Y</option><option selected>Z</option></select>
  <label>${tr('عدد النسخ','Copies','עותקים')}<input id="countB" type="number" min="1" max="59" value="2"></label>
  <label>Δ mm<input id="stepB" type="number" value="1000"></label>
  <button id="copiesB">${tr('إضافة النسخ فقط','Add copies only','הוספת עותקים בלבד')}</button>
  <small>60 ${tr('صفيحة كحد أقصى','plates maximum','פלטות לכל היותר')}</small></details>
  <hr><b>${tr('الصفائح المحفوظة','Saved plates','פלטות שמורות')} · ${rows.length}</b><br>
  <button id="listB">${tr('حصر مجمّع','Grouped list','רשימה מקובצת')} CSV</button> <button id="objB">3D OBJ</button>
`
  const q=s=>d.querySelector(s),sel=q('select'),fields={}
  for(const [key,label] of Object.entries({lengths:tr('الأطوال','Lengths','אורכים'),turns:tr('الزوايا','Angles','זוויות')+' °',depth:tr('عرض الفرد','Blank width','רוחב פריסה'),t:tr('السماكة','Thickness','עובי'),r:tr('نصف القطر الداخلي','Inside radius','רדיוס פנימי'),k:'K',x:'X (m)',y:'Y (m)',z:'Z (m)',rotation:'↻ Y (°)'})){
   const l=document.createElement('label'),f=document.createElement('input')
   l.textContent=label+(['lengths','depth','t','r'].includes(key)?' (mm)':'')
   fields[key]=f;f.id='fold_'+key;l.append(f);q('div+canvas+div').append(l)
  }
  let p,plan
  const resetReview=review(d,tr,download,()=>[p,plan])
  function update(){
   plan=null
   try{
    p={}
    for(const [k,f] of Object.entries(fields)){
     const s=f.value.trim()
     p[k]=['lengths','turns'].includes(k)?s.split(/[,،]/).map(Number):s?Number(s):NaN
    }
    p.grid=q('#gridH').value.split(/[,،]/).map(x=>x.trim()?Number(x):NaN)
    plan=foldPlan(p)
    q('article').innerHTML='<b dir="ltr">'+round(plan.flat)+' × '+p.depth+' mm · '+round(plan.area)+' m²</b><table><tr><th>#</th><th>°</th><th>'+tr('المركز','Center','מרכז')+' mm</th><th>'+tr('بدل الثني','Allowance','תוספת')+' mm</th></tr>'+plan.bends.map(([i,a,,m,,b])=>'<tr><td>'+i+'</td><td dir="ltr">'+a+'</td><td>'+round(m)+'</td><td>'+round(b)+'</td></tr>').join('')+'</table>'
    const [area,cx,cy,ix,iy]=sectionStats(plan).map(round)
    q('article').innerHTML+='<p>'+tr('الثقوب • المساحة الصافية للفرد','Holes • Net flat area','חורים • שטח פריסה נטו')+'<br>'+plan.holes.length+' · '+round(plan.net)+' m²</p>'+tr('خصائص المقطع الإجمالي التقريبية قبل الثقب','Approximate gross section before drilling','נתוני חתך ברוטו משוערים לפני קידוח')+'<div dir="ltr">A '+area+' mm² · C ('+cx+', '+cy+') mm<br>Ix '+ix+' mm⁴ · Iy '+iy+' mm⁴</div>'
   }catch(e){plan=null;q('article').textContent=e.message==='grid'?tr('تحقق من التباعد والحواف والقطر. الحد 64 ثقبًا.','Check pitch, edges and diameter. Max 64 holes.','בדקו מרווחים, שוליים וקוטר. עד 64 חורים.'): tr('راجع الأبعاد والزوايا وتداخل المقطع','Check dimensions, angles and overlap','בדקו מידות, זוויות וחפיפה')}
   q('#holeCSV').disabled=!plan?.holes.length
   q('#copiesB').disabled=!copies()
   q('#mirrorB').disabled=q('#sheetB').disabled=!plan
   draw(q('canvas'),p,plan)
   resetReview()
   q('#foldDXF').disabled=q('#foldCSV').disabled=!plan
   q('#foldDelete').disabled=+sel.value<0
   q('#foldSave').disabled=!plan||(+sel.value<0&&rows.length>=60)
  }
  q('#autoH').onclick=()=>{
   const l=+fields.lengths.value.split(/[,،]/)[0],z=+fields.depth.value
   q('#gridH').value=[2,2,18,round(l/2),round(z/2)];update()
  }
  q('#clearH').onclick=()=>{q('#gridH').value='0,0,18,40,100';update()}
  function fill(o){for(const k in o)if(k==='grid')q('#gridH').value=o[k];else fields[k].value=o[k];update()}
  sel.onchange=()=>fill(rows[sel.value]||{lengths:[100,200,100],turns:[90,90],depth:600,t:4,r:8,k:.4,x:0,y:0,z:0,rotation:0,grid:[0,0,18,40,100]})
  d.querySelectorAll('.profile').forEach((btn,i)=>btn.onclick=()=>fill({lengths:[[100,200],[100,200,100],[100,200,100],[50,100,150,100,50]][i],turns:[[90],[90,90],[90,-90],[90,-90,-90,90]][i]}))
  function copies(){
   const count=+q('#countB').value,step=+q('#stepB').value,key=q('#axisB').value.toLowerCase()
   if(!plan||!Number.isInteger(count)||count<1||count+rows.length>60||!step||Math.abs(step)<.001||Math.abs(p[key]+count*step/1000)>500)return null
   return Array.from({length:count},(_,i)=>({...p,[key]:p[key]+(i+1)*step/1000}))
  }
  q('#copiesB').onclick=()=>{const a=copies();if(a&&save(rows.concat(a)))d.close()}
  q('#listB').disabled=q('#objB').disabled=!rows.length
  q('#listB').onclick=()=>download('csv',plateList(rows))
  q('#objB').onclick=()=>download('obj',platesOBJ(rows))
  q('#mirrorB').onclick=()=>fill({turns:p.turns.map(v=>-v)})
  q('#sheetB').onclick=()=>download('svg',plateSheet(p,+sel.value<0?'—':'FP-'+(+sel.value+1),tr))
  d.oninput=update
  q('button').onclick=()=>d.close()
  q('#holeCSV').onclick=()=>download('csv','ID,X_mm,Z_mm,Diameter_mm\r\n'+plan.holes.map(([x,z,r],i)=>[i+1,round(x),round(z),2*r].join(',')).join('\r\n'))
  q('#foldDXF').onclick=()=>download('dxf',foldDXF(p))
  q('#foldCSV').onclick=()=>download('csv','No,Turn_deg,Start_mm,Center_mm,End_mm,Allowance_mm\r\n'+plan.bends.map(a=>a.map(round).join(',')).join('\r\n'))
  function commit(remove){
   const a=rows.slice(),i=+sel.value
   if(remove)a.splice(i,1)
   else a[i<0?a.length:i]=p
   if(save(a))d.close()
  }
  q('#foldSave').onclick=()=>commit(false);q('#foldDelete').onclick=()=>commit(true)
  document.body.append(d);d.onclose=()=>d.remove();sel.onchange();d.showModal()
 })
}

export function plateList(rows){
 const groups=new Map()
 rows.forEach((p,i)=>{
  const key=JSON.stringify([p.lengths,p.turns,p.t,p.r,p.k,p.depth,drillGrid(p)])
  if(!groups.has(key))groups.set(key,{ids:[],p})
  groups.get(key).ids.push('FP-'+(i+1))
 })
 return ['Parts,Qty,Thickness_mm,Radius_mm,K,Straights_mm,Turns_deg,Flat_mm,Width_mm,Total_m2,Holes_total,Net_total_m2',...[...groups.values()].map(({ids,p})=>{
  const a=foldPlan(p)
  return [ids.join(' '),ids.length,p.t,p.r,p.k,p.lengths.join(' / '),'" '+p.turns.join(' / ')+'"',round(a.flat),p.depth,round(ids.length*a.area),a.holes.length*ids.length,round(ids.length*a.net)].join(',')
 })].join('\r\n')
}
export function platesOBJ(rows){
 const out=['# MADAR BIM | m | Y up']
 let n=1
 rows.forEach((p,i)=>{
  const g=foldGeometry(p).rotateY(p.rotation*degrees).translate(p.x,p.y,p.z)
  out.push('o FP-'+(i+1))
  const v=g.attributes.position
  for(let j=0;j<v.count;j+=3){
   for(let k=j;k<j+3;k++)out.push('v '+[v.getX(k),v.getY(k),v.getZ(k)].join(' '))
   out.push('f '+n+' '+(n+1)+' '+(n+2));n+=3
  }
  g.dispose()
 })
 return out.join('\n')
}
export function plateSheet(p,mark,tr){
 const {outline,flat,bends}=foldPlan(p)
 const lines=[],w=1100,h=550+30*bends.length
 const label=(x,y,v,size=16)=>lines.push(`<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle">${v}</text>`)
 const line=(x,y,u,v,c='#476678',dash='')=>lines.push(`<path d="M${x} ${y} L${u} ${v}" stroke="${c}" stroke-dasharray="${dash||'none'}"/>`)
 const scale=Math.min(540/flat,220/p.depth),a=335-flat*scale/2,b=228-p.depth*scale/2,r=670-a,d=456-b
 lines.push(`<rect width="100%" height="100%" fill="white"/><rect width="1100" height="56" fill="#14364a"/><g fill="white">`)
 label(165,36,'MADAR BIM   /   '+mark,21)
 label(710,35,tr('لوحة مراجعة • الأبعاد بالملم','Review sheet • Dimensions in mm','גיליון בדיקה • מידות במ״מ'),19)
 lines.push('</g>')
 label(335,85,tr('الفرد','Flat pattern','פריסה'),19)
 label(870,85,tr('المقطع','Section','חתך'),19)
 lines.push(`<rect x="${a}" y="${b}" width="${r-a}" height="${d-b}" fill="#edf7fa" stroke="#102c40"/>`)
 for(const [x,z,radius] of drillGrid(p))lines.push(`<circle cx="${a+x*scale}" cy="${b+z*scale}" r="${radius*scale}" fill="white" stroke="#14364a"/>`)
 if(drillGrid(p).length)label(870,412,p.grid[0]+' × '+p.grid[1]+'   Ø '+p.grid[2]+'   ΔX '+p.grid[3]+'   ΔZ '+p.grid[4],14)
 for(const [i,angle,,m] of bends){
  const x=a+m*scale,u=70+(i-.5)*530/bends.length
  line(x,b,x,d,angle>0?'#00766c':'#b74921','6 3')
  line(x,d,u,353);label(u,371,'B'+i,14)
 }
 line(a,391,r,391);line(a,382,a,400);line(r,382,r,400);label(335,415,round(flat))
 line(43,b,43,d);line(36,b,50,b);line(36,d,50,d)
 lines.push('<g transform="translate(27 228) rotate(-90)">');label(0,0,p.depth);lines.push('</g>')
 const xs=outline.map(v=>v[0]),ys=outline.map(v=>v[1])
 const cx=(Math.min(...xs)+Math.max(...xs))/2,cy=(Math.min(...ys)+Math.max(...ys))/2
 const s=Math.min(350/(Math.max(...xs)-Math.min(...xs)),234/(Math.max(...ys)-Math.min(...ys)))
 lines.push(`<polygon points="${outline.map(([x,y])=>[870+(x-cx)*s,230-(y-cy)*s].join(',')).join(' ')}" fill="#1d998e" stroke="#102c40"/>`)
 label(870,386,'t = '+p.t+'    R = '+p.r+'    K = '+p.k)
 line(30,433,1070,433)
 const headers=['#','± °',tr('بداية','Start','התחלה'),tr('مركز','Center','מרכז'),tr('نهاية','End','סוף'),tr('بدل الثني','Allowance','תוספת')]
 ;[headers,...bends].forEach((row,i)=>row.forEach((v,j)=>label(100+j*180,461+i*30,i?round(v):v)))
 line(30,h-69,1070,h-69)
 label(550,h-29,tr('للمراجعة فقط • تحقّق من معامل الثني قبل التصنيع','Review only • Verify bend factor before fabrication','לבדיקה בלבד • יש לאמת מקדם כיפוף לפני ייצור'))
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" fill="#14364a" font-family="Arial,sans-serif">${lines.join('')}</svg>`
}
export function drillGrid(p){
 const [cols,rows,dia,sx,sz]=p.grid||[0,0,0,0,0]
 if(!Array.isArray(p.grid??[])||p.grid&&p.grid.length!==5||![cols,rows,dia,sx,sz].every(Number.isFinite))throw Error('grid')
 if(!cols&&!rows)return []
 if(!Number.isInteger(cols)||!Number.isInteger(rows)||cols<1||rows<1||rows*cols>64||dia<1||
 (cols>1&&sx<=dia)||(rows>1&&sz<=dia)||sx<0||sz<0||
 (cols-1)*sx+dia>=p.lengths[0]||(rows-1)*sz+dia>=p.depth)throw Error('grid')
 return Array.from({length:rows*cols},(_,i)=>[(p.lengths[0]-(cols-1)*sx)/2+i%cols*sx,(p.depth-(rows-1)*sz)/2+Math.floor(i/cols)*sz,dia/2])
}
export function sectionStats({outline}){
 let area=0,x=0,y=0,ix=0,iy=0
 outline.forEach(([a,b],i)=>{
  const [c,d]=outline[(i+1)%outline.length],v=a*d-b*c
  area+=v/2;x+=(a+c)*v/6;y+=(b+d)*v/6
  ix+=(b*b+b*d+d*d)*v/12;iy+=(a*a+a*c+c*c)*v/12
 })
 x/=area;y/=area
 return [Math.abs(area),x,y,Math.abs(ix-area*y*y),Math.abs(iy-area*x*x)]
}
function pierced(p,outline,holes){
 const L=p.lengths[0],D=p.depth
 const face=new T.Shape([new T.Vector2(0,0),new T.Vector2(L,0),new T.Vector2(L,D),new T.Vector2(0,D)])
 for(const [x,z,r] of holes){
  const path=new T.Path()
  path.absarc(x,z,r,0,Math.PI*2,true)
  face.holes.push(path)
 }
 const a=new T.ExtrudeGeometry(face,{depth:p.t,bevelEnabled:false,curveSegments:16}).rotateX(Math.PI/2).translate(0,p.t/2,0)
 const b=new T.ExtrudeGeometry(new T.Shape(outline.slice(1,-1).map(([x,y])=>new T.Vector2(x,y))),{depth:D,bevelEnabled:false})
 const data=[]
 for(const mesh of [a,b]){
  const v=mesh.attributes.position.array
  for(let i=0;i<v.length;i+=9){
   if(Math.max(Math.abs(v[i+1]),Math.abs(v[i+4]),Math.abs(v[i+7]))<=Math.fround(p.t/2)&&v[i]===Math.fround(L)&&v[i+3]===v[i]&&v[i+6]===v[i])continue
   data.push(...v.subarray(i,i+9))
  }
  mesh.dispose()
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(data,3))
 g.computeVertexNormals()
 return g.scale(.001,.001,.001)
}
