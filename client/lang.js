export function setupLang(isEditing,pack,unpack,valid,build,home){
const lang=document.documentElement.lang,choice=document.createElement('select')
const closeSide=document.createElement('button'),drawer=document.getElementById('side')
closeSide.id='closeSide'
closeSide.textContent='×  '+({ar:'إغلاق القائمة',en:'Close panel',he:'סגירת התפריט'})[lang]
closeSide.onclick=()=>drawer.classList.remove('open')
drawer.prepend(closeSide)
choice.id='language';choice.setAttribute('aria-label','Language / اللغة / שפה')
for(let [code,label] of [['ar','🇸🇦 العربية'],['he','עברית'],['en','English']])choice.add(new Option(label,code))
choice.value=lang
document.querySelector('header strong').after(choice)
function destination(l){return './'+(l==='ar'?'index':l)+'.html'}
choice.onchange=()=>{
let target=choice.value
if(!isEditing()&&document.getElementById('name').textContent!==demoName&&!confirm({ar:'تغيير اللغة يغلق ملف IFC المفتوح. متابعة؟',en:'Switching language closes the open IFC file. Continue?',he:'שינוי השפה יסגור את קובץ IFC הפתוח. להמשיך?'}[lang])){choice.value=lang;return}
try{localStorage.setItem('madar-language',target);if(isEditing())sessionStorage.setItem('switchParts',pack())}catch{}
location.href=destination(target)+(isEditing()?'#edit':'')
}
const demoName=document.getElementById('name').textContent
if(location.hash==='#edit'){
let cached
try{cached=unpack(sessionStorage.getItem('switchParts'));sessionStorage.removeItem('switchParts')}catch{}
if(valid(cached)){build(cached,false);home()}else design.click()
history.replaceState(null,'',location.pathname)
}
let css=document.createElement('style')
css.textContent=`
#language{width:auto;max-width:102px;background:#243e58;color:white;padding:8px;font-size:13px}
header button{margin-inline-start:auto;margin-inline-end:0}header #design+button{margin-inline-start:0}
html[dir=ltr] aside{border-right:1px solid #dbe4eb}
html[dir=ltr] label input{margin-left:auto;margin-right:0}
#sketch h3{font-size:14px;margin:0 0 6px;color:#047d74}
#sketch button{background:#e2f3f1;color:#095f59;font-size:13px;padding:10px 3px}
#sketch input{margin:4px 0}
#sketch{padding-bottom:10px;border-bottom:1px solid #dde6ee}
#actions button{overflow-wrap:anywhere}
#closeSide{display:none}@media(max-width:760px){#closeSide{display:flex;position:sticky;top:-20px;z-index:3;background:#e3f4f3;color:#075954;min-height:42px;margin-bottom:12px}header{gap:6px;padding:0 7px}header strong{display:none}header button{font-size:12px;gap:4px;padding:10px 6px}#language{font-size:12px;padding:7px 3px}nav button{font-size:12px;padding:9px 6px}footer button{font-size:11px;padding:9px}aside{max-width:90vw}}
@media(max-width:370px){header>svg,header button svg{display:none}}
`
document.head.append(css)
}
