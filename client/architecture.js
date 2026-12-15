import {contours} from './clearances.js'
import {loft} from './loft.js'
import {foldPlan} from './folds.js'
import {surface} from './shell.js'
import * as T from './three.module.js'
const t=(a,b,c)=>({ar:a,en:b,he:c})[document.documentElement.lang]
const roles=['wall','window','door'],money=['ILS','USD','EUR','GBP','AED','SAR','JOD']
export const roleNames=[t('جدار','Wall','קיר'),t('نافذة','Window','חלון'),t('باب','Door','דלת')]
export const roleColors=[0xe1d6bc,0x55afc9,0xad683d]
export const levelName=n=>n===null?t('دون طابق','Unassigned','ללא קומה'):t('منسوب ','Level ','מפלס ')+n+' m'
export const labelOf=(p,names)=>p.role?roleNames[roles.indexOf(p.role)]:names[p[0]]
export function stylePart(m,p){
let i=roles.indexOf(p.role)
m.userData.k=10+i;m.userData.n=roleNames[i];m.material.color.setHex(roleColors[i])
if(i===1){m.material.transparent=true;m.material.opacity=.65;m.material.depthWrite=false}
if(!i)return
let trim=new T.MeshStandardMaterial({color:i===1?0x214358:0x694637})
function strip(x,y,w,h){
let geo=new T.BoxGeometry(w,h,1.08),mesh=new T.Mesh(geo,trim);mesh.position.set(x,y,0);m.add(mesh)}
for(let s of [-1,1]){strip(s*.48,0,.04,1);strip(0,s*.48,1,.04)}
if(i===1)strip(0,0,.024,1)
else strip(.34,-.04,.12,.025)
}
export function cleanBudget(b){
let costs={}
for(let [k,v] of Object.entries(b?.costs||{}))if(/^[a-z0-9_]{1,35}$/.test(k)&&Number.isFinite(v)&&v>=0&&v<=1e10)costs[k]=v
return {currency:money.includes(b?.currency)?b.currency:'ILS',costs}
}
function block(k,x,y,z,w,h,d,level,group,role='',angle=0){
return Object.assign([k,x,y,z,w,h,d],{level,group,role,angle})}
function facade(dst,{x,y,z,w,h,d,level,group,angle,opening,ow,oh,sill,offset}){
let theta=angle*Math.PI/180
function insert(u,v,width,height,role='wall'){
if(width<1e-7||height<1e-7)return
dst.push(block(3,x+u*Math.cos(theta),y+v,z-u*Math.sin(theta),width,height,role==='wall'?d:Math.min(.08,d),level,group,role,angle))}
if(!opening){insert(0,0,w,h);return}
if(opening==='door')sill=0
if(ow+2*Math.abs(offset)>w||oh+sill>h)throw Error()
let left=w/2+offset-ow/2,right=w-left-ow
insert((left-w)/2,0,left,h);insert((w-right)/2,0,right,h)
insert(offset,0,ow,sill);insert(offset,sill+oh,ow,h-sill-oh);insert(offset,sill,ow,oh,opening)
}
function makeBuilding(v,group){
let {x,y,z,w,d,h,n,b}=v,rows=[],th=.2,post=.32,span=(w-post)/b
if(span<2.2)throw Error()
for(let j=0;j<n;j++){
let level=+(y+j*h).toFixed(6),g=group+j,base=level+th,H=h-th
rows.push(block(3,x,level,z,w,th,d,level,g))
for(let s of [-1,1]){
let Z=z+s*(d-post)/2
for(let q=0;q<=b;q++){
let X=x-(w-post)/2+q*span
rows.push(block(0,X,base,Z,post,H,post,level,g))
if(q===b)continue
let door=s===1&&j===0&&q===Math.floor(b/2)
facade(rows,{x:X+span/2,y:base,z:Z,w:span-post,h:H,d:th,level,group:g,angle:0,opening:door?'door':'window',ow:door?1.2:Math.min(2.4,span*.58),oh:door?2.2:1.45,sill:.85,offset:0})
}
facade(rows,{x:x+s*(w-post)/2,y:base,z,w:d-2*post,h:H,d:th,level,group:g,angle:90,opening:'window',ow:Math.min(3,d*.5),oh:1.45,sill:.85,offset:0})
}
if(j===n-1)rows.push(block(3,x,level+h,z,w,th,d,level,g))
}
return rows
}
import {matPlan} from './autoMat.js'
export function quantities(rows,totals){
let map=new Map()
function add(k,name,unit,q){if(q<=0)return
let entry=map.get(k)||{k,name,unit,q:0};entry.q+=q;map.set(k,entry)}
for(let p of rows){
let [k,,,,w,h,d,profile,a]=p
if(p.matRule){const a=matPlan(p);if(a)add('rebar_'+String(a.d).replace('.','_'),'Ø '+a.d+' mm','m',a.meters)}
if(p.role){add(p.role,roleNames[roles.indexOf(p.role)],p.role==='wall'?'m³':'m²',w*h*(p.role==='wall'?d:1));continue}
if(profile){add(profile.toLowerCase().replace(/[^a-z0-9]/g,'_'),profile,'kg',totals(p)[1]);continue}
if(k<4){add('elem'+k,[t('أعمدة مصمتة','Solid columns','עמודים מלאים'),t('كمرات X','Beams X','קורות X'),t('كمرات Z','Beams Z','קורות Z'),t('بلاطات ودرجات','Slabs & treads','תקרות ומדרגות')][k],'m³',w*h*d);continue}
if(k===4||k===7||k===8){
let [W,H,D]=k===8?a.slice(10,13):a.slice(3,6)
let loss=(p.holes||[]).reduce((sum,r)=>sum+Math.PI*r[2]**2/4,0)+(k===7?a[6]*a[7]*Math.PI*(a[10]*.54)**2:0)
for(const loop of contours(p.windowCut))loss+=Math.abs(loop.reduce((s,[x,y],i)=>{const [u,v]=loop[(i+1)%loop.length];return s+x*v-y*u},0))/2
add('plate',t('صفائح صافية','Net plates','פלטות נטו'),'m³',(W*H-loss)*D/1e9)}
if(k===5||k===7)add('bolts',t('براغي','Bolts','ברגים'),'pcs',a[6]*a[7])
if(k===6||k===7)add('weld',t('لحام','Weld','ריתוך'),'m',a[12]/1000)
if(k===8)add('base',t('خرسانة القواعد','Footing concrete','בטון יסודות'),'m³',a[3]*a[4]*a[5]/1e9)
if(k>=8)add('rebar_'+String(a[7]).replace('.','_'),'Ø '+a[7]+' mm','m',(a[8]*(a[3]-2*a[6])+a[9]*(a[4]-2*a[6]))/1000)
}
for(const p of rows.folds||[])add('fold_'+String(p.t).replace('.','_'),t('صفائح مطوية','Bent plates','פלטות מכופפות')+' '+p.t+' mm','m²',foldPlan(p).area)
if(rows.shell){
 const {volume,net}=surface(rows.shell)
 if(volume)add('shell_volume',t('السطح المنحني الصافي','Net curved surface','משטח מעוגל נטו'),'m³',volume)
 else add('shell_area',t('سطح بلا سماكة','Surface without thickness','משטח ללא עובי'),'m²',net)
}
for(const item of rows.lofts||[])add('loft_volume',t('الأجسام متغيّرة المقطع','Lofts','גופים בחתך משתנה'),'m³',loft(item.stations,item.n,item.inset).volume/1e9)
return [...map.values()]}
export function architecture({get,build,valid,home,stopReview,download,totals,partName,drawings,editPart,sceneGroup}){
let box=document.createElement('div');box.id='architect'
let editor=document.getElementById('editor')
editor.firstElementChild.after(box)
let dlg=document.createElement('dialog');dlg.id='architecture';document.body.append(dlg)
let css=document.createElement('style')
css.textContent=`
#architect{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px}
#architect button{background:#d9f4ed;color:#095853;font-size:13px;padding:12px 4px}
#architect button:first-child{background:#087c73;color:white}
#architect button:hover{box-shadow:inset 0 0 0 2px #39bca7}
#architecture{width:min(96vw,640px);padding:19px}
#architecture section{gap:5px;flex-wrap:wrap;margin:8px 0}
#architecture input{width:100%;border:1px solid #c7d6e0;border-radius:7px;height:37px;padding:6px;direction:ltr}
#architecture table{width:100%;font-size:13px;text-align:start;border-collapse:collapse}
#architecture td,#architecture th{padding:8px 4px;text-align:start;border-bottom:1px solid #e3eaf0}
#architecture td input{min-width:58px;max-width:100px}
#architecture [role=alert]{color:#ac4216}
#architecture output{display:block;padding:12px;margin:12px 0;color:#125348;background:#e2f4ef;border-radius:8px;font-weight:bold}
#architecture button:not(.primary){background:#edf2f7}
#editor summary{font-weight:bold;cursor:pointer;padding:12px 2px;border-top:1px solid #d7e2ea}
#editor details{margin-bottom:6px}
#editor #summary{border-radius:9px;background:#eff5f8;padding:10px}
@media(max-width:490px){#architecture{padding:12px}#architecture td,#architecture th{font-size:11px;padding:7px 2px}}
`
document.head.append(css)
let close=t('إغلاق','Close','סגירה'),save=t('تطبيق','Apply','החלה')
function btn(el,label,fn,primary=false){let b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;if(primary)b.className='primary';el.append(b);return b}
function open(name){
stopReview();dlg.innerHTML='<section><h3></h3></section><form></form><p role=alert></p>'
dlg.querySelector('h3').textContent=name;btn(dlg.querySelector('section'),close,()=>dlg.close())
dlg.showModal();dlg.scrollTop=0
let form=dlg.querySelector('form');form.onsubmit=e=>e.preventDefault();return form}
function fail(){dlg.querySelector('[role=alert]').textContent=t('راجع الأبعاد والمسافات وعدد العناصر. يجب أن تقع الفتحة داخل الجدار.','Check dimensions and counts. The opening must fit inside the wall.','בדקו מידות וכמויות. הפתח חייב להיכנס לקיר.')}
function paragraph(root,text){let p=document.createElement('p');p.textContent=text;root.append(p)}
function select(root,options){let s=document.createElement('select');options.forEach(([label,key])=>s.add(new Option(label,key)));root.append(s);return s}
function field(el,key,label,value,min=.01,max=500,step='any'){
let l=document.createElement('label'),i=document.createElement('input');l.textContent=label;Object.assign(i,{type:'number',name:key,value,min,max,step,required:true});l.append(i);el.append(l);return i}
function groupId(){return 1+Math.max(0,...get().map(p=>p.group||0))}
function add(rows,v,mode){
let all=get().concat(rows)
if(!mode&&!get().length){
let x=Array.from({length:v.b+1},(_,j)=>+(v.x+(v.w-.32)*(j/v.b-.5)).toFixed(6)),z=[v.z-(v.d-.32)/2,v.z+(v.d-.32)/2].map(n=>+n.toFixed(6))
if([...x,...z].every(n=>Math.abs(n)<=500))all.axes={x,z,smart:true,show:true}
}
if(!valid(all))return fail()
build(all);home();dlg.close();side.classList.remove('open')}
function create(mode){
let form=open(mode?wall:building)
paragraph(form,t('الأبعاد بالمتر. يضاف النموذج إلى المشروع الحالي عند الإحداثيات المحددة.','Dimensions in meters. Adds to this project at the specified coordinates.','מידות במטרים. המודל יתווסף לפרויקט במיקום הנתון.'))
let opening=mode?select(form,[[roleNames[0],''],[roleNames[0]+' + '+roleNames[1],'window'],[roleNames[0]+' + '+roleNames[2],'door']]):null
let grid=document.createElement('div');grid.className='fields';form.append(grid)
for(let key of ['x','y','z'])field(grid,key,key.toUpperCase(),0,-500)
field(grid,'w',t('العرض','Width','רוחב'),mode?5:12,mode?.1:3)
field(grid,'d',mode?t('سمك الجدار','Wall thickness','עובי קיר'):t('العمق','Depth','עומק'),mode?.2:9,mode?.01:3)
field(grid,'h',mode?t('الارتفاع','Height','גובה'):t('ارتفاع الطابق','Story height','גובה קומה'),3.2,mode?.1:2.6)
if(mode){
field(grid,'angle','Y °',0,-360,360)
let ow=field(grid,'ow',t('عرض الفتحة','Opening width','רוחב פתח'),1.2),oh=field(grid,'oh',t('ارتفاع الفتحة','Opening height','גובה פתח'),1.4),sill=field(grid,'sill',t('ارتفاع الجلسة','Sill height','גובה סף'),.9,0),offset=field(grid,'offset',t('الإزاحة عن المركز','Offset from center','היסט מהמרכז'),0,-500)
opening.onchange=()=>{for(let i of [ow,oh,sill,offset])i.parentNode.hidden=!opening.value
sill.parentNode.hidden=opening.value!=='window';oh.value=opening.value==='door'?2.1:1.4};opening.onchange()
}else{
field(grid,'n',t('عدد الطوابق','Stories','קומות'),3,1,40,1)
field(grid,'b',t('بحور الواجهة','Facade bays','מפתחים בחזית'),3,1,12,1)
paragraph(form,t('ينشئ طوابق وأعمدة وجدرانًا ونوافذ ومدخلًا. السلالم تُضاف من إنشاء هياكل.','Generates floors, columns, walls, windows and an entrance. Add stairs from Structures.','יוצר קומות, עמודים, קירות, חלונות וכניסה. הוסיפו מדרגות דרך מבנים.'))}
if(get().length){
let edge=new T.Box3().setFromObject(sceneGroup()).max.x,custom=false
let x=form.elements.x,w=form.elements.w
function suggest(){if(!custom)x.value=Math.min(500,Math.max(-500,Math.ceil(edge+2+Number(w.value)/2)))}
x.oninput=()=>custom=true;w.oninput=suggest;suggest()
paragraph(form,t('اقتراح موضع بجوار التصميم. غيّر X لوضعه في مكان آخر.','Suggested position beside the design. Edit X to place it elsewhere.','המיקום המוצע לצד התכנון. אפשר לשנות את X.'))
}
let submit=btn(form,t('إضافة للمشروع','Add to project','הוספה לפרויקט'),null,true);submit.type='submit'
form.onsubmit=e=>{e.preventDefault();let v=Object.fromEntries([...new FormData(form)].map(([k,v])=>[k,+v])),rows=[]
try{if(mode)facade(rows,{...v,opening:opening.value,level:v.y,group:groupId()});else rows=makeBuilding(v,groupId())}catch{return fail()}
add(rows,v,mode)}
}
const building=t('مبنى متعدد الطوابق','Multi-story','בניין קומות'),wall=t('جدار وفتحات','Walls & openings','קירות ופתחים'),cost=t('تقدير التكلفة','Estimate','אומדן עלויות'),sheets=t('مخططات المجموعات','Group sheets','שרטוטי מכלולים')
btn(box,building,()=>create(false));btn(box,wall,()=>create(true))
btn(box,cost,()=>{
let form=open(cost),rows=get(),entries=quantities(rows,totals),b=cleanBudget(rows.budget)
if(!entries.length){paragraph(form,t('أضف عناصر أولًا','Add elements first','הוסיפו רכיבים תחילה'));return}
paragraph(form,t('أدخل سعر الوحدة. الخانات الفارغة غير محسوبة. تغيير العملة لا يحوّل الأسعار.','Enter unit rates. Blank rows are excluded. Currency selection does not convert rates.','הזינו מחירי יחידה. שורות ריקות לא מחושבות. בחירת מטבע אינה ממירה מחירים.'))
let currency=select(form,money.map(m=>[m,m]));currency.value=b.currency
let headings=[t('البند','Item','פריט'),t('الكمية','Quantity','כמות'),t('السعر','Rate','מחיר'),t('المجموع','Total','סכום')]
let table=document.createElement('table'),head=table.insertRow(),total=document.createElement('output');form.append(table,total)
headings.forEach(h=>head.insertCell().textContent=h)
for(let e of entries){
let r=table.insertRow();r.insertCell().textContent=e.name;r.insertCell().textContent=+e.q.toFixed(6)+' '+e.unit
e.input=document.createElement('input');Object.assign(e.input,{type:'number',min:0,max:1e10,step:'any',value:b.costs[e.k]??'',placeholder:'—'})
e.input.setAttribute('aria-label',e.name);r.insertCell().append(e.input);e.result=r.insertCell()
}
let sum,missing
function calculate(){
sum=missing=0
for(let e of entries){
e.rate=e.input.valueAsNumber
if(!e.input.validity.valid||!Number.isFinite(e.rate)){missing++;e.result.textContent='—';continue}
e.result.textContent=(e.rate*e.q).toFixed(2);sum+=Math.round(e.rate*e.q*100)}
total.textContent=currency.value+' '+(sum/100).toFixed(2)+' · '+t('بنود غير مسعّرة','Unpriced items','ללא מחיר')+' '+missing
}
form.oninput=calculate;currency.onchange=calculate;calculate()
paragraph(form,t('الكميات هندسية قبل خصم التداخلات. لا تشمل الهدر أو العمل أو الضرائب.','Geometric quantities before overlap deductions. Excludes waste, labor and taxes.','כמויות גאומטריות לפני ניכוי חפיפות. ללא פחת, עבודה ומסים.'))
let buttons=document.createElement('section');form.append(buttons)
btn(buttons,t('حفظ الأسعار','Save rates','שמירת מחירים'),()=>{
if(!form.reportValidity())return
calculate();b.currency=currency.value
for(let e of entries){if(Number.isFinite(e.rate))b.costs[e.k]=e.rate;else delete b.costs[e.k]}
let a=rows.slice();a.budget=b;build(a);dlg.close()
},true)
btn(buttons,'CSV',()=>{
if(!form.reportValidity())return
calculate();let exportRows=[headings.concat(currency.value),...entries.map(e=>[e.name,e.q.toFixed(6),e.input.value,e.result.textContent,e.unit]),['TOTAL','','',(sum/100).toFixed(2),currency.value],['UNPRICED',missing]]
download('csv','\ufeff'+exportRows.map(r=>r.join(',')).join('\n'))})
})
btn(box,sheets,()=>{if(!get().length)return drawings()
drawings()
let scope=document.querySelectorAll('#sheet select')[1],opt=[...scope.options].find(o=>o.value.startsWith('a')&&o.value!=='all')
if(opt){scope.value=opt.value;scope.onchange()}})
for(let [name,ids] of [[t('الهياكل والتجميع','Structures & groups','מבנים ומכלולים'),['assemblies','fabricate']],[t('الرسم والتعديل','Drawing tools','כלי שרטוט'),['sketch']],[t('الملفات والتفاصيل','Files & details','קבצים ופרטים'),['actions']]]){
let details=document.createElement('details'),summary=document.createElement('summary')
summary.textContent=name;details.append(summary);details.open=true
document.getElementById(ids[0]).before(details);for(let id of ids)details.append(document.getElementById(id))}
}
