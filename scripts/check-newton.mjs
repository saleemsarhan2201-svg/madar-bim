import assert from 'node:assert/strict'
import {mesh,element,solve} from '../client/space.js'
import {response,solveFrame} from '../client/frameNewton.js'
function near(a,b,tol=1e-6){assert(Math.abs(a-b)<tol*Math.max(1,Math.abs(b)),a+' versus '+b)}
const col=[0,0,0,0,.2,4,.3]
const m=mesh([col],{},0),bar=m.bars[0]
const q=[.001,.002,.003,.004,.005,.006,.007,.008,.009,.01,.011,.012]
function check(v){
 const {K}=element(bar,200e6,.3)
 const f=response(K,v,bar.L,200e6*bar.props[0])
 return {K,f}
}
const {K}=check(q)
for(let i=0;i<12;i++){
 const inc=h=>check(q.map((x,j)=>x+(i===j?h:0))).f
 const left=inc(-1e-6),right=inc(1e-6)
 for(let j=0;j<12;j++)near((right[j]-left[j])/2e-6,K[j][i],1e-5)
}
const frame=mesh([col,[0,5,0,0,.2,4,.3],[1,2.5,4,0,5,.4,.2]],{},.21)
const loads=frame.nodes.map((v,i)=>frame.fixed.includes(i)?[0,0,0]:[10,-200,5])
const sol=n=>solveFrame(frame,200,.3,loads,n)
const a=sol(3),b=sol(12)
a.u.forEach((x,i)=>near(x,b.u[i],1e-8))
for(let j=0;j<3;j++)near(frame.fixed.reduce((s,i)=>s+a.reactions[i*6+j],0),-loads.reduce((s,v)=>s+v[j],0))
const ax=[[0,0,0],[0,-100,0]]
near(solveFrame(m,200,.3,ax).u[7],solve(m,200,.3,ax).u[7],1e-10)
const many=mesh(Array.from({length:8},(_,i)=>[0,0,i*.5,0,.2,.5,.3]),{},0)
const EI=200e6*many.bars[0].props[1],P=1000,F=.05,k=Math.sqrt(P/EI)
const r=solveFrame(many,200,.3,many.nodes.map(v=>v.y===4?[F,-P,0]:[0,0,0]))
const expect=F/P*(Math.tan(k*4)/k-4)
near(r.u.at(-6)/expect,1,1e-4)
assert.throws(()=>solveFrame(m,200,.3,[[0,0,0],[0,-20000,0]]))
console.log('tangent, frame equilibrium, load stepping, compression amplification and instability passed')
const fine=sol(24)
assert.equal(fine.trace.length,24)
fine.u.forEach((v,i)=>near(v,b.u[i],1e-8))
