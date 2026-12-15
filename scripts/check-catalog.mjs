import assert from 'node:assert/strict'
import {layouts,readCatalog,plateGroups,schedule,endDims} from '../client/smartEnds.js'
import {bundle} from '../client/studio.js'
const rule=layouts[0],data=[{name:'نهاية',rule},{name:'קצה',rule}]
assert.equal(readCatalog(data).size,2)
for(const bad of [[...data,data[0]],[{name:' ',rule}],[{name:'A',rule:[2]}],Array(101).fill(data[0])])assert.throws(()=>readCatalog(bad))
const dims=endDims([1,0,0,0,6,.4,.2],rule)
const rows=['S235','S355','S235'].map((grade,i)=>Object.assign([7,0,0,0,.2,.4,.01,null,[0,0,0,...dims]],{mark:i+1,grade,endRule:rule,finish:'A'}))
const files=new Map(bundle(rows,JSON.stringify({version:2,parts:rows,metadata:rows.map(({mark})=>({mark}))})))
assert(files.has('types/EP2.svg')&&!files.has('types/EP3.svg'))
assert(files.get('end-plates.csv').includes(',8,800,S235,A,P1 P3'))
console.log('catalog ok')
assert(files.get('plate-mass.csv').includes('TOTAL,3,7850'))
assert(files.get('types/EP2.svg').includes('NET ≈'))
