import assert from 'node:assert/strict'
import {mesh} from '../client/space.js'
import {patches} from '../client/membranes.js'
import {applyPressure} from '../client/plateBending.js'
import {solveFrame} from '../client/frameNewton.js'
import {refine,settlement} from '../client/refine.js'
const slab=Object.assign([3,2,3.9,2,4,.2,4],{mark:10})
const m=mesh([0,2,4].flatMap(x=>[0,2,4].map(z=>[0,x,0,z,.2,4,.3])),{},0)
const base=patches([slab],m,.001,30,.2).panels
base.forEach(p=>p.bend=true)
for(const n of [1,2,4,8]){
 const grid=refine(m.nodes,base,n)
 assert.equal(grid.nodes.length,9+(2*n+1)**2)
 assert.equal(grid.panels.length,4*n*n)
 const loads=grid.nodes.map(()=>[0,0,0])
 assert.equal(applyPressure(grid.panels,loads,5),80)
 const solution=solveFrame({...m,...grid,frameCount:m.nodes.length},200,.3,loads,3)
 const sum=m.fixed.reduce((s,i)=>s+solution.reactions[i*6+1],0)
 assert(Math.abs(sum-80)<1e-5)
 const peak=settlement(grid.panels,solution.u).get(10)
 console.log(n,peak,sum)
 assert(peak.mm>0)
}
assert.equal(m.nodes.length,18)
