import assert from 'node:assert/strict'
import {opening,surface,shellOBJ,meshData,shellDXF} from '../client/shell.js'
const base={x:0,y:5,z:0,w:12,h:3,l:8,mm:12,cut:[]}
for(const type of ['ellipse','rounded'])for(const angle of [0,15,32,90,-45])for(const radius of [0,230]){
 const cut=opening(base,type,6000,4000,2500,1400,radius,angle)
 const s={...base,cut},uv=meshData(s).uv
 let sum=0
 for(let j=0;j<uv.length;j+=6){
 const [a,b,c,d,e,f]=uv.slice(j,j+6)
 sum+=Math.abs((c-a)*(f-b)-(e-a)*(d-b))/2
 }
 const {net,width}=surface(s)
 assert(Math.abs(sum*width*8-net)<1e-7)
 const ref=type==='ellipse'?Math.PI*2.5*1.4/4:3.5-(4-Math.PI)*(radius/1000)**2
 assert(Math.abs((width*8-net)/ref-1)<.003)
 assert(shellDXF(s).includes('LWPOLYLINE'))
 const edges=new Map()
 for(const line of shellOBJ(s).split(/\r?\n/))if(line.startsWith('f ')){
 const ids=line.split(' ').slice(1)
 ids.forEach((id,i)=>{const key=[id,ids[(i+1)%3]].sort().join('/');edges.set(key,(edges.get(key)||0)+1)})
 }
 assert(edges.size>0&&[...edges.values()].every(n=>n===2),type+' '+angle)
}
assert.throws(()=>opening(base,'ellipse',0,0,2000,1000,0,0))
assert.throws(()=>opening(base,'rounded',5000,2000,300,400,180,0))
