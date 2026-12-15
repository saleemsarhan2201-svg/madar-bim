// Share cloud projects by link with a role: view, or edit (saves new versions to the owner).
import {merge} from './liveMerge.js'
const lang=()=>document.documentElement.lang
const t=(ar,en,he)=>({ar,en,he})[lang()]||en
async function api(path,body){
 const r=await fetch('/api/shares'+path,body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:undefined)
 if(!r.ok)throw Object.assign(Error(r.status),{status:r.status})
 return r.json()
}
const linkFor=token=>location.origin+location.pathname+'?share='+token
const roleName=r=>r==='edit'?t('تعديل','Edit','עריכה'):t('عرض','View','צפייה')

export function shareDialog(item,name){
 const dlg=document.createElement('dialog');document.body.append(dlg)
 dlg.style.cssText='width:min(520px,96vw);border:0;border-radius:14px;padding:18px'
 dlg.innerHTML='<h3 style="margin-top:0"></h3><p></p><section style="display:flex;gap:6px;flex-wrap:wrap"></section><p role=status style="color:#0a6b66"></p><div></div><section style="display:flex;justify-content:flex-end;margin-top:12px"></section>'
 const [h,info]=dlg.querySelectorAll('h3,p'),[make,foot]=dlg.querySelectorAll('section'),status=dlg.querySelector('[role=status]'),list=dlg.querySelector('div')
 h.textContent=t('مشاركة','Share','שיתוף')+' · '+name
 info.textContent=t('أي شخص يسجّل الدخول ومعه الرابط يستطيع فتح المشروع. رابط التعديل يحفظ نسخًا جديدة في مشاريعك أنت، ولا يمسح نسخك. يمكنك إلغاء أي رابط.','Anyone signed in with the link can open the project. An edit link saves new versions into your projects and never overwrites yours. You can revoke any link.','כל משתמש מחובר עם הקישור יכול לפתוח את הפרויקט. קישור עריכה שומר גרסאות חדשות בפרויקטים שלכם ולא דורס אותן. אפשר לבטל כל קישור.')
 function button(root,label,fn){const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='padding:9px 12px';b.onclick=async()=>{b.disabled=true;try{await fn()}catch{status.textContent=t('تعذّر الاتصال','Request failed','הבקשה נכשלה')}finally{b.disabled=false}};root.append(b);return b}
 async function copy(token){const url=linkFor(token);try{await navigator.clipboard.writeText(url);status.textContent=t('نُسخ الرابط','Link copied','הקישור הועתק')}catch{prompt(t('انسخ الرابط','Copy the link','העתיקו את הקישור'),url)}}
 async function refresh(){
  const links=await api('?id='+item.id)
  list.replaceChildren()
  if(!links.length){list.textContent=t('لا توجد روابط','No links yet','אין קישורים');return}
  for(const l of links){
   const row=document.createElement('div');row.style.cssText='display:flex;gap:6px;align-items:center;padding:8px 0;border-top:1px solid #d5e1e7'
   const label=document.createElement('span');label.style.flex='1';label.textContent=roleName(l.role)+' · '+new Date(l.date).toLocaleString(lang())+' · '+l.token.slice(0,6)
   row.append(label);list.append(row)
   button(row,t('نسخ','Copy','העתקה'),()=>copy(l.token))
   button(row,t('إلغاء','Revoke','ביטול'),async()=>{await api('',{action:'revoke',token:l.token});status.textContent=t('أُلغي الرابط','Link revoked','הקישור בוטל');await refresh()})
  }
 }
 for(const role of ['view','edit'])button(make,t('رابط ','Link · ','קישור · ')+roleName(role),async()=>{const r=await api('',{action:'create',id:item.id,role});await copy(r.token);await refresh()})
 button(foot,t('إغلاق','Close','סגירה'),()=>{dlg.close();dlg.remove()})
 dlg.showModal()
 refresh().catch(()=>{status.textContent=t('تعذّر الاتصال','Request failed','הבקשה נכשלה')})
}

