import {clearances,contours,polygonChecks} from './clearances.js'
import {fixtures} from './fabrication.js'
import {reviewFile,comparePlate} from './fileReview.js'
export function gate(rows,edge,gap){
 if(![edge,gap].every(n=>Number.isFinite(n)&&n>=0))throw Error()
 const result=[]
 for(const p of rows){
 if(![4,7].includes(p[0]))continue
 const [w,h,d]=p[8].slice(3,6),key='P'+p.mark
 const holes=[...fixtures(p),...(p.holes||[])].map(([x,y,r])=>[x+w/2,y+h/2,r])
 const cuts=contours(p.windowCut),flags=[]
 clearances(w,h,holes,edge,gap).forEach((r,i)=>{
 if(r.a)flags.push(['H'+(i+1),r.side,r.edge,edge])
 if(r.b)flags.push(['H'+(i+1),r.nearest,r.gap,gap])
 })
 for(const r of polygonChecks(w,h,holes,cuts,edge,gap))flags.push([typeof r.i==='number'?'H'+(r.i+1):r.i,r.j||'EDGE',r.actual,r.limit])
 const item={w,h,d,key,holes,p,parts:[p]}
 let state=flags.length?'CLEARANCE':cuts.length?'CUT_UNSUPPORTED':!p.grade?'GRADE_MISSING':'REVIEW'
 let text=''
 if(state==='REVIEW'){
 const file=reviewFile(item)
 if(comparePlate(item,file.text,edge,gap).length)state='ROUNDTRIP_FAILED'
 else text=file.text
 }
 result.push({item,state,flags,text})
 }
 return result
}
export function gateFiles(results,edge,gap){
 const lines=['Mark,State,EdgeLimit_mm,GapLimit_mm,Feature,Neighbor,Actual_mm,Limit_mm'],files=[]
 for(const {item,state,flags,text} of results){
 for(const [a,b,v,l] of flags.length?flags:[[]])lines.push([item.key,state,edge,gap,a,b,v?.toFixed(5),l].join(','))
 if(text)files.push(['review/'+item.key+'.nc1.txt',text])
 }
 return [['clearances.csv',lines.join('\r\n')],...files]
}
