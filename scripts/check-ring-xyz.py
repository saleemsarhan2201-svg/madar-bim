"""Run against the repository served on localhost:8065. Playwright uses a fresh context."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 t=b.new_page()
 t.goto('http://127.0.0.1:8065/client/space.js')
 print(t.evaluate("""async()=>{
 const {ring}=await import('/scripts/ring.mjs')
 const {mesh}=await import('/client/space.js')
 const {partition}=await import('/client/allModes.js')
 const m=mesh(ring(),{},0)
 if(m.nodes.length!==4000||m.bars.length!==10000||partition(m).groups.size!==1)throw Error('frame')
 const worker=new Worker('/client/modalWorker.js',{type:'module'})
 const start=performance.now()
 const results=await new Promise((resolve,reject)=>{
 worker.onerror=e=>reject(Error(e.message))
 worker.onmessage=({data})=>{
 if(data.error)reject(Error(data.error))
 if(data.result)resolve(data.result.complete)
 }
 worker.postMessage({sectors:100,args:[200,.3,Array(7).fill(100),'FULL3',[[0,.4],[100,.4]],.05,[[0,.2],[100,.2]]],m:{...m,nodes:m.nodes.map(p=>p.toArray()),bars:m.bars.map(({i,j,L,props,axes})=>({i,j,L,props,axes:axes.map(p=>p.toArray())}))}})
 })
 worker.terminate()
 if(results.length!==3)throw Error('axes')
 return [performance.now()-start,...results.map(({base,nodes,levels,local,modes},i)=>{
 if(Math.abs(base-[234.66920664563327,243.125430843313/2,234.66920664563028][i])>1e-6||
 nodes.length!==4000||levels.length!==7||local.length!==(i===1?0:3500)||modes.length!==10500||
 Math.abs(modes.at(-1).percent-100)>1e-6||modes.some((r,j)=>!(r.T>0)||r.T!==results[0].modes[j].T)||
 [...nodes,...levels,...local].some(row=>!row.every(Number.isFinite)))throw Error('axis '+i+' base '+base)
 return [base,modes.length,local.length]
 })]
 }"""))
