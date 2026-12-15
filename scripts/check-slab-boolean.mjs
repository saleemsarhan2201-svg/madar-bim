import {combine} from '../client/slabBoolean.js'
import {projectMesh,projectSolid} from '../client/projectSolid.js'
import assert from 'node:assert/strict'
const a=Object.assign([3,0,0,0,4,2,4],{mark:1}),b=Object.assign([3,0,.5,0,2,1,2],{mark:2})
const run=k=>combine([a,b],a,b,k)
assert.equal(run(1).total,28)
assert.equal(run(1).pieces.length,6)
projectMesh(projectSolid(run(1).next),2,1)
assert.equal(run(2).total,4)
assert.equal(run(0).pieces.length,1)
b[1]=2
assert.equal(run(0).total,34)
assert.equal(run(1).total,30)
assert.equal(run(2).total,2)
b.matRule=[1]
assert.throws(()=>run(1))
delete b.matRule;b[1]=3
assert.throws(()=>run(2))
