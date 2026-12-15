import {solveBeam,inertia} from './beam.js'
export function beamUI({rows,profiles,body,t,el,btn,line,field,pick,note,table,csv,name}){
 note(t('كمرة منفردة مستقيمة بمقطع ثابت وانحناء خطي صغير. القيم الهندسية تقريبية دون تدوير الزوايا. تحقّق من الارتكاز والمقطع وأضف الوزن الذاتي ضمن الحمل. لا يفحص الثبات أو المقاومة أو سلامة المنشأ.','Single straight prismatic beam, linear small deflections. Nominal section ignores fillets. Verify supports and section and include self weight in load. No stability, strength or safety checks.','קורה ישרה בודדת בחתך קבוע וכפיפה ליניארית קטנה. חתך מקורב ללא עיגולי פינות. בדקו סמכים וחתך והוסיפו משקל עצמי לעומס. אין בדיקת יציבות, חוזק או בטיחות.'),'warn')
 const beams=rows.filter(p=>[1,2].includes(p[0])&&!p.pitch&&!p.miter?.some(Boolean))
 const sel=pick(body,[t('يدوي','Manual','ידני'),...beams.map(p=>'P'+p.mark+' · '+(p[7]||name(p)))])
 const mode=pick(body,[t('بسيطة الارتكاز','Simply supported','סמכים פשוטים'),t('كابولي مثبت يسارًا','Fixed left, free right','זיז רתום משמאל'),t('مثبتة الطرفين','Fixed both ends','רתומה בשני הקצוות'),t('تثبيت يسار ومسند يمين','Fixed left, supported right','רתום משמאל וסמך מימין')])
 const form=el('form',body)
 form.onsubmit=e=>e.preventDefault()
 const grid=el('div',form,'','fields')
 const L=field(grid,'L (m)',5,.001,500),w=field(grid,'w (kN/m)',0,-1e6,1e6),E=field(grid,'E (GPa)','',.001,10000),I=field(grid,'I (cm⁴)','',.001,1e14)
 note(t('x من اليسار. الحمل الموجب للأسفل والترخيم السالب للأسفل. العزوم عند الطرفين داخل المقطع.','x from left. Positive load and negative displacement act down. End moments are internal.','x משמאל. עומס חיובי ושקיעה שלילית כלפי מטה. מומנטי קצה פנימיים.'))
 const list=el('div',form),controls=line(body),out=el('div',body)
 const add=btn(controls,t('＋ حمل مركّز','＋ Point load','＋ עומס מרוכז'),()=>{
  const row=line(list)
  field(row,'x (m)',+L.value/2,0,500);field(row,'P (kN)',0,-1e6,1e6)
  btn(row,'×',()=>{row.remove();calc()});calc()
 })
 const fmt=n=>+n.toPrecision(7)
 sel.onchange=()=>{
  const p=beams[+sel.value-1];L.readOnly=!!p
  if(p)L.value=p[p[0]===1?4:6]
  I.value=p?fmt(+inertia(p,profiles)):''
  calc()
 }
 function calc(){
  out.replaceChildren()
  add.disabled=list.children.length>=20
  const loads=Array.from(list.children,r=>Array.from(r.querySelectorAll('input'),e=>e.valueAsNumber))
  if(!form.checkValidity()||loads.some(([x])=>x<=0||x>=+L.value)){
   el('p',out,t('أكمل القيم وتأكد من موضع الأحمال','Complete values and check positions','השלימו ערכים ובדקו מיקומים')+' · 0 < x < L','warn');return
  }
  const cfg={L:+L.value,w:+w.value,E:+E.value,I:+I.value,mode:['SS','CF','FF','FS'][mode.selectedIndex],loads}
  const {at,RA,RB,MA,MB,points,peaks}=solveBeam(cfg)
  const forces=['RA kN','RB kN','M(0) kN·m','M(L) kN·m'],values=[RA,RB,MA,MB].map(fmt)
  const units=['V (kN)','M (kN·m)','δ (mm)']
  el('div',out,forces.map((f,i)=>f+' = '+values[i]).join('   ·   '),'result').dir='ltr'
  const bar=line(out)
  const head=['x m',...units,'θ rad']
  btn(bar,'CSV',()=>csv([['PRELIMINARY BEAM',sel.selectedOptions[0].text,cfg.mode],['L m','w kN/m','E GPa','I cm4'],[cfg.L,cfg.w,cfg.E,cfg.I],['x m','P kN'],...loads,forces,values,head,...points.map(row=>row.map(fmt))]))
  const slider=el('input',bar);slider.type='range';slider.dir='ltr';slider.min=0;slider.max=points.length-1;slider.value=Math.floor(points.length/2);slider.style.flex='1';slider.setAttribute('aria-label','x')
  const station=field(bar,'x (m)',points[+slider.value][0],0,cfg.L)
  station.dir='ltr';station.style.width='110px'
  const reading=el('p',out);reading.dir='ltr'
  const plots=units.map((unit,j)=>{
   const k=j+1,peak=peaks[j]
   const label=el('strong',out,unit+' · |max| → '+fmt(peak[k])+'   @ x = '+fmt(peak[0])+' m')
   label.dir='ltr';label.style.display='block'
   const cv=el('canvas',out);cv.width=1000;cv.height=174;cv.style.margin='6px 0 15px'
   const ctx=cv.getContext('2d'),X=p=>20+960*p[0]/cfg.L,Y=p=>87-74*p[k]/(Math.abs(peak[k])||1)
   return p=>{
    ctx.clearRect(0,0,1000,174)
    ctx.fillStyle='#a8bcc8';ctx.fillRect(20,86,960,2)
    ctx.beginPath();ctx.moveTo(20,87);points.forEach(q=>ctx.lineTo(X(q),Y(q)))
    ctx.strokeStyle=['#076e82','#bf4934','#59469b'][j];ctx.lineWidth=4;ctx.stroke()
    ctx.lineTo(980,87);ctx.fillStyle=ctx.strokeStyle+'24';ctx.fill()
    ctx.fillStyle='#163c51';ctx.fillRect(X(p)-1,0,2,174)
    ctx.beginPath();ctx.arc(X(p),Y(p),7,0,2*Math.PI);ctx.fill()
   }
  })
  function read(p){
   const x=p[0],before=at(x,true)[1],after=at(x)[1]
   reading.textContent=head.map((h,i)=>i===1&&before!==after?'V(x−) = '+fmt(before)+' kN · V(x+) = '+fmt(after)+' kN':h+' = '+fmt(p[i])).join(' · ')
   plots.forEach(draw=>draw(p))
  }
  slider.oninput=()=>{const p=points[+slider.value];station.value=p[0];read(p)}
  station.oninput=()=>{
   if(!station.checkValidity()){reading.textContent='0 ≤ x ≤ '+cfg.L;return}
   const x=station.valueAsNumber
   slider.value=points.reduce((best,p,i)=>Math.abs(p[0]-x)<Math.abs(points[best][0]-x)?i:best,0)
   read(at(x))
  }
  slider.oninput()
  const compare=el('details',out)
  el('summary',compare,t('مقارنة فرضيات الارتكاز','Compare support assumptions','השוואת הנחות סמיכה'))
  const columns=[t('الارتكاز','Supports','סמכים'),'RA kN','RB kN','|V| kN','|M| kN·m','|δ| mm']
  const variants=['SS','CF','FF','FS'].map((key,i)=>{
   const s=solveBeam({...cfg,mode:key})
   return [mode.options[i].text,fmt(s.RA),fmt(s.RB),...s.peaks.map((p,j)=>fmt(Math.abs(p[j+1])))]
  })
  compare.append(table(columns,variants))
  btn(compare,'CSV · 4',()=>csv([['PRELIMINARY',sel.selectedOptions[0].text],['L m','w kN/m','E GPa','I cm4'],[cfg.L,cfg.w,cfg.E,cfg.I],['x m','P kN'],...loads,columns,...variants]))
 }
 form.oninput=mode.onchange=calc;calc()
}
