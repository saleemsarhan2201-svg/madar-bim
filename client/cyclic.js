import {element} from './space.js'
import {eigen} from './allModes.js'
const matrix=n=>Array.from({length:n},()=>new Float64Array(n))
const fail=()=>{throw Error('Cyclic symmetry / Y')}
function rotation(a){
 const c=Math.cos(a),s=Math.sin(a)
 return [[c,0,-s],[0,1,0],[s,0,c]]
}
// Check each orbit, including member end order, properties and local basis.
function partition(m,N){
 if(!Number.isInteger(N)||N<3||N>500||m.nodes.length%N||m.free.length)fail()
 const step=2*Math.PI/N,fixed=new Set(m.fixed)
 const cx=m.nodes.reduce((s,p)=>s+p.x,0)/m.nodes.length,cz=m.nodes.reduce((s,p)=>s+p.z,0)/m.nodes.length
 const ids=[],index=[],sector=[],R=Array.from({length:N},(_,s)=>rotation(s*step))
 for(const [i,p] of m.nodes.entries()){
  if(sector[i]!=null)continue
  const row=[]
  for(let s=0;s<N;s++){
   const [c,,a]=R[s][0],x=c*(p.x-cx)+a*(p.z-cz)+cx,z=-a*(p.x-cx)+c*(p.z-cz)+cz
   const j=m.nodes.findIndex(q=>Math.abs(q.x-x)<1e-7&&Math.abs(q.z-z)<1e-7&&Math.abs(q.y-p.y)<1e-8)
   if(j<0||sector[j]!=null||fixed.has(j)!==fixed.has(i))fail()
   sector[j]=s;index[j]=ids.length;row.push(j)
  }
  ids.push(row)
 }
 const records=new Map()
 for(const bar of m.bars){
  const {i,j,L,props,axes}=bar,s=sector[i],d=(sector[j]-s+N)%N
  const key=[index[i],index[j],d].join('/')
  const v=[L,...props,...axes.flatMap(q=>[R[s][0][0]*q.x+R[s][2][0]*q.z,q.y,R[s][0][2]*q.x+R[s][2][2]*q.z])]
  if(!records.has(key))records.set(key,{v,seen:new Set()})
  const rec=records.get(key)
  if(rec.seen.has(s)||v.some((a,k)=>Math.abs(a-rec.v[k])>1e-9*(k>=1&&k<=4?Math.abs(a):1+Math.abs(a))))fail()
  rec.seen.add(s)
 }
 for(const r of records.values())if(r.seen.size!==N)fail()
 const rows=ids.filter(row=>!fixed.has(row[0]))
 rows.forEach((row,i)=>row.forEach(j=>index[j]=i))
 return {rows,sector,index,R,step,fixed}
}
// Solve K^-1 at translational coordinates, eliminating massless rotations.
function flex(K,mass){
 const n=K.length
 for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
  let s=K[i][j]
  for(let k=0;k<j;k++)s-=K[i][k]*K[j][k]
  if(i===j&&!(s>1e-12*K[i][i]))throw Error('Singular')
  K[i][j]=i===j?Math.sqrt(s):s/K[j][j]
 }
 const out=matrix(n/2)
 for(let i=0;i<n/2;i++){
  const u=new Float64Array(n)
  u[6*Math.floor(i/3)+i%3]=mass[Math.floor(i/3)%mass.length]
  for(let j=0;j<n;j++){
   let x=u[j]
   for(let k=0;k<j;k++)x-=K[j][k]*u[k]
   u[j]=x/K[j][j]
  }
  for(let j=n-1;j>=0;j--){
   u[j]/=K[j][j]
   const x=u[j]
   for(let k=0;k<j;k++)u[k]-=K[j][k]*x
  }
  for(let j=0;j<=i;j++)out[i][j]=out[j][i]=u[6*Math.floor(j/3)+j%3]*mass[Math.floor(j/3)%mass.length]
 }
 return out
}
export function cyclic(m,E,nu,weights,axis,curve,damping,N,progress=()=>{}){
 const {rows,sector,index,R,step,fixed}=partition(m,N)
 const n=rows.length,g=9.80665
 if(weights.length!==m.floors.length||weights.some(w=>!(w>0)))throw Error('W > 0')
 const mass=[],total=weights.reduce((s,x)=>s+x,0)/g
 m.floors.forEach(([,group],l)=>group.forEach(j=>mass[index[j]]=Math.sqrt(weights[l]/g/group.length)))
 const terms=[]
 for(const bar of m.bars){
  const ends=[bar.i,bar.j]
  if(!ends.some(i=>!sector[i]&&!fixed.has(i)))continue
  const {global}=element(bar,E*1e6,nu)
  ends.forEach((i,a)=>{
   if(sector[i]||fixed.has(i))return
   ends.forEach((j,b)=>{
    if(fixed.has(j))return
    for(let l=0;l<6;l++)for(let r=0;r<6;r++){
     let x=0
     for(let k=0;k<3;k++)x+=global[6*a+l][6*b+r-r%3+k]*R[sector[j]][k][r%3]
     terms.push([6*index[i]+l,6*index[j]+r,sector[j]*step,x])
    }
   })
  })
 }
 const modes=[],active=[]
 for(let h=0;h<=Math.floor(N/2);h++){
  const dual=h!==0&&2*h!==N,size=6*n,K=matrix(size*(dual?2:1))
  for(const [a,b,theta,x] of terms){
   const c=x*Math.cos(h*theta),s=x*Math.sin(h*theta)
   K[a][b]+=c
   if(dual){K[a][b+size]+=s;K[a+size][b]-=s;K[a+size][b+size]+=c}
  }
  for(let a=0;a<K.length;a++)for(let b=0;b<a;b++)
   if(Math.abs(K[a][b]-K[b][a])>1e-8*Math.sqrt(K[a][a]*K[b][b]))fail()
  const eig=eigen(flex(K,mass))
  for(const {lambda,v} of eig){
   const T=2*Math.PI*Math.sqrt(lambda),k=curve.findIndex(([t])=>t>=T)
   if(k<0||!k&&curve[0][0]!==T)throw Error('T = '+T.toPrecision(6)+' s ∉ Sa')
   const [x,y]=curve[k],[a,b]=curve[Math.max(0,k-1)]
   const sa=k?b+(T-a)*(y-b)/(x-a):y
   const row={T,sa,share:0,V:0,h}
   modes.push(row)
   // Uniform translation projects only onto harmonic 0 (vertical) or 1 (horizontal).
   if(h!==(axis===1?0:1))continue
   const values=new Float64Array(3*m.nodes.length)
   let gamma=0
   for(let s=0;s<N;s++){
    const c=Math.cos(h*s*step)*Math.sqrt((dual?2:1)/N),sn=Math.sin(h*s*step)*Math.sqrt(2/N)
    for(let j=0;j<n;j++){
     const id=rows[j][s]
     for(let d=0;d<3;d++){
      const t=j*3+d,u=(v[t]*c+(dual?v[t+3*n]*sn:0))/mass[j]
      for(let r=0;r<3;r++)values[3*id+r]+=R[s][r][d]*u
     }
     gamma+=mass[j]**2*values[3*id+axis]
    }
   }
   row.share=100*gamma*gamma/total;row.V=gamma*gamma*sa*g
   const scale=gamma*sa*g*lambda
   for(let j=0;j<values.length;j++)values[j]*=scale
   active.push({T,V:row.V,values})
  }
  progress(.7*(h+1)/(Math.floor(N/2)+1))
 }
 modes.sort((a,b)=>b.T-a.T)
 let sum=0
 modes.forEach(r=>r.percent=sum+=r.share)
 if(modes.length!==3*n*N||Math.abs(sum-100)>1e-5||!Number.isFinite(sum))throw Error('Mass balance')
 const z=damping*damping
 const rho=active.map(({T},i)=>Float64Array.from(active.slice(0,i),q=>{
  const r=T/q.T
  return 16*z*(1+r)*r**1.5/((1-r*r)**2+4*z*r*(1+r)**2)
 }))
 const tmp=new Float64Array(active.length)
 function combine(fn){
  let square=0
  for(let i=0;i<active.length;i++){
   const a=tmp[i]=fn(active[i],i),r=rho[i]
   let s=0
   for(let j=0;j<i;j++)s+=r[j]*tmp[j]
   square+=a*(a+s)
  }
  if(!Number.isFinite(square))throw Error('CQC')
  return Math.sqrt(Math.max(0,square))
 }
 const nodes=m.nodes.map((v,i)=>{
  if(i%50===0)progress(.7+.3*i/m.nodes.length)
  return [i+1,...v.toArray(),...[0,1,2].map(d=>1000*combine(r=>r.values[3*i+d]))]
 })
 let prev=new Float64Array(active.length)
 const levels=m.floors.map(([h,group],k)=>{
  const mean=active.map(q=>group.reduce((s,i)=>s+q.values[3*i+axis],0)/group.length)
  const drift=combine((q,j)=>mean[j]-prev[j])/(h-(k?m.floors[k-1][0]:0))
  prev=mean
  return [h,weights[k],1000*combine((q,j)=>mean[j]),100*drift]
 })
 const local=[]
 if(axis!==1)for(const {i,j} of m.bars){
  const [lo,hi]=m.nodes[i].y<m.nodes[j].y?[i,j]:[j,i]
  const p=m.nodes[lo],q=m.nodes[hi],height=q.y-p.y
  if(height<=1e-6||Math.hypot(p.x-q.x,p.z-q.z)>1e-7||fixed.has(hi))continue
  const peak=combine(r=>r.values[3*hi+axis]-r.values[3*lo+axis])
  local.push([lo+1,hi+1,height,1000*peak,100*peak/height])
 }
 return {modes,nodes,levels,local,base:combine(q=>q.V),sectors:N}
}
