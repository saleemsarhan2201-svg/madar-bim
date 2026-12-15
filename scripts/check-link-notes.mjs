import assert from 'node:assert/strict'
import {linkedData,linkedJSON} from '../client/linkedBatch.js'
import {readParts} from '../client/largeReview.js'
import {transform} from '../client/bulkEdit.js'
import {recordNote,noteIndex,noteStatus,notesCSV} from '../client/linkNotes.js'
const open=doc=>{const linked=linkedData(doc);return {...readParts(linked.csv),linked}}
const m=open({version:2,parts:[[1,0,0,0,4,.4,.2],[4,2.005,0,0,.01,.4,.2,null,[2.005,.2,0,200,400,10,2,2,50,50,20,70,400,8,1]]],angles:[0,0],holes:[[],[[1,2,5]]],metadata:[{mark:1},{mark:2,host:1,end:1}]})
const state=(a,v=.1)=>noteStatus(a,1,v,noteIndex(a))
assert.equal(state(m),'OPEN')
assert.throws(()=>recordNote(m,1,.1,'REVIEWED','','x'))
recordNote(m,1,.1,'REVIEWED','مراجع','=2+2')
assert.equal(state(m),'REVIEWED')
assert.equal(state(m,.2),'STALE')
assert(notesCSV(m,[1],.1,noteIndex(m)).includes("'=2+2"))
const moved=transform(m,[0],{dy:1})
assert.equal(state(moved),'STALE')
recordNote(moved,1,.1,'REWORK','سليم','تعديل')
const restored=open(JSON.parse(linkedJSON(moved).text))
assert.equal(state(restored),'REWORK')
assert.equal(restored.linked.doc.linkReviewLog.length,2)
restored.linked.doc.holes[1][0][2]=6
assert.equal(state(restored),'STALE')
