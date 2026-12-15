import {MAX_PARTS,MAX_DETAILS} from './limits.js'
import {validRule} from './smartEnds.js'
import * as T from './three.module.js'
import {OrbitControls} from './orbit.js'
let activePick=null
export function stopPicking(){activePick?.end()}
export function pickAllowed(m){return !activePick||activePick.allow(m)}
export function pickMesh(m){if(!activePick)return false;activePick.tap(m);return true}
const t=(ar,en,he)=>({ar,en,he})[document.documentElement.lang]
const id=n=>Number.isSafeInteger(n)&&n>0&&n<1e9?n:0
const spec=v=>typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9 ._-]{0,23}$/.test(v)?v:''
export function meta(p){return {...(typeof p?.connLib==='string'&&/^((ST|CS|GU|ME|BR|CP|CA|BX|HA|EM|EC|LL|BT):\d{1,9}:-?1|(SP|PC|BS|AP|DP|SR|WB|VB|GR|FB|TN):\d{1,9}:\d{1,9})$/.test(p.connLib)?{connLib:p.connLib}:{}),...(p?.matRule?{matRule:Array.isArray(p.matRule)?p.matRule.slice():[]}:{}),...(validRule(p?.endRule)&&p.host?{endRule:p.endRule.slice()}:{}),...(p?.fitBeam===true&&p?.[0]===4?{fitBeam:true}:{}),cage:p?.cage??null,windowCut:p?.windowCut??null,miter:p?.miter??null,grade:spec(p?.grade),finish:spec(p?.finish),stage:Number.isInteger(p?.stage)&&p.stage>=0&&p.stage<=5?p.stage:0,host:id(p?.host),end:p?.end===-1?-1:1,role:['wall','window','door'].includes(p?.role)?p.role:'',level:Number.isFinite(p?.level)&&Math.abs(p.level)<=500?p.level:null,pitch:p?.pitch??0,mark:id(p?.mark),group:id(p?.group)}}
export function numberParts(rows){
let used=new Set(),next=Math.max(0,...rows.map(p=>id(p.mark)))+1
for(let p of rows){
if(!id(p.mark)||used.has(p.mark))p.mark=next++
used.add(p.mark)
}}
export function generate(type,v,profile,profiles){
let {x,y,z,w,h,d,r,n,b,rail}=v,items=[]
function box(k,X,Y,Z,W,H,D,tilt=0,pr){
let a=[k,x+X,y+Y,z+Z,W,H,D]
if(pr)a.push(pr)
a.pitch=tilt;items.push(a)}
function beam(X,Y,U,V,Z,size=.14,steel=true,depth=size){
let length=Math.hypot(U-X,V-Y),pr=steel&&profile?profile:null
if(pr){size=profiles[pr][0]/1000;depth=profiles[pr][1]/1000}
box(1,(X+U)/2,(Y+V-size)/2,Z,length,size,depth,Math.atan2(V-Y,U-X)*180/Math.PI,pr)}
function truss(Y,Z){
let left=-w/2,step=w/n
let H=j=>Y+r*(1-Math.abs(2*j/n-1))
beam(left,Y,-left,Y,Z)
beam(left,Y,0,Y+r,Z);beam(0,Y+r,-left,Y,Z)
for(let j=1;j<n;j++){
let u=left+j*step
beam(u,Y,u,H(j),Z,.085)
if(j<n/2)beam(u,H(j),u+step,Y,Z,.09)
if(j>n/2)beam(u-step,Y,u,H(j),Z,.09)
}}
function roof(Y){
let tilt=Math.atan2(r,w/2)*180/Math.PI,len=Math.hypot(r,w/2)
for(let sign of [-1,1])box(3,sign*w/4,Y+r/2-.03,0,len,.06,d,-sign*tilt)}
if(type===0)truss(0,0)
if(type===1)roof(0)
if(type===2){
for(let j=0;j<=b;j++){
let Z=-d/2+j*d/b
for(let sign of [-1,1])box(0,sign*w/2,0,Z,.28,h,.28)
truss(h,Z)}
for(let j=0;j<=4;j++)box(2,w*(j/4-.5),h+r*(1-Math.abs(j/2-1))+.09,0,.1,.12,d)
roof(h+.25)}
function railing(Z,start,end,Y,V,count){
for(let j=0;j<=count;j++){
let u=j/count
box(0,start+u*(end-start),Y+u*(V-Y),Z,.045,rail,.045)}
for(let a of [.5,1])beam(start,Y+rail*a,end,V+rail*a,Z,.05,false)}
if(type===3){
let step=d/n,rise=h/n,th=Math.min(.065,rise*.6)
for(let j=0;j<n;j++)box(3,-d/2+(j+.5)*step,(j+1)*rise-th,0,step,th,w)
for(let sign of [-1,1]){
let Z=sign*(w/2-.05)
beam(-d/2,-.09,d/2,h-.09,Z,.15,false,.07)
railing(Z,-d/2+step/2,d/2-step/2,rise,h,n-1)
}}
if(type===4)railing(0,-d/2,d/2,0,0,n)
return items
}
export function assemblies({shapeFor,axis,size,follow,jointRow,clashes,labelOf,kinds,levelName,cam,renderer,get,build,home,valid,partName,moved,stopReview,download,group,draw,profiles}){
let menu=document.createElement('div');menu.id='assemblies';document.getElementById('fabricate').before(menu)
let dlg=document.createElement('dialog');dlg.id='builder';document.body.append(dlg)
let css=document.createElement('style');css.textContent='#assemblies{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:9px}#assemblies button{font-size:13px;background:#135567;color:white;padding:11px 5px}#builder{width:min(95vw,500px)}#builder section{margin:9px 0;flex-wrap:wrap;gap:5px}#builder button{background:#e4f4f2;color:#126058}#builder .primary{background:#087d75;color:white}#builder select{margin:6px 0}#builder [role=alert]{color:#a34221}#members{max-height:170px;overflow:auto;background:#f1f5f8;padding:6px}#members label{padding:6px;justify-content:space-between}'
document.head.append(css)
const types=[t('جمالون','Truss','אגד'),t('سقف مائل','Pitched roof','גג משופע'),t('هنجر','Hangar','האנגר'),t('سلم ودرابزين','Stairs & rails','מדרגות ומעקות'),t('درابزين','Railing','מעקה')]
const create=t('إنشاء هياكل','Structures','מבנים'),manage=t('تجميع وترقيم','Assemblies','מכלולים')
const labels={x:'X',y:'Y',z:'Z',w:t('العرض','Width','רוחב'),h:t('الارتفاع','Height','גובה'),d:t('الطول','Length','אורך'),r:t('ارتفاع القمة','Roof rise','גובה רכס'),n:t('عدد التقسيمات','Divisions','חלוקות'),b:t('عدد البحور','Bays','מפתחים'),rail:t('ارتفاع الدرابزين','Rail height','גובה מעקה')}
function button(root,name,fn,primary=false){let b=document.createElement('button');b.type='button';b.textContent=name;b.onclick=fn;if(primary)b.className='primary';root.append(b);return b}
function field(root,key,val,min,max,step='any'){
let l=document.createElement('label');l.textContent=labels[key]
let input=document.createElement('input');Object.assign(input,{type:'number',name:key,value:val,min,max,step,required:true})
l.append(input);root.append(l);return input}
function dialog(name){
stopReview();dlg.innerHTML='<section><h3></h3></section><form></form><p role=alert></p>'
dlg.querySelector('h3').textContent=name;button(dlg.querySelector('section'),t('إغلاق','Close','סגירה'),()=>dlg.close())
dlg.showModal();dlg.scrollTop=0;return dlg.querySelector('form')}
function fail(){dlg.querySelector('[role=alert]').textContent=t('راجع الأبعاد والاختيار وحدود المشروع.','Check dimensions, selection and project limits.','בדקו מידות, בחירה ומגבלות הפרויקט.')}
function next(){return 1+Math.max(0,...get().map(p=>p.group||0))}
function apply(rows){
if(!valid(rows)){fail();return}
build(rows);home();dlg.close();side.classList.remove('open')}
button(menu,create,()=>{
let form=dialog(create),kind=document.createElement('select')
types.forEach((label,i)=>kind.add(new Option(label,i)))
form.append(kind)
let area=document.createElement('div');form.append(area)
function update(){
let k=+kind.value
area.innerHTML='<p></p><div class=fields></div><section></section>'
area.querySelector('p').textContent=t('الأبعاد بالمتر. X وZ للمركز وY لمنسوب البداية. تضاف المجموعة للتصميم الحالي. القيم أمثلة للنمذجة فقط.','Meters. X and Z locate the center, Y the start level. Adds to this design. Example values for modeling only.','מידות במטרים. X ו־Z למרכז, Y למפלס ההתחלה. המכלול יתווסף לתכנון. הערכים להמחשה בלבד.')
let f=area.querySelector('.fields')
for(let key of ['x','y','z'])field(f,key,0,-500,500)
if(k!==4)field(f,'w',k===3?1.4:12,.2,200)
if(k===2||k===3)field(f,'h',k===2?5:3,.2,100)
if(k!==0)field(f,'d',[0,16,24,5,4][k],.2,300)
if(k<=2)field(f,'r',2,.1,80)
if(k===2)field(f,'b',4,1,24,1)
if(k===3)labels.n=t('عدد الدرجات','Steps','מדרגות')
else labels.n=t('عدد التقسيمات','Divisions','חלוקות')
if(k!==1)field(f,'n',[8,0,8,16,4][k],k<3?4:2,k<3?32:60,k<3?2:1)
if(k>=3)field(f,'rail',1,.1,4)
if(k===0||k===2){
let pr=document.createElement('select');pr.name='profile'
pr.add(new Option(t('جمالون بمقاطع مستطيلة','Rectangular truss members','חתכים מלבניים לאגד'),''))
for(let name of Object.keys(profiles))pr.add(new Option(name,name))
area.querySelector('section').before(pr)}
let submit=button(area.querySelector('section'),t('إضافة للتصميم','Add to design','הוספה לתכנון'),null,true);submit.type='submit'
}
kind.onchange=update;update()
form.onsubmit=e=>{
e.preventDefault();let data=new FormData(form),v=Object.fromEntries([...data].map(([key,val])=>[key,Number(val)]))
let added=generate(+kind.value,v,data.get('profile'),profiles),gid=next()
added.forEach(p=>p.group=gid)
apply(get().concat(added))}
})
const pickBar=document.createElement('div')
pickBar.id='pickBar'
document.getElementById('view').append(pickBar)
css.textContent+='#pickBar:not([hidden]){display:flex;position:absolute;top:84px;left:50%;transform:translateX(-50%);align-items:center;gap:5px;background:#12364c;color:white;padding:6px;border-radius:12px;max-width:98%;z-index:1;box-shadow:0 4px 12px #1233}#pickBar button{color:#12364c;min-height:40px;padding:8px;font-size:13px;white-space:nowrap}#pickBar .primary{background:#52e0c8}#pickBar span{padding:4px;white-space:nowrap}'
pickBar.hidden=true
const chosen=new Map(),total=document.createElement('span')
pickBar.append(total)
function clearPick(){
 for(const [m,color] of chosen)m.material.emissive.setHex(color)
 chosen.clear();total.textContent='0';finish.disabled=true;draw()
}
function endPick(){
 filterDlg.close();rules=[];allowed=()=>true;filters.textContent=filterName;filters.classList.remove('on')
 setMode(0);activePick=null;pickBar.hidden=true;clearPick()
}
const finish=button(pickBar,t('تعديل','Edit','עריכה'),()=>{
 const indices=new Set([...chosen.keys()].map(m=>m.userData.index))
 endPick();openManage(indices)
},true)
button(pickBar,t('مسح التحديد','Clear','ניקוי'),clearPick)
button(pickBar,t('إلغاء','Cancel','ביטול'),endPick)
const surface=document.createElement('div'),box=document.createElement('div')
surface.id='pickArea';surface.hidden=true;surface.append(box);pickBar.before(surface)
css.textContent+='#pickArea{position:absolute;inset:0;cursor:crosshair;touch-action:none;user-select:none}#pickArea div{position:absolute;pointer-events:none;border:2px solid #0871cb;background:#1788dd30}#pickBar:not([hidden]){width:max-content;flex-wrap:wrap;justify-content:center;top:74px}#pickBar button{padding:6px}#pickBar button.on{background:#ffe5a3}#pickBar small{flex-basis:100%;text-align:center;color:white;font-size:12px}'
box.hidden=true
let anchor=null,mode=0
const modes=[t('لمس','Tap','מגע'),t('داخل','Inside','בפנים'),t('تقاطع','Crossing','חוצה'),t('استبعاد','Remove','הסרה')]
const filterDlg=document.createElement('dialog')
filterDlg.id='pickFilters';document.body.append(filterDlg)
css.textContent+='#pickFilters{max-height:88dvh;padding:16px}#pickFilters label{display:block;padding:5px}#pickFilters select{margin-top:4px}#pickFilters section{gap:6px;flex-wrap:wrap}#pickFilters button:not(.primary){background:#edf5f8}#pickFilters output{display:block;color:#096e68;font-weight:bold;padding:10px 4px}#pickFilters .fields{grid-template-columns:repeat(2,minmax(0,1fr))}'
const filterName=t('فلتر','Filter','סינון')
const filters=button(pickBar,filterName,openFilters)
let rules=[],allowed=()=>true
function openFilters(){
 const rows=get(),meshes=group().children
 const missing='—'
 const specs=[
 [t('النوع','Type','סוג'),p=>labelOf(p,kinds)],
 [t('المقطع','Profile','חתך'),p=>p[7]||missing],
 [t('الطابق','Level','מפלס'),p=>levelName(p.level)],
 [t('التجميعة','Assembly','מכלול'),p=>p.group?'A'+p.group:missing],
 [t('الخامة','Grade','דרגה'),p=>p.grade||missing],
 [t('التشطيب','Finish','גימור'),p=>p.finish||missing]]
 filterDlg.innerHTML='<section><h3></h3></section><div class="fields"></div><output></output><section></section>'
 filterDlg.querySelector('h3').textContent=t('فلترة التحديد','Selection filters','מסנני בחירה')
 const head=filterDlg.firstChild,actions=filterDlg.lastChild,out=filterDlg.querySelector('output')
 button(head,t('إغلاق','Close','סגירה'),()=>filterDlg.close())
 const fields=specs.map(([title,read],i)=>{
 const l=document.createElement('label'),s=document.createElement('select')
 l.textContent=title;l.append(s);filterDlg.querySelector('.fields').append(l)
 s.add(new Option(t('الكل','All','הכול'),''))
 const values=[...new Set(rows.map(read))].sort((a,b)=>String(a).localeCompare(String(b),'en',{numeric:true}))
 for(const value of values)s.add(new Option(value,value))
 s.value=rules[i]||'';s.onchange=refresh
 return s
 })
 function test(values){return m=>values.every((v,i)=>!v||String(specs[i][1](rows[m.userData.index]))===v)}
 function refresh(){
 const ok=test(fields.map(s=>s.value))
 const count=meshes.filter(m=>m.visible&&ok(m)).length
 out.textContent=t('مطابق في الطبقات الظاهرة','Matching in visible layers','מתאימים בשכבות גלויות')+' · '+count+' / '+rows.length
 select.disabled=!count
 }
 function commit(all){
 rules=fields.map(s=>s.value)
 allowed=test(rules)
 const n=rules.filter(Boolean).length
 filters.textContent=filterName+(n?' · '+n:'')
 filters.classList.toggle('on',!!n)
 for(const m of [...chosen.keys()])if(!allowed(m))activePick.toggle(m)
 if(all)for(const m of meshes)if(m.visible&&allowed(m)&&!chosen.has(m))activePick.toggle(m)
 activePick.tap(null);filterDlg.close()
 }
 const select=button(actions,t('تحديد المطابق','Select matches','בחירת התאמות'),()=>commit(true),true)
 button(actions,t('تطبيق الفلتر','Apply filter','החלת סינון'),()=>commit(false))
 button(actions,t('تصفير','Reset','איפוס'),()=>{fields.forEach(s=>s.value='');refresh()})
 const note=document.createElement('p')
 note.textContent=t('التطبيق يستبعد غير المطابق من التحديد. تحديد المطابق يشمل العناصر خلف غيرها وخارج إطار الشاشة في الطبقات الظاهرة.','Applying removes nonmatches from selection. Select matches includes obscured and offscreen items in visible layers.','החלה מסירה פריטים שאינם מתאימים. בחירת התאמות כוללת גם פריטים מוסתרים מאחורי אחרים ומחוץ למסך בשכבות גלויות.')
 filterDlg.append(note);refresh();filterDlg.showModal()
}
const tool=button(pickBar,'▧ '+modes[1],()=>setMode((mode+1)%4))
const hint=document.createElement('small');pickBar.append(hint)
function setMode(i){
 mode=i;anchor=null;surface.hidden=!i;box.hidden=true;hint.hidden=!i
 tool.textContent=i?'▧ '+modes[i]:'▧ '+t('إطار','Box','מסגרת')
 tool.classList.toggle('on',!!i)
 hint.textContent=[null,t('اسحب لضم العناصر بالكامل','Drag to include fully enclosed items','גרירה לבחירת פריטים הכלולים במלואם'),t('اسحب لضم العناصر المتقاطعة','Drag to add crossing items','גרירה להוספת פריטים חוצים'),t('اسحب لاستبعاد العناصر المتقاطعة','Drag to remove crossing items','גרירה להסרת פריטים חוצים')][i]||''
 if(i)hint.textContent+=' · '+t('التالي','Next','הבא')+' '+modes[(i+1)%4]
}
setMode(0)
function rect(e){
 const b=surface.getBoundingClientRect(),x=Math.max(0,Math.min(b.width,e.clientX-b.left)),y=Math.max(0,Math.min(b.height,e.clientY-b.top))
 return [Math.min(x,anchor.x),Math.min(y,anchor.y),Math.max(x,anchor.x),Math.max(y,anchor.y)]
}
pickBar.addEventListener('touchend',e=>{const b=e.target.closest('button');if(!b||e.touches.length)return;e.preventDefault();const p=e.changedTouches[0];if(document.elementFromPoint(p.clientX,p.clientY)===b)b.click()},{passive:false})
surface.onpointerdown=e=>{
 if(anchor||!e.isPrimary||e.button!==0)return
 surface.setPointerCapture(e.pointerId)
 const b=surface.getBoundingClientRect()
 anchor={id:e.pointerId,x:e.clientX-b.left,y:e.clientY-b.top}
}
surface.onpointermove=e=>{
 if(anchor?.id!==e.pointerId)return
 const [l,u,r,b]=rect(e)
 box.hidden=false
 box.style.cssText='left:'+l+'px;top:'+u+'px;width:'+(r-l)+'px;height:'+(b-u)+'px;'+(mode===1?'':'border-style:dashed;')+(mode===3?'border-color:#c5381b;background:#db361329':'')
}
surface.onlostpointercapture=surface.onpointercancel=e=>{
 if(anchor?.id===e.pointerId){box.hidden=true;anchor=null}
}
surface.onpointerup=e=>{
 if(anchor?.id!==e.pointerId)return
 const [l,u,r,b]=rect(e)
 anchor=null;box.hidden=true
 if(r-l<3||b-u<3)return
 const w=surface.clientWidth,h=surface.clientHeight
 cam.updateMatrixWorld();group().updateMatrixWorld(true)
 const v=cam.position.clone()
 for(const m of group().children){
 if(!m.visible||!allowed(m))continue
 const geo=m.geometry
 if(!geo.boundingBox)geo.computeBoundingBox()
 const bounds=geo.boundingBox
 if(!bounds||bounds.isEmpty())continue
 let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
 const outside=renderer.clippingPlanes.map(()=>true)
 for(let i=0;i<8;i++){
 v.set((i&1?bounds.max:bounds.min).x,(i&2?bounds.max:bounds.min).y,(i&4?bounds.max:bounds.min).z).applyMatrix4(m.matrixWorld)
 renderer.clippingPlanes.forEach((p,j)=>{if(p.distanceToPoint(v)>=0)outside[j]=false})
 v.project(cam)
 const x=(v.x+1)*w/2,y=(1-v.y)*h/2
 left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
 }
 if(outside.some(Boolean))continue
 const hit=mode===1?left>=l&&right<=r&&top>=u&&bottom<=b:right>=l&&left<=r&&bottom>=u&&top<=b
 if(hit&&chosen.has(m)===(mode===3))activePick.toggle(m)
 }
 activePick.tap(null)
}
function beginPick(indices){
 stopReview();side.classList.remove('open');pickBar.hidden=false
 function toggle(m){
 if(!m)return
 if(chosen.has(m)){m.material.emissive.setHex(chosen.get(m));chosen.delete(m)}
 else{chosen.set(m,m.material.emissive.getHex());m.material.emissive.setHex(0xba5200)}
 }
 for(const i of indices)toggle(group().children[i])
 activePick={end:endPick,allow:m=>allowed(m),toggle,tap(m){toggle(m);total.textContent=String(chosen.size);finish.disabled=!chosen.size;draw()}}
 activePick.tap(null)
}
const pickLabel=t('تحديد من النموذج','Pick in model','בחירה במודל')
button(menu,pickLabel,()=>beginPick([]))
button(menu,manage,()=>openManage(new Set()))
const bulk=document.createElement('dialog');bulk.id='bulkEdit';document.body.append(bulk)
css.textContent+='#bulkEdit{width:min(96vw,650px);max-height:91dvh;padding:16px}#bulkEdit section{flex-wrap:wrap;gap:7px}#bulkEdit .fields{grid-template-columns:repeat(2,minmax(0,1fr))}#bulkEdit select{margin-top:5px}#bulkEdit button:not(.primary){background:#e1f4f1;color:#165d61}#bulkEdit pre{padding:10px;background:#f3f7fa;direction:ltr;text-align:left;overflow:auto;max-height:22vh;line-height:1.8}#bulkEdit output{display:block;padding:9px;color:#126460;font-weight:bold;white-space:pre-line}'
function editBatch(ids){
 if(!ids.size)return fail()
 bulk.innerHTML='<section><strong></strong></section><div class="fields"></div><p></p><section></section><output></output><pre hidden></pre><section></section>'
 const [head,form,help,actions,summary,report,commit]=bulk.children
 head.firstChild.textContent=t('خصائص المحدد','Selection properties','מאפייני הבחירה')+' · '+ids.size
 button(head,t('إغلاق','Close','סגירה'),()=>bulk.close())
 function pick(key,name,values){
 const label=document.createElement('label'),s=document.createElement('select')
 label.textContent=name;s.name=key;label.append(s);form.append(label)
 s.add(new Option(t('دون تغيير','Keep','ללא שינוי'),'*'))
 for(const v of values)s.add(new Option(v||t('غير محدد','Unspecified','לא מוגדר'),v))
 return s
 }
 const profile=pick('profile',t('المقطع','Profile','חתך'),Object.keys(profiles))
 labels.length=t('الطول مم','Length mm','אורך מ״מ')
 const length=field(form,'length','',1,500000);length.required=false;length.placeholder=profile.options[0].text
 const grade=pick('grade',t('الخامة','Grade','דרגה'),['','S235JR','S275JR','S355JR','S355J2','S460N','A36','A572 Gr50','A992','304','316L'])
 const finish=pick('finish',t('التشطيب','Finish','גימור'),['','Bare','Primer','Paint','HDG','Powder'])
 help.textContent=t('الطول والمقطع للأعمدة والكمرات فقط. تبقى قاعدة العمود ومركز الكمرة ثابتين. الخامة والتشطيب يشملان الصفائح وصفيحة الوصلة. تعود القطع المعدّلة إلى التخطيط.','Length and profile apply to members only. Column bases and beam centers stay fixed. Grade and finish also cover plates and end plates. Changes reset parts to planned.','אורך וחתך לעמודים וקורות בלבד. בסיס העמוד ומרכז הקורה נשמרים. חומר וגימור גם לפלטות ופלטות קצה. שינוי מחזיר לתכנון.')
 const source=get()
 let pending=null,lines=[]
 const stage=document.createElement('div')
 report.before(stage)
 let engine,disposeView
 function clearView(){
 disposeView?.();disposeView=null;stage.replaceChildren()
 }
 bulk.onclose=()=>{clearView();engine?.dispose();engine?.forceContextLoss();engine=null}
 function compare(next,changed,pairs){
 const bar=document.createElement('section'),focus=document.createElement('select')
 focus.id='pairChoice'
 focus.add(new Option(t('العناصر المعدلة','Edited items','רכיבים בעריכה')+' · '+changed.size,0))
 pairs.forEach(([a,b],i)=>focus.add(new Option('P'+source[a].mark+' × P'+source[b].mark,i+1)))
 focus.hidden=!pairs.length
 const pane=document.createElement('div'),legend=document.createElement('p')
 stage.append(focus,bar,pane,legend)
 if(!engine){
 engine=new T.WebGLRenderer({antialias:true})
 engine.setPixelRatio(Math.min(2,devicePixelRatio))
 engine.setClearColor(0xeef4f8)
 }
 const canvas=engine.domElement
 canvas.style.cssText='position:relative;display:block;width:100%;height:clamp(190px,33dvh,340px);border-radius:12px;touch-action:none'
 pane.append(canvas)
 const world=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.001,10000)
 const controls=new OrbitControls(camera,canvas)
 const prior=new T.Group(),proposed=new T.Group()
 world.add(prior,proposed,new T.HemisphereLight(0xffffff,0x91a4c5,1.75))
 const light=new T.DirectionalLight(0xffffff,2.15);light.position.set(4,7,2);world.add(light)
 const mats=[0x526880,0x078f88,0xe26a28].map(color=>new T.MeshStandardMaterial({color,roughness:.8}))
 const ghost=new T.MeshBasicMaterial({color:0x294768,wireframe:true,transparent:true,opacity:.23,depthWrite:false})
 const render=()=>engine?.render(world,camera)
 controls.addEventListener('change',render)
 let mode=2,radius=1
 const buttons=[t('قبل','Before','לפני'),t('بعد','After','אחרי'),t('مقارنة','Compare','השוואה')].map((name,i)=>button(bar,name,()=>{mode=i;display()}))
 function display(){
 prior.visible=mode!==1;proposed.visible=mode!==0
 for(const m of prior.children)m.material=mode===2?ghost:mats[0]
 buttons.forEach((b,i)=>b.classList.toggle('primary',mode===i))
 render()
 }
 function resize(){
 const w=canvas.clientWidth,h=canvas.clientHeight
 if(!w||!h)return
 const scale=radius/Math.min(w,h)
 engine.setSize(w,h,false)
 Object.assign(camera,{left:-w*scale,right:w*scale,top:h*scale,bottom:-h*scale});camera.updateProjectionMatrix();render()
 }
 const observer=new ResizeObserver(resize)
 disposeView=()=>{observer.disconnect();controls.dispose();for(const m of [...mats,ghost])m.dispose();engine.renderLists.dispose()}
 function rebuild(){
 prior.clear();proposed.clear()
 const pair=pairs[+focus.value-1],list=pair||[...changed]
 for(const [k,i] of list.slice(0,500).entries()){
 const m=group().children[i],p=next[i],old=new T.Mesh(m.geometry,mats[0])
 old.position.copy(m.position);old.scale.copy(m.scale);old.quaternion.copy(m.quaternion);prior.add(old)
 const updated=new T.Mesh(p[0]<3&&p[7]?shapeFor(p[7],p[0])[0]:m.geometry,mats[pair&&k===1?2:1])
 updated.quaternion.copy(m.quaternion)
 if(p[0]<3){updated.position.set(p[1],p[2]+p[5]/2,p[3]);updated.scale.set(p[4],p[5],p[6])}
 else{updated.position.copy(m.position).add(new T.Vector3(p[1]-source[i][1],p[2]-source[i][2],p[3]-source[i][3]));updated.scale.copy(m.scale)}
 proposed.add(updated)
 }
 zoomPair.hidden=!pair
 const bounds=new T.Box3().setFromObject(prior).expandByObject(proposed)
 radius=Math.max(.001,bounds.getSize(new T.Vector3()).length()*.56)
 bounds.getCenter(controls.target)
 camera.zoom=1;camera.position.set(.5,.65,1).normalize().multiplyScalar(Math.max(1,3*radius)).add(controls.target)
 controls.update();resize();display()
 legend.textContent=(list.length>500?'500 / '+list.length+' · ':'')+t('اسحب للتدوير. الشبكة الزرقاء للشكل السابق. التداخلات تقريبية.','Drag to orbit. Blue wireframe shows prior geometry. Clashes are approximate.','גרירה לסיבוב. הרשת הכחולה מציגה מצב קודם. ההתנגשויות משוערות.')
 }
 focus.onchange=rebuild
 const zoomPair=button(bar,t('موضع التداخل','Focus clash','מיקוד בהתנגשות'),()=>{
 if(proposed.children.length!==2)return
 const [a,b]=proposed.children.map(m=>new T.Box3().setFromObject(m))
 a.intersect(b)
 if(a.isEmpty())return
 const delta=a.getCenter(new T.Vector3()).sub(controls.target)
 camera.position.add(delta);controls.target.add(delta)
 camera.zoom=Math.min(100,radius/Math.max(.001,a.getSize(new T.Vector3()).length()*.8))
 camera.updateProjectionMatrix();controls.update();render()
 })
 button(bar,'↺',rebuild)
 observer.observe(canvas);rebuild()
 }
 function invalidate(){clearView();pending=null;summary.textContent='';report.hidden=true;commit.style.display='none'}
 invalidate();form.oninput=form.onchange=invalidate
 button(actions,t('معاينة التغييرات','Preview changes','תצוגת שינויים'),()=>{
 invalidate()
 if(!length.reportValidity())return
 const altered=new Set(),hosts=new Set()
 const next=source.map((p,i)=>{
 if(!ids.has(i)||![0,1,2,4,7].includes(p[0]))return p
 const q=Object.assign(p.slice(),p)
 if(p[0]<3){
 if(profile.value!=='*')q[7]=profile.value
 if(length.value)q[axis[p[0]]]=length.valueAsNumber/1000
 if(q[7]!==p[7]||q[axis[p[0]]]!==p[axis[p[0]]])hosts.add(p.mark)
 }
 if(grade.value!=='*')q.grade=grade.value
 if(finish.value!=='*')q.finish=finish.value
 if(!hosts.has(p.mark)&&p.grade===q.grade&&p.finish===q.finish)return p
 altered.add(i)
 const sized=size(q)
 if(p[0]===1||p[0]===2)sized[2]=+(p[2]+(p[5]-sized[5])/2).toFixed(10)
 return Object.assign(q,sized,{stage:0})
 })
 if([...hosts].some(mark=>source.some(p=>p.mark===mark&&p.miter))){summary.textContent=t('أزل القص المائل قبل تعديل الأبعاد جماعيًا','Clear miters before bulk resizing','הסירו חיתוכים לפני שינוי מידות קבוצתי');return}
 if(!altered.size){summary.textContent=t('لا تغييرات قابلة للتطبيق','No applicable changes','אין שינויים ישימים');return}
 const count=altered.size
 const resolved=follow(next.map(p=>p.host?Object.assign(p.slice(),p):p),jointRow)
 resolved.forEach((p,i)=>{if(hosts.has(p.host)){altered.add(i);p.stage=0}})
 if(!valid(resolved)){summary.textContent=t('تجاوز حدود النموذج','Model limits exceeded','חריגה ממגבלות המודל');return}
 function describe(p){return [p[7]||labelOf(p,kinds),p.slice(4,7).map(x=>+(x*1000).toFixed(3)).join('×'),p.grade||'—',p.finish||'—',p.slice(1,4).map(x=>+x.toFixed(5)).join('/'),p.stage||0]}
 lines=[['P',...['Before','After'].flatMap(k=>['Profile','XYZ mm','Grade','Finish','Position m','Stage'].map(s=>k+' '+s))]]
 const log=[]
 for(const i of altered){
 const a=describe(source[i]),b=describe(resolved[i]),id='P'+source[i].mark
 lines.push([id,...a,...b])
 log.push(id+'   '+a.slice(0,5).join('  ')+'  →  '+b.slice(0,5).join('  '))
 }
 const stats=[t('تعديلات مباشرة','Direct changes','שינויים ישירים')+' '+count+' / '+ids.size,t('تفاصيل مرتبطة للمراجعة','Linked details to review','פרטים מקושרים לבדיקה')+' '+(altered.size-count)]
 let conflicts=[]
 if(hosts.size){
 const before=clashes(source),after=clashes(resolved)
 const key=([a,b])=>[a,b].sort((x,y)=>x-y).map(i=>'P'+source[i].mark).join(' × ')
 const old=new Set(before.map(key)),extra=after.map(key).filter(k=>!old.has(k))
 if(Math.max(before.length,after.length)>5000)stats.push(t('فحص التداخلات غير مكتمل','Clash check incomplete','בדיקת התנגשויות חלקית'))
 else{conflicts=after.filter(pair=>!old.has(key(pair)));stats.push(t('تداخلات محتملة جديدة','Potential new clashes','התנגשויות אפשריות חדשות')+' '+extra.length);log.unshift(...extra)}
 }
 summary.textContent=stats.join('   ·   ');report.textContent=log.join('\n');report.hidden=false
 pending=resolved;commit.style.display='flex'
 try{compare(resolved,altered,conflicts)}catch{clearView();stage.textContent=t('المعاينة غير متاحة','Preview unavailable','תצוגה לא זמינה')}
 },true)
 button(commit,'CSV',()=>download('csv','\ufeff'+lines.map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')))
 button(commit,t('تطبيق التغييرات','Apply changes','החלת שינויים'),()=>{
 if(!pending||get()!==source)return
 bulk.close();apply(pending)
 },true)
 bulk.showModal()
}
function openManage(initial){

let form=dialog(manage),rows=get()
form.onsubmit=e=>e.preventDefault()
let choose=document.createElement('select');choose.add(new Option(t('كل القطع','All parts','כל החלקים'),'all'))
let ids=[...new Set(rows.map(p=>p.group||0))].sort((a,b)=>a-b)
for(let n of ids)choose.add(new Option((n?'A'+n:t('دون مجموعة','Ungrouped','ללא מכלול'))+' · '+rows.filter(p=>p.group===n).length,n))
let list=document.createElement('div');list.id='members'
let toolbar=document.createElement('section'),controls=document.createElement('section'),offset=document.createElement('div'),moves=document.createElement('section')
offset.className='fields';form.append(choose,toolbar,list,controls,offset,moves)
function refresh(){
list.replaceChildren()
rows.forEach((p,i)=>{
if(choose.value!=='all'&&+choose.value!==p.group)return
let l=document.createElement('label'),cb=document.createElement('input')
cb.type='checkbox';cb.value=i;cb.checked=choose.value!=='all'
l.textContent=partName(i)+(p.group?' · A'+p.group:'');l.append(cb);list.append(l)})
}
choose.onchange=refresh;refresh()
for(const cb of list.querySelectorAll('input'))cb.checked=initial.has(+cb.value)
button(toolbar,pickLabel,()=>{const ids=selection();dlg.close();beginPick(ids)})
function selection(){return new Set(Array.from(list.querySelectorAll('input:checked'),cb=>+cb.value))}
for(let value of [true,false])button(toolbar,value?t('تحديد الكل','Select all','בחירת הכול'):t('مسح التحديد','Clear','ניקוי'),()=>list.querySelectorAll('input').forEach(cb=>cb.checked=value))
button(toolbar,'CSV',()=>{
let ids=selection()
let lines=rows.flatMap((p,i)=>ids.has(i)||!ids.size&&list.querySelector('input[value="'+i+'"]')?[[p.group?'A'+p.group:'','P'+p.mark,partName(i),p[1],p[2],p[3],p.pitch||0,p.angle||0].join(',')]:[])
download('csv','\ufeffAssembly,Part,Name,X m,Y m,Z m,Pitch deg,Rotation Y deg\n'+lines.join('\n'))})
button(controls,t('خصائص المحدد','Selection properties','מאפייני הבחירה'),()=>editBatch(selection()),true)
function regroup(n){let ids=selection();if(!ids.size)return fail()
apply(rows.map((p,i)=>ids.has(i)?Object.assign(moved(p,0,0,0),{group:n}):p))}
button(controls,t('تجميع','Group','קיבוץ'),()=>regroup(next()),true)
button(controls,t('فك التجميع','Ungroup','פירוק'),()=>regroup(0))
button(controls,t('عزل','Isolate','בידוד'),()=>{
let ids=selection();if(!ids.size)return fail()
group().children.forEach((m,i)=>m.visible=ids.has(i));document.getElementById('count').textContent=ids.size;home();draw();dlg.close();side.classList.remove('open')})
let hint=document.createElement('p');hint.textContent=t('إزاحة المحدد بالمتر','Offset selection in meters','הזזת הבחירה במטרים');offset.before(hint)
let fields=['x','y','z'].map(key=>field(offset,key,0,-500,500))
let inc=document.createElement('label'),auto=document.createElement('input')
auto.type='checkbox';auto.checked=true;inc.textContent=t('تضمين التفاصيل المرتبطة عند النسخ','Include linked details on copy','הכללת פרטים מקושרים בהעתקה');inc.append(auto);moves.before(inc)
labels.copies=t('عدد النسخ','Copies','עותקים')
const copies=field(offset,'copies',1,1,100,1)
labels.turn=t('دوران حول Y بالدرجات','Rotation about Y (°)','סיבוב סביב Y במעלות')
labels.px=t('مركز الدوران X','Pivot X','מרכז סיבוב X')
labels.pz=t('مركز الدوران Z','Pivot Z','מרכז סיבוב Z')
const turn=field(offset,'turn',0,-360,360),px=field(offset,'px',0,-500,500),pz=field(offset,'pz',0,-500,500)
button(moves,t('مركز المحدد','Selection center','מרכז הבחירה'),()=>{
 const ids=selection()
 if(!ids.size)return fail()
 for(const [input,axis] of [[px,1],[pz,3]])input.value=+([...ids].reduce((s,i)=>s+rows[i][axis],0)/ids.size).toFixed(6)
})
const explanation=document.createElement('p')
explanation.textContent=t('يتكرر الدوران ثم تضاف الإزاحة التراكمية لكل نسخة. تُنشأ كل نسخة كمجموعة مستقلة. افحص التداخلات بعد النسخ.','Each copy rotates then applies the cumulative offset and forms a separate assembly. Check clashes after copying.','כל עותק מסתובב ומוזז במרווח מצטבר ונוצר כמכלול נפרד. בדקו התנגשויות לאחר ההעתקה.')
moves.before(explanation)
function shift(copy){
let ids=selection(),v=fields.map(f=>f.valueAsNumber)
const angle=turn.valueAsNumber
if(!ids.size||![...fields,turn,px,pz].every(f=>f.checkValidity())||(!v.some(Boolean)&&!(angle%360)))return fail()
let a=rows.slice(),gid=next(),counter=Math.max(...rows.map(p=>p.mark))
if(copy&&auto.checked){
let hosts=new Set([...ids].map(j=>rows[j].mark))
rows.forEach((item,i)=>{if(item.host&&hosts.has(item.host))ids.add(i)})
}
const n=copy?copies.valueAsNumber:1
if(copy&&(!copies.checkValidity()||a.length+ids.size*n>MAX_PARTS||counter+ids.size*n>=1e9||gid+n>1e9))return fail()
for(let step=1;step<=n;step++){
let remap=new Map()
for(let i of ids)remap.set(rows[i].mark,copy?++counter:rows[i].mark)
for(let i of ids){
const rad=angle*step*Math.PI/180,x=rows[i][1]-px.valueAsNumber,z=rows[i][3]-pz.valueAsNumber
const dx=(Math.cos(rad)-1)*x+Math.sin(rad)*z+v[0]*step,dz=(Math.cos(rad)-1)*z-Math.sin(rad)*x+v[2]*step
let p=moved(rows[i],+dx.toFixed(10),v[1]*step,+dz.toFixed(10),angle*step)
if(p.host&&!remap.has(p.host)&&!copy)return fail()
p.host=remap.get(p.host)||0
if(copy){p.stage=0;p.group=gid+step-1;p.mark=remap.get(p.mark);a.push(p)}else a[i]=p
}}
apply(a)}
button(moves,t('تحريك المحدد','Move selection','הזזת בחירה'),()=>shift(false))
button(moves,t('نسخ كمجموعة','Copy as group','העתקה כמכלול'),()=>shift(true))
}
}
