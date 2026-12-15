import {inspectLinks} from '../client/linkedBatch.js'
import assert from 'node:assert/strict'
import {linkedData,linkedJSON} from '../client/linkedBatch.js'
import {readParts} from '../client/largeReview.js'
import {transform} from '../client/bulkEdit.js'
function open(doc){
 const linked=linkedData(doc),m=readParts(linked.csv)
 delete linked.csv
 return {...m,linked}
}
const n=300000
const doc={version:2,angles:Array(n).fill(0),holes:Array(n).fill([]),parts:[],metadata:[]}
for(let i=0;i<n;i+=3){
 const plate=sign=>[4,2.005*sign,0,0,.01,.4,.2,null,[2.005*sign,.2,0,200,400,10,2,2,50,50,20,70,400,8,1]]
 doc.parts.push(plate(-1),[1,0,0,0,4,.4,.2],plate(1))
 doc.metadata.push({mark:i+1,host:i+2,end:-1},{mark:i+2},{mark:i+3,host:i+2,end:1})
}
const m=open(doc)
const tilt=transform(m,[0],{pitch:90})
assert(Math.abs(tilt.data[13]-2.005)<1e-9)
assert.throws(()=>transform(tilt,[1],{pitch:1}))
const next=transform(m,Int32Array.from({length:n/3},(_,i)=>i*3+1),{scale:1.5,yaw:90})
const {text,count}=linkedJSON(next)
assert.equal(count,n)
const a=open(JSON.parse(text))
for(let i=0;i<n;i+=3){
 assert.equal(a.data[i*6+9],6)
 assert.equal(a.data[i*6+10],.4)
 assert.equal(a.angles[2*i],90)
 assert.equal(a.data[i*6+2],3.005)
 assert.equal(a.linked.doc.parts[i+2][8][2],-3.005)
 assert.equal(a.linked.roots[i],i+1)
}
console.log('100000 beams, 200000 plates, roundtrip OK')
const report=inspectLinks(a);assert.equal(report.checked,200000);assert.equal(report.flagged.length,0)
