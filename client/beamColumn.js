// AISC 360-16 H1.1, restricted here to doubly symmetric sections.
// Capacities are available strengths on the same basis as the demands.
export function h1(n,my,mz,pc,mcy,mcz){
 if(![n,my,mz,pc,mcy,mcz].every(Number.isFinite)||n<0||Math.min(pc,mcy,mcz)<=0)throw Error('Pr ≥ 0 · Pc, Mcy, Mcz > 0')
 const p=n/pc,y=Math.abs(my)/mcy,z=Math.abs(mz)/mcz
 const a=p>=.2
 const ratio=a?p+(8/9)*(y+z):p/2+y+z
 if(!Number.isFinite(ratio))throw Error('H1 range')
 return {p,y,z,ratio,branch:a?'H1-1a':'H1-1b',status:ratio>1?'OVER':'REVIEW'}
}
export const h1Header=['P','Basis','Case','Node','Segment','End','Pr kN','My kNm','Mz kNm','Pc kN','Mcy kNm','Mcz kNm','Pr/Pc','|My|/Mcy','|Mz|/Mcz','Branch','Ratio','Partial only']
export function checkSet(text,bars,basis){
 if(!['LRFD','ASD'].includes(basis))throw Error('LRFD / ASD')
 const byId=new Map(bars.map(b=>[b.p.mark,b.p])),records=new Map()
 for(const line of text.trim().split(/\r?\n/)){
 if(!line.trim())continue
 const [label,...words]=line.trim().split(/[\s,،;]+/)
 const id=Number(label.slice(1)),p=byId.get(id),caps=words.map(Number)
 if(!/^P[1-9]\d*$/i.test(label)||records.has(id)||!p||p.cage||p.miter||p.holes?.length||!(p[7]||/^S[0-9]/.test(p.grade||''))||String(p[7]||'').startsWith('UPN')||caps.length!==3||!caps.every(v=>Number.isFinite(v)&&v>0))throw Error('H1 · '+label+' · P, Pc, Mcy, Mcz')
 records.set(id,{caps,checked:0,tension:0,torsion:0,worst:null,byCase:new Map()})
 }
 function collect(name,grid,r){
 if(!records.size)return
 grid.bars.forEach(({p,i,j,segment},index)=>{
 const item=records.get(p.mark)
 if(!item)return
 const f=r.forces[index]
 for(const offset of [0,6]){
 const n=offset?-f[6]:f[0],my=f[offset+4],mz=f[offset+5],tor=f[offset+3]
 if(![n,my,mz,tor].every(Number.isFinite))throw Error('H1 · P'+p.mark)
 if(n<0){item.tension++;continue}
 if(Math.abs(tor)>1e-8){item.torsion++;continue}
 const h=h1(n,my,mz,...item.caps)
 item.checked++
 if(!item.byCase.has(name)||item.byCase.get(name)[16]<h.ratio){
 const row=['P'+p.mark,basis,name,(offset?j:i)+1,segment||1,offset?'j':'i',n,my,mz,...item.caps,h.p,h.y,h.z,h.branch,h.ratio,h.status]
 item.byCase.set(name,row)
 if(!item.worst||item.worst[16]<h.ratio)item.worst=row
 }
 }
 })
 }
 function finish(){
 const governing=[],coverage=[],cases=[]
 for(const [id,item] of records){
 if(item.worst)governing.push(item.worst)
 coverage.push(['P'+id,basis,...item.caps,item.checked,item.tension,item.torsion,!item.checked?'NOT CHECKED':item.tension||item.torsion?'INCOMPLETE':'PARTIAL H1'])
 cases.push(...item.byCase.values())
 }
 governing.sort((a,b)=>b[16]-a[16])
 return {governing,coverage,cases,omitted:bars.filter(b=>!records.has(b.p.mark)).map(b=>['P'+b.p.mark,'NO H1 INPUT'])}
 }
 return {collect,finish,size:records.size}
}
export function scopeH1(t){
 return t('ضغط وانحناء حول المحورين المحليين y وz لمقاطع فولاذية مزدوجة التماثل فقط. أدخل المقاومات المتاحة من الفصلين E وF بالأساس نفسه للأحمال. يلزم التحقق المستقل من الفصل C والمحاور والتماثل. لا يشمل الشد أو الالتواء أو فحص جميع المقاطع الداخلية.','Compression and bending about local y and z for doubly symmetric steel only. Supply available strengths from Chapters E and F on the load basis used. Independently verify Chapter C, axes and symmetry. Excludes tension, torsion and checks along the full span.','לחיצה וכפיפה בצירים המקומיים y ו-z בחתכי פלדה דו־סימטריים בלבד. הזינו תסבולות זמינות מפרקים E ו-F באותה שיטת העמסה. בדקו בנפרד פרק C, צירים וסימטריה. ללא מתיחה, פיתול או בדיקה לאורך כל המוט.')
}
export function h1Form({el,btn,t,parent,bars}){
 const panel=el('details',parent)
 el('summary',panel,'AISC 360-16 H1.1 · '+t('ضغط وعزوم','Compression and bending','לחיצה וכפיפה'))
 el('p',panel,scopeH1(t),'warn')
 const basis=el('select',panel)
 for(const name of ['—','LRFD','ASD'])basis.add(new Option(name,name))
 el('p',panel,'P, Pc kN, Mcy kNm, Mcz kNm').dir='ltr'
 const text=el('textarea',panel);text.dir='ltr';text.rows=4;text.style='width:100%;box-sizing:border-box'
 text.placeholder='P1, …, …, …'
 el('p',panel,t('اختياري. سطر لكل عنصر، ثم اضغط تحليل التراكيب. القيم المدخلة ثابتة لجميع الحالات والأجزاء.','Optional. One row per member, then Solve combinations. Inputs apply to all cases and segments.','רשות. שורה לכל מוט ואז ניתוח צירופים. הקלט קבוע לכל המצבים והמקטעים.'))
 return ()=>text.value.trim()?checkSet(text.value,bars,basis.value):null
}
