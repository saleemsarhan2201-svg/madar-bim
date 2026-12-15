import {build} from 'esbuild'
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const result=await build({entryPoints:['client/space.js'],bundle:true,format:'esm',write:false})
const {mesh,element}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
const rows=[],points=[]
function bar([x,y,z],[a,b,c]){
 const dx=a-x,dy=b-y,dz=c-z,h=.19+(rows.length%13)*.002
 rows.push(Object.assign([1,(a+x)/2,(b+y-h)/2,(c+z)/2,Math.hypot(dx,dy,dz),h,.14],{pitch:Math.atan2(dy,Math.hypot(dx,dz))*180/Math.PI,angle:-Math.atan2(dz,dx)*180/Math.PI}))
}
for(let i=0;i<40;i++)for(let j=0;j<10;j++){
 const x=i*5+.3*Math.sin(j+i),z=5*j+.13*Math.cos(i*3-j)
 const a=[x,3,z],b=[x+.15*Math.sin(i+j),6,z+.3*Math.cos(j)]
 points.push([a,b])
 for(let k=0;k<8;k++)bar([x+1.4*Math.cos(k*.785398),0,z+1.2*Math.sin(k*.785398)],a)
 bar(a,b)
 for(const offset of [i?10:0,j?1:0])if(offset){
  const [c,d]=points[points.length-1-offset]
  bar(c,a);bar(d,b)
 }
}
for(let delta=1;delta<50&&rows.length<10000;delta++){
 for(let i=0;i<points.length&&rows.length<10000;i++)for(const sign of [-1,1]){
  const j=i+sign*delta
  if(!points[j]||Math.abs(i%10-j%10)>3||rows.length===10000)continue
  bar(points[i][0],points[j][1])
 }
}
const model=mesh(rows,{},0)
assert.equal(model.nodes.length,4000);assert.equal(model.bars.length,10000)
assert.equal(model.fixed.length,3200);assert.equal(model.free.length,0)
const prefix=process.argv[2]
writeFileSync(prefix+'.json',JSON.stringify({version:2,parts:rows,metadata:rows.map(({pitch})=>({pitch})),angles:rows.map(p=>p.angle)}))
const entries=model.bars.map(b=>[b.i,b.j,...element(b,200e6,.3).global.map(r=>Array.from(r))])
writeFileSync(prefix+'-ref.json',JSON.stringify({entries,fixed:model.fixed,floors:model.floors,n:model.nodes.length}))
