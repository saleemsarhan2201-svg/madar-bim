import {MAX_PARTS,MAX_DETAILS} from './limits.js'
import {parsePlan,viewPlan} from './cadView.js'
import {boltUI} from './boltGroup.js'
import {volumeUI} from './volumeFE.js'
import {loftFrameUI} from './loftFrame.js'
import {loftShop} from './loftShop.js'
import {offlineMap} from './offline.js'
import {ancestor,sessionState,rememberSend,currentMerge} from './liveReview.js'
import {diff as revisionDiff} from './revisions.js'
import {bayUI} from './bay.js'
import {statusUI} from './mtStatus.js'
import {exportReview} from './shellExchange.js'
import {panelUI,envelope} from './panelUI.js'
import {shopFiles,surface} from './shell.js'
import {delivery} from './delivery.js'
import {drillPreview} from './drillPreview.js'
import {spaceUI} from './spaceUI.js'
import {beamUI} from './beamUI.js'
import {pdf} from './sheets.js'
import {cage,cages,factory,stock,unusual,erection} from './factory.js'
import {packet,zip} from './packet.js'
import {registerSection} from './sections.js'
import {viewTargets,fingerprint,recordKey} from './register.js'
import {review} from './combine.js'
import {convertDwg,readLines,plateReview} from './exchange.js'
import {quantities,cleanBudget} from './architecture.js'
import {generate,meta} from './assembly.js'
import {jointCoords} from './links.js'
import {fixtures} from './fabrication.js'
import {clearances} from './clearances.js'
import {inventory} from './cutting.js'
import * as T from './three.module.js'
import {connLibUI} from './connLib.js'
import {drawingSetUI} from './drawingSet.js'
import {assistantUI} from './assistant.js'
import {ifcImportUI} from './ifcImport.js'
import {analysisExportUI} from './analysisExport.js'
import {createAPI,pluginsUI,loadStored} from './plugins.js'
const t=(ar,en,he)=>({ar,en,he})[document.documentElement.lang]
const stages=[t('تخطيط','Planned','תכנון'),t('قص','Cut','חיתוך'),t('تجميع','Assembled','הרכבה'),t('فحص','Inspected','בדיקה'),t('شحن','Shipped','משלוח'),t('تركيب','Installed','התקנה')]
const sequence=(prefix,n)=>prefix+String(n).padStart(3,'0')
const mm=v=>+(1000*v).toFixed(4)
function classify(parts){
 const types=new Map(),groups=new Map(),byMark=new Map(),sets=new Map()
 for(let p of [...parts].sort((a,b)=>a.mark-b.mark)){
 const shape=JSON.stringify([p.grade,p.finish,p.miter,p.windowCut,p.cage,p.matRule,p[0],p.role,p[7],p.slice(4,7),p[8]?.slice(3),[...(p.holes||[])].sort()])
 if(!types.has(shape))types.set(shape,sequence('F',types.size+1))
 byMark.set(p.mark,types.get(shape))
 if(p.group){if(!groups.has(p.group))groups.set(p.group,[]);groups.get(p.group).push(p)}
 }
 const assemblies=new Map()
 for(let [id,list] of groups){
 const local=new Map(list.map(p=>[p.mark,p]))
 const origin=[1,2,3].map(i=>Math.min(...list.map(p=>p[i])))
 const describe=p=>[byMark.get(p.mark),...origin.map((o,i)=>mm(p[i+1]-o)),p.angle||0,p.pitch||0]
 const key=JSON.stringify(list.map(p=>JSON.stringify([describe(p),p.host?(local.has(p.host)?describe(local.get(p.host)):p.host):0,p.end])).sort())
 if(!sets.has(key))sets.set(key,sequence('G',sets.size+1))
 assemblies.set(id,sets.get(key))
 }
 return {byMark,groups,assemblies,types}
}
export function beam(L,w,E,I){
 return [w*L/2,w*L*L/8,5*w*(1000*L)**4/(384*E*1000*I*10000)]
}
export function production({pieces,clashes,unpack,renderer,exportDXF,get,build,valid,home,download,profiles,kinds,totals,stopReview,jointRow,scene,focusStock,checkModel,pack,partName}){
 const entry=document.createElement('button')
 entry.id='proLaunch';entry.style='width:100%;margin:6px 0 10px;background:#08766c;color:white'
 entry.textContent=t('مركز الإنتاج والهندسة','Engineering & production','הנדסה וייצור')
 document.querySelector('#assemblies').before(entry)
 const dlg=document.createElement('dialog');dlg.id='pro';document.body.append(dlg)
 const el=(tag,parent,text='',cls='')=>{let e=document.createElement(tag);e.textContent=text;e.className=cls;parent.append(e);return e}
 el('style',document.head,`
 #pro{width:min(1110px,97vw);max-height:94dvh;padding:18px;background:#f2f6f8;color:#12364c;border:0;border-radius:15px}
 #mergeReview .line,#pro .line{display:flex;gap:7px;flex-wrap:wrap;align-items:center;margin:9px 0}
 @media screen and (max-width:760px){#pro .tabs{flex-wrap:nowrap;overflow:auto;scrollbar-width:thin}#pro .tabs button{white-space:nowrap;min-height:42px}#pro{padding:10px}}
 #pro .tabs{border-bottom:1px solid #c9dadd;padding-bottom:10px}
 #pro button{padding:10px;background:white;color:#125866;border:1px solid #c5dade;font-size:14px}
 #mergeReview button.on,#pro button.on{color:white;background:#086c66}
 #pro .fields{display:grid;grid-template-columns:repeat(auto-fit,minmax(142px,1fr));gap:9px}
 #pro :is(input,select){min-width:0;width:100%;padding:8px;border:1px solid #bdced7;border-radius:7px;background:white}
 #pro label{display:block;font-size:13px}#pro .line :is(select,input){width:auto;max-width:100%}
 #pro .scroll{overflow:auto;max-height:45vh}#pro table{border-collapse:collapse;width:100%;background:white;font-size:14px}
 #pro td{padding:8px;white-space:nowrap;border-bottom:1px solid #e3ebef;text-align:center}
 #pro tr:first-child{position:sticky;top:0;font-weight:bold;background:#d9e6ec}
 #pro .warn{color:#953e1e}#mergeReview .result,#pro .result{padding:13px;background:#d8efe9;border-radius:7px;font-weight:bold;margin:10px 0}
 #pro canvas{display:block;position:static;height:auto;width:100%;background:white}#pro p{margin:10px 0;line-height:1.5}
 @media print{body:has(#pro[open])>*:not(#pro){display:none!important}#pro[open]{position:static;margin:0;inset:auto;width:100%;max-height:none;overflow:visible;background:white}#pro::backdrop{background:white}#pro .line,#pro .fields,#pro button{display:none!important}#pro .scroll{max-height:none;overflow:visible}#pro tr{break-inside:avoid}#pro td{white-space:normal;overflow-wrap:anywhere;font-size:11px;padding:4px}#pro td input{width:65px;border:0;padding:0}body:has(#pro[open]),html:has(#pro[open]){height:auto;overflow:visible}}
 `)
 function btn(root,text,fn,on=false){let e=el('button',root,text,on?'on':'');e.type='button';e.onclick=fn;return e}
 const line=root=>el('div',root,'','line')
 function field(root,label,value,min=0,max=1e8,step='any'){
 const l=el('label',root,label),e=el('input',l)
 Object.assign(e,{type:'number',required:true,min,max,step,value});return e}
 function pick(root,values){const s=el('select',root);values.forEach((v,i)=>s.add(new Option(v,i)));return s}
 const note=(s,c='')=>el('p',body,s,c)
 function table(head,rows){
 const wrap=el('div',body,'','scroll'),grid=el('table',wrap)
 for(const row of [head,...rows]){
 const tr=grid.insertRow()
 for(const v of row){const cell=tr.insertCell();if(v instanceof Node)cell.append(v);else cell.textContent=v}
 }
 return wrap}
 function csv(rows){download('csv','\ufeff'+rows.map(row=>row.map(v=>{let s=String(v);if(typeof v==='string'&&/^\s*[+=@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"'}).join(',')).join('\r\n'))}
 function apply(a){
 if(!valid(a)){note(t('راجع المدخلات أو حدود المشروع','Check inputs and model limits','בדקו קלט ומגבלות'),'warn');return}
 build(a);home();dlg.close()}
 const print=t('طباعة / PDF','Print / PDF','הדפסה / PDF')
 const header=line(dlg);el('strong',header,entry.textContent);btn(header,t('إغلاق','Close','סגירה'),()=>dlg.close())
 const tabs=line(dlg);tabs.classList.add('tabs')
 const body=el('div',dlg)
 let rows,ref
 function refresh(){rows=get();ref=classify(rows)}
 // Tools are opened by index or by key ('shop', 'joints'), so new tools can be added anywhere.
 function open(i,mark){if(typeof i==='string')i=tools.findIndex(v=>v[1]===({shop,joints:connections,drawings:drawingTool})[i]);switcher.value=i;link?.close();link=null;refresh();body.replaceChildren();[...tabs.children].forEach((b,j)=>b.classList.toggle('on',i===j));tools[i][1](mark);dlg.scrollTop=0}
 const name=p=>p.role||kinds[p[0]],group=p=>p.group?'A'+p.group:'—'
 const dim=p=>p[0]===7||p[0]===4?p[8].slice(3,6).join(' × '):p.slice(4,7).map(mm).join(' × ')
 function numbering(mark){
 const bar=line(body),filter=el('input',bar);filter.type='search';filter.placeholder='P… / A… / F… / G…'
 const status=pick(bar,[t('كل المراحل','All stages','כל השלבים'),...stages])
 const head=['P','F','A','G',t('النوع','Type','סוג'),t('المقطع','Profile','פרופיל'),'mm',t('الخامة','Grade','חומר'),t('التشطيب','Finish','גימור'),t('المرحلة','Stage','שלב')]
 const data=rows.map(p=>['P'+p.mark,ref.byMark.get(p.mark),group(p),ref.assemblies.get(p.group)||'—',name(p),p[7]||'—',dim(p),p.grade||'—',p.finish||'—',stages[p.stage||0]])
 let visible=[],view
 btn(bar,'CSV',()=>csv([head,...visible.map(i=>data[i])]))
 btn(bar,print,()=>{if(visible.length>200){let full=table(head,visible.map(i=>data[i]));view.style.display='none';try{window.print()}finally{full.remove();view.style.display=''}}else window.print()})
 note('P · '+rows.length+'    /    F · '+ref.types.size+'    /    A · '+ref.groups.size+'    /    G · '+new Set(ref.assemblies.values()).size,'result')
 note(t('F نوع هندسي وG تجميع متكرر داخل النسخة. تتغير الأرقام عند التعديل. يُفصل حسب الخامة والتشطيب المدخلين. المرحلة يدوية، راجعها بعد كل تعديل.','F groups equal geometry, G repeated assemblies in this revision. Marks can change. Assigned grade and finish are included. Review manual stages after edits.','F גאומטריה זהה, G מכלולים חוזרים בגרסה. המספרים עשויים להשתנות. כולל חומר וגימור שהוגדרו. בדקו שלבים ידניים אחרי עריכה.'))
 const material=el('details',body)
 el('summary',material,t('الخامة والتشطيب للعناصر المحددة','Material and finish for selection','חומר וגימור למסומנים')).style='cursor:pointer;padding:10px;background:#e1edf1'
 const pickers=line(material)
 function materialSelect(label,values){
 const field=el('label',pickers,label)
 const s=el('select',field);s.add(new Option(t('دون تغيير','Keep','ללא שינוי'),'*'))
 s.add(new Option(t('غير محدد','Unspecified','לא מוגדר'),''))
 for(const value of values)s.add(new Option(value,value))
 return s
 }
 const grade=materialSelect(head[7],['S235JR','S275JR','S355JR','S355J2','S460N','A36','A572 Gr50','A992','304','316L'])
 const finish=materialSelect(head[8],['Bare','Primer','Paint','HDG','Powder'])
 grade.name='grade';finish.name='finish'
 const msg=el('p',material,t('للأعمدة والكمرات والصفائح والوصلات الطرفية. في الوصلة تخص الخامة الصفيحة فقط. التغيير يعيد القطع المتأثرة إلى التخطيط.','Columns, beams, plates and end plates only. For connections, the specification covers the plate only. Changes reset affected parts to planned.','לעמודים קורות ופלטות. בחיבור מתייחס לפלטה בלבד. שינוי מחזיר לתכנון.'))
 btn(pickers,t('تطبيق الخامة','Apply material','החלת חומר'),()=>{
 const chosen=rows.filter(p=>selected.has(p.mark))
 if(!chosen.length||chosen.some(p=>![0,1,2,4,7].includes(p[0]))){
 msg.className='warn';msg.textContent=t('حدد أعمدة أو كمرات أو صفائح أو وصلات طرفية فقط','Select only columns, beams, plates or end plates','בחרו עמודים קורות או פלטות בלבד');return}
 const updated=rows.map(p=>{
 if(!selected.has(p.mark))return p
 const g=grade.value==='*'?p.grade:grade.value,f=finish.value==='*'?p.finish:finish.value
 return g===p.grade&&f===p.finish?p:Object.assign(p.slice(),p,{grade:g,finish:f,stage:0})
 })
 if(updated.some((p,i)=>p!==rows[i]))apply(updated)
 },true)
 const controls=line(body),next=pick(controls,stages)
 const count=el('span',controls)
 btn(controls,t('تحديث المحدد','Update checked','עדכון מסומנים'),()=>{
 if(!selected.size)return
 apply(rows.map(p=>selected.has(p.mark)?Object.assign(p.slice(),p,{stage:+next.value}):p))
 },true)
 const selected=new Set()
 const isolate=()=>{if(!selected.size)return;dlg.close();focusStock(selected,entry.textContent,()=>{open(0);dlg.showModal()})}
 btn(controls,'3D',isolate)
 const update=()=>count.textContent=selected.size+' / '+visible.length
 let start=0
 const pager=line(body),limit=200
 const previous=btn(pager,'− 200',()=>{start=Math.max(0,start-limit);page()})
 const label=el('span',pager)
 const nextPage=btn(pager,'+ 200',()=>{start+=limit;page()})
 btn(pager,t('تحديد كل النتائج','Select all results','בחירת כל התוצאות'),()=>{visible.forEach(i=>selected.add(rows[i].mark));page()})
 btn(pager,t('إلغاء التحديد','Clear selection','ניקוי בחירה'),()=>{selected.clear();page()})
 function page(){
 view?.remove()
 const subset=visible.slice(start,start+limit)
 pager.style.display=visible.length>limit?'flex':'none'
 previous.disabled=start===0;nextPage.disabled=start+limit>=visible.length
 label.textContent=(start+1)+' — '+(start+subset.length)+' / '+visible.length
 let all=document.createElement('input');all.type='checkbox'
 const checks=[]
 function sync(){
 const n=checks.filter(c=>c.checked).length
 all.checked=!!n&&n===checks.length;all.indeterminate=n>0&&n<checks.length;update()
 }
 view=table([all,...head],subset.map(i=>{
 let c=document.createElement('input');c.type='checkbox';checks.push(c);c.checked=selected.has(rows[i].mark)
 c.onchange=()=>{if(c.checked)selected.add(rows[i].mark);else selected.delete(rows[i].mark);sync()}
 return [c,...data[i]]
 }))
 all.onchange=()=>{checks.forEach((c,i)=>{c.checked=all.checked;if(c.checked)selected.add(rows[subset[i]].mark);else selected.delete(rows[subset[i]].mark)});sync()}
 sync()
 }
 function show(){
 selected.clear();start=0
 const q=filter.value.toLowerCase().trim()
 visible=rows.map((p,i)=>i).filter(i=>(!+status.value||+status.value===1+(rows[i].stage||0))&&(!q||data[i].join(' ').toLowerCase().includes(q)))
 page()
 }
 filter.oninput=status.onchange=show;show()
 if(mark&&rows.some(p=>p.mark===mark)){
  visible=rows.flatMap((p,i)=>p.mark===mark?[i]:[])
  selected.add(mark);filter.value='P'+mark;material.open=true;page()
 }
 }
 function bbs(){
 const bars=inventory(rows,fixtures).bars.filter(b=>b.kind==='rebar'),by=new Map()
 for(let b of bars){let k=b.section+' / '+b.length;if(!by.has(k))by.set(k,[]);by.get(k).push(b)}
 const links=[]
 for(const p of rows)if(p.cage){
 const {l,w,h,n,d,e}=cage(p)
 const total=2*(w+h)*n/1000
 for(let i=0;i<4;i++){
 const k='Ø '+d+' / '+l
 if(!by.has(k))by.set(k,[])
 by.get(k).push({id:'P'+p.mark,section:'Ø '+d,length:l})
 }
 links.push(['P'+p.mark,'□',e,w,h,n,2*(w+h),+total.toFixed(4),+(total*e*e*Math.PI*.00785/4).toFixed(3)])
 }
 const linkHead=['P','Shape','Ø','W mm','H mm','Qty','L mm','Σ m','≈ kg']
 const head=['ID','Ø mm','L mm','Qty','Σ m','≈ kg','P'],data=[...by.values()].map(([b,...rest],i)=>{
 const count=rest.length+1,d=+b.section.split(' ')[1],l=b.length*count/1000
 return [sequence('B',i+1),d,b.length,count,+l.toFixed(4),+(l*Math.PI*d*d*.00785/4).toFixed(3),[...new Set([b,...rest].map(p=>p.id.split('-')[0]))].join(' ')]})
 note(t('قضبان مستقيمة للقواعد والشبكات دون ثنيات أو تراكب. كثافة مفترضة 7850 كغ/م³.','Straight footing and mat bars without bends or laps. Assumed density 7850 kg/m³.','מוטות ישרים ליסודות ורשתות ללא כיפופים וחפיפות. צפיפות משוערת 7850 ק״ג למ״ק.'))
 note(data.reduce((n,r)=>n+r[3],0)+'   ·   '+data.reduce((n,r)=>n+r[4],0).toFixed(2)+' m   ·   '+data.reduce((n,r)=>n+r[5],0).toFixed(2)+' kg','result')
 const bar=line(body);btn(bar,'BBS · CSV',()=>csv([head,...data,[],linkHead,...links]));btn(bar,print,()=>window.print());table(head,data)
 if(links.length){note(t('كانات مستطيلة دون خطافات أو سماحات. مجموع الأطوال أعلاه للقضبان المستقيمة فقط.','Rectangular ties without hooks or allowances. Totals above for straight bars only.','חישוקים ללא ווים או תוספות. הסיכום למעלה למוטות ישרים בלבד.'));table(linkHead,links)}
 el('h3',body,t('ثنيات يدوية إضافية','Extra manual bends','כיפופים ידניים נוספים'))
 note(t('أطوال الأجزاء المستقيمة بين نقاط التماس ونصف قطر محور الثني بالملليمتر. حساب هندسي دون سماحات الماكينة.','Enter straight tangent lengths and centreline radius in mm. Geometric estimate without machine allowances.','אורכים ישרים בין נקודות השקה ורדיוס ציר הכיפוף במ״מ. חישוב גאומטרי ללא התאמות מכונה.'))
 const shape=pick(body,['L · 90°','U · 2 × 90°','Z · 2 × 90°'])
 const form=el('form',body,'','fields')
 const dims=['Ø','A','B','C','R','Qty'].map((key,i)=>field(form,key,[12,500,300,500,50,1][i],1,100000,i===5?1:'any'))
 const rendered=el('div',body),bent=(rows.bends||[]).map(r=>r.slice()),bendHead=['ID','Shape','Ø','A','B','C','R','Qty','L mm','Σ m','≈ kg']
 shape.onchange=()=>dims[3].disabled=shape.value==='0';shape.onchange()
 function update(){rendered.replaceChildren(table(bendHead,bent))}
 const actions=line(body)
 btn(actions,'+',()=>{
 if(!form.reportValidity())return
 if(bent.length>=2000){note('2000','warn');return}
 const [d,a,b,c,r,n]=dims.map(e=>e.valueAsNumber),twice=shape.value!=='0'
 if(r<=d/2){note('R > Ø / 2','warn');return}
 const l=a+b+(twice?c:0)+Math.PI*r*(twice?1:.5)
 bent.push([sequence('M',bent.length+1),shape.selectedOptions[0].text,d,a,b,twice?c:0,r,n,+l.toFixed(3),+(l*n/1000).toFixed(4),+(l*n/1000*Math.PI*d*d*.00785/4).toFixed(3)])
 update()
 },true)
 btn(actions,'↶',()=>{bent.pop();update()})
 btn(actions,'L / U / Z · CSV',()=>csv([bendHead,...bent]))
 btn(actions,t('حفظ الثنيات بالمشروع','Save bends to project','שמירת כיפופים בפרויקט'),()=>{const a=rows.slice();a.bends=bent;apply(a)},true)
 btn(actions,'BBS + L/U/Z · CSV',()=>csv([head,...data,[],linkHead,...links,[],bendHead,...bent]))
 update()
 }
 function catalog(){
 note(t('مقاطع اسمية وأبعاد هندسية بالمليمتر. المقاطع الخاصة حادة الزوايا، والكتلة تقديرية على أساس 7850 كغ/م³. لا تتحقق الأداة من صلاحية المقطع للأحمال.','Nominal sections in mm. Custom sections use sharp corners and estimated mass at 7850 kg/m³. No capacity checks.','חתכים נומינליים במ״מ. חתכים מותאמים בפינות חדות לפי 7850 ק״ג למ״ק. ללא בדיקת תסבולת.'),'warn')
 const bar=line(body),family=pick(bar,['I','UPN','RHS','CHS'])
 const fields=el('div',body,'','fields')
 const values=['h / Ø','b','tw / t','tf'].map((name,i)=>field(fields,name,[200,100,6,9][i],.1,5000,.01))
 const message=note('','result')
 const catalogBar=line(body),search=el('input',catalogBar);search.type='search';search.placeholder='IPE / HEA / HEB / HEM / UPN / UB / UC / W / L / HSS / RHS / CHS'
 const header=['Profile','h / Ø','b','tw / t','tf','kg/m','cm²']
 let grid,list
 const hosts=rows.filter(p=>p[0]<3)
 const items=pick(body,hosts.map(p=>'P'+p.mark+' · '+name(p)+' · '+(p[7]||dim(p))))
 items.multiple=true;items.size=5;items.style.display=hosts.length?'block':'none'
 const replace=btn(body,t('تطبيق المقطع المختار على العناصر المحددة','Apply selected profile to checked members','החלת החתך על רכיבים מסומנים'),()=>{
 const ids=new Set([...items.selectedOptions].map(o=>hosts[+o.value].mark))
 if(!ids.size||!profiles[active])return
 apply(rows.map(p=>{
 if(!ids.has(p.mark)||p[7]===active)return p
 let q=Object.assign(p.slice(),p,{stage:0});q[7]=active;return q
 }))
 },true)
 let active=''
 function choose(key){
 active=key
 message.textContent=key+' · '+profiles[key][4]+' kg/m'
 replace.disabled=!hosts.length
 }
 function draw(){
 grid?.remove()
 list=Object.entries(profiles).filter(([name])=>name.toLowerCase().includes(search.value.trim().toLowerCase())).map(([name,dims])=>[name,...dims.map(n=>+n.toFixed(4))])
 grid=table([...header,''],list.map(row=>{
 const cell=document.createElement('span');btn(cell,t('اختيار','Select','בחירה'),()=>choose(row[0]));return [...row,cell]}))
 }
 function selectFamily(){
 values[1].disabled=+family.value===3;values[3].disabled=+family.value>=2
 }
 family.onchange=selectFamily;selectFamily()
 btn(bar,t('إضافة مقطع خاص','Add custom section','הוספת חתך מותאם'),()=>{
 const used=values.filter(i=>!i.disabled)
 const key=family.selectedOptions[0].text+' CUSTOM '+used.map(i=>i.valueAsNumber).join('x')
 if(used.some(i=>!i.reportValidity())||!registerSection(profiles,key)){message.textContent=t('راجع الأبعاد والسماكات','Check dimensions and thicknesses','בדקו מידות ועוביים');return}
 search.value=key;choose(key);draw()
 })
 search.oninput=draw
 btn(catalogBar,'CSV',()=>csv([header,...list]))
 note(t('اختر المقطع من الجدول ثم حدد العناصر. يحفظ المشروع المقاطع الخاصة المستخدمة فقط. راجع الوصلات بعد الاستبدال.','Choose a section and members. Only used custom sections persist in the model. Review connections after changing sections.','בחרו חתך ורכיבים. רק חתכים מותאמים בשימוש נשמרים במודל. בדקו חיבורים לאחר החלפה.'))
 replace.disabled=true;draw()
 }
 function connections(batchEnds){
 note(t('إضافة وصلة طرفية مرتبطة بأطراف العناصر. تطبق هندسة المثال أو نسخة من وصلة موجودة. راجع المقاسات والتداخلات قبل التنفيذ.','Attach end plates at selected ends using sample geometry or an existing connection. Check dimensions and clashes before use.','הצמדת פלטות קצה מדוגמה או מחיבור קיים. בדקו מידות והתנגשויות לפני ביצוע.'),'warn')
 const hosts=rows.filter(p=>p[0]<3),samples=rows.filter(p=>p[0]===7)
 const bar=line(body),sample=pick(bar,[t('مثال','Example','דוגמה'),...samples.map(p=>'P'+p.mark+' · '+dim(p))]),end=pick(bar,['+','−','±'])
 end.id='jointEnd'
 const inputs=el('details',body)
 el('summary',inputs,t('تخصيص الوصلة بالملليمتر','Customize joint in mm','התאמת החיבור במ״מ')).style='padding:10px;cursor:pointer'
 const fields=el('div',inputs,'','fields')
 const dims=[t('عرض الصفيحة','Plate width','רוחב פלטה'),t('ارتفاعها','Height','גובה'),t('السمك','Thickness','עובי'),'×',t('صفوف البراغي','Bolt rows','שורות ברגים'),'ΔX','ΔY','Ø',t('طول البرغي','Bolt length','אורך בורג'),t('طول اللحام','Weld length','אורך ריתוך'),t('مقاس اللحام','Weld size','מידת ריתוך')]
 const defaultJoint=[0,0,0,400,450,16,2,2,300,320,20,70,200,8,0]
 const presets=pick(inputs,[t('أمثلة وصلات طرفية','End plate examples','דוגמאות פלטות קצה'),'EP 2 × 2','EP 2 × 3','EP 2 × 4','EP 2 × 6',t('لوح قاعدة · 4 × M20','Base plate · 4 × M20','פלטת בסיס · 4 × M20'),t('لوح قاعدة · 4 × M24','Base plate · 4 × M24','פלטת בסיס · 4 × M24'),t('لوح قاعدة · 6 × M24','Base plate · 6 × M24','פלטת בסיס · 6 × M24'),t('لوح قاعدة · 4 × M30','Base plate · 4 × M30','פלטת בסיס · 4 × M30')])
 // Column base plates: end plate at the start (bottom) of columns, long anchor rods into the footing.
 const basePlates=[[350,350,20,2,2,250,250,20,400,200,6],[400,400,25,2,2,300,300,24,500,250,8],[450,600,30,2,3,350,250,24,500,300,10],[500,500,35,2,2,380,380,30,650,350,12]]
 presets.onchange=()=>{
 if(!+presets.value)return
 if(+presets.value>4){
  sample.value=0;end.value='1'
  basePlates[+presets.value-5].forEach((v,i)=>{if(params[i])params[i].value=v})
  hosts.forEach((p,i)=>list.options[i].selected=p[0]===0)
  return
 }
 sample.value=0;const n=[0,2,3,4,6][+presets.value]
 const config=[300,100+90*(n-1),16,2,n,200,90,20,70,Math.min(200,70+90*(n-1)),8]
 params.forEach((e,i)=>{if(e)e.value=config[i]})
 }
 const params=dims.map((label,i)=>i===3?null:field(fields,label,defaultJoint[3+i],1,i===4?6:5000,i===4?1:'any'))
 sample.onchange=()=>{
 const v=samples[+sample.value-1]?.[8]||defaultJoint
 params.forEach((e,i)=>{if(e)e.value=v[3+i]})
 }
 const fit=el('label',inputs,t('توسيع الصفيحة لتغطية عرض وارتفاع المقطع فقط','Expand plate to cover section extents only','הרחבת פלטה לכיסוי מידות החתך בלבד'))
 const expand=el('input',fit);expand.type='checkbox'
 const list=el('select',body);list.multiple=true;list.size=7
 hosts.forEach(p=>list.add(new Option('P'+p.mark+' · '+name(p)+' · '+(p[7]||dim(p))+' · '+group(p),p.mark)))
 if(batchEnds){
  const ids=new Set(batchEnds.map(r=>r[1]))
  for(const option of list.options)option.selected=ids.has('P'+option.value)
  end.add(new Option(t('أطراف المراجعة فقط','Reviewed ends only','רק קצוות מהרשימה'),'3'))
  end.value='3'
 }
 const line2=line(body)
 btn(line2,t('كل الكمرات','All beams','כל הקורות'),()=>hosts.forEach((p,i)=>list.options[i].selected=p[0]!==0))
 btn(line2,t('كل الأعمدة','All columns','כל העמודים'),()=>hosts.forEach((p,i)=>list.options[i].selected=p[0]===0))
 const result=note('','result')
 note(t('معاينة مسطّحة. العناصر الرمادية والنصوص لا تتحول إلى كمرات. الحد 32 MB. راجع مقياس الرسم والطبقات وعدد المحاور قبل الإضافة.','2D preview. Gray entities and text are excluded from beam conversion. Limit 32 MB. Review scale, layers and line count before adding.','תצוגה דו ממדית. פריטים אפורים וטקסט לא יומרו לקורות. עד 32 MB. בדקו קנה מידה, שכבות וכמות.'))
 const preview=el('div',body)
 function reset(){preview.replaceChildren();result.textContent=''}
 for(const node of [inputs,bar,list]){node.addEventListener('input',reset);node.addEventListener('change',reset)}
 line2.addEventListener('click',e=>{if(e.target.tagName==='BUTTON'&&e.target!==run)reset()})
 const run=btn(line2,t('معاينة وفحص','Preview & check','תצוגה ובדיקה'),()=>{
 reset()
 if(params.some(e=>e&&!e.checkValidity())){inputs.open=true;params.find(e=>e&&!e.checkValidity()).reportValidity();return}
 const template=samples[+sample.value-1],out=rows.slice(),skipped=[]
 const occupied=new Set(rows.filter(q=>q.host&&[4,7].includes(q[0])).map(q=>q.host+':'+q.end))
 const allowed=new Set(batchEnds?.map(r=>r[1]+r[2]))
 for(const opt of list.selectedOptions){
 const p=hosts[opt.index]
 for(let sign of [[1],[-1],[1,-1],[1,-1]][+end.value]){
 if(end.value==='3'&&!allowed.has('P'+p.mark+(sign<0?'−':'+')))continue
 const reasons=[]
 if(occupied.has(p.mark+':'+sign))reasons.push(t('طرف مشغول','Occupied end','קצה תפוס'))
 if(p.miter?.[sign===-1?0:1]||p.miter?.[sign===-1?2:3])reasons.push(t('قص مائل','Angled cut','חיתוך משופע'))
 if(reasons.length){skipped.push(['P'+p.mark,sign>0?'＋':'−',group(p),reasons.join(' / ')]);continue}
 let a=defaultJoint.slice()
 params.forEach((e,i)=>{if(e)a[3+i]=e.valueAsNumber})
 if(expand.checked){
 const [b,h]=[[p[4],p[6]],[p[6],p[5]],[p[4],p[5]]][p[0]]
 a[3]=Math.max(a[3],mm(b));a[4]=Math.max(a[4],mm(h))
 }
 jointCoords(7,a,p,sign)
 out.push(Object.assign(jointRow(7,a),{host:p.mark,end:sign,group:p.group,grade:template?.grade,finish:template?.finish,holes:template?.holes||[],pitch:p.pitch||0,angle:p.angle||0}))
 }}
 if(skipped.length){
 const labels=['Host','End','Assembly',t('سبب الاستبعاد','Reason skipped','סיבת דילוג')]
 const details=el('details',preview)
 details.open=out.length===rows.length
 el('summary',details,t('أطراف مستبعدة','Skipped ends','קצוות שדולגו')+' · '+skipped.length)
 details.append(table(labels,skipped))
 btn(details,'CSV',()=>csv([labels,...skipped]))
 }
 if(out.length===rows.length){result.textContent=t('اختر أطرافًا غير مشغولة','Select free ends','בחרו קצוות פנויים');return}
 if(!valid(out)){result.textContent=t('راجع الأبعاد وعدد الوصلات (حتى 10000 تفصيلة ربط)','Check dimensions and the 10000 detail limit','בדקו מידות ומגבלת 10000 פרטים');return}
 const n=rows.length,added=out.slice(n),hits=added.map(()=>[])
 const id=i=>i<n?'P'+out[i].mark:'J'+(i-n+1)
 const pairs=clashes(out,n)
 const limited=pairs.length>5000
 el('p',preview,t('J رقم مؤقت. يفحص كل جزء من الوصلة ويستثني العنصر الحامل لها. الأبعاد بالملليمتر.','J is temporary. Checks each component except against its own host. Dimensions in mm.','J הוא מספר זמני. בדיקת כל חלק ללא הרכיב הנושא של החיבור. מידות במ״מ.'),'warn')
 const header=['J','Host','End','Assembly','Plate mm','Bolts','Weld mm','X / Y / Z mm','Clash']
 const data=added.map((q,i)=>{
 const [x,y,z,w,h,d,c,r,,,diam,len,b,f]=q[8]
 return [id(i+n),'P'+q.host,q.end>0?'＋':'−',group(q),[w,h,d].join(' × '),c*r+' × M'+diam+' × '+len,b+' × '+f,[x,y,z].map(mm).join(' / '),hits[i].join(' ')||(limited?'?':'—')]
 })
 const actions=line(preview)
 const checks=added.map((_,i)=>{
 const box=document.createElement('input')
 box.type='checkbox';box.checked=true;box.style.width='20px';box.style.height='20px'
 box.setAttribute('aria-label',id(n+i));box.onchange=update
 return box
 })
 const grid=table([t('اختيار','Select','בחירה'),...header],data.map((r,i)=>[checks[i],...r]))
 preview.append(grid)
 const tr=grid.querySelector('table').rows
 function toggle(value){checks.forEach(box=>box.checked=value);update()}
 btn(actions,t('تحديد الكل','Select all','בחירת הכל'),()=>toggle(true))
 btn(actions,t('إلغاء التحديد','Clear selection','ביטול בחירה'),()=>toggle(false))
 const commands=line(actions)
 function update(){
 const active=i=>i<n||checks[i-n].checked
 const selected=added.filter((_,i)=>active(n+i))
 hits.forEach(list=>list.length=0)
 let count=0
 for(const [i,j] of pairs){
 if(!active(i)||!active(j))continue
 count++
 if(i>=n)hits[i-n].push(id(j))
 if(j>=n)hits[j-n].push(id(i))
 }
 const clean=added.filter((_,i)=>active(n+i)&&!hits[i].length)
 const bolts=selected.reduce((s,q)=>s+q[8][6]*q[8][7],0)
 result.textContent=t('الوصلات المحددة','Selected joints','חיבורים שנבחרו')+' · '+selected.length+' / '+added.length+'   |   '+t('البراغي','Bolts','ברגים')+' · '+bolts+'   |   '+t('تداخلات محتملة','Possible clashes','התנגשויות אפשריות')+' · '+(limited?'≥ ':'')+count
 data.forEach((row,i)=>{
 const cell=tr[i+1].lastChild
 tr[i+1].style.opacity=checks[i].checked?'1':'.55'
 cell.textContent=row[row.length-1]=!checks[i].checked?'×':hits[i].join(' ')||(limited?'?':'—')
 cell.style.color=hits[i].length?'#da6126':''
 })
 commands.replaceChildren()
 if(limited){el('p',commands,t('قلّل عدد العناصر الحاملة وأعد الفحص','Select fewer hosts and check again','בחרו פחות רכיבים ובדקו שוב'));return}
 if(!selected.length)return
 btn(commands,'CSV',()=>csv([header,...data.filter((_,i)=>active(n+i))]))
 if(clean.length&&clean.length<selected.length)btn(commands,t('إضافة دون تداخل مرصود','Add unflagged only','הוספת חיבורים ללא התראה')+' ('+clean.length+')',()=>apply(rows.concat(clean)),true)
 btn(commands,count?t('إضافة المحدد مع التداخلات','Add selection including flagged','הוספת הבחירה כולל התראות'):t('إضافة الوصلات','Attach connections','הוספת חיבורים'),()=>apply(rows.concat(selected)),!count)
 }
 update()
 },true)
 }
 const registerName=t('سجل الرسومات','Drawing register','רישום שרטוטים')
 async function registry(){
 const source=rows,refs=ref,records=source.records||[]
 note(t('يسجل كل إصدار حالة النموذج وقت المراجعة. فتح الرسم يعرض النموذج الحالي، وليس صورة مؤرشفة. احفظ PDF للرجوع إلى الرسم القديم.','Each revision tracks model state. Opening shows current geometry. Keep PDFs for historical drawings.','הרישום עוקב אחר המודל. הפתיחה מציגה גאומטריה נוכחית. שמרו PDF לגרסאות קודמות.'))
 if(!records.length)return note(t('سجل إصدارًا من رسومات التجميع أولًا','Record a revision from Shop views first','שמרו גרסה משרטוטי המכלולים תחילה'))
 const targets=new Map(viewTargets(rows,ref).map(pair=>[pair[0].split(' ')[0],pair]))
 const checks=new Map(),latest=new Set(),data=[]
 const summary=note('…','result')
 let changed=0
 for(const d of [...records].reverse()){
 const key=recordKey(d),prior=latest.has(key),entry=targets.get(d.target)
 let status
 if(prior)status=t('سابق','Superseded','קודמת')
 else if(!entry){status=t('العنصر محذوف','Removed','נמחק');changed++}
 else{
 if(!checks.has(d.target))checks.set(d.target,await fingerprint(entry,refs))
 const stale=checks.get(d.target)!==d.hash
 if(stale)changed++
 status=stale?t('يحتاج تحديثًا','Update needed','נדרש עדכון'):t('مطابق للنموذج','Current','עדכני')
 }
 latest.add(key)
 data.push([d.target,d.mode?' XYZ'[d.mode]+' = '+d.plane+' m':'3D / 3', 'R'+d.rev,new Date(d.when).toLocaleString(),status])
 }
 if(!summary.isConnected)return
 summary.textContent=t('تحتاج مراجعة','Review needed','דורש בדיקה')+' '+changed+' / '+latest.size
 const head=['ID',t('المسقط','View','מבט'),'Rev',t('التاريخ','Date','תאריך'),t('الحالة','Status','מצב')]
 const bar=line(body)
 btn(bar,'CSV',()=>csv([head,...data]));btn(bar,print,()=>window.print())
 table([...head,''],data.map((r,i)=>{
 const d=records[records.length-1-i],wrap=document.createElement('span')
 if(targets.has(d.target))btn(wrap,t('عرض الحالي','View current','צפייה בנוכחי'),()=>{open('shop');const [sel,cut]=body.querySelectorAll('select')
 sel.selectedIndex=[...targets.keys()].indexOf(d.target);cut.value=d.mode;body.querySelector('input').value=d.plane;cut.onchange()})
 return [...r,wrap]
 }))
 }
 function shop(queue){
 const targets=viewTargets(rows,ref)
 if(!targets.length)return note('—')
 const bar=line(body),sel=pick(bar,targets.map(([v])=>v)),cut=pick(bar,[t('ثلاثة مساقط','Three views','שלושה מבטים'),'X =','Y =','Z ='])
 const at=field(bar,'m',0,-500,500)
 const canvas=el('canvas',body);canvas.width=2200;canvas.height=1440
 const ctx=canvas.getContext('2d')
 const scope=line(body)
 const repeat=el('input',el('label',scope,t('ضم التجميعات المطابقة G','Include matching G assemblies','כלול מכלולים תואמים G')))
 repeat.type='checkbox'
 const summary=note('','result'),billRoot=el('div',body)
 let bill=[]
 btn(scope,t('كشف الكميات CSV','Bill of materials CSV','כתב כמויות CSV'),()=>csv(bill.map((r,i)=>[i?targets[sel.value][0]:'Drawing',...r])))
 function quantitiesForDrawing(){
 const [title,parts]=targets[sel.value]
 const g=title.startsWith('A')?ref.assemblies.get(parts[0].group):null
 const matching=g?[...ref.groups].filter(([i])=>ref.assemblies.get(i)===g).map(([,list])=>list):[parts]
 repeat.parentNode.hidden=matching.length<2
 const sets=repeat.checked&&matching.length>1?matching:[parts]
 const items=new Map()
 for(const set of sets)for(const p of set){
 const key=ref.byMark.get(p.mark)
 if(!items.has(key))items.set(key,[])
 items.get(key).push(p)
 }
 const header=['F',t('النوع','Type','סוג'),'mm',t('لكل رسم','Per drawing','לשרטוט'),t('الكمية','Qty','כמות'),'Grade','Finish',t('البراغي','Bolts','ברגים'),'Ø × L mm',t('ثقوب الصفائح','Plate holes','קדחי פלטה'),t('طول اللحام مم','Weld length mm','אורך ריתוך מ״מ'),t('مقاس اللحام','Weld size','מידת ריתוך'),'A / P','Host / End']
 let total=0,bolts=0,holes=0,weld=0
 bill=[header]
 for(const [key,list] of items){
 const p=list[0],k=p[0],a=p[8],qty=list.length
 const count=[5,7].includes(k)?qty*a[6]*a[7]:0
 const length=[6,7].includes(k)?qty*a[12]:0
 const drilled=[4,7].includes(k)?qty*((p.holes||[]).length+fixtures(p).length):0
 total+=qty;bolts+=count;holes+=drilled;weld+=length
 bill.push([key,p[7]||name(p),dim(p),qty/sets.length,qty,p.grade||'—',p.finish||'—',count,count?a[10]+' × '+a[11]:'—',drilled,+length.toFixed(4),length?a[13]:'—',list.map(v=>group(v)+'/P'+v.mark).join(' '),list.map(v=>v.host?'P'+v.host+(v.end===-1?'(−)':'(+)'):'—').join(' ')])
 }
 summary.textContent=[title+' × '+sets.length,t('عناصر','Items','רכיבים')+' '+total,'F '+items.size,t('براغي','Bolts','ברגים')+' '+bolts,t('ثقوب','Holes','קדחים')+' '+holes,t('لحام','Weld','ריתוך')+' '+ +weld.toFixed(4)+' mm'].join('   ·   ')
 billRoot.replaceChildren(table(header,bill.slice(1)))
 }
 repeat.onchange=quantitiesForDrawing
 note(t('الكشف يشمل كامل العناصر حتى عند عرض مقطع. عدّ البراغي والثقوب واللحام يخص الصفائح والوصلات الطرفية والمجموعات المنفصلة فقط، دون القواعد.','Quantities cover whole items even in section view. Bolt, hole and weld counts cover plates, end joints and standalone details only, excluding bases.','הכמויות מתייחסות לפריטים שלמים גם בחתך. ספירת ברגים, קדחים וריתוכים לפלטות, חיבורי קצה ופרטים נפרדים בלבד, ללא בסיסים.'))
 const status=note(''),tableRoot=el('div',body)
 let data=[],cad=[],renderIndex=0,stampReady
 function render(){
 quantitiesForDrawing()
 const current=++renderIndex
 at.disabled=!+cut.value
 const [title,parts]=targets[sel.value],ids=new Set(parts.map(p=>p.mark)),g=scene()
 g.updateMatrixWorld(true)
 const partsByMesh=new Map(g.children.map((m,i)=>[m,rows[i]]))
 const meshes=g.children.filter((m,i)=>ids.has(rows[i].mark)),box=new T.Box3()
 meshes.forEach(m=>box.expandByObject(m))
 const max=box.max.toArray(),min=box.min.toArray()
 ctx.direction='ltr';ctx.textAlign='left';ctx.fillStyle='white';ctx.fillRect(0,0,2200,1440);ctx.lineWidth=2
 function label(x,y,v,size=28){ctx.fillStyle='#15364e';ctx.font='600 '+size+'px Arial';ctx.fillText(v,x,y,1950)}
 label(65,65,'MADAR   /   '+title+'    ·    mm     /     '+parts.length+' pcs',36)
 cad=[]
 const k=+cut.value-1
 const selectedKey=recordKey({target:title.split(' ')[0],mode:k+1,plane:k<0?0:+at.value})
 const record=(rows.records||[]).filter(r=>recordKey(r)===selectedKey).at(-1)
 stampReady=record&&fingerprint(targets[sel.value],ref).then(hash=>{
 if(current!==renderIndex)return
 const stale=hash!==record.hash
 ctx.fillStyle=stale?'#ae3618':'#007267'
 ctx.font='bold 32px Arial';ctx.textAlign='right'
 ctx.fillText('R'+record.rev+' · '+(stale?t('يحتاج تحديثًا','Update needed','נדרש עדכון'):record.when.slice(0,10)),2110,65,660)
 })
 let views=k<0?[[0,1],[0,2],[2,1]]:[[[2,1],[0,2],[0,1]][k]]
 views.forEach(([u,v],index)=>{
 const w=max[u]-min[u],h=max[v]-min[v],ox=k>=0?150:100+(index%2)*1070,oy=k>=0?180:170+Math.floor(index/2)*655,scale=Math.min((k>=0?1820:815)/w,(k>=0?1080:445)/h)
 label(ox,oy-33,'XYZ'[u]+' / '+'XYZ'[v]+(k<0?'    '+mm(w)+' × '+mm(h):'    ·    '+'XYZ'[k]+' = '+at.value+' m'))
 ctx.strokeStyle='#144b59';ctx.beginPath()
 const extents=[];let bounds
 function segment(a,b,type){
 const x=a[u]-min[u],y=a[v]-min[v],X=b[u]-min[u],Y=b[v]-min[v]
 if(Math.hypot(X-x,Y-y)<1e-8)return
 bounds[0]=Math.min(bounds[0],ox+x*scale,ox+X*scale);bounds[2]=Math.max(bounds[2],ox+x*scale,ox+X*scale)
 bounds[1]=Math.min(bounds[1],oy+(h-y)*scale,oy+(h-Y)*scale);bounds[3]=Math.max(bounds[3],oy+(h-y)*scale,oy+(h-Y)*scale)
 ctx.moveTo(ox+x*scale,oy+(h-y)*scale);ctx.lineTo(ox+X*scale,oy+(h-Y)*scale)
 cad.push([type,mm(x+index*(Math.max(...max.map((e,i)=>e-min[i]))+1)),mm(y),mm(X+index*(Math.max(...max.map((e,i)=>e-min[i]))+1)),mm(Y)])
 }
 for(let m of meshes){
 bounds=[Infinity,Infinity,-Infinity,-Infinity,partsByMesh.get(m)]
 const temp=k<0&&!m.children.some(o=>o.isLineSegments)
 const geom=k>=0?m.geometry:temp?new T.EdgesGeometry(m.geometry,28):m.children.find(o=>o.isLineSegments).geometry
 if(!geom)continue
 const pos=geom.attributes.position,idx=geom.index
 const pt=i=>new T.Vector3().fromBufferAttribute(pos,idx?idx.getX(i):i).applyMatrix4(m.matrixWorld).toArray()
 for(let i=0;i<(idx?.count||pos.count);i+=k>=0?3:2){
 if(k<0){segment(pt(i),pt(i+1),m.userData.k);continue}
 const tri=[pt(i),pt(i+1),pt(i+2)],hits=[]
 for(let j=0;j<3;j++){
 const a=tri[j],b=tri[(j+1)%3],d=at.valueAsNumber
 if((a[k]<d)!==(b[k]<d))hits.push(a.map((z,l)=>z+(b[l]-z)*(d-a[k])/(b[k]-a[k])))
 }
 if(hits.length===2)segment(...hits,m.userData.k)
 }if(temp)geom.dispose();if(bounds[4]&&isFinite(bounds[0]))extents.push(bounds)}
 ctx.stroke()
 if(extents.length){
 const left=Math.min(...extents.map(r=>r[0])),right=Math.max(...extents.map(r=>r[2])),top=Math.min(...extents.map(r=>r[1])),bottom=Math.max(...extents.map(r=>r[3]))
 function dimension(x,y,length,rotate){
 ctx.save();ctx.translate(x,y);ctx.rotate(rotate)
 ctx.strokeStyle='#008579';ctx.lineWidth=2;ctx.beginPath()
 for(const pos of [0,length]){
 ctx.moveTo(pos,5);ctx.lineTo(pos,42);ctx.moveTo(pos-6,39);ctx.lineTo(pos+6,27)
 }
 ctx.moveTo(0,33);ctx.lineTo(length,33);ctx.stroke()
 ctx.fillStyle='#00665c';ctx.font='bold 23px Arial';ctx.textAlign='center'
 ctx.fillText(String(mm(length/scale)),length/2,66,175);ctx.restore()
 }
 dimension(left,bottom,right-left,0)
 dimension(left,top,bottom-top,Math.PI/2)
 if(k<0&&extents.length<=10){
 const sorted=extents.sort((a,b)=>a[1]+a[3]-b[1]-b[3])
 sorted.forEach(([l,a,r,b,p],i)=>{
 const x=ox+870,y=oy+22+i*44
 ctx.save();ctx.strokeStyle='#b75e27';ctx.lineWidth=1.5;ctx.beginPath()
 ctx.moveTo((l+r)/2,(a+b)/2);ctx.lineTo(x-10,y-7);ctx.stroke()
 label(x,y,'P'+p.mark,21);ctx.restore()
 })
 }
 }

 })
 status.textContent=cad.length?t('مساقط خطية وأبعاد الغلاف الكلي. اختر مستوى داخليًا للمقطع. للمراجعة فقط.','Wire views with overall extents. Cut through the interior. Review only.','מבטי קווים ומידות מעטפת. בחרו חתך פנימי. לבדיקה בלבד.'):t('المستوى لا يقطع النموذج','No section at this plane','אין חיתוך במישור זה')
 label(60,1410,status.textContent,23)
 data=[['ID','F','A',t('النوع','Type','סוג'),'mm','Grade','Finish'],...parts.map(p=>['P'+p.mark,ref.byMark.get(p.mark),group(p),p[7]||name(p),dim(p),p.grade||'—',p.finish||'—'])]
 tableRoot.replaceChildren(table(data[0],data.slice(1)))
 }
 const stamp=btn(bar,t('تسجيل إصدار','Record revision','רישום גרסה'),async()=>{
 render()
 if(!cad.length||!at.reportValidity()||get()!==rows)return
 stamp.disabled=true
 const entry=targets[sel.value],original=rows
 const d={target:entry[0].split(' ')[0],mode:+cut.value,plane:+cut.value?+at.value:0,when:new Date().toISOString()}
 try{
 d.hash=await fingerprint(entry,ref)
 if(!stamp.isConnected||rows!==original||get()!==original)return
 const history=original.records||[]
 if(history.length>=1000){status.textContent=t('وصل السجل إلى 1000 إصدار','Register limit of 1000 reached','מגבלת 1000 גרסאות');return}
 const prior=history.filter(x=>recordKey(x)===recordKey(d)).at(-1)
 if(prior?.hash===d.hash){status.textContent=t('مسجل بالفعل','Already recorded','כבר רשום')+' · R'+prior.rev;return}
 d.rev=(prior?.rev||0)+1
 const model=original.slice();model.records=[...history,d]
 build(model);refresh();home();render()
 status.textContent='✓ '+d.target+' · R'+d.rev+' · '+registerName
 }catch{status.textContent=t('تعذر التسجيل','Unable to record','הרישום נכשל')}
 finally{stamp.disabled=false}
 },true)
 sel.onchange=()=>{repeat.checked=false;render()}
 cut.onchange=at.onchange=render
 if(queue?.length){
  const nav=line(body);bar.after(nav)
  const before=btn(nav,'←',()=>jump(pos-1)),caption=el('strong',nav),after=btn(nav,'→',()=>jump(pos+1))
  let pos=0
  function jump(i){
   const {index,mode,plane,id}=queue[i];pos=i
   before.disabled=i===0;after.disabled=i===queue.length-1
   caption.textContent=id+' · '+(i+1)+' / '+queue.length
   sel.value=index;cut.value=mode;at.value=plane;sel.onchange()
  }
  sel.addEventListener('change',()=>nav.hidden=true)
  jump(0)
 }
 const batch=line(body),sets=[],info=el('span',batch)
 let pages=1
 targets.slice(0,ref.groups.size).forEach(([title,parts],index)=>{
 const size=1+Math.ceil(parts.length/19)
 if(!sets.length||pages+size>40){sets.push([]);pages=1}
 sets.at(-1).push({title,index,qty:parts.length,start:pages+1,end:pages+size})
 pages+=size
 })
 const range=pick(batch,sets.map(list=>list[0].title.split(' ')[0]+' – '+list.at(-1).title.split(' ')[0]+' · '+list.at(-1).end+' pp.'))
 if(sets.length<2)range.style.display='none'
 const progress=el('span',batch)
 let stopped=false
 btn(batch,t('حزمة PDF','Batch PDF','חבילת PDF'),()=>publishSheets('pdf'))
 btn(batch,'DXF · ZIP',()=>publishSheets('zip'))
 const cancel=btn(batch,t('إلغاء التصدير','Cancel export','ביטול ייצוא'),()=>{stopped=true})
 cancel.style.display='none'
 if(!sets.length)batch.style.display='none'
 else info.textContent=t('التجميعات · ثلاثة مساقط','Assemblies · three views','מכלולים · שלושה מבטים')
 btn(bar,'PDF',()=>publishSheets('single'))
 async function publishSheets(mode){
 if(mode==='single'&&!at.reportValidity())return
 const old=[sel.value,cut.value,repeat.checked],source=rows
 const jobs=mode==='single'?[{index:+sel.value}]:sets[+range.value]
 const locked=[...body.querySelectorAll('button,select,input')].filter(b=>b!==cancel&&!b.disabled)
 locked.forEach(b=>b.disabled=true)
 const alive=()=>!stopped&&bar.isConnected&&dlg.open&&get()===source
 stopped=false;cancel.style.display='inline-block';progress.textContent=''
 const sheet=document.createElement('canvas'),c=sheet.getContext('2d'),images=[],files=[]
 sheet.width=2200;sheet.height=1556
 const save=()=>new Promise((ok,fail)=>sheet.toBlob(b=>b?ok(images.push(b)):fail(),'image/jpeg',.94))
 try{
 if(mode!=='single'){cut.value='0';repeat.checked=false}
 if(mode==='pdf'){
 c.fillStyle='white';c.fillRect(0,0,2200,1556)
 c.fillStyle='#16364c';c.fillRect(60,60,2080,130);c.fillStyle='white';c.font='bold 44px Arial'
 c.fillText('MADAR   /   '+t('فهرس رسومات التجميع','Assembly drawing index','מפתח שרטוטי מכלולים'),110,141)
 ;[[t('التجميعة','Assembly','מכלול'),t('عناصر','Items','רכיבים'),t('الرسم','Drawing','שרטוט'),t('كشف القطع','Parts list','רשימת רכיבים')],...jobs.map(j=>[j.title,j.qty,j.start,j.start===j.end-1?j.end:(j.start+1)+' – '+j.end])].forEach((r,i)=>{
 c.fillStyle=i===0?'#066d69':i%2?'#ebf4f5':'white';c.fillRect(60,220+i*60,2080,60)
 c.fillStyle=i?'#16364c':'white';c.font='bold 30px Arial';c.textAlign='center'
 r.forEach((s,k)=>c.fillText(s,[390,960,1440,1890][k],260+i*60,430))
 })
 c.fillText(t('للمراجعة فقط','For review only','לבדיקה בלבד'),1100,1500)
 await save()
 }
 for(const job of jobs){
 if(!alive())return
 sel.value=String(job.index)
 render()
 if(!cad.length)return
 const version=renderIndex,entries=targets[sel.value][1],title=targets[sel.value][0]
 progress.textContent=title
 await stampReady
 if(!alive()||version!==renderIndex)return
 if(mode==='zip'){
 files.push([title.split(' ')[0]+'.dxf',exportDXF(cad,[],true)])
 await new Promise(done=>setTimeout(done,0))
 continue
 }
 c.fillStyle='white';c.fillRect(0,0,2200,1556);c.drawImage(canvas,0,58)
 if(mode==='pdf'){c.fillStyle='#15364e';c.font='bold 25px Arial';c.textAlign='right';c.fillText((images.length+1)+' / '+jobs.at(-1).end,2120,1520)}
 await save()
 const cols=['P','F','A',t('النوع','Type','סוג'),'mm','Grade','Finish','Host','Ø × L','Qty','Weld mm']
 const widths=[160,155,155,310,390,180,180,160,150,80,180]
 for(let i=0;i<entries.length;i+=19){
 if(version!==renderIndex||!alive())return
 c.fillStyle='white';c.fillRect(0,0,2200,1556)
 c.fillStyle='#16364c';c.font='bold 40px Arial';c.textAlign='left'
 c.fillText('MADAR    /    '+title+'    ·    '+entries.length+' pcs     /     '+(2+i/19)+' — '+(1+Math.ceil(entries.length/19)),60,90)
 function row(values,j){
 c.fillStyle=!j?'#16364c':j%2?'#edf5f6':'white';c.fillRect(50,150+j*65,2100,65)
 c.font='600 26px Arial';c.textAlign='center';c.fillStyle=j?'#16364c':'white'
 let x=50
 values.forEach((v,h)=>{c.fillText(String(v),x+widths[h]/2,192+j*65,widths[h]-12);x+=widths[h]})
 }
 row(cols,0)
 entries.slice(i,i+19).forEach((p,j)=>{
 const a=p[8],bolt=[5,7].includes(p[0]),weld=[6,7].includes(p[0])
 row([...data[i+j+1],p.host?'P'+p.host+(p.end===-1?' −':' +'):'—',bolt?a[10]+' × '+a[11]:'—',bolt?a[6]*a[7]:'—',weld?a[12]+' × '+a[13]:'—'],j+1)
 })
 c.fillText(t('عناصر الرسم الواحد كاملة · للمراجعة فقط','Full single drawing inventory · Review only','רכיבי השרטוט היחיד במלואם · לבדיקה בלבד'),1100,1510)
 if(mode==='pdf'){c.fillStyle='#15364e';c.font='bold 25px Arial';c.textAlign='right';c.fillText((images.length+1)+' / '+jobs.at(-1).end,2120,1520)}
 await save()
 }
 }
 if(!alive())return
 if(mode==='zip'){
 files.push(['index.csv',['Drawing,Items,File',...jobs.map(j=>[j.title,j.qty,j.title.split(' ')[0]+'.dxf'].join(','))].join('\r\n')])
 download('zip',zip(files))
 }else download('pdf',pdf(images,2200,1556))
 progress.textContent='✓'
 }catch{progress.textContent=t('تعذر التصدير','Export failed','הייצוא נכשל')}
 finally{
 if(stopped)progress.textContent=''
 cancel.style.display='none';locked.forEach(b=>b.disabled=false)
 if(bar.isConnected&&source===rows){sel.value=old[0];cut.value=old[1];repeat.checked=old[2];render()}
 }
 }
 if(location.protocol!=='file:')btn(bar,'DWG',async e=>{
 const b=e.currentTarget;render()
 if(!cad.length)return
 b.disabled=true
 try{
 if(cad.length>75000)throw Error()
 const result=await convertDwg(cad)
 download('dwg',result.bytes)
 status.textContent=t('مساقط خطية ثنائية الأبعاد بالملليمتر دون النصوص أو الطبقات.','2D lines in mm, without text or layers.','קווים דו ממדיים במ״מ ללא טקסט ושכבות.')
 }catch{status.textContent=t('تعذر تصدير DWG. جرّب رسمًا أصغر.','DWG failed. Try a smaller drawing.','ייצוא DWG נכשל. נסו שרטוט קטן יותר.')}
 finally{b.disabled=false}
 })
 btn(bar,'DXF',()=>{render();if(cad.length)exportDXF(cad)})
 btn(bar,'CSV',()=>csv(data));btn(bar,print,()=>window.print());render()
 }
 function analysis(){beamUI({rows,profiles,body,t,el,btn,line,field,pick,note,table,csv,name})}
 function offer(){
 const budget=cleanBudget(rows.budget),entries=quantities(rows,totals)
 if(rows.shell){
  const {net,volume,mass}=surface(rows.shell)
  note('S1 · '+net.toFixed(3)+' m² · '+volume.toFixed(6)+' m³'+(rows.shell.density&&volume?' · '+mass.toFixed(2)+' kg':''))
 }
 const form=el('form',body,'','fields'),client=el('input',form)
 client.placeholder=t('اسم العميل','Client','לקוח')
 const unit=pick(form,['ILS','USD','EUR','GBP','AED','SAR','JOD']);unit.options[0].selected=true
 for(const op of unit.options)if(op.text===budget.currency)op.selected=true
 const hours=field(form,t('ساعات العمل','Work hours','שעות עבודה'),0),rate=field(form,t('أجر الساعة','Hourly wage','שכר לשעה'),0),other=field(form,t('تكاليف أخرى','Other expenses','הוצאות נוספות'),0),markup=field(form,t('ربح على التكلفة %','Markup %','תוספת %'),0),vat=field(form,t('ضريبة %','Tax %','מס %'),0,0,100)
 const title=note('','result'),area=el('div',body)
 const inputs=entries.map(e=>{let input=document.createElement('input');Object.assign(input,{type:'number',step:'any',min:0,required:true,value:budget.costs[e.k]??''});return input})
 const headings=[t('البند','Item','פריט'),t('الكمية','Quantity','כמות'),t('سعر الوحدة','Unit rate','מחיר יחידה'),t('المجموع','Amount','סכום')]
 const tr=entries.map((e,i)=>[e.name,+e.q.toFixed(5)+' '+e.unit,inputs[i],document.createElement('span')])
 area.append(table(headings,tr))
 const footer=el('div',body),bar=line(body)
 const priceList=t('عرض سعر تقديري','Estimated quotation','הצעת מחיר משוערת')
 let doc
 const save=btn(bar,'CSV',()=>csv(doc)),printButton=btn(bar,print,()=>window.print())
 function recalc(){
 let sum=0,missing=0
 const currency=unit.selectedOptions[0].text
 const lines=entries.map((e,i)=>{
 let valid=inputs[i].checkValidity(),amt=valid?Math.round(inputs[i].valueAsNumber*e.q*100)/100:0
 if(!valid)missing++
 sum+=amt;tr[i][3].textContent=valid?amt.toFixed(2):'—'
 return [e.name,tr[i][1],inputs[i].value,tr[i][3].textContent]})
 title.textContent=[priceList,client.value,currency,new Date().toLocaleDateString()].join(' · ')
 footer.replaceChildren()
 save.disabled=printButton.disabled=missing>0||!form.checkValidity()||!entries.length
 if(save.disabled){el('p',footer,t('أكمل البنود والأسعار','Complete items and prices','השלימו פריטים ומחירים')+' · '+missing,'warn');return}
 const labor=+hours.value*+rate.value,cost=sum+labor+Number(other.value),profit=cost*markup.value/100,tax=(profit+cost)*vat.value/100
 const amounts=[[t('مواد','Materials','חומרים'),sum],[t('عمل','Labor','עבודה')+' '+hours.value+' × '+rate.value,labor],[t('أخرى','Other','אחר'),+other.value],[t('ربح','Markup','תוספת')+' '+markup.value+'%',profit],[t('ضريبة','Tax','מס')+' '+vat.value+'%',tax],[t('الإجمالي','Total','סה״כ'),cost+profit+tax]]
 el('p',footer,amounts.map(([s,v])=>s+' '+v.toFixed(2)).join(' · ')+' '+currency,'result')
 doc=[[priceList,client.value,currency],headings,...lines,...amounts.map(([s,v])=>[s,'','',v.toFixed(2)])]
 }
 form.oninput=area.oninput=recalc;form.onsubmit=e=>e.preventDefault();recalc()
 note(t('كميات هندسية قبل الهدر. الأسعار مؤقتة دون تحويل عملة. يشمل التقرير هامش الربح.','Geometric quantities before waste. Temporary rates, no conversion. Report includes markup.','כמויות לפני פחת. מחירים זמניים ללא המרה. הדוח כולל תוספת רווח.'))
 }
 async function localAI(prompt){
 const api=globalThis.LanguageModel
 if(!api||await api.availability()!=='available')throw Error()
 const session=await api.create()
 try{return (await session.prompt(prompt)).trim()}finally{session.destroy()}
 }
 const unavailable=t('لم يتوفر نموذج محلي مناسب أو تعذر فهم الطلب. استخدم الصيغة الموضحة.','No suitable local model or unsupported request. Use the examples.','אין מודל מקומי מתאים או שהבקשה לא הובנה. השתמשו בדוגמאות.')
 function commands(){
 note(t('اكتب النوع ثم القياسات بالمتر بالترتيب الموضّح. هذه أوامر محلية محددة.','Enter a type and measurements in metres in the order shown. Local command patterns.','הקלידו סוג ומידות במטרים בסדר המוצג. פקודות מקומיות מוגדרות.'))
 const hints=[['هنجر','hangar','האנגר','12 24 5 2 4','W L H rise bays'],['جمالون','truss','אגד','12 2 8','W rise n'],['سلم','stairs','מדרגות','1.4 5 3 16','W L H n'],['درابزين','rail','מעקה','6 1 6','L H n']]
 const input=el('input',body)
 const ex=line(body)
 for(let h of hints)btn(ex,t(...h)+' '+h[4],()=>{input.value=t(...h)+' '+h[3];preview()})
 const fields=el('div',body,'','fields')
 const aiResult=note('')
 btn(ex,t('تفسير الوصف بالذكاء المحلي','Parse with local AI','פענוח בעזרת מודל מקומי'),async e=>{
 const b=e.currentTarget;b.disabled=true;const original=input.value;aiResult.textContent='…'
 try{
 const answer=await localAI('Extract exactly one design command from the user message. Output one plain line in one of these formats: hangar WIDTH LENGTH HEIGHT RISE BAYCOUNT, truss WIDTH RISE DIVISIONS, stairs WIDTH LENGTH HEIGHT STEPS, rail LENGTH HEIGHT DIVISIONS. Use metres, decimal dots, numbers only after the command. If a number is unspecified or unclear output UNKNOWN. User message: '+original.slice(0,600))
 if(!/^(hangar|truss|stairs|rail)( +[0-9]+(?:\.[0-9]+)?){3,5}$/.test(answer))throw Error()
 if(input.value!==original)return
 input.value=answer;preview();aiResult.textContent=original+' · '+t('راجع القيم قبل الإضافة','Verify parsed values before adding','בדקו ערכים לפני הוספה')
 }catch{aiResult.textContent=unavailable}finally{b.disabled=false}
 })
 const xyz=['X','Y','Z'].map(s=>field(fields,s,0,-500,500))
 const pr=pick(body,[t('مستطيل','Rectangular','מלבני'),...Object.keys(profiles)])
 const msg=note('','result')
 const add=btn(body,t('إضافة للتصميم','Add to design','הוספה לתכנון'),()=>{const a=preview();if(a)apply(a)},true)
 function preview(){
 const raw=input.value.toLowerCase().replace(/[٠-٩]/g,s=>String(s.charCodeAt(0)-1632)).replace(/٫/g,'.')
 const k=hints.findIndex(h=>h.slice(0,3).some(s=>raw.includes(s)))
 const ns=(raw.match(/-?\d+(?:\.\d+)?/g)||[]).map(Number)
 const fail=()=>{msg.textContent=t('راجع النوع والأبعاد وعدد التقسيمات','Check type, dimensions and divisions','בדקו סוג מידות וחלוקות');add.disabled=true}
 if(k<0||ns.length!==(k===0?5:k===2?4:3)||!ns.every(v=>v>=.05&&v<=300)||xyz.some(e=>!e.checkValidity()))return fail()
 const [x,y,z]=xyz.map(e=>+e.value),[a,b,c,d,e]=ns
 const v=[{w:a,d:b,h:c,r:d,b:e,n:8},{w:a,r:b,n:c},{w:a,d:b,h:c,n:d,rail:1},{d:a,rail:b,n:c}][k]
 if(!Number.isInteger(v.n)||v.n<2||v.n>60||k===0&&(!Number.isInteger(e)||e>24)||k===1&&(c%2||c<4))return fail()
 const profile=k<2?Object.keys(profiles)[+pr.value-1]:null;pr.disabled=k>=2
 const items=generate([2,0,3,4][k],{...v,x,y,z},profile,profiles)
 if(k===0&&profile)for(let p of items)if(p[0]===0||p[0]===2)p.push(profile)
 const group=1+Math.max(0,...rows.map(p=>p.group))
 items.forEach(p=>p.group=group)
 const result=rows.concat(items)
 if(!valid(result))return fail()
 msg.textContent='A'+group+'   ·   '+items.length+' '+t('عنصر جديد','new elements','רכיבים חדשים')
 add.disabled=false;return result
 }
 input.oninput=fields.oninput=pr.onchange=preview;ex.firstChild.click()
 }
 function tracing(){
 note(t('اختر صورة مخطط علوي. حدد نقطتين لمسافة معروفة ثم انقر زوايا مسار الجدران بالترتيب. أول نقطة للمعايرة هي الأصل. لا تصحيح للمنظور.','Load a plan. Pick two points of known separation, then trace wall corners in order. First calibration point is the origin. No perspective correction.','בחרו תכנית. סמנו שתי נקודות במרחק ידוע ואז פינות קירות לפי הסדר. נקודת הכיול הראשונה היא הראשית. ללא תיקון פרספקטיבה.'))
 const file=el('input',body);file.type='file';file.accept='image/jpeg,image/png,image/webp'
 const fields=el('div',body,'','fields')
 const refLen=field(fields,t('معايرة','Reference','כיול')+' m',1,.001,500),height=field(fields,'H m',3,.01,500),width=field(fields,'t m',.2,.001,10)
 const cv=el('canvas',body),ctx=cv.getContext('2d'),pts=[]
 cv.hidden=true;cv.style.cursor='crosshair'
 const bar=line(body),out=note('','result')
 let img
 let detected=[]
 btn(bar,t('كشف الخطوط المستقيمة','Detect straight lines','זיהוי קווים ישרים'),()=>{
 if(!img||pts.length<2){out.textContent=t('حدد نقطتي المعايرة أولًا','Pick calibration points first','סמנו תחילה נקודות כיול');return}
 const W=cv.width,H=cv.height
 ctx.fillStyle='white';ctx.fillRect(0,0,W,H);ctx.drawImage(img,0,0,W,H)
 const pixels=ctx.getImageData(0,0,W,H).data
 detected=[]
 for(const vertical of [false,true]){
 let spans=[],limit=vertical?H:W,height=vertical?W:H
 for(let j=0;j<height;j++){
 let start=-1
 for(let i=0;i<=limit;i++){
 let k=4*(vertical?i*W+j:j*W+i)
 if(i<limit&&pixels[k]+pixels[k+1]+pixels[k+2]<330){if(start<0)start=i;continue}
 if(start>=0&&i-start>=Math.max(30,limit*.08)){
 let band=spans.findLast(q=>q.last===j-1&&Math.abs(q.a-start)<10&&Math.abs(q.b-i)<10)
 if(band)band.last=j
 else if(spans.length<1200)spans.push({a:start,b:i,first:j,last:j})
 }
 start=-1
 }}
 for(let q of spans){
 const mid=(q.first+q.last)/2
 if(q.last-q.first>height*.05||detected.length>=200)continue
 detected.push(vertical?[[mid,q.a],[mid,q.b]]:[[q.a,mid],[q.b,mid]])
 }}
 pts.length=2;draw()
 })
 btn(bar,t('مسح الكشف','Clear detection','ניקוי זיהוי'),()=>{detected=[];draw()})
 note(t('يقترح حتى 200 خط أفقي ورأسي داكن. قد يلتقط الأبعاد أو جانبي الجدار. انقر خطًا لإبعاده قبل الإنشاء.','Up to 200 dark axis-aligned runs. Dimensions or both wall edges may be included. Click a detected line to exclude it.','עד 200 קווים כהים ישרים. עלולים להיכלל מידות ושתי פאות קיר. לחצו להסרת קו לפני יצירה.'))
 function draw(){
 if(!img)return
 ctx.fillStyle="white";ctx.fillRect(0,0,cv.width,cv.height);ctx.drawImage(img,0,0,cv.width,cv.height)
 pts.forEach(([x,y],i)=>{
 ctx.fillStyle=ctx.strokeStyle=i<2?'#f97316':'#06acab';ctx.lineWidth=4
 ctx.beginPath();ctx.arc(x,y,6,0,7);ctx.fill()
 if(i===1||i>2){ctx.beginPath();ctx.moveTo(...pts[i-1]);ctx.lineTo(x,y);ctx.stroke()}
 })
 for(const [a,b] of detected){ctx.strokeStyle='#dd3658';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke()}
 out.textContent=pts.length<2?'↔ '+pts.length+' / 2':t('الجدران','Walls','קירות')+' · '+(detected.length||Math.max(0,pts.length-3))
 }
 file.onchange=async()=>{if(!file.files.length)return
 try{let next=await createImageBitmap(file.files[0]);img?.close();img=next;cv.width=1350;cv.height=Math.min(4500,Math.round(1350*img.height/img.width));if(cv.height===4500)cv.width=Math.round(cv.height*img.width/img.height)
 cv.hidden=false;detected=[];pts.length=0;draw()}catch{out.textContent='PNG / JPG / WebP'}}
 cv.onclick=e=>{let r=cv.getBoundingClientRect();let x=(e.clientX-r.left)*cv.width/r.width,z=(e.clientY-r.top)*cv.height/r.height
 if(detected.length){
 const k=detected.findIndex(([[u,v],[a,b]])=>x>=u-10&&x<=a+10&&z>=v-10&&z<=b+10)
 if(k>=0)detected.splice(k,1)
 }else pts.push([x,z])
 draw()}
 btn(bar,'↶',()=>{detected=[];pts.pop();draw()})
 btn(bar,t('إغلاق المسار','Close path','סגירת מסלול'),()=>{if(pts.length>4&&pts.at(-1)!==pts[2]){pts.push(pts[2]);draw()}})
 btn(bar,t('إنشاء جدران','Create walls','יצירת קירות'),()=>{
 if((!detected.length&&pts.length<4)||[refLen,height,width].some(f=>!f.reportValidity()))return
 const scale=+refLen.value/Math.hypot(pts[1][0]-pts[0][0],pts[1][1]-pts[0][1])
 const a=rows.slice(),group=1+Math.max(0,...rows.map(p=>p.group))
 const paths=detected.length?detected:pts.slice(3).map((pt,i)=>[pts[i+2],pt])
 for(const [[x,z],[u,v]] of paths){
 if(x===u&&z===v)continue
 a.push(Object.assign([3,((x+u)/2-pts[0][0])*scale,0,((z+v)/2-pts[0][1])*scale,Math.hypot(u-x,v-z)*scale,+height.value,+width.value],{role:'wall',group,angle:-Math.atan2(v-z,u-x)*180/Math.PI}))
 }
 if(a.length>rows.length)apply(a)
 },true)
 }
 function checks(){
 const problems=[]
 const seen=new Map()
 for(let p of rows){
 const key=JSON.stringify([p.slice(),p.angle,p.pitch,p.holes,p.role])
 if(seen.has(key))problems.push(['P'+p.mark,t('تطابق مكاني','Duplicate','כפילות'),'P'+seen.get(key),t('راجع النسخة قبل الحذف','Check before removal','בדקו לפני מחיקה')])
 seen.set(key,p.mark)
 if([4,7].includes(p[0])){
 const [w,h]=p[8].slice(3,5)
 const holes=fixtures(p).concat(p.holes||[]).map(([u,v,d])=>[u+w/2,v+h/2,d])
 clearances(w,h,holes,0,0).forEach((c,i)=>{if(c.a||c.b)problems.push(['P'+p.mark,'H'+(i+1),c.a||c.b,t('راجع موضع الثقب','Check hole position','בדקו מיקום קדח')])})
 }
 if(p[0]===7&&!p.host)problems.push(['P'+p.mark,t('وصلة مستقلة','Unlinked joint','חיבור לא מקושר'),'—',t('راجع الربط','Check host','בדקו קישור')])
 }
 note(t('فحص قواعد محلي للتكرار والربط وتداخل الثقوب، دون اعتماد إنشائي.','Local rules for duplicates, links and hole overlaps. No structural approval.','בדיקה מקומית לכפילויות, קישורים וחפיפת קדחים. ללא אישור הנדסי.'))
 const head=['P',t('ملاحظة','Finding','ממצא'),'ID',t('اقتراح','Suggestion','הצעה')]
 const bar=line(body);btn(bar,'CSV',()=>csv([head,...problems]))
 btn(bar,t('فحص التداخلات','Clash detection','בדיקת התנגשויות'),()=>{dlg.close();checkModel()})
 note(String(problems.length),'result');table(head,problems)
 const explanation=note('')
 if(problems.length)btn(bar,t('شرح محلي بالذكاء الاصطناعي','Local AI explanation','הסבר בעזרת מודל מקומי'),async()=>{
 try{explanation.textContent=await localAI('Summarize these BIM model data issues briefly for the drafter. Only suggest model review steps, no design values or safety verdicts. Use language '+document.documentElement.lang+'. '+JSON.stringify(problems.slice(0,50)))}catch{explanation.textContent=unavailable}
 })
 }
 let link=null,resume=null
 function collaboration(){
 const explain=note(t('جلسة خاصة لمدة ساعة للأجهزة التي تستطيع دخول الموقع. شارك الرمز مع شخص موثوق فقط. يمكن لمن يملك الرمز فتح النسخة المرسلة والاحتفاظ بها.','One-hour room for devices with site access. Only share the code with a trusted person. Code holders can keep a copy.','מפגש לשעה למכשירים בעלי גישה לאתר. שתפו קוד רק עם אדם מהימן. מחזיקי הקוד יכולים לשמור עותק.'))
 const bar=line(body),role=pick(bar,[t('مشاهدة وتعليق','View and comment','צפייה והערות'),t('اقتراح تعديلات','Suggest edits','הצעת שינויים')])
 const code=el('input',body);code.placeholder=t('رمز الجلسة','Room code','קוד מפגש');code.dir='ltr'
 const state=note('','result'),controls=line(body),updates=el('div',body)
 const recordLabel=el('label',bar),record=el('input',recordLabel);record.type='checkbox'
 recordLabel.append(t('عند الإنشاء، مشاركة آخر 8 نسخ مشفرة لكل طرف مع جميع حاملي رمز الجلسة','On creation, share the last 8 encrypted versions per side with all room code holders','ביצירה, שתפו 8 גרסאות מוצפנות אחרונות לכל צד עם כל מחזיקי קוד החדר'))
 let hasHistory=false,undoBtn,tag
 let dock=null,pending=false,sending=false,tracking=false,readFailed=false
 const titles={
 connected:t('جلسة الفريق','Team session','מפגש צוות'),
 local:t('تعديلات محلية','Local edits','שינויים מקומיים'),
 incoming:t('نسخة واردة للمراجعة','Incoming version','גרסה נכנסת'),
 conflict:t('تعديلات متزامنة للمراجعة','Concurrent changes — review','שינויים במקביל לבדיקה'),
 offline:t('تعذّر التحديث','Update failed','עדכון נכשל')
 }
 function paintDock(){
 if(!dock)return
 const status=readFailed?'offline':sessionState(memory,pack(),pending)
 dock.firstChild.textContent='● '+titles[status]
 dock.firstChild.style.background=['conflict','offline'].includes(status)?'#9c341c':status==='incoming'?'#184c95':'#076a61'
 }
 function clearDock(){dock?.remove();dock=null;tracking=false}
 function minimize(){
 if(stopped||dock)return
 tracking=true
 dock=el('div',document.body)
 dock.style='position:fixed;inset-inline-end:12px;bottom:calc(76px + env(safe-area-inset-bottom));display:flex;gap:4px;z-index:9999;max-width:90vw;background:white;border-radius:12px;padding:4px;box-shadow:0 2px 12px #1234'
 const back=btn(dock,'',()=>{
 if(stopped||dlg.open)return
 clearDock();refresh()
 tag.replaceChildren(new Option('P…',0))
 get().forEach((p,i)=>tag.add(new Option('P'+p.mark+' · '+name(p),i+1)))
 dlg.showModal()
 })
 const quit=btn(dock,'×',()=>{link?.close();link=null})
 quit.title=t('إيقاف المتابعة','Stop watching','הפסקת מעקב')
 back.style=quit.style='border:0;border-radius:9px;padding:12px;color:white;background:#274860;cursor:pointer'
 paintDock();dlg.close()
 }

 function install(a){
 const backup=pack(),previous=get()
 build(a)
 if(previous===get())return false
 memory.backup=backup
 if(undoBtn)undoBtn.disabled=false
 home();refresh()
 return true
 }
 let memory={sent:new Map(),base:null},room={},host=false,key,seen={},timer,stopped=false
 link={get watching(){return tracking},close(){clearDock();stopped=true;clearTimeout(timer)}}
 const fail=()=>state.textContent=t('تعذر الاتصال أو انتهت الجلسة','Unavailable or expired session','המפגש לא זמין או פג')
 async function api(action,args={}){
 const res=await fetch('/api/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...room,action,...args})})
 if(res.status===410||res.status===404&&action!=='version')linkStop()
 if(res.status===409&&action==='write')return {stale:true}
 if(!res.ok)throw Error()
 return res.json()
 }
 function linkStop(){clearDock();if(resume?.room.id===room.id)resume=null;stopped=true;clearTimeout(timer);controls.replaceChildren();updates.replaceChildren();code.value=''}
 const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 function encode(bytes){let s='';for(let i=0;i<bytes.length;i+=16000)s+=String.fromCharCode(...bytes.subarray(i,i+16000));return btoa(s)}
 async function decrypt(kind,data){
 return new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:decode(data.slice(0,16)),additionalData:new TextEncoder().encode(kind)},key,decode(data.slice(16))))
 }
 async function send(kind,value){
 if(stopped||sending)return
 if(kind==='model'&&pending){
 state.textContent=t('راجع الوارد أولًا أو اختر الاحتفاظ بالمحلي','Review incoming first or choose to keep local','יש לבדוק את הגרסה הנכנסת או לשמור את המקומית')
 return
 }
 sending=true
 try{
 const original=value,revision=crypto.randomUUID(),peer=seen[host?'guest-model':'host-model']??null
 if(kind==='model')value=JSON.stringify({...JSON.parse(value),revision,parent:memory.base?.id,previous:memory.previous})
 const iv=crypto.getRandomValues(new Uint8Array(12))
 const encrypted=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:new TextEncoder().encode(kind)},key,new TextEncoder().encode(value))
 if(stopped)return
 const result=await api('write',{kind,peer,data:encode(iv)+encode(new Uint8Array(encrypted))})
 if(result.stale){
 state.textContent=t('وصلت نسخة أحدث. لم تُرسل تعديلاتك. راجع الوارد.','New version detected. Edits not sent. Review incoming.','גרסה חדשה זוהתה. השינויים לא נשלחו. בדקו את הגרסה הנכנסת.')
 return
 }
 if(kind==='model'){
 rememberSend(memory,revision,original)
 }
 state.textContent=t('تم إرسال آخر تحديث','Latest update sent','העדכון נשלח')
 }catch{fail()}finally{sending=false}
 }
 async function read(){
 const {writer,history,updates:events}=await api('read',{seen});hasHistory=history
 if(stopped)return
 for(const [slot,event] of Object.entries(events)){
 const kind=slot.split('-')[1]
 const value=await decrypt(kind,event.data)
 if(stopped)return
 updates.querySelector('.'+kind)?.remove()
 const dest=el('div',updates,'',kind)
 if(kind==='note'){
 el('p',dest,value.slice(0,350))
 const n=value.match(/^P([0-9]+) /)
 if(n&&get().some(p=>p.mark===+n[1]))btn(dest,t('عرض القطعة','Show part','הצגת רכיב')+' P'+n[1],()=>{dlg.close();focusStock(new Set([+n[1]]),'P'+n[1],()=>{open(11);dlg.showModal()})})
 }
 else{
 const meta=JSON.parse(value),a=unpack(value)
 const remember=()=>{memory.base={id:meta.revision,raw:value};memory.clean=pack();resolvePending(meta.revision)}
 function resolvePending(id){pending=false;memory.reviewed=id;state.textContent=titles.connected}
 if(!valid(a))throw Error()
 pending=!meta.revision||meta.revision!==memory.reviewed
 const summary=el('p',dest)
 btn(dest,t('مقارنة مع المحلي','Compare with local','השוואה למקומי'),()=>{
 try{
 const {counts}=revisionDiff(get(),a,t)
 summary.textContent=t('إضافة / حذف / تعديل / ثابت / إعدادات','Added / Removed / Changed / Same / Settings','נוסף / הוסר / שונה / זהה / הגדרות')+' · '+counts.join(' / ')
 }catch{summary.textContent='⚠ P'}
 })
 btn(dest,t('الاحتفاظ بالمحلي','Keep local','שמירת מקומי'),()=>{
 if(confirm(t('تجاهل هذه النسخة الواردة والاحتفاظ بتعديلاتك؟','Dismiss this incoming version and keep your edits?','לדחות את הגרסה הנכנסת ולשמור שינויים מקומיים?')))resolvePending(meta.revision)
 })
 btn(dest,t('فتح النسخة المستلمة','Open received copy','פתיחת עותק שהתקבל')+' · '+a.length,()=>{
 if(confirm(t('استبدال النموذج المحلي؟','Replace your local model?','החלפת המודל המקומי?'))){if(install(a))remember()}
 })
 }
 if(kind==='model'){
 const model=JSON.parse(value),base=ancestor(memory,model.parent)||ancestor(memory,model.previous)
 if(base){
 btn(dest,t('مراجعة الدمج','Merge review','סקירת מיזוג'),()=>{
 const snapshot=pack()
 try{
 review({base:unpack(base),local:unpack(snapshot),remote:unpack(value),el,btn,line,t,download,commit:out=>{
 if(!valid(out)||!currentMerge(snapshot,pack(),seen[slot],event.etag,stopped))return false
 if(!install(out))return false
 pending=false;memory.reviewed=model.revision;memory.base={id:model.revision,raw:value}
 state.textContent=t('تم الدمج محليًا. أرسل نسخة جديدة لتحديث الفريق.','Merged locally. Send a new copy to update the team.','מוזג מקומית. שלחו עותק חדש לצוות.')
 return true
 }})
 }catch{state.textContent=t('تحقق من أرقام العناصر','Check part marks','בדקו מספרי רכיבים')}
 },true)
 }else if(model.parent)el('p',dest,t('الأصل المشترك غير متاح للدمج.','Shared base unavailable for merge.','המקור המשותף אינו זמין למיזוג.'))
 }
 seen[slot]=event.etag
 }
 return writer
 }
 async function start(owner,restore=false){
 host=owner
 bar.querySelectorAll('button').forEach(b=>b.disabled=true)
 try{
 let raw
 if(restore){
 room=resume.room;key=resume.key;code.value=resume.code;memory=resume.memory
 }else if(owner){
 const r=await api('create',{writer:role.value==='1',history:record.checked})
 raw=crypto.getRandomValues(new Uint8Array(32))
 room={id:r.id,token:r.host}
 code.value=[r.id,r.guest,encode(raw)].join('.')
 }else{
 const [id,token,secret]=code.value.trim().split('.')
 raw=decode(secret);room={id,token}
 }
 if(!restore)key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['encrypt','decrypt'])
 if(memory.clean===undefined)memory.clean=pack()
 const edit=await read()
 if(stopped)return
 resume={room,key,code:code.value,memory,host}
 bar.style.display='none';code.readOnly=true
 state.textContent=t('متصل','Connected','מחובר')+' · '+role.options[edit?1:0].text
 btn(controls,t('نسخ الرمز','Copy code','העתקת קוד'),async()=>{try{await navigator.clipboard.writeText(code.value)}catch{code.select()}})
 undoBtn=btn(controls,t('استرجاع آخر نسخة محلية مؤقتة','Restore temporary local backup','שחזור גיבוי מקומי זמני'),()=>{
 if(!memory.backup||!confirm(t('استبدال النموذج الحالي؟','Replace current model?','להחליף מודל נוכחי?')))return
 const a=unpack(memory.backup)
 if(valid(a)&&install(a))memory.base=null
 })
 undoBtn.disabled=!memory.backup
 if(hasHistory){
 const versions=el('div',controls)
 const reload=async()=>{
 try{
 const entries=await api('history')
 if(stopped)return
 versions.replaceChildren()
 const sorted=entries.sort((a,b)=>a.split('-')[1].localeCompare(b.split('-')[1]))
 if(!sorted.length)el('p',versions,t('لا نسخ بعد','No versions yet','אין גרסאות'))
 for(const entry of sorted){
 const [side,time]=entry.split('-')
 const title=(side==='host'?t('المضيف','Host','מארח'):t('الضيف','Guest','אורח'))+' · '+new Date(9999999999999-Number(time)).toLocaleTimeString()
 const row=line(versions)
 el('span',row,title)
 async function fetchVersion(fn){
 try{
 const {data}=await api('version',{entry})
 const raw=await decrypt('model',data)
 const a=unpack(raw)
 if(stopped||!valid(a))throw Error()
 fn(raw,a)
 }catch{state.textContent=t('تعذر تحميل النسخة، حدّث السجل','Refresh the version list','רעננו את הרשימה')}
 }
 btn(row,'↓ JSON',()=>fetchVersion(raw=>download('json',raw)))
 btn(row,t('استعادة','Restore','שחזור'),()=>fetchVersion((raw,a)=>{
 if(!confirm(t('استبدال المشروع المحلي مع حفظ نسخة رجوع مؤقتة؟','Replace local project with a temporary undo copy?','להחליף את המודל המקומי ולשמור גיבוי זמני?')))return
 const meta=JSON.parse(raw)
 if(install(a))memory.base=side===(host?'host':'guest')?null:{id:meta.revision,raw}
 }))
 }
 }catch{fail()}
 }
 btn(controls,t('تحديث سجل النسخ','Refresh versions','רענון גרסאות'),reload)
 }
 tag=pick(controls,['P…',...get().map(p=>'P'+p.mark+' · '+name(p))])
 tag.onchange=()=>{if(+tag.value)input.value=tag.selectedOptions[0].text.split(' ')[0]+' '+input.value.replace(/^P[0-9]+ /,'')}
 const input=el('input',controls);input.placeholder='P…';input.maxLength=350
 btn(controls,t('إرسال ملاحظة','Send note','שליחת הערה'),()=>{if(input.value.trim())send('note',input.value)})
 btn(controls,t('متابعة التحديثات أثناء الرسم','Watch updates while editing','מעקב בזמן עריכה'),minimize,true)
 if(host||edit)btn(controls,t('إرسال نسخة التصميم','Send model copy','שליחת עותק מודל'),()=>send('model',pack()),true)
 if(host)btn(controls,t('إنهاء الجلسة','End room','סיום מפגש'),async()=>{try{await api('end')}catch{if(!stopped)return fail()}state.textContent=t('انتهت الجلسة','Room ended','המפגש הסתיים')})
 explain.textContent=t('تُعرض آخر ملاحظة وآخر نسخة من كل طرف دون دمج تلقائي. أعد الدخول بالرمز من جهاز آخر.','Latest note and copy per side, no automatic merge. Use the code on a second device.','הערה ועותק אחרונים לכל צד ללא מיזוג אוטומטי. השתמשו בקוד במכשיר נוסף.')
 async function poll(){
 if(stopped)return
 try{
 await read()
 if(readFailed&&!stopped)state.textContent=titles.connected
 readFailed=false
 }catch{readFailed=true;fail()}
 if(stopped)return
 paintDock()
 timer=setTimeout(poll,readFailed?7000:3000)
 }
 timer=setTimeout(poll,3000)
 }catch{fail();if(!stopped)bar.querySelectorAll('button').forEach(b=>b.disabled=false)}
 }
 if(resume)btn(bar,t('استئناف الجلسة','Resume room','חזרה למפגש'),()=>start(resume.host,true),true)
 el('p',body,t('للدمج، أرسل نسخة وافتحها على الجهاز الثاني. عدّل ثم استأنف الجلسة في التبويب نفسه وأرسل النسخة المعدلة. يحتفظ التبويب بآخر ست نسخ مرسلة حتى إعادة تحميله.','Send a copy and open it on the second device. Edit, resume in the same tab and send it back. The tab retains six sent versions until reload.','שלחו עותק ופתחו במכשיר השני. ערכו, חזרו למפגש באותה לשונית ושלחו בחזרה. נשמרים שישה עותקים עד רענון.'))
 btn(bar,t('إنشاء جلسة','Create room','יצירת מפגש'),()=>start(true))
 btn(bar,t('انضمام','Join','הצטרפות'),()=>start(false))
 }
 dlg.addEventListener('close',()=>{if(!link?.watching&&!dlg.open){link?.close();link=null}})
 function exchange(initial){
 note(t('راجع الوحدات. التقريب يحوّل كل جزء من القوس إلى كمرة مستقيمة مستقلة.','Check units. Each approximated arc segment becomes a separate straight beam.','בדקו יחידות. כל מקטע בקירוב קשת הופך לקורה ישרה נפרדת.'))
 const file=el('input',body);file.type='file';file.accept=location.protocol==='file:'?'.dxf':'.dxf,.dwg'
 const credit=el('p',body)
 for(const [text,url] of [['acad-ts 3.10.0 · ','https://github.com/node-projects/acad-ts'],['MIT','./acad-license.txt']]){
 const a=el('a',credit,text);a.href=url;a.target='_blank';a.rel='noopener'
 }
 let converted
 const saveDxf=btn(body,'DWG → DXF',()=>download('dxf',converted))
 saveDxf.disabled=true
 const fields=el('div',body,'','fields'),scale=field(fields,'mm / unit',1,.0001,1e6),y=field(fields,'Y (m)',0,-500,500)
 const curve=pick(fields,['LINE','ARC / CIRCLE / BULGE ≈ 10°','ARC / CIRCLE / BULGE ≈ 5°'])

 const profile=pick(fields,Object.keys(profiles)),info=note('','result')
 note(t('معاينة مسطّحة. العناصر الرمادية والنصوص لا تتحول إلى كمرات. الحد 32 MB. راجع مقياس الرسم والطبقات وعدد المحاور قبل الإضافة.','2D preview. Gray entities and text are excluded from beam conversion. Limit 32 MB. Review scale, layers and line count before adding.','תצוגה דו ממדית. פריטים אפורים וטקסט לא יומרו לקורות. עד 32 MB. בדקו קנה מידה, שכבות וכמות.'))
 const preview=el('div',body)
 const center=el('input',body);center.type='checkbox';center.style.width='auto'
 const caption=el('label',body,t('توسيط المحاور المختارة حول الأصل','Center selected lines at origin','מרכוז קווים נבחרים בראשית'));caption.prepend(center)
 let segs=[],chosen,version=0,state
 const add=btn(body,t('إضافة المحاور ككمرات','Add lines as beams','הוספת קורות מהקווים'),()=>{
 if(!segs.length||![scale,y].every(e=>e.reportValidity()))return
 const unit=+scale.value/1000,pr=profile.selectedOptions[0].text,[h,b]=profiles[pr]
 const group=1+Math.max(0,...rows.map(p=>p.group))
 let a=0,d=0
 if(center.checked){
 const xs=segs.flatMap(p=>[p[0],p[2]]),ys=segs.flatMap(p=>[p[1],p[3]])
 a=(Math.min(...xs)+Math.max(...xs))/2;d=(Math.min(...ys)+Math.max(...ys))/2
 }
 apply(rows.concat(segs.map(([x,z,u,v])=>Object.assign([1,((x+u)/2-a)*unit,+y.value,(d-(z+v)/2)*unit,Math.hypot(x-u,z-v)*unit,h/1000,b/1000,pr],{group,angle:Math.atan2(v-z,u-x)*180/Math.PI}))))
 },true)
 add.disabled=true
 async function load(f,reset=true){
 const token=++version
 if(reset)state={hidden:new Set(),excluded:new Set()}
 chosen=f;add.disabled=true;segs=[];preview.replaceChildren();saveDxf.disabled=true
 if(!f)return
 try{
 if(f.size>32e6)throw Error('32 MB')
 curve.disabled=file.disabled=true;info.textContent='…'
 const result=/\.dwg$/i.test(f.name)?await convertDwg(f):null
 if(result){converted=result.bytes;saveDxf.disabled=false}
 const plan=await parsePlan(result?.bytes||await f.arrayBuffer(),[0,10,5][curve.selectedIndex])
 if(token!==version||!preview.isConnected)return
 if(reset)scale.value=plan.mm||1
 viewPlan({plan,state,root:preview,el,btn,t,change(lines){
 segs=lines
 add.disabled=!lines.length||rows.length+lines.length>MAX_PARTS
 info.textContent=f.name+' · '+t('محاور','Lines','קווים')+' '+lines.length+' / '+(MAX_PARTS-rows.length)+' · '+(plan.mm?plan.mm+' mm/unit':t('تحقق من الوحدات','Check units','בדקו יחידות'))+(plan.skipped.length?' · ⚠ '+plan.skipped.map(x=>x.join(' × ')).join(' · '):'')
 }})
 }catch(e){info.textContent='⚠ '+e.message}
 finally{curve.disabled=file.disabled=false}
 }
 file.onchange=()=>load(file.files[0])
 curve.onchange=()=>{if(chosen)load(chosen,false)}
 if(initial?.name)load(initial)
 el('h3',body,'DSTV / NC1')
 note(t('مراجعة إحداثيات AK وBO للوجه v فقط. المقارنة تفترض أصلًا أسفل اليسار وثقوبًا دائرية بالملليمتر. لا يتحقق من كامل ملف التشغيل.','Review v-face AK and BO coordinates only. Assumes lower-left origin and round holes in mm. Not a machine file validator.','בדיקת קואורדינטות AK ו-BO בצד v בלבד. ראשית משמאל למטה וקדחים עגולים במ״מ. אין אימות של כל קובץ המכונה.'),'warn')
 const plates=inventory(rows,fixtures).plates
 const target=pick(body,[t('اختر صفيحة للمقارنة','Select plate to compare','בחירת פלטה להשוואה'),...plates.map(p=>p.id+' · '+p.width+' × '+p.height)])
 const nc=el('input',body);nc.type='file';nc.accept='.nc1,.nc,.dstv,.txt'
 const out=note(''),area=el('div',body)
 async function compare(){
 area.replaceChildren();out.textContent=''
 if(!nc.files[0])return
 try{
 if(nc.files[0].size>2e6)throw Error()
 const {ak,bo,other}=plateReview(await nc.files[0].text())
 const p=plates[+target.value-1],pending=p?p.holes.map(([x,y,d])=>[x+p.width/2,y+p.height/2,d]):[]
 const records=ak.map(a=>['AK',...a,'—'])
 for(const h of bo){
 let j=pending.findIndex(a=>a.every((v,i)=>Math.abs(h[i]-v)<.001))
 if(j!==-1)pending.splice(j,1)
 records.push(['BO',...h,p?j===-1?'NC ONLY':'XY Ø ✓':'—'])
 }
 pending.forEach(h=>records.push(['BO',...h,'MODEL ONLY']))
 out.textContent='AK '+ak.length+' · BO '+bo.length+' · '+t('غير مقروء','Not read','לא נקרא')+' '+(other.join(', ')||'—')
 const head=['Block','X','Y','R / Ø','XY Ø']
 drillPreview({area,p,ak,bo,other,pending,records,el,t,line,field,btn,csv})
 btn(area,'CSV',()=>csv([head,...records]));area.append(table(head,records))
 }catch{out.textContent='NC1 ?'}
 }
 nc.onchange=target.onchange=compare
 }
 function device(){
 note(t('نسخة HTML محلية باللغة الحالية مع نموذجك. احتفظ بها كملف خاص. لا تتضمن خدمات السحابة أو استيراد IFC. احفظ التعديلات بصيغة JSON.','Offline HTML in this language with your design. Keep it private. Cloud and IFC import unavailable offline. Save changes to JSON.','עותק HTML מקומי בשפה זו עם המודל. שמרו בפרטיות. ללא ענן וייבוא IFC. שמרו שינויים ב-JSON.'))
 const result=note('','result')
 if(location.protocol!=='file:')btn(body,t('تنزيل نسخة دون إنترنت','Download offline copy','הורדת עותק מקומי'),async e=>{
 const b=e.currentTarget;b.disabled=true
 try{
 const lang=document.documentElement.lang,app=lang==='ar'?'app':'app-'+lang
 const read=async name=>{let res=await fetch('./'+name);if(!res.ok)throw Error();return res.text()}
 let html=await read(lang==='ar'?'index.html':lang+'.html')
 html=html.replace(/<meta name="rate-scope"[^>]*>/,'').replace(/<script>[\s\S]*?<\/script>/g,'')
 const imports=await offlineMap(app,read,name=>{result.textContent=name})
 const m=JSON.stringify(pack()).replaceAll('<','\\u003c')
 html=html.replace(/<script type=module src=[^>]+><\/script>/,()=>'<script type="importmap">'+JSON.stringify({imports})+'</script><script type="module">import "madar/'+app+'.js"; document.getElementById("language").hidden=true;document.querySelector("#ribbon button").hidden=true;document.getElementById("design").click();const file=new File(['+m+'],"offline.json");const dt=new DataTransfer();dt.items.add(file);const p=document.getElementById("project");p.files=dt.files;p.dispatchEvent(new Event("change"));</script>')
 download('html',html);result.textContent='✓'
 }catch{result.textContent=t('تعذر التنزيل','Download failed','הורדה נכשלה')}finally{b.disabled=false}
 },true)
 note(t('عرض مصغّر تجريبي على أجهزة WebXR المتوافقة فقط. يظهر النموذج أمام موضع البداية.','Experimental tabletop preview for WebXR devices only. Model appears ahead of the start position.','תצוגה מוקטנת ניסיונית למכשירי WebXR בלבד. המודל מופיע מול נקודת ההתחלה.'))
 btn(body,'AR · WebXR',async()=>{
 let renderer,session
 try{
 if(!rows.length||!navigator.xr||!await navigator.xr.isSessionSupported('immersive-ar'))throw Error()
 session=await navigator.xr.requestSession('immersive-ar')
 renderer=new T.WebGLRenderer({alpha:true,antialias:true})
 renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local')
 await renderer.xr.setSession(session)
 const world=new T.Scene(),camera=new T.PerspectiveCamera(),group=scene().clone()
 group.children.forEach(m=>m.visible=true)
 const bounds=new T.Box3().setFromObject(group),scale=.8/bounds.getSize(new T.Vector3()).length()
 group.scale.setScalar(scale);group.position.copy(bounds.getCenter(new T.Vector3())).multiplyScalar(-scale).add(new T.Vector3(0,-.25,-1.3))
 world.add(group,new T.HemisphereLight(0xffffff,0xaaaaaa,2))
 session.addEventListener('end',()=>{renderer.setAnimationLoop(null);renderer.dispose()})
 renderer.setAnimationLoop(()=>renderer.render(world,camera))
 }catch{session?.end();renderer?.dispose();result.textContent=t('العرض غير متاح. تحقق من دعم الجهاز والأذونات.','Preview unavailable. Check device support and permissions.','התצוגה אינה זמינה. בדקו תמיכה והרשאות.')}
 })
 const perf=btn(body,t('وضع مخفّف','Light mode','מצב קל'),()=>{
 const r=renderer,low=r.getPixelRatio()>.8
 r.setPixelRatio(low?.75:Math.min(devicePixelRatio,2));perf.classList.toggle('on',low);home()
 })
 }
 let drawingTool
 const tools=[
 [t('الترقيم والمتابعة','Marks & progress','מספור ומעקב'),numbering],
 [t('المساعد الذكي','Design assistant','עוזר תכנון'),()=>assistantUI({rows,body,el,btn,line,note,table,apply:a=>{if(!valid(a))return;build(a);home()},valid,jointRow,openDrawings:()=>{open('drawings');dlg.showModal()}})],
 [t('تصدير للتحليل (SAP2000 / ETABS)','Analysis export (SAP2000 / ETABS)','ייצוא לניתוח (SAP2000 / ETABS)'),()=>analysisExportUI({rows,profiles,body,el,btn,line,field,note,download,table})],
 [t('استيراد IFC للتعديل','IFC import to edit','ייבוא IFC לעריכה'),()=>ifcImportUI({body,el,btn,line,note,table,apply,valid,jointRow})],
 [t('مجموعة الرسومات التلقائية','Drawing set','סט שרטוטים'),drawingTool=()=>drawingSetUI({rows,ref,profiles,body,el,btn,line,pick,note,table,csv,download,pdf,zip,get,commit:a=>{if(!valid(a))return false;build(a);return true}})],
 [t('رسومات التجميع','Shop views','שרטוטי מכלולים'),shop],
 [t('قص وعزم مجموعة البراغي','Bolt group shear and moment','גזירה ומומנט בקבוצת ברגים'),()=>boltUI({rows,body,t,el,btn,pick,field,table,csv,note,download})],
 [t('وصلات جماعية','Batch joints','חיבורים מרובים'),connections],
 [t('مكتبة الوصلات','Connection library','ספריית חיבורים'),()=>connLibUI({rows,profiles,body,el,btn,line,field,pick,note,table,csv,apply,valid,jointRow,dim,name,group})],
 [t('هياكل بالأوامر','Structure commands','פקודות מבנים'),commands],
 [t('تتبّع مخطط','Trace plan','שרטוט מתכנית'),tracing],
 ['DWG · DXF · NC1',exchange],['BBS',bbs],[t('حاسبة كمرة','Beam calculator','מחשבון קורה'),analysis],
 [t('عرض سعر','Quotation','הצעת מחיר'),offer],
 [t('مراجعة النموذج','Model review','בדיקת מודל'),checks],
 [t('الأجهزة','Devices','מכשירים'),device],[t('جلسة فريق','Team session','מפגש צוות'),collaboration],[registerName,registry],[t('مكتبة المقاطع','Section library','ספריית חתכים'),catalog],[t('حزمة رسومات القطع','Part drawing pack','חבילת שרטוטים'),()=>packet({open,rows,ref,t,profiles,body,el,line,btn,pick,table,csv,download,exportDXF})],
 [t('تسليح الكمرات والأعمدة','Rebar cages','כלובי זיון'),()=>cages({rows,body,el,btn,line,field,apply,table,csv,note})],
 [t('ملصقات المصنع','Factory labels','תוויות ייצור'),()=>factory({rows,ref,body,el,btn,line,field,apply,table,csv,note,stages,print,dim,name})],
 [t('مخزون المقاطع','Section stock','מלאי חתכים'),()=>stock({rows,body,el,btn,line,field,apply,table,csv,note})],
 [t('مراجعة الأطوال الذكية','Length outliers','חריגות אורך'),()=>unusual({rows,body,el,btn,line,table,csv,note,focus:n=>{dlg.close();focusStock(new Set([n]),'P'+n,()=>{open(18);dlg.showModal()})}})],
 [t('مخطط التركيب','Installation plan','תכנית הרכבה'),()=>erection({rows,ref,body,el,btn,line,pick,table,csv,note,download,pdf})],
 [t('تحليل حجمي ثلاثي الأبعاد','3D volume analysis','ניתוח נפחי תלת ממדי'),()=>volumeUI({rows,pieces,t,body,field,btn,el,pick,table,note,download})],
 [t('صلابة الأجسام والإطار','Loft and frame stiffness','קשיחות גופים ומסגרת'),()=>loftFrameUI({rows,profiles,body,t,el,btn,field,pick,table,csv,note})],
 [t('تحليل الإطار 3D','3D frame analysis','ניתוח מסגרת 3D'),()=>spaceUI({rows,profiles,body,t,el,btn,line,field,pick,note,table,csv,pack,download})],
 [t('تحليل قشري','Shell study','ניתוח קליפה'),()=>panelUI({s:rows.shell,body,t,el,btn,line,field,pick,note,table,csv})],
 [t('تجهيز الأجسام متغيّرة المقطع','Loft shop review','הכנת גופים לייצור'),()=>loftShop({rows,body,t,btn,pick,note,download})],
 [t('تجهيز السطح','Surface package','חבילת משטח'),()=>{
  const s=rows.shell
  if(!s?.mm){note(t('احفظ سطحًا بسماكة أولًا','Save a surface with thickness first','שמרו משטח עם עובי'));return}
  const {net,volume,mass,width}=surface(s)
  note('S1 · '+(width*1000).toFixed(2)+' × '+(s.l*1000).toFixed(2)+' mm · '+net.toFixed(3)+' m² · '+volume.toFixed(6)+' m³'+(s.density?' · '+mass.toFixed(2)+' kg':''))
  note(t('للمراجعة فقط. الفرد للوجه الخارجي ولا يشمل تعويض الثني أو عرض القطع. لا يشغّل الماكينة.','Review only. Outer development excludes bend and kerf compensation. No machine control.','לבדיקה בלבד. פריסה חיצונית ללא פיצוי כיפוף או חיתוך. ללא הפעלת מכונה.'))
  btn(body,'S1 · DXF + OBJ + CSV + JSON · ZIP',()=>download('zip',zip(shopFiles(s,rows)))).id='shellZip'
  if(window.showDirectoryPicker){
   const message=el('p',body)
   const send=btn(body,t('حفظ في مجلد مراجعة محلي','Save in local review folder','שמירה בתיקיית בדיקה מקומית'),async()=>{
    send.disabled=true;message.textContent=''
    try{
     const root=await window.showDirectoryPicker({mode:'readwrite'})
     const folder=await exportReview(root,shopFiles(s,rows))
     message.textContent=t('تم التحقق من الملفات','Files verified','הקבצים אומתו')+' · '+folder
    }catch(e){
     message.textContent=t('لم يكتمل الحفظ. استخدم ZIP وتجاهل أي مجلد جزئي.','Save incomplete. Use ZIP and disregard partial folders.','שמירה חלקית. השתמשו ב-ZIP והתעלמו מתיקיות חלקיות.')
    }finally{send.disabled=false}
   })
  }
  envelope({s,body,t,el,btn,field,note,csv})
 }],
 [t('كمرة بين عمودين','Beam between columns','קורה בין עמודים'),()=>bayUI({rows,body,el,t,line,field,pick,btn,note,apply,valid,profiles,jointRow,localAI,download,zip,exportDXF})],
 ['CNC · MTConnect',()=>statusUI({t,el,body,btn,table,note})],
 [t('مراجعة التسليم','Delivery review','בדיקת מסירה'),()=>delivery({rows,ref,profiles,body,t,el,line,btn,pick,csv,open,localAI,stages,apply,download,valid,unpack,classify,zip,pack,isolate:marks=>{
  dlg.close()
  focusStock(marks,t('العودة للتسليم','Back to delivery','חזרה למסירה'),()=>{if(get()!==rows)open(tools.length-1);dlg.showModal()})
 }}).catch(e=>note(e.message,'warn'))]]
 const switcher=pick(header,tools.map(([label])=>label))
 switcher.id='toolChoice';switcher.style.flex='1';switcher.onchange=()=>open(+switcher.value)
 tools.forEach(([label],i)=>btn(tabs,label,()=>open(i)))
 // Public API and plugins: plugin tools go just before the delivery review, which stays last.
 function refreshTabs(){switcher.replaceChildren(...tools.map(([label],i)=>new Option(label,i)));tabs.replaceChildren();tools.forEach(([label],i)=>btn(tabs,label,()=>open(i)))}
 const {api}=createAPI({get,pack,unpack,valid,build,home,download,profiles,addTool:(label,render)=>{tools.splice(tools.length-1,0,['⧉ '+label,()=>{try{render(body,api)}catch(e){note(e.message,'warn')}}]);refreshTabs()}})
 tools.splice(tools.length-1,0,[t('الإضافات وواجهة API','Plugins & API','תוספים ו-API'),()=>pluginsUI({body,el,btn,line,note,api})])
 refreshTabs()
 loadStored(api,(url,e)=>console.warn('Madar plugin',url,e))
 window.addEventListener('madar-cad',e=>{stopReview();open(tools.findIndex(v=>v[1]===exchange),e.detail);dlg.showModal()})
 entry.onclick=()=>{stopReview();open(0);dlg.showModal()}
 const reviewBtn=btn(entry.parentNode,tools.at(-1)[0],()=>{stopReview();open(tools.length-1);dlg.showModal()})
 reviewBtn.id='deliveryLaunch';reviewBtn.style.width='100%';entry.after(reviewBtn)
}
