// Review notes are local observations. Bind each one to both sides of the link.
function snapshot(m,i,limit){
 const {doc,roots}=m.linked
 return JSON.stringify([limit,...[i,roots[i]].map(j=>{
 const p=doc.parts[j],a=doc.metadata[j],k=j*6
 const detail=p[8]?.slice?.()??null
 if(Array.isArray(detail)&&p[0]>=4&&m.changes[j]==='modified'){
 for(let d=0;d<3;d++)detail[d]=m.realigned?.[j]?m.data[k+d]+(d===1?p[5]/2:0):detail[d]+(m.data[k+d]-p[d+1])
 }
 return [a.mark,a.host,a.end,p[0],...m.data.subarray(k,k+6),p[7],detail,m.angles[j*2],m.angles[j*2+1],m.stages[j],a.miter,a.windowCut,doc.holes[j],a.grade,a.finish,a.endRule]
 })])
}
const states=['OPEN','REWORK','REVIEWED']
export function recordNote(m,i,limit,state,name,note){
 name=name.trim();note=note.trim()
 if(!states.includes(state)||!name||!note||name.length>80||note.length>600||!Number.isFinite(limit)||limit<0)throw Error('Input')
 const doc=m.linked.doc
 if(doc.linkReviewLog===undefined)doc.linkReviewLog=[]
 if(!Array.isArray(doc.linkReviewLog)||doc.linkReviewLog.length>=50000)throw Error('Log')
 doc.linkReviewLog.push({mark:m.marks[i],state,name,note,limit,at:new Date().toISOString(),snapshot:snapshot(m,i,limit)})
}
export function noteIndex(m){
 const result=new Map(),log=m.linked.doc.linkReviewLog
 if(Array.isArray(log))for(const item of log){
 if(!item||!states.includes(item.state)||!['mark','note','name','at','snapshot'].every(k=>typeof item[k]==='string'))continue
 result.set(item.mark,item)
 }
 return result
}
export function noteStatus(m,i,limit,index){
 const entry=index.get(m.marks[i])
 return !entry?'OPEN':entry.snapshot===snapshot(m,i,limit)?entry.state:'STALE'
}
function quote(v){
 const s=String(v??'')
 return '"'+(/^\s*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'
}
export function notesCSV(m,ids,limit,index){
 const header='Part,Host,State,Reviewer,Note,TimeUTC,Reviewed_limit_mm,Current_limit_mm'
 const rows=[header]
 for(const i of ids){
 const mark=m.marks[i],e=index.get(mark),r=m.linked.roots[i]
 rows.push([mark,i===r?'':m.marks[r],noteStatus(m,i,limit,index),e?.name,e?.note,e?.at,e?.limit,limit].map(quote).join(','))
 }
 return rows.join('\r\n')
}
