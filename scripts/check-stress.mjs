import assert from 'node:assert/strict'
import {solvePlate} from '../client/plateStress.js'
import {statusGRBL} from '../client/plateReview.js'
import {drillGrid} from '../client/folds.js'
const p={lengths:[100],depth:600,t:4,grid:[2,2,18,50,300]}
const solve=(h,n,f=10000)=>solvePlate(p,h,200000,.3,f,n)
for(const n of [4,8,16]){
 const a=solve([],n)
 assert(Math.abs(a.peak-25)<.0001&&Math.abs(a.extension-.075)<1e-7)
}
const holes=drillGrid(p)
for(const n of [8,16]){
 const a=solve(holes,n)
 console.log(n,a.peak,a.area,a.res)
 assert(a.peak>25&&a.res<1e-7&&a.area>60000-324*Math.PI&&a.area<59100)
 assert(Math.abs(solve(holes,n,20000).peak/a.peak-2)<.0001)
}
let closed=false,query=[]
const port={open:async o=>assert.equal(o.baudRate,115200),close:async()=>{closed=true},writable:new WritableStream({write(x){query.push(...x)}}),readable:new ReadableStream({start(c){for(const s of ['Grbl 1.1h\n<Id','le|MPos:0,0,0>'])c.enqueue(new TextEncoder().encode(s))}})}
assert.equal(await statusGRBL(port),'<Idle|MPos:0,0,0>')
assert(closed);assert.deepEqual(query,[63])
