import {rectangleChecks} from '../client/verification.js'
import assert from 'node:assert/strict'
const p=Object.assign([0,0,0,0,.2,3,.4],{mark:1,grade:'S355'})
const f=[14200,0,0,0,710,0,-14200,0,0,0,-710,0]
const check=()=>rectangleChecks([{p}],[f],355,1,'P1,1,50000,50000')
assert(Math.abs(check()[0][11]-1065)<1e-8)
assert(Math.abs(check()[0][12]-2/3)<1e-9)
f[4]=1200;assert.equal(check()[0][13],'OVER')
f[1]=6000;assert.match(check()[0][13],/NOT CHECKED/)
f[1]=0;f[5]=200;assert.match(check()[0][13],/NOT CHECKED/)
p.holes=[[1,1,20]];assert.throws(check)
console.log('Reduced moment, exceedance and exclusions passed')
