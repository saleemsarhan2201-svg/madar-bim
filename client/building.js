import {MAX_PARTS,MAX_DETAILS} from './limits.js'
import {cage} from './factory.js'
import {matPlan,matBudget} from './autoMat.js'
import {endDims,layouts} from './smartEnds.js'
import {jointCoords,follow} from './links.js'
import {zip} from './packet.js'

export const defaults=[2,2,2,5,4,3.4,.45,.25,.45,.18,1.6,.5,35,16,8,150,12,180,0,0,0]
export function distances(input,count,axis){
 const list=String(input).trim().replace(/[٠-٩]/g,c=>c.charCodeAt(0)-1632).replace(/٫/g,'.').split(/[,،;]/).map(Number)
 if(!Number.isInteger(count)||count<1||count>30||list.some(x=>!Number.isFinite(x)||x<=0)||![1,count].includes(list.length))throw Error(axis+' · 1 / '+count)
 return list.length===1?Array(count).fill(list[0]):list
}
export function building(rows,values,mode,jointRow,profile=null,steps=values.slice(3,6)){
 if(mode&&profile){values=values.slice();values[7]=profile.b/1000;values[8]=profile.h/1000}
 const [nx,nz,nf,xs,zs,h,c,b,d,t,w,f,cover,rod,tie,pitch,bar,spacing,x0,y0,z0]=values
 if(values.length!==21||!values.every(Number.isFinite)||!values.slice(0,18).every(v=>v>0)||![nx,nz,nf].every(v=>Number.isInteger(v)&&v<=30)||!Number.isInteger(mode)||mode<0||mode>layouts.length)throw Error('1–30 · XYZ')
 const [dx,dz,dy]=['X','Z','Y'].map((key,i)=>distances(steps[i],values[i],key))
 const ticks=(a,start)=>a.reduce((out,v)=>{out.push(out.at(-1)+v);return out},[start])
 const X=ticks(dx,x0),Z=ticks(dz,z0),Y=ticks(dy,y0)
 const width=X[nx]-x0,depth=Z[nz]-z0
 if(Math.min(...dx,...dz)<=Math.max(w,c)||c>=w||Math.min(...dy)<=t+d+(mode?2*layouts[mode-1][1]/1000:0)||b>c||Math.max(Math.abs(x0),Math.abs(X[nx]),Math.abs(y0-f),Math.abs(Y[nf]),Math.abs(z0),Math.abs(Z[nz]))>500)throw Error('X / Y / Z · 500 m')
 const columns=(nx+1)*(nz+1),beams=(nx*(nz+1)+nz*(nx+1))*nf
 const count=columns*(nf+1)+beams*(mode?3:1)+nf
 if(count+rows.length>MAX_PARTS)throw Error('Σ P > '+MAX_PARTS)
 if(mode&&beams*2+rows.filter(p=>p[0]>=4).length>MAX_DETAILS)throw Error('Σ EP > '+MAX_DETAILS)
 const rule=layouts[mode-1],out=[],group=1+Math.max(0,...rows.map(p=>p.group||0))
 let mark=1+Math.max(0,...rows.map(p=>p.mark||0))
 if(mark+count>=1e9||group>=1e9)throw Error('ID')
 const mesh=[cover,bar,spacing,2,spacing],steel=[cover,rod,tie,pitch]
 let ties=rows.reduce((sum,p)=>sum+(p.cage?cage(p)?.n||0:0),0)
 function add(p,level,extra={}){
 Object.assign(p,{mark:mark++,group,level,stage:0,angle:0,pitch:0},extra)
 if(p.cage){const a=cage(p);if(!a)throw Error('Ø / mm · P'+p.mark);ties+=a.n}
 if(p.matRule&&!matPlan(p))throw Error('Mesh · P'+p.mark)
 out.push(p);return p
 }
 for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
 const x=X[i],z=Z[j],xs=dx[i],zs=dz[j]
 add([3,x,y0-f,z,w,f,w],y0-f,{matRule:mesh.slice()})
 for(let k=0;k<nf;k++){
 const y=Y[k],h=dy[k],top=Y[k+1]-t
 add([0,x,y,z,c,h-t,c],y,mode?{}:{cage:steel.slice()})
 for(const axis of [1,2]){
 if(axis===1?i===nx:j===nz)continue
 const gap=mode?rule[2]/1000:0
 const len=(axis===1?xs:zs)-c-2*gap
 if(len<=0)throw Error('L')
 const host=add(axis===1?[1,x+xs/2,top-d-(mode?rule[1]/1000:0),z,len,d,b]:[2,x,top-d-(mode?rule[1]/1000:0),z+zs/2,b,d,len],y,mode?{}:{cage:steel.slice()})
 if(mode){
 if(profile)host.push(profile.name)
 const dims=endDims(host,rule)
 if(!dims||dims[0]>c*1000+1e-7)throw Error('EP · W / H')
 for(const end of [-1,1]){
 const a=[0,0,0,...dims,0]
 jointCoords(7,a,host,end)
 add(jointRow(7,a),y,{host:host.mark,end,endRule:rule.slice()})
 }
 }
 }
 }
 }
 for(let k=1;k<=nf;k++)add([3,x0+width/2,Y[k]-t,z0+depth/2,width+c,t,depth+c],Y[k-1],{matRule:mesh.slice()})
 if(ties>5000||!matBudget([...rows,...out]))throw Error('5000 / 50000')
 return out
}
const num=x=>+x.toFixed(5)
export function floorPlan(rows,axis=3){
 const items=rows.filter(p=>p[0]<4)
 if(!items.length||items.some(p=>p.angle||p.pitch||p.miter))throw Error('XYZ · 0°')
 const min=(p,a)=>p[a]-(a===2?0:p[a+3]/2)
 const ext=a=>[Math.min(...items.map(p=>min(p,a))),Math.max(...items.map(p=>min(p,a)+p[a+3]))]
 const [l,r]=ext(1),[lo,hi]=ext(axis),s=Math.min(760/(r-l),430/(hi-lo))
 const x=v=>80+(v-l)*s,y=v=>500-(v-lo)*s
 let svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 920 590" style="width:100%;display:block;direction:ltr" font-family="Arial" fill="#13354a"><rect width="920" height="590" fill="#f6fafc"/>'
 const label=(u,v,str,size=14)=>'<text x="'+u+'" y="'+v+'" font-size="'+size+'" text-anchor="middle">'+str+'</text>'
 svg+=label(460,28,'G'+Number(items[0].group)+' · '+(axis===3?'X / Z':'X / Y')+' · '+num((r-l)*1000)+' × '+num((hi-lo)*1000)+' mm · REVIEW',19)
 for(const p of items.sort((a,b)=>b[0]-a[0])){
 const w=p[4]*s,h=p[axis+3]*s,u=x(min(p,1)),v=y(min(p,axis)+p[axis+3])
 svg+='<rect x="'+u+'" y="'+v+'" width="'+w+'" height="'+h+'" fill="'+['#185b72','#83cfc4','#97b9d6','#e5edf3'][p[0]]+'" stroke="#1c5162" stroke-width="1.2"/>'
 if(axis===3&&p[0]!==3&&Math.max(w,h)>42&&Math.min(w,h)>12)svg+=label(u+w/2,v+h/2+4,'P'+Number(p.mark),11)
 }
 const axes=[...new Set(items.filter(p=>p[0]===0).map(p=>num(p[1])))].sort((a,b)=>a-b)
 axes.forEach((a,i)=>{
 svg+='<path d="M'+x(a)+' 505v32" stroke="#446272"/>'
 if(i&&x(a)-x(axes[i-1])>35)svg+=label((x(a)+x(axes[i-1]))/2,528,num((a-axes[i-1])*1000))
 })
 return svg+label(460,570,'DRAFT · Bounding outlines only · See CSV for marks and XYZ')+'</svg>'
}
export function gridFiles(rows){
 const cols=rows.filter(p=>p[0]===0)
 if(!cols.length)return []
 const register=['Axis,Index,Coordinate_m,Interval_mm']
 const files=[]
 for(const a of [1,3,2]){
 const name=' XYZ'[a]
 const values=cols.map(p=>num(p[a]))
 const bottom=Math.min(...values)
 if(a===2)for(const p of rows)if(p[0]===3&&p[2]>=bottom)values.push(num(p[2]+p[5]))
 const axes=[...new Set(values)].sort((a,b)=>a-b)
 axes.forEach((v,i)=>register.push([name,i+1,v,i?num(1000*(v-axes[i-1])):''].join(',')))
 }
 const swap=p=>Object.assign([p[0],p[3],p[2],p[1],p[6],p[5],p[4]],{group:p.group,mark:p.mark,angle:p.angle,pitch:p.pitch,miter:p.miter})
 files.push(['side-elevation.svg',floorPlan(rows.filter(p=>p[0]<4).map(swap),2).replace('X / Y','Z / Y')],['grid.csv',register.join('\r\n')])
 return files
}
export function buildingFiles(rows){
 const levels=new Map(),files=[],table=['Mark,Type,Level_m,X_m,Y_base_m,Z_m,W_m,H_m,D_m,Host,MeshBars,Ties,Profile']
 for(const p of rows){
 if(!levels.has(p.level))levels.set(p.level,[])
 levels.get(p.level).push(p)
 table.push(['P'+p.mark,p[0],p.level,...p.slice(1,7).map(num),p.host?'P'+p.host:'',matPlan(p)?.count||0,p.cage?cage(p)?.n||0:0,String(p[7]||'').replace(/[^a-zA-Z0-9 ._]/g,'')].join(','))
 }
 for(const [level,parts] of levels)if(parts.some(p=>p[0]<4))files.push(['plan-'+num(level||0)+'m.svg',floorPlan(parts)])
 files.push(...gridFiles(rows),['elevation.svg',floorPlan(rows,2)],['parts-register.csv',table.join('\r\n')])
 return files
}
export function buildingUI({action,t,get,save,jointRow,dialog,download,profiles}){
 const title=t('مبنى متعدد الطوابق','Multi-story building','מבנה רב קומות')
 action(title,()=>{
 const {box,el,button}=dialog(title)
 box.style.width='min(740px,91vw)'
 el('p',t('نموذج أولي بأبعاد قابلة للتعديل. القيم أمثلة. راجع التداخلات والمساند والاتصال والتسليح قبل التحليل. لا يشمل التثبيت أو الوصلات المتراكبة أو اعتماد المقاومة.','Editable concept with example values. Check clashes, supports, connectivity and reinforcement before analysis. No anchorage, lap or strength verification.','מודל ראשוני עם ערכי דוגמה. בדקו התנגשויות, תמיכות, חיבורים וזיון לפני ניתוח. ללא אימות עיגון, חפיפה או חוזק.'))
 const mode=el('select');mode.style='width:100%;padding:9px'
 mode.add(new Option(t('خرسانة مع أقفاص وشبكات','Concrete with cages and mats','בטון עם כלובים ורשתות'),'0'))
 layouts.forEach((r,i)=>mode.add(new Option(t('إطار فولاذي مستطيل','Rectangular steel frame','מסגרת פלדה מלבנית')+' · EP '+(i+1)+' · '+2*r[8]+' × Ø'+r[3],i+1)))
 const section=el('select')
 section.style='width:100%;padding:9px'
 section.add(new Option(t('كمرة مستطيلة','Rectangular beam','קורה מלבנית'),''))
 for(const key of Object.keys(profiles).filter(k=>/^(IPE|HEA|HEB) [0-9]+$/.test(k)))section.add(new Option(key,key))
 const labels=t(['بحور X','بحور Z','الطوابق','بحر X','بحر Z','ارتفاع الطابق','ضلع العمود','عرض الكمرة','عمق الكمرة','سمك البلاطة','ضلع القاعدة','سمك القاعدة','الغطاء','قطر الطولي','قطر الكانة','تباعد الكانات','قطر الشبكة','تباعد الشبكة'],['X bays','Z bays','Stories','X span','Z span','Story height','Column side','Beam width','Beam depth','Slab thickness','Footing side','Footing depth','Cover','Main bar Ø','Tie Ø','Tie spacing','Mesh Ø','Mesh spacing'],['מפתחים X','מפתחים Z','קומות','מפתח X','מפתח Z','גובה קומה','צלע עמוד','רוחב קורה','עומק קורה','עובי תקרה','צלע יסוד','עובי יסוד','כיסוי','קוטר מוט','קוטר חישוק','מרווח חישוקים','קוטר רשת','מרווח רשת'])
 el('p',t('للبحور وارتفاعات الطوابق أدخل قيمة واحدة للتكرار أو قيمة لكل بحر أو طابق، من الأسفل للأعلى. مثال لطابقين بالمتر','Enter one repeated span or height, or one per bay or story, bottom to top. Two-story example in meters','הזינו מידה אחידה או ערך לכל מפתח או קומה, מלמטה למעלה. דוגמה לשתי קומות במטרים')+' · 4.2, 3.4')
 const grid=el('div');grid.style='display:grid;grid-template-columns:repeat(auto-fit,minmax(128px,1fr));gap:8px;margin:12px 0'
 const fields=[...labels,'X','Y','Z'].map((name,i)=>{
 const l=el('label',name+(i<3?'':i>=12&&i<18?' mm':' m')),f=el('input')
 f.type='number';f.step=i<3?'1':'any';f.value=defaults[i];f.style='display:block;width:100%;padding:7px;box-sizing:border-box'
 if(i>=3&&i<=5){f.type='text';f.dir='ltr';f.maxLength=360}
 l.append(f);grid.append(l);return f
 })
 const msg=el('p'),view=el('div')
 let generated
 const add=button(t('إضافة للمشروع','Add to model','הוספה למודל'),()=>{refresh();if(generated&&save([...get(),...generated]))box.close()})
 const preview=button('↓ SVG + CSV · ZIP',()=>download('zip',zip(buildingFiles(generated))))
 function refresh(){
 generated=null;view.replaceChildren();add.disabled=preview.disabled=true
 section.hidden=!+mode.value
 fields[7].disabled=fields[8].disabled=!!(+mode.value&&section.value)
 fields.slice(13,16).forEach(f=>f.disabled=+mode.value>0)
 try{
 const name=section.value,profile=name&&+mode.value?{name,h:profiles[name][0],b:profiles[name][1]}:null
 const data=building(get(),fields.map((f,i)=>f.disabled||i>=3&&i<=5?defaults[i]:f.valueAsNumber),+mode.value,jointRow,profile,fields.slice(3,6).map(f=>f.value))
 const first=data.filter(p=>p.level===fields[19].valueAsNumber)
 view.innerHTML=floorPlan(first)+floorPlan(data,2)
 msg.textContent=t('عناصر','Parts','רכיבים')+' '+data.length+' · EP '+data.filter(p=>p.host).length+' · '+t('قضبان الشبكات','Mesh bars','מוטות רשת')+' '+data.reduce((a,p)=>a+(matPlan(p)?.count||0),0)
 generated=data;add.disabled=preview.disabled=false
 }catch(e){msg.textContent='⚠ '+e.message}
 }
 grid.oninput=mode.onchange=section.onchange=refresh;refresh()
 })
 const label=t('تحديث مخططات المجموعة','Refresh group plans','עדכון תכניות קבוצה')
 action(label,()=>{
 const {el,button}=dialog(label),pick=el('select'),msg=el('p')
 for(const id of new Set(get().filter(p=>p.group&&p[0]<4).map(p=>p.group)))pick.add(new Option('G'+id,id))
 msg.textContent=t('اختر مجموعة مستقيمة دون دوران أو ميل لتوليد المخططات من أحدث أبعاد المشروع.','Choose an axis-aligned group without slopes to regenerate from the latest model.','בחרו קבוצה ללא סיבוב ושיפוע להפקה מעודכנת.')
 button('↓ ZIP',()=>{try{if(!pick.value)throw Error('G');download('zip',zip(buildingFiles(get().filter(p=>p.group===+pick.value))))}catch(e){msg.textContent='⚠ '+e.message}})
 })
 const spanTitle=t('تعديل بحر بين محورين','Resize grid bay','שינוי מפתח בין צירים')
 action(spanTitle,()=>{
 const {box,el,button}=dialog(spanTitle),rows=get()
 box.style.width='min(660px,91vw)'
 el('p',t('للمباني المستقيمة المولدة هنا. يبقى المحور الأول ثابتًا وتتحرك المحاور التالية في المجموعة على جميع الطوابق. راجع شبكة المشروع والتداخلات بشكل مستقل.','For generated straight frames. The first axis stays fixed. Later axes move on all stories in this group. Check project grids and clashes separately.','למסגרות ישרות שנוצרו כאן. הציר הראשון קבוע והבאים זזים בכל הקומות בקבוצה. בדקו רשת והתנגשויות בנפרד.'))
 const pick=el('select'),choices=[],groups=new Map()
 for(const p of rows)if(p.group&&p[0]===0){
 if(!groups.has(p.group))groups.set(p.group,[])
 groups.get(p.group).push(p)
 }
 for(const [id,cols] of groups)for(const a of [1,3]){
 const axes=[...new Set(cols.map(p=>p[a]))].sort((x,y)=>x-y)
 for(let i=1;i<axes.length;i++){
 const left=axes[i-1],right=axes[i]
 pick.add(new Option('G'+id+' · '+' XYZ'[a]+i+' → '+(i+1)+' · '+num(left)+' / '+num(right)+' m',choices.length))
 choices.push([id,a,left,right])
 }
 }
 el('div',t('البحر الجديد بالمتر','New span in meters','מפתח חדש במטרים'))
 const input=el('input'),msg=el('p'),view=el('div')
 input.type='number';input.step='any'
 for(const f of [pick,input])f.style='width:100%;padding:9px;box-sizing:border-box;margin:6px 0'
 const apply=button(t('تطبيق على كل الطوابق','Apply to all stories','החלה על כל הקומות'),()=>{const next=refresh();if(next&&get()===rows&&save(next))box.close()})
 function refresh(reset=false){
 apply.disabled=true;view.replaceChildren()
 try{
 if(!choices.length)throw Error(title)
 const [id,a,left,right]=choices[+pick.value]
 if(reset===true)input.value=num(right-left)
 const next=resizeBay(rows,id,a,left,right,input.valueAsNumber,jointRow)
 const group=next.filter(p=>p.group===id),level=Math.min(...group.filter(p=>!p[0]).map(p=>p.level))
 view.innerHTML=floorPlan(group.filter(p=>p.level===level))
 const delta=num(input.valueAsNumber-(right-left))
 msg.textContent='Δ'+' XYZ'[a]+' = '+delta+' m'
 apply.disabled=!delta
 return next
 }catch(e){msg.textContent='⚠ '+e.message}
 }
 pick.onchange=()=>refresh(true);input.oninput=()=>refresh();refresh(true)
 })
 const edit=t('تعديل ارتفاع طابق','Change story height','שינוי גובה קומה')
 action(edit,()=>{
 const {box,el,button}=dialog(edit),rows=get()
 box.style.width='min(660px,91vw)'
 el('p',t('اختر مجموعة ومنسوب بداية الطابق. يتحرك السقف وكل ما فوقه داخل المجموعة فقط. راجع المحاور والتعارضات بعد التغيير.','Choose group and story base. Only this group’s roof and higher levels move. Review grids and clashes.','בחרו קבוצה ומפלס בסיס. התקרה והקומות מעליה יזוזו בקבוצה זו בלבד. בדקו צירים והתנגשויות.'))
 const pick=el('select')
 el('div',t('الارتفاع الجديد بالمتر','New height in meters','גובה חדש במטרים'))
 const height=el('input'),msg=el('p'),view=el('div')
 height.type='number';height.step='any';height.min='0.001'
 for(const f of [pick,height])f.style='width:100%;padding:10px;margin:4px 0;box-sizing:border-box'
 height.setAttribute('aria-label',t('ارتفاع جديد بالمتر','New height in meters','גובה חדש במטרים'))
 const seen=new Set()
 for(const p of rows)if(p.group&&p[0]===0){
 const key='G'+p.group+' · Y '+p.level+' m'
 if(!seen.has(key)){seen.add(key);pick.add(new Option(key,p.mark))}
 }
 const apply=button(t('تطبيق الارتفاع','Apply height','החלת גובה'),()=>{const next=preview();if(next&&get()===rows&&save(next))box.close()})
 function preview(reset=false){
 apply.disabled=true;view.replaceChildren()
 try{
 const part=rows.find(p=>p.mark===+pick.value&&p[0]===0&&p.group)
 if(!part)throw Error(title)
 const group=rows.filter(p=>p.group===part.group)
 const slab=group.find(p=>p[0]===3&&p.level===part.level)
 if(!slab)throw Error('G · '+title)
 const old=num(slab[2]+slab[5]-part.level)
 if(reset===true)height.value=old
 const next=resizeStory(rows,part.group,part.level,height.valueAsNumber,jointRow)
 view.innerHTML=floorPlan(next.filter(p=>p.group===part.group),2)
 msg.textContent=t('ارتفاع الطابق بالمتر','Story height in meters','גובה קומה במטרים')+' · '+old+' → '+height.value+' · ΔY '+num(height.valueAsNumber-old)
 apply.disabled=Math.abs(height.valueAsNumber-old)<1e-6
 return next
 }catch(e){msg.textContent='⚠ '+e.message}
 }
 pick.onchange=()=>preview(true);height.oninput=()=>preview();preview(true)
 })
}

