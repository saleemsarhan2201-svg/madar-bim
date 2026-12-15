import assert from 'node:assert/strict'
import {meshDXF,meshQuantities,meshDelta} from '../client/meshQuantities.js'
import {renderMat,matPlan} from '../client/autoMat.js'
import {bundle,snapshot} from '../client/studio.js'
import * as T from '../client/three.module.js'
for(const wall of [false,true])for(const l of [1,2]){
 const p=Object.assign([3,0,0,0,4,wall?3:.25,wall?.25:3],{role:wall?'wall':'',mark:1,matRule:[35,12,150,l,175]})
 const pack=()=>JSON.stringify({version:2,parts:[p],metadata:[{mark:p.mark,role:p.role,matRule:p.matRule}]})
 const base=snapshot(pack()),a=meshQuantities(base),plan=matPlan(p)
 const dx=meshDXF(p).split('\r\n'),coords=[]
 for(let j=0;j<dx.length;j+=2)if([10,20,30,11,21,31].includes(+dx[j]))coords.push(+dx[j+1])
 const group=new T.Group()
 renderMat(T,group,p)
 const vertices=group.children[0].geometry.attributes.position.array
 assert.equal(coords.length,plan.count*6)
 coords.forEach((v,j)=>assert(Math.abs(v-vertices[j]*1000*p[4+j%3])<.001))
 assert.equal(meshDelta(a,a).totals[8],0)
 assert.equal(meshDelta(a,new Map()).totals[2],-plan.count)
 p[4]+=1
 const diff=meshDelta(a,meshQuantities(snapshot(pack())))
 assert(diff.totals[8]>0)
 const files=new Map(bundle([p],pack(),base))
 assert.equal(files.get('mesh-delta.csv'),diff.csv)
 assert.equal(files.get('mesh/P1.dxf'),meshDXF(p))
 assert(diff.csv.split('\r\n').every(r=>r.split(',').length===19))
}
