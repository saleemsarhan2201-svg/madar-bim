import {MAX_PARTS,MAX_DETAILS} from './limits.js'
import {floorPlan} from './building.js'
const eligible=p=>p?.[0]===3&&!p.role&&!p[7]&&!p.angle&&!p.pitch&&!p.matRule&&!p.cage&&!p.windowCut&&!p.holes?.length&&!p.miter&&!p.host
const bounds=p=>[p[1]-p[4]/2,p[2],p[3]-p[6]/2,p[1]+p[4]/2,p[2]+p[5],p[3]+p[6]/2]
const volume=p=>p[4]*p[5]*p[6]
function subtract(a,cut){
 const core=a.slice(),out=[]
 for(let i=0;i<3;i++){
 if(core[i]<cut[i]-1e-9){
 const b=core.slice();b[i+3]=cut[i];out.push(b);core[i]=cut[i]
 }
 if(core[i+3]>cut[i+3]+1e-9){
 const b=core.slice();b[i]=cut[i+3];out.push(b);core[i+3]=cut[i+3]
 }
 }
 return out
}
export function combine(rows,a,b,op){
 if(!eligible(a)||!eligible(b)||a===b||!rows.includes(a)||!rows.includes(b)||![0,1,2].includes(op))throw Error('A / B')
 if(op===0&&['grade','finish'].some(k=>(a[k]||'')!==(b[k]||'')))throw Error('Grade / Finish')
 const A=bounds(a),B=bounds(b),cut=A.map((v,i)=>i<3?Math.max(v,B[i]):Math.min(v,B[i]))
 if(cut.slice(0,3).some((v,i)=>cut[i+3]-v<=1e-9))throw Error('A ∩ B = 0')
 const boxes=op===0?[A,...subtract(B,cut)]:op===1?subtract(A,cut):[cut]
 if(!boxes.length)throw Error('V = 0')
 for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
 const x=boxes[i],y=boxes[j]
 for(let k=0;k<3;k++)if(x.every((v,r)=>r%3===k||Math.abs(v-y[r])<1e-9)&&(Math.abs(x[k]-y[k+3])<1e-9||Math.abs(y[k]-x[k+3])<1e-9)){
 x[k]=Math.min(x[k],y[k]);x[k+3]=Math.max(x[k+3],y[k+3]);boxes.splice(j,1);i=-1;j=boxes.length;break
 }
 }
 let mark=Math.max(...rows.map(p=>p.mark||0)),group=Math.max(...rows.map(p=>p.group||0))+1
 if(group>=1e9||mark+boxes.length>=1e9||rows.length-2+boxes.length>MAX_PARTS)throw Error('ID / 10000')
 const pieces=boxes.map(([x,y,z,r,t,s])=>Object.assign([3,(x+r)/2,y,(z+s)/2,r-x,t-y,s-z],{mark:++mark,group,stage:0,grade:a.grade,finish:a.finish,level:a.level}))
 const total=pieces.reduce((v,p)=>v+volume(p),0)
 const overlap=cut.slice(0,3).reduce((v,u,i)=>v*(cut[i+3]-u),1)
 if(Math.abs(total-[volume(a)+volume(b)-overlap,volume(a)-overlap,overlap][op])>1e-8*Math.max(1,total))throw Error('V')
 return {total,overlap,pieces,next:[...rows.filter(p=>p!==a&&p!==b),...pieces]}
}
export function slabUI({action,t,get,save,dialog}){
 const title=t('دمج وقص البلاطات','Slab boolean operations','איחוד וחיתוך תקרות')
 action(title,()=>{
 const rows=get(),items=rows.filter(eligible)
 const {box,el,button}=dialog(title)
 box.style.width='min(680px,90vw)'
 el('p',t('اختر بلاطتين مستطيلتين متداخلتين دون دوران أو فتحات أو تسليح. يستبدل الحفظ البلاطتين بقطع في مجموعة جديدة بخصائص A ومرحلة صفر. راجع المراجع القديمة.','Select overlapping plain unrotated slabs without openings or reinforcement. Saving replaces both with a new group using A properties and stage zero. Review old references.','בחרו תקרות חופפות ללא סיבוב, פתחים או זיון. השמירה מחליפה את שתיהן בקבוצה חדשה עם תכונות A ושלב אפס. בדקו הפניות ישנות.'))
 if(items.length<2){el('p','⚠ '+items.length+' / 2');return}
 const [a,b]=['A','B'].map((key,i)=>{
 const f=el('select');f.style='padding:8px;width:100%;margin:4px 0'
 items.forEach((p,j)=>f.add(new Option(key+' · P'+p.mark+' · '+p.slice(4,7).join(' × ')+' m',j)))
 f.selectedIndex=i;return f
 })
 const mode=el('select')
 t(['دمج A ∪ B','طرح A − B','تقاطع A ∩ B'],['Union A ∪ B','Subtract A − B','Intersect A ∩ B'],['איחוד A ∪ B','חיסור A − B','חיתוך A ∩ B']).forEach((v,i)=>mode.add(new Option(v,i)))
 const msg=el('p'),view=el('div')
 const apply=button(t('استبدال البلاطتين','Replace both slabs','החלפת שתי התקרות'),()=>{
 const result=preview()
 if(result&&rows===get()&&save(result.next))box.close()
 })
 function preview(){
 view.replaceChildren();apply.disabled=true
 try{
 const r=combine(rows,items[a.selectedIndex],items[b.selectedIndex],mode.selectedIndex)
 msg.textContent='V(A ∩ B) = '+r.overlap.toPrecision(6)+' m³ · Σ V = '+r.total.toPrecision(6)+' m³ · '+r.pieces.length+' × P'
 view.innerHTML=floorPlan(r.pieces)+floorPlan(r.pieces,2)
 apply.disabled=false;return r
 }catch(e){msg.textContent='⚠ '+e.message}
 }
 mode.onchange=a.onchange=b.onchange=preview;preview()
 })
}

