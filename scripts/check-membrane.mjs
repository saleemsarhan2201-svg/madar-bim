import assert from 'node:assert/strict'
import {patches,membrane} from '../client/membranes.js'
import {mesh} from '../client/space.js'
import {solveFrame} from '../client/frameNewton.js'
const near=(x,y,t=1e-6)=>assert(Math.abs(x-y)<t*Math.max(1,Math.abs(y)),x+' vs '+y)
const p={ids:[0,1,2,3],a:[1,0,0],b:[0,1,0],w:2,h:3,t:.2,E:30,nu:.2}
const u=new Float64Array(24)
u[6]=u[12]=.002
const v=membrane(p,u)
for(const [x,y,s] of v.stresses){
 near(x,30000*.0010005/.96);near(y,.2*x);near(s,0)
}
const q=u.map((_,i)=>.002*Math.sin(i))
const M=membrane(p,q)
for(let i=0;i<12;i++){
 const pert=d=>membrane(p,q.map((x,j)=>x+(M.dofs[i]===j?d:0))).f
 const a=pert(-1e-6),b=pert(1e-6)
 for(let j=0;j<12;j++)near((b[j]-a[j])/2e-6,M.K[j][i],2e-5)
}
const rot=new Float64Array(24)
;[[0,0],[2,0],[2,3],[0,3]].forEach(([x,y],i)=>{rot[6*i]=-y-x;rot[6*i+1]=x-y})
membrane(p,rot).f.forEach(x=>near(x,0))
const wall=Object.assign([3,2.5,0,0,5,4,.15],{role:'wall',mark:4})
const m=mesh([[0,0,0,0,.2,4,.3],[0,5,0,0,.2,4,.3],[1,2.5,3.8,0,5,.4,.2]],{},0)
const loads=m.nodes.map(v=>v.y?[10,-100,0]:[0,0,0])
const base=solveFrame(m,200,.3,loads)
m.panels=patches([wall],m,0,30,.2).panels
assert.equal(m.panels.length,1)
const coupled=solveFrame(m,200,.3,loads)
assert(coupled.stresses[0][0][3]>0)
assert(Math.abs(coupled.u[6])<Math.abs(base.u[6]))
for(let j=0;j<3;j++)near(m.fixed.reduce((s,i)=>s+coupled.reactions[i*6+j],0),[-20,200,0][j])
assert.throws(()=>patches([wall,wall],m,0,30,.2))
wall[1]+=1
assert.equal(patches([wall],m,0,30,.2).panels.length,0)
console.log('Q4 patch, rigid rotation, tangent, frame coupling, reactions and exclusions passed')
const slab=Object.assign([3,2.5,3.9,2,5,.2,4],{mark:8})
const grid=mesh([0,2.5,5].flatMap(x=>[0,4].map(z=>[0,x,0,z,.2,4,.3])),{},0)
grid.panels=patches([slab],grid,.001,30,.2).panels
assert.equal(grid.panels.length,2)
const load=grid.nodes.map(n=>n.y?[n.x===0?10:0,-10,3]:[0,0,0])
const R=solveFrame(grid,200,.3,load)
assert.equal(R.stresses.length,2)
for(let j=0;j<3;j++)near(grid.fixed.reduce((s,i)=>s+R.reactions[6*i+j],0),[ -20,60,-18 ][j])
console.log('multi-cell slab equilibrium passed')
