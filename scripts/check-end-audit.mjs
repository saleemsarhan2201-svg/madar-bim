import assert from 'node:assert/strict'
import {auditEnds} from '../client/endAudit.js'
import {jointCoords} from '../client/links.js'
import {endDims,layouts} from '../client/smartEnds.js'
for(const rule of layouts)for(const sign of [-1,1])for(const axis of [1,2]){
 const beam=Object.assign([axis,4,1,3,axis===1?6:.2,.4,axis===2?6:.2],{mark:1,angle:27,pitch:axis===1?4:0})
 const dims=[0,0,0,...endDims(beam,rule),0]
 jointCoords(7,dims,beam,sign)
 const p=Object.assign([7],{8:dims,mark:2,host:1,end:sign,angle:27,pitch:beam.pitch,endRule:rule})
 const flags=()=>auditEnds([beam,p]).issues.map(r=>r[3])
 assert.deepEqual(flags(),[])
 assert.equal(auditEnds([p]).issues[0][3],'HOST')
 assert.equal(auditEnds([beam,p,p]).issues[0][3],'SHARED')
 beam[5]+=.1
 assert(flags().includes('SIZE')&&flags().includes('POSE'))
 beam.miter=[1,0,1,0];p.holes=[[0,0,20]]
 assert(flags().includes('MITER')&&flags().includes('CUSTOM'))
}