export function pocketPlan(rows,p,lines){
 if(!eligible(p)||!rows.includes(p)||!lines.length||lines.length>60)throw Error('1–60')
 const base=bounds(p)
 let boxes=[base]
 const log=[]
 const vol=b=>(b[3]-b[0])*(b[4]-b[1])*(b[5]-b[2])
 for(const [i,line] of lines.entries()){
 const [x,z,w,d,depth]=line
 if(line.length!==5||!line.every(Number.isFinite)||Math.min(w,d,depth)<.001||depth>p[5]+1e-9)throw Error('#'+(i+1)+' · W/D/Y')
 const mask=[p[1]+x-w/2,base[4]-depth,p[3]+z-d/2,p[1]+x+w/2,base[4],p[3]+z+d/2]
 let loss=0
 const next=[]
 for(const b of boxes){
 const cut=b.map((v,k)=>k<3?Math.max(v,mask[k]):Math.min(v,mask[k]))
 if(cut.slice(0,3).some((v,k)=>cut[k+3]-v<=1e-9))next.push(b)
 else{loss+=vol(cut);next.push(...subtract(b,cut))}
 }
 if(!loss||!next.length||next.length>500)throw Error('#'+(i+1)+' · Δ V / 500')
 boxes=next;log.push(loss)
 }
 let mark=Math.max(...rows.map(q=>q.mark||0)),group=Math.max(...rows.map(q=>q.group||0))+1
 if(group>=1e9||mark+boxes.length>=1e9||rows.length-1+boxes.length>MAX_PARTS)throw Error('ID / 10000')
 const pieces=boxes.map(([x,y,z,r,t,s])=>Object.assign([3,(x+r)/2,y,(z+s)/2,r-x,t-y,s-z],{mark:++mark,group,stage:0,grade:p.grade,finish:p.finish,level:p.level}))
 const remaining=pieces.reduce((v,q)=>v+volume(q),0),removed=log.reduce((a,b)=>a+b)
 if(Math.abs(volume(p)-remaining-removed)>1e-8*Math.max(1,volume(p)))throw Error('Σ V')
 return {pieces,log,remaining,removed,next:[...rows.filter(q=>q!==p),...pieces]}
}
export function pocketsUI({action,t,get,save,dialog,download}){
 const title=t('فتحات وتجاويف متعددة','Multiple slab recesses','פתחים ושקעים בתקרה')
 action(title,()=>{
 const rows=get(),items=rows.filter(eligible),{box,el,button}=dialog(title)
 box.style.width='min(660px,92vw)'
 el('p',t('لبلاطة مستطيلة دون تسليح أو دوران. لكل فتحة سطر بالمتر. X وZ من مركز البلاطة، ثم العرض والطول وعمق القص من الأعلى. الحفظ يستبدلها بمجموعة جديدة في المرحلة صفر.','Plain unrotated slabs only. One line per opening in meters. X and Z from slab center, width, length and depth from top. Save replaces slab with a new stage-zero group.','תקרה ישרה ללא זיון. שורה לפתח במטרים. X ו-Z מהמרכז, רוחב, אורך ועומק מלמעלה. שמירה מחליפה בקבוצה חדשה בשלב אפס.'))
 if(!items.length)return
 const pick=el('select')
 items.forEach((p,i)=>pick.add(new Option('P'+p.mark+' · '+p.slice(4,7).join(' × ')+' m',i)))
 el('p','X, Z, W, D, Y ↓').dir='ltr'
 const raw=el('textarea');raw.rows=4;raw.style='width:100%;direction:ltr;padding:8px;box-sizing:border-box'
 const label=el('p'),rate=el('input');rate.type='number';rate.min=0;rate.step='any'
 rate.value=rows.budget?.costs?.elem3??''
 const currency=rows.budget?.currency||'ILS'
 label.textContent=currency+' / m³'
 const msg=el('p'),view=el('div')
 const apply=button(t('استبدال البلاطة','Replace slab','החלפת תקרה'),()=>{const r=show();if(r&&get()===rows&&save(r.next))box.close()})
 const file=button('↓ CSV',()=>{const r=show();if(r)download('csv',r.report)})
 function show(){
 apply.disabled=file.disabled=true;view.replaceChildren()
 try{
 const p=items[pick.selectedIndex],lines=raw.value.trim().split(/\r?\n/).map(s=>s.split(/[,،;]/).map(x=>x.trim()?Number(x):NaN))
 const r=pocketPlan(rows,p,lines)
 if(!rate.validity.valid)throw Error(currency)
 const cost=rate.value===''?'':(r.remaining*rate.valueAsNumber).toFixed(2)
 msg.textContent='− '+r.removed.toPrecision(5)+' m³ · Σ '+r.remaining.toPrecision(6)+' m³ · '+r.pieces.length+' × P'+(cost?' · '+cost+' '+currency:'')
 const scale=Math.min(580/p[4],300/p[6])
 const shapes=r.pieces.sort((a,b)=>a[2]+a[5]-b[2]-b[5]).map(q=>{
 const f=(q[2]+q[5]-p[2])/p[5]
 return '<rect x="'+(310+(q[1]-p[1]-q[4]/2)*scale)+'" y="'+(165-(q[3]-p[3]+q[6]/2)*scale)+'" width="'+q[4]*scale+'" height="'+q[6]*scale+'" fill="hsl(184,45%,'+(84-47*f)+'%)" stroke="#264653" stroke-width=".6"><title>P'+q.mark+'</title></rect>'
 })
 view.innerHTML='<svg viewBox="0 0 620 330" style="width:100%;background:white">'+shapes.join('')+'</svg>'
 r.report=['Source,X_m,Z_m,W_m,D_m,Depth_m,Removed_m3',...lines.map((l,i)=>['P'+p.mark,...l,r.log[i]].join(',')),['Remaining_m3',r.remaining,currency,cost].join(',')].join('\r\n')
 apply.disabled=file.disabled=false;return r
 }catch(e){msg.textContent='⚠ '+e.message}
 }
 pick.onchange=()=>{const p=items[pick.selectedIndex];raw.value=[0,0,p[4]/3,p[6]/3,p[5]].join(', ');show()}
 raw.oninput=rate.oninput=show;pick.onchange()
 })
}