export function resizeStory(rows,id,base,height,jointRow){
 const group=rows.filter(p=>p.group===id),level=group.filter(p=>p.level===base)
 const slabs=level.filter(p=>p[0]===3),columns=level.filter(p=>p[0]===0)
 const ids=new Set(group.map(p=>p.mark))
 if(!id||!Number.isFinite(base)||!Number.isFinite(height)||height<=0||slabs.length!==1||!columns.length||
 rows.some(p=>p.host&&ids.has(p.host)!==(p.group===id))||
 group.some(p=>!Number.isFinite(p.level)||p.pitch||p.angle||p.miter||p.windowCut||p.holes?.length||p[0]>=4&&(p[0]!==7||!p.host)))throw Error('G · XYZ / EP')
 const slab=slabs[0],top=slab[2]+slab[5],delta=base+height-top
 if(columns.some(p=>Math.abs(p[2]-base)>1e-6||Math.abs(p[2]+p[5]-slab[2])>1e-6)||
 group.some(p=>p.level>base&&p.level<top-1e-6))throw Error('Y · G'+id)
 const moved=group.map(p=>{
 const q=Object.assign(p.slice(),p)
 if(p.level<base)return q
 if(p.level===base&&p[0]===0)q[5]+=delta
 else q[2]+=delta
 if(p.level>base)q.level+=delta
 q.stage=0
 return q
 })
 const updated=follow(moved,jointRow)
 for(const p of updated){
 if(p[5]<=0||p[2]+p[5]>500+1e-7||p.level>=base&&p[2]<base-1e-7||p[0]===7&&(!p.host||!p[8][3]))throw Error('Y · P'+p.mark)
 }
 const map=new Map(updated.map(p=>[p.mark,p]))
 const next=rows.map(p=>map.get(p.mark)||p)
 if(next.reduce((n,p)=>n+(p.cage?cage(p)?.n??Infinity:0),0)>5000)throw Error('Ø · 5000')
 return next
}