// Opening a shared link: ?share=TOKEN
export async function openShared({unpack,valid,build,home,get,pack,strip}){
 const params=new URLSearchParams(location.search),token=params.get('share')
 let state=null
 try{state=JSON.parse(sessionStorage.getItem('madar-share')||'null')}catch{}
 if(token&&/^[a-f0-9-]{36}$/.test(token)){
  params.delete('share');history.replaceState(null,'',location.pathname+(params.size?'?'+params:'')+location.hash)
  try{
   const r=await api('?token='+token)
   if(!confirm(t('فتح المشروع المشترك','Open shared project','לפתוח פרויקט משותף')+' «'+r.name+'» ('+roleName(r.role)+')? '+t('سيحل محل التصميم الحالي، ويمكنك التراجع.','It replaces the current design; you can undo.','הוא יחליף את התכנון הנוכחי; אפשר לבטל.')))return
   const data=unpack(JSON.stringify(r.model))
   if(!valid(data))throw Error()
   document.querySelector('#design')?.click()
   build(data);home()
   state={token,role:r.role,name:r.name}
   try{sessionStorage.setItem('madar-share',JSON.stringify(state))}catch{}
  }catch(e){alert(e.status===404?t('الرابط غير صالح أو أُلغي','The link is invalid or revoked','הקישור לא תקף או בוטל'):t('تعذّر فتح المشروع المشترك','Could not open the shared project','לא ניתן לפתוח את הפרויקט המשותף'));return}
 }
 if(state?.role!=='edit'||!strip)return
 const b=document.createElement('button')
 b.textContent='⇪ '+t('حفظ نسخة للمالك','Save version to owner','שמירת גרסה לבעלים')
 b.style.cssText='background:#fff4dd;color:#6b4700'
 b.onclick=async()=>{
  if(!get().editing)return
  const name=prompt(t('اسم النسخة','Version name','שם הגרסה'),state.name)?.trim().slice(0,70)
  if(!name)return
  b.disabled=true
  try{await api('',{action:'save',token:state.token,name,model:JSON.parse(pack())});alert(t('حُفظت نسخة جديدة في مشروع المالك','Saved a new version in the owner\'s project','נשמרה גרסה חדשה בפרויקט של הבעלים'))}
  catch(e){alert(e.status===403?t('هذا الرابط للعرض فقط','This link is view only','קישור זה לצפייה בלבד'):e.status===409?t('عدّلت عناصر مقفلة عند شخص آخر. حمّل أحدث نسخة أو اطلب فك القفل.','You changed parts locked by someone else. Load the latest version or ask them to release the lock.','שיניתם רכיבים שנעולים אצל מישהו אחר. טענו את הגרסה האחרונה או בקשו לשחרר את הנעילה.'):t('تعذّر الحفظ','Save failed','השמירה נכשלה'))}
  finally{b.disabled=false;dispatchEvent(new Event('madar-live'))}
 }
 strip.insertBefore(b,strip.children[1]||null)
 live({state,strip,get,unpack,valid,build,home,pack})
}

