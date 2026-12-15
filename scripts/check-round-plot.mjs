import assert from 'node:assert/strict'
import {roundPlot} from '../client/roundPlot.js'
const key='P1/H1'
const rounds=[-.3,null,.2,0].map((delta,i)=>({centerTolerance:0,diameterTolerance:.2,values:delta===null?[]:[{key,delta,offset:0,outside:i===0}]}))
const {svg,csv}=roundPlot(key,rounds)
assert.equal(svg.match(/<circle /g).length,6)
assert.equal(svg.match(/stroke-width="2"/g).length,2)
assert.equal(svg.match(/fill="#b22537"><title>/g).length,1)
assert(csv.includes('P1/H1,2,MISSING,,,'))
assert(csv.includes('P1/H1,1,OUT,0,-0.3'))
for(const input of [rounds,[rounds[1]],Array(20).fill(rounds[3])])assert(!/NaN|Infinity/.test(roundPlot(key,input).svg))
assert.throws(()=>roundPlot('<script>',rounds))
