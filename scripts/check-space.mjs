import assert from 'node:assert/strict'
import {build} from 'esbuild'
const result=await build({stdin:{contents:"export * from './client/space.js';export * from './client/ncAudit.js'",resolveDir:process.cwd()},bundle:true,format:'esm',write:false})
const {mesh,solve,distribute,boreOrder,verifyNC}=await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].contents).toString('base64'))
function eq(a,b){assert(Math.abs(a-b)<1e-8*Math.max(1,Math.abs(b)),a+' vs '+b)}
const column=[0,0,0,0,.2,4,.3],E=200e6
for(const angle of [0,90]){
 const m=mesh([Object.assign([...column],{angle})],{},0)
 const {u,reactions:r,forces}=solve(m,200,.3,[[0,0,0],[10,-100,20]])
 const [A,i,j]=m.bars[0].props
 eq(u[7],-400/E/A)
 eq(u[6],10*64/(3*E*(angle?j:i)));eq(u[8],20*64/(3*E*(angle?i:j)))
 eq(r[0],-10);eq(r[1],100);eq(r[2],-20);eq(r[3],-80);eq(r[5],40)
 eq(forces[0][6],-100)
}
const two=mesh([column,[0,0,4,0,.2,4,.3]],{},0)
const {report,loads}=distribute(two,[[100,20,5,2],[100,30,8,-1]],60,1,2)
eq(report[0][6],20);eq(report[1][6],40)
eq(solve(two,200,.3,loads).reactions[2],-62)
const frame=[column,[0,5,0,0,.2,4,.3],[1,2.5,4,0,5,.4,.2]]
assert(mesh(frame,{},0).free.length===2)
const m=mesh(frame,{},.21)
eq(m.moves.length,2)
const sol=solve(m,200,.3,distribute(m,[[50,100,10,2]],0,1,0).loads)
eq(sol.reactions[1]+sol.reactions[13],100)
const order=boreOrder([[80,80,10],[10,10,10]])
eq(order[0].i,1)
const nc='ST\nAK\nv 0s 0 0\nv 100s 0 0\nv 100s 100 0\nv 0s 100 0\nv 0s 0 0\nBO\nv 10s 10 10\nv 80s 80 10\nEN'
assert(verifyNC(nc,100,100,order,5,5))
assert(!verifyNC(nc,100,100,order,5.001,5))
assert(!verifyNC(nc.replace('80s','81s'),100,100,order,0,0))
console.log('Space frame, rotated bending, reactions, load distribution, connectivity, NC audit passed')
