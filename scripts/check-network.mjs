import assert from 'node:assert/strict'
import {network,endpoints,readAxes} from '../client/network.js'
import {combine,plan} from '../client/combine.js'
const axes=network(readAxes('P,X1,Y1,Z1,X2,Y2,Z2\n1,0,0,0,1,0,0\n2,1,0,0,0,0,0\n3,3,0,0,3,0,0'))
assert.equal(axes.groups,2);assert.equal(axes.problems.length,2);assert.equal(axes.tips,2)
assert.throws(()=>network(readAxes('1,1,2,,4,5,6')))
assert.deepEqual(endpoints(Object.assign([0,0,0,0,.3,3,.3],{mark:1})),[1,0,0,0,0,3,0])
const base=[],local=[],remote=[]
remote.folds=[[1]];local.folds=[[2]]
assert(plan(base,local,remote,x=>x)[0].conflict)
assert.deepEqual(combine(local,remote,new Set(['folds'])).out.folds,[[1]])
function* chain(){for(let i=1;i<=200000;i++)yield [i,i-1,0,0,i,0,0]}
console.time('200k')
const a=network(chain());assert.equal(a.count,200000);assert.equal(a.groups,1);assert.equal(a.nodes,200001);assert.equal(a.tips,2)
console.timeEnd('200k')