export function resizeBay(rows,id,a,left,right,width,jointRow){
 const group=rows.filter(p=>p.group===id),cols=group.filter(p=>!p[0])
 const marks=new Set(group.map(p=>p.mark)),axes=[...new Set(cols.map(p=>p[a]))].sort((x,y)=>x-y)
 const first=axes.indexOf(left),delta=width-(right-left),mid=(right+left)/2
 const bottom=Math.min(...cols.map(p=>p[2])),eps=1e-7
 if(!id||![1,3].includes(a)||first<0||axes[first+1]!==right||!Number.isFinite(width)||width<=0||
 rows.some(p=>p.host&&marks.has(p.host)!==(p.group===id))||
 group.some(p=>p.pitch||p.angle||p.miter||p.windowCut||p.holes?.length||p.role||p[0]>=4&&(p[0]!==7||!p.host)))throw Error('G · XYZ / EP')
 const moved=group.map(p=>{
 const q=Object.assign(p.slice(),p)
 if(p[0]>=4)return q
 const span=p[a+3],x=p[a]
 if(p[0]===3&&p[2]>=bottom){
 if(x-span/2>axes[0]+eps||x+span/2<axes.at(-1)-eps)throw Error('G · P'+p.mark)
 q[a]+=delta/2;q[a+3]+=delta
 }else if(p[0]===(a===1?1:2)){
 const i=axes.findIndex((v,i)=>Math.abs((v+axes[i+1])/2-x)<eps)
 if(i<0||span>axes[i+1]-axes[i]+eps)throw Error('L · P'+p.mark)
 if(i===first){q[a]+=delta/2;q[a+3]+=delta}
 if(i>first)q[a]+=delta
 }else{
 if(!axes.includes(x)||width<=span)throw Error('W · P'+p.mark)
 if(x>=right)q[a]+=delta
 }
 if(q[a+3]<=0||Math.abs(q[a])>500||q.cage&&!cage(q))throw Error('L · P'+p.mark)
 if(q[a]!==x||q[a+3]!==span)q.stage=0
 return q
 })
 const updated=follow(moved,jointRow),map=new Map(updated.map(p=>[p.mark,p]))
 for(const p of updated)if(p[0]===7){
 if(!p.host||!p[8][3])throw Error('EP · P'+p.mark)
 if(map.get(p.host).stage===0)p.stage=0
 }
 const next=rows.map(p=>map.get(p.mark)||p)
 if(!matBudget(next)||next.reduce((n,p)=>n+(p.cage?cage(p)?.n??Infinity:0),0)>5000)throw Error('Ø · 5000 / 50000')
 return next
}
