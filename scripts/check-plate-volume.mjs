import assert from 'node:assert/strict'
import {projectSolid} from '../client/projectSolid.js'
import {continuum} from '../client/volumeFE.js'
import {compareVolume} from '../client/volumeWorker.js'
const near=(a,b)=>assert(Math.abs(a-b)<1e-9,a+' vs '+b)
for(const axis of [0,1,2])for(const end of [-1,1]){
 const p=Object.assign([4,0,0,0,.4,.4,.02,null,[0,0,0,400,400,20,0,0,0,0,0,0,0,0,axis]],{mark:1,end,holes:[[80,0,100]],windowCut:[[-150,-100],[-50,-100],[-50,0],[-150,0]]})
 const item=projectSolid([p])
 assert.equal(item.excluded.length,0)
 const vol=.02*(.16-.01-Math.PI*.05**2)
 near(item.boxes.reduce((s,b)=>s+(b[3]-b[0])*(b[4]-b[1])*(b[5]-b[2]),0),vol)
 if(axis===2){
 const r=continuum(item,2,1,1,0,[0,-100,0])
 near(r.U.at(-2),-100*.02**2/(1e6*vol))
 const result=compareVolume({item,id:'PROJECT T4',k:2,steps:1,E:1,nu:0,force:[0,-100,0]})
 assert((await result.file.text()).includes('stepped round holes'))
 }
 p.windowCut=[[0,0],[20,0],[0,20]]
 assert.deepEqual(projectSolid([p]).excluded,['P1'])
}
