import assert from 'node:assert/strict'
import {linkedData,linkedJSON} from '../client/linkedBatch.js'
import {readParts} from '../client/largeReview.js'
import {transform} from '../client/bulkEdit.js'
const n=300000
const doc={version:2,parts:[],metadata:[],angles:Array(n).fill(0),holes:Array(n).fill([])}
for(let i=0;i<n;i++){
 const x=i%300
 doc.parts.push(i%2?[4,x,0,0,.3,.2,.01,null,[x,.1,0,300,200,10]]:[1,x,0,0,2,.2,.3])
 doc.metadata.push({mark:i+1,host:i%2?i:0,stage:3})
}
function open(data){
 const linked=linkedData(data),m=readParts(linked.csv)
 delete linked.csv
 return {...m,linked}
}
const m=open(doc)
const one=transform(m,[1],{dx:2})
assert.equal(one.data[0],2)
assert.equal(one.data[12],2)
assert.throws(()=>transform(m,[0],{yaw:30}))
const next=transform(m,Int32Array.from(m.types.keys()),{dy:4})
const {text,count}=linkedJSON(next)
assert.equal(count,n)
const restored=open(JSON.parse(text))
for(let i=0;i<n;i++){
 assert.equal(restored.data[6*i+1],4)
 assert.equal(restored.stages[i],0)
 assert.equal(restored.linked.roots[i],i-i%2)
 if(i%2)assert.equal(restored.linked.doc.parts[i][8][1],4.1)
}
assert.equal(doc.parts[1][8][1],.1)
console.log(count,text.length)
