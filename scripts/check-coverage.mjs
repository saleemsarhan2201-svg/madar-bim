import assert from 'node:assert/strict'
import {coverage,compareMeasured,inspectionTemplate} from '../client/inspectionCSV.js'
const r={archiveHash:'abc',plates:[{mark:'P1',draft:true,holes_mm:[[1,2,3],[4,5,6]]},{mark:'P2',draft:false,state:'CLEARANCE',holes_mm:[[1,2,3]]},{mark:'P3',draft:true,holes_mm:[]}]}
const [h,a,b]=inspectionTemplate(r).split('\r\n')
const first=a.slice(0,-3)+',1,2,3'
const partial=[h,first,b].join('\n')
assert.throws(()=>compareMeasured(r,partial,0,0))
const m=compareMeasured(r,partial,0,0,true)
assert.equal(m.missing,1)
const c=coverage(r,m)
assert.equal(c.excluded,1);assert.equal(c.missing,1)
assert.equal(c.pending,h+'\r\n'+b)
assert(c.csv.includes('EXCLUDED,CLEARANCE'))
assert(c.csv.includes('NO_HOLES'))
assert(c.csv.split('\r\n').every(s=>s.split(',').length===16))
assert.throws(()=>compareMeasured(r,[h,first,first].join('\n'),0,0,true))
assert.throws(()=>compareMeasured(r,partial+'1',0,0,true))
assert.throws(()=>compareMeasured(r,inspectionTemplate(r),0,0,true))
assert.equal(compareMeasured(r,[h,first].join('\n'),0,0,true).missing,1)
const {mergeReadings}=await import('../client/inspectionCSV.js')
const last=b.slice(0,-3)+',4,5,8'
const files=[h+'\n'+first,h+'\n'+last]
const full=compareMeasured(r,mergeReadings(files),.1,.1)
assert.equal(full.missing,0)
assert.equal(full.outside,1)
assert.throws(()=>compareMeasured(r,mergeReadings([files[0],files[0]]),1,1))
assert.throws(()=>mergeReadings(['unknown']))
