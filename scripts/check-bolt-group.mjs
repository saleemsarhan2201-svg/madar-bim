import assert from 'node:assert/strict'
import {boltLoad,diagram} from '../client/boltGroup.js'
const p=[7,0,0,0,0,0,0,null,[0,0,0,0,0,0,2,2,100,100]]
const run=(...v)=>boltLoad(p,v)
assert.equal(run(12,16,0,0,0).peak[5],5)
const pure=run(0,0,0,0,2)
assert.equal(pure.J,20000)
assert.deepEqual(pure.data[0].slice(0,5),[1,-50,-50,5,-5])
assert.deepEqual(run(0,20,100,0,0),run(0,20,0,0,2))
assert.equal(run(0,20,100,0,-2).peak[5],5)
assert(!diagram(run(0,0,0,0,0)).includes('NaN'))
p[0]=5
for(let i=1;i<=6;i++)for(let j=1;j<=6;j++){
 p[8][6]=i;p[8][7]=j
 if(i*j===1){assert.throws(()=>run(0,0,0,0,2));continue}
 assert(run(-23,14,123,-75,2).err.every(x=>Math.abs(x)<1e-10))
}
import {combinedBolts} from '../client/boltGroup.js'
p[8][6]=p[8][7]=2
const shear=run(40,0,0,0,0)
const check=combinedBolts(shear,[40,100,1.25,.4,1,1.25])
assert.equal(check.rows[0][0],10)
assert(Math.abs(check.rows[0][4]-15.36)<1e-9)
assert(Math.abs(check.ratio-10/15.36)<1e-9)
assert(combinedBolts(shear,[240,100,1.25]).ratio>1)
for(const v of [[0,100,1,.4,1.2,1],[400,100,1,.4,1,1],[-1,100,1]])assert.throws(()=>combinedBolts(shear,v))
