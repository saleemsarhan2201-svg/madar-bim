import assert from 'node:assert/strict'
import {compareRounds,compareMeasured,inspectionTemplate} from '../client/inspectionCSV.js'
const report={archiveHash:'abc',plates:[{mark:'P1',draft:true,holes_mm:Array.from({length:8},()=>[1,2,3])},{mark:'P2',draft:false,holes_mm:[[2,2,3]]}]}
const [head,...lines]=inspectionTemplate(report).split('\r\n')
function round(states){
 return compareMeasured(report,[head,...lines.flatMap((s,i)=>states[i]==='-'?[]:[s.slice(0,-3)+(states[i]==='i'?',1,2,3':',1,2,4')]).reverse()].join('\n'),.2,.2,true)
}
const a=round('oioi--o-'),b=round('ioiooi--')
const r=compareRounds(report,a,b)
assert.equal(r.counts.RECOVERED,2)
assert.equal(r.counts.NEW_OUT,2)
assert.equal(r.counts.NOT_RECHECKED,1)
assert.equal(r.counts.MISSING_BOTH,1)
assert.equal(r.pending,5)
assert(!r.retry.includes('P2'))
assert.equal(compareRounds(report,a,a).counts.STILL_OUT,3)
assert.equal(compareRounds(report,a,a).counts.STILL_IN,2)
assert.throws(()=>compareRounds(report,a,{...b,archiveHash:'bad'}))
assert.throws(()=>compareRounds(report,a,{...b,centerTolerance:2}))
