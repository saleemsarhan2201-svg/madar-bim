import {sliceAt,cutSVG,cutFiles} from './loftCuts.js'
import {zip} from './packet.js'
import * as T from './three.module.js'
// Station order: elevation, X, Z, full width, full depth, yaw (degrees).
export function loft(stations,n=64,inset=0){
 if(!Number.isFinite(inset)||inset<0)throw Error("Δ mm")
 if(!Array.isArray(stations)||stations.length<2||stations.length>50||![4,32,64,128].includes(n))throw Error('2–50')
 const vertices=[],faces=[]
 function ring([y,x,z,w,d,angle]){
 const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
 for(let i=0;i<n;i++){
 const u=n===4?[-1,1,1,-1][i]:Math.cos(2*Math.PI*i/n)
 const v=n===4?[-1,-1,1,1][i]:Math.sin(2*Math.PI*i/n)
 vertices.push([x+(u*w*c+v*d*s)/2,y,z+(v*d*c-u*w*s)/2])
 }
 }
 for(const [index,row] of stations.entries()){
 if(!Array.isArray(row)||row.length!==6||!row.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e6)||Math.min(row[3],row[4])<1||Math.abs(row[5])>360)throw Error('#'+(index+1))
 if(!index){ring(row);continue}
 const prev=stations[index-1]
 if(row[0]-prev[0]<.1||Math.abs(row[5]-prev[5])>180)throw Error('ΔY ≥ 0.1 mm · |Δθ| ≤ 180°')
 const steps=Math.max(1,Math.ceil(Math.abs(row[5]-prev[5])/5))
 for(let j=1;j<=steps;j++)ring(row.map((x,k)=>j===steps?x:prev[k]+(x-prev[k])*j/steps))
 }
 const last=vertices.length-n
 for(let off=0;off<last;off+=n)for(let i=0;i<n;i++){
 const a=off+i,b=off+(i+1)%n
 faces.push([a,a+n,b],[b,a+n,b+n])
 }
 if(inset){
 if(stations.some(r=>Math.min(r[3],r[4])-2*inset<1))throw Error('2Δ < W, D')
 const count=vertices.length
 for(let j=0;j<count;j+=n){
 const a=vertices[j],b=vertices[j+n/2],cx=(a[0]+b[0])/2,cz=(a[2]+b[2])/2
 const p=vertices[j+n/4],u=vertices[j+1]
 let dx,dz,ex,ez
 if(n===4){dx=(u[0]-a[0])/2;dz=(u[2]-a[2])/2;ex=u[0]-cx-dx;ez=u[2]-cz-dz}
 else{dx=a[0]-cx;dz=a[2]-cz;ex=p[0]-cx;ez=p[2]-cz}
 const w=Math.hypot(dx,dz),d=Math.hypot(ex,ez)
 for(let i=0;i<n;i++){
 const [x,y,z]=vertices[j+i],r=((x-cx)*dx+(z-cz)*dz)/(w*w),s=((x-cx)*ex+(z-cz)*ez)/(d*d)
 vertices.push([x-inset*(r*dx/w+s*ex/d),y,z-inset*(r*dz/w+s*ez/d)])
 }
 }
 const size=faces.length
 for(let i=0;i<size;i++){const [a,b,c]=faces[i];faces.push([a+count,c+count,b+count])}
 for(let a=0;a<n;a++){
 const b=(a+1)%n,c=count+a,d=count+b
 faces.push([a,b,c],[c,b,d],[last+a,last+c,last+b],[last+c,last+d,last+b])
 }
 }else for(let i=1;i<n-1;i++)faces.push([0,i,i+1],[last,last+i+1,last+i])
 const vec=vertices.map(v=>new T.Vector3(...v)),origin=vec[0],cross=new T.Vector3(),edge=new T.Vector3()
 let area=0,volume=0
 for(const [i,j,k] of faces){
 cross.subVectors(vec[j],vec[i]).cross(edge.subVectors(vec[k],vec[i]))
 area+=cross.length()/2;volume+=cross.dot(edge.subVectors(vec[i],origin))/6
 }
 if(!(volume>0))throw Error('V')
 return {vertices,faces,area,volume,n,hollow:inset>0}
}
export function obj({vertices,faces}){
 return ['# MADAR LOFT · mm · Y up · review only',...vertices.map(v=>'v '+v.map(x=>+x.toFixed(8)).join(' ')),...faces.map(f=>'f '+f.map(i=>i+1).join(' '))].join('\n')
}
export function loftUI({action,t,dialog,download,get,save:saveProject}){
 const label=t('جسم متغيّر المقطع','Section loft','גוף בחתך משתנה')
 action(label,()=>{
 const {box,el,button}=dialog(label)
 box.style.width='min(640px,90vw)'
 el('p',t('إحداثيات بالملم. سطر لكل مقطع من أسفل إلى أعلى. التواء تدريجي حتى 180° بين مقطعين. لا يُفحص التقاطع الذاتي.','Coordinates in mm. One section per line, bottom to top. Up to 180° twist per span. Self-intersections unchecked.','קואורדינטות במ״מ. חתך בשורה מלמטה למעלה. פיתול עד 180° למקטע. ללא בדיקת חיתוך עצמי.'))
 const shape=el('select')
 shape.add(new Option(t('مستطيل','Rectangle','מלבן'),4))
 for(const n of [32,64,128])shape.add(new Option(t('بيضاوي','Ellipse','אליפסה')+' × '+n,n))
 el('p',t('تجويف داخلي بالملم. صفر للجسم المصمت. ينقص كل نصف محور بالقيمة المدخلة، ولا يضمن سماكة ثابتة على الأسطح المائلة أو البيضاوية.','Inner inset in mm. Zero for solid. Each semi-axis is reduced by this amount. Wall thickness may vary on sloped or elliptical surfaces.','הפחתה פנימית במ״מ מכל חצי ציר. אפס לגוף מלא. עובי הדופן עשוי להשתנות בשיפוע או באליפסה.'))
 const inset=el('input');inset.type='number';inset.min=0;inset.step='any';inset.value=0;inset.style='padding:8px'
 el('p','Y, X, Z, W, D, θ°').dir='ltr'
 const input=el('textarea')
 input.style='width:100%;box-sizing:border-box;direction:ltr;padding:9px;font:14px monospace'
 input.rows=4;input.maxLength=10000
 input.value='0,0,0,2400,1800,0\n2400,300,0,1250,850,25\n4300,600,100,1950,1250,50'
 const view=el('canvas');view.width=720;view.height=410;view.style='display:block;width:100%;background:#122d40;border-radius:10px'
 const spin=el('input');spin.type='range';spin.min=-180;spin.max=180;spin.value=32;spin.style.width='100%'
 spin.setAttribute('aria-label',t('تدوير العرض','Rotate view','סיבוב תצוגה'))
 const info=el('p'),ctx=view.getContext('2d')
 let model
 const save=button('↓ OBJ',()=>download('obj',obj(model)))
 button('↓ CSV',()=>download('csv',input.value))
 el('h3',t('مقاطع أفقية','Horizontal sections','חתכים אופקיים'))
 el('p',t('اختر منسوب Y بالملم. النقطة البرتقالية مركز المساحة. المقاطع من شبكة المثلثات للمراجعة فقط.','Choose Y in mm. Orange marks the centroid. Sections follow the triangle mesh for review only.','בחרו גובה Y במ״מ. כתום מציין מרכז שטח. חתכים מרשת המשולשים לעיון בלבד.'))
 const slider=el('input'),height=el('input'),plot=el('div'),stats=el('p')
 slider.type='range';slider.style.width='100%';height.type='number';height.style='padding:8px;width:130px'
 for(const f of [slider,height]){f.step='any';f.setAttribute('aria-label','Y (mm)')}
 const single=button('↓ SVG + DXF · ZIP',()=>download('zip',zip(cutFiles(model,[height.valueAsNumber]))))
 el('p',t('مناسيب الحزمة بالملم، مفصولة بفواصل، حتى 50 مقطعًا.','Batch levels in mm, comma separated, up to 50 sections.','גבהים במ״מ מופרדים בפסיקים, עד 50 חתכים.'))
 const batch=el('textarea');batch.style='width:100%;box-sizing:border-box;direction:ltr;padding:8px'
 const message=el('p')
 const bundle=button('↓ SVG + DXF + CSV · ZIP',()=>{
 try{
 const levels=batch.value.split(/[,،;\n]/).map(v=>v.trim()?Number(v):NaN)
 download('zip',zip(cutFiles(model,levels)));message.textContent='✓ × '+levels.length
 }catch(e){message.textContent='⚠ '+e.message}
 })
 function section(){
 plot.replaceChildren();stats.textContent='';single.disabled=true
 if(!model)return
 try{
 const s=sliceAt(model,height.valueAsNumber)
 plot.innerHTML=cutSVG(s)
 stats.textContent='A ≈ '+s.area.toFixed(2)+' mm² · Σ L ≈ '+s.perimeter.toFixed(2)+' mm · X, Z ≈ '+s.x.toFixed(2)+', '+s.z.toFixed(2)+' mm'
 single.disabled=false
 }catch(e){stats.textContent='⚠ '+e.message}
 }
 slider.oninput=()=>{height.value=slider.value;section()}
 height.oninput=()=>{slider.value=height.value;section()}
 function draw(){
 ctx.clearRect(0,0,720,410)
 if(!model)return
 const rot=new T.Euler(.32,+spin.value*Math.PI/180,0)
 const points=model.vertices.map(v=>new T.Vector3(...v).applyEuler(rot))
 const bounds=new T.Box3().setFromPoints(points),center=bounds.getCenter(new T.Vector3()),size=bounds.getSize(new T.Vector3())
 const scale=Math.min(650/size.x,360/size.y)
 points.forEach(p=>p.sub(center).multiplyScalar(scale))
 const depth=f=>points[f[0]].z+points[f[1]].z+points[f[2]].z
 const normal=new T.Vector3(),edge=new T.Vector3()
 for(const face of [...model.faces].sort((a,b)=>depth(a)-depth(b))){
 const [a,b,c]=face.map(i=>points[i])
 normal.subVectors(b,a).cross(edge.subVectors(c,a)).normalize()
 if(normal.z<0)continue
 ctx.fillStyle='hsl(185,47%,'+(47+22*normal.y-12*normal.x)+'%)'
 ctx.strokeStyle='#bedde144';ctx.beginPath()
 for(const p of [a,b,c])ctx.lineTo(360+p.x,205-p.y)
 ctx.closePath();ctx.fill();ctx.stroke()
 }
 }
 function update(){
 model=null
 try{
 if(input.value.length>10000)throw Error('CSV')
 const stations=input.value.trim().split(/\r?\n/).map(line=>line.split(',').map(s=>s.trim()?Number(s):NaN))
 model=loft(stations,+shape.value,inset.valueAsNumber)
 const low=stations[0][0],high=stations.at(-1)[0]
 for(const f of [slider,height]){f.min=low;f.max=high}
 if(!height.value||height.valueAsNumber<low||height.valueAsNumber>high)height.value=(low+high)/2
 slider.value=height.value
 if(!batch.value||batch.value===batch.defaultValue){batch.defaultValue=stations.map(p=>p[0]).join(', ');batch.value=batch.defaultValue}
 info.textContent='≈ '+(model.volume/1e9).toFixed(5)+' m³ · '+(model.area/1e6).toFixed(4)+' m² · '+model.faces.length+' △'
 }catch(e){info.textContent='⚠ '+e.message}
 save.disabled=bundle.disabled=height.disabled=slider.disabled=!model;message.textContent="";section();draw()
 }
 if(get&&saveProject){
 const list=get().lofts??[],sample=input.value
 const controls=el('div')
 box.insertBefore(controls,shape)
 const picker=el('select')
 picker.style='padding:9px;width:100%;margin:6px 0'
 picker.add(new Option(t('جسم جديد','New loft','גוף חדש'),-1))
 list.forEach((p,i)=>picker.add(new Option('L'+(i+1)+' · Y '+p.stations[0][0]+' → '+p.stations.at(-1)[0]+' mm',i)))
 controls.append(picker)
 const note=el('p',t('الموقع بالملم في المشروع. يتوفر الوزن الاختياري في تحليل الإطار، وفحص منفصل للتداخلات وحزمة مراجعة للمصنع.','Project coordinates in mm. Optional frame weight, separate clash screening and shop review package available.','מיקום במ״מ בפרויקט. משקל אופציונלי בניתוח מסגרת, בדיקת התנגשויות נפרדת וחבילת עיון לייצור.'))
 controls.append(note)
 if(list.length)controls.append(button(t('حصر الأجسام','Loft quantities','כמויות גופים')+' · ZIP',()=>download('zip',loftArchive(list))))
 const delta=el('div');delta.style='display:grid;grid-template-columns:repeat(4,1fr);gap:6px'
 const fields=['Δ X mm','Δ Y mm','Δ Z mm','Δ θ°'].map(text=>{
 const l=el('label',text),f=el('input');f.type='number';f.step='any';f.value=0;f.style='padding:6px;box-sizing:border-box;width:100%';l.append(f);delta.append(l);return f
 })
 const read=()=>input.value.trim().split(/\r?\n/).map(line=>line.split(',').map(s=>s.trim()?Number(s):NaN))
 const warning=el('p')
 button(t('نقل وتدوير المعاينة حول مركز أول مقطع','Move and rotate preview about first center','הזזה וסיבוב סביב מרכז החתך הראשון'),()=>{
 try{
 const stations=shiftLoft(read(),fields.map(f=>f.valueAsNumber))
 readLofts([{stations,n:+shape.value,inset:inset.valueAsNumber}])
 input.value=stations.map(p=>p.join(',')).join('\n')
 fields.forEach(f=>f.value=0);warning.textContent='';update()
 }catch(e){warning.textContent='⚠ '+e.message}
 })
 function commit(op){
 try{
 const index=+picker.value,items=list.slice()
 if(op==='remove')items.splice(index,1)
 else{
 const row={stations:read(),n:+shape.value,inset:inset.valueAsNumber}
 if(op==='add')items.push(row);else items[index]=row
 }
 const current=get(),rows=current.slice()
 if(current.lofts&&current.lofts!==list)throw Error('Δ BIM')
 rows.lofts=readLofts(items)
 for(const key of ['stock','bends','checks','issues','records','reviewTasks'])rows[key]=current[key]
 if(saveProject(rows))box.close()
 }catch(e){warning.textContent='⚠ '+e.message}
 }
 button(t('إضافة كجسم جديد','Add as new loft','הוספת גוף חדש'),()=>commit('add'))
 const replace=button(t('تحديث الجسم','Update loft','עדכון גוף'),()=>commit('update'))
 const remove=button(t('إزالة الجسم','Remove loft','הסרת גוף'),()=>commit('remove'))
 replace.disabled=remove.disabled=true
 picker.onchange=()=>{
 const p=list[+picker.value]
 input.value=p?p.stations.map(r=>r.join(',')).join('\n'):sample
 shape.value=p?.n??4;inset.value=p?.inset??0
 fields.forEach(f=>f.value=0)
 height.value=batch.value=warning.textContent=''
 replace.disabled=remove.disabled=!p;update()
 }
 }
 inset.oninput=shape.onchange=input.oninput=update;spin.oninput=draw;update()
 })
}

