import {MAX_PARTS,MAX_DETAILS} from './limits.js'
const round=x=>+x.toFixed(5)
export const layouts=[[30,30,16,20,70,8,35,35,2],[45,55,20,22,90,8,40,45,3],[60,80,24,24,100,10,50,50,4], [65,95,25,24,110,8,55,55,5],[80,120,30,27,130,10,60,60,6]]
// Keep the original five presets first for previously saved selections.
for(const base of layouts.slice()){
 for(const count of [2,3,4,5,6])if(count!==base[8])layouts.push([...base.slice(0,8),count])
}
export const validRule=r=>Array.isArray(r)&&r.length===9&&r.every((v,i)=>Number.isFinite(v)&&v>=(i<2?0:1)&&v<=5000)&&Number.isInteger(r[8])&&r[8]>=2&&r[8]<=6
export function endDims(host,r){
 if(!validRule(r)||![1,2].includes(host[0])||!(host[5]>0&&host[host[0]===1?6:4]>0))return null
 const [mx,my,t,d,len,f,ex,ey,rows]=r
 const width=round(host[host[0]===1?6:4]*1000+2*mx),height=round(host[5]*1000+2*my)
 const u=round(width-2*ex),v=round((height-2*ey)/(rows-1))
 const weld=round(host[5]*1000)
 if(![width,height,u,v,weld].every(x=>x>=1&&x<=5000)||Math.min(ex,ey)<d||u<=2*(d+f)||v<2*d||len<t+1.2*d)return null
 return [width,height,t,2,rows,u,v,d,len,weld,f]
}
export function endPlan(parts,selected,scope,sign,rule,replace){
 const hosts=parts.filter(p=>[1,2].includes(p[0])&&(p===selected||scope===2||scope===1&&p[7]===selected[7]&&p[5]===selected[5]&&p[p[0]===1?6:4]===selected[selected[0]===1?6:4]))
 const index=new Map()
 parts.forEach((p,i)=>{
  if(!p.host||p[0]<4||p[0]>7)return
  const k=p.host+'/'+p.end
  if(!index.has(k))index.set(k,[])
  index.get(k).push(i)
 })
 return hosts.flatMap(host=>(sign?[sign]:[-1,1]).map(end=>{
  const ids=index.get(host.mark+'/'+end)||[],i=ids[0],old=parts[i]
  const dims=endDims(host,rule)
  let status='new'
  if(ids.length)status=ids.length===1&&replace&&old[0]===7&&validRule(old.endRule)&&!old.holes?.length&&!old.windowCut?'update':'occupied'
  if(host.miter?.[end===-1?0:1]||host.miter?.[end===-1?2:3])status='miter'
  if(!dims)status='invalid'
  return {host,end,i,dims,status}
 }))
}
export function plateMass([w,h,t,cols,rows,,,d]){
 const gross=w*h*t*7850/1e9
 const net=gross-cols*rows*Math.PI*(d*.54)**2*t*7850/1e9
 return {gross,net}
}
export function massReport(groups){
 const lines=['Type,Qty,Density_kg_m3,Gross_each_kg,Net_each_kg,Gross_total_kg,Net_total_kg,References']
 let gross=0,net=0,count=0
 for(const [i,{dims,refs}] of groups.entries()){
 const m=plateMass(dims),n=refs.length
 gross+=m.gross*n;net+=m.net*n;count+=n
 lines.push(['EP'+(i+1),n,7850,...[m.gross,m.net,m.gross*n,m.net*n].map(x=>x.toFixed(4)),refs.join(' ')].join(','))
 }
 lines.push(['TOTAL',count,7850,'','',gross.toFixed(4),net.toFixed(4),''].join(','))
 return lines.join('\r\n')
}
export function drawEnd(a){
 const [w,h,t,,rows,u,v,d,len,b,f]=a
 const s=Math.min(320/w,244/h),x=230-w*s/2,y=178-h*s/2
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 460 449" style="width:100%;display:block;background:#102c40;border-radius:12px" font-family="Arial" font-size="15" text-anchor="middle" fill="#e1f5f9">'
 svg+='<rect x="'+x+'" y="'+y+'" width="'+w*s+'" height="'+h*s+'" fill="#225063" stroke="#99deda"/>'
 svg+='<path d="M230 '+(178-b*s/2)+' v'+b*s+'" stroke="#ffb44d" stroke-width="'+Math.max(1,f*s)+'"/>'
 for(let i of [-1,1])for(let j=0;j<rows;j++){
  const cx=230+i*u*s/2,cy=178+(j-(rows-1)/2)*v*s
  svg+='<circle cx="'+cx+'" cy="'+cy+'" r="'+d*.54*s+'" fill="#102c40" stroke="white"/>'
 }
 const dim=(x1,y1,x2,y2,label)=>{
 const vertical=x1===x2,midX=(x1+x2)/2,midY=(y1+y2)/2
 return `<g stroke="#99deda" stroke-width="1" fill="none"><path d="M${x1} ${y1} L${x2} ${y2} M${x1-4} ${y1+4} l8 -8 M${x2-4} ${y2+4} l8 -8"/></g><text transform="translate(${midX} ${midY}) rotate(${vertical?-90:0})" y="-7" font-size="13">${label}</text>`
 }
 svg+=dim(x,320,x+w*s,320,w)+dim(38,y,38,y+h*s,h)
 const ex=round((w-u)/2),ey=round((h-(rows-1)*v)/2)
 svg+='<text x="230" y="393" fill="#99deda">X₀ '+ex+' · Y₀ '+ey+' · Ø '+round(d*1.08)+' mm</text>'
 svg+='<text x="230" y="421" font-size="13">NET ≈ '+plateMass(a).net.toFixed(3)+' kg · 7850 kg/m³</text>'
 return svg+'<text x="230" y="24">'+w+' × '+h+' × '+t+' mm</text><text x="230" y="342">'+rows*2+' × Ø'+d+' × '+len+' · ΔX '+u+' · ΔY '+v+' mm</text><text x="230" y="366">Weld '+b+' × '+f+' mm · REVIEW ONLY</text></svg>'
}
export function smartUI({action,get,save,download}){
 const tr=(a,e,h)=>({ar:a,he:h}[document.documentElement.lang]||e)
 const name=tr('قوالب الوصلات الطرفية','End plate templates','תבניות פלטות קצה')
 action(name,()=>{
  const parts=get(),beams=parts.filter(p=>[1,2].includes(p[0]))
  const dlg=document.createElement('dialog')
  dlg.id='smartEnds'
  dlg.innerHTML=`<style>
  #smartEnds{box-sizing:border-box;width:min(540px,96vw);max-height:92dvh;overflow:auto;border:0;border-radius:16px;padding:16px;color:#163649;background:#f5f9fc;font:14px/1.7 system-ui}
  #smartEnds::backdrop{background:#06182799}
  #smartEnds :is(select,input,button){font:inherit;padding:7px;min-height:40px;border:1px solid #b8cdd6;border-radius:8px;background:white;color:#15374c;box-sizing:border-box}
  #smartEnds :is(select,input[type=number]){width:100%}
  #smartEnds label{min-width:0}#smartEnds button:disabled{opacity:.45}
  #smartEnds #applyEnds{color:white;background:#087779}
  </style><button style="float:inline-end">×</button><h3>${name}</h3><select id="endBeam"></select>
  <select id="endScope"><option>${tr('الكمرة المختارة','Selected beam','קורה נבחרת')}</option><option>${tr('المقطع نفسه','Matching section','חתך זהה')}</option><option>${tr('كل الكمرات','All beams','כל הקורות')}</option></select>
  <select id="endSign"><option value="0">${tr('الطرفان','Both ends','שני קצוות')}</option><option value="-1">−</option><option value="1">+</option></select>
  <div style="margin:10px 0" dir="ltr">${layouts.map((r,i)=>'<button data-rule="'+i+'">'+r[8]*2+' × Ø'+r[3]+' · t'+r[2]+' · '+r[1]+'</button>').join(' ')}</div>
  <small>${tr('أمثلة بالملم. تُضاف الزيادات لكل جانب. الفحص هندسي للأبعاد فقط، ولا يثبت مقاومة الوصلة أو توافقها مع العنصر المقابل.','Examples in mm. Extensions per side. Geometry only. Capacity and mating member not verified.','דוגמאות במ״מ. תוספת לכל צד. בדיקת מידות בלבד ללא תסבולת או התאמה לאלמנט הנגדי.')}</small>
  <div id="ruleFields" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:10px 0"></div>
  <label><input type="checkbox"> ${tr('تحديث الوصلات التلقائية الموجودة','Update existing automatic joints','עדכון חיבורים אוטומטיים קיימים')}</label>
  <article></article><p role="status"></p><div id="endRows" style="max-height:150px;overflow:auto"></div>
  <button id="applyEnds">${tr('تطبيق','Apply','החלה')}</button> <small style="display:block">${tr('SVG وDXF للصفيحة المعروضة فقط. قطر الثقب في النموذج 1.08 من قطر البرغي. CSV لكل الأطراف المدرجة.','SVG and DXF cover the displayed plate only. Model hole diameter is 1.08 times bolt diameter. CSV covers all listed ends.','SVG ו-DXF לפלטה המוצגת בלבד. קוטר החור במודל הוא פי 1.08 מקוטר הבורג. CSV לכל הקצוות ברשימה.')}</small> <button id="endDXF">DXF</button> <button id="endSVG">SVG</button> <button id="endCSV">CSV</button>`
  if(!save){
   const note=document.createElement('p')
   note.textContent=tr('معاينة مستقلة. أدخل عرض المقطع وارتفاعه بالملم. لا تُضاف الوصلة إلى المشروع.','Standalone preview. Enter section width and height in mm. No project changes.','תצוגה עצמאית. הזינו רוחב וגובה חתך במ״מ. אין שינוי בפרויקט.')
   const input=document.createElement('div')
   input.innerHTML='<label>B mm<input type="number" value="200"></label><label>H mm<input type="number" value="400"></label>'
   input.style='display:flex;gap:10px'
   dlg.querySelector('h3').after(note,input)
   input.oninput=()=>{const [b,h]=input.querySelectorAll('input');beams[0][6]=b.valueAsNumber/1000;beams[0][5]=h.valueAsNumber/1000}
   for(const item of dlg.querySelectorAll('select,#applyEnds,[type=checkbox]'))(item.closest('label')||item).hidden=true
  }
  document.body.append(dlg);dlg.onclose=()=>dlg.remove()
  const q=s=>dlg.querySelector(s),beam=q('#endBeam'),apply=q('#applyEnds')
  q('button').onclick=()=>dlg.close()
  const labels=tr(['زيادة العرض','زيادة الارتفاع','السماكة','قطر البرغي','طول البرغي','ضلع اللحام','حافة أفقية','حافة رأسية','صفوف'],['Side extension','End extension','Thickness','Bolt Ø','Bolt length','Weld leg','X edge','Y edge','Rows'],['תוספת צד','תוספת גובה','עובי','קוטר בורג','אורך בורג','רגל ריתוך','שול X','שול Y','שורות'])
  const fields=labels.map(text=>{
   const l=document.createElement('label'),input=document.createElement('input')
   l.textContent=text;input.type='number';l.append(input);q('#ruleFields').append(l);return input
  })
  for(const p of beams)beam.add(new Option('P'+p.mark+' · '+(p[0]===1?'X':'Z')+' · '+(p[7]||round(p[p[0]===1?6:4]*1000)+' × '+round(p[5]*1000)+' mm')))
  const names=tr(['جديدة','تحديث','طرف مشغول','قص مائل','أبعاد غير مقبولة'],['New','Update','Occupied','Miter','Invalid dimensions'],['חדש','עדכון','תפוס','חיתוך אלכסוני','מידות לא תקינות'])
  const state=s=>names[['new','update','occupied','miter','invalid'].indexOf(s)]
  let active,rule,selected,plan
  function refresh(){
   selected=beams[beam.selectedIndex]
   rule=fields.map(f=>f.valueAsNumber)
   plan=selected?endPlan(parts,selected,q('#endScope').selectedIndex,+q('#endSign').value,rule,q('[type=checkbox]').checked):[]
   active=plan.filter(p=>['new','update'].includes(p.status))
   const list=grouped()
   mass.disabled=bom.disabled=!list.length
   summary.textContent=tr('ضمن الاختيار القابل للتطبيق','Eligible selection','בחירה מתאימה')+' · '+list.length+' '+tr('أنواع','types','סוגים')+' · '+active.length+' '+tr('صفائح','plates','לוחות')+' · '+list.reduce((n,g)=>n+g.refs.length*g.dims[3]*g.dims[4],0)+' '+tr('براغي','bolts','ברגים')
   const kg=list.reduce((sum,g)=>sum+plateMass(g.dims).net*g.refs.length,0)
   summary.textContent+=' · ≈ '+kg.toFixed(2)+' kg'
   const room=Math.min(MAX_PARTS-parts.length,MAX_DETAILS-parts.filter(p=>p[0]>=4).length)
   const dims=selected&&endDims(selected,rule)
   q('article').innerHTML=dims?drawEnd(dims):''
   q('#endDXF').disabled=q('#endSVG').disabled=!dims;q('#endCSV').disabled=!plan.length
   apply.disabled=!active.length||active.filter(p=>p.status==='new').length>room
   q('[role=status]').textContent=selected?tr('قابل للتطبيق','Eligible','מתאימים')+' '+active.length+' / '+plan.length+' · '+tr('المتاح للإضافة','Space for new','מקום להוספה')+' '+room:tr('أضف كمرة أولًا','Add a beam first','הוסיפו קורה תחילה')
   if(!save){
    q('[role=status]').textContent=dims?tr('معاينة للتصدير فقط','Export preview only','תצוגה לייצוא בלבד'):state('invalid')
    return
   }
   q('#endRows').replaceChildren()
   for(const p of plan.slice(0,300)){
    const line=document.createElement('div')
    line.textContent='P'+p.host.mark+' ('+p.end+') · '+state(p.status)+(p.dims?' · '+p.dims.slice(0,3).join(' × '):'')
    q('#endRows').append(line)
   }
  }
  function load(r){fields.forEach((f,i)=>f.value=r[i]);refresh()}
  dlg.querySelectorAll('[data-rule]').forEach(btn=>btn.onclick=()=>load(layouts[btn.dataset.rule]))
  catalogUI(dlg,tr,load,download,()=>fields.map(f=>f.valueAsNumber))
  const bom=document.createElement('button'),summary=document.createElement('div')
  bom.textContent=tr('حصر الوصلات CSV','Joint quantities CSV','כמויות חיבורים CSV')
  const mass=document.createElement('button'),note=document.createElement('small')
 mass.textContent=tr('أوزان الصفائح CSV','Plate weights CSV','משקלי לוחות CSV')
 note.style='display:block'
 note.textContent=tr('الإحداثيات من أسفل اليسار. الوزن التقديري للصفائح بكثافة 7850 كغ/م³ بعد خصم ثقوب النموذج فقط، دون البراغي واللحام.','Origin at lower left. Estimated plate mass at 7850 kg/m³ deducts model holes only, excluding bolts and welds.','ראשית בפינה השמאלית התחתונה. משקל לוחות משוער לפי 7850 ק״ג למ״ק בניכוי חורים בלבד, ללא ברגים וריתוכים.')
 dlg.append(summary,bom,mass,note)
 mass.onclick=()=>download('csv',massReport(grouped()))
  const grouped=()=>plateGroups(active.map(p=>({dims:p.dims,ref:'P'+p.host.mark+(p.end===1?'+':'-')})))
  bom.onclick=()=>download('csv',schedule(grouped()))
  dlg.oninput=refresh
  beam.onchange=()=>{
   const old=parts.find(p=>p.host===beams[beam.selectedIndex]?.mark&&validRule(p.endRule)&&(!+q('#endSign').value||p.end===+q('#endSign').value))
   if(old)load(old.endRule);else refresh()
  }
  q('#endDXF').onclick=()=>download('dxf',endDXF(endDims(selected,rule)))
  q('#endSVG').onclick=()=>download('svg',drawEnd(endDims(selected,rule)))
  q('#endCSV').onclick=()=>download('csv',['Beam,End,Status,W_mm,H_mm,T_mm,Cols,Rows,PitchX_mm,PitchY_mm,Bolt_mm,Length_mm,Weld_mm,Leg_mm',...plan.map(p=>['P'+p.host.mark,p.end,p.status,...(p.dims||[])].join(','))].join('\r\n'))
  apply.onclick=()=>{if(save(active,rule))dlg.close()}
  load(layouts[0]);beam.onchange();dlg.showModal()
 })
}
export function endDXF(dims){
 const [w,h,,,rows,u,v,d]=dims
 const a=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,0,'ENDSEC',0,'SECTION',2,'ENTITIES',0,'LWPOLYLINE',100,'AcDbEntity',8,'PLATE',100,'AcDbPolyline',90,4,70,1]
 for(const [x,y] of [[0,0],[w,0],[w,h],[0,h]])a.push(10,x,20,y)
 for(const i of [-1,1])for(let j=0;j<rows;j++)a.push(0,'CIRCLE',100,'AcDbEntity',8,'HOLES',100,'AcDbCircle',10,round((w+i*u)/2),20,round(h/2+(j-(rows-1)/2)*v),30,0,40,round(d*.54))
 return [...a,0,'ENDSEC',0,'EOF',''].join('\r\n')
}

