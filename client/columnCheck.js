// AISC 360-16 E1, E3. SI: MPa, mm, mm², kN. Flexural buckling only.
export function columnCheck(method,values){
 if(![4,5].includes(method)||values.length!==7||!values.every(x=>Number.isFinite(x)&&x>0))throw Error('E3')
 const [fy,ag,ry,rz,ly,lz,force]=values
 const axes=[ry,rz].map((r,i)=>{
 const slenderness=(i?lz:ly)/r,fe=Math.PI**2*200000/slenderness**2
 const q=fy/fe,critical=q<=2.25?fy*.658**q:.877*fe
 const nominal=critical*ag/1000,capacity=method===4?.9*nominal:nominal/1.67
 if(![slenderness,fe,critical,capacity].every(x=>Number.isFinite(x)&&x>0))throw Error('E3 range')
 return {axis:i?'z':'y',slenderness,fe,critical,capacity,branch:q<=2.25?'E3-2':'E3-3',reviewSlenderness:slenderness>200}
 })
 const [a,b]=axes.map(v=>v.capacity),limit=Math.min(a,b),ratio=force/limit
 if(!Number.isFinite(ratio)||ratio<=0)throw Error('E3 range')
 return {a,b,limit,ratio,axes,control:a===b?'y + z':a<b?'y':'z',unit:'kN',state:ratio>1?'OVER':'REVIEW'}
}
export function compressionSet(bars,results){
 const map=new Map()
 for(const {p,props} of bars){
 const peak=results.memberVectors.get(p.mark)?.[0]
 if(!peak||peak.values[0]>=0||p.cage||p.miter||p.holes?.length||!(p[7]||/^S[0-9]/.test(p.grade||'')))continue
 const [A,Iy,Iz]=props
 const data={1:A*1e6,2:Math.sqrt(Iy/A)*1000,3:Math.sqrt(Iz/A)*1000,6:-peak.values[0]}
 if(Object.values(data).every(x=>x>0&&Number.isFinite(x)))map.set(p.mark,{data,peak})
 }
 return map
}
export function batchColumns(method,members,text){
 const records=[],used=new Set()
 for(const line of text.trim().split(/\r?\n/)){
 const [key,...v]=line.trim().split(/[,،;\s]+/)
 if(!/^P[1-9]\d*$/i.test(key)||v.length!==3)throw Error('P, Fy, Ly, Lz')
 const id=+key.slice(1)
 if(!members.has(id)||used.has(id))throw Error('P'+id)
 const {data,peak}=members.get(id),[fy,ly,lz]=v.map(Number)
 const vals=[fy,data[1],data[2],data[3],ly,lz,data[6]],r=columnCheck(method,vals)
 records.push(['P'+id,peak.load,peak.node,peak.end,peak.segment,...vals,r.a,r.b,r.control,r.ratio,r.state,r.axes.some(x=>x.reviewSlenderness)?'Lc/r > 200':''])
 used.add(id)
 }
 return records.sort((a,b)=>b[15]-a[15])
}
export function batchUI({el,parent,btn,download,t,members,method}){
 const box=el('details',parent)
 el('summary',box,t('مراجعة مجموعة أعمدة','Batch column review','בדיקת עמודים בקבוצה'))
 el('p',box,t('أدخل سطرًا لكل عنصر بعد مراجعة صلاحية E3 وطريقة التحميل. يُعرض أول 50 صفًا ويشمل التصدير كل الصفوف المدخلة.','One line per member after verifying E3 scope and load basis. First 50 displayed. Export includes all entered rows.','שורה לכל מוט לאחר בדיקת תחולת E3 ושיטת העומס. עד 50 שורות בתצוגה. ייצוא כל הקלט.'))
 el('p',box,'P, Fy MPa, Lcy mm, Lcz mm')
 const area=el('textarea',box);area.dir='ltr';area.rows=4;area.style='width:100%'
 const msg=el('pre',box);msg.style='overflow:auto;max-height:240px;direction:ltr'
 let rows
 const reset=()=>{msg.textContent='';save.disabled=true}
 btn(box,t('قائمة العناصر','List members','רשימת מוטות'),()=>{
 if(area.value.trim())return
 area.value=[...members.keys()].map(id=>'P'+id+', , , ').join('\n');reset()
 })
 btn(box,t('فحص المجموعة','Check batch','בדיקת קבוצה'),()=>{
 reset()
 try{
 rows=batchColumns(method.selectedIndex,members,area.value)
 msg.textContent=rows.length+' / '+members.size+' · OVER '+rows.filter(r=>r[16]==='OVER').length+'\n'+rows.slice(0,50).map(r=>r[0]+' · '+r[1]+' · '+r[14]+' · η '+r[15].toPrecision(5)+' · '+r[16]+' '+r[17]).join('\n')
 save.disabled=false
 }catch(e){msg.textContent='⚠ '+e.message}
 })
 const save=btn(box,'↓ CSV',()=>download('csv',['Method,Mark,Case,Node,End,Segment,Fy_MPa,Ag_mm2,ry_mm,rz_mm,Lcy_mm,Lcz_mm,N_kN,Ry_kN,Rz_kN,Axis,Ratio,Partial_only,Note',...rows.map(r=>[method.selectedOptions[0].text,...r].join(','))].join('\r\n')))
 area.oninput=reset;reset()
 return box
}
