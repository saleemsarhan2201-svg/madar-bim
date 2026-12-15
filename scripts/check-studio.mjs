import assert from 'node:assert/strict'
import {matPlan,renderMat,matBudget} from '../client/autoMat.js'
import {meta} from '../client/assembly.js'
import {readLines} from '../client/exchange.js'
import {snapshot,bundle} from '../client/studio.js'
import {endDims,layouts,endDXF} from '../client/smartEnds.js'
import * as T from '../client/three.module.js'
const p=Object.assign([3,0,0,0,4,.2,4],{mark:1,matRule:[30,12,150,2]})
assert.equal(matPlan(p).count,112)
assert.equal(matPlan(p).meters,441.28)
assert.deepEqual(meta(p).matRule,p.matRule)
const obj=new T.Group()
renderMat(T,obj,p)
assert.equal(obj.children[0].geometry.attributes.position.count,224)
assert(!matBudget(Array(450).fill(p)))
const s=()=>JSON.stringify({version:2,parts:[p],metadata:[meta(p)]})
const old=snapshot(s())
p[4]=6
assert(matPlan(p).meters>441.28)
assert(bundle([p],s(),old)[1][1].includes('modified'))
p[5]=.07
assert(!matBudget([p]))
p.role='wall';p[5]=3;p[6]=.2
assert.equal(matPlan(p).sets[1].axis,'Y')
const dims=endDims([1,0,0,0,6,.4,.25],layouts[0])
assert.equal(readLines(endDXF(dims),10).segs.length,4+36*4)
const parse=(s,a=10)=>readLines('0\nSECTION\n2\nENTITIES\n0\n'+s+'\n0\nENDSEC\n0\nEOF',a)
assert.equal(parse('ARC\n10\n0\n20\n0\n40\n1\n50\n350\n51\n10',5).segs.length,4)
for(const b of [-1,1]){
const arc='LWPOLYLINE\n10\n0\n20\n0\n42\n'+b+'\n10\n2\n20\n0'
assert.equal(parse(arc,0).skip,1)
assert.equal(parse(arc).segs.length,18)
assert(Math.abs(parse(arc).segs[9][1]+b)<1e-8)
}
console.log('studio ok')
