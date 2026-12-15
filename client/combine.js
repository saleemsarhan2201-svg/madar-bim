import {diff} from './revisions.js'
// Keep geometry and connection dependencies together. Never carry approval
// across a composed edit. Only the independent metadata can be mixed.
export function composePart(base,mine,theirs){
 if(!base||!mine||!theirs||base.mark!==mine.mark||mine.mark!==theirs.mark||base[0]!==mine[0]||base[0]!==theirs[0])return null
 const fields=['grade','finish','group']
 const shape=p=>JSON.stringify([p,Object.keys(p).filter(k=>!/^\d+$/.test(k)&&!fields.includes(k)&&k!=='stage').sort().map(k=>[k,p[k]])])
 const a=shape(base),b=shape(mine),c=shape(theirs)
 if(b!==a&&c!==a&&b!==c)return null
 const src=b===a?theirs:mine
 const out=Object.assign(src.slice(),src,{stage:0})
 let local=b!==a&&b!==c,remote=c!==a&&b!==c
 for(const k of fields){
 if(mine[k]===theirs[k])continue
 if(base[k]===mine[k]){out[k]=theirs[k];remote=true}
 else if(base[k]===theirs[k]){out[k]=mine[k];local=true}
 else return null
 }
 return local&&remote?out:null
}
export function plan(base,local,remote,t){
 const changed=parts=>new Set(diff(base,parts,t).changes.map(r=>r[1]==='—'?r[2]:r[1]))
 const index=rows=>new Map(rows.map(p=>['P'+p.mark,p]))
 const sources=[base,local,remote].map(index)
 const mine=changed(local),theirs=changed(remote)
 const changes=diff(local,remote,t).changes
 const pending=new Map()
 for(const [kind,id,field,l,r] of changes){
 const key=id==='—'?field:id
 if(!theirs.has(key))continue
 if(!pending.has(key))pending.set(key,{kind,key,conflict:mine.has(key),details:[]})
 pending.get(key).details.push([field,l,r])
 }
 for(const p of pending.values())if(p.conflict&&p.kind===2)p.mixed=composePart(...sources.map(m=>m.get(p.key)))
 return [...pending.values()].sort((a,b)=>Number(b.conflict)-Number(a.conflict))
}
export function combine(local,remote,chosen,mixed=new Map()){
 const incoming=new Map(remote.map(p=>[p.mark,p])),existing=new Set(local.map(p=>p.mark))
 const out=local.map(p=>mixed.get('P'+p.mark)??(chosen.has('P'+p.mark)?incoming.get(p.mark):p)).filter(Boolean)
 for(const p of remote)if(!existing.has(p.mark)&&chosen.has('P'+p.mark))out.push(p)
 for(const key of ['axes','budget','bends','issues','checks','stock','reviewTasks','records','shell','folds'])out[key]=(chosen.has(key)?remote:local)[key]
 const ids=new Map(out.map(p=>[p.mark,p]))
 const broken=out.filter(p=>p.host&&(!ids.has(p.host)||ids.get(p.host)[0]>2||p[0]===8&&ids.get(p.host)[0]!==0))
 return {out,broken}
}
export function review({base,local,remote,t,el,btn,line,commit,download}){
 const pending=plan(base,local,remote,t)
 const box=el('dialog',document.body);box.id='mergeReview'
 box.style='width:min(960px,96vw);max-height:92dvh;background:#f1f6f8;color:#123545;border:0;padding:16px'
 box.onclose=()=>box.remove()
 const bar=line(box)
 el('strong',bar,t('مراجعة الدمج','Merge review','סקירת מיזוג'))
 btn(bar,t('إغلاق','Close','סגירה'),()=>box.close())
 el('p',box,t('تُقارن النسختان بالأصل المشترك حسب رقم P. راجع الأرقام المعاد استخدامها. اختيار الوارد يستبدل العنصر كاملًا. تبقى تعديلاتك الأخرى كما هي.','Both versions are compared to the shared base by P mark. Check reused marks. Incoming replaces the whole item. Other local edits remain.','השוואה למקור המשותף לפי מספר P. בדקו מספרים בשימוש חוזר. בחירה בנכנס מחליפה רכיב שלם. שאר השינויים נשמרים.'))
 const count=el('p',box,'','result'),tools=line(box)
 const search=el('input',tools);search.type='search';search.placeholder='P…'
 const show=el('select',tools)
 for(const label of [t('الكل','All','הכול'),t('تعارضات','Conflicts','התנגשויות'),t('حذف','Deletions','מחיקות')])show.add(new Option(label))
 const grid=el('div',box);grid.style='max-height:45vh;overflow:auto'
 const actions=line(box),message=el('p',box,'','warn')
 const choice=[t('اختر القرار','Choose','בחירה'),t('الاحتفاظ بالمحلي','Keep local','שמירת מקומי'),t('قبول الوارد','Take incoming','קבלת נכנס')]
 const names=[t('إضافة','Add','הוספה'),t('حذف','Delete','מחיקה'),t('تعديل','Edit','שינוי'),'',t('إعدادات','Settings','הגדרות')]
 choice.push(t('جمع التعديلات وإعادة المرحلة إلى 0','Combine edits and reset stage to 0','שילוב שינויים ואיפוס שלב ל־0'))
 const run=btn(actions,t('تطبيق الدمج','Apply merge','ביצוע מיזוג'),()=>{
 const chosen=new Set(pending.filter(p=>p.select.selectedIndex===2).map(p=>p.key))
 const mixed=new Map(pending.filter(p=>p.select.selectedIndex===3&&p.mixed).map(p=>[p.key,p.mixed]))
 const {out,broken}=combine(local,remote,chosen,mixed)
 if(broken.length){message.textContent=t('عناصر بلا حامل','Missing hosts','רכיבים ללא מארח')+' · '+broken.map(p=>'P'+p.mark).join(', ');return}
 if(!commit(out)){message.textContent=t('تعذّر التطبيق. راجع حدود المشروع وأعد فتح المراجعة.','Check limits and reopen review.','בדקו מגבלות ופתחו שוב.');return}
 box.close()
 },true)
 btn(actions,'CSV',()=>{
 const rows=[['Mark','Conflict','Action','Field','Local','Incoming','Decision']]
 for(const p of pending)for(const d of p.details)rows.push([p.key,p.conflict,names[p.kind],...d,choice[p.select.selectedIndex]])
 download('csv','\ufeff'+rows.map(r=>r.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n'))
 })
 function update(){
 const selected=pending.filter(p=>p.select.selectedIndex>=2).length,open=pending.filter(p=>!p.select.selectedIndex).length
 run.disabled=!!open||!selected
 count.textContent=t('الوارد','Incoming','נכנס')+' '+pending.length+' · '+show.options[1].text+' '+pending.filter(p=>p.conflict).length+' · '+t('بانتظار قرار','Undecided','ללא החלטה')+' '+open+' · '+choice[2]+' '+selected
 message.textContent=''
 }
 for(const p of pending){
 const card=p.card=el('div',grid)
 card.style='border-inline-start:4px solid '+(p.conflict?'#c56b26':'#128c85')+';background:white;padding:10px;margin:6px 0'
 const header=line(card)
 el('strong',header,p.key+' · '+names[p.kind]+(p.conflict?' · '+t('تعارض','Conflict','התנגשות'):''))
 const s=p.select=el('select',header)
 choice.slice(0,p.mixed?4:3).forEach((n,i)=>s.add(new Option(n,i)));s.selectedIndex=p.conflict||p.kind===1?0:2;s.onchange=update
 if(p.mixed)el('p',card,t('نتيجة الجمع','Combined result','תוצאת שילוב')+' · '+[p.mixed.grade,p.mixed.finish,'G'+(p.mixed.group||0),'Stage 0'].join(' · '))
 const details=el('details',card);el('summary',details,p.details.map(d=>d[0]).join(' · '))
 for(const [field,l,r] of p.details){
 el('b',details,field)
 for(const [label,value] of [[choice[1],l],[choice[2],r]])el('div',details,label+' · '+value).style='overflow-wrap:anywhere;padding:5px'
 }
 }
 function filter(){for(const p of pending)p.card.hidden=!p.key.toLowerCase().includes(search.value.trim().toLowerCase())||show.selectedIndex===1&&!p.conflict||show.selectedIndex===2&&p.kind!==1}
 search.oninput=show.onchange=filter
 update();box.showModal()
}
