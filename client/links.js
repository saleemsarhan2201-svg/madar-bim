import {MAX_PARTS,MAX_DETAILS} from './limits.js'
import {validRule,endDims} from './smartEnds.js'
import * as T from './three.module.js'
const t=(ar,en,he)=>({ar,en,he})[document.documentElement.lang]
export const endLabel=sign=>sign===-1?t('البداية −','Start −','התחלה −'):t('النهاية +','End +','קצה +')
export function jointCoords(k,a,p,sign=1){
let [kind,x,y,z,w,h,d]=p,theta=(p.angle||0)*Math.PI/180,pitch=(p.pitch||0)*Math.PI/180
if(k===8){a[0]=x;a[1]=y-(a[5]+a[12])/1000;a[2]=z;return}
let depth=(k===4||k===7?a[5]:k===6?a[13]:a[11])/2000
let len=([h,w,d][kind]/2+depth)*sign
let dx=kind===1?len*Math.cos(pitch):0,dz=kind===2?len:0
a[0]=x+dx*Math.cos(theta)+dz*Math.sin(theta)
a[1]=y+h/2+(kind===0?len:kind===1?len*Math.sin(pitch):0)
a[2]=z+dz*Math.cos(theta)-dx*Math.sin(theta)
a[14]=[2,1,0][kind]
}
export function follow(rows,jointRow){
let hosts=new Map(rows.filter(p=>p[0]<3).map(p=>[p.mark,p]))
return rows.map(p=>{
if(!p.host)return p
let parent=hosts.get(p.host),k=p[0]
if(!parent||k<4||k>8||k===8&&parent[0]!==0){p.host=0;return p}
let a=p[8].slice(),sign=k===8?-1:p.end
const adaptive=k===7&&validRule(p.endRule)&&!p.holes?.length&&!p.windowCut
let changed=false
if(adaptive){
 const dims=endDims(parent,p.endRule)
 if(!dims){a[3]=0;return Object.assign(p,{8:a})}
 changed=dims.some((v,i)=>v!==a[i+3])
 a.splice(3,11,...dims)
}
const fitBeam=k===4&&parent[0]===1&&p.fitBeam===true&&!p.windowCut&&!p.holes?.length
if(fitBeam){a[3]=+(parent[6]*1000).toFixed(6);a[4]=+(parent[5]*1000).toFixed(6)}
jointCoords(k,a,parent,sign)
let q=jointRow(k,a)
return Object.assign(q,{...(adaptive?{endRule:p.endRule.slice()}:{}),...(fitBeam?{fitBeam:true}:{}),grade:p.grade,finish:p.finish,stage:changed?0:p.stage,mark:p.mark,group:p.group,level:parent.level,host:p.host,end:sign,windowCut:p.windowCut,holes:p.holes,angle:parent.angle||0,pitch:k===8?0:parent.pitch||0})
})
}
export function addAnchorOptions(form,select,parts,current){
for(let opt of select.options)if(opt.value!=='')opt.textContent=opt.textContent.replace(/^.*?(?=P[0-9])/,'')+' · '+[t('عمود','Column','עמוד'),'X','Z'][parts[+opt.value][0]]
let end=document.createElement('select');end.id='linkEnd';end.style.marginTop='8px'
for(let sign of [1,-1])end.add(new Option(endLabel(sign),sign))
select.after(end)
if(current?.host){select.value=String(parts.findIndex(p=>p.mark===current.host));end.value=String(current.end)}
end.hidden=select.value===''
select.addEventListener('change',()=>{end.hidden=select.value===''})
return end
}
export function confirmDetach(p){return !p.host||confirm(t('تحريك التفصيلة وحدها سيفصلها عن العنصر. متابعة؟','Moving this detail alone will unlink it. Continue?','הזזת הפרט לבדו תנתק את הקישור. להמשיך?'))}
export function installLinks({get,build,valid,home,draw,cam,controls,sceneGroup,stopReview,partName,jointForm,download,reset,drawings}){
const tools=document.getElementById('assemblies'),dlg=document.createElement('dialog')
dlg.style.width='min(96vw,560px)';dlg.id='linkManager';document.body.append(dlg)
let title=t('الوصلات الذكية','Linked details','חיבורים מקושרים')
function btn(root,name,fn){let b=document.createElement('button');b.textContent=name;b.type='button';b.onclick=fn;b.style.cssText='background:#e2f1f3;color:#17495d;font-size:13px;padding:9px';root.append(b);return b}
let button=btn(tools,title,open);button.style.gridColumn='1/-1';tools.insertBefore(button,tools.lastChild.previousSibling)
function repeatDetail(index){
let rows=get(),part=rows[index],k=part[0],foot=k===8
dlg.innerHTML='<section style="margin:0"><h3></h3></section><p></p><select></select><section></section><div style="max-height:40vh;overflow:auto"></div><p role=status></p><section></section>'
dlg.querySelector('h3').textContent=partName(index)
let [header,toolbar,actions]=dlg.querySelectorAll('section'),end=dlg.querySelector('select'),list=dlg.querySelector('div'),summary=dlg.querySelector('[role=status]')
btn(header,t('رجوع','Back','חזרה'),()=>{dlg.close();open()})
dlg.querySelector('p').textContent=t('ينسخ الأبعاد والثقوب. تُستثنى الأطراف التي تحمل تفصيلة من النوع نفسه. راجع الملاءمة قبل التنفيذ.','Copies dimensions and holes. Ends with the same detail type are skipped. Verify fit before use.','מידות וחורים יועתקו. קצוות עם אותו סוג פרט יידלגו. יש לבדוק התאמה לפני ביצוע.')
for(let sign of [1,-1,0])end.add(new Option(sign?endLabel(sign):t('الطرفان','Both ends','שני קצוות'),sign))
end.value=foot?'-1':String(part.end);end.hidden=foot
let checked=new Set(),blocked=new Set(rows.filter(p=>p.host&&p[0]===k).map(p=>p.host+':'+p.end))
let available=rows.map((p,j)=>j).filter(j=>rows[j][0]<=(foot?0:2))
let room=Math.min(MAX_PARTS-rows.length,MAX_DETAILS-rows.filter(p=>p[0]>=4).length)
function ends(p){return (+end.value?[+end.value]:[1,-1]).filter(sign=>!blocked.has(p.mark+':'+sign))}
function count(){return [...checked].reduce((n,j)=>n+ends(rows[j]).length,0)}
let apply=btn(actions,t('إضافة النسخ','Add copies','הוספת עותקים'),()=>{
let items=rows.slice()
for(let j of checked){
let host=rows[j]
for(let sign of ends(host)){
let p=Object.assign(part.slice(),part,{stage:0,mark:0,host:host.mark,end:sign,group:host.group,level:host.level,holes:part.holes.map(v=>v.slice())})
p[8]=part[8].slice();items.push(p)
}}
if(items.length===rows.length||!valid(items))return
build(items);home();dlg.close();open()
})
function update(){
let n=count()
apply.disabled=!n||n>room;apply.style.opacity=apply.disabled?.45:1
summary.textContent=t('تفاصيل جديدة','New details','פרטים חדשים')+' '+n+' / '+room
}
function drawRows(){
list.replaceChildren()
for(let j of available){
let p=rows[j],label=document.createElement('label'),box=document.createElement('input')
label.textContent=partName(j)+(p.group?' · A'+p.group:'')
box.type='checkbox';box.disabled=!ends(p).length
if(box.disabled){label.style.opacity=.45;checked.delete(j)}
box.checked=checked.has(j);box.onchange=()=>{if(box.checked)checked.add(j);else checked.delete(j);update()}
label.append(box);list.append(label)
}
update()
}
btn(toolbar,t('تحديد المتاح','Select available','בחירת זמינים'),()=>{checked=new Set(available);drawRows()})
btn(toolbar,t('مسح التحديد','Clear','ניקוי'),()=>{checked.clear();drawRows()})
end.onchange=drawRows;drawRows()
}
function open(){
stopReview()
let parts=get(),ids=parts.map((p,i)=>i).filter(i=>parts[i][0]>=4&&parts[i][0]<=8)
let linked=ids.filter(i=>parts[i].host).length
dlg.innerHTML='<section style="margin:0"><h3></h3></section><p></p><select></select><div style="max-height:48vh;overflow:auto"></div><section></section>'
dlg.querySelector('h3').textContent=title+' · '+linked+' / '+ids.length
btn(dlg.querySelector('section'),t('إغلاق','Close','סגירה'),()=>dlg.close())
dlg.querySelector('p').textContent=t('التفصيلة المرتبطة تتبع العنصر. حذف العنصر يفصلها ويُبقيها في آخر موقع. الربط هندسي فقط.','Linked details follow the host. Deleting it leaves them in place. Geometry only.','פרטים מקושרים יעקבו אחר הרכיב. מחיקתו משאירה אותם במקומם. קישור גאומטרי בלבד.')
let sel=dlg.querySelector('select'),body=dlg.querySelector('div'),bar=dlg.querySelector('section:last-child')
for(let name of [t('الكل','All','הכול'),t('مرتبطة','Linked','מקושרים'),t('مستقلة','Free','עצמאיים')])sel.add(new Option(name))
function filtered(){return ids.filter(i=>!sel.selectedIndex||!!parts[i].host===(sel.selectedIndex===1))}
function render(){
body.replaceChildren()
for(let i of filtered()){
let row=document.createElement('section'),p=parts[i],h=parts.findIndex(q=>q.mark===p.host)
row.style.cssText='padding:8px 0;border-bottom:1px solid #ddd;gap:5px;flex-wrap:wrap;margin:0'
let name=document.createElement('strong');name.style.cssText='font-size:14px;width:100%'
name.textContent=partName(i)+(p.host?' → P'+p.host+' · '+endLabel(p.end):'')
row.append(name)
btn(row,t('تعديل الربط','Edit link','עריכת קישור'),()=>{dlg.close();jointForm(p[0],i)})
btn(row,t('تكرار','Repeat','שכפול'),()=>repeatDetail(i))
if(h>=0){
btn(row,'PDF · DXF',()=>{
dlg.close();drawings()
let [view,scope]=document.querySelectorAll('#sheet select')
scope.value='h'+p.host;let wide=Math.abs(Math.cos(parts[h].angle*Math.PI/180))>=Math.SQRT1_2;view.selectedIndex=parts[h][0]===0?1:(parts[h][0]===1)===wide?1:2;scope.onchange()
})
btn(row,t('عرض','View','הצגה'),()=>{
dlg.close();side.classList.remove('open');reset();home()
let meshes=sceneGroup().children;meshes.forEach((m,j)=>m.visible=j===h||j===i)
let b=new T.Box3().setFromObject(meshes[i]),center=b.getCenter(new T.Vector3())
let vector=new T.Vector3(...(p[0]===8?[1,1,1]:[[.6,.5,1],[1,.6,.6],[.6,1,.6]][p[8][14]])).applyQuaternion(meshes[i].quaternion)
controls.target.copy(center);cam.position.copy(center).addScaledVector(vector,50)
cam.zoom=Math.min(cam.top,cam.right)*.85/Math.max(.25,b.getSize(new T.Vector3()).length());cam.updateProjectionMatrix();controls.update();draw()
document.getElementById('count').textContent='2'
let banner=document.createElement('button');banner.textContent=t('العودة إلى النموذج','Back to model','חזרה למודל');banner.style.cssText='position:absolute;bottom:90px;left:50%;transform:translateX(-50%);background:#0a766d;color:white'
document.getElementById('view').append(banner);banner.id='closeLinkView';banner.onclick=()=>{banner.remove();reset();home()}
})
btn(row,t('فصل','Unlink','ניתוק'),()=>{let a=parts.slice();a[i]=Object.assign(p.slice(),p,{host:0});build(a);dlg.close();open()})
}
body.append(row)}
if(!body.children.length)body.textContent=t('لا توجد تفاصيل مطابقة. أضف تفصيلة من القائمة أدناه.','No matching details. Add one below.','אין פרטים מתאימים. הוסיפו פרט למטה.')
}
sel.onchange=render;render()
bar.style.cssText='flex-wrap:wrap;gap:6px'
for(let [k,label] of [[4,t('صفيحة','Plate','פלטה')],[7,t('وصلة','Connection','חיבור')],[8,t('قاعدة','Footing','יסוד')]])btn(bar,'+ '+label,()=>{dlg.close();jointForm(k)})
btn(bar,'CSV',()=>download('csv','\ufeffPart,Host,End,X m,Y m,Z m,Yaw deg,Pitch deg\n'+filtered().map(i=>{let p=parts[i];return ['P'+p.mark,p.host?'P'+p.host:'',p.host?p.end:'',...p[8].slice(0,3).map(n=>n.toFixed(6)),p.angle,p.pitch].join(',')}).join('\n')))
dlg.showModal()
}}
