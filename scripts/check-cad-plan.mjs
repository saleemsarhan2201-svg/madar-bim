import assert from 'node:assert/strict'
import {cadPlan} from '../client/cadPlan.js'
const data=[0,'SECTION',2,'HEADER',9,'$INSUNITS',70,6,0,'ENDSEC',0,'SECTION',2,'TABLES',0,'LAYER',2,'Grid',62,3,0,'ENDSEC',0,'SECTION',2,'BLOCKS',0,'BLOCK',2,'A',10,1,20,0,0,'LINE',10,1,20,0,11,4,21,0,0,'ENDBLK',0,'ENDSEC',0,'SECTION',2,'ENTITIES',0,'INSERT',2,'A',8,'Grid',10,5,20,10,50,90,0,'TEXT',1,'Hello',10,0,20,1,0,'CIRCLE',10,0,20,0,40,1,0,'LINE',10,0,20,0,11,10,21,1,31,2,0,'HATCH',0,'ENDSEC',0,'EOF'].join('\n')
const p=cadPlan(data)
assert.equal(p.mm,1000)
assert.equal(p.items[0].layer,'Grid')
assert.equal(p.items[0].color,'#69e6a1')
assert.deepEqual(p.items[0].lines[0],[5,10,5,13])
assert.equal(p.items[1].label,'Hello')
assert.equal(p.items[2].lines.length,72)
assert(p.items[3].annotation)
assert(p.skipped.some(([k])=>k==='HATCH'))
let response
globalThis.self={postMessage:v=>response=v}
await import('../client/dwg-convert.js')
self.onmessage({data:{lines:[[0,0,0,1500,0],[0,1500,0,1500,3000]]}})
assert(response?.bytes)
const dwg=response.bytes.slice()
self.onmessage({data:dwg.buffer})
assert(response?.bytes)
const plan=cadPlan(new TextDecoder().decode(response.bytes))
assert.equal(plan.items.length,2)
assert.deepEqual(plan.items[1].lines[0],[1500,0,1500,3000])
console.log(dwg.length,response.bytes.length,plan.mm)
const old=[0,'SECTION',2,'ENTITIES',0,'POLYLINE',70,1,0,'VERTEX',10,0,20,0,0,'VERTEX',10,2,20,0,0,'VERTEX',10,1,20,1,0,'SEQEND',0,'ENDSEC',0,'EOF']
assert.equal(cadPlan(old.join('\n')).items[0].lines.length,3)
