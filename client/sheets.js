import {directEditor} from './direct.js'
import * as T from './three.module.js'
const t=(ar,en,he)=>({ar,en,he})[document.documentElement.lang]
export function batch({sheet,scope,viewType,refresh,source,download,status}){
let controls=document.createElement('section')
let chooser=document.createElement('select')
let entries=[...scope.options].map(opt=>opt.value)
let lists=[[[scope.value],t('ثلاثة مساقط','Three views','שלושה מבטים')],[entries.filter(n=>/^l-?\d/.test(n)),t('كل الطوابق','All levels','כל הקומות')],[entries.filter(n=>/^a\d/.test(n)),t('كل المجموعات','All groups','כל המכלולים')],[entries.filter(n=>/^\d+$/.test(n)),t('كل القطع','All parts','כל החלקים')]]
lists.push([entries.filter(n=>/^h\d/.test(n)),t('العناصر مع الوصلات','Members with connections','רכיבים וחיבורים')])
lists.forEach(([ids,label],i)=>{if(ids.length)chooser.add(new Option(label+' · '+(i?ids.length:3),i))})
chooser.selectedIndex=chooser.length>1?1:0
let generate=document.createElement('button')
generate.textContent=t('ملف PDF مجمّع','Batch PDF','PDF מרוכז')
controls.append(chooser,generate);status.before(controls)
generate.onclick=async()=>{
let initial=scope.value,mode=viewType.selectedIndex,which=+chooser.value,queue=which?lists[which][0].map(id=>[id,mode]):[0,1,2].map(n=>[initial,n])
if(queue.length>100&&!confirm(t('عدد كبير من الصفحات. متابعة على دفعات من 100؟','Large export. Continue in batches of 100 pages?','ייצוא גדול. להמשיך בקבצים של 100 עמודים?')))return
let controls=[...sheet.querySelectorAll('button,select')],disabled=controls.map(el=>el.disabled)
let aborted=false
function cancel(){aborted=true}
sheet.addEventListener('close',cancel)
let result='',pages=[],cv=document.createElement('canvas')
cv.width=2240;cv.height=1584
try{
for(let j=0;j<queue.length;j++){
if(aborted)return
scope.value=queue[j][0];viewType.selectedIndex=queue[j][1];refresh()
controls.forEach(el=>el.disabled=true)
status.textContent=(j+1)+' / '+queue.length
if(!sheet.querySelector('svg'))throw Error()
let img=new Image(),url=URL.createObjectURL(new Blob([source()],{type:'image/svg+xml;charset=utf-8'}))
try{img.src=url;await img.decode()}finally{URL.revokeObjectURL(url)}
cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height)
let page=await new Promise(resolve=>cv.toBlob(resolve,'image/jpeg',.94))
if(!page)throw Error()
pages.push(page)
if((pages.length===100||j===queue.length-1)&&!aborted){
download('pdf',pdf(pages,cv.width,cv.height));pages=[]
}
}
result=t('تم إنشاء الصفحات','Pages generated','עמודים נוצרו')+' · '+queue.length
}catch{result=t('تعذّر إنشاء الملف. تحقق من وجود عناصر ظاهرة.','Export failed. Check that elements are visible.','הייצוא נכשל. בדקו שיש רכיבים גלויים.')}
finally{
sheet.removeEventListener('close',cancel)
if(!aborted){controls.forEach((el,i)=>el.disabled=disabled[i]);scope.value=initial;viewType.selectedIndex=mode;refresh();status.textContent=result}
}
}
}
export function pdf(pages,w=3360,h=2376){
let chunks=[],offsets=[],bytes=0
function push(data){let blob=new Blob([data]);chunks.push(blob);bytes+=blob.size}
function obj(n,body){offsets[n]=bytes;push(n+' 0 obj\n'+body)}
push('%PDF-1.4\n')
obj(1,'<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
obj(2,'<< /Type /Pages /Kids ['+pages.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] /Count '+pages.length+' >>\nendobj\n')
pages.forEach((jpg,i)=>{
let p=3+i*3
obj(p,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 841.89 595.28] /Resources << /XObject << /Im '+(p+1)+' 0 R >> >> /Contents '+(p+2)+' 0 R >>\nendobj\n')
obj(p+1,'<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpg.size+' >>\nstream\n')
push(jpg);push('\nendstream\nendobj\n')
let ops='q 841.89 0 0 595.28 0 0 cm /Im Do Q\n'
obj(p+2,'<< /Length '+ops.length+' >>\nstream\n'+ops+'endstream\nendobj\n')
})
let start=bytes
push('xref\n0 '+offsets.length+'\n0000000000 65535 f \n'+offsets.slice(1).map(n=>String(n).padStart(10,'0')+' 00000 n \n').join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF')
return new Blob(chunks,{type:'application/pdf'})
}
export function sectionTools({renderer,get,draw,stopReview,undo,redo,isEditor}){
let bar=document.getElementById('ribbon'),panel=document.createElement('div')
document.getElementById('view').append(panel)
panel.style.cssText='position:absolute;bottom:84px;left:50%;transform:translateX(-50%);padding:10px;background:white;border-radius:12px;width:min(390px,94%);box-shadow:0 3px 20px #10233825'
panel.hidden=true
function button(label,fn){let b=document.createElement('button');b.textContent=label;b.onclick=fn;bar.insertBefore(b,bar.children[1]);return b}
let re=button('↷ '+t('إعادة','Redo','ביצוע חוזר'),redo),un=button('↶ '+t('تراجع','Undo','ביטול פעולה'),undo)
let active=button('◩ '+t('قطع بصري','Section','חתך'),()=>{
if(!panel.hidden)return clear()
if(!get().children.length)return
stopReview();side.classList.remove('open')
let bounds=new T.Box3().setFromObject(get())
panel.innerHTML='<section style="margin:0;gap:4px"><select style="width:65px"><option>Y</option><option>X</option><option>Z</option></select><output></output><button>⇄</button><button>×</button></section><input style="width:100%;direction:ltr" type="range" min="0" max="1000" value="500"><small style="color:#3e5a70;font-size:12px"></small>'
panel.querySelector('small').textContent=t('عرض فقط، لا يغيّر التصدير','View only. Exports are unchanged.','תצוגה בלבד. הייצוא לא משתנה.')
let input=panel.querySelector('input'),select=panel.querySelector('select'),flip=1
function update(){
let axis=select.value.toLowerCase(),d=bounds.min[axis]+(bounds.max[axis]-bounds.min[axis])*input.value/1000
let n=new T.Vector3();n[axis]=-flip
renderer.clippingPlanes=[new T.Plane(n,flip*d)]
panel.querySelector('output').textContent=(d/get().scale.x).toFixed(3)+' m';draw()
}
panel.hidden=false;active.style.background='#d5f5ed'
input.oninput=select.onchange=update
panel.querySelector('button').onclick=()=>{flip*=-1;update()}
panel.querySelector('button:last-child').onclick=clear
update()
})
function clear(){panel.hidden=true;renderer.clippingPlanes=[];active.style.background='';draw()}
return {clear,update:(canUndo,canRedo)=>{un.style.display=canUndo&&isEditor()?'':'none';re.style.display=canRedo&&isEditor()?'':'none'}}
}

export function dimensionTool({scene,commit,redraw,resizeItem,view,tools,cam,orbit,openTapped,model,rows,name,stop,download}){
 const create=(parent,tag,text='')=>{let el=document.createElement(tag);el.textContent=text;parent.append(el);return el}
 const button=(parent,text,fn)=>{let b=create(parent,'button',text);b.type='button';b.onclick=fn;return b}
 const title=t('الأبعاد','Dimensions','מידות')
 const style=create(document.head,'style')
 style.textContent=`
 #dimTool{font-size:12px;padding:8px 4px;min-height:42px;color:#087269}
 #dimLines{position:absolute;inset:0;pointer-events:none;width:100%;height:100%;z-index:1}
 #dimCard:not([hidden]){position:absolute;bottom:78px;left:50%;transform:translateX(-50%);background:#112f46;color:white;width:max-content;max-width:96%;padding:9px 12px;border-radius:13px;z-index:1;text-align:center;font:600 13px/1.6 Arial}
 #dimCard section,#dimList section{gap:5px;flex-wrap:wrap;margin-top:6px;justify-content:center}
 #dimCard button,#dimList button{padding:9px;color:#075b62;background:#e2f6f4;font-size:13px}
 #dimList{width:min(96vw,780px);padding:15px;max-height:90dvh}
 #dimList input{width:100%;height:42px;font-size:16px;border:1px solid #cedae5;border-radius:8px;padding:6px}
 #dimList table{border-collapse:collapse;width:100%;font-size:13px;white-space:nowrap}
 #dimList th,#dimList td{padding:9px;border-bottom:1px solid #dce6ec;text-align:start}
 #dimList th{position:sticky;top:0;background:#12344a;color:white}
 #dimList tr:nth-child(even){background:#f2f7fa}
 @media(max-height:520px){#dimCard:not([hidden]){bottom:4px;max-width:70%;padding:4px}}
 `
 let active=false,tapped=null,item=null,unit=0,catalog=[],lookup=new Map()
 const fmt=m=>+(m*[1000,100,1][unit]).toFixed(2+unit+(unit===2?1:0))
 const units=['mm','cm','m']
 const labels=[t('الطول','Length','אורך'),t('العرض','Width','רוחב'),t('الارتفاع','Height','גובה')]
 const card=create(view,'div');card.id='dimCard';card.hidden=true
 const lines=create(view,'canvas');lines.id='dimLines';lines.hidden=true
 const dialog=create(document.body,'dialog');dialog.id='dimList'
 const trigger=button(tools,title,()=>{if(!active){stop();active=true}collect();list()})
 trigger.id='dimTool'
 const point=()=>new T.Vector3()
 function collect(single){
 catalog=[];lookup.clear()
 const g=model(),parts=rows(),groups=new Map(),world=new T.Box3(),external=new Map()
 g.updateMatrixWorld(true)
 function addBox(label,box){
 const d={label,box,order:[0,2,1],scope:'X/Z/Y'}
 catalog.push(d);return d
 }
 for(const [i,m] of g.children.entries()){
 const p=parts?.[i],id=m.userData.id
 if(single&&m!==single&&(!id||id!==single.userData.id))continue
 if(id!=null&&!p){
 if(!external.has(id))external.set(id,addBox('IFC #'+id+' '+m.userData.n,new T.Box3()))
 const d=external.get(id);d.box.expandByObject(m,true);lookup.set(m,d);world.union(d.box);continue
 }
 const vector=p?new T.Vector3(...p.slice(4,7)):m.scale.clone()
 const center=m.position.clone()
 if(p&&p[0]>=8)center.y+=vector.y/2
 if(p&&p[0]>=4&&p[0]<=7)center.set(...p[8].slice(0,3))
 const local=new T.Box3().setFromCenterAndSize(point(),vector)
 const transform=new T.Matrix4().compose(center,m.quaternion,new T.Vector3(1,1,1))
 const box=local.clone().applyMatrix4(transform)
 let order=p?([[1,0,2],[0,2,1],[2,0,1]][p[0]]||[0,2,1]):[0,2,1]
 if(p?.role)order=[0,2,1]
 if(p&&p[0]>=4&&p[0]<=7){
 const [x,y,z]=[[0,1,2],[2,1,0],[0,2,1]][p[8][14]]
 order=[y,x,z]
 }
 const d={label:p?name(i):'#'+(i+1)+' '+m.userData.n,box,local,transform,order,scope:order.map(k=>'XYZ'[k]).join('/'),p}
 catalog.push(d);lookup.set(m,d);world.union(box)
 if(p?.group){if(!groups.has(p.group))groups.set(p.group,new T.Box3());groups.get(p.group).union(box)}
 }
 if(!world.isEmpty()){
 for(const [id,box] of groups)addBox('A'+id,box)
 addBox(t('كامل النموذج','Whole model','כל המודל'),world)
 catalog.unshift(catalog.pop())
 }
 }
 function values(d){
 const size=(d.local||d.box).getSize(point()).divideScalar(model().scale.x).toArray()
 return d.order.map(i=>fmt(size[i]))
 }
 function caption(d){
 const p=d.p
 if(p?.role)return labels
 if(p?.[0]===4)return [labels[0],labels[1],t('السماكة','Thickness','עובי')]
 if(p?.[0]===7||p?.[0]===5)return [labels[0],labels[1],t('العمق','Depth','עומק')]
 if(p&&p[0]<=2)return [labels[0],labels[1],t('عمق المقطع','Section depth','עומק חתך')]
 if(p&&p[0]===3&&!p.role)return [labels[0],labels[1],t('السماكة','Thickness','עובי')]
 return labels
 }
 function info(d){
 const p=d.p,a=p?.[8]
 if(p?.miter)return "α "+p.miter[0]+"°   β "+p.miter[1]+"°"
 if(!a)return ''
 const txt=[]
 if([4,7,8].includes(p[0]))txt.push(t('صفيحة','Plate','פלטה')+' '+(p[0]===8?a.slice(10,13):a.slice(3,6)).map(v=>fmt(v/1000)).join(' × '))
 if([5,7].includes(p[0]))txt.push(t('براغي','Bolts','ברגים')+' '+a[6]*a[7]+' · Ø'+fmt(a[10]/1000)+' × '+fmt(a[11]/1000))
 if([6,7].includes(p[0]))txt.push(t('لحام','Weld','ריתוך')+' '+fmt(a[12]/1000)+' × '+fmt(a[13]/1000))
 if([8,9].includes(p[0]))txt.push('Ø'+fmt(a[7]/1000)+' · '+a[8]+' × '+a[9])
 return txt.join(' | ')
 }
 card.addEventListener("touchend",e=>{
  const b=e.target.closest("button")
  if(!b||e.touches.length)return
  e.preventDefault()
  const p=e.changedTouches[0]
  if(document.elementFromPoint(p.clientX,p.clientY)===b)b.click()
 },{passive:false})
 const direct=directEditor({scene,commit,redraw,view,cam,card,lines,t,button,create,rows,back:choose})
 function close(){direct.clear();active=false;tapped=null;item=null;trigger.classList.remove('on');card.hidden=lines.hidden=true;catalog=[];lookup.clear();if(dialog.open)dialog.close()}
 function choose(d){
 direct.clear();item=d;card.hidden=false;lines.hidden=!d;card.replaceChildren()
 if(d){
 create(card,'div',d.label+' · '+units[unit])
 create(card,'div',values(d).map((v,i)=>caption(d)[i]+' '+v).join(' | ')).style.color='#8ff0dc'
 if(info(d))create(card,'div',info(d))
 }else create(card,'div',t('لا عناصر','No items','אין פריטים'))
 const bar=create(card,'section')
 if(tapped&&d?.p&&d.p[0]<=3&&!d.p.role){
 const b=button(bar,t('تعديل 3D','Edit 3D','עריכת 3D'),()=>direct.start(d,tapped))
 b.id='directStart';b.style.background='#35dcc2'
 }
 if(tapped)button(bar,d.p?t('تعديل','Edit','עריכה'):t('خصائص','Properties','מאפיינים'),()=>openTapped(tapped))
 button(bar,units[unit],()=>{unit=(unit+1)%3;choose(item)})

 if(d)button(bar,'⊕',()=>{
 const center=d.box.getCenter(point()),span=d.box.getSize(point()).length()
 cam.position.add(center.clone().sub(orbit.target));orbit.target.copy(center)
 cam.zoom=Math.min(cam.top,cam.right)*1.12/Math.max(.00001,span)
 cam.updateProjectionMatrix();orbit.update();draw()
 }).setAttribute('aria-label',t('تقريب العنصر','Fit item','מיקוד ברכיב'))
 if(tapped&&d?.p&&d.p[0]<=4)button(bar,'↔',()=>{
 const p=d.p,dlg=create(document.body,'dialog');dlg.id='quickSize'
 create(dlg,'h3',d.label+' · '+units[unit])
 const form=create(dlg,'form'),fs=create(form,'div');fs.className='fields'
 const fields=d.order.map((axis,i)=>{
 const l=create(fs,'label',caption(d)[i]),x=create(l,'input')
 Object.assign(x,{type:'number',step:'any',required:true,min:.00001,value:+(p[4+axis]*[1000,100,1][unit]).toFixed(8),disabled:!!p[7]&&i!==0})
 return x
 })
 const msg=create(form,'p',t('راجع الوصلات والتداخلات بعد تغيير الأبعاد.','Review joints and clashes after resizing.','בדקו חיבורים והתנגשויות לאחר שינוי מידות.'))
 const foot=create(form,'section')
 button(foot,t('إلغاء','Cancel','ביטול'),()=>dlg.close())
 create(foot,'button',t('تطبيق','Apply','החלה')).className='primary'
 form.onsubmit=e=>{e.preventDefault();const dims=p.slice(4,7)
 fields.forEach((x,i)=>{if(!x.disabled)dims[d.order[i]]=x.valueAsNumber/[1000,100,1][unit]})
 if(resizeItem(p,dims))dlg.close();else msg.textContent=t('تحقق من الأبعاد والفتحات','Check sizes and openings','בדקו מידות ופתחים')}
 dlg.onclose=()=>dlg.remove();dlg.showModal()
 }).title=t('تعديل الأبعاد','Edit dimensions','עריכת מידות')
 button(bar,'×',()=>{close();redraw()}).setAttribute('aria-label',t('إغلاق','Close','סגירה'))
 draw()
 }
 function draw(){
 if(!active||!item)return
 const w=view.clientWidth,h=view.clientHeight,ratio=Math.min(2,devicePixelRatio)
 if(!w||!h)return
 if(lines.width!==Math.round(w*ratio)||lines.height!==Math.round(h*ratio)){lines.width=Math.round(w*ratio);lines.height=Math.round(h*ratio)}
 const c=lines.getContext('2d');c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h)
 if(direct.prepare(w,h)){direct.draw();return}
 const bounds=item.local||item.box,pts=[]
 for(let i=0;i<8;i++){
 const v=point()
 for(let j=0;j<3;j++)v.setComponent(j,(i&(1<<j)?bounds.max:bounds.min).getComponent(j))
 if(item.transform)v.applyMatrix4(item.transform)
 v.project(cam);pts.push([(v.x+1)*w/2,(1-v.y)*h/2])
 }
 const center=pts[0].map((a,j)=>(a+pts[7][j])/2)
 c.font='bold 12px Arial';c.textAlign='center';c.textBaseline='middle'
 const placed=[]
 values(item).forEach((value,n)=>{
 const axis=item.order[n],bit=1<<axis,options=[]
 c.strokeStyle=['#007970','#c74b1f','#2852b5'][n];c.lineWidth=1.5
 pts.forEach(([x,y],i)=>{
 if(i&bit)return
 const [X,Y]=pts[i+bit],l=Math.hypot(X-x,Y-y)
 if(l<2)return
 c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()
 let u=(Y-y)/l,v=(x-X)/l,mx=(x+X)/2,my=(y+Y)/2
 if((mx-center[0])*u+(my-center[1])*v<0){u=-u;v=-v}
 options.push([mx+18*u,my+18*v,Math.abs((mx-center[0])*u+(my-center[1])*v)])
 })
 const text=caption(item)[n]+' '+value,b=c.measureText(text).width+12
 for(const [x,y] of options.sort((a,b)=>b[2]-a[2])){
 if(x<b/2||x>w-b/2||y<12||y>h-12||placed.some(([X,Y,B])=>Math.abs(x-X)<(b+B)/2&&Math.abs(y-Y)<23))continue
 c.fillStyle=c.strokeStyle;c.fillRect(x-b/2,y-10,b,20);c.fillStyle='white';c.fillText(text,x,y);placed.push([x,y,b]);break
 }
 })
 direct.draw()
 }
 function list(){
 dialog.replaceChildren()
 const bar=create(dialog,'section')
 button(bar,t('إغلاق','Close','סגירה'),()=>dialog.close())
 button(bar,units[unit],()=>{unit=(unit+1)%3;choose(item);list()})
 const search=create(dialog,'input');search.type='search';search.placeholder=t('ابحث بالاسم أو الرقم','Find by name or mark','חיפוש בשם או במספר')
 create(dialog,'p',t('أبعاد القطعة محلية. أبعاد النموذج والتجميعات وملفات IFC هي أبعاد الغلاف على المحاور X / Z / Y، وتشمل المخفي.','Parts use local dimensions. Model, assembly and IFC extents follow X / Z / Y including hidden items.','מידות רכיב מקומיות. מעטפת המודל, המכלולים ופריטי IFC לפי X / Z / Y כולל פריטים מוסתרים.'))
 const area=create(dialog,'div');area.style='overflow:auto;max-height:46dvh'
 const nav=create(dialog,'section')
 const head=[t('العنصر','Item','פריט'),...labels,'Axes',t('تفاصيل','Details','פרטים')]
 let filtered=catalog,page=0
 function render(){
 area.replaceChildren();nav.replaceChildren()
 const table=create(area,'table'),header=create(table,'tr')
 head.forEach(s=>create(header,'th',s))
 for(const d of filtered.slice(page*60,page*60+60)){
 const row=create(table,'tr')
 button(create(row,'td'),d.label,()=>{dialog.close();tapped=null;choose(d)})
 const vls=values(d),order=[0,1,2]
 for(const v of [...order.map(i=>vls[i]),order.map(i=>'XYZ'[d.order[i]]).join('/'),info(d)])create(row,'td',v)
 }
 if(page)button(nav,'‹',()=>{page--;render()})
 create(nav,'span',(filtered.length?page+1:0)+' / '+Math.ceil(filtered.length/60)+' · '+filtered.length)
 if((page+1)*60<filtered.length)button(nav,'›',()=>{page++;render()})
 area.scrollTop=0
 }
 search.oninput=()=>{filtered=catalog.filter(d=>d.label.toLowerCase().includes(search.value.trim().toLowerCase()));page=0;render()}
 button(bar,'CSV',()=>{
 const data=[['Item','Length','Width','Height / depth','Axes','Details','Unit'],...filtered.map(d=>{
 const vals=values(d),order=[0,1,2]
 return [d.label,...order.map(i=>vals[i]),order.map(i=>'XYZ'[d.order[i]]).join('/'),info(d),units[unit]]
 })]
 download('csv','\ufeff'+data.map(r=>r.map(v=>'"'+String(v).replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"').join(',')).join('\r\n'))
 })
 render();if(!dialog.open)dialog.showModal()
 }
 return {draw,close,pick(m){if(!active)stop();active=true;tapped=m;collect(m);choose(lookup.get(m));return true},describe(m){if(!lookup.has(m))collect(m);const d=lookup.get(m);return d?values(d).map((v,i)=>caption(d)[i]+' '+v).join(' · ')+' '+units[unit]:''}}
}
