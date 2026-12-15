import assert from 'node:assert/strict'
import {linkedData,linkedJSON,inspectLinks,alignmentPlan} from '../client/linkedBatch.js'
import {readParts} from '../client/largeReview.js'
import {transform} from '../client/bulkEdit.js'
const doc={version:2,parts:[[1,0,0,0,4,.4,.2],[4,2.1,0,0,.01,.4,.2,null,[2.2,.2,0,200,400,10,2,2,50,50,20,70,400,8,1]]],angles:[0,30],holes:[[],[]],metadata:[{mark:1},{mark:2,host:1,end:1,stage:3}]}
function open(d){const linked=linkedData(d);return {...readParts(linked.csv),linked}}
const m=open(doc)
const plan=alignmentPlan(m,inspectLinks(m))
assert.equal(plan.count,1)
assert.equal(m.data[6],2.1)
assert.equal(plan.next.data[6],2.005)
assert.equal(plan.next.stages[1],0)
assert.equal(plan.next.angles[2],0)
assert.equal(inspectLinks(plan.next).flagged.length,0)
assert.match(plan.csv,/P2,P1,-95,/)
for(const a of [plan.next,transform(plan.next,[0],{yaw:60,dy:3})]){
 const saved=open(JSON.parse(linkedJSON(a).text))
 assert.equal(inspectLinks(saved).flagged.length,0)
}
assert.equal(doc.parts[1][8][0],2.2)
doc.holes[1]=[[0,0,20]]
assert.equal(inspectLinks(m).eligible.length,0)
doc.holes[1]=[]
doc.parts[1][8][14]=2
assert.equal(inspectLinks(m).eligible.length,0)
doc.holes[1]=[[1,2,10]]
doc.metadata[1].windowCut=[[0,0],[10,0],[0,10]]
doc.metadata[0].miter=[1,0,0,0]
const special=inspectLinks(m)
assert.deepEqual(special.manual,[1])
for(const code of ['AXIS','MITER','CUT','HOLES'])assert.deepEqual(special.groups.get(code),[1])
assert.equal(special.eligible.length,0)
assert.match(special.csv,/MANUAL,CUT\|HOLES\|MITER\|AXIS/)
doc.parts[1][8][14]=1
doc.parts[1][8][0]=doc.parts[1][1]=2.005
doc.angles[1]=0
const aligned=inspectLinks(open(doc))
assert.equal(aligned.flagged.length,0)
assert.equal(aligned.manual.length,1)
