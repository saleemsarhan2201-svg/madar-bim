import {properties,group,analyzeMember} from '../client/member.js'
import {foldPlan} from '../client/folds.js'
import assert from 'node:assert/strict'
const near=(x,y)=>assert(Math.abs(x-y)<1e-6*Math.max(1,Math.abs(y)),x+' vs '+y)
const rect=[[0,0],[100,0],[100,10],[0,10]]
for(const angle of [0,.37,1.2]){
 const c=Math.cos(angle),s=Math.sin(angle)
 const a=properties(rect.map(([x,y])=>[c*x-s*y,s*x+c*y]))
 near(a.A,1000);near(a.Imin,100*1000/12);near(a.Imax,10*1e6/12)
}
const p={lengths:[100,200,100],turns:[90,-90],t:4,r:8,k:.4,depth:600,x:0,y:0,z:0,rotation:0,grid:[2,2,18,50,300]}
const plan=foldPlan(p)
const loads={E:200000,K:1,N:10,Mx:0,My:0,Vx:6,Vz:-3,M:2}
const r=analyzeMember(p,plan,loads)
near(r.gross.A-r.net.A,144)
near(r.netMPa[0],10000/r.net.A)
near(r.bends[1].limits[1],r.netMPa[0])
near(r.eulerKN,4*analyzeMember(p,plan,{...loads,K:2}).eulerKN)
near(r.force.reduce((a,b)=>a+b.fx,0),6)
near(r.force.reduce((a,b)=>a+b.fz,0),-3)
near(r.force.reduce((a,b)=>a+(b.x-50)*b.fz-(b.z-300)*b.fx,0),2000)
assert.throws(()=>group([[1,1]],0,0,1))
const test=analyzeMember({...p,turns:[]},{outline:rect,holes:[]},{...loads,N:0,Mx:1})
near(test.grossMPa[0],-600);near(test.grossMPa[1],600)
console.log('member checks passed')
