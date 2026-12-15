import assert from 'node:assert/strict'
import {shopChanges} from '../client/impact.js'
const plate=(hole,grade='S355')=>Object.assign([4,0,0,0,.4,.45,.016,null,[0,0,0,400,450,16]],{mark:1,grade,holes:[[hole,0,20]]})
const beam=(x,l)=>Object.assign([1,x,1,0,l,.2,.1,'IPE 200'],{mark:3,grade:'S355'})
assert.equal(shopChanges([beam(0,2)],[beam(2,2)]).length,0)
assert.equal(shopChanges([beam(0,2)],[beam(2,3)])[0][1],'Size mm')
assert.equal(shopChanges([plate(1)],[plate(2)])[0][1],'Holes')
assert.equal(shopChanges([plate(1)],[plate(1,'S235')])[0][1],'Grade')
assert.equal(shopChanges([plate(1)],[])[0][1],'REMOVE')
console.log('Shop impact passed')
