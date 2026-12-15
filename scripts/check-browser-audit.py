"""Browser regression for the connected frame. Serve repository on localhost:8063.
Generate frame.json with scripts/reference-frame.mjs (4000), add weights=[100]*99,
run client/modal-helper.py alongside frame.json, pass modes.bin as first argument.
"""
import os,sys
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 t=b.new_page()
 t.goto('http://127.0.0.1:8063/client/space.js')
 t.evaluate("document.body.innerHTML='<input type=file>'")
 t.set_input_files("input",sys.argv[1])
 js="""async()=>{
 const {mesh}=await import('/client/space.js')
 const n=4000
 """+'\n'.join(open('scripts/reference-frame.mjs').read().split('const [file,n]=process.argv.slice(2)')[1].split('if(process.argv[4]')[0].splitlines())+"""
 if(ASYMMETRIC)rows.find(r=>r[0]===0)[4]=.237
 const m=mesh(rows,{},0)
 const w=new Worker('/client/modalWorker.js',{type:'module'})
 const result=await new Promise((resolve,reject)=>{
 w.onerror=e=>reject(Error(e.message))
 w.onmessage=({data})=>{if(data.progress!=null)console.log(data.progress);if(data.error)reject(Error(data.error));if(data.result)resolve(data.result)}
 w.postMessage({file:document.querySelector('input').files[0],args:[200,.3,Array(99).fill(100),'XYZ',...SPECTRA],m:{...m,nodes:m.nodes.map(q=>q.toArray()),bars:m.bars.map(({i,j,L,axes,props})=>({i,j,L,axes:axes.map(q=>q.toArray()),props}))}})
 })
 return [m.nodes.length,m.fixed.length,m.bars.length,result.modes.length,result.closure.length,result.sum,result.base,result.worst,Math.max(...result.modes.map(r=>r.relative)),Math.max(...result.closure.map(r=>r[4]))]
 }"""
 t.on("console",lambda msg:print(msg.text,flush=True))
 import json
 asymmetric=len(sys.argv)>2
 spectra=[[[0,.4],[100,.4]],.05]
 expected=[2543.7985669,3004.0219221,2678.4479067]
 if asymmetric:
  frame=json.load(open(sys.argv[2]))
  spectra=[frame['horizontal'],.05,frame['vertical']]
  expected=[1161.2971196082715,2071.065985566333,774.3385164842314]
 result=t.evaluate(js.replace('ASYMMETRIC',json.dumps(asymmetric)).replace('SPECTRA',json.dumps(spectra)))
 print(result)
 assert result[:5]==[4000,40,10000,11880,3960]
 assert all(abs(x-100)<1e-6 for x in result[5])
 assert all(abs(x-y)<1e-4 for x,y in zip(result[6],expected))
 assert max(result[7:])<1e-5
