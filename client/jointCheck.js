export const jointMethods=['AISC 360-16 J4.2 LRFD','AISC 360-16 J4.2 ASD','AISC 360-16 J4.3 LRFD','AISC 360-16 J4.3 ASD','EN 1993-1-8:2005 · 3.4 · 8.8','AISC 360-16 J3.10 LRFD','AISC 360-16 J3.10 ASD','EN 1993-1-8:2005 · Bp,Rd','ACI 318-19 · 24.4.3.2','AISC 360-16 J4.1 LRFD','AISC 360-16 J4.1 ASD','AISC 360-16 J3-6b,d LRFD','AISC 360-16 J3-6b,d ASD','AISC 360-16 J3-6e,f LRFD','AISC 360-16 J3-6e,f ASD']
export function jointCheck(index,values){
 const bolt=index===4,block=index===2||index===3
 if(!Number.isInteger(index)||!jointMethods[index]||values.length!==(index===8?3:bolt?4:block?7:5)||!values.every((v,i)=>Number.isFinite(v)&&(bolt&&i>=2?v>=0:v>0)))throw Error('Input')
 let checks
 if(index>=11){
 const [d,lc,t,fu,load]=values
 const factor=(index%2?.75:.5)*t*fu/1000
 const cases=index<=12?[['J3-6b',3*d],['J3-6d',1.5*lc]]:[['J3-6e',2*d],['J3-6f',lc]]
 checks=cases.map(([key,v])=>[key,v*factor,load/(v*factor)])
 }else if(index>=9){
 const [fy,fu,ag,ae,load]=values
 if(fu<fy||ae>ag)throw Error('Fy ≤ Fu · Ae ≤ Ag')
 const gross=fy*ag/1000*(index===9?.9:1/1.67)
 const net=fu*ae/1000*(index===9?.75:.5)
 checks=[['J4-1',gross,load/gross],['J4-2',net,load/net]]
 }else if(index===8){
 const [width,depth,area]=values,min=.0018*width*depth
 checks=[['As,min',min,min/area]]
 }else if(index===7){
 const [dm,t,fu,gamma,load]=values
 const cap=.6*Math.PI*dm*t*fu/gamma/1000
 checks=[['Bp,Rd',cap,load/cap]]
 }else if(index===5||index===6){
 const [d,lc,t,fu,load]=values
 const factor=(index===5?.75:.5)*t*fu/1000
 checks=[['J3-6a',2.4*d*factor],['J3-6c',1.2*lc*factor]].map(([key,v])=>[key,v,load/v])
 }else if(bolt){
 // Ordinary class 8.8, normal hole, one shear plane through threads.
 const [As,gamma,V,T]=values
 const shear=.6*800*As/gamma/1000,tension=.9*800*As/gamma/1000
 checks=[['V',shear,V/shear],['T',tension,T/tension],['V + T',null,V/shear+T/(1.4*tension)]]
 }else{
 const [fy,fu,ag,an,load,ant,u]=values,asd=index%2
 if(fu<fy||an>ag||block&&![.5,1].includes(u))throw Error('Fy ≤ Fu · Anv ≤ Agv · Ubs = 0.5 / 1')
 const gross=.6*fy*ag/1000,net=.6*fu*an/1000,fracture=asd?.5:.75
 const caps=block?[['J4-5 · Anv',(net+u*fu*ant/1000)*fracture],['J4-5 · Agv',(gross+u*fu*ant/1000)*fracture]]:[['J4-3',gross/(asd?1.5:1)],['J4-4',net*fracture]]
 checks=caps.map(([key,v])=>[key,v,load/v])
 }
 if(checks.some(([,v,r])=>v!==null&&(!Number.isFinite(v)||v<=0)||!Number.isFinite(r)))throw Error('Range')
 const [control,,ratio]=checks.reduce((a,b)=>b[2]>a[2]?b:a)
 return {unit:index===8?'mm²':'kN',checks,ratio,control,state:ratio>1?'OVER':'REVIEW'}
}
export function jointUI({panel,t,el,btn,download}){
 const box=el('details',panel)
 el('summary',box,t('الصفائح والبراغي وتسليح الانكماش والحرارة','Plates, bolts and shrinkage reinforcement','לוחות, ברגים וזיון להתכווצות וטמפרטורה')).style='padding:12px;cursor:pointer;font-weight:bold'
 const mode=el('select',box)
 mode.style='width:100%;padding:10px'
 for(const m of jointMethods)mode.add(new Option(m))
 const note=el('p',box),grid=el('div',box),result=el('pre',box)
 grid.style='display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px'
 result.style='white-space:pre-wrap;direction:ltr;overflow-wrap:anywhere'
 let inputs,record
 const reset=()=>{record=null;save.disabled=true;result.textContent=''}
 const calc=btn(box,t('احسب النسبة','Calculate ratio','חישוב יחס'),()=>{
 reset()
 try{
 if(inputs.some(f=>!f.value.trim()))throw Error('…')
 const values=inputs.map(f=>Number(f.value)),i=mode.selectedIndex,r=jointCheck(i,values)
 record={method:jointMethods[i],status:'PARTIAL / UNSIGNED',scope:note.textContent,inputs:Object.fromEntries(inputs.map((f,j)=>[f.dataset.key,values[j]])),result:r}
 result.textContent=[...r.checks.map(([k,v,x])=>k+' · '+(v===null?'':+v.toPrecision(7)+ ' '+r.unit+' · ')+'η '+x.toPrecision(6)),r.control+' · '+r.state].join('\n')
 save.disabled=false
 }catch(e){result.textContent=t('راجع المدخلات','Check inputs','בדקו נתונים')+' · '+e.message}
 })
 const save=btn(box,'↓ JSON',()=>download('json',JSON.stringify(record,null,2)))
 function render(){
 reset();grid.replaceChildren()
 const i=mode.selectedIndex
 note.textContent=i===4?t('برغي عادي 8.8 غير غاطس، ثقب عادي ومستوى قص واحد في السن. أدخل القوى على برغي واحد بما فيها أثر الرفع. لا يشمل التحمل الموضعي أو الثقب القصّي أو التخفيضات.','Ordinary non-countersunk 8.8 bolt, normal hole, one threaded shear plane. Enter single bolt actions including prying. Excludes bearing, punching and reductions.','בורג 8.8 רגיל ללא ראש שקוע, חור רגיל ומישור גזירה אחד בתבריג. כוחות לבורג כולל מינוף. ללא מעיכה, חדירה והפחתות.'):t('أدخل المساحات المتحقّق منها لمسار واحد والحمل بالطريقة المختارة. افحص كل مسار محتمل على حدة. Ubs يساوي 1 للشد المنتظم و0.5 لغير المنتظم.','Verified areas for one path and demand on the selected basis. Check every candidate path separately. Ubs is 1 for uniform and 0.5 for nonuniform tensile stress.','הזינו שטחים מאומתים למסלול יחיד ועומס בשיטה שנבחרה. בדקו כל מסלול בנפרד. Ubs שווה 1 למאמץ מתיחה אחיד ו־0.5 ללא אחיד.')
 if(i===5||i===6)note.textContent=t('ثقب قياسي واحد مع اعتبار التشوه تحت حمل الخدمة. أدخل قطر البرغي والمسافة الصافية باتجاه القوة وحمل البرغي حسب الطريقة المختارة.','One standard hole, service deformation considered. Enter bolt diameter, clear distance along force and per-bolt demand on the selected basis.','חור רגיל עם התחשבות בעיוות בשירות. הזינו קוטר בורג, מרחק נקי בכיוון הכוח ועומס לבורג לפי השיטה.')
 if(i===7)note.textContent=t('ثقب قصّي تحت رأس برغي غير غاطس أو صامولة. dm هو الأصغر بين متوسطَي القياس عبر الزوايا والأوجه للرأس والصامولة. أدخل شد البرغي شاملًا أثر الرفع ومعامل الملحق الوطني.','Punching under an ordinary bolt head or nut. Use the smaller mean across flats and points of head or nut, tension including prying and the national annex factor.','חדירה מתחת לראש בורג רגיל או אום. השתמשו בממוצע הקטן בין מידות הפאות והקודקודים של הראש והאום, מתיחה כולל מינוף ומקדם הנספח הלאומי.')
 if(i===8)note.textContent=t('الحد الأدنى لتسليح الانكماش والحرارة بقضبان مشوهة في اتجاه واحد. أدخل مساحة التسليح المتوفر لنفس الشريحة. النسبة هي المطلوب على المتوفر. لا يشمل التباعد أو الانحناء.','Minimum deformed shrinkage and temperature reinforcement in one direction. Use provided area for the same strip. Ratio is required over provided. Excludes spacing and flexure.','מינימום זיון מצולע להתכווצות וטמפרטורה בכיוון אחד. הזינו שטח קיים לאותה רצועה. היחס הוא דרוש חלקי קיים. ללא מרווחים וכפיפה.')
 if(i>=9)note.textContent=t('شد عنصر الوصلة. أدخل المساحة الإجمالية والمساحة الصافية الفعالة بعد التخفيضات والحمل وفق الطريقة المختارة. لا يشمل القص الكتلي.','Connecting element in tension. Enter gross area, effective net area after reductions and demand on the selected basis. Excludes block shear.','רכיב חיבור במתיחה. הזינו שטח מלא, שטח נטו אפקטיבי לאחר הפחתות ועומס בשיטה הנבחרת. ללא גזירת גוש.')
 if(i>=11){
 note.textContent=(i<=12?t('ثقب قياسي واحد عند عدم اعتبار تشوه الثقب تحت حمل الخدمة في التصميم.','One standard hole where service-load hole deformation is not a design consideration.','חור רגיל אחד כאשר עיוות בעומס שירות אינו שיקול תכן.'):t('شق طويل عمودي على اتجاه القوة.','Long slot perpendicular to the force.','חריץ ארוך ניצב לכוח.'))+' '+t('أدخل المسافة الصافية باتجاه القوة وحمل البرغي الواحد. لا يشمل صلاحية نوع الثقب أو الانزلاق أو البراغي العابرة لمقطع صندوقي غير مقوّى.','Enter clear distance along the force and load per bolt. Hole eligibility, slip and through-bolts in unstiffened box sections excluded.','הזינו מרחק נקי בכיוון הכוח ועומס לבורג. ללא בדיקת התאמת החור, החלקה או בורג עובר בחתך חלול לא מוקשח.')
 }
 const labels=i>=9&&i<=10?['Fy MPa','Fu MPa','Ag mm²','Ae mm²','R kN']:i===8?['b mm','h mm','As mm²']:i===7?['dm mm','tp mm','fu MPa','γM2','Ft,Ed kN']:i>=5?['d mm','lc mm','t mm','Fu MPa','R kN']:i===4?['As mm²','γM2','VEd kN','TEd kN']:['Fy MPa','Fu MPa','Agv mm²','Anv mm²','R kN',...(i>=2?['Ant mm²','Ubs']:[])]
 inputs=labels.map(k=>{
 const f=el('input',el('label',grid,k));f.type='number';f.step='any';f.dataset.key=k;f.style='width:100%;box-sizing:border-box;padding:9px';f.oninput=reset;return f
 })
 }
 mode.onchange=render;render()
}
