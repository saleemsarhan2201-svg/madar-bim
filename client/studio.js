import {MAX_PARTS,MAX_DETAILS} from './limits.js'
import {splitUI} from './loftSplit.js'
import {slabUI,pocketsUI} from './slabBoolean.js'
import {registerUI} from './reviewRegister.js'
import {buildingUI} from "./building.js"
import {sealUI} from './reviewSeal.js'
import {loftUI} from './loft.js'
import {auditEnds,auditUI} from './endAudit.js'
import {meshDXF,meshQuantities,meshDelta} from './meshQuantities.js'
import {platePlot} from './reviewFigures.js'
import {jointCheck} from './jointCheck.js'
import {largeReview} from './largeReview.js'
import {packageUI} from './verifyPackage.js'
import {parseZones,screen,evidence,evidenceUI} from './evidence.js'
import {standardsUI} from './standards.js'
import {gate,gateFiles} from './plateGate.js'
import {networkUI,network,endpoints} from './network.js'
import {holeDiff,holeCSV,holeSVG} from './holeDiff.js'
import {meshSheet,eligible,matPlan,matBudget} from './autoMat.js'
import {zip} from './packet.js'
import {massReport,drawEnd,endDXF,plateGroups,schedule} from './smartEnds.js'
const t=(ar,en,he)=>({ar,en,he}[document.documentElement.lang]||en)
export function snapshot(s){
 const data=JSON.parse(s),map=new Map()
 if(data.version!==2||!Array.isArray(data.parts)||data.parts.length>MAX_PARTS)throw Error()
 data.parts.forEach((p,i)=>{
 const m=data.metadata[i]
 if(!Array.isArray(p)||!Number.isSafeInteger(m.mark)||m.mark<=0||map.has(m.mark))throw Error()
 map.set(m.mark,JSON.stringify([p,m,data.holes?.[i]||[],data.angles?.[i]||0]))
 })
 return map
}
const keys=['W_mm','H_mm','T_mm','Cols','Rows','PitchX_mm','PitchY_mm','Bolt_mm','Length_mm','Weld_mm','Leg_mm','Grade','Finish','X_m','Y_m','Z_m','Angle','Pitch','Host','End']
function plates(map){
 const out=new Map()
 for(const [id,str] of map){
 const [p,m,holes,angle]=JSON.parse(str)
 if(p[0]!==7||!m.endRule)continue
 if(!Array.isArray(holes)||!Array.isArray(p[8]))throw Error()
 if(holes.length||m.windowCut){out.set(id,null);continue}
 const d=p[8].slice(3,14)
 const tags=[m.grade??'',m.finish??''],pos=[...p.slice(1,4),angle,m.pitch??0,m.host??0,m.end??1]
 if(d.length!==11||!d.every(x=>Number.isFinite(x)&&x>0&&x<=5000)||d[3]!==2||!Number.isInteger(d[4])||d[4]>6||d[4]<2||!pos.every(Number.isFinite)||!tags.every(s=>typeof s==='string'&&/^(?:[a-zA-Z0-9][a-zA-Z0-9 ._-]{0,23})?$/.test(s)))throw Error()
 out.set(id,[...d,...tags,...pos])
 }
 return out
}
export function compareEnds(before,after){
 const a=plates(before),b=plates(after),rows=[],bolts=new Map()
 function count(d,k){
 if(!d)return
 const id=d[7]+' × '+d[8]
 bolts.set(id,(bolts.get(id)||0)+k*d[3]*d[4])
 }
 for(const id of new Set([...a.keys(),...b.keys()])){
 const x=a.get(id),y=b.get(id)
 if(x===null||y===null){rows.push({id,status:'excluded',diff:[]});continue}
 count(x,-1);count(y,1)
 const diff=keys.flatMap((key,i)=>x?.[i]===y?.[i]?[]:[[key,x?.[i]??'',y?.[i]??'']])
 if(!diff.length)continue
 const status=!x?'added':!y?'removed':diff.some(([k])=>keys.indexOf(k)<13)?'changed':'placement'
 rows.push({id,status,diff,before:x,after:y,holes:holeDiff(x,y)})
 }
 const changes=[...bolts].filter(([,n])=>n)
 const csv=['Mark,Status,Field,Before,After',...rows.flatMap(r=>(r.diff.length?r.diff:[['','','']]).map(v=>['P'+r.id,r.status,...v].join(',')))].join('\r\n')
 return {rows,changes,csv,holeReport:holeCSV(rows)}
}
export function meshReview(rows){
 const out=['DRAFT_ACI_318_19_24_4_3_2_only,Direction,Width_mm,Thickness_mm,As_provided_mm2_all_layers,As_min_mm2,Required_over_provided,Status']
 for(const p of rows){
 const a=matPlan(p)
 if(!a||a.wall)continue
 a.sets.forEach(({axis,n},i)=>{
 const width=i?a.x:a.y,provided=n*a.l*Math.PI*a.d*a.d/4
 const r=jointCheck(8,[width,a.t,provided])
 out.push(['P'+p.mark,axis,width,a.t,provided,r.checks[0][1],r.ratio,r.state].join(','))
 })
 }
 return out.join('\r\n')
}
export function bundle(rows,s,old){
 const files=[['model.json',s]],index=['mark,type,x_m,y_m,z_m,w_m,h_m,d_m,stage,drawing,change,angle_deg,pitch_deg'],bars=['mark,axis,layers,bars_per_layer,diameter_mm,pitch_mm,length_mm'],holes=['mark,x_mm,y_mm,diameter_mm']
 const now=snapshot(s),plates=[]
 for(const p of rows){
 const id=p.mark,a=matPlan(p),plate=p[0]===7&&p.endRule&&!p.holes?.length&&!p.windowCut
 const change=!old?'':!old.has(id)?'added':old.get(id)===now.get(id)?'same':'modified'
 index.push(['P'+id,...p.slice(0,7),p.stage||0,plate||a?'SVG+DXF':'-',change,p.angle||0,p.pitch||0].join(','))
 if(a)for(const b of a.sets)bars.push(['P'+id,b.axis,a.l,b.n,a.d,b.pitch.toFixed(4),b.length.toFixed(4)].join(','))
 if(plate){
 const dims=p[8].slice(3,14),[w,h,,,n,u,v,d]=dims
 plates.push({dims,ref:'P'+id,grade:p.grade,finish:p.finish})
 files.push(['P'+id+'.svg',drawEnd(dims)],['P'+id+'.dxf',endDXF(dims)])
 for(const i of [-1,1])for(let j=0;j<n;j++)holes.push(['P'+id,...[(w+i*u)/2,h/2+(j-(n-1)/2)*v,d*1.08].map(x=>x.toFixed(5))].join(','))
 }
 }
 if(old)for(const id of old.keys())if(!now.has(id))index.push('P'+id+',,,,,,,,,,removed,,')
 for(const [name,data] of [['parts',index],['mesh',bars],['plate-holes',holes]])files.push([name+'.csv',data.join('\r\n')])
 const summary=meshDelta(old?meshQuantities(old):new Map(),meshQuantities(now))
 files.push([old?'mesh-delta.csv':'mesh-quantities.csv',summary.csv])
 if(old){
 const delta=compareEnds(old,now)
 for(const r of delta.rows)if(r.holes)files.push(['changes/P'+r.id+'.svg',holeSVG(r)])
 files.push(['hole-changes.csv',delta.holeReport],['end-changes.csv',delta.csv],['bolt-delta.csv',['Diameter_mm,Length_mm,Net_count',...delta.changes.map(([k,n])=>k.replace(' × ',',')+','+n)].join('\r\n')])
 }
 for(const p of rows)if(p.matRule)files.push(['mesh/P'+p.mark+'.svg',meshSheet(p)],['mesh/P'+p.mark+'.dxf',meshDXF(p)])
 const groups=plateGroups(plates)
 files.push(['mesh-ACI-draft.csv',meshReview(rows)])
 files.push(['plate-mass.csv',massReport(groups)])
 files.push(['connection-review.csv',auditEnds(rows).csv])
 files.push(['end-plates.csv',schedule(groups)])
 for(const [i,g] of groups.entries())files.push(['types/EP'+(i+1)+'.svg',drawEnd(g.dims)],['types/EP'+(i+1)+'.dxf',endDXF(g.dims)])
 files.push(['frame-connectivity.csv',network(rows.filter(p=>p[0]<3).map(endpoints)).csv()])
 files.push(['REVIEW.txt','Draft only. No structural or machine approval. ACI screening assumes deformed shrinkage/temperature bars on rectangular slabs, both layers counted over full width per direction. Confirm applicability separately. No spacing, flexural or development checks. Mesh DXF: local 3D straight centerlines in mm about part center, M1/M2 by axis. No bends, laps, anchorage or openings. Mesh weights assume 7850 kg/m3. Without a previous model the baseline is empty. Plate drawings only for linked end rules without extra cuts or holes. Hole origin lower left, mm. Plate mass estimates use 7850 kg/m3, deducting model holes only. Bolts and welds excluded. Comparison by part mark, same project only.'])
 return files
}
export function studio({action,get,save,pack,download,jointRow,profiles}){
 const title=t('شبكات الجدران والبلاطات','Wall & slab mesh','רשתות לקירות ותקרות')
 function dialog(label){
 const box=document.createElement('dialog')
 box.style='width:min(440px,85vw);max-height:80dvh;overflow:auto;background:#f8fbfc;color:#14324a;padding:18px;border-radius:16px;border:0;line-height:1.6'
 const el=(tag,str='')=>{const e=document.createElement(tag);e.textContent=str;box.append(e);return e}
 const button=(s,f)=>{const b=el('button',s);b.style='padding:12px;background:#154965;color:white;margin:5px;border:0;border-radius:8px';b.onclick=f;return b}
 button('×',()=>box.close());el('strong',label)
 document.body.append(box);box.onclose=()=>box.remove();box.showModal()
 return {box,el,button}
 }
 if(save)slabUI({action,t,get,save,dialog})
 if(save)pocketsUI({action,t,get,save,dialog,download})
 if(save&&jointRow)buildingUI({action,t,get,save,jointRow,dialog,download,profiles})
 largeReview({action,t,dialog,download,project:pack&&save?{get,pack,save}:null})
 loftUI({action,t,dialog,download,get,save})
 if(save)splitUI({action,get,save,t,dialog,download})
 if(pack)auditUI({action,get,t,dialog,download})
 packageUI({dialog,t,action,download,pack})
 sealUI({action,dialog,t,download})
 evidenceUI({dialog,t,action})
 if(pack)registerUI({dialog,t,action,pack,download})
 const checksTitle=t('فحوص بنود هندسية','Engineering clause checks','בדיקות סעיפים הנדסיים')
 action(checksTitle,()=>{
 const {box}=dialog(checksTitle)
 const el=(tag,parent,text='')=>{const e=document.createElement(tag);e.textContent=text;parent.append(e);return e}
 const btn=(parent,label,fn)=>{const b=el('button',parent,label);b.style='padding:10px;margin:5px;background:#164961;color:white;border-radius:9px';b.onclick=fn;return b}
 standardsUI({parent:box,t,el,btn,download,rows:get(),pack}).open=true
 })
 networkUI({action,get,download,dialog,t,pack})
 action(title,()=>{
 const {box,el,button}=dialog(title),rows=get(),targets=rows.filter(eligible)
 el('p',t('تخطيط هندسي مستطيل بالملليمتر. لا يشمل الفتحات والتراكب والتثبيت. راجع أي تسليح يدوي مكرر.','Rectangular layout in mm. Excludes openings, laps and anchorage. Check for duplicate manual bars.','פריסה מלבנית במ״מ ללא פתחים, חפיפות ועיגון. בדקו כפילות עם זיון ידני.'))
 if(!targets.length){el('p',t('أضف جدارًا أو بلاطة أولًا','Add a wall or slab first','הוסיפו קיר או תקרה תחילה'));return}
 el('p',t('تتضمن حزمة المشروع فحص مساحة تسليح الانكماش والحرارة للبلاطات المستطيلة لكل اتجاه بجمع الطبقات. راجع انطباق البند والتباعد والتثبيت منفصلًا.','Project ZIP includes a slab shrinkage/temperature area screen per direction across layers. Verify applicability, spacing and anchorage separately.','חבילת הפרויקט כוללת בדיקת שטח זיון להתכווצות וטמפרטורה בתקרות לכל כיוון בסיכום השכבות. יש לבדוק תחולה, מרווחים ועיגון בנפרד.'))
 const scope=el('select')
 scope.style='padding:10px;width:100%'
 for(const [i,name] of [t('الكل','All','הכול'),t('الجدران','Walls','קירות'),t('البلاطات','Slabs','תקרות')].entries())scope.add(new Option(name,i))
 for(const p of targets)scope.add(new Option('P'+p.mark+' · '+p.slice(4,7).join(' × ')+' m','P'+p.mark))
 const fields=[t('الغطاء','Cover','כיסוי'),'Ø',t('تباعد قضبان X','X bar spacing','מרווח מוטות X'),t('الطبقات','Layers','שכבות'),t('تباعد قضبان Y/Z','Y/Z bar spacing','מרווח מוטות Y/Z')].map((name,i)=>{
 const label=el('label',name+' ');label.style='display:block;margin:9px'
 const input=document.createElement('input');input.style='width:92px;padding:6px';input.type='number';input.value=[30,12,150,2,150][i];label.append(input);return input})
 const out=el('pre');out.style='direction:ltr;white-space:pre-wrap;color:#164761'
 function run(mode){
 const rule=fields.map(e=>e.valueAsNumber),sel=scope.value
 let n=0,count=0,m=0,lines=[]
 const next=rows.map(p=>{
 if(!eligible(p)||!(sel==='0'||sel==='P'+p.mark||sel===(p.role?'1':'2')))return p
 n++
 if(mode==='remove'&&!p.matRule)return p
 const q=Object.assign(p.slice(),p,{stage:0,matRule:mode==='remove'?null:rule})
 const a=matPlan(q)
 if(a){count+=a.count;m+=a.meters;if(lines.length<12)lines.push('P'+p.mark+' · '+a.sets.map(b=>b.axis+' '+b.n+' @ '+b.pitch.toFixed(1)).join(' / ')+' × '+a.l)}
 return q
 })
 if(!n||!matBudget(next)){out.textContent=t('راجع الاختيار والسمك والتباعد. الحد 1000 قضيب للقطعة و50000 للمشروع.','Check scope, thickness and spacing. Max 1000 bars per part and 50000 total.','בדקו בחירה, עובי ומרווח. עד 1000 מוטות לרכיב ו-50000 בסך הכול.');return}
 out.textContent=n+' × P · '+count+' Ø · '+m.toFixed(2)+' m\n'+lines.join('\n')
 if(mode&&save(next))box.close()
 }
 scope.onchange=()=>{const r=targets.find(p=>'P'+p.mark===scope.value)?.matRule;if(r)fields.forEach((f,i)=>f.value=r[i]??r[2]);run()}
 fields.forEach(f=>f.oninput=()=>run());run()
 if(save){button(t('تطبيق','Apply','החלה'),()=>run('save'));button(t('إزالة الشبكة','Remove mesh','הסרת רשת'),()=>run('remove'))}
 })
 const compareLabel=t('مقارنة وصلات النهايات','Compare end plates','השוואת לוחות קצה')
 action(compareLabel,()=>{
 const {el,button}=dialog(compareLabel)
 el('p',t('اختر نسختين من model.json لنفس المشروع بأرقام قطع ثابتة. تُستبعد الصفائح ذات القص أو الثقوب الإضافية من فرق البراغي.','Choose two model.json versions of the same project with stable marks. Extra cuts or holes exclude that mark from bolt totals.','בחרו שתי גרסאות model.json מאותו פרויקט עם מספרי חלק קבועים. חלקים עם חיתוכים או חורים נוספים מוחרגים מסיכום הברגים.'))
 function input(label){el('div',label);const f=el('input');f.type='file';f.accept='.json';f.style='max-width:100%';return f}
 const first=input(t('السابق','Previous','קודם')),second=input(t('الجديد','New','חדש')+(pack?t(' أو اتركه فارغًا للمشروع المفتوح',' or leave blank for current model',' או השאירו ריק למודל הפתוח'):''))
 const names={added:t('جديد','Added','נוסף'),removed:t('محذوف','Removed','הוסר'),changed:t('تعديل مواصفات','Specification change','שינוי מפרט'),placement:t('تغيير موضع أو ارتباط','Position or link','מיקום או שיוך'),excluded:t('مستبعد','Excluded','מוחרג')}
 function showPlate(item,r){
 const panel=document.createElement('div')
 panel.innerHTML=holeSVG(r)
 panel.firstChild.style='display:block;width:100%;margin:8px 0'
 const labels={added:t('مضاف','Added','נוסף'),removed:t('محذوف','Removed','הוסר'),resized:t('تغيّر القطر','Diameter changed','שינוי קוטר'),same:t('ثابت','Unchanged','ללא שינוי')}
 for(const [key,color] of Object.entries({added:'#007c63',removed:'#c43635',resized:'#995700',same:'#536677'})){
 const count=r.holes.filter(h=>h.state===key).length
 if(!count)continue
 const span=document.createElement('span');span.style='display:inline-block;margin:4px;color:'+color
 span.textContent='● '+labels[key]+' '+count;panel.append(span)
 }
 for(const h of r.holes)if(h.state!=='same'){
 const row=document.createElement('div');row.dir='ltr';row.style='font-size:13px'
 row.textContent='X '+h.x+' · Y '+h.y+' · Ø '+(h.from??'—')+' → '+(h.to??'—');panel.append(row)
 }
 const save=document.createElement('button');save.textContent='↓ SVG · P'+r.id;save.onclick=()=>download('svg',holeSVG(r));panel.append(save)
 item.append(panel)
 }
 el('p',t('A السابق، B الجديد. الإحداثيات بالملم من مركز الصفيحة. انتقال الثقب يظهر كحذف وإضافة.','A previous, B new. Coordinates in mm from plate center. A moved hole appears as removal and addition.','A קודם, B חדש. קואורדינטות במ״מ ממרכז הלוח. הזזה מוצגת כהסרה והוספה.'))
 const example=el('details'),exampleTitle=document.createElement('summary')
 exampleTitle.textContent=t('مثال مرئي لتعديل الثقوب','Hole change example','דוגמה לשינוי קדחים');example.append(exampleTitle)
 const before=[260,440,16,2,2,180,320,20],after=[260,440,16,2,3,180,160,24]
 showPlate(example,{id:1,before,after,holes:holeDiff(before,after)})
 let result,seq=0
 const output=el('section')
 const run=button(t('قارن','Compare','השוואה'),async()=>{
 const token=++seq
 output.textContent='…';csv.disabled=holeBtn.disabled=true
 try{
 const files=[first.files[0],second.files[0]]
 if(!files[0]||(!files[1]&&!pack)||files.some(f=>f?.size>25e6))throw Error()
 const [a,b]=await Promise.all(files.map(f=>f?f.text():pack()))
 if(token!==seq)return
 result=compareEnds(snapshot(a),snapshot(b))
 const {rows,changes}=result
 output.textContent=t('عدد الفروق والاستبعادات','Changes and exclusions','שינויים והחרגות')+' '+rows.length
 const net=document.createElement('p')
 net.textContent=t('صافي البراغي حسب القطر والطول بالملم','Net bolts by diameter and length in mm','הפרש ברגים לפי קוטר ואורך במ״מ')
 output.append(net)
 for(const [size,n] of changes){const item=document.createElement('div');item.dir='ltr';item.textContent='Ø '+size+'   '+(n>0?'+':'')+n;output.append(item)}
 if(!changes.length)net.append(' · 0')
 for(const r of rows){
 const item=document.createElement('details'),header=document.createElement('summary')
 header.textContent='P'+r.id+' · '+names[r.status];item.append(header)
 if(r.holes)showPlate(item,r)
 for(const [k,x,y] of r.diff){const line=document.createElement('div');line.dir='ltr';line.textContent=k+'   '+(x===''?'—':x)+' → '+(y===''?'—':y);item.append(line)}
 output.append(item)
 }
 csv.disabled=holeBtn.disabled=false
 }catch{if(token===seq)output.textContent=t('تحقق من ملفات المشروع وأرقام القطع','Check project files and part marks','בדקו קבצים ומספרי חלקים')}
 })
 const holeBtn=button(t('↓ الثقوب CSV','↓ Holes CSV','↓ קדחים CSV'),()=>download('csv',result.holeReport))
 const csv=button('↓ CSV',()=>download('csv',result.csv));csv.disabled=holeBtn.disabled=true
 first.onchange=second.onchange=()=>{seq++;csv.disabled=holeBtn.disabled=true;output.replaceChildren()}
 })
 if(!pack)return
 const gateTitle=t('مراجعة الصفائح قبل التصنيع','Plate fabrication review','סקירת לוחות לפני ייצור')
 action(gateTitle,()=>{
 const {el,button}=dialog(gateTitle)
 const source=pack()
 el('p',t('للصفائح والوصلات الطرفية فقط. أدخل حدود الخلوص الصافي بالملم من مواصفات المشروع. الصفر يفحص التلامس والتداخل فقط.','Plates and end joints only. Enter project minimum clear distances in mm. Zero checks only contact and overlap.','לוחות וחיבורי קצה בלבד. הזינו מרווחים נקיים במ״מ לפי הפרויקט. אפס בודק מגע וחפיפה בלבד.'))
 function input(name,number=false){
 const label=el('label',name),v=document.createElement('input')
 label.style='display:block;margin:8px 0'
 v.style='width:95%;padding:8px;display:block';v.maxLength=150
 if(number){v.type='number';v.min=0;v.step='any';v.value=0}
 label.append(v);return v
 }
 const edge=input(t('الحافة','Edge','שפה'),true),gap=input(t('بين الفتحات','Between openings','בין פתחים'),true)
 el('p',t('مرجع يدوي للمراجعة. لا يتحقق من بنود الكود ولا يمنح اعتمادًا. ملفات NC1 نصية للمقارنة فقط.','Manual review reference. No code checks or certification. NC1 text for comparison only.','אסמכתה ידנית בלבד ללא בדיקת תקן או אישור. טקסט NC1 להשוואה בלבד.'))
 const code=el('select')
 for(const name of ['—','Eurocode','AISC','ACI','SI'])code.add(new Option(name,name))
 const clause=input(t('رقم المعيار والإصدار والبند','Standard, edition and clause','תקן מהדורה וסעיף')),owner=input(t('المراجع','Reviewer','בודק'))
 const use=el('input');use.type='checkbox'
 const caption=el('label',t('مقارنة بحدود الماكينة بالملم','Check machine limits in mm','בדיקת מגבלות מכונה במ״מ'))
 caption.prepend(use)
 const machine=input(t('طراز الماكينة والمتحكم','Machine and controller','מכונה ובקר'))
 const limits=['X max','Y max','T min','T max'].map(n=>input(n,true))
 const tools=input(t('أقطار الثقوب المتاحة مفصولة بفواصل','Available hole diameters, comma separated','קטרים זמינים מופרדים בפסיקים'))
 const zones=input(t('مناطق منع الحفر من أسفل يسار الصفيحة بالملم، اختيارية','Optional exclusion rectangles in mm from bottom left','אזורי איסור קידוח במ״מ משמאל למטה, אופציונלי'))
 zones.maxLength=2048
 zones.placeholder='X1,Y1,X2,Y2 ; X1,Y1,X2,Y2'
 const margin=input(t('هامش حول كل منطقة بالملم','Margin around each zone in mm','מרווח סביב כל אזור במ״מ'),true)
 el('p',t('يفحص الأبعاد والسماكة والأقطار بالاتجاه الحالي فقط. يرفض ملامسة الثقوب للمناطق المدخلة. لا يحاكي التثبيت أو مسار الأداة ولا يتصل بالماكينة.','Only dimensions, thickness and diameters in current orientation. Rejects holes touching entered zones. No clamp or toolpath simulation or machine connection.','בדיקת מידות עובי וקטרים בכיוון הנוכחי בלבד. מגע חור באזור חסום נפסל. אין בדיקת הידוק, מסלול או חיבור למכונה.'))
 let profile=null
 const info=el('p'),list=el('section')
 list.style='max-height:240px;overflow:auto;direction:ltr'
 let results=[]
 function refresh(){
 list.replaceChildren()
 try{
 for(const f of [machine,...limits,tools,zones,margin])f.parentNode.style.display=use.checked?'block':'none'
 results=gate(get(),edge.valueAsNumber,gap.valueAsNumber)
 profile=null
 if(use.checked){
 const [x,y,min,max]=limits.map(f=>f.valueAsNumber)
 profile={zones:parseZones(zones.value),margin:margin.valueAsNumber,machine:machine.value.trim(),x,y,min,max,tools:tools.value.split(/[,،;]/).map(Number)}
 if(!profile.machine)throw Error()
 results=screen(results,profile)
 }
 const count=results.filter(r=>r.text).length
 info.textContent=t('مسودات للمراجعة','Review drafts','טיוטות לבדיקה')+' '+count+' / '+results.length
 for(const {item,state,flags} of results){
 const row=document.createElement('details'),head=document.createElement('summary')
 head.textContent=item.key+' · '+state+' · '+flags.length
 head.style.color=state==='REVIEW'?'#184264':'#a3321c';row.append(head)
 for(const [a,b,v,l] of flags){const line=document.createElement('div');line.textContent=a+' / '+b+' · '+v.toFixed(3)+' mm · min '+l;row.append(line)}
 row.ontoggle=()=>{
 if(!row.open||row.querySelector('svg')||!row.isConnected)return
 const chart=platePlot({item,state,flags},profile)
 const wrap=document.createElement('div');wrap.innerHTML=chart;row.append(wrap)
 const exportView=document.createElement('button');exportView.textContent='↓ '+item.key+' SVG'
 exportView.onclick=()=>download('svg',chart);row.append(exportView)
 }
 list.append(row)
 }
 save.disabled=!results.length
 }catch(e){save.disabled=true;info.textContent='⚠ mm '+(e.message==='X1,Y1,X2,Y2'?e.message:'')}
 }
 const save=button('↓ ZIP',async()=>{
 try{
 if(pack()!==source)throw Error()
 const files=gateFiles(results,+edge.value,+gap.value)
 const log={machineProfile:profile,status:'UNVERIFIED',standard:code.value,reference:clause.value,reviewer:owner.value,edge_mm:+edge.value,gap_mm:+gap.value,created:new Date().toISOString()}
 log.sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(source))),n=>n.toString(16).padStart(2,'0')).join('')
 files.push(['model.json',source],['review.json',JSON.stringify(log,null,2)],['README.txt','Review only. No machine approval or structural code verification. NC1 text is a per-piece draft. Plates with extra cuts, missing grades, failed checks or clearance issues have no draft.'])
 files.push(['manifest.json',await evidence(files)])
 download('zip',zip(files))
 }catch{info.textContent=t('أعد فتح المراجعة','Reopen review','פתחו מחדש את הסקירה')}
 })
 for(const f of [edge,gap,use,machine,...limits,tools,zones,margin])f.oninput=refresh
 refresh()
 })
 const label=t('حزمة مراجعة المشروع','Project review package','חבילת סקירת פרויקט')
 action(label,()=>{
 const {el,button}=dialog(label)
 el('p',t('نسخة النموذج وحصر الشبكات ورسومات صفائح النهايات الذكية دون قص أو ثقوب إضافية. للمراجعة فقط. للمقارنة اختر model.json سابقًا لنفس المشروع حسب رقم القطعة.','Model, mesh schedule and smart end plates without extra cuts or holes. Review only. Optionally compare by mark with a previous model.json from this project.','מודל, רשתות ולוחות קצה חכמים ללא חיתוכים או חורים נוספים. לבדיקה בלבד. להשוואה לפי מספר חלק בחרו model.json קודם מאותו פרויקט.'))
 const f=el('input');f.type='file';f.accept='.json'
 el('p',t('تسليح الشبكات: محاور ثلاثية الأبعاد DXF محلية بالملم حول مركز القطعة. يضيف النموذج السابق فروق الكميات والأوزان التقديرية.','Mesh DXF uses local 3D centerlines in mm about each part center. A previous model adds quantity and estimated mass differences.','קווי מרכז תלת ממדיים של הרשת ב-DXF במ״מ סביב מרכז הרכיב. מודל קודם מוסיף שינויי כמות ומשקל משוער.'))
 const status=el('p')
 button('↓ ZIP',async()=>{try{
 const file=f.files[0];if(file?.size>25e6)throw Error()
 const old=file?snapshot(await file.text()):null
 const source=pack(),files=bundle(get(),source,old)
 const totals=meshDelta(old?meshQuantities(old):new Map(),meshQuantities(snapshot(source))).totals
 download('zip',zip(files))
 status.textContent='✓ ZIP · '+t('الشبكات','Mesh','רשתות')+' · '+totals[1]+' Ø · '+totals[4].toFixed(2)+' m · ≈ '+totals[7].toFixed(2)+' kg'+(old?' · Δ '+totals[8].toFixed(2)+' kg':'')
 }catch{status.textContent='⚠ model.json'}})
 })
}
