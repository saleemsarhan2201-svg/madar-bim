import assert from 'node:assert/strict'
import {loft,obj} from '../client/loft.js'
const a=[0,0,0,2000,1000,0],b=[3000,0,0,2000,1000,0]
const box=loft([a,b],4)
assert.equal(box.volume,6e9);assert.equal(box.area,22e6)
assert.equal(obj(box).split('\nf ').length,13)
for(const n of [4,32,64,128]){
 const m=loft([a,[1500,200,200,1000,800,60],b],n),edges=new Map()
 for(const face of m.faces)face.forEach((i,k)=>{
 const j=face[(k+1)%3],key=i+'/'+j
 assert(!edges.has(key));edges.set(key,1)
 })
 for(const key of edges.keys())assert(edges.has(key.split('/').reverse().join('/')))
 if(n!==4)assert(Math.abs(loft([a,b],n).volume/(Math.PI*1.5e9)-1)<.007)
}
assert.throws(()=>loft([b,a]))
assert.throws(()=>loft([a,[200,0,0,-3,5,0]]))
