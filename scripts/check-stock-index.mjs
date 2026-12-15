import assert from 'node:assert/strict'
import {inventory,planBars} from '../client/cutting.js'
import {matPlan} from '../client/autoMat.js'
const slab=Object.assign([3,0,0,0,4,.2,4],{mark:1,matRule:[30,12,150,2,200]})
const wall=Object.assign([3,0,0,0,4,3,.2],{role:'wall',mark:2,matRule:[30,16,150,1]})
const {bars}=inventory([slab,wall],()=>[])
assert.equal(bars.length,matPlan(slab).count+matPlan(wall).count)
assert.equal(new Set(bars.map(b=>b.id)).size,bars.length)
assert(bars.some(b=>b.id==='P2-M1-Y1'))
assert(bars.some(b=>b.id==='P1-M2-Z1'))
let seed=42
for(let run=0;run<40;run++){
 const list=Array.from({length:500},(_,id)=>({id,section:'A',length:100*(1+((seed=seed*16807%2147483647)%125))}))
 const expected=[]
 for(const p of list.slice().sort((a,b)=>b.length-a.length)){
 if(p.length>11980)continue
 let bin
 for(const b of expected)if(b.left>=p.length&&(!bin||b.left<bin.left))bin=b
 if(!bin){bin={left:11980,ids:[]};expected.push(bin)}
 bin.left=Math.max(0,bin.left-p.length-3);bin.ids.push(p.id)
 }
 const {stock}=planBars(list,12000,3,10)
 assert.deepEqual(stock.map(b=>({left:b.left,ids:b.parts.map(p=>p.id)})),expected)
}
const big=Array.from({length:50000},(_,id)=>({section:'A',id,length:6050+id%200}))
console.time('50k')
assert.equal(planBars(big,12000,3,0).stock.length,50000)
console.timeEnd('50k')
