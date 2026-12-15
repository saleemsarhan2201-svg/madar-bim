import assert from 'node:assert/strict'
import {readParts,subset} from '../client/largeReview.js'
import {linkedData,linkedJSON} from '../client/linkedBatch.js'
import {criteria,quantities,editSpecs} from '../client/largeProperties.js'
import {transform} from '../client/bulkEdit.js'
const n=process.env.STRESS==='1'?300000:1000
const doc={version:2,parts:[],metadata:[],angles:[],holes:[]}
for(let i=0;i<n;i++){
 doc.parts.push([1,i%100,0,i%10,4,.3,.15,'IPE 300'])
 doc.metadata.push({mark:i+1,group:i%2+1,grade:'S235',level:0,stage:3})
 doc.angles.push(0);doc.holes.push([])
}
const linked=linkedData(doc),m=readParts(linked.csv)
delete linked.csv;m.linked=linked
const match=criteria(m,{'X min':'10','X max':'19','Z min':'2','Z max':'7',Group:'1',Level:'0',Profile:'ipe 300',Grade:'s235'})
const chosen=subset(m,'',-Infinity,Infinity,'','',match)
assert.equal(chosen.rows.length,n*3/100)
assert.equal(chosen.rows[0],12)
assert.throws(()=>criteria(m,{'X min':'10','X max':'5'}))
assert.throws(()=>editSpecs(m,chosen.rows,'=formula',''))
const edit=editSpecs(m,chosen.rows,'S355','Zinc')
assert.equal(edit.next.stages[12],0)
assert.equal(edit.next.stages[13],3)
assert.equal(m.stages[12],3)
assert.equal(doc.metadata[12].grade,'S235')
assert(quantities(edit.next,chosen.rows).includes('"'+chosen.rows.length*4+'"'))
const all=subset(m).rows
const full=editSpecs(edit.next,all,'S275','')
const moved=transform(full.next,[12],{dx:2})
const out=linkedJSON(moved)
assert.equal(out.count,n)
const back=JSON.parse(out.text)
assert.equal(back.metadata[12].finish,'Zinc')
assert.equal(back.parts[12][1],14)
assert.equal(back.metadata.at(-1).grade,'S275')
assert.equal(back.metadata.filter(p=>p.grade==='S275'&&p.stage===0).length,n)
console.log({n,filtered:chosen.rows.length,changed:out.count,bytes:out.text.length})
import {region} from '../client/largeReview.js'
const spatial=subset(m,'',-Infinity,Infinity,'','',region(m,[10,-1,-1,20,1,12],true))
assert.equal(spatial.rows.length,7*n/100)
console.log({contained:spatial.rows.length})
