import assert from 'node:assert/strict'
import {transform} from '../client/bulkEdit.js'
import {readParts,visibleCSV,subset} from '../client/largeReview.js'
const header='mark,type,x_m,y_m,z_m,w_m,h_m,d_m,stage,drawing,change,angle_deg,pitch_deg\n'
const m=readParts(header+'P1,1,0,2,0,4,1,1,0,SVG,same,0,0\nP2,1,2,2,0,4,1,1,0,-,added,0,0\nP3,,,,,,,,,,removed,,')
const a=transform(m,[0,1],{yaw:90,orbit:true,stage:4,scale:2,dy:3})
assert.equal(a.data[2],1);assert.equal(a.data[8],-1)
assert.equal(a.data[1],5);assert.equal(a.data[3],8)
assert.equal(a.changes[1],'added');assert.equal(a.changes[0],'modified')
assert.equal(m.data[1],2);assert.equal(m.angles[0],0)
assert(readParts(visibleCSV(a,[0,1],true)).removed.has('P3'))
assert.throws(()=>transform(m,[0,1],{dx:1e6}))
assert.throws(()=>transform(m,[0],{pitch:NaN}))
const big=readParts(header+Array.from({length:300000},(_,i)=>'P'+(i+1)+',1,'+i+',0,0,1,1,1,0,-,same,0,0').join('\n'))
console.time('300k edit')
const next=transform(big,subset(big).rows,{dx:12,dy:3,yaw:15,stage:4})
console.timeEnd('300k edit')
assert.equal(next.data[299999*6],300011)
assert.equal(next.stages[299999],4)
assert.equal(big.data[299999*6],299999)
assert.equal(readParts(visibleCSV(next,next.types.keys(),true)).n,300000)
