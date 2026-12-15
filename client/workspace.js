import {shareDialog,openShared} from './shareUI.js'
import {revisions} from './revisions.js'
import {writeIFC} from './export.js'
export function mount({get,pack,unpack,build,valid,home,download,drawings,beginTool,checkModel}){
let lang=document.documentElement.lang
let t=(ar,en,he)=>({ar,en,he})[lang]
let strip=document.createElement('div')
strip.id='ribbon';document.querySelector('header').after(strip)
let css=document.createElement('style')
css.textContent=`#ribbon{display:flex;gap:5px;align-items:center;overflow:auto;padding:5px 12px;height:50px;background:white;border-bottom:1px solid #cbd9e3}#ribbon button{white-space:nowrap;flex:none;color:#233d52;font-size:13px;padding:9px 12px}#ribbon button:first-child{background:#e1f8f3;color:#08695a}#ribbon button:hover{background:#d3f2ec}#ribbon button:nth-child(5),#ribbon button:nth-child(8){border-inline-start:1px solid #dadfe4}main{height:calc(100dvh - 118px)}@media(max-width:760px){aside{top:118px}#ribbon{padding:5px}#ribbon button{padding:8px 10px}}.cloudList{display:grid;gap:6px;max-height:40vh;overflow:auto}.cloudList button{display:block;background:#eff4f6;text-align:start;overflow-wrap:anywhere}.cloudList small{color:#42607c;font-size:12px;display:block;margin:6px 0}`
document.head.append(css)
function tool(label,fn,needs=true){
let b=document.createElement('button');b.textContent=label;b.onclick=()=>{if(needs&&!get().editing){if(!confirm(t('هذه الأداة تخص مشروع التصميم المحفوظ على جهازك. فتحه الآن؟','Open your local design to use this tool?','לפתוח את התכנון המקומי כדי להשתמש בכלי זה?')))return;design.click()}side.classList.remove('open');fn()};strip.append(b)}
let dlg=document.createElement('dialog');document.body.append(dlg)
let projects=t('مشاريعي السحابية','Cloud projects','פרויקטים בענן')
tool('☁ '+projects,cloud,false)
let names=[t('عمود','Column','עמוד'),t('كمرة','Beam','קורה'),t('بلاطة','Slab','תקרה'),t('تحريك','Move','הזזה'),t('نسخ','Copy','העתקה'),t('تدوير','Rotate','סיבוב')]
names.forEach((name,i)=>tool(['▥','━','▱','✥','▣','↻'][i]+' '+name,()=>beginTool(i)))
tool(t('فحص التداخلات','Clashes','התנגשויות'),checkModel)
tool('PDF · DXF',drawings)
tool('↓ IFC 4',()=>{
let {parts,g}=get()
if(!parts.length)return alert(t('المشروع فارغ','Empty project','הפרויקט ריק'))
download('ifc',writeIFC(g,parts))
})
tool(t('مشاركة نسخة','Share copy','שיתוף עותק'),async()=>{
let f=new File([pack()],'Madar.json',{type:'application/json'})
try{if(navigator.canShare?.({files:[f]})){await navigator.share({files:[f]});return}}catch(e){if(e.name==='AbortError')return}
download('json',pack())
})
async function cloud(){
dlg.innerHTML='<h3></h3><p></p><form><input style="width:100%;height:40px;border:1px solid #bbcbd6;border-radius:7px;padding:9px" required maxlength=70><section><button class=primary></button><button type=button></button></section></form><p role=status></p><div class=cloudList></div>'
let form=dlg.querySelector('form'),input=form.querySelector('input'),status=dlg.querySelector('[role=status]'),list=dlg.querySelector('div'),save=dlg.querySelector('.primary')
dlg.querySelector('h3').textContent=projects
dlg.querySelector('p').textContent=get().editing?t('يحفظ كل مرة نسخة جديدة خاصة بحسابك.','Each save creates a private snapshot.','כל שמירה יוצרת עותק פרטי בחשבונך.'):t('افتح مشروعًا أو اضغط تصميم لحفظ نسخة.','Open a project or select Design to save a copy.','פתחו פרויקט או עברו לתכנון לשמירת עותק.')
input.placeholder=t('اسم المشروع','Project name','שם הפרויקט')
save.textContent=t('حفظ نسخة','Save copy','שמירת עותק')
save.disabled=input.disabled=!get().editing
let close=dlg.querySelector('button[type=button]');close.textContent=t('إغلاق','Close','סגירה');close.onclick=()=>dlg.close()
dlg.showModal()
let error=t('تعذّر الاتصال أو فتح المشروع. النسخة المحلية متاحة.','Cloud operation failed. Local files are available.','פעולת הענן נכשלה. הקבצים המקומיים זמינים.')
async function api(path='',opts){let r=await fetch('/api/projects'+path,opts);if(!r.ok)throw Error();return r.json()}
let filter=document.createElement('input'),toggle=document.createElement('button'),archived=false,rows=[]
filter.type='search';filter.placeholder=t('بحث باسم المشروع','Find project','חיפוש לפי שם')
filter.style.cssText='flex:1;min-width:0;height:36px;padding:8px;border:1px solid #cad6df;border-radius:7px'
let tools=document.createElement('section');tools.style.cssText='gap:6px;margin:8px 0'
tools.append(filter,toggle);list.before(tools)
dlg.style.width='min(530px,96vw)'
toggle.style.background='#e1f5f2'
toggle.onclick=()=>{archived=!archived;status.textContent='';render()}
filter.oninput=render
function render(){
toggle.textContent=archived?t('العودة للمشاريع','Projects','פרויקטים'):t('الأرشيف','Archive','ארכיון')
list.replaceChildren()
let groups=new Map()
for(let item of rows){
let name=decodeURIComponent(item.name)
if(!groups.has(name))groups.set(name,[])
groups.get(name).push(item)
}
for(let [name,group] of groups){
if(!name.toLowerCase().includes(filter.value.trim().toLowerCase()))continue
let matches=group.filter(o=>o.archived===archived)
if(!matches.length)continue
let box=document.createElement('details'),heading=document.createElement('summary')
box.style.cssText='border:1px solid #d5e1e7;border-radius:10px;background:#f6f9fb;padding:10px'
heading.style.cssText='cursor:pointer;font-weight:bold;overflow-wrap:anywhere'
heading.textContent=name+'  ·  '+matches.length+' '+t('نسخ','versions','גרסאות')
box.open=list.childElementCount===0;box.append(heading);list.append(box)
for(let item of matches){
let card=document.createElement('div'),date=document.createElement('small'),buttons=document.createElement('div')
card.style.cssText='padding-top:8px;margin-top:8px;border-top:1px solid #d1dee6'
date.textContent=new Date(item.date).toLocaleString(lang)+(item.count?' · '+item.count+' '+t('عنصر','elements','רכיבים'):'')+' · #'+item.id.slice(0,6)+(item.editor?' · ✎ '+item.editor:'')
buttons.style.cssText='display:flex;flex-wrap:wrap;gap:5px'
card.append(date,buttons);box.append(card)
let path='?id='+item.id
function button(label,fn){
let btn=document.createElement('button');btn.textContent=label
btn.style.cssText='font-size:13px;padding:8px;flex:auto;text-align:center'
btn.onclick=async()=>{btn.disabled=true;try{await fn()}catch{status.textContent=error}finally{btn.disabled=false}}
buttons.append(btn);return btn
}
async function update(title,flag){
await api(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:title,archived:flag})})
filter.value='';status.textContent=t('تم التحديث','Updated','עודכן');await refresh()
}
let open=button(t('فتح','Open','פתיחה'),async()=>{
let data=unpack(JSON.stringify(await api(path)))
if(!valid(data))throw Error()
if(get().editing&&!confirm(t('فتح النسخة محل التصميم الحالي؟ يمكنك التراجع قبل مغادرة الصفحة.','Replace this design? You can undo before leaving the page.','להחליף את התכנון הנוכחי? אפשר לבטל לפני היציאה מהדף.')))return
build(data);home();dlg.close()
})
open.style.background='#0a8077';open.style.color='white'
if(group.length>1||get().editing)button(t('مقارنة','Compare','השוואה'),()=>revisions({source:item,versions:group,t,api,unpack,pack,download,editing:get().editing}))
button(t('تنزيل','Download','הורדה'),async()=>{download('json',JSON.stringify(await api(path)))})
button(t('تغيير الاسم','Rename','שינוי שם'),async()=>{
let title=prompt(t('اسم هذه النسخة فقط','Name for this version only','שם לגרסה זו בלבד'),name)?.trim()
if(!title||title===name)return
if(title.length>70){status.textContent=t('الحد 70 حرفًا','Maximum 70 characters','עד 70 תווים');return}
await update(title,item.archived)
})
button(archived?t('استعادة','Restore','שחזור'):t('أرشفة','Archive','העברה לארכיון'),()=>update(name,!item.archived))
button(t('مشاركة','Share','שיתוף'),async()=>shareDialog(item,name))
}
}
if(!list.childElementCount)list.textContent=t('لا توجد نسخ مطابقة','No matching versions','אין גרסאות מתאימות')
}
async function refresh(){rows=(await api()).sort((a,b)=>b.date.localeCompare(a.date));render()}
form.onsubmit=async e=>{e.preventDefault();if(!input.value.trim()||!get().editing)return
save.disabled=true
try{await api('',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:input.value,model:JSON.parse(pack())})});filter.value='';archived=false;input.value='';status.textContent=t('تم الحفظ','Saved','נשמר');await refresh()}catch{status.textContent=error}finally{save.disabled=false}}
try{await refresh()}catch{status.textContent=error}
}
openShared({unpack,valid,build,home,get,pack,strip})
}
