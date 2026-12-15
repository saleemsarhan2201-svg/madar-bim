import assert from 'node:assert/strict'
import {panel} from '../client/shellFE.js'
import {surface,shellDXF} from '../client/shell.js'
import {compareDXF} from '../client/shellExchange.js'
const s={w:12,l:8,h:3,x:0,y:0,z:0,mm:12,density:7850,cut:[[.17,.3],[.6,.3],[.6,.71],[.17,.71]]}
const dxf=shellDXF(s)
assert.equal(compareDXF(s,dxf),0)
assert.equal(compareDXF(s,dxf.replace('20\r\n0\r\n','20\r\n2\r\n')),2)
assert.throws(()=>compareDXF(s,dxf.replace('70\r\n1\r\n','70\r\n0\r\n')))
assert.throws(()=>compareDXF(s,dxf.replace('70\r\n4','70\r\n1')))
for(const n of [4,6,8,10]){
 const r=panel(s,200,.3,1,n)
 assert(Math.abs(r.totalArea-surface(s).volume/.012)<1e-8)
 assert(r.w.every((v,i)=>Math.abs(Math.abs(v)-r.amplitude[i])<1e-9))
 assert(!r.elements.some(([i,j])=>r.xs[i]>=.17&&r.xs[i]<.6&&r.ys[j]>=.3&&r.ys[j]<.71))
}
const run=(p,d)=>panel(s,200,.3,p,8,12,d)
const a=run(1,.03),b=run(-2,.03)
assert(a.amplitude.every((v,i)=>Math.abs(2*v-b.amplitude[i])<1e-8))
assert.throws(()=>panel({...s,cut:[[0,0],[0,1],[.5,.5]]},200,.3,1,8))
console.log('Cut integration, harmonic scaling, zero frequency and CAM return passed')
for(const cut of [
 [[.25,.25],[.7,.25],[.7,.45],[.45,.45],[.45,.75],[.25,.75]],
 [[.2,.6],[.4,.6],[.4,.2],[.6,.2],[.6,.6],[.8,.6],[.8,.8],[.2,.8]]
]){
 const item={...s,cut}
 for(const n of [6,8,10]){
  const r=panel(item,200,.3,1,n,12,.02)
  assert(Math.abs(r.totalArea-surface(item).volume/.012)<1e-8)
  const scan=r.scan(0,24)
  assert(Math.abs(scan.find(([f])=>f===12)[1]-Math.max(...r.amplitude))<1e-8)
  assert(Math.abs(scan[0][1]-Math.max(...r.w.map(Math.abs)))<1e-8)
  assert.throws(()=>r.scan(2,1))
 }
}
console.log('L + T area, static and harmonic sweep checks passed')
for(const cut of [s.cut.slice(1),[[.1,.1],[.7,.3],[.3,.5],[.6,.8],[.2,.7]],...[1,.6].map(f=>Array.from({length:48},(_,i)=>[.5+.14*Math.cos(i*Math.PI/24),.5+.24*f*Math.sin(i*Math.PI/24)]))]){
 const item={...s,cut}
 for(const n of [4,6,8,10]){
  const r=panel(item,200,.3,1,n)
  assert(Math.abs(r.totalArea-surface(item).volume/.012)<1e-8)
  assert(r.freq.every(x=>x>0))
 }
}
console.log('16 immersed cut tests passed')
