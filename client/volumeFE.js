import {parseMaterials,elastic} from './materialMap.js'
import {projectSolid,projectMesh} from './projectSolid.js'
import {nonlinear,stack} from './finiteStrain.js'
import {Vector3 as V} from './three.module.js'
const permutations=[[0,1,2],[1,2,0],[2,0,1],[1,0,2],[0,2,1],[2,1,0]]
export function volumeMesh(item,q,h){
 const {stations,n,inset}=item
 if(![2,3,4,5].includes(q)||![1,2,4,8,16,32].includes(h))throw Error('L · □')
 const nodes=[],cells=[],top=[],ring=n!==4&&inset>0,s=ring?q*4:inset?3:q,depth=ring?1:s
 let prev
 function layer([y,x,z,w,d,angle]){
 const c=Math.cos(angle*Math.PI/180),b=Math.sin(angle*Math.PI/180)
 const at=(i,l)=>inset?[-l/2,-l/2+inset,l/2-inset,l/2][i]:l*(i/s-.5)
 const layer=[]
 for(let j=0;j<=depth;j++)for(let i=0;i<=s;i++){
 let u=at(i,w),v=at(j,d)
 if(ring){
 if(i===s){layer.push(layer[layer.length-s]);continue}
 const theta=i*2*Math.PI/s
 u=(w/2-j*inset)*Math.cos(theta);v=(d/2-j*inset)*Math.sin(theta)
 }else if(n!==4){
 const r=2*i/s-1,t=2*j/s-1
 u*=Math.sqrt(1-t*t/2);v*=Math.sqrt(1-r*r/2)
 }
 layer.push(nodes.length);nodes.push(new V(x+c*u+b*v,y,z+c*v-b*u).multiplyScalar(.001))
 }
 if(nodes.length>10000)throw Error('10000 nodes')
 if(prev){
 top.length=0
 for(let j=0;j<depth;j++)for(let i=0;i<s;i++){
 if(!ring&&inset&&i===1&&j===1)continue
 const k=j*(s+1)+i
 const b=[prev[k],prev[k+1],prev[k+s+1],prev[k+s+2],layer[k],layer[k+1],layer[k+s+1],layer[k+s+2]]
 for(const [a,d] of permutations){
 const t=[b[0],b[1<<a],b[(1<<a)|(1<<d)],b[7]]
 if(cells.length%6<3)[t[1],t[2]]=[t[2],t[1]]
 cells.push(t)
 }
 top.push([b[4],b[5],b[7]],[b[4],b[7],b[6]])
 }
 }
 prev=layer
 }
 layer(stations[0])
 for(let i=1;i<stations.length;i++){
 const a=stations[i-1],b=stations[i],steps=Math.max(h,Math.ceil(Math.abs(b[5]-a[5])/4))
 for(let j=1;j<=steps;j++)layer(a.map((v,k)=>v+(b[k]-v)*j/steps))
 }
 return {nodes,cells,top,base:ring?2*s:(s+1)**2}
}
export function continuum(item,q,h,E,nu,force,steps=0,law="StVK"){
 if(!["StVK","Neo-Hookean"].includes(law))throw Error("Material")
 if(!(E>0&&E<=1000&&nu>=0&&nu<=.45)||force.length!==3||!force.every(Number.isFinite)||!force.some(Boolean))throw Error('E / ν / F')
 const {nodes,cells,top,base,width=6*base}=item.boxes?projectMesh(item,q,h):volumeMesh(item,q,h)
 const fallback=elastic(E,nu,law)
 const assigned=new Map(Object.entries(item.materials||{}).map(([id,r])=>[id,{...r,...elastic(r.E,r.nu,r.law||law)}]))
 const size=3*nodes.length,start=3*base
 const K=Array.from({length:size},()=>new Float64Array(width)),F=new Float64Array(size)
 const edge=(a,b)=>nodes[b].clone().sub(nodes[a])
 const elements=cells.map(ids=>{
 const material=assigned.get(ids.source)||fallback,{mu,lam}=material
 const [a,b,c,d]=ids,u=edge(a,b),v=edge(a,c),w=edge(a,d)
 const g1=v.clone().cross(w),det=u.dot(g1)
 if(!(det>1e-16))throw Error('T4 · det ≤ 0')
 const gradients=[g1,w.clone().cross(u),u.clone().cross(v)].map(g=>g.divideScalar(det))
 gradients.unshift(new V().sub(gradients[0]).sub(gradients[1]).sub(gradients[2]))
 const G=gradients.map(g=>g.toArray()),volume=det/6
 for(let i=0;i<4;i++)for(let j=0;j<4;j++){
 const dot=gradients[i].dot(gradients[j])
 for(let r=0;r<3;r++)for(let t=0;t<3;t++){
 const I=ids[i]*3+r,J=ids[j]*3+t
 if(I>=J)K[I][I-J]+=volume*(lam*G[i][r]*G[j][t]+mu*(G[i][t]*G[j][r]+(r===t?dot:0)))
 }
 }
 return {ids,G,volume,material}
 })
 const areas=top.map(([a,b,c])=>edge(a,b).cross(edge(a,c)).length()/2)
 const total=areas.reduce((a,b)=>a+b,0)
 top.forEach((face,i)=>face.forEach(id=>force.forEach((f,j)=>F[3*id+j]+=f*areas[i]/total/3)))
 const U=F.slice()
 for(let i=start;i<size;i++){
 const lo=Math.max(start,i-width+1),row=K[i]
 for(let j=lo;j<=i;j++){
 let x=row[i-j]
 for(let k=lo;k<j;k++)x-=row[i-k]*K[j][j-k]
 if(i===j&&!(x>0))throw Error('K')
 row[i-j]=i===j?Math.sqrt(x):x/K[j][0]
 if(j<i)U[i]-=row[i-j]*U[j]
 }
 U[i]/=row[0]
 }
 for(let i=size-1;i>=start;i--){
 for(let j=i+1;j<Math.min(size,i+width);j++)U[i]-=K[j][j-i]*U[j]
 U[i]/=K[i][0]
 }
 if(steps)return {nodes,elements,U,F,base,...nonlinear({K,F,U,start,width,...fallback,elements,steps})}
 const R=F.map(x=>-x)
 for(const e of elements){
 const {ids,G,volume,material:{mu,lam}}=e
 const D=Array.from({length:3},(_,r)=>[0,1,2].map(t=>ids.reduce((v,id,i)=>v+U[3*id+r]*G[i][t],0)))
 const tr=D[0][0]+D[1][1]+D[2][2]
 const S=D.map((row,r)=>row.map((v,t)=>mu*(v+D[t][r])+(r===t?lam*tr:0)))
 for(let i=0;i<4;i++)for(let r=0;r<3;r++)for(let t=0;t<3;t++)R[ids[i]*3+r]+=volume*S[r][t]*G[i][t]
 const [x,y,z]=S.map((row,i)=>row[i])
 e.stress=[x,y,z,S[0][1],S[1][2],S[0][2],Math.sqrt(((x-y)**2+(y-z)**2+(z-x)**2)/2+3*(S[0][1]**2+S[1][2]**2+S[0][2]**2))].map(v=>v/1000)
 }
 const residual=Math.max(...R.slice(start).map(Math.abs))
 if(!(residual<1e-6*Math.max(1,...force.map(Math.abs))))throw Error('Residual')
 return {nodes,elements,U,R,F,base,residual}
}
export function volumeUI({rows,pieces,t,body,field,btn,el,pick,table,note,download}){
 const choices=(rows.lofts||[]).map((item,i)=>({item,id:'L'+(i+1)}))
 note(t('دراسة حجمية مستقلة بمادة موحّدة، تثبيت كامل للقاعدة وقوة موزّعة حسب مساحة الوجه العلوي. لا اتصال بالإطار أو وزن تلقائي أو فحص مقاومة. عناصر T4 قد تبالغ في الصلابة، خصوصًا في الانحناء. تحقق من الشبكة والتقاطع الذاتي.','Isolated volume study, uniform material, fixed base and total force distributed by top area. No frame coupling, automatic weight or strength verification. T4 can be too stiff in bending. Check mesh and self-intersections.','גוף מבודד, ניתן לבחור חומר לכל חלק, בסיס רתום וכוח מחולק לפי שטח עליון. ללא חיבור למסגרת, משקל עצמי או בדיקת חוזק. T4 עלול להקשיח כפיפה. בדקו רשת וחיתוך עצמי.'),'warn')
 if(choices.length>1){
 try{choices.push({item:stack(rows.lofts),id:'L1–L'+choices.length})}
 catch{note(t('تعذّر دمج الأجسام. يجب تطابق مقاطع التلامس ومناسيبها.','Cannot stack unmatched interfaces.','אין התאמה בממשקים.'))}
 }
 note(t('مرونة سان فينان كيرشوف أو نيو هوك القابلة للانضغاط. حمل ثابت الاتجاه، دون تلامس، واللدونة اختيارية في PROJECT T4 فقط. التجميع يفترض التحامًا تامًا للأوجه المتطابقة. لا يشمل بقية الإطار.','StVK or compressible Neo-Hookean, fixed load direction, no contact, optional plasticity in PROJECT T4 only. Stacked matching faces are bonded. Frame excluded.','StVK / Neo-Hookean, עומס בכיוון קבוע, ללא מגע, פלסטיות לבחירה רק ב-PROJECT T4. ממשקים תואמים מחוברים. ללא המסגרת.'))
 const project=projectSolid(rows,pieces)
 if(project.perforated.length)note(t('صفائح مثقوبة. الثقوب الدائرية ممثلة بشكل متدرج مكافئ في المساحة. لا تستخدم النتائج لحساب إجهاد الحافة أو تحمّل البراغي أو التصنيع.','Perforated plates. Round holes use area-equivalent stepped openings. Do not use for edge stress, bolt bearing or fabrication.','לוחות מחוררים. חורים עגולים מיוצגים במדרגות בשטח שקול. לא לחישוב מאמצי שפה, מעיכת ברגים או ייצור.')+' · '+project.perforated.map(r=>r[0]).join(', '),'warn')
 if(project.excluded.length)note(t('تعذّر دمج المشروع بسبب','Project blocked by','מיזוג הפרויקט נחסם בגלל')+' · '+project.excluded.length+' · '+project.excluded.slice(0,15).join(', '),'warn')
 else if(project.boxes.length){
 note(t('يمكن تخصيص خواص كل جزء. مقاطع بأركان حادة وصفائح بفتحات متعامدة. لا تمثيل للبراغي أو انزلاق الوصلات. نموذج نيو هوك لا يحاكي لدونة الفولاذ أو تشقق الخرسانة.','Per-part properties available. Sharp corners and plates with orthogonal openings. No bolts or joint slip. Neo-Hookean does not model yielding or concrete cracking.','ניתן לבחור חומר לכל חלק, פינות חדות ולוחות עם פתחים ישרי זווית. ללא ברגים, החלקה, כניעה או סדיקה.'),'warn')
 choices.push({item:project,id:'PROJECT T4'})
 note(t('PROJECT T4 يجمع المستطيلات المصمتة الموازية للمحاور. التحام تام للأوجه المتلامسة، تثبيت أدنى مستوى وتحميل أعلى مستوى فقط. لا تمثيل للتسليح. X/Z = عدد التقسيمات لكل فترة بين حدود الأجزاء.','PROJECT T4 joins axis-aligned solid boxes at shared faces. Fixed lowest level, load on highest level only. Reinforcement omitted. X/Z subdivisions per boundary interval.','PROJECT T4 מחבר תיבות על פאות משותפות. ריתום בתחתית ועומס במפלס העליון בלבד. ללא זיון. חלוקה לכל מרווח.')+' · '+project.boxes.length+' · Rebar excluded × '+project.reinforced.length,'warn')
 }
 if(!choices.length)return
 const method=pick(body,[t('خطي','Linear','ליניארי'),...['StVK','Neo-Hookean'].flatMap(law=>[4,8,16].map(v=>law+' × '+v))])
 const sel=pick(body,choices.map(c=>c.id)),q=pick(body,[2,3,4,5].map(i=>i+' × '+i)),h=pick(body,[1,2,4,8,16].map(i=>'Y × '+i))
 h.selectedIndex=2
 const fields=[field(body,'E GPa','',.001,1000),field(body,'ν','',0,.45),...['Fx','Fy','Fz'].map(k=>field(body,k+' kN',0,-1e8,1e8))]
 const assignment=el('details',body)
 el('summary',assignment,t('خصائص المواد حسب الجزء','Material properties per part','תכונות חומר לפי רכיב'))
 el('p',assignment,t('سطر لكل جزء. القيم العامة للأجزاء غير المدرجة. اسم النموذج اختياري للتحليل اللاخطي فقط. تُحفظ القيم في تقرير الدراسة دون تعديل المشروع.','One row per part. Unlisted parts use global values. Optional law for nonlinear studies only. Exported in report, not saved to model.','שורה לכל רכיב. השאר לפי הערכים הכלליים. מודל אופציונלי לניתוח לא ליניארי בלבד. נשמר בדוח בלבד.'))
 el('p',assignment,'ID, E (GPa), ν [, StVK / Neo-Hookean]').dir='ltr'
 el('p',assignment,t('للدراسة التجريبية عند انفعالات مادية صغيرة فقط. اختر تحميلًا تدريجيًا. للفولاذ أدخل إجهاد الخضوع ومعامل التصلد المتساوي. للخرسانة أدخل مقاومة الشد ونسبة انفعال نهاية التليّن إلى انفعال البدء (>1). الضرر يخفض الصلابة في كل الاتجاهات ويتأثر بالشبكة، ولا يحسب عرض الشق أو سحق الخرسانة.','Experimental small material strains only. Select incremental loading. Steel uses yield stress and isotropic hardening modulus. Concrete uses tensile strength and end/onset strain ratio (>1). Damage reduces stiffness in all directions and is mesh sensitive. No crack width or crushing.','ניסיוני לעיבורים קטנים בלבד. בחרו העמסה הדרגתית. לפלדה מאמץ כניעה ומודול הקשיה. לבטון חוזק מתיחה ויחס עיבורים סופי לתחילי מעל 1. נזק איזוטרופי תלוי רשת ללא רוחב סדק או מעיכה.'))
 el('p',assignment,'ID, E GPa, ν, J2, Fy MPa, H MPa').dir='ltr'
 el('p',assignment,'ID, E GPa, ν, Crack, Ft MPa, εend/εstart').dir='ltr'
 const raw=el('textarea',assignment)
 raw.rows=6;raw.style='width:100%;direction:ltr';raw.placeholder='P1, 200, 0.3'
 btn(assignment,t('تنزيل قالب CSV','Download CSV template','הורדת תבנית CSV'),()=>download('csv',[...new Set(project.sources)].map(id=>[id,fields[0].value,fields[1].value].join(',')).join('\r\n')))
 const out=el('div',body)
 let active=null,cancel=null
 note(t('حتى 10,000 عقدة لكل شبكة. تغيير المدخلات يوقف الحساب.','Up to 10,000 nodes per mesh. Editing inputs cancels the calculation.','עד 10,000 צמתים לרשת. שינוי קלט עוצר את החישוב.'))
 function clear(){assignment.hidden=!choices[sel.selectedIndex].item.boxes;for(let i=0;i<4;i++)q.options[i].textContent=choices[sel.selectedIndex].item.boxes?'X/Z × '+(i+1):(i+2)+' × '+(i+2);cancel?.();cancel=null;out.replaceChildren();q.disabled=!!choices[sel.selectedIndex].item.inset&&choices[sel.selectedIndex].item.n===4}
 for(const f of [sel,q,h,method,raw,...fields])f.addEventListener('input',clear)
 clear()
 btn(body,t('تحليل حجمي ومقارنة الشبكتين','Volume analysis and mesh comparison','ניתוח נפחי והשוואת רשתות'),()=>{
 clear()
 try{
 if(!fields.every(f=>f.checkValidity()))throw Error('E / ν / F')
 const [E,nu,...force]=fields.map(f=>+f.value),{item,id}=choices[sel.selectedIndex]
 const steps=2**h.selectedIndex,k=item.inset&&item.n===4?3:q.selectedIndex+2
 if(item.boxes)item.materials=parseMaterials(raw.value,item.sources,method.selectedIndex>0)
 const worker=new Worker(new URL('./volumeWorker.js',import.meta.url),{type:'module'})
 active=worker
 const status=el('p',out,'…')
 btn(out,t('إيقاف الحساب','Cancel calculation','עצירת חישוב'),clear)
 const watch=setInterval(()=>{if(!out.isConnected||body.closest('dialog')?.open===false)clear()},500)
 function stop(){clearInterval(watch);worker.terminate();if(active===worker)active=null}
 cancel=stop
 worker.onerror=()=>{if(active!==worker)return;stop();out.textContent='⚠ Worker'}
 worker.onmessage=({data})=>{
 if(active!==worker)return
 if(data.level){status.textContent='T4 · Y × '+data.level+' …';return}
 stop();out.replaceChildren()
 if(data.error){out.textContent='⚠ '+data.error;return}
 const {summary,head,peak,file}=data
 out.append(table(head,summary))
 if(data.history?.length)out.append(table(['ID','Law','T4','Active T4','max εp','max damage'],data.history))
 if(data.trace?.length)out.append(table(["Step","Iterations","min J","Residual kN"],data.trace))
 el('p',out,summary[0][1]===summary[1][1]?t('الشبكتان متطابقتان، زد التقسيم','Same mesh, increase subdivisions','רשתות זהות, הגדילו חלוקה'):'Δ max |u| = '+(100*Math.abs(peak[1]-peak[0])/peak[1]).toPrecision(4)+' %')
 if(item.inset)el('p',out,t('عنصر واحد عبر سماكة الجدار. المقارنة طولية فقط.','One cell across wall thickness. Longitudinal refinement only.','תא אחד בעובי הדופן. עידון לאורך בלבד.'))
 btn(out,'↓ CSV',()=>download('csv',file))
 }
 worker.postMessage({item,id,k,steps,E,nu,force,increments:[0,4,8,16,4,8,16][method.selectedIndex],law:method.selectedIndex>3?"Neo-Hookean":"StVK"})
 }catch(e){clear();el('p',out,'⚠ '+e.message)}
 })
}
