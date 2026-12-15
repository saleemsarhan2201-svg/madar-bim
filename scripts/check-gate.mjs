import {gate,gateFiles} from '../client/plateGate.js'
import {slots} from '../client/fabrication.js'
import assert from 'node:assert/strict'
const p=Object.assign([4,0,0,0,.3,.2,.01,null,[0,0,0,300,200,10]],{grade:'S235',mark:1,holes:[[0,0,20]]})
assert.equal(gate([p],10,10)[0].state,'REVIEW')
assert.equal(gateFiles(gate([p],10,10),10,10).length,2)
assert.equal(gate([p],91,10)[0].state,'CLEARANCE')
p.windowCut=slots(0,0,60,20,45)
assert.equal(gate([p],0,0)[0].state,'CLEARANCE')
p.windowCut=slots(80,0,60,20,90)
assert.equal(gate([p],5,5)[0].state,'CUT_UNSUPPORTED')
assert.equal(gateFiles(gate([p],5,5),5,5).length,1)
assert.equal(slots(0,0,20,20,0).length,36)
assert.throws(()=>gate([p],-1,1))
console.log('gate passed')
import {benchmarks} from '../client/verification.js'
const data=[['mm'],[1,0,-101]]
assert.equal(benchmarks(data,'2,3,-100,0,1')[0].at(-1),'WITHIN')
assert.equal(benchmarks(data,'2,3,-100,0,0.99')[0].at(-1),'OUTSIDE')
assert.throws(()=>benchmarks(data,'1,1,2,0,0'))
assert.throws(()=>benchmarks(data,'2,3,2,-1,0'))
