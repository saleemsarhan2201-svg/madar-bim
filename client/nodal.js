import {factor,forceRecovery} from './space.js'
import {modes} from './spectrum.js'
function dot(a,b){let sum=0;for(let i=0;i<a.length;i++)sum+=a[i]*b[i];return sum}
const norm=a=>Math.sqrt(dot(a,a))
// Symmetric flexibility operator M^.5 K^-1 M^.5, translational point masses.
// For larger models retain only converged directional Ritz vectors.
function extract(apply,start,limit){
 const n=start.length
 if(n<=144){
  const a=Array.from({length:n},(_,i)=>{
   const e=new Float64Array(n);e[i]=1
   return Array.from(apply(e))
  })
  return modes(a)
 }
 const Q=[],alpha=[],beta=[]
 const norm0=norm(start)
 let q=start.map(x=>x/norm0)
 function step(){
  const r=apply(q)
  Q.push(q);alpha.push(dot(q,r))
  for(let pass=0;pass<2;pass++)for(const v of Q){
   const c=dot(r,v)
   for(let j=0;j<n;j++)r[j]-=c*v[j]
  }
  const b=norm(r)
  beta.push(b)
  if(b<1e-12*Math.max(...alpha))return false
  q=r.map(x=>x/b)
  return true
 }
 while(Q.length<limit&&step()){}
 const a=alpha.map((x,i)=>alpha.map((_,j)=>i===j?x:Math.abs(i-j)===1?beta[Math.min(i,j)]:0))
 return modes(a).flatMap(({T,v})=>{
  const residual=Math.abs(beta.at(-1)*v.at(-1))/(T/(2*Math.PI))**2
  if(residual>1e-6)return []
  const u=new Float64Array(n)
  Q.forEach((b,j)=>{for(let i=0;i<n;i++)u[i]+=b[i]*v[j]})
  return [{T,v:u,coeff:v}]
 })
}
export function nodal(m,E,nu,weights,axis,curve,damping,fast=null){
 const g=9.80665
 if(weights.length!==m.floors.length||weights.some(x=>!(x>0&&Number.isFinite(x))))throw Error('W > 0')
 const solve=fast?.solve??factor(m,E,nu)
 const ids=[],root=[]
 m.floors.forEach(([,nodes],j)=>nodes.forEach(i=>{
  for(let d=0;d<3;d++){ids.push(i*6+d);root.push(Math.sqrt(weights[j]/nodes.length/g))}
 }))
 const start=Float64Array.from(root,(x,i)=>i%3===axis?x:0)
 const mass=dot(start,start)
 const basis=[]
 function apply(v){
  const loads=m.nodes.map(()=>[0,0,0])
  ids.forEach((id,i)=>loads[Math.floor(id/6)][id%6]=root[i]*v[i])
  const {u}=solve(loads,true)
  if(!fast)basis.push(u);else fast.tick()
  return Float64Array.from(ids,(id,i)=>root[i]*u[id])
 }
 const eig=extract(apply,start,fast?192:96)
 if(!eig.length)throw Error('No converged modes')
 const list=eig.map(({T,v,coeff=v})=>{
  const gamma=dot(v,start),percent=100*gamma*gamma/mass
  const j=curve.findIndex(([x])=>x>=T)
  if(j<0||j===0&&T!==curve[0][0])throw Error('T = '+T.toPrecision(6)+' s ∉ Sa')
  const [x,y]=curve[j],[a,b]=curve[Math.max(j-1,0)]
  const sa=j?b+(T-a)*(y-b)/(x-a):y
  if(fast)return {T,sa,percent,V:gamma*gamma*sa*g}
  const values=new Float64Array(m.nodes.length*3)
  ids.forEach((id,i)=>values[Math.floor(id/6)*3+i%3]=v[i]*gamma*sa*g*(T/(2*Math.PI))**2/root[i])
  const u=m.floors.flatMap(([,nodes])=>[0,2].map(d=>nodes.reduce((s,i)=>s+values[3*i+d],0)/nodes.length))
  // Combine full static basis vectors to recover massless rotational DOFs too.
  const shape=new Float64Array(6*m.nodes.length)
  coeff.forEach((c,i)=>{
   const scale=c*gamma*sa*g
   for(let j=0;j<shape.length;j++)shape[j]+=basis[i][j]*scale
  })
  return {T,sa,percent,V:gamma*gamma*sa*g,values,u,shape}
 })
 basis.length=0
 const coverage=list.reduce((s,x)=>s+x.percent,0)
 if(!Number.isFinite(coverage)||coverage>100.001||coverage<.001)throw Error('Modal mass')
 const rho=list.map(a=>list.map(b=>{
  const r=a.T/b.T,z=damping*damping
  return 8*z*(1+r)*r**1.5/((1-r*r)**2+4*z*r*(1+r)**2)
 }))
 function cqc(fn){
  const v=list.map(fn)
  return Math.sqrt(Math.max(0,v.reduce((s,x,i)=>s+x*dot(rho[i],v),0)))
 }
 if(fast)return {coverage,base:cqc(r=>r.V),list}
 const levels=m.floors.map(([h],i)=>{
  const d=i*2+axis/2
  return [h,weights[i],1000*cqc(r=>r.u[d]),100*cqc(r=>r.u[d]-(i?r.u[d-2]:0))/(h-(i?m.floors[i-1][0]:0))]
 })
 function member(index){
  const bar=m.bars[index],recover=forceRecovery(bar,E,nu)
  const f=list.map(r=>recover(r.shape))
  return [bar.i,bar.j].map((id,end)=>[bar.p.mark,id+1,...Array.from({length:6},(_,d)=>cqc((r,j)=>f[j][6*end+d]))])
 }
 const nodes=m.nodes.map((v,i)=>[i+1,...v.toArray(),...[0,1,2].map(j=>1000*cqc(r=>r.values[3*i+j]))])
 return {member,levels,nodes,list,coverage,base:cqc(r=>r.V),partial:ids.length>144}
}
