// Public API and plugins.
// window.madar gives scripts and plugins a stable way to read and change the model,
// use the section catalogue, download files and add tools to the production centre.
// A plugin is an ES module whose default export receives the API: export default api=>{ … }.
const t=(ar,en,he)=>({ar,en,he})[globalThis.document?.documentElement.lang]||en
const KEY='madar-plugins'
export function createAPI({get,pack,unpack,valid,build,home,download,profiles,addTool}){
 const listeners=new Set()
 const api=Object.freeze({
  version:'1.0',
  lang:()=>document.documentElement.lang,
  // Model as plain JSON (the same format as a saved project).
  model:()=>JSON.parse(pack()),
  // Replace the model. Throws when the model is invalid or over the limits.
  setModel(model){
   const a=unpack(JSON.stringify(model))
   if(!valid(a))throw Error('Invalid model')
   build(a);home();listeners.forEach(fn=>{try{fn(api.model())}catch{}})
  },
  parts:()=>get().map(p=>({mark:p.mark,type:p[0],x:p[1],y:p[2],z:p[3],w:p[4],h:p[5],d:p[6],section:p[7]||null,grade:p.grade||'',finish:p.finish||'',group:p.group||0,host:p.host||0})),
  catalog:()=>JSON.parse(JSON.stringify(profiles)),
  download:(ext,data)=>{if(!/^[a-z0-9]{1,8}$/.test(ext))throw Error('ext');download(ext,data)},
  onChange:fn=>{listeners.add(fn);return()=>listeners.delete(fn)},
  addTool:(label,render)=>{if(typeof label!=='string'||typeof render!=='function')throw Error('addTool(label, render)');addTool(label.slice(0,40),render)}
 })
 globalThis.madar=api
 return {api,changed:()=>listeners.forEach(fn=>{try{fn(api.model())}catch{}})}
}
function stored(){try{const v=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(v)?v.filter(u=>typeof u==='string'&&/^https:\/\/\S{3,300}$/.test(u)):[]}catch{return []}}
function store(list){try{localStorage.setItem(KEY,JSON.stringify(list))}catch{}}
export async function loadPlugin(url,api){const mod=await import(/* @vite-ignore */url);if(typeof mod.default!=='function')throw Error('default export');await mod.default(api)}
export async function loadStored(api,report=()=>{}){for(const url of stored()){try{await loadPlugin(url,api)}catch(e){report(url,e)}}}
export function pluginsUI({body,el,btn,line,note,api}){
 note(t('الإضافات برامج من طرف ثالث تعمل داخل مدار بصلاحيات كاملة على مشروعك. ثبّت فقط ما تثق بمصدره.','Plugins are third-party code that runs inside Madar with full access to your project. Install only what you trust.','תוספים הם קוד צד שלישי שרץ בתוך Madar עם גישה מלאה לפרויקט. התקינו רק ממקור מהימן.'),'warn')
 const bar=line(body),url=el('input',bar);url.type='url';url.placeholder='https://…/plugin.js';url.style.flex='1'
 const status=el('p',body,'','result'),list=el('div',body)
 function render(){
  list.replaceChildren()
  const items=stored()
  if(!items.length){list.textContent=t('لا توجد إضافات مثبتة','No plugins installed','אין תוספים מותקנים');return}
  for(const u of items){const row=line(list);el('code',row,u).style.flex='1';btn(row,t('إزالة','Remove','הסרה'),()=>{store(stored().filter(x=>x!==u));render();status.textContent=t('أُزيلت. أعد تحميل الصفحة.','Removed. Reload the page.','הוסר. טענו מחדש את הדף.')})}
 }
 btn(bar,t('تثبيت','Install','התקנה'),async()=>{
  const u=url.value.trim()
  if(!/^https:\/\/\S{3,300}$/.test(u)){status.textContent='https://…';return}
  if(!confirm(t('تشغيل كود من هذا الرابط بصلاحيات كاملة على مشروعك؟','Run code from this address with full access to your project?','להריץ קוד מכתובת זו עם גישה מלאה לפרויקט?')+'\n'+u))return
  try{await loadPlugin(u,api);store([...new Set([...stored(),u])]);status.textContent=t('ثُبّتت الإضافة','Plugin installed','התוסף הותקן');render()}
  catch(e){status.textContent=t('تعذّر تحميل الإضافة: ','Could not load the plugin: ','טעינת התוסף נכשלה: ')+e.message}
 },true)
 el('h4',body,t('مثال إضافة','Plugin example','דוגמת תוסף'))
 el('pre',body,`export default madar => {
  madar.addTool('Heaviest parts', (body) => {
    const top = madar.parts().filter(p => p.section).slice(0, 20)
    body.textContent = top.map(p => 'P' + p.mark + ' ' + p.section).join('\\n')
  })
}`).style.cssText='direction:ltr;text-align:left;background:white;padding:10px;border-radius:8px;overflow:auto'
 el('p',body,'API: madar.model() · madar.setModel(json) · madar.parts() · madar.catalog() · madar.download(ext, data) · madar.onChange(fn) · madar.addTool(label, render)').style.direction='ltr'
 render()
}
