"""Full connected matrix check, no eigensolve. Serve the repository on localhost:8064."""
import os
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=['--no-sandbox'])
 t=b.new_page()
 t.goto('http://127.0.0.1:8064/client/space.js')
 js="""async()=>{
 const {mesh,factor}=await import('/client/space.js')
 const n=4000
 """+'\n'.join(open('scripts/reference-frame.mjs').read().split('const [file,n]=process.argv.slice(2)')[1].split('if(process.argv[4]')[0].splitlines())+"""
 const m=mesh(rows,{},0)
 const solve=factor(m,200,.3),dofs=[],mass=[],A=[]
 for(const [,row] of m.floors)for(const id of row)for(let k=0;k<3;k++){dofs.push(6*id+k);mass.push(Math.sqrt(100/9.80665/row.length))}
 const start=performance.now()
 for(let i=0;i<dofs.length;i+=32){
  A.push(...solve.columns(dofs,mass,i,Math.min(32,dofs.length-i)))
  if(i%512===0)console.log(A.length,performance.now()-start)
 }
 let diff=0,max=0
 for(let i=0;i<A.length;i++){
  for(let j=0;j<i;j++)diff=Math.max(diff,Math.abs(A[i][j]-A[j][i]))
  max=Math.max(max,A[i][i])
 }
 return [m.nodes.length,m.bars.length,A.length,diff/max,performance.now()-start]
 }"""
 t.on("console",lambda msg:print(msg.text,flush=True))
 result=t.evaluate(js)
 print(result)
 assert result[:3]==[4000,10000,11880] and result[3]<1e-8
