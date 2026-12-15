import assert from 'node:assert/strict'
import {loft} from '../client/loft.js'
import {sliceAt,cutSVG,cutDXF,cutFiles} from '../client/loftCuts.js'
import {zip} from '../client/packet.js'
const near=(x,y)=>assert(Math.abs(x-y)<1e-7*Math.max(1,Math.abs(y)),x+' vs '+y)
const box=loft([[-100,50,60,600,400,0],[100,70,80,600,400,0]],4,50)
for(const y of [-100,0,100]){
 const s=sliceAt(box,y)
 near(s.area,90000);near(s.perimeter,3600);near(s.x,60+y/10);near(s.z,70+y/10)
 assert.equal(s.loops.length,2)
 assert(cutSVG(s).includes('evenodd'))
 assert.equal(cutDXF(s).split('POLYLINE').length,3)
}
for(const n of [4,32,128])for(const inset of [0,15]){
 const m=loft([[0,0,0,450,620,0],[1000,80,10,300,360,50],[1800,100,80,810,190,10]],n,inset)
 let vol=0
 for(let i=0;i<1800;i+=100)vol+=100*(sliceAt(m,i).area+4*sliceAt(m,i+50).area+sliceAt(m,i+100).area)/6
 near(vol,m.volume)
}
for(const levels of [[],[101],[-101],[NaN],Array(51).fill(1)])assert.throws(()=>cutFiles(box,levels))
const files=cutFiles(box,Array.from({length:50},(_,i)=>i))
assert.equal(files.length,101)
assert(files.at(-1)[1].includes('S1,0,90000,3600,60,70'))
assert(zip(files))
