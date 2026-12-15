import {foldPlan,foldGeometry} from '../client/folds.js'
import assert from 'node:assert/strict'
const p={lengths:[100,200,100],turns:[90,-90],t:4,r:8,k:.4,depth:600,x:0,y:0,z:0,rotation:0}
assert.ok(Math.abs(foldPlan(p).flat-400-Math.PI*9.6)<1e-9)
assert.throws(()=>foldPlan({...p,lengths:[100,100,100,100,110],turns:[90,90,90,90]}),/overlap/)
assert.ok(foldGeometry(p).attributes.position.array.every(Number.isFinite))
import {sectionStats,plateSheet,readFolds,foldDXF,plateList} from '../client/folds.js'
const drilled={...p,grid:[2,2,18,50,300]}
assert.deepEqual(readFolds([drilled])[0],drilled)
assert.deepEqual(foldPlan(drilled).holes[0],[25,150,9])
assert.equal(foldDXF(drilled).match(/CIRCLE/g).length,4)
assert.equal(plateSheet(drilled,'1',a=>a).match(/<circle/g).length,4)
assert.equal(plateList([p,drilled]).split('\n').length,3)
for(const grid of [[2,2,18,18,100],[2,2,18,82,100],[1,65,1,2,2]])assert.throws(()=>foldPlan({...p,grid}))
const [A,x,y,Ix,Iy]=sectionStats({outline:[[0,0],[10,0],[10,6],[0,6]]})
assert.deepEqual([A,x,y,Ix,Iy],[60,5,3,180,500])
function volume(o){
 const v=foldGeometry(o).attributes.position.array
 let sum=0
 for(let i=0;i<v.length;i+=9){
  const [a,b,c,d,e,f,g,h,j]=v.subarray(i,i+9)
  sum+=a*(e*j-f*h)-b*(d*j-f*g)+c*(d*h-e*g)
 }
 return sum/6*1e9
}
const removed=volume(p)-volume(drilled)
assert.ok(Math.abs(removed/(4*81*Math.PI*4)-1)<.01,removed)
console.log('passed',removed)
