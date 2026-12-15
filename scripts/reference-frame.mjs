import {ring} from './ring.mjs'
import {build} from 'esbuild'
import {writeFileSync} from 'node:fs'
const result=await build({entryPoints:['client/space.js'],bundle:true,format:'esm',write:false})
const {mesh,element,solve}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
const [file,n]=process.argv.slice(2)
const [cols,levels,count]=+n===3000?[6,100,9000]:[8,100,10000]
const rows=[]
for(let i=0;i<cols;i++)for(let j=0;j<5;j++)for(let k=0;k<levels;k++){
 if(k)rows.push([0,i,k-1,j,.2,1,.2])
 if(i)rows.push([1,i-.5,k-.1,j,1,.2,.2])
 if(j&&(+n===3000||k%2))rows.push([2,i,k-.1,j-.5,.2,.2,1])
}
for(let k=0;k<levels-1;k++)for(let i=0;i<cols-1;i++)for(let j=0;j<5&&rows.length<count;j++)rows.push(Object.assign([1,i+.5,k+.4,j,Math.SQRT2,.2,.2],{pitch:45}))
if(process.argv[4]==='ring')rows.splice(0,rows.length,...ring())
const m=mesh(rows,{},0)
if(m.nodes.length!==+n||m.bars.length!==count)throw Error('Fixture size')
if(process.argv[4]!=="ring"){
const resultStatic=solve(m,200,.3,m.nodes.map(v=>[0,v.y===99?-1:0,0]))
const force=m.fixed.reduce((s,i)=>s+resultStatic.reactions[6*i+1],0)
if(Math.abs(force-m.fixed.length)>1e-6)throw Error("Equilibrium")
console.log("Static equilibrium",m.nodes.length,m.bars.length,force)
}
const entries=m.bars.map(bar=>[bar.i,bar.j,...element(bar,200e6,.3).global.map(r=>Array.from(r))])
writeFileSync(file,JSON.stringify({entries,fixed:m.fixed,floors:m.floors,n:+n}))
