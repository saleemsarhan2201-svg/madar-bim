import assert from 'node:assert/strict'
import {refine,physicalEnds,settlement} from '../client/refine.js'
import {mesh} from '../client/space.js'
import {patches} from '../client/membranes.js'
import {applyPressure} from '../client/plateBending.js'
import {solveFrame} from '../client/frameNewton.js'
const rows=[0,4].flatMap(x=>[0,4].map(z=>[0,x,0,z,.2,4,.3]))
for(const z of [0,4])rows.push([1,2,3.8,z,4,.4,.2])
for(const x of [0,4])rows.push([2,x,3.8,2,.2,.4,4])
const slab=Object.assign([3,2,3.9,2,4,.2,4],{mark:9})
const m=mesh(rows,{},0)
const base=patches([slab],m,.001,30,.2).panels
base.forEach(p=>p.bend=true)
function run(n,tie){
 const grid=refine(m.nodes,base,n,tie?m.bars:[])
 if(!tie)grid.bars=m.bars
 const loads=grid.nodes.map(()=>[0,0,0])
 applyPressure(grid.panels,loads,5)
 const r=solveFrame({...m,...grid,frameCount:m.nodes.length},200,.3,loads,6)
 assert.equal(grid.bars.length,tie?4+4*n:8)
 const reactions=m.fixed.map(i=>r.reactions[i*6+1])
 for(const y of reactions)assert(Math.abs(y-20)<.0001)
 const ends=physicalEnds(grid.bars,r.forces)
 assert.equal(ends.length,8)
 if(tie&&n>1){
  assert.equal(ends[4][10],r.forces[3+n][10])
  assert.equal(ends[4][4],r.forces[4][4])
  assert(Math.abs(ends[4][1])+Math.abs(ends[4][2])>.1)
 }
 return settlement(grid.panels,r.u).get(9).mm
}
const a=run(4,false),b=run(4,true),c=run(8,true)
assert(b<a&&b>0)
console.log('point / tied 4 / tied 8 mm',a,b,c)
assert.throws(()=>refine(m.nodes,base,2,[...m.bars,m.bars[4]]))
import {compareNC} from '../client/ncPreview.js'
const record={sha256:'a'.repeat(64),bytes:34,moves:2,lengthMM:12,limitsMM:[1,2,3],status:'PREVIEW_ONLY',transmitted:false}
assert.equal(compareNC(record,record),'same')
assert.equal(compareNC(record,{...record,limitsMM:[2,2,3]}),'bounds')
assert.equal(compareNC(record,{...record,sha256:'b'.repeat(64)}),'content')
assert.equal(compareNC(record,{...record,moves:3}),'path')
assert.throws(()=>compareNC(record,{}))
