import assert from 'node:assert/strict'
import {stack} from '../client/finiteStrain.js'
import {continuum} from '../client/volumeFE.js'
import {compareVolume} from '../client/volumeWorker.js'
const piece=y=>({n:4,inset:0,stations:[y,y+500].map(h=>[h,0,0,500,500,0])})
const item=stack([piece(500),piece(0)])
assert.throws(()=>stack([piece(0),piece(501)]))
for(const s of [.99,1.01]){
 const f=1e6*.25*s*(s*s-1)/2
 const r=continuum(item,2,2,1,0,[0,f,0],4)
 assert(Math.abs(r.U.at(-2)-(s-1))<1e-8)
 assert(Math.abs(r.elements[0].stress[1]-f/250)<1e-5)
 assert.equal(r.trace.length,4)
}
assert.throws(()=>continuum(item,2,1,1,0,[0,-5e6,0],4))
const r=compareVolume({item,id:'L',k:2,steps:1,E:20,nu:.2,force:[.5,-1,0],increments:4})
assert.equal(r.trace.length,4)
assert((await r.file.text()).includes('StVK'))
