import assert from 'node:assert/strict'
import * as T from '../client/three.module.js'
import {solid,hitsBox,hitsSolid} from '../client/loftClash.js'
import {massCenter,loadShares} from '../client/loftWeight.js'
import {shopLoft,checkedSTL} from '../client/loftShop.js'
import {loft} from '../client/loft.js'
import {caseLoads} from '../client/frameCases.js'
const sample=(x,w,inset=0,y=0)=>({stations:[[y,x,0,w,w,0],[y+1000,x,0,w,w,0]],n:4,inset})
const item=sample(0,1000,100),shell=solid(item)
const box=(x,size=.02)=>({center:new T.Vector3(x,.5,0),halfSize:new T.Vector3(size,size,size),rotation:new T.Matrix3()})
assert(!hitsBox(shell,box(0)))
assert(hitsBox(shell,box(.45)))
assert(hitsBox(shell,box(.5)))
assert(hitsBox(shell,box(0,2)))
assert(!hitsBox(shell,box(.55)))
assert(!hitsSolid(shell,solid(sample(0,300))))
assert(hitsSolid(shell,solid(sample(450,30,0,100))))
assert(hitsSolid(shell,solid(sample(500,100))))
assert(!hitsSolid(shell,solid(sample(900,300))))
const physical=massCenter(item)
const near=(x,y)=>assert(Math.abs(x-y)<1e-8,x+' vs '+y)
near(physical.volume,.36);near(physical.center.y,.5);near(physical.center.x,0)
const nodes=[[-1,0,-1],[1,0,-1],[0,0,1],[0,0,0]].map(p=>new T.Vector3(...p))
const w=loadShares(physical,1000,nodes,[1,2,3],'L1')
const sum=f=>w.reduce((s,[,id,,fy])=>s+fy*f(nodes[id-1]),0)
near(sum(()=>1),-3.530394);near(sum(p=>p.x),0);near(sum(p=>p.z),0)
near(loadShares(physical,1000,nodes,[4],'L1')[0][3],-3.530394)
for(const ids of [[1],[1,2],[1,1,3],[0],[9]])assert.throws(()=>loadShares(physical,1000,nodes,ids,'L1'))
assert.throws(()=>loadShares(massCenter(sample(2000,100)),1000,nodes,[1,2,3],'L1'))
const load=caseLoads({nodes,floors:[]},[],0,1,w,{nodes},0,[1.5,0,0,0,0,0])
near(load.reduce((s,p)=>s+p[1],0),-3.530394*1.5)
const bad=loft(item.stations,4,100);bad.faces.pop();assert.throws(()=>checkedSTL(bad))
const bundle=new Map(await shopLoft(item,'L1'))
assert(bundle.get('S2.dxf').includes('VOID_MM'))
assert(bundle.get('L1.stl').includes('endsolid'))
assert.equal(JSON.parse(bundle.get('manifest.json')).entries.length,bundle.size-1)
import {mesh,solve} from '../client/space.js'
const frame=mesh([[0,0,0,0,.2,4,.3]],{},0)
const roof=massCenter(sample(0,1000,100,4000))
const base=loadShares(roof,1000,frame.nodes,[2],'L1')
const vectors=caseLoads(frame,[[0,0,0,0]],0,1,base,frame,0,[1.5,0,0,0,0,0])
const solution=solve(frame,200,.3,vectors)
near(solution.reactions[1],3.530394*1.5)
near(solution.u[7],-3.530394*1.5*4/(200e6*.06))
const inclined={stations:[[0,0,0,100,100,0],[1000,200,0,100,100,0]],n:4,inset:0}
const shifted=massCenter(inclined)
near(shifted.center.x,.1)
const offset=loadShares(shifted,1000,nodes,[1,2,3],'L2')
near(offset.reduce((v,[,i,,f])=>v+f*nodes[i-1].x,0),-.00980665)
assert(hitsSolid(shell,solid(sample(450,30,0,0))))
const middle=sample(450,20,0,300);middle.stations[1][0]=700
assert(hitsSolid(shell,solid(middle)))
