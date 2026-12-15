import * as T from './three.module.js'
import {mergeGeometries} from './merge.js'
const t=(ar,en,he)=>({ar,en,he})[document.documentElement.lang]
export function cage(p){
 if(p[0]>2||p[7]||p.miter||!Array.isArray(p.cage)||p.cage.length!==4||!p.cage.every(n=>Number.isFinite(n)&&n>=1&&n<=5000))return null
 const [cover,d,e,spacing]=p.cage
 const [L,W,H]=[[5,4,6],[4,6,5],[6,4,5]][p[0]].map(k=>p[k]*1000)
 const w=W-2*cover-e,h=H-2*cover-e,l=L-2*cover
 const n=Math.ceil((l-e)/spacing)+1
 if(Math.min(w,h)<=e+2*d||l<=2*e||n<2||n>300||(l-e)/(n-1)<=e)return null
 return {w,h,l,n,d,e,cover}
}
export function reinforce(m,p){
 const {w,h,l,n,d,e}=cage(p),geos=[]
 const point=(u,v,z)=>new T.Vector3(...[[v,u,z],[u,z,v],[v,z,u]][p[0]]).multiplyScalar(.001)
 const axis=new T.Vector3(0,1,0)
 function rod(a,b,diam){
 const v=b.clone().sub(a),geo=new T.CylinderGeometry(diam/2000,diam/2000,v.length(),8)
 geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(axis,v.normalize()))
 geo.translate(...a.add(b).multiplyScalar(.5).toArray());geos.push(geo)
 }
 for(const x of [-1,1])for(const y of [-1,1]){
 const v=x*(w-e-d)/2,z=y*(h-e-d)/2
 rod(point(-l/2,v,z),point(l/2,v,z),d)
 }
 for(let i=0;i<n;i++){
 const u=(l-e)*(i/(n-1)-.5)
 for(const s of [-1,1]){
 rod(point(u,-w/2,s*h/2),point(u,w/2,s*h/2),e)
 rod(point(u,s*w/2,-h/2),point(u,s*w/2,h/2),e)
 }}
 const geometry=mergeGeometries(geos)
 geometry.scale(1/p[4],1/p[5],1/p[6])
 const steel=new T.Mesh(geometry,new T.MeshStandardMaterial({color:0xcd5d23}))
 m.add(steel);m.material.transparent=true;m.material.opacity=.22;m.material.depthWrite=false
}
export function cages({rows,body,el,btn,line,field,apply,table,csv,note}){
 const members=rows.filter(p=>p[0]<3&&!p[7]&&!p.miter)
 note(t('قالب هندسي لأربعة قضبان طولية وكانات مستطيلة للأعمدة والكمرات المستطيلة. الأطوال على المحور دون خطافات أو أنصاف أقطار الثني أو تراكب. لا تتحقق الأداة من الأحمال أو الكود.','Geometry template for four longitudinal bars and rectangular ties. Centerline lengths exclude hooks, bend radii and laps. No load or code verification.','תבנית לארבעה מוטות וחישוקים מלבניים. אורכי ציר ללא ווים, רדיוסים או חפיפות. אין בדיקת עומס או תקן.'),'warn')
 const sel=el('select',body);sel.multiple=true;sel.size=5
 for(const p of members)sel.add(new Option('P'+p.mark+' · '+p.slice(4,7).map(x=>+(x*1000).toFixed(3)).join(' × ')+(p.cage?' ✓':''),p.mark))
 const top=line(body)
 for(const [text,fn] of [[t('الأعمدة','Columns','עמודים'),p=>!p[0]],[t('الكمرات','Beams','קורות'),p=>p[0]>0],[t('المسلحة','Reinforced','מזוינים'),p=>!!p.cage]]){
 btn(top,text,()=>{members.forEach((p,i)=>sel.options[i].selected=fn(p));sel.onchange()})
 }
 const fields=el('div',body,'','fields')
 const inputs=[t('الغطاء مم','Cover mm','כיסוי מ״מ'),t('قطر الطولي','Main Ø','קוטר ראשי'),t('قطر الكانة','Tie Ø','קוטר חישוק'),t('أقصى تباعد مم','Max spacing mm','מרווח מרבי')].map((s,i)=>field(fields,s,[35,16,8,200][i],1,5000))
 const out=el('p',body,'','result'),actions=line(body),list=el('div',body)
 const head=['P','Shape','Ø mm','Qty','L mm','Σ m','≈ kg']
 let next=null,data=[]
 const add=btn(actions,t('تطبيق التسليح','Apply cage','החלת זיון'),()=>{if(next)apply(next)},true)
 const clear=btn(actions,t('إزالة التسليح المحدد','Remove selected cages','הסרת זיון נבחר'),()=>{const ids=selected();apply(rows.map(p=>p.cage&&ids.has(p.mark)?Object.assign(p.slice(),p,{cage:null,stage:0}):p))})
 btn(actions,'BBS · CSV',()=>csv([head,...data]))
 function selected(){return new Set([...sel.selectedOptions].map(o=>+o.value))}
 function update(){
 const ids=selected(),bad=[]
 data=[];next=rows.map(p=>{
 if(!ids.has(p.mark))return p
 const q=Object.assign(p.slice(),p,{cage:inputs.map(x=>x.valueAsNumber),stage:0})
 const v=cage(q)
 if(!v){bad.push('P'+p.mark);return p}
 const {l,w,h,n,d,e}=v
 for(const [shape,dia,count,len] of [['I',d,4,l],['□ '+w+'×'+h,e,n,2*(w+h)]]){
 const total=count*len/1000
 data.push(['P'+p.mark,shape,dia,count,+len.toFixed(3),+total.toFixed(4),+(total*dia*dia*Math.PI*.00785/4).toFixed(3)])
 }
 return q
 })
 add.disabled=!ids.size||!!bad.length||inputs.some(x=>!x.checkValidity())
 clear.disabled=!ids.size
 out.textContent=bad.length?'⚠ '+bad.join(' '):ids.size+' · '+data.reduce((a,r)=>a+r[6],0).toFixed(2)+' kg'
 list.replaceChildren(table(head,data))
 }
 sel.onchange=()=>{const q=members[sel.selectedIndex];if(sel.selectedOptions.length===1&&q?.cage)inputs.forEach((x,i)=>x.value=q.cage[i]);update()}
 fields.oninput=update;update()
}
const code39={'0':0x034,'1':0x121,'2':0x061,'3':0x160,'4':0x031,'5':0x130,'6':0x070,'7':0x025,'8':0x124,'9':0x064,'P':0x052,'*':0x094}
export function factory({rows,ref,body,el,btn,line,field,apply,table,csv,note,stages,print,dim,name}){
 const bar=line(body),search=el('input',bar);search.placeholder='P1 / A1 / F001';search.type='search'
 const status=el('select',bar)
 stages.forEach((s,i)=>status.add(new Option(s,i)))
 const summary=el('p',body,'','result')
 const head=['P','F','A','Type','mm','Grade','Finish','Stage']
 let visible=[],data=[]
 btn(bar,t('تحديث القطعة','Update part','עדכון פריט'),()=>{
 if(visible.length!==1)return
 apply(rows.map(p=>p===visible[0]?Object.assign(p.slice(),p,{stage:+status.value}):p))
 },true).id='setStage'
 btn(bar,'CSV',()=>csv([head,...data]))
 const actions=line(body),preview=el('div',body)
 const page=el('select',actions)
 btn(actions,print,()=>window.print())
 note(t('الرمز Code 39 لرقم P داخل المشروع. امسح الرمز في خانة البحث لتغيير مرحلة قطعة واحدة. الطباعة للصفحة المعروضة.','Code 39 identifies a P mark within this project. Scan in search to update one part. Prints current page.','קוד 39 למספר P בפרויקט. סרקו בשדה החיפוש לעדכון פריט. הדפסת עמוד נוכחי.'))
 function draw(){
 preview.replaceChildren();preview.style='display:grid;grid-template-columns:repeat(auto-fit,minmax(min(255px,100%),1fr));gap:10px'
 for(const r of data.slice(+page.value,+page.value+24)){
 const label=el('div',preview);label.style='padding:12px;border:1px solid #9ab0bb;border-radius:8px;break-inside:avoid;background:white;text-align:center;color:#16364c'
 el('b',label,r.slice(0,4).join(' · '))
 const canvas=el('canvas',label);canvas.height=108;canvas.style='width:100%;max-width:330px;height:auto;margin:7px auto'
 const bars=[];for(const ch of '*'+r[0]+'*'){for(let k=8;k>=0;k--)bars.push(code39[ch]&(1<<k)?6:2);bars.push(2)}
 canvas.width=bars.reduce((s,v)=>s+v,48)
 const c=canvas.getContext('2d');c.fillStyle='white';c.fillRect(0,0,canvas.width,108);c.fillStyle='#000'
 let x=24;bars.forEach((w,i)=>{if(!(i%2))c.fillRect(x,0,w,108);x+=w})
 el('div',label,r.slice(4).join(' · '))
 }
 }
 function refresh(){
 const q=search.value.trim().toUpperCase()
 visible=rows.filter(p=>!q||['P'+p.mark,ref.byMark.get(p.mark),p.group?'A'+p.group:''].includes(q))
 data=visible.map(p=>['P'+p.mark,ref.byMark.get(p.mark),p.group?'A'+p.group:'—',name(p),dim(p),p.grade||'—',p.finish||'—',stages[p.stage||0]])
 summary.textContent=visible.length+' / '+rows.length
 bar.querySelector('#setStage').disabled=visible.length!==1
 if(visible.length===1)status.value=visible[0].stage||0
 page.replaceChildren()
 for(let i=0;i<visible.length;i+=24)page.add(new Option((i+1)+' – '+Math.min(visible.length,i+24),i))
 draw()
 }
 page.onchange=draw;search.oninput=refresh;refresh()
}

