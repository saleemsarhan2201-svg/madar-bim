// Check analytical centerlines only. No snapping, splitting or stiffness changes.
export function junctions({nodes,bars}){
 const ends=nodes.map(()=>[])
 const bounds=bars.map(({i,j,p,L})=>{
  ends[i].push(p.mark);ends[j].push(p.mark)
  const a=nodes[i],b=nodes[j]
  return {a,b,i,j,p,L,lo:Math.min(a.x,b.x),hi:Math.max(a.x,b.x)}
 }).sort((a,b)=>a.lo-b.lo)
 const found=[],epsilon=1e-7
 for(let n=0;n<nodes.length;n++){
  const q=nodes[n]
  for(const {a,b,i,j,p,L,lo,hi} of bounds){
   if(lo>q.x+epsilon)break
   if(i===n||j===n||hi<q.x-epsilon||q.y<Math.min(a.y,b.y)-epsilon||q.y>Math.max(a.y,b.y)+epsilon||q.z<Math.min(a.z,b.z)-epsilon||q.z>Math.max(a.z,b.z)+epsilon)continue
   const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z
   const x=q.x-a.x,y=q.y-a.y,z=q.z-a.z
   const u=(x*dx+y*dy+z*dz)/(L*L)
   if(u*L<=epsilon||(1-u)*L<=epsilon)continue
   if(Math.hypot(x-u*dx,y-u*dy,z-u*dz)>epsilon)continue
   for(const mark of ends[n]){
    found.push(['junction','P'+mark,'P'+p.mark+' · '+(u*L*1000).toFixed(3)+' mm · #'+(n+1)])
    if(found.length>=5000)return found
   }
  }
 }
 return found
}

export function related(r,data){
 const parts=data.targets[data.index.get(r[1])]?.[1]||[]
 const marks=parts.map(p=>p.mark)
 if(['junction','duplicate'].includes(r[0]))marks.push(Number(r[2].split(' ')[0].slice(1)))
 return marks
}

const esc=x=>String(x??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
export function report({rows,ref,data,t,stages,states,labels,record,recheck,late,totals,fields,summary}){
 const lang=document.documentElement.lang
 const parts=new Map(rows.map(p=>[p.mark,p]))
 const links=new Map(),drawings=new Map()
 const anchor=(id,text)=>'<a href="#'+id+'">'+esc(text)+'</a>'
 const add=(map,k,v)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(v)}
 const section=(id,title,head,lines)=>'<section id="'+id+'"><h2>'+esc(title)+' · '+lines.length+'</h2><div><table><thead><tr>'+head.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+lines.join('')+'</tbody></table></div></section>'
 const row=(id,cells)=>'<tr id="'+id+'">'+cells.map(x=>'<td>'+x+'</td>').join('')+'</tr>'
 const partLink=n=>parts.has(n)?anchor('P'+n,'P'+n):'—'
 const titles=[t('المهام','Tasks','משימות'),t('العناصر','Parts','חלקים'),t('الرسومات','Drawings','שרטוטים'),t('الإنتاج','Production','ייצור'),t('التسليح','Rebar','זיון')]
 const tasks=data.issues.map((r,i)=>{
  const [,owner,state,due,note]=record(r),key='T'+(i+1)
  const ids=related(r,data)
  for(const id of ids)add(links,id,anchor(key,key))
  return row(key,[key,esc(r[1]),ids.map(partLink).join(' '),esc(labels[r[0]]),esc(r[2]),esc(owner),esc(states[state]),esc(due),late(r)?'OVERDUE':'',recheck(r)?'RECHECK':'',esc(note)])
 })
 const views=data.revisions.map(([d,status],i)=>{
  const key='D'+(i+1),ids=data.targets[data.index.get(d.target)]?.[1].map(p=>p.mark)||[]
  for(const n of ids)add(drawings,n,anchor(key,key))
  return row(key,[key,esc(d.target),ids.map(partLink).join(' '),esc(d.mode?'XYZ'[d.mode-1]+' = '+d.plane+' m':'3D'),'R'+d.rev,esc(d.when),esc(status)])
 })
 const members=rows.map(p=>row('P'+p.mark,['P'+p.mark,esc(ref.byMark.get(p.mark)),p.group?'A'+p.group:'—',esc(p[7]||p.role||'K'+p[0]),esc(p.grade),esc(p.finish),esc(p.slice(4,7).map(v=>+(v*1000).toFixed(3)).join(' × ')),esc(stages[p.stage||0]),(links.get(p.mark)||[]).join(' '),(drawings.get(p.mark)||[]).join(' ')]))
 const bbs=data.schedule.map(([s,id,...a],i)=>row('B'+i,[esc(stages[s]),partLink(+id.slice(1)),...a.map(esc)]))
 const sections=[
 section('s0',titles[0],['#','ID','P',t('البند','Finding','ממצא'),t('تفاصيل','Details','פרטים'),t('المسؤول','Owner','אחראי'),t('الحالة','State','מצב'),t('الموعد','Due','מועד'),'Due','Revision',t('ملاحظة','Note','הערה')],tasks),
 section('s1',titles[1],['P','F','A','Profile / K','Grade','Finish','W × H × D mm','Stage','T','D'],members),
 section('s2',titles[2],['#','ID','P','View','Rev','UTC','Status'],views),
 section('s3',titles[3],fields,totals.map((r,i)=>row('S'+i,r.map(esc)))),
 section('s4',titles[4],['Stage','P','Type','Ø mm','Qty','Each mm','≈ kg'],bbs)]
 return '<!doctype html><html lang="'+esc(lang)+'" dir="'+(lang==='en'?'ltr':'rtl')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>MADAR BIM</title><style>body{font:15px system-ui;color:#153548;background:#f4f7f9;margin:3%}h1{color:#075f5c}a{display:inline-block;padding:6px;color:#00685f;font-weight:600}div{overflow:auto}table{border-collapse:collapse;background:white;font-size:13px;width:100%}td,th{padding:8px;border:1px solid #d7e4e8;min-width:46px;overflow-wrap:anywhere}th{background:#113950;color:white}tr:target{background:#ffe5a9}section{margin:2rem 0}p{white-space:pre-wrap}@media print{@page{size:A4 landscape}div{overflow:visible}table{font-size:9px}td,th,a{min-width:0;padding:3px}tr{break-inside:avoid}th{color:black}}</style><h1>MADAR BIM · '+esc(t('تقرير التسليم','Handover report','דוח מסירה'))+'</h1><time>'+new Date().toISOString()+'</time><p>'+esc(t('كل المشروع · المهام المحفوظة · للمراجعة فقط. تقدير الأقفاص دون الخطافات والتراكب.','Whole model · saved tasks · review only. Cage estimates exclude hooks and laps.','כל הפרויקט · משימות שמורות · לבדיקה בלבד. אומדן כלובים ללא ווים וחפיפות.'))+'</p><nav>'+titles.map((v,i)=>anchor('s'+i,v)).join(' ')+'</nav><p>'+esc(summary)+'</p>'+sections.join('')+'</html>'
}
