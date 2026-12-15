import assert from 'node:assert/strict'
import {elastica,memberReview} from '../client/elastica.js'
import {foldPlan} from '../client/folds.js'
const near=(a,b,t)=>assert(Math.abs(a-b)<t, a+' != '+b)
const tip=(p,h,n=128)=>elastica(1000,1e9,p,h,n).steps.at(-1)
near(tip(0,.1).y_mm,.1/3,2e-6)
const a=tip(0,1000)
near(a.x_mm,943.566,0.01);near(a.y_mm,301.721,0.012)
near(tip(0,-1000).y_mm,-a.y_mm,1e-7)
const b=tip(1000,1000)
assert(b.y_mm>a.y_mm)
near(b.M_Nmm,1000*(b.x_mm+b.y_mm),.001)
assert.throws(()=>tip(2500,1),/limit/)
const plate={lengths:[100,200,100],turns:[90,90],t:4,r:8,k:.4,depth:600,x:0,y:0,z:0,rotation:0}
const v={E:200000,P:10,H:0,fy:355,gamma:1,alpha:.34,classConfirmed:true}
const review=(q,p=plate)=>memberReview(p,foldPlan(p),{...v,...q})
const r=review({})
near(r.criticalKN,r.check.NcrKN,1e-5)
for(const q of [{alpha:null},{classConfirmed:false},{H:1}])assert.equal(review(q).check,null)
assert.equal(review({},{...plate,grid:[2,2,18,50,300]}).check,null)
console.log('passed',a.x_mm,a.y_mm,review({H:1,alpha:null}).steps.at(-1).y_mm)
import {digestNC} from '../client/ncPreview.js'
assert.equal(await digestNC(new TextEncoder().encode('abc')),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