export function stock({rows,body,el,btn,line,field,apply,table,csv,note}){
 const key=p=>[p[7]||'RECT '+([[4,6],[6,5],[4,5]][p[0]].map(k=>+(p[k]*1000).toFixed(3))).join('×'),p.grade||'—',p.finish||'—'].join(' / ')
 const groups=new Map()
 for(const p of rows)if(p[0]<3&&!p.cage){
 const k=key(p)
 if(!groups.has(k))groups.set(k,{n:0,need:0})
 const v=groups.get(k);v.n++;v.need+=p[[5,4,6][p[0]]]
 }
 note(t('رصيد طولي بالمتر حسب المقطع والخامة والتشطيب داخل هذا المشروع. العجز النظري لا يشمل فاقد القص أو توزيع الأطوال. لا تخصم الكميات تلقائيًا.','Project stock in meters per section, grade and finish. Theoretical shortage excludes kerf and nesting. No automatic deductions.','מלאי במטרים בפרויקט לפי חתך חומר וגימור. חוסר תאורטי ללא פחת או פריסה. אין ניכוי אוטומטי.'))
 const options=line(body),head=['Section / Grade / Finish','Qty','Need m','Available m','Short m']
 const store=new Map(rows.stock||[])
 const list=[...new Set([...groups.keys(),...store.keys()])].map(k=>{
 const {n,need}=groups.get(k)||{n:0,need:0}
 const input=document.createElement('input')
 Object.assign(input,{type:'number',min:0,max:1e8,step:'any',required:true,value:store.get(k)||0})
 input.style.width='105px'
 const short=document.createElement('b')
 input.oninput=()=>{const d=Math.max(0,need-input.valueAsNumber);short.textContent=d.toFixed(3);short.style.color=d>.0005?'#b04115':'#008170'}
 input.oninput();return [k,n,+need.toFixed(3),input,short]
 })
 table(head,list)
 const ok=()=>!list.some(r=>!r[3].reportValidity())
 btn(options,t('حفظ الرصيد','Save stock','שמירת מלאי'),()=>{if(!ok())return;const a=rows.slice();a.stock=list.map(r=>[r[0],r[3].valueAsNumber]);apply(a)},true)
 btn(options,'CSV',()=>{if(ok())csv([head,...list.map(r=>[...r.slice(0,3),r[3].valueAsNumber,r[4].textContent])])})
}
export function unusual({rows,body,el,btn,line,table,csv,note,focus}){
 note(t('مراجعة محلية للأطوال بطريقة أقرب الجيران. تُقارن القطعة بأقرب 3 أطوال من النوع والمقطع نفسه عند وجود خمس قطع أو أكثر. التباعد الكبير يستحق المراجعة ولا يثبت خطأً.','Local nearest-neighbor length review. Compares three closest lengths within groups of five or more of the same type and section. A large gap is not proof of error.','השוואת אורכים מקומית לשלושה שכנים קרובים בקבוצות של חמישה פריטים לפחות מאותו סוג וחתך. מרחק גדול אינו מעיד בהכרח על טעות.'))
 const groups=new Map(),out=[]
 for(const p of rows)if(p[0]<3){
 const axis=[5,4,6][p[0]],key=p[0]+' · '+(p[7]||[4,5,6].filter(i=>i!==axis).map(i=>+(p[i]*1000).toFixed(3)).join('×'))
 if(!groups.has(key))groups.set(key,[])
 groups.get(key).push({len:p[axis]*1000,p})
 }
 for(const [key,g] of groups)if(g.length>=5){
 g.sort((a,b)=>a.len-b.len)
 const median=g[Math.floor(g.length/2)].len
 g.forEach((r,j)=>{
 const dist=g.slice(Math.max(0,j-3),j+4).filter(a=>a!==r).map(a=>Math.abs(a.len-r.len)).sort((a,b)=>a-b).slice(0,3)
 const gap=dist.reduce((s,n)=>s+n,0)/3
 if(gap>.001)out.push(['P'+r.p.mark,key,+r.len.toFixed(3),+median.toFixed(3),+gap.toFixed(3),+(100*gap/median).toFixed(3)])
 })
 }
 out.sort((a,b)=>b[5]-a[5])
 const head=['P','Type · Profile','L mm','Median mm','kNN mm','%']
 note(out.length+' / '+rows.length,'result')
 btn(line(body),'CSV',()=>csv([head,...out]))
 table([...head,''],out.slice(0,100).map(r=>{const cell=document.createElement('div');btn(cell,'3D',()=>focus(+r[0].slice(1)));return [...r,cell]}))
}

