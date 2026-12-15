import {loft,readLofts,loftArchive} from './loft.js'
import {cutSVG,sliceAt} from './loftCuts.js'
export function splitLoft(item,levels){
 const {stations,n,inset}=item,low=stations[0][0],high=stations.at(-1)[0]
 const cuts=levels.slice().sort((a,b)=>a-b)
 if(!cuts.length||cuts.length>20||cuts.some((v,i)=>!Number.isFinite(v)||v<=low||v>=high||v===cuts[i-1]))throw Error(low+' < Y < '+high+' · 1–20')
 function at(y){
 const j=stations.findIndex(p=>p[0]>=y)
 const b=stations[j]
 if(b[0]===y)return b.slice()
 const a=stations[j-1]
 return b.map((v,k)=>k===0?y:a[k]+(v-a[k])*(y-a[0])/(b[0]-a[0]))
 }
 const bounds=[low,...cuts,high]
 const parts=bounds.slice(1).map((end,i)=>{
 const start=bounds[i]
 return {n,inset,stations:[at(start),...stations.filter(p=>p[0]>start&&p[0]<end),at(end)]}
 })
 const original=loft(stations,n,inset)
 const models=parts.map(p=>loft(p.stations,n,inset))
 const total=models.reduce((a,m)=>a+m.volume,0)
 return {parts,models,total,delta:(total-original.volume)/original.volume,original,cuts}
}
export function splitUI({action,get,save,t,dialog,download}){
 const title=t('تقسيم جسم متغيّر المقطع','Split loft','פיצול גוף')
 action(title,()=>{
 const rows=get(),list=rows.lofts||[]
 const {box,el,button}=dialog(title)
 box.style.width='min(650px,91vw)'
 if(!list.length){el('p',t('أضف جسمًا متغيّر المقطع أولًا','Add a loft first','הוסיפו גוף תחילה'));return}
 el('p',t('أدخل حتى 20 منسوب Y بالملم مفصولة بفواصل. يُعاد بناء المقاطع بين المحطات وقد يتغيّر الحجم. يحتفظ الجزء السفلي برقم الجسم وتُضاف الأجزاء الأخرى في نهاية القائمة.','Enter up to 20 comma-separated Y levels in mm. Rebuilding intermediate sections can change volume. The lower piece retains its ID and others are appended.','עד 20 גבהי Y במ״מ מופרדים בפסיקים. בנייה מחדש עשויה לשנות נפח. החלק התחתון שומר מספר והיתר נוספים בסוף.'))
 const pick=el('select'),raw=el('input')
 for(const f of [pick,raw])f.style='width:100%;padding:8px;box-sizing:border-box;margin:5px 0;direction:ltr'
 list.forEach((p,i)=>pick.add(new Option('L'+(i+1)+' · '+p.stations[0][0]+' → '+p.stations.at(-1)[0]+' mm',i)))
 const msg=el('p'),view=el('div')
 msg.style='white-space:pre-wrap;direction:ltr'
 const apply=button(t('حفظ التقسيم','Save split','שמירת פיצול'),()=>{
 const result=refresh()
 if(!result||get()!==rows)return
 const next=rows.slice()
 for(const k of ['stock','bends','checks','issues','records','reviewTasks'])next[k]=rows[k]
 next.lofts=result.next
 if(save(next))box.close()
 })
 const file=button('↓ OBJ + CSV · ZIP',()=>{const r=refresh();if(r)download('zip',loftArchive(r.parts))})
 function refresh(){
 view.replaceChildren();apply.disabled=file.disabled=true
 try{
 const index=pick.selectedIndex
 const r=splitLoft(list[index],raw.value.split(/[,،;]/).map(v=>v.trim()?Number(v):NaN))
 const next=list.slice();next[index]=r.parts[0];next.push(...r.parts.slice(1))
 readLofts(next)
 const volume=v=>(v/1e9).toPrecision(7)+' m³'
 msg.textContent=[volume(r.original.volume)+' → '+volume(r.total)+' · Δ '+(100*r.delta).toFixed(6)+'%',...r.models.map((m,i)=>'L'+(i?list.length+i:index+1)+' · '+r.parts[i].stations[0][0]+' → '+r.parts[i].stations.at(-1)[0]+' mm · '+volume(m.volume))].join('\n')
 for(let i=0;i<r.cuts.length;i++){
 const d=el('details'),s=el('summary','Y = '+r.cuts[i]+' mm'),plot=el('div')
 plot.innerHTML=cutSVG(sliceAt(r.models[i],r.cuts[i]))
 d.append(s,plot);d.open=i===0;view.append(d)
 }
 apply.disabled=file.disabled=false
 return {...r,next}
 }catch(e){msg.textContent='⚠ '+e.message}
 }
 pick.onchange=()=>{
 const s=list[pick.selectedIndex].stations
 raw.value=s.length>2?s[Math.floor(s.length/2)][0]:(s[0][0]+s[1][0])/2
 refresh()
 }
 raw.oninput=()=>{apply.disabled=file.disabled=true;view.replaceChildren();msg.textContent=''}
 button(t('معاينة','Preview','תצוגה מקדימה'),refresh)
 pick.onchange()
 })
}
