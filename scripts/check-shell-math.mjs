import assert from 'node:assert/strict'
import {surface,meshData,supports,usable,shellDXF} from '../client/shell.js'
const base={x:0,y:5,z:0,l:8,w:12,h:3}
for(const h of [.01,3,6])for(const cut of [[],[[.2,.1],[.8,.1],[.5,.5],[.8,.9],[.2,.9]],[[.1,.1],[.9,.2],[.6,.8],[.2,.6]]]){
 const s={...base,h,cut}, {xyz,width,net,R}=surface(s)
 const {vertices,uv}=meshData(s)
 let sum=0
 for(let i=0;i<uv.length;i+=6){
  const [a,b,c,d,e,f]=uv.slice(i,i+6)
  sum+=Math.abs((c-a)*(f-b)-(e-a)*(d-b))/2
 }
 assert(Math.abs(sum*width*s.l-net)<1e-8)
 for(let i=0;i<vertices.length;i+=3)assert(Math.abs(Math.hypot(vertices[i],vertices[i+1]-5-h+R)-R)<1e-8)
 assert(Math.abs(xyz(0,0)[0]+6)<1e-9)
 assert.equal(shellDXF(s).split('LWPOLYLINE').length,cut.length?3:2)
}
assert(!usable({...base,cut:[[.2,.2],[.8,.8],[.8,.2],[.2,.8]]}))
const rows=Array.from({length:9999},(_,i)=>Object.assign([0,-6+i/100,0,0,.1,5,.1],{mark:i+1}))
rows.push(Object.assign([4],{host:1}))
const start=performance.now()
assert.deepEqual(supports({...base,cut:[]},rows)[0].slice(-3),[1,0,1])
console.log('9 surface and area cases, 10k-row corner screen ms',performance.now()-start)
import {shellOBJ} from '../client/shell.js'
import {Vector3} from '../client/three.module.js'
for(const cut of [[],[[.2,.1],[.8,.1],[.5,.5],[.8,.9],[.2,.9]],[[.1,.1],[.9,.2],[.6,.8],[.2,.6]],Array.from({length:8},(_,i)=>[.5+.22*Math.cos(i*Math.PI/4),.5+.22*Math.sin(i*Math.PI/4)])]){
 const s={...base,mm:12,density:7850,cut},pts=[null],edges=new Map()
 let volume=0
 for(const line of shellOBJ(s).split('\n')){
  const [kind,...values]=line.split(' '),[a,b,c]=values.map(Number)
  if(kind==='v')pts.push(new Vector3(a,b,c).multiplyScalar(.001))
  if(kind!=='f')continue
  assert(new Set([a,b,c]).size===3)
  for(const [u,v] of [[a,b],[b,c],[c,a]]){
   const key=u+':'+v
   assert(!edges.has(key))
   edges.set(key,v+':'+u)
  }
  volume+=pts[a].dot(pts[b].clone().cross(pts[c]))/6
 }
 for(const reverse of edges.values())assert(edges.has(reverse))
 const exact=surface(s)
 assert(Math.abs(volume/exact.volume-1)<.0005)
 assert.equal(exact.mass,7850*exact.volume)
}
console.log('OBJ edge pairing, orientation, volume and mass passed')
const {smoothCut}=await import('../client/shell.js')
const ring={...base,cut:[[.2,.2],[.8,.2],[.8,.8],[.2,.8]]}
for(const n of [8,16,32]){
 ring.cut=smoothCut(ring)
 assert.equal(ring.cut.length,n)
 assert(meshData(ring).vertices.length>0)
}
assert.equal(smoothCut(ring),null)
