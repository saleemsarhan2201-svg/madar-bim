import {jointCoords} from './links.js'
export function linkedData(doc){
 const {parts,metadata,angles,holes}=doc
 if(doc.version!==2||!Array.isArray(parts)||!parts.length||parts.length>300000||![metadata,angles,holes].every(a=>Array.isArray(a)&&a.length===parts.length))throw Error('MADAR v2 · 1–300000')
 const byId=new Map(),roots=new Int32Array(parts.length)
 const lines=['mark,type,x_m,y_m,z_m,w_m,h_m,d_m,stage,drawing,change,angle_deg,pitch_deg']
 parts.forEach((p,i)=>{
 const m=metadata[i],id=m?.mark
 if(!Number.isSafeInteger(id)||id<=0||byId.has(id)||!Array.isArray(p)||p.length<7||!p.slice(0,7).every(Number.isFinite)||!Number.isInteger(p[0])||p[0]<0||p[0]>9||!Number.isFinite(angles[i])||!Number.isFinite(m.pitch??0)||!Number.isInteger(m.stage??0)||!Array.isArray(holes[i]))throw Error('P'+id)
 if(p[0]>=4&&(!Array.isArray(p[8])||p[8].length<3||!p[8].slice(0,3).every(Number.isFinite)))throw Error('P'+id+' XYZ')
 byId.set(id,i)
 lines.push(['P'+id,...p.slice(0,7),m.stage??0,'-','same',angles[i],m.pitch??0].join(','))
 })
 metadata.forEach((m,i)=>{
 const j=m.host?byId.get(m.host):i
 if(m.host&&(j===undefined||parts[j][0]>2||parts[i][0]<4))throw Error('P'+m.mark+' · host')
 roots[i]=j
 })
 return {doc,roots,csv:lines.join('\n')}
}
export function expand(m,rows){
 const groups=new Set()
 for(const i of rows)groups.add(m.linked.roots[i])
 const out=[]
 for(let i=0;i<m.n;i++)if(groups.has(m.linked.roots[i]))out.push(i)
 return out
}
export function linkedJSON(m){
 const {doc}=m.linked
 const metadata=doc.metadata.slice(),angles=doc.angles.slice()
 let count=0
 const parts=doc.parts.map((p,i)=>{
 if(m.changes[i]!=='modified')return p
 const q=p.slice(),j=i*6
 if(p[0]>=4)q[8]=p[8].slice()
 for(let k=0;k<3;k++){
 const delta=m.data[j+k]-p[k+1]
 q[k+1]=m.data[j+k]
 if(p[0]>=4)q[8][k]=m.realigned?.[i]?q[k+1]+(k===1?p[5]/2:0):p[8][k]+delta
 }
 for(let k=0;k<3;k++)q[4+k]=m.data[j+3+k]
 angles[i]=m.angles[i*2]
 metadata[i]={...(m.attributes?.[i]??metadata[i]),stage:m.stages[i],pitch:m.angles[2*i+1]}
 count++
 return q
 })
 const text=JSON.stringify({...doc,parts,metadata,angles})
 if(new Blob([text]).size>192000000)throw Error('192 MB')
 return {text,count}
}

// Rebuild detail centers from the updated host, independent of row order.
export function placeDetails(m,rows,data,angles){
 const {roots,doc}=m.linked
 for(const i of rows){
 const root=roots[i]
 if(root===i)continue
 const p=doc.parts[i],meta=doc.metadata[i],k=p[0],j=i*6
 if(k<4||k>7||![-1,1].includes(meta.end)||p[8].length!==15)throw Error(m.marks[i]+' · end')
 const a=p[8].slice()
 const host=Object.assign([m.types[root],...data.subarray(6*root,6*root+6)],{angle:angles[2*root],pitch:angles[2*root+1]})
 jointCoords(k,a,host,meta.end)
 if(a[14]!==p[8][14]||!a.slice(0,3).every(v=>Number.isFinite(v)&&Math.abs(v)<=1e6))throw Error(m.marks[i]+' · axis')
 data[j]=a[0];data[j+1]=a[1]-data[j+4]/2;data[j+2]=a[2]
 angles[2*i]=host.angle;angles[2*i+1]=host.pitch
 }
}

