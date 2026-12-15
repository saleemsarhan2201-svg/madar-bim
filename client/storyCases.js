// Original frame nodes only. Reject ambiguous pairs at rounded plan coordinates.
export function storyCases({nodes,fixed,floors}){
 function index(ids){
 const map=new Map()
 for(const i of ids){
 const v=nodes[i],key=Math.round(v.x*1e6)+','+Math.round(v.z*1e6)
 map.set(key,map.has(key)?null:i)
 }
 return map
 }
 let base=0,lower=fixed,prev=index(fixed)
 const levels=floors.map(([h,ids])=>{
 if(!(h>base)||!ids.length||!lower.length)throw Error('Level')
 const next=index(ids),pairs=[]
 for(const [key,i] of next){
 const j=prev.get(key)
 if(i!=null&&j!=null)pairs.push([j,i])
 }
 const level={base,h,lower,ids,pairs}
 prev=next;lower=ids;base=h
 return level
 })
 const rows=[],peaks=[new Map(),new Map()]
 function collect(name,u){
 const avg=(ids,d)=>ids.reduce((sum,i)=>sum+u[6*i+d],0)/ids.length
 for(const [k,{base,h,lower,ids,pairs}] of levels.entries()){
 for(const d of [0,2]){
 const axis=d?'Z':'X',key=k+'/'+axis
 const mean=1000*(avg(ids,d)-avg(lower,d))
 let value=null,from=null,to=null
 for(const [j,i] of pairs){
 const delta=1000*(u[6*i+d]-u[6*j+d])
 if(!Number.isFinite(delta))throw Error('Displacement')
 if(value===null||Math.abs(delta)>Math.abs(value)){value=delta;from=j+1;to=i+1}
 }
 const ratio=x=>Math.abs(x)/(10*(h-base))
 if(!Number.isFinite(ratio(mean)))throw Error('Drift')
 const row=[name,k+1,base,h,axis,mean,ratio(mean),pairs.length,lower.length-pairs.length,ids.length-pairs.length,from,to,value,value===null?null:ratio(value)]
 rows.push(row)
 peaks.forEach((map,i)=>{
 const col=i?13:6
 if(row[col]!=null&&(!map.has(key)||row[col]>map.get(key)[col]))map.set(key,row)
 })
 }
 }
 }
 return {collect,rows,peaks}
}
export const storyHeader=['Case','Level','From m','To m','Axis','Mean delta mm','Mean %','Pairs','Unmatched below','Unmatched above','Lower node','Upper node','Pair delta mm','Pair %']
export function storyView(report,mode,axis,limit,load){
 const col=mode?13:6
 const data=(load?report.rows.filter(r=>r[0]===load):[...report.peaks[mode].values()]).filter(r=>(!axis||r[4]===axis)&&r[col]!=null)
 const worst=data.reduce((a,r)=>!a||a[col]<r[col]?r:a,null)
 const over=new Set(data.filter(r=>limit!==null&&r[col]>limit).map(r=>r[1]))
 return {data,worst,over,col}
}
export function storyUI({report,out,el,btn,t,line,pick,table,fmt,csv}){
 const root=el('details',out)
 el('summary',root,t('انجراف الطوابق حسب التركيبة','Storey drift by combination','סחיפת קומות לפי צירוף')).style='padding:12px;cursor:pointer;font-weight:bold'
 el('p',root,t('المتوسط هو فرق متوسطات إزاحة عقد الإطار الأصلية بين مستويين متتاليين. المقارنة الرأسية تتطلب تطابق X وZ بعد التقريب إلى 6 منازل بالمتر. النسبة المطلقة محسوبة على ارتفاع الطابق. الحد للمراجعة فقط.','Mean is the difference of mean original frame node displacements at adjacent levels. Pairs require unique X,Z coordinates rounded to six decimals in metres. Absolute ratios use storey height. Review threshold only.','הפרש ממוצעי ההעתקים בצומתי המסגרת במפלסים סמוכים. צמדים לפי X,Z ייחודיים בשש ספרות במטרים. יחס מוחלט לפי גובה קומה. סף לבדיקה בלבד.'))
 const tools=line(root),mode=pick(tools,[t('متوسط العقد','Node means','ממוצע צמתים'),t('أكبر فرق بين عقدتين على خط رأسي','Peak aligned pair','צמד אנכי מרבי')])
 const axis=pick(tools,['X + Z','X','Z']),cases=[...new Set(report.rows.map(r=>r[0]))],load=pick(tools,[t('الحالات الحاكمة','Envelope','מעטפת'),...cases])
 const label=el('label',tools,t('حد المراجعة %','Review threshold %','סף לבדיקה %')),limit=el('input',label)
 limit.type='number';limit.min=0;limit.step='any';limit.style.width='90px'
 const summary=el('p',root),coverage=el('p',root),plot=el('div',root),view=el('div',root)
 plot.style='max-height:270px;overflow:auto;direction:ltr;background:white;border-radius:10px'
 let exportRows=[]
 const save=btn(root,t('تصدير الاختيار CSV','Selection CSV','ייצוא בחירה CSV'),()=>csv(exportRows))
 const title=el('p',out,'','result');out.insertBefore(title,root)
 const missing=report.rows.filter(r=>r[0]===cases[0]&&r[4]==='X'&&!r[7]).length
 function update(){
 const metric=mode.selectedIndex,L=limit.value===''?null:limit.valueAsNumber
 const {data,worst,over,col}=storyView(report,metric,['','X','Z'][axis.selectedIndex],L,cases[load.selectedIndex-1])
 plot.replaceChildren();view.replaceChildren();save.disabled=!worst||!limit.checkValidity()
 coverage.textContent=t('مستويات دون أزواج متطابقة','Levels without aligned pairs','מפלסים ללא צמדים')+' · '+missing+' / '+report.peaks[0].size/2
 title.textContent=t('انجراف','Drift','סחיפה')+' · '+mode.selectedOptions[0].text+' · '+(worst?[worst[0],'L'+worst[1],worst[4],fmt(worst[col])+'%'].join(' · '):'—')
 summary.textContent=!limit.checkValidity()?t('راجع الحد','Invalid limit','סף שגוי'):L===null||!worst?'':t('مستويات تتجاوز الحد','Levels over threshold','מפלסים מעל הסף')+' · '+over.size
 summary.className=over.size?'warn':''
 if(save.disabled)return
 exportRows=[[...storyHeader,'Metric','Limit %','Flag'],...data.map(r=>[...r.map(x=>x??''),metric?'PAIR':'MEAN',L??'',L===null?'':r[col]>L?'OVER':'WITHIN'])]
 const max=worst[col]||1
 const sorted=data.slice().sort((a,b)=>b[col]-a[col])
 for(const r of sorted.slice(0,100)){
 const bar=el('div',plot)
 bar.style='padding:7px;margin:4px;color:#12364c;border-inline-start:4px solid '+(L!==null&&r[col]>L?'#b53620':'#126967')+';background:linear-gradient(90deg,'+(r[4]==='X'?'#bde9ee':'#e3dcfa')+' '+100*r[col]/max+'%,transparent 0)'
 bar.textContent='L'+r[1]+' · '+r[4]+' · '+r[0]+' · '+fmt(r[col])+'% · '+fmt(r[metric?12:5])+' mm'+(metric?' · #'+r[10]+' → #'+r[11]:'')
 }
 if(data.length>100)el('p',plot,'100 / '+data.length+' · CSV')
 view.append(table(storyHeader,sorted.slice(0,100).map(r=>r.map(v=>v===null?'—':fmt(v)))))
 }
 mode.onchange=axis.onchange=load.onchange=limit.oninput=update
 update()
}
