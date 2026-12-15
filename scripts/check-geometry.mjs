import assert from 'node:assert/strict'
import * as T from '../client/three.module.js'
import {OBB} from '../client/obb.js'
import {candidates} from '../client/accelerate.js'
import {inventory,planSheets,planBars} from '../client/cutting.js'
import {extend} from '../client/sections.js'
let seed=8521
const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2**32)
const hit=(a,b)=>a.box.intersectsOBB(b.box)
for(let n=0;n<100;n++){
 const model=Array.from({length:80},()=>Array.from({length:random()>.5?1:3},()=>{
 const r=new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(random()*6,random()*6,random()*6)))
 return {box:new OBB(new T.Vector3(random()*16,random()*16,random()*16),new T.Vector3(.02+random(),.01+random(),.1+random()*4),r)}
 }))
 const brute=[]
 for(let i=0;i<model.length;i++)for(let j=i+1;j<model.length;j++)if(model[i].some(a=>model[j].some(b=>hit(a,b))))brute.push(i+':'+j)
 const fast=candidates(model,hit).map(([a,b])=>Math.min(a,b)+':'+Math.max(a,b))
 assert.deepEqual(fast.sort(),brute.sort())
}
const rows=['S355J2','S235JR','S355J2'].flatMap((grade,i)=>[
 Object.assign([1,0,0,0,2,.2,.1,'IPE 200'],{grade,mark:1+i}),
 Object.assign([4,0,0,0,.2,.2,.02,null,[0,0,0,200,200,20]],{grade,mark:4+i})])
const {bars,plates}=inventory(rows,()=>[])
assert.equal(planBars(bars,12000,3,0).stock.length,2)
assert.equal(planSheets(plates,1500,3000,3,0,true).stock.length,2)
console.log('100 randomized clash comparisons and grade separation passed')