export function readCatalog(data){
 if(!Array.isArray(data)||data.length>100)throw Error()
 const map=new Map()
 for(const item of data){
  if(typeof item?.name!=='string'||!item.name.trim()||item.name.length>50||!validRule(item.rule)||map.has(item.name.trim()))throw Error()
  map.set(item.name.trim(),item.rule.slice())
 }
 return map
}
export function plateGroups(items){
 const groups=new Map()
 for(const {dims,ref,grade='',finish=''} of items){
  const key=JSON.stringify([dims,grade,finish])
  if(!groups.has(key))groups.set(key,{dims,grade,finish,refs:[]})
  groups.get(key).refs.push(ref)
 }
 return [...groups.values()]
}
export function schedule(groups){
 return ['Type,Qty,W_mm,H_mm,T_mm,Cols,Rows,PitchX_mm,PitchY_mm,Bolt_mm,Length_mm,Weld_mm,Leg_mm,TotalBolts,TotalWeld_mm,Grade,Finish,References',...groups.map(({dims,grade,finish,refs},i)=>['EP'+(i+1),refs.length,...dims,refs.length*dims[3]*dims[4],round(refs.length*dims[9]),grade,finish,refs.join(' ')].join(','))].join('\r\n')
}
function catalogUI(dlg,tr,load,download,current){
 const key='madar-end-catalog-v1'
 const root=document.createElement('details')
 dlg.querySelector('#ruleFields').after(root)
 const el=(tag,text='')=>{const e=document.createElement(tag);e.textContent=text;root.append(e);return e}
 el('summary',tr('مكتبتي لوصلات النهايات','My end plate library','ספריית לוחות הקצה שלי')).style='cursor:pointer;font-weight:700;color:#086b70;padding:9px'
 const select=el('select'),name=el('input')
 name.placeholder=tr('اسم قالب جديد','New template name','שם תבנית חדשה');name.maxLength=50;name.style='width:100%;margin:6px 0'
 const btn=(label,fn)=>{const b=el('button',label);b.onclick=fn;return b}
 let map=new Map()
 const values=m=>[...m].map(([name,rule])=>({name,rule}))
 function render(){select.replaceChildren(new Option(tr('اختر قالبًا','Choose template','בחירת תבנית'),''),...[...map.keys()].map(n=>new Option(n,n)))}
 function commit(next){
 try{const data=values(next);readCatalog(data);localStorage.setItem(key,JSON.stringify(data));map=next;render();name.value='';msg.textContent='✓ '+map.size}
 catch{msg.textContent=tr('تعذر الحفظ المحلي. الحد 100 قالب.','Local save failed. Limit 100 templates.','השמירה נכשלה. עד 100 תבניות.')}
 }
 select.onchange=()=>{if(map.has(select.value)){load(map.get(select.value));msg.textContent=''}}
 btn(tr('حفظ كقالب','Save as template','שמירה כתבנית'),()=>{
 const n=name.value.trim(),r=current()
 if(!n||map.has(n)||!validRule(r)){msg.textContent=tr('أدخل اسمًا فريدًا وقيماً صحيحة','Enter a unique name and valid values','הזינו שם ייחודי וערכים תקינים');return}
 commit(new Map(map).set(n,r.slice()))
 })
 btn(tr('حذف','Delete','מחיקה'),()=>{const n=select.value;if(n&&confirm(tr('حذف القالب؟','Delete template?','למחוק תבנית?')+' '+n)){const next=new Map(map);next.delete(n);commit(next)}})
 btn('↓ JSON',()=>download('json',JSON.stringify(values(map))))
 const file=document.createElement('input');file.type='file';file.accept='.json'
 btn('↑ JSON',()=>file.click())
 file.onchange=async()=>{
 const f=file.files[0];file.value='';if(!f)return
 try{
 if(f.size>100000)throw Error()
 const incoming=readCatalog(JSON.parse(await f.text())),next=new Map(map)
 for(const [n,r] of incoming){if(next.has(n)&&JSON.stringify(next.get(n))!==JSON.stringify(r))throw Error();next.set(n,r)}
 commit(next)
 }catch{msg.textContent=tr('ملف غير صالح أو تعارض أسماء. لم تُدمج القوالب.','Invalid file or conflicting names. No merge.','קובץ לא תקין או שמות מתנגשים. המיזוג בוטל.')}
 }
 const msg=el('div');msg.role='status'
 try{map=readCatalog(JSON.parse(localStorage.getItem(key)||'[]'))}catch{msg.textContent='⚠ JSON'}
 render()
}
