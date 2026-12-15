import assert from 'node:assert/strict'
import {historyReport} from '../client/roundHistory.js'
const report={archiveHash:'a',plates:[{mark:'P1',draft:true,holes_mm:[[1],[2]]}]}
const rounds=['oi','io','-o','o-','ii','o-'].map((s,i)=>({archiveHash:'a',measurementSHA256:String(i),centerTolerance:1,diameterTolerance:2,values:[...s].flatMap((v,j)=>v==='-'?[]:[{key:'P1/H'+(j+1),outside:v==='o'}])}))
const r=historyReport(report,rounds)
assert.equal(r.rows.get('P1/H1').recurrences,2)
assert.equal(r.rows.get('P1/H2').recurrences,0)
assert.deepEqual(r.repeated,['P1/H1'])
assert.equal(r.pending.length,2)
assert.throws(()=>historyReport(report,[...rounds,rounds[0]]))
assert.throws(()=>historyReport(report,[rounds[0],{...rounds[1],centerTolerance:2}]))
assert.throws(()=>historyReport({...report,archiveHash:'b'},rounds))
import {reopen} from '../client/roundHistory.js'
import {compareMeasured,inspectionTemplate} from '../client/inspectionCSV.js'
report.plates[0].holes_mm=[[1,2,3],[4,5,6]]
const header=inspectionTemplate(report).split('\n')[0].trim()
const file={format:'MADAR-INSPECTION-1',rounds:[{...rounds[0],measurementSHA256:'a'.repeat(64),values:[{key:'P1/H1',target:[1,2,3],measured:[10,2,3],outside:false}]}]}
assert.equal(reopen(report,file,compareMeasured,header)[0].outside,1)
file.rounds[0].values[0].target[0]=10
assert.throws(()=>reopen(report,file,compareMeasured,header))
