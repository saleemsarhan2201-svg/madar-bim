import assert from 'node:assert/strict'
import {compareVolume} from '../client/volumeWorker.js'
import {volumeMesh} from '../client/volumeFE.js'
const size=process.env.STRESS?40:4
const item={n:4,inset:0,stations:Array.from({length:size},(_,i)=>[100*i,0,0,400,300,0])}
const levels=[]
const result=compareVolume({item,id:'L1',k:3,steps:8,E:200,nu:0,force:[0,-100,0]},l=>levels.push(l))
assert.deepEqual(levels,[8,16])
const [,n,c,max]=result.summary[1]
assert.equal(n,16*(1+(size-1)*16))
assert(Math.abs(max-100*(size-1)*100/(200e6*.12))<1e-7)
assert.equal((await result.file.text()).split('\n').length,n+c+7)
assert.throws(()=>volumeMesh({...item,stations:Array.from({length:41},(_,i)=>[i*100,0,0,400,300,0])},3,16),/10000/)
console.log(result.summary,result.file.size)
