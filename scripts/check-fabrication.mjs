// Run with node scripts/check-fabrication.mjs
import assert from 'node:assert/strict'
import {build} from 'esbuild'
const bundle=await build({stdin:{contents:`
 export {jointSolids,oriented,intersectsXZ} from './client/collision.js'
 export {polygonChecks,loopGap,contours} from './client/clearances.js'
 export {validWindow} from './client/fabrication.js'
 export {validMiter,miterEdges,cutShape} from './client/sections.js'
 export {cage} from './client/factory.js'
 export {BoxGeometry,Vector3} from './client/three.module.js'
`,resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
globalThis.document={documentElement:{lang:'en'}}
const {jointSolids,oriented,intersectsXZ,polygonChecks,loopGap,contours,validWindow,validMiter,miterEdges,cutShape,cage,BoxGeometry,Vector3}=await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'))
const plate=Object.assign([4,0,0,0,.4,.4,.01,null,[0,0,0,400,400,10]],{windowCut:[[-40,-50],[60,-50],[60,20],[-40,20]]})
assert(validWindow(plate))
plate.holes=[[0,0,12]]
assert(!validWindow(plate))
plate.holes=[[100,0,20]]
assert(validWindow(plate))
plate.windowCut.reverse()
assert(validWindow(plate))
plate.windowCut.push([0,40],[5,-100])
assert(!validWindow(plate))
const rect=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h]]
const cuts=[rect(-150,-50,50,100),rect(100,-50,50,100)]
assert.deepEqual(contours(cuts[0]),[cuts[0]])
plate.windowCut=cuts
plate.holes=[]
assert(validWindow(plate))
assert.deepEqual(polygonChecks(400,400,[],cuts,50,200),[])
assert.deepEqual(polygonChecks(400,400,[],cuts,50,201),[{i:'C2',j:'C1',actual:200,limit:201}])
assert.equal(polygonChecks(400,400,[],cuts,51,200).length,2)
assert.equal(loopGap(cuts[0],rect(-180,-10,100,20)),0)
plate.holes=[[90,0,20]]
assert(!validWindow(plate))
plate.holes=[]
plate.windowCut=[cuts[0],rect(-140,-10,10,10)]
assert(!validWindow(plate))
for(let k=0;k<3;k++){
 const p=Object.assign([k,0,0,0,...[[.2,4,.3],[4,.3,.2],[.2,.3,4]][k]],{cage:[35,16,8,200]})
 assert.equal(cage(p).n,21)
 assert.equal(cage(p).l,3930)
 delete p.cage
 for(const angles of [[45,-30],[0,45],[-45,-45],[75,-75],[45,0,-30,15]]){
 p.miter=angles
 assert(validMiter(p))
 const v=cutShape(new BoxGeometry(),p).attributes.position
 for(let i=0;i<v.count;i++){
 const a=new Vector3().fromBufferAttribute(v,i)
 const u=a.getComponent([1,0,2][k]),t=a.getComponent(k===0?2:1),side=a.getComponent(k===1?2:0)
 const e=miterEdges(p,side)
 assert(Math.abs((u+.5)*4-e[t>0?(u<0?0:1):(u<0?3:2)])<1e-5)
 }
 }
 p[[5,4,6][k]]=.1
 assert(!validMiter(p))
}
console.log('Plate polygons, cages, and 15 end-cut variants passed')
// A 45 degree cut removes 0.8 m at a depth offset of +0.3 m.
for(const kind of [0,1,2])for(const end of [0,1])for(const angle of [0,37])for(const compound of [0,1]){
 const axis=[1,0,2][kind],depth=kind===0?2:1,width=kind===1?2:0
 const size=[1,1,1];size[axis]=4
 const miter=[0,0,0,0];miter[end]=45;miter[end+2]=compound*45
 const p=Object.assign([kind,0,-size[1]/2,0,...size],{miter,angle,pitch:angle/2})
 const member=oriented([...size.map(x=>-x/2),...size.map(x=>x/2)],p)
 for(const delta of [-.001,0,.001]){
  const center=[0,0,0];center[depth]=.35;center[width]=.15
  center[axis]=(end?1:-1)*(2-.8-compound*.6+.05-delta)
  const world=new Vector3(...center).applyMatrix3(member.box.rotation).toArray()
  const probe=Object.assign([4,world[0],world[1]-.05,world[2],.1,.1,.1],{angle,pitch:angle/2})
  const other=oriented([...world.map(x=>x-.05),...world.map(x=>x+.05)],probe)
  assert(member.box.intersectsOBB(other.box))
  assert.equal(intersectsXZ(member,other),delta>0)
  assert.equal(intersectsXZ(other,member),delta>0)
 }
}
console.log('72 miter clash cases passed in both directions')
function body(k,center,size,extra={}){
 const [x,y,z]=center
 const p=Object.assign([k,x,y-size[1]/2,z,...size,null,[x,y,z,400,400,10,0,0,0,0,0,0,0,0,0]],extra)
 return oriented([...center.map((x,i)=>x-size[i]/2),...center.map((x,i)=>x+size[i]/2)],p)
}
for(const axis of [0,1,2])for(const end of [1,-1]){
 const size=[.4,.4,.4],bar=[.06,.06,.06],normal=[2,0,1][axis]
 size[normal]=.01;bar[normal]=1
 const plate=body(4,[0,0,0],size,{end,holes:[[50,0,90]]})
 plate.part[8][14]=axis
 const center=axis===1?[0,0,-end*.05]:[end*.05,0,0]
 const rod=body(1,center,bar)
 assert(!intersectsXZ(plate,rod))
 plate.part.holes[0][2]=80
 assert(intersectsXZ(rod,plate))
 plate.part.holes=[]
 plate.part.windowCut=[rect(-140,-40,60,80),rect(20,-30,60,60)]
 assert(!intersectsXZ(rod,plate))
 plate.part.windowCut=[[10,-40],[90,-40],[90,40],[60,40],[60,0],[40,0],[40,40],[10,40]]
 assert(intersectsXZ(plate,rod))
}
const angled=body(2,[0,0,0],[.04,.04,1],{angle:45})
const slab=body(4,[0,0,0],[.4,.4,.01],{windowCut:rect(-34,-25,68,50)})
assert(!intersectsXZ(slab,angled))
slab.part.windowCut=rect(-33,-25,66,50)
assert(intersectsXZ(slab,angled))
console.log('26 plate penetration cases passed')
for(const axis of [0,1,2])for(const end of [-1,1])for(const angle of [0,32]){
 const joint=Object.assign([7,0,0,0,0,0,0,null,[0,0,0,300,300,16,2,2,200,200,20,70,200,8,axis]],{angle,end,pitch:angle/2,holes:[[50,0,30]]})
 const items=jointSolids(joint),s=axis===2&&end===-1?-1:1 // column base: anchor rods mirrored
 assert.equal(items.length,14)
 function probe(x,y,z){
  const center=new Vector3(x,y,z).multiplyScalar(.001).applyMatrix3(items[0].box.rotation)
  const q=body(3,center.toArray(),[.0005,.0005,.0005])
  return items.filter(item=>intersectsXZ(item,q)).map(item=>item.component)
 }
 assert.deepEqual(probe(50,0,0),[])
 assert.deepEqual(probe(70,0,0),['PL'])
 assert.deepEqual(probe(0,0,-30),[])
 assert.deepEqual(probe(-100,-100,0),['B1'])
 assert.deepEqual(probe(100,100,12*s),['H4'])
 assert.deepEqual(probe(113,100,-15*s),['N4'])
 assert.deepEqual(probe(2,0,10),['W'])
 assert.deepEqual(probe(7,0,15),[])
 assert.deepEqual(probe(117,117,12*s),[])
}
console.log('108 joint component probes passed')
