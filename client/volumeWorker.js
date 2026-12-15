import {continuum} from './volumeFE.js'
export function compareVolume({item,id,k,steps,E,nu,force,increments=0,law='StVK'},progress=()=>{}){
 const summary=[],peak=[]
 let r
 for(const level of [steps,2*steps]){
 r=null;progress(level)
 r=continuum(item,k,level,E,nu,force,increments,law)
 const max=Math.max(...r.nodes.map((_,i)=>Math.hypot(...r.U.subarray(i*3,i*3+3))))*1000
 peak.push(max)
 summary.push([level,r.nodes.length,r.elements.length,max,r.elements.reduce((v,e)=>Math.max(v,e.stress[6]),0),r.residual])
 }
 const head=['Y min','Nodes','T4','max |u| mm','max VM MPa','Residual kN']
 const rows=[['PRELIMINARY T4',id,'E GPa',E,'nu',nu,'F kN',...force],head,...summary,['Node','X m','Y m','Z m','Ux mm','Uy mm','Uz mm','Fx kN','Fy kN','Fz kN','Rx kN','Ry kN','Rz kN'],...r.nodes.map((p,i)=>[i+1,...p.toArray(),...r.U.slice(i*3,i*3+3).map(x=>x*1000),...r.F.slice(i*3,i*3+3),...r.R.slice(i*3,i*3+3)]),['T4','i','j','k','l','m3','Sx MPa','Sy MPa','Sz MPa','Txy MPa','Tyz MPa','Txz MPa','VM MPa','Source'],...r.elements.map((e,i)=>[i+1,...e.ids.map(j=>j+1),e.volume,...e.stress,e.ids.source||id])]
 if(item.perforated?.length)rows.push(['REVIEW ONLY / stepped round holes / no edge stress or fabrication'],['Plate','Stepped holes','Solid boxes'],...item.perforated)
 if(item.boxes)rows.push(['PROJECT T4 / bonded faces / fixed bottom / load highest level'],['Reinforcement omitted',...item.reinforced])
 if(item.boxes){
 rows.push(['Source','E GPa','nu','Law','Fy or Ft MPa','H MPa or strain ratio'])
 for(const source of new Set(item.sources)){
 const m=item.materials?.[source]
 rows.push([source,m?.E??E,m?.nu??nu,increments?m?.law||law:'Linear',m?.limit??'',m?.param??''])
 }
 }
 if(increments)rows.push(['Default '+law+' / Cauchy MPa / modified Newton'],['Step','Iterations','min J','Residual kN'],...r.trace)
 const states=new Map()
 r.elements.forEach((e,i)=>{
 if(!e.state)return
 const id=e.ids.source,a=e.state.alpha||0,d=e.state.damage||0
 if(!states.has(id))states.set(id,[id,e.material.law,0,0,0,0])
 const rec=states.get(id)
 rec[2]++;if(a||d)rec[3]++
 rec[4]=Math.max(rec[4],a);rec[5]=Math.max(rec[5],d)
 if(a||d)rows.push(['History T4',i+1,id,'Equivalent plastic strain',a,'Damage',d])
 })
 const history=[...states.values()]
 if(history.length)rows.push(['ID','Law','T4','Active T4','Max equivalent plastic strain','Max damage'],...history)
 const chunks=['\ufeff']
 for(let i=0;i<rows.length;i+=1000)chunks.push(rows.slice(i,i+1000).map(row=>row.join(',')).join('\r\n')+'\r\n')
 return {head,summary,peak,history,trace:r.trace,file:new Blob(chunks,{type:'text/csv'})}
}
if(typeof self!=='undefined'&&typeof document==='undefined')self.onmessage=({data})=>{
 try{self.postMessage(compareVolume(data,level=>self.postMessage({level})))}
 catch(e){self.postMessage({error:e.message})}
}
