import {factor} from './space.js'
export function modes(A){
 const n=A.length,U=A.map((r,i)=>r.map((_,j)=>+(i===j)))
 const tol=Math.max(...A.map((r,i)=>r[i]))*1e-13
 for(let sweep=0;sweep<80;sweep++){
  let done=true
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++){
   const b=A[i][j]
   if(Math.abs(b)<=tol)continue
   done=false
   const phi=.5*Math.atan2(2*b,A[j][j]-A[i][i]),s=Math.sin(phi),c=Math.cos(phi)
   const a=A[i][i],d=A[j][j]
   A[i][i]=a*c*c+d*s*s-2*b*c*s
   A[j][j]=a*s*s+d*c*c+2*b*c*s
   A[i][j]=A[j][i]=0
   for(let k=0;k<n;k++){
    if(k!==i&&k!==j){
     const x=A[k][i],y=A[k][j]
     A[k][i]=A[i][k]=c*x-s*y;A[k][j]=A[j][k]=s*x+c*y
    }
    const x=U[k][i],y=U[k][j]
    U[k][i]=c*x-s*y;U[k][j]=s*x+c*y
   }
  }
  if(done)return A.map((row,i)=>{
   if(!(row[i]>tol))throw Error('Mass / stiffness')
   return {T:2*Math.PI*Math.sqrt(row[i]),v:U.map(r=>r[i])}
  }).sort((a,b)=>b.T-a.T)
 }
 throw Error('Eigenvalues')
}
export function parseSpectrum(text){
 const points=text.trim().split(/\r?\n/).map(s=>s.trim().split(/[,;\s]+/).map(v=>v===""?NaN:Number(v)))
 if(points.length<2||points.length>500||points.some((r,i)=>r.length!==2||!r.every(v=>Number.isFinite(v)&&v>=0)||i&&r[0]<=points[i-1][0]))throw Error('T ↑ · Sa ≥ 0')
 return points
}
// Static condensation onto mean X,Z floor translations. No torsional inertia.
export function spectrum(m,E,nu,weights,axis,curve,damping){
 const n=weights.length
 if(n>32||n!==m.floors.length||weights.some(w=>!(w>0)))throw Error('W > 0 · ≤32')
 const solve=factor(m,E,nu),g=9.80665
 const dofs=m.floors.flatMap(([,ids],i)=>[0,2].map(dir=>({ids,dir,mass:Math.sqrt(weights[i]/g)})))
 const mean=(u,{ids,dir})=>ids.reduce((s,id)=>s+u[6*id+dir],0)/ids.length
 const A=dofs.map(({ids,dir,mass})=>{
  const f=m.nodes.map(()=>[0,0,0])
  for(const id of ids)f[id][dir]=mass/ids.length
  const {u}=solve(f,true)
  return dofs.map(d=>mean(u,d)*d.mass)
 })
 const mass=weights.reduce((s,w)=>s+w,0)/g
 const list=modes(A).map(({T,v})=>{
  const j=curve.findIndex(([x])=>x>=T)
  if(j<1&&curve[0][0]!==T)throw Error('T = '+T.toPrecision(6)+' s ∉ Sa')
  const [x,y]=curve[j], [a,b]=curve[Math.max(0,j-1)]
  const sa=j===0?y:b+(T-a)*(y-b)/(x-a)
  const gamma=v.reduce((s,t,i)=>s+(dofs[i].dir===axis?t*dofs[i].mass:0),0)
  const u=v.map((t,i)=>t*gamma*sa*g*(T/(2*Math.PI))**2/dofs[i].mass)
  return {T,sa,u,percent:100*gamma**2/mass,V:gamma**2*sa*g}
 })
 const rho=list.map(a=>list.map(b=>{
  const r=a.T/b.T,z=damping**2
  return 8*z*(1+r)*r**1.5/((1-r*r)**2+4*z*r*(1+r)**2)
 }))
 function cqc(fn){
  const v=list.map(fn)
  return Math.sqrt(Math.max(0,v.reduce((s,x,i)=>s+x*v.reduce((a,y,j)=>a+y*rho[i][j],0),0)))
 }
 const levels=m.floors.map(([h],i)=>{
  const d=i*2+axis/2
  return [h,weights[i],1000*cqc(r=>r.u[d]),100*cqc(r=>r.u[d]-(i?r.u[d-2]:0))/(h-(i?m.floors[i-1][0]:0))]
 })
 return {list,levels,base:cqc(r=>r.V)}
}
