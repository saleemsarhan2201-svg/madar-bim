import {checksum} from './reviewZip.js'
import {reviewFile,batchPanel} from './fileReview.js'
import {verifyNC} from './ncAudit.js'
import {contours,polygonChecks} from './clearances.js'
import {miterEdges} from './sections.js'
import {pdf} from './sheets.js'
import {fixtures} from './fabrication.js'
import {inventory,mm} from './cutting.js'
const round=v=>+v.toFixed(4)
const enc=new TextEncoder()
export function zip(files){
 const chunks=[],directory=[]
 let offset=0
 function record(...values){
 const bytes=[]
 for(let v of values){
 const n=Array.isArray(v)?4:2
 let k=Number(v)
 for(let j=0;j<n;j++){bytes.push(k&255);k>>>=8}
 }
 return Uint8Array.from(bytes)
 }
 for(const [name,content] of files){
 const bytes=enc.encode(content),title=enc.encode(name)
 const common=[20,2048,0,0,33,[checksum(bytes)],[bytes.length],[bytes.length],title.length,0]
 const local=record([0x04034b50],...common)
 chunks.push(local,title,bytes)
 directory.push(record([0x02014b50],20,...common,0,0,0,[0],[offset]),title)
 offset+=local.length+title.length+bytes.length
 }
 const central=new Blob(directory)
 return new Blob([...chunks,central,record([0x06054b50],0,0,files.length,files.length,[central.size],[offset],0)],{type:'application/zip'})
}
export function sheets(rows,ref){
 const map=new Map()
 for(const p of rows){
 if(![0,1,2,4,7,8].includes(p[0]))continue
 const key=ref.byMark.get(p.mark)
 if(!map.has(key)){
 const plate=p[0]>=4
 const item={p,key,plate,parts:[],holes:[]}
 if(plate){
 const {width,height,thickness,holes}=inventory([p],fixtures).plates[0]
 Object.assign(item,{w:width,h:height,d:thickness,holes:holes.map(([u,v,d])=>[round(width/2+u),round(height/2+v),d])})
 }else{
 const [w,h,d]=[[5,6,4],[4,5,6],[6,5,4]][p[0]].map(i=>mm(p[i]))
 Object.assign(item,{w,h,d})
 }
 map.set(key,item)
 }
 map.get(key).parts.push(p)
 }
 return [...map.values()].sort((a,b)=>a.key.localeCompare(b.key,'en',{numeric:true}))
}
export function inspectPlate({holes,w,h,p},edge,gap){
 const issues=[],flag=new Set()
 function check(i,j,value,limit){
 const actual=round(value)
 if(actual>0&&actual>=limit)return
 issues.push({i,j,actual,limit})
 flag.add(i)
 if(j!=null)flag.add(j)
 }
 holes.forEach(([x,y,d],i)=>{
 check(i,null,Math.min(x,w-x,y,h-y)-d/2,edge)
 for(let j=0;j<i;j++){
 const [a,b,e]=holes[j]
 check(i,j,Math.hypot(x-a,y-b)-(d+e)/2,gap)
 }
 })
 for(const r of polygonChecks(w,h,holes,contours(p?.windowCut),edge,gap)){
 issues.push(r);flag.add(r.i);if(r.j!==null)flag.add(r.j)
 }
 return {issues,flag}
}
export function packet({open,rows,ref,t,profiles,body,el,line,btn,pick,table,csv,download,exportDXF}){
 const all=sheets(rows,ref)
 const bar=line(body)
 const kind=pick(bar,[t('كل الأنواع','All types','כל הסוגים'),t('صفائح','Plates','פלטות'),t('أعمدة وكمرات','Columns and beams','עמודים וקורות')])
 const search=el('input',bar);search.type='search';search.placeholder='F001 / P1 / A1 / S355…'
 const status=el('p',body,'','result')
 el('p',body,t('ورقة لكل نوع F. ابحث برقم القطعة أو التجميع لتحديد الكمية. تشمل صفائح الوصلات والقواعد دون باقي مكوناتها. الأبعاد محلية بالملليمتر.','One sheet per F mark. Search part or assembly marks to limit quantities. Only the plate is included for joints and footings. Local dimensions in mm.','גיליון לכל סימן F. חיפוש לפי רכיב או מכלול מגביל כמויות. בחיבורים ויסודות מוצגת הפלטה בלבד. מידות מקומיות במ״מ.'))
 const audit=line(body)
 function limit(label,id){
 const field=el('input',el('label',audit,label+' '))
 Object.assign(field,{type:'number',step:'any',min:'0',value:'0',id})
 field.style.width='78px'
 field.oninput=refresh
 return field
 }
 const edge=limit(t('الخلوص عن الحافة (مم)','Edge clearance (mm)','מרווח מהקצה (מ״מ)'),'edgeMin')
 const gap=limit(t('الخلوص بين الفتحات (مم)','Opening clearance (mm)','מרווח בין פתחים (מ״מ)'),'gapMin')
 const notice=el('p',body,'','warn')
 if(rows.some(p=>p.windowCut))el('p',body,t('يشمل الفحص الفتحات المضلعة C والثقوب الدائرية H. الإحداثيات من الزاوية السفلية اليسرى.','Checks cover polygon openings C and circular holes H. Coordinates from bottom left.','הבדיקה כוללת פתחים C וקדחים H. ראשית משמאל למטה.'))
 const jump=pick(audit,[])
 const cols=['F','Qty','Hole','Against','Clear mm','Minimum mm','P']
 let report=[]
 const log=btn(audit,t('تقرير الفحص CSV','Check CSV','דוח בדיקה CSV'),()=>csv([cols,...report]))
 jump.onchange=()=>{if(jump.value!==''){page.value=jump.value.split(':')[0];page.onchange()}}
 const controls=line(body),page=pick(controls,[]),range=pick(controls,[]),cv=el('canvas',body)
 cv.width=2240;cv.height=1584
 const list=el('div',body),result=el('p',body,'','warn')
 const heading=['F','Profile','L / W mm','H mm','B / T mm','Grade','Finish','Qty','Holes / pc','P','Start deg','End deg','+Depth mm','-Depth mm','Side start deg','Side end deg','Back +Depth mm','Back -Depth mm']
 const plateName=t('صفيحة','Plate','פלטה')
 let pages=[],entries=[],records=[]
 const selected=()=>pages[+page.value]
 function paint(pg,index,canvas){
 const {item:r,first}=pg,{p,w,h,d,holes,parts}=r
 const c=canvas.getContext('2d')
 c.setTransform(2,0,0,2,0,0);c.direction='ltr'
 const ink='#14354a',teal='#096c68',pale='#d6ebe9'
 function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
 function text(x,y,s,n=15,col=ink,max=1000,align='center'){
 c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;c.font='600 '+n+'px Arial,sans-serif';c.fillText(String(s),x,y,max)
 }
 function path(pts,color=ink){
 c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=color;c.lineWidth=1.3;c.stroke()
 }
 function dimension(x,y,length,v){
 path([[x,y],[x+length,y]])
 for(let a of [x,x+length])path([[a-4,y+5],[a+4,y-5]])
 text(x+length/2,y-15,v,15,teal)
 }
 box(0,0,1120,792,'white');box(22,22,1076,72,ink)
 text(46,58,'MADAR    /    '+r.key,24,'white',270,'left')
 text(557,58,r.plate?plateName+'   '+w+' × '+h+' × '+d+' mm':(p[7]||'RECT '+d+' × '+h)+'    /    L '+w+' mm',20,'white',470)
 text(1072,58,'× '+parts.length+'     |     '+(index+1)+' / '+pages.length,19,'white',228,'right')
 text(45,122,(p.grade||'—')+'    /    '+(p.finish||'—'),17,ink,380,'left')
 const codes=parts.map(a=>'P'+a.mark)
 text(1070,122,codes.slice(0,10).join('   ')+(codes.length>10?'   +'+(codes.length-10):''),14,ink,610,'right')
 const f=Math.min(540/w,384/h),X=365-w*f/2,Y=398-h*f/2
 box(40,153,630,495,'#f5f9fb');if(p.miter){
 const [a,b,c1,d1]=miterEdges(p).map(x=>x*1000)
 c.beginPath();c.moveTo(X+a*f,Y);c.lineTo(X+b*f,Y);c.lineTo(X+c1*f,Y+h*f);c.lineTo(X+d1*f,Y+h*f);c.closePath();c.fillStyle=pale;c.fill();c.strokeStyle=ink;c.stroke()
 if(p.miter.length===4){
 const [u,v,x,y]=miterEdges(p,-.5).map(n=>n*1000)
 c.setLineDash([7,4]);path([[X+u*f,Y],[X+v*f,Y],[X+x*f,Y+h*f],[X+y*f,Y+h*f],[X+u*f,Y]],'#bc5015');c.setLineDash([])
 text(350,642,'γ '+p.miter[2]+'°    δ '+p.miter[3]+'°     '+round(v-u)+' / '+round(x-y)+' mm',14,'#bc5015',570)
 }
 const axis=p[0]===0?'Z':'Y'
 text(350,617,'α '+p.miter[0]+'°    β '+p.miter[1]+'°     +'+axis+' '+round(b-a)+'    −'+axis+' '+round(c1-d1)+' mm',15,teal,600)
 }else{
 box(X,Y,w*f,h*f,pale)
 path([[X,Y],[X+w*f,Y],[X+w*f,Y+h*f],[X,Y+h*f],[X,Y]])
 }
 dimension(X,Y-17,w*f,w)
 c.save();c.translate(X-14,Y+h*f);c.rotate(-Math.PI/2);dimension(0,0,h*f,h);c.restore()
 if(r.plate){
 const loops=contours(p.windowCut)
 loops.forEach((v,n)=>{
 const id='C'+(n+1),bad=r.flag.has(id)
 c.beginPath();for(const [x,y] of v)c.lineTo(X+(x+w/2)*f,Y+(h/2-y)*f)
 c.closePath();c.fillStyle=bad?'#ffd7d2':'white';c.fill();c.strokeStyle=bad?'#ba2e19':ink;c.stroke()
 text(X+(v[0][0]+w/2)*f,Y+(h/2-v[0][1])*f-8,id,12,bad?'#ba2e19':ink)
 })
 const xs=[725,823,935,1036]
 box(690,153,391,40,teal)
 ;['ID','X','Y','Ø'].forEach((v,j)=>text(xs[j],174,v,16,'white'))
 holes.forEach(([u,v,diam],i)=>{
 const active=i>=first&&i<first+12,a=X+u*f,b=Y+(h-v)*f
 c.beginPath();c.arc(a,b,diam*f/2,0,2*Math.PI);c.fillStyle='white';c.fill();c.strokeStyle=r.flag.has(i)?'#c52a27':active?ink:'#b8c4c9';c.stroke()
 if(active){
 const top=193+37*(i-first)
 box(690,top,391,37,r.flag.has(i)?'#ffded9':i%2?'#eef5f7':'#f8fbfc')
 ;['H'+(i+1),u,v,diam].forEach((v,j)=>text(xs[j],top+19,v,14,ink,85))
 text(a,b-diam*f/2-9,'H'+(i+1),12,teal)
 }
 })
 const vertices=loops.flatMap((v,n)=>v.map(([x,y],j)=>['C'+(n+1)+'.'+(j+1),round(x+w/2),round(y+h/2),'—']))
 vertices.forEach((row,k)=>{
 const i=holes.length+k
 if(i<first||i>=first+12)return
 const top=193+37*(i-first),bad=r.flag.has(row[0].split('.')[0])
 box(690,top,391,37,bad?'#ffded9':i%2?'#eef5f7':'#f8fbfc')
 row.forEach((v,j)=>text(xs[j],top+19,v,14,ink,85))
 })
 if(!vertices.length&&!holes.length)text(880,245,t('دون ثقوب','No holes','ללא קדחים'))
 text(353,626,'(0,0)  ↙     X →    Y ↑       /       T '+d+' mm')
 }else{
 const section=profiles[p[7]],sf=Math.min(232/d,230/h),W=d*sf,H=h*sf,x=880-W/2,y=358-H/2
 const tw=(section?.[2]||d)*sf,tf=(section?.[3]||h)*sf
 if(p[7]?.startsWith('CHS')){
 c.beginPath();c.arc(880,358,(W-tw)/2,0,Math.PI*2);c.strokeStyle=teal;c.lineWidth=tw;c.stroke()
 }else if(!section)box(x,y,W,H,teal)
 else{
 box(x,y,W,tf,teal);box(x,y+H-tf,W,tf,teal)
 box(/^(RHS|UPN)/.test(p[7])?x:880-tw/2,y,tw,H,teal)
 if(p[7].startsWith('RHS'))box(x+W-tw,y,tw,H,teal)
 }
 dimension(x,y-18,W,d)
 text(880,537,'H '+h+'   /   B '+d+' mm',16)
 if(section){
 text(880,576,'tw '+section[2]+'   /   tf '+section[3]+' mm')
 text(880,610,section[4]+' kg/m   ·   ≈ '+round(w*section[4]/1000)+' kg')
 }
 }
 path([[40,675],[1080,675]])
 text(560,703,r.plate?t('H ثقب، C فتحة ونقطة. الأصل أسفل اليسار.','H = hole, C = opening.vertex. Origin at lower left.','H קדח, C פתח ונקודה. ראשית משמאל למטה.'):t('غلاف طولي ومقطع اسمي دون تفاصيل الوصلات.','Longitudinal envelope and nominal section, excluding connections.','מעטפת אורך וחתך נומינלי ללא חיבורים.'))
 if(r.flag.size)text(560,727,t('الأحمر يشير إلى مخالفة الخلوص','Red indicates a clearance issue','אדום מציין חריגת מרווח')+' · '+edge.value+' / '+gap.value+' mm',14,'#bb241e')
 text(560,750,t('للمراجعة فقط. لا تستخرج القياسات من الرسم.','Review only. Do not scale from drawing.','לבדיקה בלבד. אין למדוד מהציור.'),16,'#9f4722')
 }
 const pdfBtn=btn(controls,'PDF',async()=>{
 const start=Number(range.value),stop=Math.min(start+40,pages.length),images=[],canvas=document.createElement('canvas')
 canvas.width=cv.width;canvas.height=cv.height
 const locked=[...body.querySelectorAll('select,input,button')].filter(b=>!b.disabled)
 locked.forEach(b=>b.disabled=true)
 try{
 for(let i=start;i<stop;i++){
 if(!cv.isConnected||!cv.closest('dialog')?.open)return
 result.textContent='PDF   '+(i+1)+' / '+stop
 paint(pages[i],i,canvas)
 const jpg=await new Promise(done=>canvas.toBlob(done,'image/jpeg',.94))
 if(!jpg)throw Error()
 images.push(jpg)
 }
 download('pdf',pdf(images,cv.width,cv.height));result.textContent=''
 }catch{result.textContent=t('تعذر التصدير','Export failed','הייצוא נכשל')}finally{locked.forEach(b=>b.disabled=false)}
 },true)
 const bill=btn(controls,'CSV',()=>csv([heading,...records]))
 const coords=btn(controls,t('إحداثيات الفتحات CSV','Opening coordinates CSV','קואורדינטות פתחים CSV'),()=>{
 const data=[['F','Qty','Opening','Vertex','X mm','Y mm','Diameter mm','Area mm2','Perimeter mm']]
 for(const {key,parts,p,holes,w,h} of entries.filter(v=>v.plate)){
 holes.forEach(([x,y,d],i)=>data.push([key,parts.length,'H'+(i+1),'',x,y,d,round(Math.PI*d*d/4),round(Math.PI*d)]))
 contours(p.windowCut).forEach((v,i)=>{
 let area=0,length=0
 v.forEach(([x,y],j)=>{const [u,z]=v[(j+1)%v.length];area+=x*z-u*y;length+=Math.hypot(u-x,z-y)})
 v.forEach(([x,y],j)=>data.push([key,parts.length,'C'+(i+1),j+1,round(x+w/2),round(y+h/2),'',j?'':round(Math.abs(area)/2),j?'':round(length)]))
 })
 }
 csv(data)
 })
 const archive=btn(controls,'DXF · ZIP',()=>{
 const files=[],index=['Mark,File,W mm,H mm,T mm,Grade,Finish,Qty,Holes,Part IDs']
 for(const r of entries.filter(r=>r.plate)){
 const {key,w,h,d,p,holes,parts}=r,name=key+'.dxf'
 const lines=[[4,0,0,w,0],[4,w,0,w,h],[4,w,h,0,h],[4,0,h,0,0]]
 for(const v of contours(p.windowCut))v.forEach(([x,y],i)=>{const [a,b]=v[(i+1)%v.length];lines.push([4,x+w/2,y+h/2,a+w/2,b+h/2])})
 files.push([name,exportDXF(lines,holes,true)])
 index.push([key,name,w,h,d,p.grade,p.finish,parts.length,holes.length,parts.map(a=>'P'+a.mark).join(' ')].join(','))
 }
 files.push(['index.csv',index.join('\r\n')])
 download('zip',zip(files))
 })
 el('p',body,t('ZIP للصفائح فقط، ملف DXF لكل نوع وفهرس كميات. PDF على دفعات حتى 40 صفحة.','ZIP includes one DXF per plate type and a quantity index. PDF batches up to 40 pages.','ZIP עם DXF לכל סוג פלטה ואינדקס כמויות. PDF עד 40 עמודים בקבוצה.'))
 const nc=btn(controls,'DSTV · NC1 · ZIP',()=>{
 const review=['Type,Qty,BO,Model hole,X mm,Y mm,Diameter mm,Status']
 const files=[['REVIEW.txt','Geometry review only. Not validated for any controller. Check face, origin, grade, holes and dimensions independently.']]
 for(const {key,w,h,d,p,holes,parts} of entries.filter(r=>r.plate)){
 const {text,order,num}=reviewFile({key,w,h,d,p,holes,parts})
 let verified=false
 try{verified=verifyNC(text,w,h,order,+edge.value,+gap.value)}catch{}
 if(!verified){
 notice.textContent=key+' · '+t('توقف التصدير بعد إعادة فحص الإحداثيات والخلوص بدقة الملف','Export stopped after coordinate and clearance round-trip check','הייצוא נעצר לאחר בדיקה חוזרת של קואורדינטות ומרווחים')
 return
 }
 review.push([key,parts.length,'AK','','','','','RECTANGLE REVIEW'].join(','))
 order.forEach(({v,i},j)=>review.push([key,parts.length,j+1,'H'+(i+1),...v.map(num),'COORDINATES REVIEW'].join(',')))
 files.push([key+'.nc1',text])
 }
 files.push(['operations.csv',review.join('\r\n')])
 download('zip',zip(files))
 })
 el('p',body,t('NC1 تجريبي للصفائح المستطيلة ذات خامة محددة وثقوب دائرية فقط. للمراجعة دون تشغيل الماكينة.','Experimental NC1 for rectangular plates with assigned grade and circular holes only. Review only, not machine ready.','NC1 ניסיוני לפלטות מלבניות עם חומר מוגדר וקדחים עגולים בלבד. לבדיקה בלבד ולא להפעלת מכונה.'),'warn')
 function cutData(p){
 const [a,b,c,d]=miterEdges(p)
 const [u,v,x,y]=miterEdges(p,-.5)
 return [...p.miter.slice(0,2),round((b-a)*1000),round((c-d)*1000),p.miter[2]||0,p.miter[3]||0,round((v-u)*1000),round((x-y)*1000)]
 }
 const resetReview=batchPanel({open,body,rows,ref,profiles,t,el,btn,line,csv,table,edge,gap,getEntries:()=>entries.filter(r=>r.plate)})
 function refresh(){
 resetReview()
 const q=search.value.trim().toUpperCase()
 entries=[]
 for(const r of all){
 if(kind.value==='1'&&!r.plate||kind.value==='2'&&r.plate)continue
 const parts=r.parts.filter(p=>[r.key,'P'+p.mark,p.group?'A'+p.group:'',p.grade,p.finish,p[7]].some(v=>v&&(q.match(/^[PAF]\d+$/)?v===q:v.toUpperCase().includes(q))))
 if(parts.length)entries.push({...r,parts})
 }
 pages=entries.flatMap(item=>Array.from({length:Math.max(1,Math.ceil((item.holes.length+contours(item.p.windowCut).reduce((s,v)=>s+v.length,0))/12))},(_,i)=>({item,first:12*i})))
 page.replaceChildren();range.replaceChildren()
 pages.forEach(({item,first},i)=>page.add(new Option((i+1)+' · '+item.key+(first?' / #'+(first+1):''),i)))
 for(let i=0;i<pages.length;i+=40)range.add(new Option('PDF '+(i+1)+' – '+Math.min(i+40,pages.length),i))
 range.hidden=pages.length<=40
 records=entries.map(({key,p,plate,w,h,d,parts,holes})=>[key,plate?'PL':p[7]||'RECT',w,h,d,p.grade||'—',p.finish||'—',parts.length,holes.length,parts.map(a=>'P'+a.mark).join(' '),...(p.miter?cutData(p):Array(8).fill(''))])
 const invalid=[edge,gap].some(x=>!x.value||!x.validity.valid)
 report=[]
 jump.replaceChildren(new Option(t('انتقل إلى مخالفة','Go to issue','מעבר לחריגה'),''))
 for(const r of entries){
 Object.assign(r,inspectPlate(r,+edge.value,+gap.value))
 if(!r.issues.length)continue
 const start=pages.findIndex(pg=>pg.item===r)
 const ids=r.parts.map(a=>'P'+a.mark).join(' ')
 for(const {i,j,actual,limit} of r.issues){
 const tag=x=>typeof x==='string'?x:'H'+(x+1)
 const against=j==null?'EDGE':tag(j)
 const offset=typeof i==='number'?i:r.holes.length+contours(r.p.windowCut).slice(0,Number(i.slice(1))-1).reduce((s,v)=>s+v.length,0)
 report.push([r.key,r.parts.length,tag(i),against,actual,limit,ids])
 if(report.length<=500)jump.add(new Option(r.key+' · '+tag(i)+' / '+against+' · '+actual+' mm', (start+Math.floor(offset/12))+':'+report.length))
 }
 }
 notice.textContent=invalid?t('أدخل قيمًا غير سالبة','Enter nonnegative values','יש להזין ערכים לא שליליים'):t('مخالفات الخلوص حسب النوع','Clearance issues by type','חריגות מרווח לפי סוג')+' · '+report.length+' — '+t('الصفر يفحص التلامس والتداخل فقط. يُعلّق ZIP عند وجود مخالفات.','Zero checks contact and overlap only. Issues block ZIP.','אפס בודק מגע וחפיפה בלבד. חריגות חוסמות ZIP.')+(report.length>500?' (500 / '+report.length+')':'')
 jump.disabled=log.disabled=invalid||!report.length
 status.textContent='F · '+entries.length+'    /    P · '+entries.reduce((s,r)=>s+r.parts.length,0)+'    /    PDF · '+pages.length
 coords.disabled=!entries.some(r=>r.plate&&(r.p.windowCut||r.holes.length))
 archive.disabled=invalid||report.length>0||!entries.some(r=>r.plate)
 nc.disabled=archive.disabled||entries.some(r=>r.plate&&(!r.p.grade||r.p.windowCut))
 bill.disabled=pdfBtn.disabled=invalid||!pages.length;cv.style.display=pages.length?'block':'none'
 if(pages.length)paint(pages[0],0,cv)
 list.replaceChildren(table(heading,records))
 }
 page.onchange=()=>{range.value=String(Math.floor(+page.value/40)*40);paint(selected(),+page.value,cv)}
 range.onchange=()=>{page.value=range.value;page.onchange()}
 search.oninput=kind.onchange=refresh;refresh()
}
