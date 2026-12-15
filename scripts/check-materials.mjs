import assert from 'node:assert/strict'
import {projectSolid} from '../client/projectSolid.js'
import {parseMaterials} from '../client/materialMap.js'
import {continuum} from '../client/volumeFE.js'
import {compareVolume} from '../client/volumeWorker.js'
const item=projectSolid([0,1].map(y=>Object.assign([0,0,y,0,1,1,1],{mark:y+1})))
for(const s of ['P1,1,0\nP1,2,0','P3,1,0','P1,-1,0','P1,2,','P1,3,.49','P1,1,0,StVK'])assert.throws(()=>parseMaterials(s,item.sources,false))
item.materials=parseMaterials('P2,2,0',item.sources,false)
const r=continuum(item,2,2,1,0,[0,1000,0])
r.nodes.forEach((v,i)=>assert(Math.abs(r.U[3*i+1]-.001*Math.min(v.y,1)-.0005*Math.max(v.y-1,0))<1e-10))
item.materials=parseMaterials('P2,2,0,Neo-Hookean',item.sources,true)
const s=1.01,f=5e5*s*(s*s-1),t=(f/1e6+Math.sqrt((f/1e6)**2+4))/2
const a=continuum(item,2,2,1,0,[0,f,0],4)
assert(Math.abs(a.U.at(-2)-(s+t-2))<1e-8)
const result=compareVolume({item,id:'PROJECT T4',k:2,steps:1,E:1,nu:0,force:[0,f,0],increments:4})
const csv=await result.file.text()
assert(csv.includes('P1,1,0,StVK')&&csv.includes('P2,2,0,Neo-Hookean'))
