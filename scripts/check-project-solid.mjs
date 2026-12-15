import {projectSolid,projectMesh} from '../client/projectSolid.js'
import {continuum} from '../client/volumeFE.js'
import assert from 'node:assert/strict'
const parts=[[0,0,0,0,.4,1,.4],[0,1,0,0,.4,1,.4],[1,.5,.8,0,.6,.2,.4],[3,.5,1,0,1.4,.2,.4]]
const item=projectSolid(parts)
for(const steps of [0,4]){
 const r=continuum(item,3,2,200,.25,[0,-5,0],steps)
 const reaction=r.R.slice(0,3*r.base).filter((_,i)=>i%3===1).reduce((s,x)=>s+x,0)
 assert(Math.abs(reaction-5)<1e-6)
 assert(Math.abs(r.elements.reduce((s,e)=>s+e.volume,0)-.48)<1e-8)
}
const box=[0,0,0,0,1,1,1]
for(const z of [0,1])assert.throws(()=>projectMesh(projectSolid([box,[0,1,1,z,1,1,1]]),2,2),/Disconnected/)
assert.throws(()=>projectMesh(projectSolid([box,box]),2,2),/Overlap/)
assert.throws(()=>projectMesh(projectSolid([box,[1,0,1,0,1,1,1,'IPE 300']]),2,2),/Unsupported/)
import {compareVolume} from '../client/volumeWorker.js'
parts.forEach((p,i)=>p.mark=i+1)
const result=compareVolume({item:projectSolid(parts),id:'PROJECT T4',steps:1,k:2,E:200,nu:.25,force:[0,-5,0],increments:4})
const body=await result.file.text()
for(const i of [1,2,3,4])assert(body.includes(',P'+i+'\r\n'))
