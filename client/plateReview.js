import {elasticaUI} from './elastica.js'
import {previewNC} from './ncPreview.js'
import {advancedUI} from './advancedPlate.js'
import {memberUI} from './member.js'
import {solvePlate} from './plateStress.js'
export async function statusGRBL(port){
 let reader,writer,timer
 await port.open({baudRate:115200})
 try{
  writer=port.writable.getWriter()
  reader=port.readable.getReader()
  await new Promise(resolve=>setTimeout(resolve,1800))
  await writer.write(new Uint8Array([63]))
  timer=setTimeout(()=>reader.cancel().catch(()=>{}),3000)
  const decoder=new TextDecoder()
  let text=''
  while(text.length<8192){
   const {value,done}=await reader.read()
   if(done)break
   text+=decoder.decode(value,{stream:true})
   const match=text.match(/<(Idle|Run|Hold|Jog|Alarm|Door|Check|Home|Sleep)(?::\d+)?\|[^<>\r\n]{1,400}>/)
   if(match)return match[0]
  }
  throw Error('status')
 }finally{
  clearTimeout(timer);reader?.releaseLock();writer?.releaseLock();await port.close()
 }
}
export function review(d,tr,download,current){
 const box=document.createElement('details')
 box.style='border-block:1px solid #b9ccd5;margin:10px 0;padding:10px 0;overflow-wrap:anywhere'
 const scope=tr('شدّ منتظم باتجاه Z على الطرف العلوي للجزء الأول وحده. الطرف السفلي مقيد في Z وركنه الأيسر في X. إجهاد مستوٍ مرن خطي. لا يشمل الثنيات أو تماس البراغي أو الانبعاج. غير معتمد للتنفيذ.','First leg only. Uniform Z tension at top. Bottom Z fixed, bottom left X fixed. Linear elastic plane stress. No bends, bolt contact or buckling. Not approved for use.','מקטע ראשון בלבד. מתיחה אחידה ב-Z בקצה העליון. תחתית מרוסנת ב-Z ופינה שמאלית ב-X. מאמץ מישורי אלסטי ליניארי ללא כיפופים, מגע ברגים או קריסה. לא מאושר לביצוע.')
 box.innerHTML=`<summary>${tr('تحليل الشدّ وتقرير المراجعة','Tension analysis and review','ניתוח מתיחה ובדיקה')}</summary><p>${scope}</p>
 <div style="display:flex;gap:6px">${['E (MPa)','ν','F (kN)'].map((s,i)=>'<label>'+s+'<input type="number" step="any" value="'+[200000,.3,10][i]+'"></label>').join('')}</div>
 <small>${tr('قيم أولية قابلة للتعديل','Editable example inputs','ערכי דוגמה לעריכה')}</small><br>
 <button>${tr('تحليل','Analyze','ניתוח')}</button> <button disabled>${tr('تقرير','Report','דוח')} JSON</button>
 <output style="display:block"></output><canvas hidden width="800" height="440" style="max-width:100%"></canvas>`
 d.querySelector('article').after(box)
 const [run,exportBtn]=box.querySelectorAll('button'),out=box.querySelector('output'),cv=box.querySelector('canvas')
 const cnc=document.createElement('details')
 cnc.innerHTML=`<summary>GRBL 1.1 · ${tr('قراءة الحالة','Read status','קריאת מצב')}</summary>
 <p>${tr('لمتحكم GRBL 1.1 المتوقف فقط. فتح المنفذ قد يعيد تشغيل اللوحة. لا تستخدم أثناء التشغيل.','Only for a stopped GRBL 1.1 controller. Opening the port may reset the board. Never connect during a job.','רק לבקר GRBL 1.1 מושבת. פתיחת החיבור עלולה לאתחל את הבקר. אין להתחבר בזמן עבודה.')}</p>
 <button>USB · 115200 · ?</button><output dir="ltr" style="display:block;overflow-wrap:anywhere"></output>`
 box.after(cnc)
 previewNC(cnc,tr,download)
 const usb=cnc.querySelector('button'),status=cnc.querySelector('output')
 if(!navigator.serial){usb.disabled=true;status.textContent=tr('المتصفح لا يدعم Web Serial','Web Serial unavailable','אין תמיכה ב-Web Serial')}
 usb.onclick=async()=>{
  usb.disabled=true;status.textContent='…'
  try{const port=await navigator.serial.requestPort();status.textContent=await statusGRBL(port)}
  catch{status.textContent=tr('لم تُقرأ حالة صالحة','No valid status received','לא התקבל מצב תקין')}
  finally{usb.disabled=false}
 }
 let report,version=0
 function reset(){version++;report=null;out.textContent='';cv.hidden=true;cv.style.display='none';exportBtn.disabled=true;run.disabled=!current()[1]}
 exportBtn.onclick=()=>{if(report)download('json',JSON.stringify(report))}
 run.onclick=async()=>{
  reset()
  const rev=version,[p,plan]=current()
  const [E,nu,F]=Array.from(box.querySelectorAll('input'),i=>i.valueAsNumber)
  run.disabled=true;out.textContent='…'
  await new Promise(r=>setTimeout(r,40))
  if(rev!==version||!d.isConnected)return
  try{
   const levels=plan.holes.length<=8?[8,16]:[4,8]
   const [a,b]=levels.map(n=>solvePlate(p,plan.holes,E,nu,F*1000,n))
   const delta=Math.abs(b.peak-a.peak)/b.peak*100
   const err=Math.abs(b.area-(p.lengths[0]*p.depth-plan.holes.reduce((s,[,,r])=>s+Math.PI*r*r,0)))/b.area*100
   const fmt=x=>Number(x.toPrecision(5))
   out.textContent=tr('ذروة فون ميزس بالشبكتين','Peak von Mises on two meshes','שיא פון מיזס בשתי רשתות')+' · '+fmt(a.peak)+' → '+fmt(b.peak)+' MPa · Δ '+fmt(delta)+'% · '+tr('الاستطالة المتوسطة','Mean extension','התארכות ממוצעת')+' '+fmt(b.extension)+' mm · '+b.cells.length+' △ · '+tr('فرق المساحة','Area difference','הפרש שטח')+' '+fmt(err)+'% · '+tr('الأزرق صفر، الأحمر الذروة. تقارب الحل غير مثبت.','Blue zero, red peak. Convergence unverified.','כחול אפס, אדום שיא. התכנסות לא הוכחה.')
   const ctx=cv.getContext('2d'),sc=Math.min(740/p.depth,396/p.lengths[0])
   ctx.fillStyle='#102c40';ctx.fillRect(0,0,800,440)
   b.cells.forEach((tri,i)=>{
    ctx.beginPath()
    for(const j of tri){const [x,y]=b.pts[j];ctx.lineTo(30+y*sc,220+(p.lengths[0]/2-x)*sc)}
    ctx.closePath();ctx.fillStyle=ctx.strokeStyle='hsl('+220*(1-b.vm[i]/b.peak)+' 82% 53%)';ctx.fill();ctx.stroke()
   })
   cv.hidden=false;cv.style.display='block'
   report={status:'UNAPPROVED',scope,plate:p,E_MPa:E,nu,F_kN:F,method:'CST plane stress',meshLevels:levels,peakChangePercent:delta,areaDifferencePercent:err,coarsePeakMPa:a.peak,units:'mm,N,MPa',fine:b}
   exportBtn.disabled=false
  }catch{out.textContent=tr('تعذر الحل. راجع الحمل والمادة وشكل الشبكة.','No solution. Review load, material and mesh.','אין פתרון. בדקו עומס, חומר ורשת.')}
  finally{run.disabled=false}
 }
 const refreshMember=memberUI(box,tr,download,current)
 const resetAdvanced=advancedUI(box,tr,download,current)
 const resetGeo=elasticaUI(box,tr,download,current)
 return ()=>{reset();refreshMember();resetAdvanced();resetGeo()}
}
