import assert from 'node:assert/strict'
import {projectCSV,reconcile} from '../client/projectEdit.js'
import {readParts} from '../client/largeReview.js'
import {transform} from '../client/bulkEdit.js'
import {follow} from '../client/links.js'
const beam=Object.assign([1,0,0,0,4,.4,.2],{mark:7,stage:4})
const plate=Object.assign([4,0,0,0,.2,.4,.01,null,[0,0,0,200,400,10]],{host:7,end:1,mark:8,stage:3})
const rows=[plate,beam],m=readParts(projectCSV(rows))
assert.equal(reconcile(rows,m).count,0)
const r=reconcile(rows,transform(m,[0],{dx:5}))
assert.equal(r.count,2)
assert.equal(r.next[1].stage,0)
const updated=follow(r.next,(k,a)=>[k,...a.slice(0,3)])
assert.equal(updated[0][1],7.005)
assert.equal(beam[1],0);assert.equal(plate.stage,3)
assert.throws(()=>reconcile(rows,transform(m,[0],{dy:501})))
beam[7]='IPE'
assert.throws(()=>reconcile(rows,transform(m,[0],{scale:2})))
