import {element} from './space.js'
import {fullUI} from './fullUI.js'
import {nodal} from './nodal.js'
import {parseSpectrum,spectrum} from './spectrum.js'
export function modalUI({area,m,E,nu,axis,inputs,form,t,el,field,line,btn,block,csv,format}){
 const box=el('details',area)
 box.style='background:white;padding:12px;border-radius:10px;margin:12px 0'
 el('summary',box,t('التحليل الزلزالي الطيفي','Response spectrum','ספקטרום תגובה')+' · CQC').style='cursor:pointer;font-weight:bold;color:#086c66'
 const method=el('select',box)
 method.id='modalMethod'
 method.add(new Option(t('عقدي ثلاثي الأبعاد','3D nodal masses','מסות צומת במרחב'),'3D'))
 method.add(new Option(t('كل الأنماط الانتقالية XYZ','All translational modes XYZ','כל האופנים התרגומיים XYZ'),'full'))
 method.add(new Option(t('X وZ • طيف أفقي مشترك','X and Z • shared horizontal spectrum','X ו-Z • ספקטרום אופקי משותף'),'xz'))
 method.add(new Option(t('إثارة رأسية Y • كل الأنماط','Vertical Y • all modes','עירור אנכי Y • כל האופנים'),'vertical'))
 method.add(new Option(t('تماثل دوراني • كل الأنماط','Cyclic symmetry • all modes','סימטריה סיבובית • כל האופנים'),'ring'))
 method.add(new Option(t('مراجعة ملف الأنماط','Audit imported modes','בדיקת קובץ אופנים'),'audit'))
 const audit=el('div',box);audit.hidden=true
 el('p',audit,t('نزّل بيانات النموذج والمحلّل المساعد وشغّله في المجلد نفسه على حاسوب فيه Python وNumPy وSciPy. اختر ملف modes.bin الناتج. يجري الفحص محليًا. حدّد الاتجاه الموافق للطيف.','Save model and helper together. Run helper on a computer with Python, NumPy and SciPy. Select modes.bin for local review. Match direction to spectrum.','שמרו מודל ותוכנה באותה תיקייה. הפעילו עם Python, NumPy ו-SciPy. בחרו modes.bin לבדיקה מקומית והתאימו כיוון לספקטרום.'))
 const upload=el('input',audit);upload.id='basisFile';upload.type='file';upload.accept='.bin'
 const checkDir=el('select',audit);checkDir.id='auditDirection'
 for(const a of ['X','Y','Z','XYZ'])checkDir.add(new Option(a==='XYZ'?t('طيف اختبار واحد للاتجاهات الثلاثة','Shared test spectrum for all axes','ספקטרום בדיקה משותף'):a,a))
 checkDir.add(new Option(t('XYZ • طيف رأسي مستقل','XYZ • separate vertical spectrum','XYZ • ספקטרום אנכי נפרד'),'XYZ2'))
 btn(audit,t('تنزيل بيانات النموذج','Download model data','הורדת נתוני מודל'),()=>{
  if([E,nu,...inputs.map(r=>r[0])].some(e=>!e.reportValidity()))return
  const weights=inputs.map(r=>+r[0].value)
  if(weights.some(x=>x<=0)){out.replaceChildren();el('p',out,'W > 0','warn');return}
  const entries=m.bars.map(b=>[b.i,b.j,...element(b,E.value*1e6,+nu.value).global.map(r=>Array.from(r))])
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify({entries,floors:m.floors,n:m.nodes.length,weights})],{type:'application/json'}))
  a.download='frame.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)
 })
 const helper=el('a',audit,'modal-helper.py');helper.href='/modal-helper.py';helper.download='modal-helper.py'
 const ring=el('div',box);ring.hidden=true
 el('p',ring,t('للقطاعات المتطابقة حول محور Y المار بمركز العقد، دون عقد على المحور. يُفحص تطابق المساند والمقاطع واتجاهات العناصر. اختر طيفًا مطابقًا لاتجاه الإثارة.','Identical sectors around Y through the node centroid, without central nodes. Checks supports, sections and member orientations. Match the spectrum to the excitation direction.','למגזרים זהים סביב ציר Y דרך מרכז הצמתים ללא צמתים על הציר. נבדקים סמכים, חתכים וכיוונים. התאימו את הספקטרום לכיוון העירור.'))
 const count=field(ring,t('عدد القطاعات','Sector count','מספר מגזרים'),'',3,500,1)
 count.id='sectorCount'
 const direction=el('select',ring)
 for(const key of ['X','Y','Z','XYZ'])direction.add(new Option(key,key))
 method.add(new Option(t('متوسط الطوابق حتى ٣٢','Floor means up to 32','ממוצעי קומות עד 32'),'2D'))
 el('p',box,t('تحليل منفصل عن الأحمال الساكنة. وزن W موزع بالتساوي على عقد كل منسوب. كتلة انتقالية XYZ دون عزم قصور دوراني. في الوضع السريع حتى ٤٨ عقدة حرة تُحسب كل الأنماط، ثم تقريب اتجاهي للأنماط المتقاربة. الانجراف من متوسط المنسوب. لا تحجيم كودي.','Independent of static loads. W split equally among each level’s nodes. XYZ masses without rotary inertia. Quick mode computes all modes up to 48 free nodes, then converged directional approximation. Drift from level averages. No code scaling.','נפרד מעומסים סטטיים. W מחולק שווה בין צמתי הקומה. מסות XYZ ללא אינרציה סיבובית. במצב מהיר כל האופנים עד 48 צמתים חופשיים ואחר כך קירוב כיווני. סחיפה מממוצעי קומות. ללא התאמה לתקן.'),'warn')
 el('p',box,t('ألصق طيف التسارع الزائف الموافق للتخميد. كل سطر فترة بالثواني ثم تسارع بوحدة g، بترتيب زمني متزايد. استيفاء خطي دون استقراء.','Paste pseudo-acceleration spectrum for the specified damping. One T in seconds and Sa in g per line, increasing T. Linear interpolation, no extrapolation.','הדביקו ספקטרום תאוצה מדומה לריסון הנבחר. בכל שורה זמן בשניות ותאוצה ביחידות g בסדר עולה. אינטרפולציה ליניארית בלבד.'))
 const text=el('textarea',box);text.id='saCurve';text.dir='ltr';text.placeholder='T (s)    Sa (g)';text.rows=5;text.style='width:100%;box-sizing:border-box;padding:9px;font:15px monospace'
 method.add(new Option(t('قص القاعدة السريع • ثلاثة اتجاهات','Rapid base shear • three axes','גזירת בסיס מהירה • שלושה צירים'),'rapid'))
 method.add(new Option(t('جميع الأنماط • كل العقد XYZ','All modes • every node XYZ','כל האופנים • כל הצמתים XYZ'),'complete'))
 const extra=el('div',box);extra.hidden=true
 el('p',extra,t('الطيف أعلاه أفقي مشترك X وZ. أدخل هنا الطيف الرأسي Y بالتخميد نفسه.','Above: horizontal X and Z. Enter vertical Y below at the same damping.','למעלה ספקטרום אופקי X ו-Z. הזינו כאן ספקטרום אנכי Y באותו ריסון.'))
 const vertical=text.cloneNode();vertical.id='verticalCurve';extra.append(vertical)
 const bar=line(box),d=field(bar,'ξ %',5,.01,50)
 const out=el('div',box)
 const full=fullUI({m,box,out,el,t,btn,block,csv,format})
 const reset=()=>{full.clearStatus();full.save.hidden=method.value!=='complete';extra.hidden=!(method.value==='audit'&&checkDir.value==='XYZ2')&&!(method.value==='ring'&&direction.value==='XYZ')&&!['rapid','complete'].includes(method.value);audit.hidden=method.value!=='audit';ring.hidden=method.value!=='ring';full.stop();out.replaceChildren();full.info.hidden=!['full','vertical','xz','complete'].includes(method.value)}
 form.addEventListener('input',reset);form.addEventListener('change',reset)
 vertical.oninput=checkDir.onchange=upload.onchange=count.oninput=direction.onchange=text.oninput=d.oninput=method.onchange=reset
 btn(bar,t('حساب الطيف','Run spectrum','חישוב ספקטרום'),()=>{
  reset()
  if([E,nu,d,...inputs.map(r=>r[0])].some(e=>!e.reportValidity()))return
  try{
   const curve=parseSpectrum(text.value),dir=axis.value==='0'?0:2
   if(['rapid','complete'].includes(method.value))return full.run([+E.value,+nu.value,inputs.map(r=>+r[0].value),method.value==='rapid'?'RITZ3':'FULL3',curve,d.value/100,parseSpectrum(vertical.value)])
   if(method.value==='audit'){
    if(!upload.files[0])throw Error('modes.bin')
    if(checkDir.value==='XYZ2')return full.run([+E.value,+nu.value,inputs.map(r=>+r[0].value),'XYZ',curve,d.value/100,parseSpectrum(vertical.value)],0,upload.files[0])
    return full.run([+E.value,+nu.value,inputs.map(r=>+r[0].value),checkDir.value==='XYZ'?'XYZ':checkDir.selectedIndex,curve,d.value/100],0,upload.files[0])
   }
   if(method.value==='ring'){
    if(!count.reportValidity()||!Number.isInteger(+count.value)||+count.value<3)throw Error('3 ≤ N ≤ 500')
    if(direction.value==='XYZ')return full.run([+E.value,+nu.value,inputs.map(r=>+r[0].value),'FULL3',curve,d.value/100,parseSpectrum(vertical.value)],+count.value)
    return full.run([+E.value,+nu.value,inputs.map(r=>+r[0].value),direction.selectedIndex,curve,d.value/100],+count.value)
   }
   if(['full','vertical','xz','complete'].includes(method.value))return full.run([+E.value,+nu.value,inputs.map(r=>+r[0].value),method.value==='xz'?'XZ':method.value==='vertical'?1:dir,curve,d.value/100])
   const spatial=method.value==='3D'
   const {base,list,levels,nodes,partial,member}=(spatial?nodal:spectrum)(m,+E.value,+nu.value,inputs.map(r=>+r[0].value),dir,curve,d.value/100)
   const h1=['#','T s','Sa g','Mass %','Σ %','V kN'],h2=['H m','W kN','|u| mm','Drift %']
   let sum=0
   const rows=list.map((r,i)=>[i+1,r.T,r.sa,r.percent,sum+=r.percent,r.V])
   el('p',out,'CQC · '+(dir?'Z':'X')+' · V = '+base.toPrecision(6)+' kN','result')
   const tag=!spatial?'FLOOR':partial?'3D · RITZ':'3D · XYZ'
   el('p',out,tag+' · '+t('الكتلة المشاركة','Participating mass','מסה משתתפת')+' '+sum.toFixed(3)+' %',sum<99.999?'warn':'')
   if(partial)el('p',out,t('استخراج جزئي. راجع الكتلة المتبقية ومتطلبات الكود.','Partial extraction. Review residual mass and code requirements.','חילוץ חלקי. בדקו מסה שיורית ודרישות תקן.'),'warn')
   const coords=['#','X m','Y m','Z m','|Ux| mm','|Uy| mm','|Uz| mm']
   if(nodes)block(out,t('قمم إزاحات العقد غير المتزامنة','Non-simultaneous nodal peaks','שיאי העתק לא בו זמניים'),coords,nodes)
   block(out,t('الأنماط ومشاركة الكتلة','Modes and effective mass','אופנים והשתתפות מסה'),h1,rows)
   block(out,t('الإزاحات والانجراف النسبي','Displacements and drift','העתקים וסחיפה'),h2,levels)
   const forces=['P','#','|Fx| kN','|Fy| kN','|Fz| kN','|Mx| kNm','|My| kNm','|Mz| kNm']
   const selected=el('div',out)
   let ends=[]
   if(member){
    el('p',selected,t('قمم قوى الطرفين المحلية غير متزامنة. لا تستخدمها كحالة تحميل واحدة.','Local end peaks are not simultaneous. Do not use as one load case.','שיאי כוחות הקצה אינם בו זמניים. אין לשלבם כמצב עומס אחד.'),'warn')
    const pick=el('select',selected),result=el('div',selected)
    m.bars.forEach(({p},i)=>pick.add(new Option('P'+p.mark+' · '+(p[7]||''),i)))
    pick.onchange=()=>{
     result.replaceChildren()
     ends=member(+pick.value)
     block(result,'CQC · P'+ends[0][0],forces,ends)
     result.firstChild.open=true
    }
    pick.onchange()
   }
   btn(out,'CQC · CSV',()=>csv(format([[tag,'CQC · PRELIMINARY · NO CODE SCALING','Mass %',sum],['Axis','E GPa','nu','Damping %','V kN'],[dir?'Z':'X',+E.value,+nu.value,+d.value,base],['T s','Sa g'],...curve,h1,...rows,h2,...levels,...(nodes?[coords,...nodes,forces,...ends]:[]),['Mode',...levels.flatMap(r=>['X mm @ '+r[0],'Z mm @ '+r[0]])],...list.map((r,i)=>[i+1,...r.u.map(x=>1000*x)])])))
  }catch(e){el('p',out,t('راجع الأوزان ونطاق الطيف','Check weights and spectrum range','בדקו משקל וטווח ספקטרום')+' · '+e.message,'warn')}
 },true)
}