// Live editing on an edit link: lock parts while you work on them, see others' locks,
// and load the newest saved version. Locked parts cannot be changed by anyone else's save.
function marksFrom(text,rows){
 const out=new Set()
 for(const tok of text.toUpperCase().split(/[\s,،;]+/)){
  let m=tok.match(/^P(\d+)(?:-P?(\d+))?$/)
  if(m){const a=+m[1],b=+(m[2]||m[1]);for(let i=Math.min(a,b);i<=Math.max(a,b)&&out.size<500;i++)out.add(i);continue}
  m=tok.match(/^A(\d+)$/)
  if(m)for(const p of rows)if(p.group===+m[1])out.add(p.mark)
 }
 return [...out]
}
function live({state,strip,get,unpack,valid,build,home,pack}){
 const chip=document.createElement('span');chip.style.cssText='font-size:12px;color:#36536b;white-space:nowrap;padding:0 6px'
 const mk=(label,fn)=>{const b=document.createElement('button');b.textContent=label;b.onclick=fn;b.style.cssText='background:#eef6ff;color:#1b4b72';strip.insertBefore(b,strip.children[2]||null);return b}
 let info=null,seen=null
 const loadLatest=mk('⟳ '+t('أحدث نسخة','Latest version','הגרסה האחרונה'),async()=>{
  try{const r=await api('?token='+state.token+'&latest=1');const data=unpack(JSON.stringify(r.model));if(!valid(data))throw Error();if(!confirm(t('تحميل أحدث نسخة محفوظة؟ التعديلات غير المحفوظة ستُستبدل.','Load the newest saved version? Unsaved changes are replaced.','לטעון את הגרסה השמורה האחרונה? שינויים שלא נשמרו יוחלפו.')))return;build(data);home();seen=info?.latest}catch{alert(t('تعذّر التحميل','Could not load','הטעינה נכשלה'))}
 })
 mk('🔒 '+t('قفل عناصر','Lock parts','נעילת רכיבים'),async()=>{
  const text=prompt(t('أرقام العناصر أو التجميعات، مثل: P12, P20-P30, A3','Part or assembly marks, e.g. P12, P20-P30, A3','מספרי רכיבים או מכלולים, למשל P12, P20-P30, A3'),'')
  if(!text)return
  const marks=marksFrom(text,get())
  if(!marks.length)return
  try{const r=await api('',{action:'lock',token:state.token,marks,minutes:60});alert(t('قُفل','Locked','ננעלו')+' '+r.done.length+(r.denied.length?' · '+t('مقفلة عند غيرك','held by others','נעולים אצל אחרים')+' '+r.denied.map(d=>'P'+d[0]).join(' '):''));poll()}catch{alert(t('تعذّر القفل','Could not lock','הנעילה נכשלה'))}
 })
 mk('🔓 '+t('فك أقفالي','Release my locks','שחרור הנעילות שלי'),async()=>{try{await api('',{action:'unlock',token:state.token,all:true});poll()}catch{}})
 strip.insertBefore(chip,strip.children[2]||null)
 async function poll(){
  try{
   info=await api('?token='+state.token+'&live=1')
   const others=info.locks.filter(l=>l[1]!==info.me),mine=info.locks.length-others.length
   const fresh=info.latest&&info.latest!==seen&&info.by!==info.me
   chip.textContent=(fresh?'● ':'')+t('آخر حفظ','Last save','שמירה אחרונה')+': '+(info.date?new Date(info.date).toLocaleTimeString(document.documentElement.lang)+' · ✎ '+info.by:'—')+' · 🔒 '+mine+' / '+others.length
   chip.title=others.map(l=>'P'+l[0]+' ✎ '+l[1]).join('\n')
   loadLatest.style.fontWeight=fresh?'bold':''
  }catch{chip.textContent=t('غير متصل','Offline','לא מחובר')}
 }
 poll();setInterval(()=>{if(!document.hidden)poll()},20000);addEventListener('madar-live',poll)
 // Live sync: every few seconds, merge the newest shared state into this model (part by part)
 // and send local changes. Parts locked by me win conflicts; otherwise the saved state wins.
 let syncing=false,busy=false,base=null,rev=-1,note='',active=0
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 const sync=mk('⇄ '+t('مزامنة حيّة','Live sync','סנכרון חי'),()=>{
  syncing=!syncing;sync.style.background=syncing?'#d9f5ef':'#eef6ff'
  if(syncing){base=JSON.parse(pack());rev=-1;active=Date.now();tick()}
 })
 async function tick(){
  if(!syncing||busy||document.hidden)return
  busy=true
  try{
   const info=await api('?token='+state.token+'&live=1')
   let mine=JSON.parse(pack())
   if(info.rev!==rev&&info.latest){
    const r=await api('?token='+state.token+'&latest=1')
    const keep=new Set(info.locks.filter(l=>l[1]===info.me).map(l=>l[0]))
    const res=merge(base,mine,r.model,keep)
    if(!same(res.model,mine)){const data=unpack(JSON.stringify(res.model));if(valid(data)){build(data);mine=JSON.parse(pack())}}
    note=res.conflicts.length?t('تعارض في','Conflict on','התנגשות ב-')+' '+res.conflicts.slice(0,6).map(m=>'P'+m).join(' '):''
    base=r.model;rev=info.rev;active=Date.now()
   }
   if(!same(mine,base)){
    try{const r=await api('',{action:'save',token:state.token,name:(state.name||'Madar').slice(0,62)+' · live',model:mine,live:true});base=mine;rev=r.rev;active=Date.now()}
    catch(e){if(e.status===409)note=t('عناصر مقفلة عند غيرك لم تُحفظ','Parts locked by others were not saved','רכיבים נעולים אצל אחרים לא נשמרו')}
   }
   sync.textContent='⇄ '+t('مزامنة حيّة','Live sync','סנכרון חי')+' · '+new Date().toLocaleTimeString(lang())+(note?' · ⚠ '+note:'')
  }catch{sync.textContent='⇄ '+t('مزامنة حيّة','Live sync','סנכרון חי')+' · '+t('غير متصل','offline','לא מחובר')}
  finally{busy=false}
 }
 // Fast while people are editing (1.5 s), slower when the project is quiet (5 s) or the tab is hidden (15 s).
 let cost=0
 const next=()=>setTimeout(async()=>{const t0=performance.now();await tick();cost=performance.now()-t0;next()},Math.max(4*cost,document.hidden?15000:Date.now()-active<60000?1500:5000))
 next();addEventListener('visibilitychange',()=>{if(!document.hidden)tick()})
}
