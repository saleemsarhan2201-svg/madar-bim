import assert from 'node:assert/strict'
import {updateMaterial,principal} from '../client/inelastic.js'
import {elastic,parseMaterials} from '../client/materialMap.js'
import {projectSolid} from '../client/projectSolid.js'
import {compareVolume} from '../client/volumeWorker.js'
const near=(x,y)=>assert(Math.abs(x-y)<1e-7,x+' vs '+y)
function axial(v){return Float64Array.of(v,0,0,0,0,0,0,0,0)}
near(principal([0,10,0,10,0,0,0,0,0]),10)
const steel={...elastic(200,0,'J2'),limit:250,param:0}
const s=axial(400000),p=updateMaterial(s,steel)
near(s[0]-s[4],250000)
const u=axial(0),q=updateMaterial(u,steel,p)
near(q.alpha,p.alpha);near(u[0]-u[4],-150000)
const c={law:'Crack',limit:3,param:4}
const t=axial(6000),d=updateMaterial(t,c)
near(t[0],2000)
const w=axial(1500)
near(updateMaterial(w,c,d).damage,d.damage);near(w[0],500)
near(updateMaterial(axial(-5000),c).damage,0)
const item=projectSolid([Object.assign([0,0,0,0,1,1,1],{mark:1})])
for(const law of ['Crack,3,1','J2,250,-2','J2,250,'])assert.throws(()=>parseMaterials('P1,200,0,'+law,item.sources,true))
item.materials=parseMaterials('P1,200,0,J2,250,200000',item.sources,true)
const r=compareVolume({item,id:'PROJECT T4',k:2,steps:1,E:200,nu:0,force:[0,255000,0],increments:4})
assert(r.history[0][4]>0)
assert((await r.file.text()).includes('History T4'))
item.materials=parseMaterials('P1,30,0,Crack,3,4',item.sources,true)
const load=y=>compareVolume({item,id:'PROJECT T4',k:2,steps:1,E:30,nu:0,force:[0,y,0],increments:4})
assert.equal(load(2000).history[0][5],0)
assert.throws(()=>load(4000),/No convergence|J ≤ 0/)
