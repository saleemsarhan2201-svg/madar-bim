import {solve} from './space.js'
import {Vector3} from './three.module.js'
import {solveFrame} from './frameNewton.js'
self.onmessage=({data:{m,E,nu,loads,steps}})=>{
 try{
  for(const bar of m.bars)bar.axes=bar.axes.map(v=>new Vector3(v.x,v.y,v.z))
  const result=steps===0?solve(m,E,nu,loads):solveFrame(m,E,nu,loads,steps,(step,total)=>self.postMessage({step,total}))
  self.postMessage({result})
 }catch(e){self.postMessage({error:e.message})}
}
