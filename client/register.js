// Revision records contain fingerprints, not copies of the drawing.
export function cleanRecords(records){
 if(!Array.isArray(records))return []
 return records.slice(-1000).filter(d=>d&&/^[AP]\d{1,10}$/.test(d.target)&&Number.isInteger(d.mode)&&d.mode>=0&&d.mode<=3&&Number.isFinite(d.plane)&&Math.abs(d.plane)<=500&&typeof d.hash==='string'&&/^[0-9a-f]{64}$/.test(d.hash)&&Number.isSafeInteger(d.rev)&&d.rev>0&&typeof d.when==='string'&&Number.isFinite(Date.parse(d.when))).map(({target,mode,plane,hash,rev,when})=>({target,mode,plane,hash,rev,when}))
}
export function viewTargets(rows,ref){
 const kids=new Map()
 for(const p of rows)if(p.host){if(!kids.has(p.host))kids.set(p.host,[]);kids.get(p.host).push(p)}
 return [...[...ref.groups].map(([id,items])=>['A'+id+' / '+ref.assemblies.get(id),items]),...rows.map(p=>['P'+p.mark+' / '+ref.byMark.get(p.mark),[p,...(kids.get(p.mark)||[])]])]
}
export async function fingerprint(target,ref){
 const [title,parts]=target
 const data=JSON.stringify([title,...parts.map(p=>[p,p.mark,ref.byMark.get(p.mark),p.role,p.angle,p.pitch,p.group,p.host,p.end,p.grade,p.finish,p.holes,...(p.miter?[p.miter]:[]),...(p.windowCut?[p.windowCut]:[]),...(p.matRule?[p.matRule]:[]),...(p.cage?[p.cage]:[])])])
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(data)))
 return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('')
}
export const recordKey=r=>r.target+'/'+r.mode+'/'+r.plane