export function readLofts(list=[]){
 if(!Array.isArray(list)||list.length>100)throw Error('≤ 100')
 let total=0
 return list.map(item=>{
 const {stations,n,inset}=item
 if(!Array.isArray(stations)||stations.length>50||![4,32,64,128].includes(n)||!Number.isFinite(inset))throw Error('Loft')
 let rings=1
 stations.forEach((p,i)=>{
 if(!Array.isArray(p)||p.length!==6||!p.every(Number.isFinite))throw Error('XYZ')
 if(i)rings+=Math.max(1,Math.ceil(Math.abs(p[5]-stations[i-1][5])/5))
 })
 total+=rings*n*(inset?2:1)
 if(total>120000)throw Error('Σ V ≤ 120000')
 loft(stations,n,inset)
 return {stations:stations.map(p=>p.slice()),n,inset}
 })
}
export function loftLayer(scene){
 const group=new T.Group()
 scene.add(group)
 let last
 return list=>{
 if(last===list)return group
 group.traverse(o=>{o.geometry?.dispose();o.material?.dispose()})
 group.clear()
 list.forEach(({stations,n,inset},i)=>{
 const {vertices,faces,volume:mVolume}=loft(stations,n,inset)
 const g=new T.BufferGeometry(),data=new Float32Array(faces.length*9)
 const [y,x,z]=stations[0]
 let j=0
 for(const face of faces)for(const k of face){
 const p=vertices[k]
 data[j++]=(p[0]-x)/1000;data[j++]=(p[1]-y)/1000;data[j++]=(p[2]-z)/1000
 }
 g.setAttribute('position',new T.BufferAttribute(data,3))
 g.computeVertexNormals()
 const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:0x209496,roughness:.55,side:T.DoubleSide}))
 mesh.position.set(x/1000,y/1000,z/1000)
 mesh.userData.volume=mVolume/1e9;mesh.name='L'+(i+1)
 group.add(mesh)
 })
 last=list
 return group
 }
}
export function shiftLoft(stations,[dx,dy,dz,yaw]){
 if(![dx,dy,dz,yaw].every(Number.isFinite))throw Error('Δ XYZ / θ')
 const [,cx,cz]=stations[0],r=yaw*Math.PI/180,c=Math.cos(r),s=Math.sin(r)
 return stations.map(([y,x,z,w,d,a])=>[y+dy,cx+dx+c*(x-cx)+s*(z-cz),cz+dz-s*(x-cx)+c*(z-cz),w,d,a+yaw])
}
export function loftArchive(list){
 const table=['Loft,Stations,Sides,Inset_mm,Base_Y_mm,Top_Y_mm,Area_m2,Volume_m3'],files=[]
 list.forEach(({stations,n,inset},i)=>{
 const m=loft(stations,n,inset),id='L'+(i+1)
 table.push([id,stations.length,n,inset,stations[0][0],stations.at(-1)[0],m.area/1e6,m.volume/1e9].join(','))
 files.push([id+'.obj',obj(m)],[id+'.csv',['Y_mm,X_mm,Z_mm,W_mm,D_mm,Yaw_deg',...stations.map(p=>p.join(','))].join('\r\n')])
 })
 return zip([...files,['lofts.csv',table.join('\r\n')]])
}
