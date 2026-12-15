import assert from 'node:assert/strict'
import {route,pathMembers,mats,corners} from '../client/pathTools.js'
import {parseXYZ} from '../client/cloudLayer.js'
import {direction} from '../client/direct.js'
const pts=[[0,0,0],[4,0,0],[4,0,4]]
const fillet=corners(pts,'round',1,8)
assert(Math.abs(fillet.exact-6-Math.PI/2)<1e-9)
for(const [x,y,z] of fillet.path.slice(1,-1))assert(Math.abs(Math.hypot(x-3,z-1)-1)<1e-9)
assert.equal(corners(pts,'chamfer',1,2).path.length,4)
assert.throws(()=>corners(pts,'round',5,6))
for(const mode of ['poly','arc','helix'])for(const tilt of [0,60,90])for(const mirror of [true,false]){
 const {path}=route({mode,points:pts,radius:5,start:35,sweep:-270,rise:4,n:36,origin:[2,3,4],tilt,heading:38,mirror})
 const members=pathMembers(path,.2,.3,'',1)
 members.forEach((p,i)=>{
  const center=[p[1],p[2]+p[5]/2,p[3]]
  const a=direction(p).multiplyScalar(p[4]/2).toArray()
  for(const k of [0,1,2]){
   assert(Math.abs(center[k]-a[k]-path[i][k])<1e-8)
   assert(Math.abs(center[k]+a[k]-path[i+1][k])<1e-8)
  }
 })
}
assert.throws(()=>mats([3,0,0,0,4,.08,5],30,12,200,1))
assert.deepEqual([...parseXYZ('1000 2000 3000',.001,true,[1,0,0])],[2,3,-2])
console.log('18 path transformations, corners, rebar clearance and scan axes passed')
