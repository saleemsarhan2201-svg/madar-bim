export function diff(a,b,t){
 const fields=[t('النوع','Type','סוג'),'X m','Y m','Z m','W m','H m','D m',t('المقطع','Profile','פרופיל'),t('التفاصيل','Details','פרטים')]
 const attrs=['angle','pitch','level','role','group','host','end','holes','stage','grade','finish','miter','windowCut','cage','matRule','endRule','fitBeam']
 const labels=[t('تدوير','Rotation','סיבוב'),t('ميل','Pitch','שיפוע'),t('منسوب','Level','מפלס'),t('وظيفة','Role','תפקיד'),t('تجميع','Assembly','הרכבה'),t('حامل','Host','מארח'),t('طرف','End','קצה'),t('ثقوب','Holes','קדחים'),t('مرحلة','Stage','שלב'),t('الخامة','Grade','חומר'),t('التشطيب','Finish','גימור'),'Miter °','Polygon mm','Cage mm',t('شبكة التسليح','Rebar mesh','רשת זיון'),t('قاعدة الوصلة','End rule','כלל קצה'),t('مطابقة الكمرة','Fit beam','התאמה לקורה')]
 function index(parts){
 const m=new Map()
 for(let p of parts){
 if(!p.mark||m.has(p.mark))throw Error('marks')
 m.set(p.mark,p)
 }
 return m
 }
 const before=index(a),after=index(b),changes=[],counts=[0,0,0,0,0]
 const fmt=x=>JSON.stringify(x)??'—'
 for(let n of [...new Set([...before.keys(),...after.keys()])].sort((a,b)=>a-b)){
 const p=before.get(n),q=after.get(n),id='P'+n
 if(!p||!q){
 const k=p?1:0
 counts[k]++
 const describe=r=>r?[...r.map((v,i)=>(fields[i]||'#'+i)+' = '+fmt(v)),...attrs.map((key,i)=>labels[i]+' = '+fmt(r[key]))].join(' · '):'—'
 changes.push([k,id,t('عنصر','Element','רכיב'),describe(p),describe(q)])
 continue
 }
 const start=changes.length
 function check(key,x,y){if(fmt(x)!==fmt(y))changes.push([2,id,key,fmt(x),fmt(y)])}
 for(let j=0;j<Math.max(p.length,q.length);j++)check(fields[j]||'#'+j,p[j],q[j])
 attrs.forEach((key,i)=>check(labels[i],p[key],q[key]))
 counts[start===changes.length?3:2]++
 }
 for(let key of ['axes','budget','bends','issues','checks','stock','reviewTasks','records','shell','folds'])if(fmt(a[key])!==fmt(b[key])){
 counts[4]++;changes.push([4,'—',key,fmt(a[key]),fmt(b[key])])
 }
 return {changes,counts}
}
export function revisions({source,versions,t,api,unpack,pack,download,editing}){
 const dialog=document.createElement('dialog')
 dialog.id='revisions'
 dialog.style='width:min(1000px,96vw);padding:18px;border:none;border-radius:14px;background:#f3f7fa;color:#132f48;max-height:91dvh'
 document.body.append(dialog)
 dialog.onclose=()=>dialog.remove()
 function el(tag,text='',parent=dialog){
 const node=document.createElement(tag);node.textContent=text;parent.append(node);return node
 }
 const heading=el('section');heading.style='display:flex;gap:10px;flex-wrap:wrap'
 el('strong',t('مقارنة النسخ','Compare versions','השוואת גרסאות'),heading)
 el('button',t('إغلاق','Close','סגירה'),heading).onclick=()=>dialog.close()
 const title=el('p',decodeURIComponent(source.name));title.style='overflow-wrap:anywhere;font-weight:bold'
 el('p',t('تتم المطابقة برقم P. راجع الأرقام المعاد استخدامها، فقد تظهر كعناصر معدلة. الإحداثيات والأبعاد الأساسية بالمتر.','Matched by P number. Reused marks may appear as edits. Coordinates and basic dimensions in metres.','התאמה לפי מספר P. מספרים בשימוש חוזר עשויים להופיע כשינויים. קואורדינטות ומידות בסיסיות במטרים.'))
 const controls=el('div');controls.style='display:flex;flex-wrap:wrap;gap:8px'
 const choices=versions.map(v=>[v.id,new Date(v.date).toLocaleString(document.documentElement.lang)+' #'+v.id.slice(0,6)])
 if(editing)choices.push(['local',t('التصميم الحالي','Current design','התכנון הנוכחי')])
 const old=t('قبل','Before','לפני'),recent=t('بعد','After','אחרי')
 function select(label){
 const l=el('label',label+' ',controls);l.style='flex:1;min-width:210px'
 const s=el('select','',l);s.style='width:100%;padding:8px'
 choices.forEach(([id,name])=>s.add(new Option(name,id)))
 return s
 }
 const left=select(old),right=select(recent)
 const i=versions.indexOf(source)
 left.value=versions[i+1]?.id||source.id
 right.value=i+1<versions.length?source.id:versions[i-1]?.id||'local'
 const stats=el('p');stats.style='background:#d8eee9;padding:12px;font-weight:bold'
 const bar=el('div');bar.style='display:flex;gap:6px;flex-wrap:wrap'
 const modes=[t('مضاف','Added','נוסף'),t('محذوف','Removed','הוסר'),t('معدّل','Changed','שונה'),t('دون تغيير','Unchanged','ללא שינוי'),t('إعدادات','Settings','הגדרות')]
 const mode=el('select','',bar);mode.add(new Option(t('كل التغييرات','All changes','כל השינויים'),'-1'))
 modes.forEach((v,i)=>{if(i!==3)mode.add(new Option(v,i))})
 const search=el('input','',bar);search.type='search';search.placeholder='P12';search.style='width:105px;padding:7px'
 const csv=el('button','CSV',bar)
 const area=el('div');area.style='overflow:auto;max-height:46vh;margin-top:10px;background:white'
 let result=[],ticket=0
 const head=[t('الحالة','Status','מצב'),'ID',t('الحقل','Field','שדה'),old,recent]
 function render(){
 area.replaceChildren()
 const rows=result.filter(([k,id])=>(+mode.value===-1||+mode.value===k)&&id.includes(search.value.trim().toUpperCase())).map(([k,...rest])=>[modes[k],...rest])
 csv.disabled=!rows.length
 if(!rows.length){el('p',t('لا توجد تغييرات مطابقة','No matching changes','אין שינויים תואמים'),area);return}
 const table=el('table','',area);table.style='border-collapse:collapse;width:100%;font-size:13px'
 for(const [j,row] of [head,...rows].entries()){
 const tr=table.insertRow();tr.style.background=j%2?'white':'#e8f2f5'
 for(const v of row){const td=tr.insertCell();td.textContent=v;td.dir='auto';td.style='padding:8px;min-width:65px;max-width:270px;overflow-wrap:anywhere;vertical-align:top'}
 }
 csv.onclick=()=>download('csv','\ufeff'+[[...head,'Before ID','After ID'],...rows.map(r=>[...r,left.value,right.value])].map(r=>r.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\r\n'))
 }
 async function compare(){
 const n=++ticket
 area.replaceChildren();result=[];csv.disabled=true
 if(!right.value||left.value===right.value){stats.textContent=t('اختر نسختين مختلفتين','Choose two different versions','בחרו גרסאות שונות');return}
 stats.textContent='…'
 try{
 const [a,b]=await Promise.all([left.value,right.value].map(async id=>unpack(id==='local'?pack():JSON.stringify(await api('?id='+id)))))
 if(n!==ticket||!dialog.open)return
 const {changes,counts}=diff(a,b,t)
 stats.textContent=modes.map((v,k)=>v+' '+counts[k]).join(' · ')
 result=changes;render()
 }catch{if(n===ticket)stats.textContent=t('تعذرت المقارنة. تحقق من الاتصال وتفرّد أرقام العناصر.','Check connection and unique part numbers.','בדקו חיבור ומספרי חלקים ייחודיים.')}
 }
 mode.onchange=search.oninput=render
 left.onchange=right.onchange=compare
 dialog.showModal();compare()
}
