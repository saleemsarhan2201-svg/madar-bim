"""Run against the repository served on localhost:8065. Playwright uses a fresh context."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 t=b.new_page()
 t.goto('http://127.0.0.1:8065/client/space.js')
 print(t.evaluate("""async()=>{
 const {mesh}=await import('/client/space.js')
 const {clearMatrices}=await import('/client/modalStore.js')
 const rows=Array.from({length:40},(_,i)=>[0,0,i,0,.2,1,.2])
 const m=mesh(rows,{},0)
 function run(resume,weight=100,interrupt=false,vertical=.2,horizontal=.4,damping=.05){
 return new Promise((resolve,reject)=>{
 const w=new Worker('/client/modalWorker.js',{type:'module'})
 let used=0,restored=[]
 w.onerror=e=>reject(Error(e.message))
 w.onmessage=({data})=>{
 if(data.error)reject(Error(data.error))
 if(data.responseAxis!=null){
  if(data.reused)restored.push(data.responseAxis)
  if(interrupt==='axis'+data.responseAxis){w.terminate();resolve(data.responseAxis);return}
 }
 if(data.stage!=null){
  if(data.restored)used=data.total
  if(interrupt===data.stage){w.terminate();resolve(data.stage);return}
 }else if(data.total){
  used=data.reused
  if(interrupt===true){w.terminate();resolve(data.done);return}
 }
 if(data.result){w.terminate();resolve([used,data.result.complete.map(r=>r.base),restored])}
 }
 w.postMessage({resume,args:[200,.3,Array(40).fill(weight),'FULL3',[[0,horizontal],[100,horizontal]],damping,[[0,vertical],[100,vertical]]],m:{...m,nodes:m.nodes.map(q=>q.toArray()),bars:m.bars.map(({i,j,L,axes,props})=>({i,j,L,axes:axes.map(q=>q.toArray()),props}))}})
 })
 }
 const stopped=await run(true,100,true),phase1=await run(true,100,1)
 async function snapshot(){
  return new Promise((resolve,reject)=>{
   const req=indexedDB.open('madar-flex-v1')
   req.onsuccess=()=>{
    const db=req.result,tx=db.transaction('columns','readonly'),s=tx.objectStore('columns')
    const keys=s.getAllKeys(),values=s.getAll()
    tx.oncomplete=()=>{
     db.close()
     const meta=values.result[keys.result.indexOf('eigen')]
     const count=meta.chunks.filter(c=>c[1]==='upper').reduce((sum,c)=>sum+values.result[keys.result.indexOf(c[0])].length,0)
     resolve({count,keys:keys.result.length,expected:meta.chunks.length+1})
    }
    tx.onabort=()=>reject(tx.error)
   }
  })
 }
 const a=await snapshot()
 if(a.count!==120*121/2||a.keys!==a.expected)throw Error('Upper checkpoint '+JSON.stringify(a))
 const phase2=await run(true,100,2)
 const b=await snapshot()
 if(b.count!==0||b.keys!==b.expected)throw Error('Stale checkpoint')
 const interrupted=await run(true,100,'axis0')
 const first=await run(true),second=await run(true),direct=await run(false)
 await new Promise((resolve,reject)=>{
  const req=indexedDB.open('madar-flex-v1')
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('columns','readwrite'),s=tx.objectStore('columns')
   const get=s.get('response-1')
   get.onsuccess=()=>{const record=get.result;record.result.base=-1;s.put(record,'response-1')}
   tx.oncomplete=()=>{db.close();resolve()}
   tx.onabort=()=>reject(tx.error)
  }
 })
 const repaired=await run(true)
 if(repaired[2].join()!=='0,2'||repaired[1][1]!==direct[1][1])throw Error('corrupted response accepted')
 const v=await run(true,100,false,.3),h=await run(true,100,false,.3,.2),d=await run(true,100,false,.3,.2,.04)
 const changed=await run(true,101)
 if(interrupted!==0||!first[2].includes(0)||second[2].join()!=='0,1,2'||v[2].join()!=='0,2'||h[2].join()!=='1'||d[2].length||changed[2].length)throw Error('axis reuse '+JSON.stringify({first,second,v,h,d,changed}))
 if(Math.abs(v[1][1]/first[1][1]-1.5)>1e-7||Math.abs(h[1][0]/first[1][0]-.5)>1e-7)throw Error('stale response')
 await clearMatrices()
 const cleared=await run(true,101)
 if(phase1!==1||phase2!==2||first[0]<stopped||second[0]!==0||changed[0]||cleared[0]||cleared[2].length||JSON.stringify(first[1])!==JSON.stringify(direct[1])||JSON.stringify(second[1])!==JSON.stringify(direct[1]))throw Error('resume')
 return [stopped,first,second,direct,changed,cleared]
 }"""))
