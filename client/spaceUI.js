import {loftForm} from './loftWeight.js'
import {displacementPlot} from './reviewFigures.js'
import {h1Form,h1Header,scopeH1} from './beamColumn.js'
import {standardsUI} from './standards.js'
import {storyCases,storyHeader,storyUI} from './storyCases.js'
import {vectorUI} from './coincident.js'
import {readCases,caseLoads,envelope} from './frameCases.js'
import {refine,settlement,physicalEnds} from './refine.js'
import {applyPressure} from './plateBending.js'
import {patches} from './membranes.js'
import {rectangleChecks,rectangleForm,reviewRecord} from './verification.js'
import {gravity} from './shellLoads.js'
import {classReport} from './sectionClass.js'
import {interactionUI} from './interaction.js'
import {lateralUI} from './lateral.js'
import {resistanceUI,steelSummary} from './resistance.js'
import {stabilityUI} from './stability.js'
import {modalUI} from './modalUI.js'
import {mesh,solve,distribute,grossCheck} from './space.js'
export function spaceUI({rows,profiles,body,t,el,btn,line,field,pick,note,table,csv,pack,download}){
 note(t('إطار ثلاثي الأبعاد • ست درجات حرية لكل عقدة • تثبيت كامل لأدنى العقد ووصلات صلبة. الأعمدة والكمرات فقط، اتصال الأطراف فقط. راجع المحاور قبل الحساب.','3D frame • six DOF per node • lowest nodes fixed, rigid joints. Columns and beams only, endpoint connectivity only. Review axes first.','מסגרת ליניארית במרחב • שש דרגות חופש לצומת • ריתום בתחתית וחיבורים קשיחים. עמודים וקורות בלבד, חיבור קצוות בלבד. בדקו צירים.'))
 note(t('دراسة أولية دون وزن ذاتي تلقائي. الأغشية اختيارية. خصائص اسمية والتواء تقريبي. لا تعتمد للتنفيذ.','Preliminary only. Optional membranes. No automatic gravity. Nominal sections, approximate torsion. Not for construction.','בדיקה ראשונית עם ממברנות לבחירה וללא משקל עצמי אוטומטי. חתכים נומינליים ופיתול מקורב. לא לביצוע.'),'warn')
 note(t('قد تتوقف النماذج كثيفة الترابط عند حد الذاكرة الحسابية. الطيف العقدي أدق تمثيلًا من متوسط الطوابق لكنه يتطلب وقتًا أطول.','Highly connected meshes may reach the solver bandwidth limit. Nodal spectrum resolves individual translations and takes longer.','רשת צפופה עשויה לחרוג ממגבלת החישוב. ספקטרום צומתי מחשב העתקי צמתים ודורש יותר זמן.'))
 note('≤ 4000 · '+t('عقدة','nodes','צמתים')+'   /   ≤ 10000 · '+t('عنصر','members','מוטות'))
 const top=line(body),tol=field(top,t('دمج الأطراف mm','Merge ends mm','איחוד קצוות מ״מ'),0,0,1000)
 const area=el('div',body)
 let stopLast
 function render(){
 stopLast?.()
 area.replaceChildren()
 if(!tol.checkValidity())return
 let m
 try{m=mesh(rows,profiles,+tol.value/1000)}catch(e){el('p',area,t('راجع النموذج أو حدود التحليل','Check geometry or analysis limits','בדקו מודל ומגבלות')+' · '+e.message,'warn');return}
 const {nodes,bars,fixed,moves,floors,free}=m
 const fmt=x=>typeof x==='number'?+x.toPrecision(7):x
 const format=data=>data.map(r=>r.map(fmt))
 const block=(parent,label,head,data)=>{
  const d=el('details',parent);el('summary',d,label+' · '+data.length).style.cssText='padding:10px;cursor:pointer'
  let offset=0
  function page(){
   const rows=data.slice(offset,offset+100)
   d.append(table(head,format(rows)))
   offset+=rows.length
   if(offset<data.length)btn(d,t('المزيد','More','עוד'),e=>{e.currentTarget.remove();page()})
  }
  d.addEventListener('toggle',()=>{if(d.open&&!offset)page()})
 }
 el('p',area,t('العقد / العناصر / المساند / المستويات','Nodes / members / supports / levels','צמתים / מוטות / סמכים / מפלסים')+' · '+[nodes.length,bars.length,fixed.length,floors.length].join(' / '),'result')
 const nh=['#','X m','Y m','Z m','BC'],nr=nodes.map((v,i)=>[i+1,...v.toArray(),fixed.includes(i)?'FIX':'FREE'])
 block(area,t('العقد','Nodes','צמתים'),nh,nr)
 const bh=['P','i','j','L m','A m²','Iy m⁴','Iz m⁴','J m⁴'],br=bars.map(b=>[b.p.mark,b.i+1,b.j+1,b.L,...b.props])
 block(area,t('المقاطع والمحاور','Sections and axes','חתכים וצירים'),bh,br)
 if(moves.length)block(area,t('راجع الأطراف المنقولة','Review snapped ends','בדקו קצוות שהוזזו'),['P','#','Δ mm'],moves)
 if(free.length){el('p',area,t('عقد بلا مسار إلى المساند. راجع النموذج أو مسافة الدمج.','No support path. Review geometry or merge distance.','צמתים מנותקים. בדקו גאומטריה או מרחק איחוד.')+' '+free.join(', '),'warn');return}
 const form=el('form',area);form.onsubmit=e=>e.preventDefault()
 const grid=el('div',form,'','fields')
 const E=field(grid,'E (GPa)','',.01,1000),nu=field(grid,'ν','',0,.499)
 const axis=pick(grid,['X','Z'])
 const V=field(grid,t('قص زلزالي','Seismic base shear','גזירה סיסמית')+' V (kN)',0,-1e8,1e8),k=field(grid,'k · hᵏ',1,1,2)
 el('p',form,t('لكل منسوب أدخل الوزن الزلزالي W، وحمل الجاذبية الكلي G، ومساحة الرياح A وضغطها الصافي q. القيم من المهندس. تجمع هذه الحالة جبريًا وتوزع بالتساوي على عقد المنسوب.','Per level enter seismic weight W, total gravity G, exposed area A and net wind pressure q from engineer. One algebraic load case shared equally by level nodes.','לכל מפלס הזינו משקל סיסמי W, כבידה כוללת G, שטח רוח A ולחץ נטו q מהמהנדס. מצב עומס אחד בחלוקה שווה לצמתים.'))
 el('p',form,'Fᵢ = V Wᵢ hᵢᵏ / Σ(W hᵏ)   ·   Fw = q A   ·   Fy = −G').dir='ltr'
 const inputs=floors.map(([h,ids])=>{
  const row=el('div',form,'','fields')
  el('strong',row,h+' m · '+ids.length+' ×')
  return ['W kN','G kN','A m²','q kPa'].map((s,i)=>field(row,s,0,i===3?-1e5:0))
 })
 const readLoftLoads=loftForm({rows,form,t,el,field,nodes})
 const shell=rows.shell?gravity(rows.shell,m):null
 let include=null
 if(shell){
  const label=t('وزن السطح المنحني','Curved surface weight','משקל המשטח')
  if(shell.error)el('p',form,label+' · '+(shell.error==='material'?t('حدّد السماكة والكثافة','Set thickness and density','הגדירו עובי וצפיפות'):t('يلزم تطابق كل زاوية مع عقدة واحدة غير مثبتة ضمن 1 ملم','Each corner needs one non-fixed node within 1 mm','נדרש צומת לא מקובע יחיד לכל פינה בטווח 1 מ״מ')),'warn')
  else{
   include=pick(form,[label+' · '+t('مستبعد','Excluded','לא כלול'),label+' · '+fmt(shell.weight)+' kN'])
   include.id='shellGravity'
   el('p',form,t('حمل رأسي مكافئ على أربع عقد بتوزيع ثنائي الخطية للحالة الساكنة فقط. تحقق من الارتكازات ولا تكرّر الوزن في G. لا صلابة قشرية أو كتلة طيفية مضافة.','Equivalent vertical load on four nodes using bilinear shares, static case only. Verify supports and exclude it from G. No shell stiffness or modal mass added.','עומס אנכי שקול בארבעה צמתים בחלוקה ביליניארית למצב סטטי בלבד. בדקו תמיכות ואל תכפילו ב-G. ללא קשיחות קליפה או מסה מודלית.'))
   block(form,label,['Corner','Node','Share','Fy kN'],shell.rows)
  }
 }
 const copy=btn(form,t('تكرار قيم أول منسوب','Repeat first level','שכפול מפלס ראשון'),()=>{inputs.slice(1).forEach(r=>r.forEach((e,j)=>e.value=inputs[0][j].value));form.dispatchEvent(new Event("input"));out.replaceChildren()})
 copy.hidden=inputs.length<2
 el('p',form,t('فحوص فولاذ اختيارية لقيمة خضوع موحدة. أكّد التصنيف بعد التحقق المستقل من كل مقطع. النسبة تجمع المحور والعزمين بمرونة عند الطرفين. لا تشمل الثقوب والقص والالتواء والانبعاج أو اعتماد المنشأ.','Optional steel checks with uniform yield strength. Confirm classification after independent review. Elastic sum of axial and biaxial ratios at each end. Omits holes, shear, torsion and buckling. No certification.','בדיקות פלדה אופציונליות בחוזק אחיד. אשרו סיווג לאחר בדיקה נפרדת. סכום יחסי כוח צירי וכפיפה בשני צירים בקצוות. ללא חורים, גזירה, פיתול, קריסה או אישור.'),'warn')
 const scope=pick(form,[t('شد إجمالي فقط','Gross tension only','מתיחה ברוטו בלבד'),t('تحققت من أن كل المقاطع الفولاذية من الفئات ١–٣','I verified all steel sections are Class 1–3','בדקתי שכל חתכי הפלדה בסיווג 1–3')])
 const ec=line(form)
 el('span',ec,'EN 1993-1-1:2005 §6.2.3 · Npl,Rd = A fy / γM0')
 const fy=field(ec,'fy MPa','',1,2000),gamma=field(ec,'γM0','',.1,10)
 fy.required=gamma.required=false
 const rectangle=rectangleForm(form,el,t)
 const buckling=stabilityUI({form,t,el,line,field,pick,bars})
 const extra=resistanceUI({form,t,el,bars,profiles})
 const ltbCheck=lateralUI({form,t,el,bars})
 const combined=interactionUI({form,t,el,bars})
 modalUI({area,m,E,nu,axis,inputs,form,t,el,field,line,btn,block,csv,format})
 const actions=line(area),out=el('div',area)
 const method=pick(form,[t('تحليل خطي','Linear analysis','ניתוח ליניארי'),... [3,6,12,24].map(n=>'P–Δ / P–δ · '+n+' × Newton'),'Newton · 12 ↔ 24'])
 method.id='frameMethod'
 const limits=t('الحل الهندسي غير الخطي يفترض مادة مرنة ودورانات معتدلة. حدّ التوقف 0.15 راديان. لا يشمل الخضوع أو العيوب الابتدائية أو ما بعد الانبعاج. فحوص المقاومة جزئية وتحتاج مراجعة مستقلة.','Geometric nonlinearity assumes elastic material and moderate rotations. Stop at 0.15 rad. No yield, initial imperfections or post-buckling. Partial resistance checks need independent review.','אי ליניאריות גאומטרית עם חומר אלסטי וסיבובים מתונים. עצירה ב-0.15 רדיאן. ללא כניעה, פגמים התחלתיים או מצב לאחר קריסה. בדיקות חלקיות דורשות סקירה עצמאית.')
 el('p',form,limits,'warn')
 const membranes=el('details',form)
 el('summary',membranes,t('ربط البلاطات والجدران • Q4','Slab and wall coupling • Q4','חיבור תקרות וקירות • Q4'))
 const option=pick(membranes,[t('دون أغشية','No membranes','ללא ממברנות'),t('ربط الشبكات المتطابقة','Couple matching grids','חיבור רשתות תואמות')])
 const config=el('fieldset',membranes)
 config.disabled=true
 option.onchange=()=>{config.disabled=!option.selectedIndex}
 const mat=field(config,'E · Q4 (GPa)',30,.01,1000),pois=field(config,'ν · Q4',.2,0,.499)
 const gap=field(config,t('سماحية الربط','Match tolerance','סבולת חיבור')+' mm',1,0,1000)
 const mode=pick(config,[t('غشاء فقط','Membrane only','ממברנה בלבד'),t('غشاء وانحناء وقص عرضي','Membrane, bending and transverse shear','ממברנה, כפיפה וגזירה רוחבית')])
 mode.id='plateMode';option.id='plateLink'
 const pressure=field(config,t('ضغط إضافي للأسفل على كل البلاطات الأفقية المرتبطة','Additional downward pressure on all coupled horizontal slabs','לחץ נוסף כלפי מטה על כל התקרות האופקיות המחוברות')+' kPa',0,-1e5,1e5)
 pressure.id='platePressure';pressure.disabled=true
 const density=pick(config,['1 × 1','2 × 2','4 × 4','8 × 8'])
 density.id='plateDensity';density.disabled=true
 const limitMM=field(config,t('حد الإزاحة الكلية الاختياري','Optional total displacement limit','גבול העתק כולל לבחירה')+' mm','',.000001,1e6)
 limitMM.required=false;limitMM.disabled=true
 const ties=pick(config,[t('ربط عند العقد الأصلية','Original nodes only','צמתים מקוריים בלבד'),t('ربط صلب على حواف الكمرات المتطابقة','Rigid ties along matching beams','חיבור קשיח לאורך קורות תואמות')])
 ties.id='edgeTies';ties.disabled=true
 mode.onchange=()=>{pressure.disabled=density.disabled=limitMM.disabled=ties.disabled=!mode.selectedIndex}
 el('p',config,t('عند التنعيم يتطلب الربط الصلب تطابق طرفي الكمرة مع طرفي حافة خلية أصلية. لا انزلاق أو لامركزية. التقسيم 1×1 يبقي العقد الأصلية فقط.','Rigid ties require both beam ends to match an original cell edge. No slip or eccentricity. 1×1 uses original nodes only.','נדרשת התאמת קצות הקורה לשפת תא מקורי. ללא החלקה או אקסצנטריות. 1×1 משתמש בצמתים מקוריים בלבד.'))
 el('p',config,t('لا تكرر الضغط ضمن حمل الطابق. الانحناء مرن خطي مع غشاء غير خطي. الإزاحات عند العقد فقط. قد لا تُظهر خلية واحدة هبوط منتصف البحر.','Do not duplicate pressure in floor gravity. Linear elastic bending with nonlinear membrane. Nodal displacements only. A single cell may miss midspan deflection.','אין להזין את הלחץ שוב בעומס הקומה. כפיפה אלסטית ליניארית עם ממברנה לא ליניארית. העתקי צמתים בלבד. תא יחיד עלול להחמיץ שקיעה במרכז המפתח.'),'warn')
 const warning=t('للحل التدريجي فقط. أغشية مستطيلة بخصائص موحدة وقيم مثال. يطابق المحاور مع شبكة عقد منتظمة كاملة ضمن السماحية ويهمل اللامركزية. لا وزن تلقائي أو فحص مقاومة للأغشية. لا يشمل التحليل الطيفي.','Incremental solve only. Rectangular membranes with common example properties. Requires complete aligned grids inside tolerance, ignoring offsets. No automatic weight or membrane strength check. Excluded from modal analysis.','לפתרון מדורג בלבד. ממברנות מלבניות עם ערכי דוגמה אחידים. נדרשת רשת צמתים מלאה ומיושרת בתחום הסבולת. ללא אקסצנטריות, משקל אוטומטי או בדיקת תסבולת. לא נכלל בניתוח מודלי.')
 el('p',membranes,warning,'warn')
 const combo=el('details',form)
 el('summary',combo,t('تراكيب الأحمال والحالات الحاكمة','Load combinations and envelopes','צירופי עומסים ומעטפת'))
 const description=t('كل سطر حالة مستقلة. أدخل معاملات حمل الطابق ووزن السطح المفعّل G، وضغط البلاطة Q، ثم الرياح والزلازل الساكنة المكافئة على X وZ. المعاملات هنا تحدد الاتجاه بدل محدد المحور. القيم المقترحة أمثلة فقط.','One independent case per row. Factors for floor gravity plus enabled shell weight G, slab pressure Q, wind then equivalent static seismic on X and Z. These factors override the axis selector. Examples only.','כל שורה היא מצב עצמאי. מקדמים למשקל הקומה והקליפה הפעילה G, לחץ התקרה Q, רוח ורעידה סטטית שקילה בכיוונים X ו-Z. המקדמים מחליפים את בורר הכיוון. דוגמאות בלבד.')
 el('p',combo,description)
 const pattern=el('label',combo,'G   Q   Wx   Wz   Ex   Ez')
 pattern.dir='ltr'
 const spec=el('textarea',pattern)
 spec.id='loadCases';spec.rows=5;spec.dir='ltr';spec.style.cssText='display:block;width:100%;font:16px/1.6 monospace;box-sizing:border-box'
 spec.value='1 1 1 0 0 0\n1 1 -1 0 0 0\n1 1 0 1 0 0\n1 1 0 -1 0 0'
 btn(combo,t('إضافة اتجاهات الزلازل','Append seismic directions','הוספת כיווני רעידה'),()=>{
  spec.value=spec.value.trim()+'\n1 1 0 0 1 0\n1 1 0 0 -1 0\n1 1 0 0 0 1\n1 1 0 0 0 -1'
  invalidate()
 })
 const readH1=h1Form({el,btn,t,parent:combo,bars})
 const partial=t('الفحوص الافتراضية للمجموعة مقتصرة على الشد الإجمالي والتفاعل المرن للمقاطع المؤكدة عند أطراف الأجزاء. القيم القصوى للمكونات قد تنتمي لحالات مختلفة. لا تجمعها. لا اعتماد أو ملحق وطني أو تحقق شامل من الانبعاج والوصلات.','Default batch checks cover gross tension and confirmed elastic section interaction at segment ends only. Component peaks may come from different cases. Do not combine them. No approval, national annex, comprehensive buckling or connection review.','בדיקות הקבוצה כוללות מתיחה ברוטו ושילוב אלסטי לחתכים מאומתים בקצות מקטעים בלבד. שיאים ממצבים שונים אינם ניתנים לחיבור. אין אישור, נספח לאומי או בדיקה מקיפה של קריסה וחיבורים.')
 el('p',combo,partial,'warn')
 let cancel=null,revision=0
 function invalidate(){revision++;cancel?.();out.replaceChildren()}
 function incremental(E,nu,loads,steps,panels,gridNodes,size,gridBars,prefix=''){
  return new Promise((resolve,reject)=>{
   const worker=new Worker(new URL('./frameWorker.js',import.meta.url),{type:'module'})
   const progress=el('p',out,prefix+(steps?'Q4 × '+size+' · Newton · 0 / '+steps:'Linear'))
   const stop=btn(out,t('إيقاف','Stop','עצירה'),invalidate)
   const close=()=>{worker.terminate();progress.remove();stop.remove();cancel=null}
   cancel=()=>{close();resolve(null)}
   worker.onerror=()=>{close();reject(Error('Worker'))}
   worker.onmessage=({data})=>{
    if(data.step){progress.textContent=prefix+'Q4 × '+size+' · Newton · '+data.step+' / '+steps;return}
    close()
    if(data.error)reject(Error(data.error))
    else resolve(data.result)
   }
   try{worker.postMessage({m:{panels,nodes:gridNodes,frameCount:m.nodes.length,fixed:m.fixed,free:m.free,bars:gridBars.map(({i,j,axes,L,props})=>({i,j,axes,L,props}))},E,nu,loads,steps})}
   catch(e){close();reject(e)}
  })
 }
 stopLast=invalidate
 form.oninput=form.onchange=invalidate
 btn(actions,t('تحليل الحالة','Solve case','ניתוח מצב'),()=>run(false),true)
 btn(actions,t('تحليل التراكيب','Solve combinations','ניתוח צירופים'),()=>{combo.open=true;run(true)})
 async function run(batch){
 invalidate()
 const ticket=revision
 if(!form.reportValidity())return
 try{
 if(!!fy.value!==!!gamma.value)throw Error('fy + γM0')
 const {loads,report}=batch?{}:distribute(m,inputs.map(r=>r.map(e=>+e.value)),+V.value,+k.value,axis.value==='0'?0:2)
 const loftLoads=readLoftLoads()
 const loftHeader=['Loft','Node','Share','Fy kN (G=1)']
 const loftStatus=i=>loftLoads.some(r=>r[0]==='L'+(i+1))?'Static weight only':'Excluded'
 if(!batch)for(const [,id,,force] of loftLoads)loads[id-1][1]+=force
 if(!batch&&include?.selectedIndex===1)for(const [,id,,fy] of shell.rows)loads[id-1][1]+=fy

 const steps=[0,3,6,12,24,24][method.selectedIndex],compareSteps=method.selectedIndex===5
 const sensitivity=[]
 async function checkedRun(args,name){
 const run=n=>incremental(...args.slice(0,3),n,...args.slice(3),name+' · ')
 const coarse=compareSteps?await run(12):null
 if(ticket!==revision||compareSteps&&!coarse)return null
 const fine=await run(steps)
 if(coarse&&fine){
 let delta=0,node=0
 for(let j=0;j<fine.u.length;j+=6){
 const diff=1000*Math.hypot(...[0,1,2].map(k=>fine.u[j+k]-coarse.u[j+k]))
 if(diff>delta){delta=diff;node=j/6}
 }
 sensitivity.push([name,node+1,delta])
 }
 return fine
 }
 if(option.selectedIndex&&!steps)throw Error('Q4 → Newton')
 const {panels:basePanels,excluded:skipped}=option.selectedIndex?patches(rows,m,+gap.value/1000,+mat.value,+pois.value):{panels:[],excluded:[]}
 if(option.selectedIndex&&!basePanels.length){
  el('p',out,t('لا توجد شبكة متطابقة. راجع الزوايا والسماحية.','No matching grid. Check corners and tolerance.','אין רשת תואמת. בדקו פינות וסבולת.'),'warn')
  block(out,'Q4',['P','Reason'],skipped);return
 }
 const bending=!!(option.selectedIndex&&mode.selectedIndex)
 const q=bending?+pressure.value:0
 if(bending)for(const panel of basePanels)panel.bend=true
 const n=bending&&basePanels.some(p=>!p.wall)?2**density.selectedIndex:1
 const tie=bending&&ties.selectedIndex===1&&n>1
 if(batch){
  const factors=readCases(spec.value)
  const grid=refine(nodes,basePanels,n,tie?bars:[])
  if(!tie)grid.bars=bars
  grid.fixed=m.fixed
  const seen=new Map(),duplicates=[]
  const combinedH1=readH1()
  const reportDrift=storyCases(m)
  const tracker=envelope(+fy.value,+gamma.value,scope.value==='1')
  const levels=inputs.map(r=>r.map(e=>+e.value))
  const weight=[...(include?.selectedIndex===1?shell.rows:[]),...loftLoads]
  for(const [index,c] of factors.entries()){
   const name='C'+(index+1)
   try{
    const vectors=caseLoads(m,levels,+V.value,+k.value,weight,grid,q,c)
    const signature=JSON.stringify(vectors)
    if(seen.has(signature))duplicates.push([name,seen.get(signature)])
    else seen.set(signature,name)
    const result=await checkedRun([+E.value,+nu.value,vectors,grid.panels,grid.nodes,n,grid.bars],name)
    if(!result||ticket!==revision)return
    combinedH1?.collect(name,grid,result)
    tracker.collect(name,vectors,grid,result)
    reportDrift.collect(name,result.u)
   }catch(err){throw Error(name+' · '+err.message)}
  }
  const results=tracker.finish()
  const title=t('الحالات الحاكمة','Governing cases','מצבים קובעים')
  const data=[['UNAPPROVED',title,method.selectedOptions[0].text],[description],[partial],[limits],['E GPa','nu','fy MPa','gamma0','V kN','k','Q kPa','Q4 n'],[+E.value,+nu.value,fy.value,gamma.value,+V.value,+k.value,q,n],['W','G','A','q'],...levels]
  const section=(name,head,list)=>{
   if(!list.length)return
   block(out,name,head,list);data.push([name],head,...list)
  }
  const sorted=results.cases.slice().sort((a,b)=>b[5]-a[5])
  el('p',out,title+' · '+sorted[0][0]+' · '+t('أكبر إزاحة','Peak displacement','העתק מרבי')+' '+fmt(sorted[0][5])+' mm · #'+sorted[0][4],'result')
  el('p',out,partial,'warn')
  const over=results.ends.filter(row=>row.at(-1)==='OVER').length,missing=results.ends.filter(row=>row.at(-1)==='NOT CHECKED').length
  el('p',out,t('تجاوزات','Over limit','חריגות')+' '+over+' · '+t('دون نسبة محسوبة','No ratio computed','ללא יחס מחושב')+' '+missing+' / '+results.ends.length,'warn')
  const unique=t('توزيعات أحمال مختلفة','Distinct load patterns','תבניות עומס שונות')+' · '+seen.size+' / '+factors.length
  el('p',out,unique,duplicates.length?'warn':'')
  data.push([unique])
  if(combinedH1){
   const {governing,coverage,cases,omitted}=combinedH1.finish()
   const head='AISC 360-16 H1.1 · '
   const peak=governing[0]
   const summary=head+(peak?[peak[0],peak[2],'η '+fmt(peak[16]),peak[17]].join(' · '):'NOT CHECKED')
   el('p',out,summary,'warn')
   el('p',out,scopeH1(t),'warn')
   data.push([summary],[scopeH1(t)])
   section(head+t('تغطية الفحص','Coverage','כיסוי'),['P','Basis','Pc kN','Mcy kNm','Mcz kNm','Checked ends','Skipped tension','Skipped torsion','Scope'],coverage)
   section(head+t('الحالة الحاكمة لكل عنصر','Governing case per member','מצב קובע לכל מוט'),h1Header,governing)
   section(head+t('الطرف الحاكم لكل تركيبة','Governing end per case','קצה קובע לכל צירוף'),h1Header,cases)
   section(head+t('عناصر دون مدخلات','Members without inputs','מוטות ללא קלט'),['P','Status'],omitted)
   btn(out,'H1 · CSV',()=>csv([['AISC 360-16 H1.1 · PARTIAL / UNSIGNED'],[scopeH1(t)],['P','Basis','Pc kN','Mcy kNm','Mcz kNm','Checked ends','Skipped tension','Skipped torsion','Scope'],...coverage,['P','Status'],...omitted,h1Header,...cases]))
  }
  storyUI({report:reportDrift,out,el,btn,t,line,pick,table,fmt,csv})
  data.push(['Storey drift - original frame nodes'],storyHeader)
  for(const r of reportDrift.rows)data.push(r.map(v=>v??''))
  standardsUI({parent:out,t,el,btn,download,rows,results,bars,pack})
  vectorUI({results,out,t,el,btn,line,pick,table,fmt,download,factors})
  section(t('أحمال متطابقة','Identical loads','עומסים זהים'),['Case','Same as'],duplicates)
  section(t('المعاملات','Factors','מקדמים'),['ID','G','Q','Wx','Wz','Ex','Ez'],factors.map((f,i)=>['C'+(i+1),...f]))
  section(title,['ID','Fx kN','Fy kN','Fz kN','Node','Peak mm','Residual'],sorted)
  const pairs=(cols,tag)=>cols.flatMap(k=>[k,tag])
  section(t('قوى العناصر ونسب المقاومة','Member forces and ratios','כוחות ויחסים'),['P',...pairs(['N kN','Vy kN','Vz kN','T kNm','My kNm','Mz kNm','N+ / Npl,Rd','η elastic'],'Case / node / segment'),'Status'],results.ends)
  section(t('إزاحات العقد','Nodal displacements','העתקי צמתים'),['#',...pairs(['Total mm','X mm','Y mm','Z mm'],'Case')],results.nodes)
  section(t('ردود أفعال المساند','Support reactions','תגובות סמכים'),['#',...pairs(['Fx kN','Fy kN','Fz kN','Mx kNm','My kNm','Mz kNm'],'Case')],results.supports)
  section('Q4',['P',...pairs(['VM PK2 MPa','M11 kNm/m','M22 kNm/m','M12 kNm/m','Q1 kN/m','Q2 kN/m'],'Case / cell / GP')],results.plates)
  if(sensitivity.length)section('Newton 12 ↔ 24',['Case','Node','Max Δu mm'],sensitivity)
  section('Newton',['ID','Step','%','Iterations','Residual','mm','rad'],results.iterations)
  const included=new Set(grid.panels.map(p=>p.mark))
  const omitted=rows.filter(p=>p[0]>=3&&!included.has(p.mark)).map(p=>['P'+p.mark,'Excluded'])
  ;(rows.folds||[]).forEach((_,i)=>omitted.push(['FP-'+(i+1),'Excluded']))
  if(loftLoads.length)section('Loft · G',loftHeader,loftLoads)
  ;(rows.lofts||[]).forEach((_,i)=>omitted.push(['L'+(i+1),loftStatus(i)]))
  if(rows.shell)omitted.push(['Shell',include?.selectedIndex===1?'Weight only':'Excluded'])
  section(t('خارج صلابة الإطار','Outside frame stiffness','מחוץ לקשיחות המסגרת'),['ID','Status'],omitted)
  data.push(nh,...nr,...grid.nodes.slice(nodes.length).map((v,i)=>[nodes.length+1+i,...v.toArray(),'Q4']),bh,...br)
  if(grid.panels.length)data.push([warning],['Cell','P','Nodes','E GPa','ν','t m'],...grid.panels.map((p,i)=>[i+1,p.mark,p.ids.map(j=>j+1).join('/'),p.E,p.nu,p.t]))
  if(tie)data.push(['P','Segment','i','j','L m'],...grid.bars.filter(b=>b.segment).map(b=>[b.p.mark,b.segment,b.i+1,b.j+1,b.L]))
  reviewRecord({form,model:pack,data,out,t,btn,el,download})
  btn(out,'CSV',()=>csv(format(data)))
  return
 }
 async function analyze(size){
  const grid=refine(nodes,basePanels,size,tie?bars:[])
  const {nodes:gridNodes,panels}=grid,gridBars=tie?grid.bars:bars
  const vectors=gridNodes.map((_,i)=>loads[i]?.slice()||[0,0,0])
  const total=q?applyPressure(panels,vectors,q):0
  if(!vectors.some(r=>r.some(Boolean)))throw Error('Σ |F| = 0')
  const solution=steps?await checkedRun([+E.value,+nu.value,vectors,panels,gridNodes,size,gridBars],'Q4 × '+size):solve(m,+E.value,+nu.value,vectors)
  return solution&&{...solution,total,panels,gridBars,refinedNodes:gridNodes}
 }
 const prior=n>1?await analyze(n/2):null
 if(ticket!==revision)return
 const result=await analyze(n)
 if(!result||ticket!==revision)return
 const {refinedNodes,panels,total}=result
 const {u,reactions,gridBars}=result
 const forces=tie?physicalEnds(gridBars,result.forces):result.forces
 const data=[['PRELIMINARY · rigid joints, fixed base · no certification'],['E GPa','nu','axis','V kN','k','fy MPa','gamma M0','merge mm'],[+E.value,+nu.value,axis.selectedOptions[0].text,+V.value,+k.value,fy.value,gamma.value,+tol.value],nh,...nr,bh,...br,['Snap P','Node','mm'],...moves]
 if(refinedNodes.length>nodes.length){
  const newRows=refinedNodes.slice(nodes.length).map((v,i)=>[nodes.length+i+1,...v.toArray(),'Q4'])
  const generated=t('عقد البلاطة الإضافية','Additional slab nodes','צומתי תקרה נוספים')
  block(out,generated,nh,newRows)
  data.push([generated],nh,...newRows)
 }
 if(bending&&panels.some(p=>!p.wall)){
  const now=settlement(panels,u),prev=prior?settlement(prior.panels,prior.u):new Map()
  const compareTitle=t('أقصى إزاحة رأسية مطلقة لكل بلاطة مع الإشارة، الموجب للأسفل','Largest absolute vertical displacement per slab, signed positive down','העתק אנכי מרבי בערך מוחלט לכל תקרה, חיובי מטה')
  const columns=['P','Mesh','Node','mm','Prior mesh','Prior mm','Δ mm','Δ %','Limit mm','|δ| / limit']
  const maxAllowed=limitMM.valueAsNumber
  const comparison=Array.from(now,([mark,{mm,node}])=>{
   const old=prev.get(mark)?.mm
   const diff=old===undefined?null:Math.abs(mm-old)
   return [mark,n,node,mm,prior?n/2:'—',old??'—',diff??'—',diff!==null&&Math.abs(mm)>1e-10?diff*100/Math.abs(mm):'—',maxAllowed>0?maxAllowed:'—',maxAllowed>0?Math.abs(mm)/maxAllowed:'—']
  })
  const caution=t('فرق الشبكتين نسبةً إلى الشبكة الأدق. قد يختلف موضع الذروة. المقارنة لا تثبت التقارب. الحد اختياري يحدده المستخدم للإزاحة الكلية وليس فحص كود.','Difference relative to finer mesh. Peak location can change. Convergence unproven. Optional user limit for total displacement only, no code check.','הפרש ביחס לרשת העדינה. מיקום השיא עשוי להשתנות. אין הוכחת התכנסות. גבול משתמש להעתק הכולל בלבד, ללא בדיקת תקן.')
  el('p',out,compareTitle+' · '+fmt(Math.max(...comparison.map(r=>Math.abs(r[3]))))+' mm','result')
  el('p',out,caution,'warn')
  block(out,compareTitle,columns,comparison)
  data.push([compareTitle],[caution],columns,...comparison)
 }
 const names=[t('بلاطة','Slab','תקרה'),t('صفيحة','Plate','פלטה'),t('براغي','Bolts','ברגים'),t('لحام','Weld','ריתוך'),t('وصلة','Connection','חיבור'),t('قاعدة','Base','בסיס'),t('تسليح','Rebar','זיון')]
 const coupled=new Set(panels.map(c=>c.mark))
 const misses=new Map(skipped)
 const outside=rows.filter(p=>p[0]>=3&&!coupled.has(p.mark)).map(p=>['P'+p.mark,p.role||names[p[0]-3],misses.get(p.mark)||'Excluded'])
 ;(rows.folds||[]).forEach((_,i)=>outside.push(['FP-'+(i+1),'Bent plate','Excluded']))
 if(loftLoads.length){block(out,'Loft · G',loftHeader,loftLoads);data.push(loftHeader,...loftLoads)}
 ;(rows.lofts||[]).forEach((_,i)=>outside.push(['L'+(i+1),'Loft',loftStatus(i)]))
 if(rows.shell)outside.push(['Shell','Shell',include?.selectedIndex===1?'Weight only':'Excluded'])
 if(outside.length){
  const label=t('عناصر خارج مصفوفة الصلابة','Outside stiffness matrix','מחוץ למטריצת הקשיחות')
  block(out,label,['ID','Type','Reason'],outside);data.push([label],['ID','Type','Reason'],...outside)
 }
 if(panels.length){
  if(bending){
   const summary=t('انحناء وقص عرضي عند نقاط التكامل','Bending and transverse shear at integration points','כפיפה וגזירה רוחבית בנקודות אינטגרציה')
   const headers=['P','Cell','GP','M11 kNm/m','M22 kNm/m','M12 kNm/m','Q1 kN/m','Q2 kN/m']
   const moments=panels.flatMap((p,i)=>result.bending[i].map((v,j)=>[p.mark,i+1,j+1,...v]))
   const peak=Math.max(...moments.map(r=>Math.max(Math.abs(r[3]),Math.abs(r[4]))))
   const axisNote=t('المحاور المحلية للبلاطة X وZ وللجدار X وY. الإشارة حسب العمودي المحلي 1×2.','Local slab axes X,Z and wall axes X,Y. Signs follow local normal 1×2.','צירים מקומיים לתקרה X,Z ולקיר X,Y. הסימן לפי הנורמל המקומי 1×2.')
   el('p',out,'Σ Fy (Q4) = '+fmt(-total)+' kN · max |M11, M22| = '+fmt(peak)+' kNm/m','result')
   el('p',out,axisNote)
   block(out,summary,headers,moments)
   data.push([summary],[axisNote],['Additional pressure kPa','Additional Fy kN'],[q,-total],headers,...moments)
  }
  const label=t('إجهادات الأغشية عند نقاط التكامل','Membrane integration point stresses','מאמצי ממברנה בנקודות אינטגרציה')
  const head=['P','Cell','Nodes','w m','h m','Offset mm','GP','S11 MPa','S22 MPa','S12 MPa','VM (PK2) MPa']
  const vals=panels.flatMap((p,i)=>result.stresses[i].map((s,j)=>[p.mark,i+1,p.ids.map(k=>k+1).join('/'),p.w,p.h,p.offset*1000,j+1,...s]))
  el('p',out,'Q4 · '+panels.length+' · '+warning,'warn')
  block(out,label,head,vals)
  data.push([warning],['E GPa','nu','Tolerance mm'],[+mat.value,+pois.value,+gap.value],[label],head,...vals)
 }
 const excluded=rows.filter(p=>p[0]>=3&&!coupled.has(p.mark)).length
 const coverage=t('خارج صلابة الإطار: عناصر أخرى / صفائح مطوية / أسطح','Outside frame stiffness: other parts / bent plates / shells','מחוץ לקשיחות המסגרת: חלקים נוספים / פלטות מכופפות / קליפות')
 const counts=[excluded,rows.folds?.length||0,rows.shell?1:0]
 data.push(['Method',method.selectedOptions[0].text],[coverage,...counts])
 if(counts.some(Boolean))el('p',out,coverage+' · '+counts.join(' / '),'warn')
 if(result.trace){
  const label=t('سجل التقارب','Convergence history','היסטוריית התכנסות')
  const head=['Step','Load %','Newton','Max residual kN or kNm','Peak mm','Rotation rad']
  const compare=t('أقصى إزاحة خطية ثم غير خطية','Peak displacement, linear then nonlinear','העתק מרבי, ליניארי ואז לא ליניארי')
  const peak=result.trace.at(-1)[4]
  el('p',out,compare+' · '+fmt(result.linearMM)+' → '+fmt(peak)+' mm','result')
  if(sensitivity.length){
   const fields=['Grid','Node','Max Δu mm']
   block(out,'Newton 12 ↔ 24',fields,sensitivity)
   data.push(['Newton 12 ↔ 24'],fields,...sensitivity)
  }
  const chart=displacementPlot(result.trace,result.linearMM)
  const plot=el('div',out);plot.style.maxWidth='680px';plot.innerHTML=chart
  btn(out,t('منحنى الحمل والإزاحة','Load–displacement plot','גרף עומס והעתק')+' SVG',()=>download('svg',chart))
  block(out,label,head,result.trace)
  data.push([limits],[compare,result.linearMM,peak],[label],head,...result.trace)
 }
 if(!fy.value){
  const skipped=t('لم يُدخل إجهاد الخضوع. لا توجد فحوص مقاومة فولاذ في هذا الحل.','No yield strength supplied. No steel resistance checks in this solution.','לא הוזן חוזק כניעה. אין בדיקות תסבולת פלדה בפתרון זה.')
  el('p',out,skipped,'warn');data.push([skipped],['Members without steel checks',bars.length])
 }
 const checksRun=[]
 const add=(label,head,r)=>{if(head[0]==="P")checksRun.push({label,head,rows:r});block(out,label,head,r);data.push(head,...r)}
 if(shell){
  if(include?.selectedIndex===1){
   data.push(['SHELL DEAD LOAD ONLY · STATIC · NO SHELL STIFFNESS'])
   add(t('وزن السطح المضاف','Added shell weight','משקל המשטח שנוסף'),['Corner','Node','Share','Fy kN'],shell.rows)
   el('p',out,'Σ Fy · '+(-shell.weight).toFixed(4)+' kN · '+t('السطح فقط','Shell only','משטח בלבד'),'result').id='shellApplied'
  }else data.push(['SHELL EXCLUDED'])
 }
 const disp=refinedNodes.map((_,i)=>[i+1,...u.slice(i*6,i*6+6).map((v,j)=>j<3?v*1000:v)])
 const max=Math.max(...disp.map(r=>Math.hypot(...r.slice(1,4))))
 el('p',out,t('أكبر إزاحة عقدية','Peak nodal displacement','העתק צומתי מרבי')+' · '+fmt(max)+' mm','result')
 const visual=line(out),view=pick(visual,['3D','XY','ZY','XZ'])
 const span=Math.max(...['x','y','z'].map(key=>Math.max(...nodes.map(v=>v[key]))-Math.min(...nodes.map(v=>v[key]))))
 const scale=field(visual,t('تكبير الإزاحة','Displacement scale','הגדלת העתק')+' ×',Math.min(1e7,Math.max(1,Math.round(75*span/max))),1,1e7)
 scale.style.width='110px'
 const cv=el('canvas',out);cv.width=1000;cv.height=570
 el('p',out,t('رمادي للمحاور الأصلية وأحمر لوصل العقد بعد الإزاحة. الخطوط لا تمثل انحناء العنصر.','Gray original axes, red displaced node chords. Lines do not show member curvature.','אפור צירים מקוריים, אדום קווים בין צמתים מוזזים. ללא עקמומיות המוט.'))
 function paint(){
  const ctx=cv.getContext('2d');ctx.clearRect(0,0,1000,570)
  if(!scale.checkValidity())return
  function project([x,y,z]){return [[.8*x-.6*z,-y+.3*x+.4*z],[x,-y],[z,-y],[x,z]][+view.value]}
  const a=refinedNodes.map(v=>project(v.toArray())),b=refinedNodes.map((v,i)=>project(v.toArray().map((x,j)=>x+u[6*i+j]*scale.value)))
  const xy=a.concat(b),xs=xy.map(v=>v[0]),ys=xy.map(v=>v[1])
  const w=Math.max(...xs)-Math.min(...xs),h=Math.max(...ys)-Math.min(...ys)
  const ratio=Math.min(920/(w||1e-9),490/(h||1e-9))
  const left=Math.min(...xs),top=Math.min(...ys)
  const screen=([x,y])=>[500+(x-left-w/2)*ratio,285+(y-top-h/2)*ratio]
  for(const group of [a,b]){
   ctx.strokeStyle=group===a?'#8b9fae':'#c63a30';ctx.lineWidth=group===a?5:3
   ctx.beginPath()
   for(const {i,j} of gridBars){ctx.moveTo(...screen(group[i]));ctx.lineTo(...screen(group[j]))}
   ctx.stroke()
   ctx.lineWidth=1;ctx.strokeStyle=group===a?'#b3c5cc':'#098878';ctx.beginPath()
   for(const {ids} of panels){
    ctx.moveTo(...screen(group[ids[0]]))
    for(let j=1;j<4;j++)ctx.lineTo(...screen(group[ids[j]]))
    ctx.closePath()
   }
   ctx.stroke()
  }
  ctx.fillStyle='#056c68'
  fixed.forEach(i=>{const [x,y]=screen(a[i]);ctx.fillRect(x-7,y-7,14,14)})
 }
 view.onchange=scale.oninput=paint;paint()
 add(t('أحمال الطوابق','Level loads','עומסי מפלס'),['H m','W kN','G kN','A m²','q kPa','Wind kN','EQ kN'],report)
 add(t('الإزاحات','Displacements','העתקים'),['#','X mm','Y mm','Z mm','Rx rad','Ry rad','Rz rad'],disp)
 const units=['Fx kN','Fy kN','Fz kN','Mx kNm','My kNm','Mz kNm']
 add(t('ردود الأفعال','Reactions','תגובות'),['#',...units],fixed.map(i=>[i+1,...reactions.slice(i*6,i*6+6)]))
 add(t('قوى الأطراف المحلية','Local end forces','כוחות קצה מקומיים'),['P','#',...units],bars.flatMap(({p,i,j},n)=>[i,j].map((v,a)=>[p.mark,v+1,...forces[n].slice(6*a,6*a+6)])))
 if(tie){
  const connected=new Set(gridBars.filter(b=>b.segment).map(b=>b.parent))
  const info=t('كمرات مربوطة على الحافة','Beams tied along edges','קורות מחוברות לאורך שפה')+' · '+connected.size+' / '+bars.filter(b=>b.p[0]===1||b.p[0]===2).length
  el('p',out,info,connected.size?'result':'warn')
  const caveat=t('الفحوص العامة تستخدم طرفي العنصر الأصلي. جدول المقاطع الداخلية يعرض قوى كل جزء ونسبة مرنة إجمالية فقط عند تأكيد التصنيف. لا يفحص الوصلة أو الانبعاج داخل البحر.','General checks use original member ends. Interior stations show segment forces and only a gross elastic ratio if classification is confirmed. No connection or internal stability check.','הבדיקות הכלליות בקצות המוט המקורי. בתחנות הפנימיות מוצגים כוחות ויחס אלסטי ברוטו רק לאחר אישור סיווג. ללא בדיקת חיבור או יציבות פנימית.')
  el('p',out,caveat,'warn')
  const label=t('قوى أجزاء الكمرات','Beam segment forces','כוחות במקטעי קורות')
  const columns=['P','Segment','Node','x m','N kN','Vy kN','Vz kN','T kNm','My kNm','Mz kNm','η','Status']
  const values=[]
  for(const [i,b] of gridBars.entries()){
   if(!b.segment)continue
   const f=result.forces[i]
   const valid=scope.value==='1'&&fy.value&&gamma.value&&(b.p[7]||/^S[0-9]/.test(b.p.grade||''))
   const ratios=valid?grossCheck(b,f,+fy.value,+gamma.value):null
   for(let end=0;end<2;end++){
    const eta=ratios?ratios[3+end]:'—'
    values.push([b.p.mark,b.segment,(end?b.j:b.i)+1,(b.segment-1+end)*b.L,...f.slice(6*end,6*end+6),eta,!valid?'NOT CHECKED':eta>1?'OVER':'REVIEW'])
   }
  }
  data.push([info],[caveat])
  if(values.length){
   add(label,columns,values)
   const over=values.filter(r=>r.at(-1)==='OVER').length
   if(over)el('p',out,label+' · '+t('تجاوزات','Over limit','חריגות')+' '+over,'warn')
  }
 }
 if(fy.value)add('EN 1993-1-1 §6.2.3 · N+ / Npl,Rd',['P','N kN','Npl,Rd kN','N+ / Npl,Rd'],bars.map(({p,props},i)=>{
 if(!p[7]&&!/^S[0-9]/.test(p.grade||''))return [p.mark,forces[i][6],'STEEL ?','—']
 const n=forces[i][6],cap=props[0]*1000*fy.value/gamma.value
 return [p.mark,n,cap,n>1e-8?n/cap:'—']
 }))
 if(scope.value==='1'&&fy.value){
 const check=bars.map((b,i)=>{
 if(!b.p[7]&&!/^S[0-9]/.test(b.p.grade||''))return [b.p.mark,'STEEL ?']
 const v=grossCheck(b,forces[i],+fy.value,+gamma.value)
 return [b.p.mark,...v,v[5]>1?'OVER':'REVIEW']
 })
 check.sort((a,b)=>(b[6]||0)-(a[6]||0))
 if(!check.some(r=>r.length===8))el('p',out,t('لم يُفحص أي عنصر. حدّد مقطعًا فولاذيًا أو خامة فولاذية S.','No eligible members. Assign a steel profile or S grade.','לא נבדקו מוטות. הגדירו חתך פלדה או דרגת S.'),'warn')
 else
 el('p',out,'EN 1993-1-1:2005 · §6.2 · |N|/NRd + |My|/My,el + |Mz|/Mz,el · > 1 = '+check.filter(r=>r[6]>1).length+' · '+t('تم فحص','Checked','נבדקו')+' '+check.filter(r=>r.length===8).length+' / '+check.length,'warn')
 add('N + My + Mz · Class 1–3',['P','NRd kN','My,el kNm','Mz,el kNm','η i','η j','η max','Status'],check)
 }
 if(rectangle.value.trim()){
  const records=rectangleChecks(bars,forces,+fy.value,+gamma.value,rectangle.value)
  const skips=records.filter(r=>r.at(-1).startsWith('NOT CHECKED')).length
  const failures=records.filter(r=>r.at(-1)==='OVER').length
  el('p',out,'6.32 · '+t('أطراف غير مفحوصة','Unchecked ends','קצוות שלא נבדקו')+' '+skips+' · '+t('تجاوزات','Over limit','חריגות')+' '+failures,'warn')
  add('EN 1993-1-1:2005 · 6.31 / 6.32 · '+t('المستطيل المصمت فقط','Solid rectangle only','מלבן מלא בלבד'),['P','End','Axis','Class','Avy mm²','Avz mm²','N kN','Npl kN','M kNm','Mpl kNm','V ratio','MN kNm','η','Status'],records)
 }
 const buck=buckling({scope:scope.value,fy:+fy.value,E:+E.value,forces,add})
 const ltb=ltbCheck({scope:scope.value,fy:+fy.value,forces,add})
 const interaction=combined({buck,fy:+fy.value,forces,add})
 extra({scope:scope.value,fy:+fy.value,g0:+gamma.value,forces,add,buck,ltb,interaction})
 if(fy.value){
  const summary=steelSummary(checksRun)
  const over=summary.filter(r=>r[4]==='OVER').length
  const missing=summary.filter(r=>r[4]==='NOT CHECKED').length
  const panel=el('div',out)
  out.prepend(panel)
  el('p',panel,t('تجاوزات','Over limit','חריגות')+' '+over+' · '+t('دون نسبة محسوبة','No computed ratio','ללא יחס מחושב')+' '+missing+' / '+summary.length,over||missing?'warn':'result')
  const classes=classReport(bars,profiles,+fy.value)
  const flagged=classes.filter(r=>r[6]===4||r[7]===4)
  const notChecked=classes.filter(r=>r[8]==='NOT CHECKED').length
  const classTitle=t('تصنيف استرشادي للمقاطع','Indicative section classes','סיווג חתכים ראשוני')+' · EN 1993-1-1:2005 · 5.2'
  const classHeader=['P','Profile','fy MPa','ε','Web c/t or D/t','Flange c/t','Uniform N−','Pure Mz','Status']
  const scopeNote=t('ضغط منتظم وانحناء خالص حول z المحلي كلّ على حدة. أبعاد اسمية دون تدوير الزوايا. لا يحدّد التصنيف تحت الأحمال المركبة ولا يغيّر اختيارك للفئة.','Uniform compression and pure local z bending separately. Nominal sharp corners. Does not classify combined loads or change your class selection.','לחיצה אחידה וכפיפה טהורה סביב z מקומי בנפרד. פינות חדות נומינליות. אינו מסווג עומסים משולבים או משנה בחירה.')
  el('p',panel,scopeNote)
  el('p',panel,t('تحتاج مراجعة الفئة ٤','Class 4 review','בדיקת סיווג 4')+' · '+flagged.length+' / '+classes.length+' · '+t('غير مصنّف','Unclassified','לא סווג')+' '+notChecked,flagged.length||notChecked?'warn':'')
  if(flagged.length){
   const marks=new Set(flagged.map(r=>r[0]))
   for(const row of summary)if(marks.has(row[0]))row[5]=[row[5], 'CHECK CLASS 4'].filter(v=>v!=='—').join(' / ')
  }
  if(checksRun.some(r=>r.label.includes('6.28 · CHS'))){
   const note=t('الأنابيب الدائرية المنتظمة فقط. η تجمع نسبة القص الاسمي ونسبة إجهاد الالتواء للطرف الحاكم. لا يشمل الفحص انبعاج القص أو التفاعل مع القوى المحورية والعزوم.','Uniform circular tubes only. η sums nominal shear and torsional stress ratios at the governing end. Shear buckling and interaction with axial load or bending are excluded.','לצינורות עגולים אחידים בלבד. η מסכם יחסי גזירה ופיתול בקצה הקובע. ללא קריסת גזירה או שילוב עם עומס צירי וכפיפה.')
   el('p',panel,note,'warn')
   data.push([note])
  }
  const title=t('أعلى نسبة محسوبة لكل عنصر • مراجعة ساكنة جزئية','Highest computed ratio by member • partial static review','היחס המרבי שחושב לכל מוט • סקירה סטטית חלקית')
  const header=['P','Material','η max','Governing check','Status','Flags','Unchecked']
  const gaps=summary.filter(r=>r[4]!=='REVIEW'||r[5]!=='—'||r[6]!=='—')
  const gapTitle=t('عناصر بها تجاوزات أو تحذيرات أو فحوص ناقصة','Members with exceedances, warnings or missing checks','מוטות עם חריגות, אזהרות או בדיקות חסרות')
  const audit=t('سجل الحالة الحالية فقط. لا يشمل جميع تراكيب الأحمال أو الملاحق الوطنية أو اعتمادًا هندسيًا.','Single load case only. No full combination or national annex coverage, no engineering approval.','מצב העמסה יחיד. ללא כיסוי מלא של שילובים ונספחים לאומיים וללא אישור הנדסי.')
  el('p',panel,audit,'warn')
  block(panel,gapTitle,header,gaps)
  data.push([audit],[gapTitle,gaps.length],header,...gaps)
  block(panel,title,header,summary)
  block(panel,classTitle,classHeader,classes)
  data.push([title],header,...summary,[classTitle],[scopeNote],classHeader,...classes)
 }
 reviewRecord({form,model:pack,data,out,t,btn,el,download})
 btn(out,'CSV',()=>csv(format(data)))
 }catch(e){if(ticket!==revision)return;out.replaceChildren();el('p',out,t('تعذّر الحساب','Cannot solve','החישוב נכשל')+' · '+e.message,'warn')}
 }
 }
 tol.oninput=()=>{stopLast?.();area.replaceChildren()}
 btn(top,t('تحديث العقد','Rebuild nodes','עדכון צמתים'),render)
 render()
}
