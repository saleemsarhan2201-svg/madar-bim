import {compareDXF} from './shellExchange.js'
import {panel,orthogonal} from './shellFE.js'
import {surface} from './shell.js'
export function panelUI({s,body,t,el,btn,line,field,pick,note,table,csv}){
 note(t('دراسة تجريبية مستقلة عن الإطار. حواف أربع مثبتة بالكامل، مادة متجانسة، تشوهات صغيرة وضغط منتظم عمودي على السطح الأوسط. دون وزن ذاتي أو انبعاج أو تحقق كودي.','Experimental, independent of frame. Four clamped edges, homogeneous material, small deflection, uniform normal pressure on midsurface. No gravity, buckling or code verification.','מחקר נפרד מהמסגרת. ארבע שפות רתומות, חומר אחיד, עיוותים קטנים ולחץ ניצב אחיד. ללא משקל עצמי, קריסה או אימות תקן.'),'warn')
 if(!s?.mm||!s.density){note(t('أدخل السماكة والكثافة','Set thickness and density','הזינו עובי וצפיפות'));return}
 if(s.cut.length&&!orthogonal(s.cut))note(t('شبكة مغمورة تجريبية. التكامل على المادة فقط. تُستبعد العقد داخل الفراغ من قمم الإزاحة. لا تعتمد القمم المحلية.','Experimental immersed grid. Integration excludes the void. Displacement peaks exclude internal void nodes. Local peaks are unreliable.','רשת ניסיונית. האינטגרציה על החומר בלבד. צמתים בחלל הם הרחבה חישובית ואין להסתמך על שיאים מקומיים.'),'warn')
 if(s.cut.length)note(t('حواف الفتحة حرة. لا تستخدم إجهادات الزوايا الحادة لتصميم الوصلات.','Free opening edges. Corner stresses cannot establish connection resistance.','שפות הפתח חופשיות. אין לתכנן חיבורים לפי מאמצי הפינות.'))
 const form=el('form',body,'','fields'),E=field(form,'E (GPa)','',.01,1000),nu=field(form,'ν','',0,.499),p=field(form,t('ضغط للداخل','Inward pressure','לחץ פנימה')+' (kPa)','',-1e5,1e5)
 const limit=field(form,t('حد إجهاد للمقارنة فقط','Comparison stress only','מאמץ להשוואה בלבד')+' MPa','',.001,1e6)
 limit.required=false;limit.id='feLimit'
 E.id='feE';nu.id='feNu';p.id='feP'
 const hz=field(form,t('تردد الضغط','Pressure frequency','תדר הלחץ')+' Hz',0,0,1e5)
 const damping=field(form,t('التخميد','Damping','ריסון')+' %',2,.01,99)
 hz.id='feHz';damping.id='feDamping'
 const fy=field(form,'Steel fy MPa','',1,2000),gamma=field(form,'γM0','',.1,10)
 fy.required=gamma.required=false;fy.id='feFy';gamma.id='feGamma'
 el('p',form,t('الضغط نفسه حالة ساكنة وسعة جيبية منفصلة. التردد صفر للحل الساكن. حقلا الفولاذ اختياريان للمقارنة الساكنة فقط.','Pressure is a static case and a separate harmonic amplitude. Zero Hz gives static response. Optional steel inputs for static comparison only.','הלחץ הוא מצב סטטי ומשרעת הרמונית נפרדת. אפס לתגובה סטטית. נתוני פלדה להשוואה סטטית בלבד.'))
 const mesh=pick(form,['6 × 6','8 × 8','10 × 10']);mesh.value='1'
 const minimum=1+Math.max(0,...(orthogonal(s.cut)||[]).map(axis=>axis.length))
 for(const [i,option] of [...mesh.options].entries())option.disabled=4+2*i<minimum
 if(minimum>8){note(t('الفتحة تتجاوز دقة الشبكة المتاحة','Opening exceeds mesh resolution','הפתח חורג מרזולוציית הרשת'));return}
 if(minimum>6)mesh.value='2'
 const run=btn(body,t('تحليل القشرة','Run shell study','ניתוח קליפה'),()=>form.requestSubmit());run.id='feRun'
 const out=el('div',body)
 form.oninput=form.onchange=()=>out.replaceChildren()
 form.onsubmit=e=>{
  e.preventDefault();out.replaceChildren()
  try{
   const n=6+2*mesh.selectedIndex
   if(!!fy.value!==!!gamma.value)throw Error('fy + γM0')
   const calc=N=>panel(s,+E.value,+nu.value,+p.value,N,+hz.value,+damping.value/100)
   const coarse=calc(n-2),fine=calc(n)
   const peak=a=>Math.max(...a.map(Math.abs))
   const head=['Mesh','|w| mm','VM* MPa','f₁ Hz','|ŵ| mm','VM cycle MPa','Residual']
   const data=[coarse,fine].map(r=>[r.n+' × '+r.n,peak(r.w),peak(r.stresses),r.freq[0],peak(r.amplitude),peak(r.harmonicStress),r.residual])
   const fmt=rows=>rows.map(r=>r.map(x=>typeof x==='number'?+x.toPrecision(6):x))
   out.append(table(head,fmt(data)))
   const diff=data[1].slice(1,6).map((v,i)=>100*Math.abs(v-data[0][i+1])/Math.max(1e-20,v))
   el('p',out,'Δ w / VM* / f₁ / ŵ / VM cycle · '+diff.map(x=>x.toFixed(2)+'%').join(' / '),'warn')
   el('p',out,t('قارن حساسية النتائج للشبكة. VM* إجهاد مكافئ مستوٍ عند نقاط العينة على الوجهين. الترددات للاهتزاز الحر دون تخميد.','Inspect mesh sensitivity. VM* is sampled face plane-stress equivalent stress. Frequencies are for undamped free vibration.','בדקו רגישות לרשת. VM* מאמץ שקול מישורי מדוגם בשני הפנים. תדרים חופשיים ללא ריסון.'))
   if(Math.max(peak(fine.w),peak(fine.amplitude))>=s.mm)el('p',out,t('الإزاحة تبلغ السماكة أو تتجاوزها. راجع فرضية التشوه الصغير.','Deflection reaches thickness. Review small displacement assumption.','ההעתק מגיע לעובי. בדקו הנחת עיוות קטן.'),'warn')
   if(limit.value){
    const ratios=fine.stresses.map(v=>v/+limit.value)
    const critical=ratios.indexOf(Math.max(...ratios))
    el('p',out,t('أعلى نسبة للحد المدخل','Peak ratio to input limit','יחס מרבי לגבול שהוזן')+' · '+ratios[critical].toPrecision(5)+' · #'+(critical+1)+' · '+t('تجاوزات','Exceedances','חריגות')+' '+ratios.filter(v=>v>1).length,'warn').id='feCompare'
   }
   const ec=x=>fy.value?(x*+gamma.value/+fy.value)**2:''
   if(fy.value){
    el('p',out,'EN 1993-1-1:2005 §6.2.1(5) · (6.1) · max = '+ec(peak(fine.stresses)).toPrecision(5)+' / 1','warn').id='feYield'
    el('p',out,t('مؤشر خضوع مرن لعينة الإجهاد الساكن فقط. لا يشمل تفاعلات المقاومة أو الانبعاج أو اعتماد القشرة.','Static elastic yield screen at sampled points only. No interaction, buckling or shell approval.','בדיקת כניעה אלסטית מדגמית סטטית בלבד. ללא אינטראקציה, קריסה או אישור קליפה.'))
   }
   const range=el('form',out,'','fields')
   const from=field(range,t('من','From','מ־')+' Hz',0,0,1e5)
   const to=field(range,t('إلى','To','עד')+' Hz',Math.min(1e5,Math.ceil(2*fine.freq[0])),.001,1e5)
   from.id='scanFrom';to.id='scanTo'
   btn(range,t('مسح الترددات','Frequency sweep','סריקת תדרים'),()=>range.requestSubmit()).id='feSweep'
   const chart=el('div',out)
   range.oninput=()=>chart.replaceChildren()
   range.onsubmit=ev=>{
    ev.preventDefault();chart.replaceChildren()
    if(+to.value<=+from.value){el('p',chart,t('عدّل نطاق التردد','Check frequency range','בדקו טווח תדרים'));return}
    const a=+from.value,b=+to.value,series=fine.scan(a,b)
    const best=series.reduce((x,y)=>x[1]>=y[1]?x:y)
    const peakLabel=el('p',chart,t('أعلى سعة ضمن العينات','Highest sampled amplitude','משרעת מרבית בדגימות')+' · '+best[0].toPrecision(6)+' Hz · '+best[1].toPrecision(5)+' mm')
    peakLabel.id='scanPeak'
    const plot=el('canvas',chart);plot.width=720;plot.height=230;plot.style.cssText='width:100%;max-width:720px;background:#102e42;border-radius:10px'
    const ctx=plot.getContext('2d')
    ctx.strokeStyle='#48ebbe';ctx.lineWidth=3;ctx.beginPath()
    for(const [f,v] of series)ctx.lineTo(24+672*(f-a)/(b-a),185-160*v/(best[1]||1))
    ctx.stroke();ctx.fillStyle='white';ctx.font='20px Arial';ctx.textAlign='left';ctx.fillText(a+' Hz',20,215);ctx.textAlign='right';ctx.fillText(b+' Hz',700,215)
    ctx.fillStyle='#ffb564';ctx.beginPath();ctx.arc(24+672*(best[0]-a)/(b-a),best[1]?25:185,6,0,2*Math.PI);ctx.fill()
    if(best[1]>=s.mm)el('p',chart,t('السعة تبلغ السماكة أو تتجاوزها. راجع صلاحية النموذج الخطي.','Amplitude reaches thickness. Review linear assumptions.','המשרעת מגיעה לעובי. בדקו את ההנחה הליניארית.'),'warn')
    btn(chart,'CSV · Hz',()=>csv([['EXPERIMENTAL · SAMPLED HARMONIC RESPONSE'],['E GPa','nu','kPa','damping %','mesh'],[+E.value,+nu.value,+p.value,+damping.value,n],['Hz','peak amplitude mm'],...series])).id='sweepCSV'
   }
   const faces=el('details',out)
   el('summary',faces,t('إجهادات الوجهين','Face stresses','מאמצי הפנים'))
   el('p',faces,t('الموقع والمركّبات تخص أقصى عينة ساكنة لكل وجه. قمة الدورة محسوبة بشكل مستقل عند التردد المختار، دون جمعها مع الحالة الساكنة.','Coordinates and components identify each face’s static peak sample. Cycle peak is independent at the selected frequency, without static superposition.','המיקום והרכיבים עבור השיא הסטטי בכל פן. שיא המחזור מחושב בנפרד בתדר הנבחר.'))
   const faceHead=['i','j','face','u','v','σ arc MPa','σ axial MPa','τ MPa','VM static MPa','VM cycle MPa','6.1 static','status']
   const faceRows=fine.faceResults.map(r=>[...r,ec(r[8]),!fy.value?'NOT CHECKED':ec(r[8])>1?'OVER':'REVIEW'])
   faces.append(table(faceHead,fmt(faceRows)))
   btn(faces,'CSV · S1',()=>csv([['SAMPLE SCREEN ONLY · EN 1993-1-1:2005 (6.1) · NOT CERTIFIED'],['E GPa','nu','pressure kPa','Hz','damping %','fy MPa','gamma M0','mesh'],[+E.value,+nu.value,+p.value,+hz.value,+damping.value,fy.value,gamma.value,n],faceHead,...faceRows])).id='faceCSV'
   const review=el('details',out)
   el('summary',review,t('نطاق التحقق الهندسي','Verification scope','היקף הבדיקות'))
   const coverage=[
    ['EN 1993-1-1:2005 §6.2.1(5)',fy.value?(ec(peak(fine.stresses))>1?'OVER · STATIC SAMPLES':'STATIC SAMPLES ONLY'):'NOT CHECKED'],
    ['Shell buckling','NOT CHECKED'],['Fatigue','NOT CHECKED'],['Load combinations','NOT CHECKED'],['Dynamic resistance','NOT CHECKED'],['Connections','NOT CHECKED']]
   review.append(table(['Scope','Status'],coverage))
   const choose=pick(out,['w (mm)','|ŵ| mm · '+hz.value+' Hz',...fine.shapes.map((_,i)=>'#'+(i+1)+' · '+fine.freq[i].toFixed(3)+' Hz'),'VM static MPa','VM cycle MPa'])
   choose.id='feMode'
   const cv=el('canvas',out);cv.width=640;cv.height=320;cv.style.cssText='display:block;width:100%;max-width:640px;margin-top:10px'
   const cap=el('p',out)
   function paint(){
    const k=choose.selectedIndex,stress=k>=fine.shapes.length+2,field=stress?(k===fine.shapes.length+2?fine.stresses:fine.harmonicStress):k===0?fine.w:k===1?fine.amplitude:fine.shapes[k-2],max=peak(field)
    const c=cv.getContext('2d');c.fillStyle='#102739';c.fillRect(0,0,640,320)
    for(const [cell,[i,j]] of fine.elements.entries()){
     const a=j*(n+1)+i
     const v=stress?(max?field[cell]/max:0):max?(field[a]+field[a+1]+field[a+n+1]+field[a+n+2])/(4*max):0
     c.fillStyle='hsl('+(v<0?210:10)+' 80% '+(97-55*Math.abs(v))+'%)'
     c.fillRect(640*fine.xs[i],320*(1-fine.ys[j+1]),640*(fine.xs[i+1]-fine.xs[i]),320*(fine.ys[j+1]-fine.ys[j]))
    }
    if(s.cut.length){
     c.beginPath()
     for(const [x,y] of s.cut)c.lineTo(640*x,320*(1-y))
     c.closePath();c.fillStyle='#102739';c.fill();c.strokeStyle='#f9be5c';c.lineWidth=2;c.stroke()
    }
    if(stress){cap.textContent=choose.selectedOptions[0].textContent+" · max "+max.toPrecision(5);return}
    if(k===1){cap.textContent='|ŵ| max · '+max.toPrecision(5)+' mm';return}
    cap.textContent=t('الانحراف العمودي على الفرد، الأزرق للداخل والأحمر للخارج','Normal component on developed grid, blue inward and red outward','רכיב נורמלי בפריסה, כחול פנימה ואדום החוצה')+' · '+(choose.selectedIndex?'±1 · normalized':'±'+max.toPrecision(4)+' mm')
   }
   choose.onchange=paint;paint()
   btn(out,'CSV',()=>csv([['EXPERIMENTAL · CLAMPED · NO CODE VERIFICATION'],...coverage,['E GPa','nu','pressure kPa','thickness mm','kg/m3','span m','rise m','depth m'],[+E.value,+nu.value,+p.value,s.mm,s.density,s.w,s.h,s.l],head,...data,['Hz','Damping %','fy','gamma M0','active area m2'],[+hz.value,+damping.value,fy.value,gamma.value,fine.totalArea],['mode','Hz'],...fine.freq.map((x,i)=>[i+1,x]),['u','v','w mm','harmonic amplitude mm'],...fine.active.map(i=>[fine.xs[i%(n+1)],fine.ys[Math.floor(i/(n+1))],fine.w[i],fine.amplitude[i]]),['cell','sample VM MPa','user limit MPa','comparison ratio','6.1 static screen','u0','v0','scope'],...fine.stresses.map((x,i)=>[i+1,x,limit.value,limit.value?x/+limit.value:'',ec(x),fine.xs[fine.elements[i][0]],fine.ys[fine.elements[i][1]],'NO FULL CODE CHECK'])])).id='feCSV'
  }catch(err){out.replaceChildren();el('p',out,t('تعذّر الحل','Solution unavailable','הפתרון לא זמין')+' · '+err.message,'warn')}
 }
}
export function fit(s,x,y,t){
 const {width}=surface(s),a=width*1000,b=s.l*1000
 if(![x,y,t].every(v=>Number.isFinite(v)&&v>0))throw Error('limits')
 if(s.mm>t)return 'THICKNESS'
 if(a<=x&&b<=y)return '0°'
 if(a<=y&&b<=x)return '90°'
 return 'XY'
}
export function envelope({s,body,t,el,btn,field,note,csv}){
 note(t('ارفع DXF المعاد تصديره من برنامج الماكينة لمقارنة الرؤوس مع الفرد بالملليمتر. يتطلب نفس الإحداثيات ومسارات LWPOLYLINE مغلقة.','Compare a DXF returned by CAM with the development. Same coordinates, mm and closed LWPOLYLINE required.','השוו DXF חוזר מהתוכנה לפריסה. נדרשים אותן קואורדינטות, מ״מ וקווים סגורים.'))
 const dx=el('input',body),result=el('p',body)
 dx.type='file';dx.accept='.dxf';dx.id='camReturn';result.id='camDelta'
 dx.onchange=async()=>{
  const file=dx.files[0];result.textContent=''
  if(!file)return
  try{
   if(file.size>2e6)throw Error('2 MB')
   const delta=compareDXF(s,await file.text())
   if(dx.files[0]===file)result.textContent='Δ max = '+delta.toPrecision(6)+' mm · '+t('مقارنة هندسية فقط','Geometry only','גאומטריה בלבד')
  }catch(e){if(dx.files[0]===file)result.textContent=t('تعذّرت المقارنة','Cannot compare','לא ניתן להשוות')+' · '+e.message}
 }
 note(t('فحص أبعاد الفرد الخارجي فقط. أدخل مجال العمل المتاح والسماكة القصوى للمادة. لا يتحقق من وحدة التحكم أو صلاحية التشغيل.','Outer development bounds only. Enter usable travel and maximum thickness for this material. No controller or machining certification.','בדיקת מידות פריסה חיצונית בלבד. הזינו תחום עבודה ועובי מרבי לחומר. ללא אימות בקר או התאמת ייצור.'))
 const f=el('form',body,'','fields'),limits=['X mm','Y mm','t max mm'].map((l,i)=>{
  const e=field(f,l,'',.001);e.id='bed'+i;return e
 })
 const out=el('div',body)
 f.onsubmit=e=>e.preventDefault()
 f.oninput=()=>{
  out.replaceChildren()
  if(!f.checkValidity())return
  const a=limits.map(e=>e.valueAsNumber),code=fit(s,...a)
  el('p',out,t('حدود الأبعاد فقط','Dimensions only','מידות בלבד')+' · '+(code.endsWith('°')?code:t('خارج الحدود','Out of bounds','מחוץ לטווח')+' '+code),'warn').id='bedResult'
  btn(out,'CSV',()=>csv([['DIMENSION SCREEN ONLY · NO CNC APPROVAL'],['X mm','Y mm','max t mm','outer mm','depth mm','t mm','orientation or failed limit'],[...a,surface(s).width*1000,s.l*1000,s.mm,code]]))
 }
}