// Compare the displayed and serialized centers against the current host in metres.
export function inspectLinks(m,tolerance=0.1){
 if(!Number.isFinite(tolerance)||tolerance<0)throw Error('mm')
 const {doc,roots}=m.linked,lines=['Part,Host,End,Changed,Status,Center_error_mm,Stored_error_mm,Movement_mm,Limit_mm,Action,Manual_reasons']
 const flagged=[],featured=[],eligible=[],manual=[],groups=new Map()
 let checked=0,changed=0,excluded=0
 const fmt=v=>Number.isFinite(v)?+v.toFixed(7):''
 const angleDiff=(x,y)=>Math.abs(((x-y)%360+540)%360-180)
 for(let i=0;i<m.n;i++){
 const k=m.types[i],r=roots[i]
 if(k<4)continue
 const p=doc.parts[i],meta=doc.metadata[i],j=i*6,issues=[]
 const reasons=[]
 if(meta.windowCut)reasons.push('CUT')
 if(doc.holes[i].length)reasons.push('HOLES')
 if(i!==r&&doc.metadata[r].miter)reasons.push('MITER')
 const move=1000*Math.hypot(m.data[j]-p[1],m.data[j+1]-p[2],m.data[j+2]-p[3])
 const edited=m.changes[i]==='modified'
 if(edited)changed++
 let error,stored
 const end=[1,-1].includes(meta.end)?meta.end:''
 if(i===r||k>7){
 excluded++
 issues.push(i===r?'UNLINKED':'UNSUPPORTED')
 }else if(!end||p[8].length!==15||!p[8].every(Number.isFinite)){
 issues.push('INVALID_DETAIL')
 }else{
 checked++
 const host=Object.assign([m.types[r],...m.data.subarray(6*r,6*r+6)],{angle:m.angles[2*r],pitch:m.angles[2*r+1]})
 const a=p[8].slice()
 jointCoords(k,a,host,end)
 error=1000*Math.hypot(a[0]-m.data[j],a[1]-m.data[j+1]-m.data[j+4]/2,a[2]-m.data[j+2])
 stored=1000*Math.hypot(...[0,1,2].map(d=>a[d]-(m.realigned?.[i]?m.data[j+d]+(d===1?m.data[j+4]/2:0):p[8][d]+(m.data[j+d]-p[1+d]))))
 if(!Number.isFinite(error)||!Number.isFinite(stored)||Math.max(error,stored)>tolerance+1e-9)issues.push('CENTER')
 if(a[14]!==p[8][14])issues.push('AXIS')
 if(angleDiff(host.angle,m.angles[i*2])>1e-7||Math.abs(host.pitch-m.angles[i*2+1])>1e-7)issues.push('ROTATION')
 if(!Number.isFinite(error)||!Number.isFinite(stored)||!a.slice(0,3).every(v=>Math.abs(v)<=1e6)||Math.abs(host.pitch)>90||a[k===6?13:k===5?11:5]<=0)reasons.push('GEOMETRY')
 }
 for(const code of issues)if(!['CENTER','ROTATION'].includes(code))reasons.push(code)
 if(reasons.length){
 manual.push(i)
 for(const code of reasons){
 if(!groups.has(code))groups.set(code,[])
 groups.get(code).push(i)
 }
 }else if(issues.length)eligible.push(i)
 if(issues.length){
 flagged.push(i)
 if(featured.length<12)featured.push(m.marks[i]+' · '+issues.join('/'))
 }
 lines.push([m.marks[i],r===i?'':m.marks[r],end,+edited,issues.join('|')||'MATCH',fmt(error),fmt(stored),fmt(move),tolerance,reasons.length?'MANUAL':issues.length?'ALIGN':'NONE',reasons.join('|')].join(','))
 }
 return {checked,changed,excluded,flagged,featured,eligible,manual,groups,csv:lines.join('\r\n')}
}

export function alignmentPlan(m,report){
 const ids=report.eligible
 if(!ids.length)throw Error('0')
 const next={...m,data:m.data.slice(),angles:m.angles.slice(),stages:m.stages.slice(),changes:m.changes.slice(),realigned:m.realigned?.slice()||new Uint8Array(m.n)}
 placeDetails(m,ids,next.data,next.angles)
 const rows=['Part,Host,DX_mm,DY_mm,DZ_mm,Yaw_before_deg,Yaw_after_deg,Pitch_before_deg,Pitch_after_deg,Stage_before,Stage_after']
 for(const i of ids){
 const j=i*6
 next.realigned[i]=1;next.stages[i]=0;next.changes[i]='modified'
 const shift=[0,1,2].map(d=>+((next.data[j+d]-m.data[j+d])*1000).toFixed(6))
 rows.push([m.marks[i],m.marks[m.linked.roots[i]],...shift,m.angles[2*i],next.angles[2*i],m.angles[2*i+1],next.angles[2*i+1],m.stages[i],0].join(','))
 }
 return {next,count:ids.length,csv:rows.join('\r\n'),sample:rows.slice(0,7).join('\n')}
}
