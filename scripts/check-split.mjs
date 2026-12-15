import assert from 'node:assert/strict'
import {splitLoft} from '../client/loftSplit.js'
import {stack} from '../client/finiteStrain.js'
import {checkedSTL} from '../client/loftShop.js'
for(const n of [4,64])for(const inset of [0,30]){
 const item={stations:[[0,0,0,400,300,0],[1000,15,10,420,290,20],[2100,80,10,600,310,45]],n,inset}
 const a=splitLoft(item,[1000])
 assert(Math.abs(a.delta)<1e-10)
 assert.deepEqual(stack(a.parts),item)
 const b=splitLoft(item,[1700,300,1000])
 assert.equal(b.parts.length,4)
 assert.deepEqual(b.parts[0].stations.at(-1),[300,4.5,3,406,297,6])
 for(const m of b.models)assert(checkedSTL(m))
 for(const levels of [[0],[2100],[100,100],[NaN],[]])assert.throws(()=>splitLoft(item,levels))
}
