import {chordReview} from './chordReview.js'
import {massReview} from './massReview.js'
import {clearMatrices} from './modalStore.js'
import {nodeReview} from './nodeReview.js'
import {driftPanel} from './drift.js'
export function fullUI({m,box,out,el,t,btn,block,csv,format}){
 let worker=null,monitor
 const n=3*(m.nodes.length-m.fixed.length)
 const size=Math.ceil((16*n*n+6400*m.bars.length)/1048576)
 const info=el('p',box,'','warn')
 info.hidden=true
 box.insertBefore(info,box.querySelector('textarea'))
 info.textContent=t('للإثارة الرأسية أدخل طيفًا رأسيًا مستقلًا. كل أنماط الكتل الانتقالية دون قصور دوراني مستقل. الذاكرة التقديرية للمصفوفات فقط وقد يطول الحساب أو تنفد ذاكرة الجهاز. استخدم حاسوبًا للنماذج الكبيرة.','For vertical excitation enter a separate vertical spectrum. All translational mass modes without independent rotary inertia. Matrix memory estimate only. Large jobs may take a long time or exhaust device memory. Use a desktop for large models.','לעירור אנכי הזינו ספקטרום אנכי נפרד. כל אופני המסה התרגומית ללא אינרציה סיבובית עצמאית. אומדן זיכרון למטריצות בלבד. מודלים גדולים עלולים לדרוש זמן וזיכרון רב. מומלץ מחשב.')+' · '+n+' × '+n+' · ~'+size+' MiB'
 const save=el('div',box)
 box.insertBefore(save,info.nextSibling)
 save.hidden=true
 const label=el('label',save)
 const resume=el('input',label);resume.type='checkbox';resume.id='resumeFlex'
 label.append(t('حفظ المصفوفة والأنماط ونتائج كل اتجاه على هذا الجهاز للإطار المتصل','Save matrix, mode progress and responses by axis locally for a connected frame','שמירת המטריצה, התקדמות האופנים והתוצאות לפי ציר למסגרת מחוברת'))
 const storage=el('p',save)
 const peakBytes=16*n*n+32*n
 async function checkSpace(){
  storage.textContent=''
  if(!resume.checked||!navigator.storage?.estimate)return
  try{
   const {quota,usage}=await navigator.storage.estimate()
   if(!resume.checked||!Number.isFinite(quota-usage))return
   const free=Math.max(0,quota-usage)
   storage.textContent=t('مساحة المتصفح المتاحة تقريبًا','Estimated browser space available','שטח דפדפן פנוי משוער')+' · '+Math.floor(free/1048576)+' MiB'
   storage.className=free<peakBytes?'warn':''
   if(free<peakBytes)storage.textContent+=' · '+t('قد يتعذر الاستئناف. يمكنك متابعة الحساب دون حفظ.','Resume may fail. You can calculate without saving.','ייתכן שלא ניתן יהיה לחדש. אפשר לחשב ללא שמירה.')
  }catch{}
 }
 resume.addEventListener('change',checkSpace)
 el('p',save,t('للاستئناف أعد فتح النموذج نفسه وفعّل الخيار. تقدير لحجم مصفوفتَي الحفظ فقط','Reopen the same model and enable this option to resume. Estimated storage for two matrix checkpoints only','לחידוש פתחו אותו מודל וסמנו מחדש. אומדן לשתי מטריצות שמורות בלבד')+' '+Math.ceil(peakBytes/1048576)+' MiB')
 const state=el('p',save)
 const axisState=el('p',save)
 const warning=el('p',save,'','warn')
 warning.hidden=true
 function clearStatus(){
  axisState.textContent='';state.textContent='';warning.hidden=true
 }
 axisState.id='responseState'
 axisState.setAttribute('aria-live','polite')
 btn(save,t('مسح بيانات التحليل المحفوظة','Clear saved analysis data','מחיקת נתוני החישוב השמורים'),async()=>{
  if(worker){state.textContent=t('أوقف الحساب أولًا','Stop calculation first','יש לעצור את החישוב תחילה');return}
  try{await clearMatrices();clearStatus();checkSpace();state.textContent=t('تم المسح','Cleared','נמחק')}catch{state.textContent='IndexedDB · '+t('تعذّر المسح','Clear failed','מחיקה נכשלה')}
 })
 function stop(){
  worker?.terminate();worker=null;clearInterval(monitor)
 }
 function run(args,sectors=0,file=null){
  stop()
  const axisLabels=[],origins=['COMPUTED','COMPUTED','COMPUTED']
  axisState.textContent=''
  const status=el('p',out,'0%','result'),progress=el('progress',out)
  const start=performance.now()
  const elapsed=()=>Math.round((performance.now()-start)/1000)
  const summary=t('العقد الحرة','Free nodes','צמתים חופשיים')+' '+n/3+' · '+t('المثبّتة','Fixed','רתומים')+' '+m.fixed.length+' · '+(args[3]==='RITZ3'?t('درجات الحرية الانتقالية','Translational DOFs','דרגות חופש תרגומיות'):t('الأنماط','Modes','אופנים'))+' '+n
  const clock=el('p',out,summary)
  progress.style.width='100%';progress.max=100;progress.setAttribute('aria-label',t('تقدم الحل','Progress','התקדמות'))
  btn(out,t('إيقاف الحساب','Stop calculation','עצירת חישוב'),()=>{stop();out.replaceChildren()})
  let pause
  if(resume.checked&&args[3]==='FULL3'&&!sectors){
   const label=el('label',out)
   label.hidden=true
   pause=el('input',label)
   Object.assign(pause,{type:'checkbox',id:'pauseCheckpoint'})
   label.append(t('توقف بعد الحفظ التالي على هذا الجهاز','Pause at the next local checkpoint','השהיה לאחר השמירה המקומית הבאה'))
  }
  function fail(msg){if(msg==='Cyclic symmetry / Y')msg=t('تعذّر مطابقة القطاعات حول Y. تحقق من العدد واتجاه الأطراف والمقاطع والعقد.','Sector mismatch around Y. Check count, end orientation, sections and nodes.','אין התאמה סביב Y. בדקו מספר מגזרים, כיוון, חתכים וצמתים.');stop();out.replaceChildren();el('p',out,t('لم يكتمل الحل','Solution incomplete','החישוב לא הושלם')+' · '+msg,'warn')}
  try{
   const task=worker=new Worker(new URL('./modalWorker.js',import.meta.url),{type:'module'})
   monitor=setInterval(()=>{if(!box.isConnected||!box.closest('dialog[open]'))stop();else clock.textContent=summary+' · '+elapsed()+' s'},500)
   task.onerror=e=>{if(worker===task)fail(e.message||'Worker')}
   task.onmessage=({data})=>{
    if(worker!==task)return
    if(data.error)return fail(data.error)
    if(pause&&(data.total||data.responseAxis!=null))pause.parentElement.hidden=false
    if(data.storageError){
     warning.hidden=false
     if(data.storageError==='ResponseReserve'){
      warning.textContent=t('توقف حفظ المصفوفات لترك مساحة للنتائج. يستمر الحساب.','Matrix saving stopped to leave space for results. Calculation continues.','שמירת המטריצות נעצרה כדי להשאיר מקום לתוצאות. החישוב נמשך.')
      return
     }
     warning.textContent=t('تعذّر حفظ أو قراءة بعض البيانات. الحساب مستمر.','Some data could not be saved or read. Calculation continues.','שמירה או קריאה חלקית נכשלה. החישוב נמשך.')+' '+data.storageError
     return
    }
    if(data.responseAxis!=null){
     if(data.responseAxis===0)state.textContent=''
     const label=data.reused?t('مستعاد','Restored','שוחזר'):data.saved?t('محفوظ','Saved','נשמר'):t('غير محفوظ','Unsaved','לא נשמר')
     if(data.reused)origins[data.responseAxis]='RESTORED'
     axisLabels.push('XYZ'[data.responseAxis]+' '+label)
     axisState.textContent=axisLabels.join(' · ')
    }
    if(data.stage!=null){
     const stage=[t('اختزال المصفوفة','Matrix reduction','צמצום מטריצה'),t('تكوين الأساس','Basis construction','בניית בסיס'),t('استخراج الأنماط','Eigenvalue iteration','פתרון אופנים'),t('الأنماط مكتملة','Modes complete','אופנים הושלמו')][data.stage]
     state.textContent=(data.restored?t('استعادة','Restored','שוחזר'):t('تم الحفظ','Saved','נשמר'))+' · '+stage+' · '+data.done+' / '+data.total
    }else if(data.total)state.textContent=t('أعمدة المصفوفة','Matrix columns','עמודות מטריצה')+' '+data.done+' / '+data.total+' · '+t('مستعادة','Reused','שוחזרו')+' '+data.reused
    if(pause?.checked&&(data.written||data.stage!=null&&!data.restored||data.responseAxis<2&&data.saved&&!data.reused)){
     stop()
     out.replaceChildren()
     el('p',out,t('توقّف الحساب بعد الحفظ. أبقِ النموذج والمدخلات كما هي للاستئناف.','Paused after saving. Keep the model and inputs unchanged to resume.','החישוב הושהה לאחר שמירה. לחידוש השאירו את המודל והקלט ללא שינוי.'),'result')
     btn(out,t('استئناف الحساب','Resume calculation','חידוש החישוב'),()=>{
      out.replaceChildren();clearStatus();run(args,sectors,file)
     })
     return
    }
    if(!data.result){
     const phases=[t('اختزال المصفوفة','Matrix reduction','צמצום מטריצה'),t('تكوين الأساس','Basis construction','בניית בסיס'),t('استخراج الأنماط','Eigenvalue iteration','פתרון אופנים')]
     status.textContent=data.progress+'%'+(data.phase==null?'':' · '+phases[data.phase]+' '+data.percent+'%')
     progress.value=data.progress
     return
    }
    const seconds=elapsed()
    stop();out.replaceChildren()
    el('p',out,summary+' · '+seconds+' s')
    const [E,nu,,direction,curve,damping]=args
    if(data.result.complete){
     const results=data.result.complete
     const report=[['CQC · INDEPENDENT AXES · NO CODE SCALING'],['E GPa','nu','Damping %'],[E,nu,damping*100],['XZ T s','Sa g'],...curve,['Y T s','Sa g'],...args[6]]
     el('p',out,t('القمم مستقلة وغير متزامنة. Y رأسي، ونسب الطوابق فيه تغير رأسي نسبي.','Independent, non-simultaneous peaks. Y ratios are vertical relative changes.','שיאים בלתי תלויים ולא בו זמניים. יחסי Y הם שינוי אנכי יחסי.'),'warn')
     if(sectors){
      report.push(['Cyclic sectors',sectors])
      el('p',out,t('عدد القطاعات المتطابقة','Matching sectors','מגזרים תואמים')+' · '+sectors)
     }
     results.forEach(({base,nodes,levels,modes},i)=>{
      const a='XYZ'[i],p=modes.at(-1).percent
      el('p',out,a+' · '+modes.length+' · '+p.toFixed(5)+'% · V = '+base.toPrecision(8)+' kN','result')
      report.push(['Axis','Modes','Mass %','V kN','Response source'],[a,modes.length,p,base,origins[i]])
      function table(label,head,rows){
       block(out,a+' · '+label,head,rows)
       report.push([a,label],head)
       for(const row of rows)report.push(row)
      }
      table(t('العقد','Nodes','צמתים'),['#','X m','Y m','Z m','|Ux| mm','|Uy| mm','|Uz| mm'],nodes)
      table(t('الطوابق','Levels','קומות'),['H m','W kN','U mm',i===1?'ΔY/H %':'Drift %'],levels)
      table(t('الأنماط','Modes','אופנים'),['#','T s','Sa g','Mass %','Σ %','V kN',...(sectors?['Harmonic']:[])],modes.map((r,k)=>[k+1,r.T,r.sa,r.share,r.percent,r.V,...(sectors?[r.h]:[])]))
     })
     massReview({results,report,t,el,btn,out,csv,horizontal:curve,vertical:args[6]})
     nodeReview({out,el,t,btn,csv,results,report})
     const [x,,z]=results
     const comparison=x.levels.map(([h,w,u,dx],i)=>[h,u,z.levels[i][2],dx,z.levels[i][3]])
     driftPanel({out,el,t,btn,csv,format,comparison,result:{x,z}})
     chordReview({out,x,z,t,el,btn,block,csv,report,comparison})
     btn(out,'Full XYZ · CSV',()=>csv(report))
     return
    }
    if(data.result.quick){
     const head=['Axis','Modes','Mass %','V kN'],detail=['Axis','#','T s','Sa g','Mass %','V kN']
     const rows=data.result.quick.map(({coverage,base,list},i)=>['XYZ'[i],list.length,coverage,base])
     const modes=data.result.quick.flatMap(({list},i)=>list.map((r,j)=>['XYZ'[i],j+1,r.T,r.sa,r.percent,r.V]))
     el('p',out,t('نتائج مستقلة لكل اتجاه. الاستخراج جزئي للنماذج الكبيرة. راجع نسب الكتلة قبل استخدام النتائج.','Independent axes. Partial extraction for large models. Review mass coverage.','צירים נפרדים. חילוץ חלקי במודלים גדולים. בדקו אחוזי מסה.'),'warn')
     for(const [a,k,p,v] of rows)el('p',out,a+' · '+k+' · '+p.toFixed(4)+'% · V = '+v.toPrecision(8)+' kN','result')
     block(out,'CQC · XYZ',detail,modes)
     btn(out,'XYZ · CSV',()=>csv([['DIRECTIONAL · PRELIMINARY · NO CODE SCALING'],['E GPa','nu','Damping %'],[E,nu,damping*100],head,...rows,['XZ T s','Sa g'],...curve,['Y T s','Sa g'],...args[6],detail,...modes]))
     return
    }
    if(data.result.audit){
     const {modes,worst,sum,base,axes,closure}=data.result
     const reconstruction=Math.max(...closure.map(row=>row[4]))
     const delta=Math.max(...modes.map(r=>r.relative))
     el('p',out,'Max |ΦΓ − R| = '+reconstruction.toExponential(4)+' · Δλ/λ = '+delta.toExponential(4))
     const ch=['Free node','Σ mφx²','Σ mφy²','Σ mφz²','Max |ΦΓ − R|']
     block(out,t('إعادة بناء حركة العقد الحرة','Free node influence reconstruction','שחזור תנועת הצמתים החופשיים')+' · '+closure.length,ch,closure)
     const head=['#','T s',...(args[6]?['Sa XZ g','Sa Y g']:['Sa g']),'Residual','Rayleigh relative error',...axes.flatMap(i=>['XYZ'[i]+' %','XYZ'[i]+' kN'])]
     const rows=modes.map((r,j)=>[j+1,r.T,r.sa,...(args[6]?[r.saY]:[]),r.residual,r.relative,...axes.flatMap(i=>[r.share[i],r.V[i]])])
     const results=axes.map(i=>['XYZ'[i],sum[i],base[i]])
     el('p',out,t('أنماط مستوردة • تحقق من اتزان كل نمط وتطبيع الكتلة. لا يُثبت اكتمال الأساس أو مطابقة الكود.','Imported modes • equilibrium and mass normalization checked. Does not prove basis completeness or code compliance.','אופנים מיובאים • נבדקו שיווי משקל ונרמול מסה. אין הוכחה לשלמות הבסיס או לעמידה בתקן.'),'warn')
     el('p',out,'Max ‖Kφ − λMφ‖ / ‖λMφ‖ = '+worst.toExponential(5))
     for(const [a,p,b] of results)el('p',out,a+' · '+p.toFixed(5)+'% · V = '+b.toPrecision(9)+' kN','result')
     block(out,t('تفاصيل الأنماط','Mode details','פרטי אופנים'),head,rows)
     btn(out,'Audit · CSV',()=>csv([['IMPORTED MODES · PRELIMINARY'],['E GPa','nu','Damping %','Free','Fixed','Max residual'],[E,nu,damping*100,n/3,m.fixed.length,worst],['Axis','Mass %','V kN'],...results,['T s',args[6]?'Sa XZ g':'Sa g'],...curve,...(args[6]?[['T s','Sa Y g'],...args[6]]:[]),head,...rows,ch,...closure]))
     return
    }
    if(direction==='XZ'){
     el('p',out,t('نتيجتان منفصلتان لنفس الطيف الأفقي. القمم غير متزامنة.','Two separate cases for the same horizontal spectrum. Peaks are not simultaneous.','שני מצבים נפרדים לאותו ספקטרום אופקי. השיאים אינם בו זמניים.'),'warn')
     const hdr=['H m','X mm','Z mm','X drift %','Z drift %']
     const comparison=data.result.x.levels.map(([h,w,x,dx],i)=>[h,x,data.result.z.levels[i][2],dx,data.result.z.levels[i][3]])
     block(out,t('مقارنة الطوابق','Floor comparison','השוואת קומות'),hdr,comparison)
     driftPanel({out,el,t,btn,csv,format,comparison,result:data.result})
     show(data.result.x,0);show(data.result.z,2)
    }else show(data.result,direction)
    function show(result,axis){
    const {modes,levels,nodes,base,blocks=1}=result
    const rows=modes.map(({T,sa,share,percent,V,h},i)=>[i+1,T,sa,share,percent,V,...(sectors?[h]:[])])
    const head=['#','T s','Sa g','Mass %','Σ %','V kN',...(sectors?['Harmonic']:[])]
    const coords=['#','X m','Y m','Z m','|Ux| mm','|Uy| mm','|Uz| mm']
    const floor=['H m','W kN','|u| mm',axis===1?'ΔY/H %':'Drift %']
    el('p',out,'XYZ · '+(sectors?sectors+' × '+t('قطاع','sectors','מגזרים'):blocks+' × '+t('مجموعة مستقلة','independent block(s)','קבוצות עצמאיות'))+' · '+modes.length+' / '+n+' · '+modes.at(-1).percent.toFixed(4)+'% · V'+'XYZ'[axis]+' = '+base.toPrecision(7)+' kN','result')
    block(out,t('الأنماط','Modes','אופנים'),head,rows)
    block(out,t('قمم الإزاحات','Nodal peaks','העתקים מרביים'),coords,nodes)
    block(out,axis===1?t('فرق الانتقال الرأسي','Vertical displacement difference','הפרש העתק אנכי'):t('انجراف الطوابق','Drift','סחיפה'),floor,levels)
    btn(out,direction==='XZ'?'CQC '+ 'XYZ'[axis]+' · CSV':'CQC · CSV',()=>csv(format([['ALL TRANSLATIONAL MODES · PRELIMINARY · NO CODE SCALING'],sectors?['Cyclic sectors',sectors]:['Independent blocks',blocks],['Axis','E GPa','nu','Damping %','V kN'],['XYZ'[axis],E,nu,damping*100,base],['T s','Sa g'],...curve,head,...rows,floor,...levels,coords,...nodes,['Free nodes','Fixed nodes','Modes','Elapsed s'],[n/3,m.fixed.length,n,seconds]])))
    }
   }
   state.textContent=''
   task.postMessage({args,sectors,file,resume:resume.checked,m:{nodes:m.nodes.map(q=>q.toArray()),bars:m.bars.map(({i,j,L,axes,props})=>({i,j,L,axes:axes.map(q=>q.toArray()),props})),fixed:m.fixed,free:m.free,floors:m.floors}})
  }catch(e){fail(e.message)}
 }
 return {run,stop,info,save,clearStatus}
}
