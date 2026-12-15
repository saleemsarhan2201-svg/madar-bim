import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {projectSolid} from '../client/projectSolid.js'
import {continuum} from '../client/volumeFE.js'
import {neoStress} from '../client/finiteStrain.js'
const near=(x,y)=>assert(Math.abs(x-y)<1e-7*Math.max(1,Math.abs(y)),x+' vs '+y)
const p=new Float64Array(9)
neoStress([0,-1,0,1,0,0,0,0,1],1,3,5,p)
p.forEach(v=>near(v,0))
neoStress([1,.25,0,0,1,0,0,0,1],1,3,5,p)
near(p[1],.75);near(p[3],.75)
const item={stations:[[0,0,0,500,500,0],[1000,0,0,500,500,0]],n:4,inset:50}
const solid=projectSolid(Object.assign([],{lofts:[item]}))
for(const stretch of [.97,1.03]){
 const f=.09*500000*(stretch-1/stretch)
 const r=continuum(solid,2,3,1,0,[0,f,0],4,'Neo-Hookean')
 near(r.U.at(-2),stretch-1)
 near(r.elements.reduce((s,e)=>s+e.volume,0),.09)
}
for(const lang of ['','-en','-he']){
 const src=readFileSync('client/app'+lang+'.js','utf8')
 const pieces=Function('profiles',src.slice(src.indexOf('function pieces('),src.indexOf('function overlaps('))+';return pieces')({'IPE 300':[300,150,7,10]})
 const member=[0,0,0,0,.15,1,.3,'IPE 300'],plate=[4,0,1,0,.2,.02,.4]
 const a=projectSolid([member,plate],pieces)
 assert.equal(a.boxes.length,4)
 const r=continuum(a,2,1,200,.3,[0,-1,0],4,'Neo-Hookean')
 near(r.elements.reduce((s,e)=>s+e.volume,0),.15*.02+.007*.28+.2*.4*.02)
 plate.holes=[[0,0,10]]
 assert.equal(projectSolid([plate],pieces).excluded.length,1)
}
