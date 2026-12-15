import {clearances} from './clearances.js'
export function drillPreview({area,p,ak,bo,other,pending,records,el,t,line,field,btn,csv}){
 if(!p||!bo.length)return
 const w=p.width,h=p.height
 const corners=[[0,0],[w,0],[w,h],[0,h],[0,0]]
 const same=ak.length===5&&ak.every(([x,y,r],i)=>!r&&Math.abs(x-corners[i][0])<.001&&Math.abs(y-corners[i][1])<.001)
 if(!same||other.length||pending.length||p.windowCut||bo.length!==p.holes.length||bo.some(([x,y,d])=>!Number.isFinite(x+y+d)||d<=0)||clearances(w,h,bo,0,0).some(v=>v.a||v.b)){
  el('p',area,t('توقفت المعاينة. راجع المحيط المستطيل والثقوب والكتل غير المدعومة.','Preview blocked. Check rectangular outline, holes and unsupported blocks.','התצוגה נחסמה. בדקו מתאר מלבני, קדחים ובלוקים לא נתמכים.'),'warn');return
 }
 el('h3',area,t('محاكاة تسلسل الثقب','Drilling sequence preview','הדמיית סדר קידוח')+' · '+p.id)
 el('p',area,t('عرض ثنائي الأبعاد فقط من أصل الصفيحة. لا يفحص المثبتات أو عمق الثقب أو مسار الرأس ولا يتصل بالماكينة.','2D preview from plate origin. Does not check clamps, depths or head motion. Offline only.','תצוגת 2D מראשית הפלטה. ללא בדיקת תפסנים, עומק או תנועת הראש. ללא חיבור למכונה.'),'warn')
 const limits=el('div',area,'','fields drillLimits')
 const fields=['X max mm','Y max mm','Ø max mm','T max mm'].map(s=>field(limits,s,'',.001,1e6))
 const status=el('p',area),cv=el('canvas',area);cv.width=960;cv.height=480
 const bar=line(area),slider=el('input',bar);slider.type='range';slider.min=1;slider.max=bo.length;slider.value=1;slider.dir='ltr';slider.style.flex='1';slider.setAttribute('aria-label','BO')
 const label=el('p',area);label.dir='ltr'
 const ctx=cv.getContext('2d'),scale=Math.min(900/w,420/h),X=x=>480+(x-w/2)*scale,Y=y=>240-(y-h/2)*scale
 let length=0,changes=0
 const route=bo.map(([x,y,d],i)=>{
  const [a,b,r]=bo[i-1]||[0,0,0]
  length+=Math.hypot(x-a,y-b)
  if(i&&r!==d)changes++
  return [i+1,x,y,d,+length.toFixed(3)]
 })
 function draw(){
  const n=+slider.value
  ctx.clearRect(0,0,960,480)
  ctx.fillStyle='#e2edf1';ctx.fillRect(X(0),Y(h),w*scale,h*scale)
  ctx.strokeStyle='#007874';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(X(0),Y(0))
  for(const [x,y] of bo.slice(0,n))ctx.lineTo(X(x),Y(y))
  ctx.stroke()
  bo.forEach(([x,y,d],i)=>{
   ctx.fillStyle=i===n-1?'#ce3629':i<n?'#0d6e68':'#8195a2'
   ctx.beginPath();ctx.arc(X(x),Y(y),Math.max(3,d*scale/2),0,2*Math.PI);ctx.fill()
  })
  const [,x,y,d,dist]=route[n-1]
  label.textContent='BO '+n+' / '+bo.length+' · X '+x+' · Y '+y+' · Ø '+d+' · Σ XY '+dist+' mm'
 }
 slider.oninput=draw
 btn(bar,'−',()=>{slider.stepDown();draw()});btn(bar,'+',()=>{slider.stepUp();draw()})
 let timer
 const play=btn(bar,'▶',()=>{
  if(timer){stop();return}
  if(+slider.value===bo.length)slider.value=1
  draw();play.textContent='Ⅱ'
  timer=setInterval(()=>{if(!cv.isConnected||!cv.closest('dialog[open]')||+slider.value>=bo.length){stop();return}slider.stepUp();draw()},450)
 })
 function stop(){clearInterval(timer);timer=null;play.textContent='▶'}
 const required=[w,h,Math.max(...bo.map(r=>r[2])),p.thickness]
 function check(){
  const missing=fields.some(e=>!e.checkValidity()),fail=fields.flatMap((e,i)=>+e.value<required[i]?['X','Y','Ø','T'][i]:[])
  status.className=missing||fail.length?'warn':'result'
  status.textContent=(missing?t('أدخل الحدود للمقارنة','Enter limits to compare','הזינו מגבלות להשוואה'):fail.length?t('تجاوز الحدود','Exceeded','חריגה')+' '+fail.join(', '):t('ضمن الأبعاد المدخلة فقط','Within entered dimensions only','בתוך המידות שהוזנו בלבד'))+' · '+t('تغييرات القطر','Diameter changes','שינויי קוטר')+' '+changes
 }
 limits.oninput=check;check();draw()
 btn(area,'BO · CSV',()=>csv([['PREVIEW ONLY',p.id,status.textContent],['mm','X','Y','Ø','T'],['Required',...required],['Limits',...fields.map(e=>e.value)],['BO','X mm','Y mm','D mm','Cumulative XY mm'],...route]))
}
