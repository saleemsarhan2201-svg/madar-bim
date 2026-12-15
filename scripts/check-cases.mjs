import assert from 'node:assert/strict'
import {readCases,caseLoads,envelope} from '../client/frameCases.js'
import {mesh} from '../client/space.js'
import {solveFrame} from '../client/frameNewton.js'
const m=mesh([[0,0,0,0,.2,4,.3],[0,0,4,0,.2,4,.3]].map((a,i)=>Object.assign(a,{grade:'S355',mark:i+1})),{},0)
const lev=[[100,100,5,2],[100,200,10,2]]
const grid={...m,panels:[]}
const cases=readCases('1 1 1 0 0 0\n1 1 -2 0 0 0\n1 0 0 0 0 1')
const tracker=envelope(355,1,true)
for(const [i,c] of cases.entries()){
 const loads=caseLoads(m,lev,60,1,[[1,2,.2,-3]],grid,0,c)
 assert.equal(loads[1][1],-103)
 assert.equal(loads[2][1],-200)
 if(i===2){assert.equal(loads[1][2],20);assert.equal(loads[2][2],40)}
 if(i===1)assert.equal(loads[2][0],-40)
 const r=solveFrame(m,200,.3,loads,3)
 tracker.collect('C'+(i+1),loads,grid,r)
}
const result=tracker.finish()
assert.equal(result.nodes[2][4],'C2')
assert.equal(result.nodes[2][8],'C3')
assert.equal(result.ends.length,2)
assert.equal(result.iterations.length,9)
assert.equal(result.ends[0].at(-1),'REVIEW')
assert.throws(()=>readCases('1 2 3'))
assert.throws(()=>readCases('1 1 1 1 1 NaN'))
assert.throws(()=>readCases('1 1 1 1 1 1\n'.repeat(25)))
assert.throws(()=>caseLoads(m,lev,0,1,[],grid,0,[0,0,0,0,0,0]))
console.log('cases passed',result.cases)
assert.equal(result.supports[0][2],'C2')
