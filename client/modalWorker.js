import {nodal} from './nodal.js'
import {factor} from './space.js'
import {auditModes} from './modeAudit.js'
import {cyclic} from './cyclic.js'
import {savedEigen,responseStore} from './modalStore.js'
import {allModes,axisRunner,threeAxes,partition,eigenSteps} from './allModes.js'
import {Vector3} from './three.module.js'
self.onmessage=async({data:{m,args,sectors,file,resume}})=>{
 try{
  m.nodes=m.nodes.map(q=>new Vector3(...q))
  m.bars.forEach(b=>b.axes=b.axes.map(q=>new Vector3(...q)))
  let last=-1
  const notify=value=>{
   const progress=Math.floor(value*100)
   if(progress!==last)self.postMessage({progress:last=progress})
  }
  if(args[3]==='FULL3'){
   const [E,nu,w,,h,d,v]=args
   if(sectors){
    const complete=[0,1,2].map(i=>cyclic(m,E,nu,w,i,i===1?v:h,d,sectors,x=>notify((i+x)/3)))
    self.postMessage({result:{complete}})
    return
   }
   if(!resume||partition(m).groups.size!==1){
    self.postMessage({result:{complete:threeAxes(m,E,nu,w,h,v,d,notify)}})
    return
   }
   const send=data=>self.postMessage(data)
   let store
   try{store=await responseStore(m,args)}
   catch(e){
    send({storageError:e.name})
    send({result:{complete:threeAxes(m,E,nu,w,h,v,d,notify)}})
    return
   }
   try{
    const complete=[]
    for(let i=0;i<3;i++){
     try{complete.push(await store.read(i))}
     catch(e){send({storageError:e.name});complete.push(null)}
    }
    let compute
    if(complete.some(r=>!r)){
     const pairs=await savedEigen(m,E,nu,w,send,eigenSteps)
     compute=axisRunner(m,E,nu,w,h,v,d,notify,null,pairs)
    }
    for(let i=0;i<3;i++){
     const reused=!!complete[i]
     let saved=reused
     if(!reused){
      complete[i]=compute(i)
      try{await store.save(i,complete[i]);saved=true}catch(e){send({storageError:e.name})}
     }
     send({responseAxis:i,reused,saved,progress:Math.floor(100*(i+1)/3)})
    }
    send({result:{complete}})
   }finally{store.close()}
   return
  }
  if(args[3]==='RITZ3'){
   const [E,nu,w,,horizontal,damping,vertical]=args,solve=factor(m,E,nu)
   let count=0
   const tick=()=>notify(++count/577)
   const quick=[0,1,2].map(i=>nodal(m,E,nu,w,i,i===1?vertical:horizontal,damping,{solve,tick}))
   self.postMessage({result:{quick}})
   return
  }
  const result=file?await auditModes(m,...args.slice(0,6),file,notify,args[6]):sectors?cyclic(m,...args,sectors,notify):allModes(m,...args,notify)
  self.postMessage({result})
 }catch(e){self.postMessage({error:e.message})}
}
