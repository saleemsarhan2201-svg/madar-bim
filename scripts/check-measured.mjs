import assert from 'node:assert/strict'
import {inspectionTemplate,compareMeasured} from '../client/inspectionCSV.js'
const report={archiveHash:'abc',plates:[{draft:true,mark:'P1',holes_mm:[[10,20,18],[40,50,16]]},{draft:false,mark:'P2',holes_mm:[[1,1,1]]}]}
const [header,a,b]=inspectionTemplate(report).split('\r\n')
const input=[header,a.slice(0,-3)+',10.3,20.4,18.2',b.slice(0,-3)+',41,50,16'].join('\n')
assert.equal(compareMeasured(report,input,.5,.2).outside,1)
assert.equal(compareMeasured(report,input,.5,.1).outside,2)
for(const bad of [input.replace('abc','xyz'),input.replace('H2','H1'),input.replace('10.3',''),input.replace('10,20','11,20'),header])assert.throws(()=>compareMeasured(report,bad,.5,.2))