const tr=(ar,en,he)=>({ar,en,he})[document.documentElement.lang]
export function cleanIssues(raw){
 const out={}
 if(raw&&typeof raw==='object')for(const [id,r] of Object.entries(raw).slice(0,5000)){
 if(!/^\d{1,10}-\d{1,10}$/.test(id)||!r||![0,1,2,3].includes(r.state))continue
 out[id]={state:r.state,note:String(r.note||'').slice(0,500),owner:String(r.owner||'').slice(0,80)}
 }
 return out
}
export function carryIssues(old,rows){
 const issues=cleanIssues(old.issues)
 if(!Object.keys(issues).length)return issues
 const prev=new Map(old.map(p=>[p.mark,p])),next=new Map(rows.map(p=>[p.mark,p]))
 const shape=p=>JSON.stringify([p,p.matRule,p.cage,p.windowCut,p.miter,p.angle,p.pitch,p.holes,p.host,p.end])
 for(const id in issues){
 const ids=id.split('-').map(Number)
 if(ids.some(n=>!next.has(n)||!prev.has(n)))delete issues[id]
 else if(ids.some(n=>shape(next.get(n))!==shape(prev.get(n))))issues[id].state=3
 }
 return issues
}
export function cleanChecks(items){
 if(!Array.isArray(items))return []
 return items.slice(-5).filter(s=>s&&Array.isArray(s.ids)&&s.ids.length<=5000&&s.ids.every(k=>typeof k==='string'&&/^[1-9]\d{0,9}-[1-9]\d{0,9}$/.test(k))&&typeof s.date==='string'&&Number.isFinite(Date.parse(s.date))).map(s=>({ids:[...new Set(s.ids)],date:new Date(s.date).toISOString()}))
}
export function clashReview({pairs,limited,saveCheck,model,partName,save,download,button,redraw}){
 const states=[tr('جديد','New','חדש'),tr('قيد المراجعة','In review','בבדיקה'),tr('مقصود','Intentional','מכוון'),tr('تغيّر العنصر','Geometry changed','הגאומטריה השתנתה')]
 const title=tr('مراجعة التداخل','Review clash','בדיקת התנגשות')
 const id=pair=>pair.map(i=>model()[i].mark).sort((a,b)=>a-b).join('-')
 const read=pair=>model().issues[id(pair)]||{state:0,note:'',owner:''}
 const safe=v=>'"'+String(v).replace(/^([\s]*[=+@-])/,"'$1").replaceAll('"','""')+'"'
 let picked=-1,category=0,expanded=false
 const current=new Set(pairs.map(id))
 const fields=[tr('كل النتائج','All results','כל התוצאות'),tr('ظهر حديثًا','Added','חדש בהשוואה'),tr('مستمر','Persistent','מתמשך'),tr('لم يعد مرصودًا','No longer detected','לא זוהה שוב'),tr('رقم قطعة مفقود','Missing part mark','מספר רכיב חסר')]
 let baseline=new Set(),snapshot=null
 function history(root){
 const checks=model().checks||[]
 const area=document.createElement('details'),title=document.createElement('summary'),body=document.createElement('div')
 area.id='clashHistory';area.open=expanded;area.ontoggle=()=>{if(area.isConnected)expanded=area.open}
 title.style='padding:12px;background:#e7f4f4;border-radius:9px;cursor:pointer;font-weight:bold'
 area.style='margin-bottom:10px';area.append(title,body);root.before(area)
 title.textContent=tr('مقارنة الفحوص','Compare checks','השוואת בדיקות')+' · '+checks.length
 const text=(s)=>{const p=document.createElement('p');p.textContent=s;body.append(p);return p}
 if(limited){text(tr('الفحص غير مكتمل، المقارنة معطلة','Incomplete scan. Comparison unavailable','בדיקה חלקית. אין השוואה'));return}
 const controls=document.createElement('section');controls.style='gap:6px;flex-wrap:wrap';body.append(controls)
 const record=button(controls,tr('حفظ الفحص','Save check','שמירת בדיקה'),()=>{
 if(checks.length===5&&!confirm(tr('استبدال أقدم فحص؟','Replace oldest check?','להחליף את הבדיקה הישנה ביותר?')))return
 saveCheck([...checks.slice(-4),{date:new Date().toISOString(),ids:[...current]}])
 picked=-1;category=0;expanded=true;redraw()
 })
 record.id='saveCheck';record.style='background:#105966;color:white'
 text(tr('آخر خمسة فحوص ضمن المشروع. المطابقة برقمَي القطعتين P وتشمل كل النتائج قبل التصفية. اختفاء التداخل لا يثبت سلامة التصميم.','Last five project checks. Matches by P marks across all results before filtering. Disappearance does not certify safety.','חמש הבדיקות האחרונות בפרויקט לפי מספרי P לפני סינון. היעלמות התנגשות אינה אישור בטיחות.'))
 if(!checks.length)return
 const select=document.createElement('select');select.id='checkDate'
 checks.forEach((s,i)=>select.add(new Option('#'+(i+1)+' · '+new Date(s.date).toLocaleString()+' · '+s.ids.length,i)))
 select.selectedIndex=picked<0?checks.length-1:picked
 select.onchange=()=>{picked=+select.value;category=0;expanded=true;redraw()}
 body.append(select)
 snapshot=checks[select.selectedIndex];baseline=new Set(snapshot.ids)
 const marks=new Set(model().map(p=>p.mark)),groups=[[],[],[],[],[]]
 for(const k of current)groups[baseline.has(k)?2:1].push(k)
 for(const k of baseline)if(!current.has(k))groups[k.split('-').every(n=>marks.has(+n))?3:4].push(k)
 const tabs=document.createElement('section');tabs.style='display:grid;grid-template-columns:1fr 1fr;gap:5px';body.append(tabs)
 const ids=k=>k.split('-').map(n=>'P'+n).join(' × ')
 for(let n=1;n<=2;n++){
 const b=button(tabs,fields[n]+' · '+groups[n].length,()=>{category=category===n?0:n;expanded=true;query='';filter=-1;redraw()})
 b.style.background=category===n?'#087f77':'#edf3f8';if(category===n)b.style.color='white'
 }
 for(let n=3;n<=4;n++){
 const d=document.createElement('details'),h=document.createElement('summary'),list=document.createElement('div')
 h.textContent=fields[n]+' · '+groups[n].length;h.style='padding:10px;cursor:pointer'
 list.style='max-height:155px;overflow:auto;white-space:pre-line;direction:ltr';list.textContent=groups[n].map(ids).join('\n')
 d.append(h,list);body.append(d)
 }
 if(category)title.textContent+=' / '+fields[category]
 button(controls,tr('تقرير المقارنة CSV','Comparison CSV','דוח השוואה CSV'),()=>{
 const lines=['Baseline UTC,Comparison UTC,Change,P1,P2,Status,Owner,Note']
 const now=new Date().toISOString()
 groups.forEach((keys,n)=>keys.forEach(k=>{
 const r=model().issues[k]
 lines.push([snapshot.date,now,fields[n],...k.split('-').map(v=>'P'+v),r?states[r.state]:(n<3?states[0]:''),r?.owner||'',r?.note||''].map(safe).join(','))
 }))
 download('csv','\ufeff'+lines.join('\r\n'))
 }).style.background='#e8f1f5'
 }
 let filter=-1,query=''
 const visible=()=>pairs.filter(pair=>{
 const r=read(pair)
 return (!category||(baseline.has(id(pair))?2:1)===category)&&(filter===-1||r.state===filter)&&(!query||[...pair.map(partName),r.owner,r.note].join(' ').toLowerCase().includes(query.toLowerCase()))
 })
 function controls(root){
 history(root)
 const bar=document.createElement('div'),select=document.createElement('select'),search=document.createElement('input')
 bar.style='display:flex;gap:6px;margin-bottom:8px'
 select.style='width:48%;padding:7px';select.id='issueState'
 ;[tr('الكل','All','הכל'),...states].forEach((s,i)=>select.add(new Option(s+' · '+(i?pairs.filter(p=>read(p).state===i-1).length:pairs.length),i-1)))
 select.value=filter;select.onchange=()=>{filter=+select.value;redraw()}
 search.type='search';search.id='issueQuery';search.placeholder=tr('قطعة أو مسؤول أو ملاحظة','Part, owner or note','חלק, אחראי או הערה')
 search.style='width:52%;height:40px;border:1px solid #bccbd3;border-radius:7px;padding:6px;font-size:16px';search.value=query
 search.oninput=()=>{query=search.value;const n=search.selectionStart;redraw();const q=document.getElementById('issueQuery');q.focus();q.setSelectionRange(n,n)}
 bar.append(select,search);root.before(bar)
 }
 function edit(pair){
 const dlg=document.createElement('dialog'),r=read(pair)
 dlg.id='issueEdit';document.body.append(dlg)
 dlg.innerHTML='<h3></h3><p></p><select></select><input maxlength="80"><textarea maxlength="500" rows="4"></textarea><section></section>'
 const [h,p,s,o,n,row]=dlg.children
 h.textContent=title;p.textContent=pair.map(partName).join(' × ')
 states.forEach((v,i)=>{if(i<3||r.state===3)s.add(new Option(v,i))});s.value=r.state
 for(const [el,label,val] of [[o,tr('المسؤول','Owner','אחראי'),r.owner],[n,tr('ملاحظة','Note','הערה'),r.note]]){
 el.placeholder=label;el.setAttribute('aria-label',label);el.value=val;el.style='display:block;width:100%;height:auto;padding:10px;border:1px solid #c5d6df;border-radius:8px;margin-top:10px;font-size:16px'
 }
 button(row,tr('إلغاء','Cancel','ביטול'),()=>dlg.close())
 button(row,tr('حفظ','Save','שמירה'),()=>{
 const next={...model().issues}
 if(+s.value||o.value.trim()||n.value.trim())next[id(pair)]={state:+s.value,owner:o.value.trim(),note:n.value.trim()}
 else delete next[id(pair)]
 if(Object.keys(next).length>5000){p.textContent=tr('بلغ السجل 5000 حالة','5000 case limit','מגבלת 5000 מקרים');return}
 dlg.close();save(next);redraw()
 }).className='primary'
 dlg.onclose=()=>dlg.remove();dlg.showModal()
 }
 function component(pair,index){
 const code=pair.components?.[index]
 if(!code)return ''
 const names={PL:tr('صفيحة','Plate','פלטה'),W:tr('لحام','Weld','ריתוך'),B:tr('ساق البرغي','Bolt shank','גוף בורג'),H:tr('رأس البرغي','Bolt head','ראש בורג'),N:tr('صامولة','Nut','אום')}
 return names[code.replace(/[0-9]/g,'')]+' '+code
 }
 function csv(header){
 download('csv',header.trimEnd()+',First hit A,First hit B,ID,Status,Owner,Note\r\n'+visible().map(pair=>{
 const r=read(pair)
 return [...pair.map(partName),component(pair,0),component(pair,1),id(pair),states[r.state],r.owner,r.note].map(safe).join(',')
 }).join('\r\n'))
 }
 return {controls,visible,edit,csv,component,label(pair){const r=read(pair);return states[r.state]+(r.owner?' · '+r.owner:'')}}
}
