import assert from 'node:assert/strict'
import {jointCheck} from '../client/jointCheck.js'
for(const [i,b,t] of [[11,180,135],[12,120,90],[13,120,90],[14,80,60]]){
 const r=jointCheck(i,[20,30,10,400,100])
 assert.equal(r.checks[0][1],b)
 assert.equal(r.checks[1][1],t)
 assert.equal(r.state,t<100?'OVER':'REVIEW')
 assert.equal(jointCheck(i,[20,60,10,400,100]).control,r.checks[0][0])
 assert.throws(()=>jointCheck(i,[20,0,10,400,100]))
}
assert.throws(()=>jointCheck(15,[20,30,10,400,100]))
