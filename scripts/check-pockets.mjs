import assert from 'node:assert/strict'
import {pocketPlan} from '../client/slabBoolean.js'
globalThis.document={documentElement:{lang:'en'}}
const {quantities}=await import("../client/architecture.js")
const p=Object.assign([3,5,0,5,4,1,4],{mark:1})
const r=pocketPlan([p],p,[[0,0,2,2,.5],[1,0,2,2,1]])
assert.deepEqual(r.log,[2,3])
assert.equal(r.remaining,11)
assert.equal(quantities(r.next)[0].q,11)
assert.throws(()=>pocketPlan([p],p,[[0,0,4,4,1]]))
assert.throws(()=>pocketPlan([p],p,[[0,0,2,2,2]]))
const plate=Object.assign([4,0,0,0,1,1,.1,null,[0,0,0,1000,1000,100]],{windowCut:[[0,0],[100,0],[100,100],[0,100]]})
assert.equal(quantities([plate])[0].q,.099)
const rows=Object.assign([],{lofts:[{stations:[[0,0,0,1000,1000,0],[1000,0,0,1000,1000,0]],n:4,inset:100}]})
assert(Math.abs(quantities(rows)[0].q-.36)<1e-8)
