import {cyclePeak,panel} from '../client/shellFE.js'
import assert from 'node:assert/strict'
for(let k=0;k<20;k++){
 const a=[Math.sin(k),4-k,.75],b=[2,Math.cos(k),4]
 let max=0
 for(let i=0;i<10000;i++){
  const t=Math.PI*i/10000
  const [x,y,z]=a.map((v,j)=>v*Math.cos(t)-b[j]*Math.sin(t))
  max=Math.max(max,Math.sqrt(x*x+y*y-x*y+3*z*z))
 }
 assert(Math.abs(max-cyclePeak(a,b))<1e-6)
}
const s={w:12,l:8,h:3,x:0,y:0,z:0,mm:12,density:7850,cut:[[.1,.2],[.7,.15],[.6,.6]]}
const r=panel(s,200,.3,1,8)
assert(r.stresses.every((v,i)=>Math.abs(v-r.harmonicStress[i])<1e-7))
assert(r.faceResults.length===r.stresses.length*2)
console.log('20 phase sweep comparisons, zero frequency, two faces passed')
