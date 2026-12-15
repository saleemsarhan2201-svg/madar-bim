import {plateBending,applyPressure} from '../client/plateBending.js'
import {solveFrame} from '../client/frameNewton.js'
import {mesh} from '../client/space.js'
import {patches} from '../client/membranes.js'
import assert from 'node:assert/strict'
const near=(a,b,t=1e-6)=>assert(Math.abs(a-b)<t*Math.max(1,Math.abs(b)),a+' vs '+b)
const p={ids:[0,1,2,3],a:[1,0,0],b:[0,1,0],w:1,h:1,t:.01,E:30,nu:.2}
const u=new Float64Array(24)
for(let i=0;i<4;i++){u[i*6+2]=[0,.1,.1,0][i];u[i*6+4]=-.1}
plateBending(p,u).f.forEach(x=>near(x,0))
const D=30e6*.01**3/12/.96
// Uniform transverse load, simply supported square. Solve w and two rotations with PCG.
function square(n){
 const N=3*(n+1)**2,vec=()=>new Float64Array(N),diag=vec(),rhs=vec(),cells=[]
 const {K}=plateBending({...p,w:1/n,h:1/n})
 const local=Array.from({length:12},(_,i)=>6*Math.floor(i/3)+2+i%3)
 const ke=local.map(i=>local.map(j=>K[i][j]))
 for(let i=0;i<n;i++)for(let j=0;j<n;j++){
  const a=i+j*(n+1),ids=[a,a+1,a+n+2,a+n+1].flatMap(k=>[3*k,3*k+1,3*k+2])
  cells.push(ids)
  ids.forEach((id,k)=>{diag[id]+=ke[k][k];if(k%3===0)rhs[id]+=.25/n**2})
 }
 for(let i=0;i<=n;i++)for(let j=0;j<=n;j++)if(!i||!j||i===n||j===n){
  const id=3*(i+j*(n+1));rhs[id]=0;diag[id]=Infinity
  if(!i||i===n)diag[id+1]=Infinity
  if(!j||j===n)diag[id+2]=Infinity
 }
 const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
 const r=rhs.slice(),x=vec(),z=r.map((v,i)=>v/diag[i]),d=z.slice()
 let rz=dot(r,z)
 for(let k=0;k<1500&&rz>1e-22;k++){
  const y=vec()
  for(const ids of cells)for(let i=0;i<12;i++)for(let j=0;j<12;j++)y[ids[i]]+=ke[i][j]*d[ids[j]]
  const alpha=rz/dot(d,y)
  for(let i=0;i<N;i++){x[i]+=alpha*d[i];r[i]-=alpha*y[i];z[i]=r[i]/diag[i]}
  const next=dot(z,r)
  for(let i=0;i<N;i++)d[i]=z[i]+next/rz*d[i]
  rz=next
 }
 assert(rz<1e-20)
 return x[3*(n+2)*n/2]*D
}
let ref=0
for(let i=1;i<100;i+=2)for(let j=1;j<100;j+=2)ref+=16*Math.sin(i*Math.PI/2)*Math.sin(j*Math.PI/2)/(Math.PI**6*i*j*(i*i+j*j)**2)
const coarse=square(4),fine=square(12)
console.log({coarse,fine,ref})
assert(Math.abs(fine-ref)<Math.abs(coarse-ref))
near(fine/ref,1,.02)
const slab=Object.assign([3,2,3.9,2,4,.2,4],{mark:7})
const m=mesh([0,2,4].flatMap(x=>[0,2,4].map(z=>[0,x,0,z,.2,4,.3])),{},0)
m.panels=patches([slab],m,.001,30,.2).panels
m.panels.forEach(c=>c.bend=true)
const loads=m.nodes.map(()=>[0,0,0])
near(applyPressure(m.panels,loads,5),80)
const a=solveFrame(m,200,.3,loads)
near(m.fixed.reduce((s,i)=>s+a.reactions[i*6+1],0),80)
assert(a.bending.flat(2).some(v=>Math.abs(v)>.001))
console.log('coupled pressure test passed')
