import assert from 'node:assert/strict'
import {storyCases,storyView} from '../client/storyCases.js'
const m={nodes:[0,5,0,5,0,7,9].map(x=>({x,z:0})),fixed:[0,1],floors:[[3,[2,3]],[7,[4,5]],[10,[6]]]}
const report=storyCases(m)
const u=new Float64Array(42)
u[12]=.03;u[18]=-.03;u[24]=.05;u[30]=.01;u[36]=.04
report.collect('C1',u)
u[14]=-.06;u[20]=-.06;u[26]=-.06;u[32]=-.06;u[38]=-.06
report.collect('C2',u)
assert.equal(report.rows.length,12)
assert.equal(report.rows[0][6],0)
assert.equal(report.rows[0][13],1)
assert.equal(report.rows[2][7],1)
assert.equal(report.rows[2][8],1)
assert.equal(report.rows[4][13],null)
assert.equal(storyView(report,1,'X',1).over.size,0)
assert.equal(storyView(report,1,'X',.99).over.size,1)
assert.equal(storyView(report,1,'',null).worst[0],'C2')
assert.equal(storyView(report,1,'',null).worst[4],'Z')
assert.equal(storyView(report,1,'',null,'C1').worst[0],'C1')
assert.equal(storyView(report,0,'Z',null).worst[5],-60)
assert.equal(storyView(report,1,'X',null).data.length,2)
assert.throws(()=>storyCases({...m,floors:[[0,[1]]]}))
console.log('drift tests passed')
