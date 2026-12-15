"""Compare all directly extracted modes and nodal peaks with SciPy. Serve the repository on localhost:8064."""
import time,os,sys,subprocess,tempfile,numpy as np
from pathlib import Path
from playwright.sync_api import sync_playwright
with tempfile.TemporaryDirectory() as d, sync_playwright() as p:
 levels=int(os.environ.get("LEVELS",16))
 assert 5<=levels<=100
 folder=Path(d)
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 t=b.new_page()
 t.goto('http://127.0.0.1:8064/client/space.js')
 js="""async()=>{
 const {mesh,element}=await import('/client/space.js')
 const n=LEVELS*40
 """+'\n'.join(open('scripts/reference-frame.mjs').read().split('const [file,n]=process.argv.slice(2)')[1].split('if(process.argv[4]')[0].splitlines())+"""
 if(ASYMMETRIC)rows.find(r=>r[0]===0)[4]=.237
 const m=mesh(rows,{},0)
 if(m.nodes.length!==n||m.bars.length!==levels*100||m.free.length||m.fixed.length!==40)throw Error('Unexpected fixture')
 const entries=m.bars.map(bar=>[bar.i,bar.j,...element(bar,200e6,.3).global.map(r=>Array.from(r))])
 const horizontal=[[0,.13],[.05,.46],[.2,.55],[.35,.24],[2,.08],[100,.005]]
 const vertical=[[0,.17],[.02,.35],[.1,.23],[.5,.09],[100,.001]]
 await window.save(JSON.stringify({entries,fixed:m.fixed,floors:m.floors,n,horizontal,vertical,xyz:m.nodes.map(p=>p.toArray())}))
 const run=async(repeat)=>{
 const reused=[]
 const w=new Worker('/client/modalWorker.js',{type:'module'})
 const res=await new Promise((resolve,reject)=>{
 w.onerror=e=>reject(Error(e.message))
 w.onmessage=({data})=>{
 if(data.reused)reused.push(data.responseAxis)
 if(data.storageError)console.log('Storage issue',data.storageError)
 if(repeat&&data.stage!=null){w.terminate();reject(Error('Missing cached axis'));return}
 if(data.error)reject(Error(data.error))
 if(data.stage!=null)console.log('stage',data.stage,data.done)
 if(data.progress%10===0&&!data.total&&data.phase==null)console.log('progress',data.progress)
 if(data.result)resolve(data.result.complete)
 }
 w.postMessage({resume:true,args:[200,.3,Array(LEVELS-1).fill(100),'FULL3',horizontal,.05,vertical],m:{...m,nodes:m.nodes.map(q=>q.toArray()),bars:m.bars.map(({i,j,L,axes,props})=>({i,j,L,axes:axes.map(q=>q.toArray()),props}))}})
 })
 w.terminate()
 if(repeat&&reused.join()!=='0,1,2')throw Error('Incomplete cache')
 if(res.some(r=>r.blocks>1||Math.abs(r.modes.at(-1).percent-100)>1e-5))throw Error('Connectivity / mass')
 return res.map(r=>({base:r.base,levels:r.levels,local:r.local,T:r.modes.map(x=>x.T),peaks:r.nodes.map(row=>row.slice(4))}))
 }
 window.repeatAnalysis=()=>run(true)
 return run(false)
 }"""
 import json
 t.on('console',lambda msg:print(round(time.monotonic()-start,2),msg.text,flush=True))
 t.expose_function('save',lambda s:(folder/'frame.json').write_text(s))
 start=time.monotonic()
 result=t.evaluate(js.replace('ASYMMETRIC','true' if os.getenv('ASYMMETRIC') else 'false').replace('LEVELS',str(levels)).replace('[8,100,10000]',f'[8,{levels},{levels*100}]'))
 print('Browser seconds',time.monotonic()-start,flush=True)
 (folder/'direct.json').write_text(json.dumps(result))
 if os.getenv('SAVE_DIRECT'):Path(os.environ['SAVE_DIRECT']).write_text(json.dumps(result))
 subprocess.run([sys.executable,'scripts/reference-modes.py',folder/'frame.json',folder/'T',folder/'ref'],check=True)
 assert len(result)==3
 for axis,row in zip('XYZ',result):
  ref=np.load(folder/('ref'+axis+'.npz'))
  assert len(row['T'])==120*(levels-1) and len(row['peaks'])==40*levels
  for key in ['base','T','peaks','levels']:
   np.testing.assert_allclose(row[key],ref[key],rtol=1e-7,atol=1e-9)
  if axis!='Y':
   assert len(row['local'])==40*(levels-1)
   np.testing.assert_allclose(row['local'],ref['local'],rtol=1e-7,atol=1e-9)
  else:assert row['local']==[]
  print(axis,'passed',row['base'], 'peak error mm',np.max(abs(ref['peaks']-row['peaks'])))

 start=time.monotonic()
 cached=t.evaluate('()=>window.repeatAnalysis()')
 assert cached==result
 print('Cache ms',round(1000*(time.monotonic()-start),1))
