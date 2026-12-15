import assert from 'node:assert/strict'
import * as T from '../client/three.module.js'
import {memberHoles,holedGeometry} from '../client/holes3d.js'
import {shearTab,splice} from '../client/connLib.js'
import {catalog as profiles} from '../client/catalog.js'
function jointRow(k,a){let [x,y,z,w,h,t,c,r,u,v,d,l,b,f,axis]=a
 let dims=k===4?[w,h,t]:k===6?[f,b,f]:[Math.max(0,(c-1)*u+2*d),Math.max(0,(r-1)*v+2*d),l+1.3*d]
 if(axis===1)dims.reverse();if(axis===2)[dims[1],dims[2]]=[dims[2],dims[1]]
 let [W,H,D]=dims.map(n=>n/1000);return [k,x,y-H/2,z,W,H,D,null,a]}
for(const kind of [1,2]){
 const beam=Object.assign(kind===1?[1,3,3.1,0,5.7,.4,.18,'IPE 400']:[2,0,3.1,3,.18,.4,5.7,'IPE 400'],{mark:1})
 const rows=[beam]
 for(const s of [1,-1])for(const m of shearTab(beam,profiles,s).rows)rows.push(Object.assign(jointRow(m.k,m.a),{mark:rows.length+1}))
 const holes=memberHoles(rows)
 assert.equal(holes.get(0).length,8)
 const g=holedGeometry(T,beam,holes.get(0),profiles)
 g.computeBoundingBox();const b=g.boundingBox
 for(const v of [b.min.x,b.min.y,b.min.z])assert(Math.abs(v+.5)<1e-6,'normalised '+v)
 for(const v of [b.max.x,b.max.y,b.max.z])assert(Math.abs(v-.5)<1e-6,'normalised '+v)
 // A ray through a hole centre along the web normal must not hit the web.
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
 mesh.scale.set(...[4,5,6].map(i=>beam[i]));mesh.position.set(beam[1],beam[2]+beam[5]/2,beam[3]);mesh.updateMatrixWorld()
 const h=holes.get(0)[0],o=new T.Vector3(...h.pt).multiplyScalar(.001),dir=new T.Vector3();dir.setComponent(h.n,1);o.setComponent(h.n,o.getComponent(h.n)-.5)
 assert.equal(new T.Raycaster(o,dir).intersectObject(mesh).length,0,'hole is open')
 o.y+=.035
 assert(new T.Raycaster(o,dir).intersectObject(mesh).length>0,'web is solid between holes')
}
const a=Object.assign([0,0,0,0,.3,3.5,.3,'HEB 300'],{mark:1}),b=Object.assign([0,0,3.5,0,.3,3.5,.3,'HEB 300'],{mark:2})
const rows=[a,b];for(const m of splice(a,b,profiles).rows)rows.push(Object.assign(jointRow(m.k,m.a),{mark:rows.length+1}))
const hc=memberHoles(rows)
assert.equal(hc.get(0).length,8);assert.equal(hc.get(1).length,8)
const g=holedGeometry(T,a,hc.get(0),profiles)
const mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));mesh.scale.set(a[4],a[5],a[6]);mesh.position.set(a[1],a[2]+a[5]/2,a[3]);mesh.updateMatrixWorld()
const h=hc.get(0)[0],o=new T.Vector3(...h.pt).multiplyScalar(.001);o.z-=.5*Math.sign(o.z)
assert.equal(new T.Raycaster(o,new T.Vector3(0,0,Math.sign(h.pt[2]))).intersectObject(mesh).length,0,'flange hole open')
console.log('Real 3D holes in webs and flanges passed')
{
 // Channels and rectangular tubes with a bolt across the web.
 for(const name of ['UPN 200','RHS 200x100x5']){
  const m=Object.assign([1,1,1,0,2,.2,.1,name],{mark:1})
  const [H,B]=profiles[name]
  const bolt=Object.assign(jointRow(5,[1.5,1.1,0,1,1,1,1,1,60,70,20,B+40,1,1,0]),{mark:2})
  const h=memberHoles([m,bolt])
  assert.equal(h.get(0)?.length,1,name)
  const g=holedGeometry(T,m,h.get(0),profiles)
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));mesh.scale.set(m[4],m[5],m[6]);mesh.position.set(m[1],m[2]+m[5]/2,m[3]);mesh.updateMatrixWorld()
  assert.equal(new T.Raycaster(new T.Vector3(1.5,1.1,-.5),new T.Vector3(0,0,1)).intersectObject(mesh).length,0,name+' hole open')
  assert(new T.Raycaster(new T.Vector3(1.5,1.14,-.5),new T.Vector3(0,0,1)).intersectObject(mesh).length>0,name+' solid beside')
 }
 console.log('Holes in channels and tubes passed')
}
{
 const name='CHS 168.3x5'
 const m=Object.assign([1,1,1,0,2,.1683,.1683,name],{mark:1})
 const bolt=Object.assign(jointRow(5,[1.5,1.08415,0,1,1,1,1,1,60,70,20,220,1,1,0]),{mark:2})
 const h=memberHoles([m,bolt]);assert.equal(h.get(0)?.length,1)
 const g=holedGeometry(T,m,h.get(0),profiles)
 g.computeBoundingBox();assert(Math.abs(g.boundingBox.max.x-.5)<1e-6&&Math.abs(g.boundingBox.min.z+.5)<1e-3)
 const mesh=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));mesh.scale.set(m[4],m[5],m[6]);mesh.position.set(m[1],m[2]+m[5]/2,m[3]);mesh.updateMatrixWorld()
 assert.equal(new T.Raycaster(new T.Vector3(1.5,1.08415,-.5),new T.Vector3(0,0,1)).intersectObject(mesh).length,0,'tube hole open')
 assert(new T.Raycaster(new T.Vector3(1.55,1.08415,-.5),new T.Vector3(0,0,1)).intersectObject(mesh).length>=2,'tube wall beside hole')
 console.log('Holes in round tubes passed')
}