export function erection({rows,ref,body,el,btn,line,pick,table,csv,note,download,pdf}){
 const members=rows.filter(p=>p[0]<=2)
 const levels=[...new Set(members.map(p=>p.level))].sort((a,b)=>a-b)
 const bar=line(body),floor=pick(bar,[t('كل المناسيب','All levels','כל המפלסים'),...levels.map(n=>n==null?'—':n+' m')])
 const format=pick(bar,['P','A','F'])
 const head=['P','A','F','X1 mm','Y1 mm','Z1 mm','X2 mm','Y2 mm','Z2 mm','Profile']
 const status=note('','result')
 const cv=el('canvas',body);cv.width=2200;cv.height=1556
 const output=el('div',body)
 let data=[]
 const actions=line(body)
 btn(actions,'CSV',()=>csv([head,...data]))
 const save=btn(actions,'PDF',()=>cv.toBlob(b=>{if(b)download('pdf',pdf([b],cv.width,cv.height))},'image/jpeg',.95))
 note(t('مسقط محاور للتركيب حسب المنسوب المعيّن للقطعة. الأرقام المتزاحمة مخفية. الجدول الكامل بالمليمتر. راجع الأطراف المائلة والوصلات قبل التنفيذ.','Installation centerlines by assigned level. Crowded labels are hidden. Full coordinates in mm. Check miters and joints before use.','צירי הרכבה לפי מפלס. תוויות צפופות מוסתרות. טבלת קואורדינטות במ״מ. בדקו קצוות וחיבורים.'))
 function draw(){
 const scope=members.filter(p=>!+floor.value||p.level===levels[+floor.value-1])
 const box=new T.Box3()
 data=scope.map(p=>{
 const k=p[0],axis=[1,0,2][k],v=new T.Vector3().setComponent(axis,p[4+axis]/2)
 v.applyEuler(new T.Euler(0,(p.angle||0)*Math.PI/180,(p.pitch||0)*Math.PI/180,'YXZ'))
 const mid=new T.Vector3(p[1],p[2]+p[5]/2,p[3]),a=mid.clone().sub(v),b=mid.add(v)
 a.multiplyScalar(1000);b.multiplyScalar(1000);box.expandByPoint(a);box.expandByPoint(b)
 return ['P'+p.mark,p.group?'A'+p.group:'—',ref.byMark.get(p.mark),...[...a.toArray(),...b.toArray()].map(n=>+n.toFixed(3)),p[7]||'RECT']
 })
 cv.hidden=save.disabled=!data.length
 const c=cv.getContext('2d');c.fillStyle='white';c.fillRect(0,0,2200,1556)
 status.textContent=data.length+' · '+floor.selectedOptions[0].text
 output.replaceChildren(table(head,data.slice(0,150)))
 if(!data.length)return
 const mid=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3()),scale=Math.min(1840/Math.max(1,size.x),1150/Math.max(1,size.z))
 const X=x=>1100+(x-mid.x)*scale,Y=z=>770+(z-mid.z)*scale
 c.direction='ltr';c.fillStyle='#102f46';c.fillRect(45,40,2110,86);c.fillStyle='white';c.font='bold 33px Arial';c.fillText('MADAR   /   X →    Z ↓    ·    '+status.textContent+'    /   mm',80,95)
 c.fillStyle='#10374e';c.fillText('X '+size.x.toFixed(1)+'   ×   Z '+size.z.toFixed(1)+' mm    /    '+t('للمراجعة فقط','Review only','לבדיקה בלבד'),70,1490)
 const occupied=new Set(),labels=[]
 data.forEach((r,i)=>{
 const x=X(r[3]),y=Y(r[5]),u=X(r[6]),v=Y(r[8])
 c.strokeStyle='#265775';c.lineWidth=5;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
 if(!scope[i][0]){c.fillStyle='#db6a34';c.fillRect(x-11,y-11,22,22)}
 const a=(x+u)/2,b=(y+v)/2-24,tag=r[+format.value]
 if(tag==='—')return
 const cells=[]
 for(let j=Math.floor((a-65)/65);j<=Math.floor((a+65)/65);j++)for(let k=Math.floor((b-19)/19);k<=Math.floor((b+19)/19);k++)cells.push(j+':'+k)
 if(cells.some(x=>occupied.has(x)))return
 cells.forEach(x=>occupied.add(x));labels.push([tag,a,b])
 })
 c.font='bold 25px Arial';c.textAlign='center'
 for(const [tag,x,y] of labels){c.fillStyle='#e0f4f2';c.fillRect(x-64,y-17,128,34);c.fillStyle='#095e5a';c.fillText(tag,x,y+9,120)}
 c.textAlign='start'
 status.textContent+=' · '+labels.length+' / '+scope.length+' · '+t('الجدول يعرض أول 150 صفًا','First 150 rows shown','עד 150 שורות בתצוגה')
 }
 floor.onchange=format.onchange=draw;draw()
}
