import {Euler,Vector3} from './three.module.js'
export function endpoints(p){
 const k=p[0],mid=new Vector3(p[1],p[2]+p[5]/2,p[3])
 const r=new Euler(0,(p.angle||0)*Math.PI/180,(p.pitch||0)*Math.PI/180,'YXZ')
 const a=new Vector3().setComponent([1,0,2][k],p[[5,4,6][k]]/2).applyEuler(r)
 return [p.mark,...mid.clone().sub(a).toArray(),...mid.add(a).toArray()]
}
export function* readAxes(text){
 let start=0
 while(start<text.length){
 const end=text.indexOf('\n',start),line=text.slice(start,end<0?text.length:end).trim()
 start=end<0?text.length:end+1
 if(!line||line==='P,X1,Y1,Z1,X2,Y2,Z2')continue
 const fields=line.split(',')
 if(fields.length!==7||fields.some(f=>!f.trim()))throw Error('CSV')
 yield fields.map(Number)
 }
}
export function network(input){
 const ids=new Map(),marks=new Set(),pairs=new Map(),parent=[],degree=[],records=[],problems=[]
 function node(x,y,z){
 const key=[x,y,z].map(v=>Math.round(v*1e6)).join(',')
 if(!ids.has(key)){parent.push(ids.size);degree.push(0);ids.set(key,ids.size)}
 return ids.get(key)
 }
 function root(a){while(parent[a]!==a){parent[a]=parent[parent[a]];a=parent[a]}return a}
 for(const row of input){
 const [p,x,y,z,u,v,w]=row
 if(records.length>=200000||row.length!==7||!row.every(Number.isFinite)||row.slice(1).some(n=>Math.abs(n)>1e6)||!Number.isSafeInteger(p)||p<1||marks.has(p))throw Error('P / XYZ')
 marks.add(p)
 const a=node(x,y,z),b=node(u,v,w),key=Math.min(a,b)*400001+Math.max(a,b)
 let issue=''
 if(a===b)issue='ZERO'
 else if(pairs.has(key))issue='DUPLICATE P'+pairs.get(key)
 else{pairs.set(key,p);degree[a]++;degree[b]++;parent[root(a)]=root(b)}
 if(issue)problems.push([p,issue])
 records.push([p,a,b,issue])
 }
 const components=new Map()
 for(let i=0;i<parent.length;i++){
 const r=root(i);if(!components.has(r))components.set(r,components.size+1)
 }
 return {nodes:ids.size,count:records.length,groups:components.size,tips:degree.filter(n=>n===1).length,problems,
 csv:()=>['P,Component,StartNode,EndNode,StartDegree,EndDegree,Issue',...records.map(([p,a,b,msg])=>[p,components.get(root(a)),a+1,b+1,degree[a],degree[b],msg].join(','))].join('\r\n')}
}
export function networkUI({action,get,download,dialog,t,pack}){
 const title=t('اتصال الإطار ثلاثي الأبعاد','3D frame connectivity','קישוריות מסגרת תלת ממדית')
 action(title,()=>{
 const {box,el,button}=dialog(title)
 el('p',t('يفحص تطابق نهايات المحاور بعد التقريب إلى 6 منازل بالمتر. التقاطعات الداخلية والمساند والثبات خارج الفحص. حتى 200 ألف محور من CSV.','Endpoint matching at six decimals in meters. Excludes interior crossings, supports and stability. Up to 200,000 CSV axes.','התאמת קצוות בשש ספרות אחרי הנקודה במטרים. ללא חציות פנימיות, סמכים ויציבות. עד 200,000 צירים מקובץ CSV.'))
 el('code','P,X1,Y1,Z1,X2,Y2,Z2').dir='ltr'
 const f=el('input');f.type='file';f.accept='.csv';f.style='max-width:100%;margin:12px 0'
 const out=el('p')
 let result,worker
 function stop(){
 worker?.terminate();worker=null;cancel.disabled=true
 }
 const cancel=button(t('إلغاء فحص الملف','Cancel file check','ביטול בדיקת קובץ'),()=>{
 stop();out.textContent=t('أُلغي الفحص','Cancelled','בוטל');f.value=''
 })
 cancel.disabled=true
 box.addEventListener('close',stop)
 function run(axes,ready){
 stop()
 try{
 result=ready||network(axes)
 const {nodes,count,groups,tips,problems}=result
 out.style='white-space:pre-line'
 out.textContent=[t('المحاور','Axes','צירים')+' '+count,t('العقد','Nodes','צמתים')+' '+nodes,t('المجموعات المتصلة','Connected groups','קבוצות קשירות')+' '+groups,t('نهايات منفردة','Single ends','קצוות בודדים')+' '+tips,t('محاور مكررة أو صفرية','Duplicate or zero axes','צירים כפולים או אפסיים')+' '+(result.issues??problems.length),...problems.slice(0,15).map(([p,s])=>'P'+p+' · '+s)].join('\n')
 save.disabled=!count
 }catch{fail()}
 }
 function fail(){out.textContent=t('راجع الأعمدة والأرقام الفريدة وحد المحاور','Check columns, unique marks and axis limit','בדקו עמודות, מספרים ייחודיים ומגבלת צירים');save.disabled=true}
 const model=()=>get().filter(p=>p[0]<3).map(endpoints)
 if(pack){
 button(t('افحص المشروع','Check project','בדיקת פרויקט'),()=>run(model()))
 button('↓ XYZ CSV',()=>download('csv',['P,X1,Y1,Z1,X2,Y2,Z2',...model().map(r=>r.join(','))].join('\r\n')))
 }
 button(t('مثال','Example','דוגמה'),()=>run([[1,0,0,0,0,3,0],[2,0,3,0,5,3,0],[3,5,3,0,0,3,0],[4,9,0,0,9,3,0]]))
 const save=button('↓ CSV',()=>download('csv',result.bytes??result.csv()));save.disabled=true
 f.onchange=async()=>{
 stop();save.disabled=true;result=null
 const file=f.files[0]
 if(!file||file.size>50e6)return fail()
 out.textContent='…'
 if(location.protocol==='file:'||!window.Worker){
 try{const text=await file.text();if(f.files[0]===file)run(readAxes(text))}catch{fail()}
 return
 }
 try{
 const job=worker=new Worker(new URL('./networkWorker.js',import.meta.url),{type:'module'})
 cancel.disabled=false
 job.onmessage=({data})=>{
 if(worker!==job)return
 if(data.error){stop();fail();return}
 if(data.progress){out.textContent=t('محاور مقروءة','Axes read','צירים שנקראו')+' · '+data.progress;return}
 run(null,data)
 }
 job.onerror=()=>{if(worker===job){stop();fail()}}
 job.postMessage(file)
 }catch{stop();fail()}
 }
 if(pack)run(model())
 })
}
