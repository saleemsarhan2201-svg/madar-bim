import assert from 'node:assert/strict'
import {loft} from '../client/loft.js'
import {region} from '../client/largeReview.js'
for(const n of [4,64]){
 const a=[[0,0,0,600,400,0],[1000,0,0,600,400,0]]
 const hollow=loft(a,n,50)
 const factor=n===4?1:n*Math.sin(2*Math.PI/n)/8
 assert(Math.abs(hollow.volume-90000000*factor)<.001)
 assert.throws(()=>loft(a,n,200))
 const shape=loft([...a,[1600,40,20,500,300,55]],n,40)
 const edges=new Map()
 for(const face of shape.faces)face.forEach((i,k)=>{
 const j=face[(k+1)%3],key=[Math.min(i,j),Math.max(i,j)].join('/')
 edges.set(key,(edges.get(key)||0)+(i<j?1:-1))
 })
 assert([...edges.values()].every(v=>v===0))
}
const m={data:[0,0,0,10,1,1],angles:[45,0]}
assert(region(m,[2,0,-4,4,1,-2])(0))
assert(!region(m,[2,0,-4,4,1,-2],true)(0))
assert(!region(m,[2,0,2,4,1,4])(0))
assert(region(m,[-5,0,-5,5,1,5],true)(0))
assert.throws(()=>region(m,[1,1,1,0,0,0]))
import {register,compare} from '../client/reviewRegister.js'
const file=new File(['report'],'test.pdf')
const first=await register('model',{code:[file]})
assert.deepEqual(compare(first,await register('model',{code:[file]})),['=','=','—','—'])
assert.deepEqual(compare(first,await register('other',{code:[new File(['changed'],'test.pdf')],cnc:[file]})),['Δ','Δ','—','Δ'])
