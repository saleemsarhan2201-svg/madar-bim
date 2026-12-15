import assert from 'node:assert/strict'
import {linkedData,inspectLinks} from '../client/linkedBatch.js'
import {readParts} from '../client/largeReview.js'
import {transform} from '../client/bulkEdit.js'
const doc={version:2,parts:[[1,0,0,0,4,.4,.2],[4,2.005,0,0,.01,.4,.2,null,[2.005,.2,0,200,400,10,2,2,50,50,20,70,400,8,1]]],angles:[0,0],holes:[[],[]],metadata:[{mark:1},{mark:2,host:1,end:1}]}
const linked=linkedData(doc),m={...readParts(linked.csv),linked}
assert.equal(inspectLinks(m).flagged.length,0)
const moved=transform(m,[1],{yaw:45,scale:1.5})
assert.equal(inspectLinks(moved).changed,1)
assert.equal(inspectLinks(moved).flagged.length,0)
doc.parts[1][8][0]+=.0002
assert.deepEqual(inspectLinks(moved).flagged,[1])
assert.equal(inspectLinks(moved,.3).flagged.length,0)
moved.angles[2]=0
assert.match(inspectLinks(moved).csv,/CENTER\|ROTATION/)
assert.throws(()=>inspectLinks(m,-1))
linked.roots[1]=1
assert.equal(inspectLinks(m).excluded,1)
