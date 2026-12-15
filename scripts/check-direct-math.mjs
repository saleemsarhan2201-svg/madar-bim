import assert from 'node:assert/strict'
import {direction,transform} from '../client/direct.js'
for(const kind of [0,1,2])for(const side of [-1,1])for(const angle of [-35,0,90]){
 const p=Object.assign([kind,2,4,6,.4,.6,.5],{angle,pitch:kind===1?17:0})
 const i=4+[1,0,2][kind]
 p[i]=7
 const fixed=r=>direction(r).multiplyScalar(-side*r[i]/2).add({x:r[1],y:r[2]+r[5]/2,z:r[3]})
 const q=transform(p,'length',[],0,side,8)
 assert(fixed(q).distanceTo(fixed(p))<1e-10)
 assert.equal(p[i],7)
 assert.equal(q[i],8)
}
console.log('18 fixed-end checks passed')
import {gridOffsets,placementError} from '../client/direct.js'
const source=[0,0,0,0,.2,3,.2]
const full=gridOffsets([201,1,1],[-2,0,0])
assert.equal(full.length,200)
assert.equal(placementError([source],source,full,false),'')
assert.equal(placementError([source],source,[[0,0,0]],false),'duplicate')
assert.equal(placementError([source],source,[[0,501,0]],false),'range')
assert.equal(gridOffsets([202,1,1],[1,0,0]).length,0)
console.log('Grid limits, negative steps and duplicates passed')
import {polarOffsets} from '../client/direct.js'
for(const sweep of [-360,-90,90,360])for(const rise of [0,.15]){
 const offsets=polarOffsets(source,{cx:-4,cz:0,total:201,sweep,turn:true,rise})
 assert.equal(offsets.length,200)
 assert.equal(placementError([source],source,offsets,false),'')
 offsets.forEach(([x,y,z],i)=>{
  assert(Math.abs(Math.hypot(x+4,z)-4)<1e-9)
  assert.equal(y,rise*(i+1))
 })
}
console.log('8 polar and helix cases passed')
