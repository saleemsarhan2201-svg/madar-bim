import {capture} from './coincident.js'
import {distribute,grossCheck} from './space.js'
import {applyPressure} from './plateBending.js'

export function readCases(text){
 const lines=text.trim().split(/\r?\n/).filter(s=>s.trim())
 if(!lines.length||lines.length>24)throw Error('1–24')
 return lines.map((line,i)=>{
  const words=line.trim().split(/[\s,،]+/)
  if(words.length!==6||words.some(v=>!/^[-+]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v)||Math.abs(Number(v))>100))throw Error('C'+(i+1)+' · G Q Wx Wz Ex Ez')
  return words.map(Number)
 })
}
export function caseLoads(m,levels,V,k,weight,grid,q,factors){
 const [g,p,wx,wz,ex,ez]=factors
 const scaled=levels.map(([w,G,A,P])=>[w,g*G,A,P])
 const {loads,report}=distribute(m,scaled,ex||ez?V:0,k,0)
 m.floors.forEach(([,ids],i)=>{
  const [, , , , ,wind,eq]=report[i]
  for(const id of ids){
   loads[id][0]=(wx*wind+ex*eq)/ids.length
   loads[id][2]=(wz*wind+ez*eq)/ids.length
  }
 })
 for(const [,id,,fy] of weight)loads[id-1][1]+=g*fy
 while(loads.length<grid.nodes.length)loads.push([0,0,0])
 if(p*q)applyPressure(grid.panels,loads,p*q)
 if(!loads.some(r=>r.some(Boolean)))throw Error('Σ |F| = 0')
 return loads
}
export function envelope(fy,gamma,classified){
 const memberVectors=new Map(),supportVectors=new Map()
 const supports=new Map(),members=new Map(),nodes=new Map(),plates=new Map(),cases=[],ends=[],iterations=[]
 function best(obj,key,v,tag){
  if(!obj[key]||Math.abs(v)>Math.abs(obj[key][0]))obj[key]=[v,tag]
 }
 function collect(name,loads,grid,r){
  let peak=-1,node=0
  grid.nodes.forEach((_,i)=>{
   const [x,y,z]=r.u.slice(6*i,6*i+3).map(v=>v*1000)
   const d=Math.hypot(x,y,z)
   if(d>peak){peak=d;node=i+1}
   if(!nodes.has(i))nodes.set(i,{})
   const a=nodes.get(i)
   best(a,'d',d,name);best(a,'x',x,name);best(a,'y',y,name);best(a,'z',z,name)
  })
  for(const id of grid.fixed||[]){
   capture(supportVectors,id+1,r.reactions.slice(6*id,6*id+6),name,id+1)
   if(!supports.has(id))supports.set(id,{})
   for(let j=0;j<6;j++)best(supports.get(id),j,r.reactions[6*id+j],name)
  }
  const sums=[0,1,2].map(k=>loads.reduce((s,v)=>s+v[k],0))
  cases.push([name,...sums,node,peak,r.trace?.at(-1)[3]??'—'])
  for(const row of r.trace||[])iterations.push([name,...row])
  grid.bars.forEach((b,i)=>{
   const mark=b.p.mark,f=r.forces[i]
   if(!members.has(mark))members.set(mark,{})
   const a=members.get(mark)
   const steel=b.p[7]||/^S[0-9]/.test(b.p.grade||'')
   const ratios=classified&&steel&&fy>0&&gamma>0?grossCheck(b,f,fy,gamma):null
   for(let j=0;j<2;j++){
    const id=(j?b.j:b.i)+1,tag=name+' / '+id+' / '+(b.segment||1)
    const [N,Vy,Vz,T,My,Mz]=f.slice(6*j,6*j+6)
    const axial=j?N:-N
    capture(memberVectors,mark,[axial,Vy,Vz,T,My,Mz],name,id,b.segment||1,j?"j":"i",ratios?.[3+j])
    for(const [key,v] of Object.entries({N:axial,Vy,Vz,T,My,Mz}))best(a,key,v,tag)
    if(ratios)best(a,'eta',ratios[3+j],tag)
    if(steel&&fy>0&&gamma>0&&axial>0)best(a,'tension',axial*gamma/(b.props[0]*1000*fy),tag)
   }
  })
  grid.panels.forEach((panel,i)=>{
   if(!plates.has(panel.mark))plates.set(panel.mark,{})
   const a=plates.get(panel.mark)
   r.stresses[i].forEach((s,j)=>{
    const tag=name+' / '+(i+1)+' / '+(j+1)
    best(a,'vm',s[3],tag)
    const bend=r.bending[i]
    if(bend)for(const [k,key] of ['M11','M22','M12','Q1','Q2'].entries())best(a,key,bend[j][k],tag)
   })
  })
 }
 const row=(o,keys)=>keys.flatMap(k=>o[k]||['—','—'])
 function finish(){
  for(const [mark,a] of members){
   const ratio=Math.max(a.eta?.[0]??-1,a.tension?.[0]??-1)
   ends.push([mark,...row(a,['N','Vy','Vz','T','My','Mz','tension','eta']),ratio<0?'NOT CHECKED':ratio>1?'OVER':'REVIEW'])
  }
  return {memberVectors,supportVectors,cases,iterations,ends,supports:[...supports].map(([id,a])=>[id+1,...row(a,[0,1,2,3,4,5])]),nodes:[...nodes].map(([id,a])=>[id+1,...row(a,['d','x','y','z'])]),plates:[...plates].map(([id,a])=>[id,...row(a,['vm','M11','M22','M12','Q1','Q2'])])}
 }
 return {collect,finish}
}
