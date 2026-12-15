import {readLines} from './exchange.js'
const colors=['','#ff7272','#ffd45a','#69e6a1','#63dded','#8eaaff','#ff91ea','#edf5ff','#9baabc','#cddae8']
export function cadPlan(text,angle=5){
 if(text.startsWith('AutoCAD Binary')||text.includes('\0'))throw Error('ASCII DXF')
 const lines=text.replace(/^\uFEFF/,'').split(/\r?\n/),layers=new Map(),blocks=new Map(),roots=[],items=[],skipped=new Map()
 let section='',block,rec,units=0,budget=0,segments=0
 function skip(k){skipped.set(k,(skipped.get(k)||0)+1)}
 const get=(r,c,d)=>r.p.find(a=>a[0]===c)?.[1]??d
 const num=(r,c,d=0)=>Number(get(r,c,d))
 function emit(r){
 if(!r)return
 const k=r.k
 if(k==='SECTION'){section=get(r,2);return}
 if(k==='ENDSEC'){section='';block=null;return}
 if(k==='LAYER'){layers.set(get(r,2),num(r,62,7));return}
 if(section==='BLOCKS'){
 if(k==='BLOCK'){block={base:[num(r,10),num(r,20)],list:[]};blocks.set(get(r,2),block)}
 else if(k==='ENDBLK')block=null
 else if(block)block.list.push(r)
 }else if(section==='ENTITIES')roots.push(r)
 }
 for(let i=0;i+1<lines.length;i+=2){
 const c=Number(lines[i].trim()),v=lines[i+1].trim()
 if(c===9&&v==='$INSUNITS'&&+lines[i+2]===70)units=+lines[i+3]
 if(!c){emit(rec);rec={k:v,p:[]}}
 else if(rec&&(['TABLES','BLOCKS','ENTITIES'].includes(section)||rec.k==='SECTION'))rec.p.push([c,v])
 }
 emit(rec)
 const rad=Math.PI/180
 function visit(r,transform,parent,depth,rotation){
 if(++budget>150000)throw Error('150000')
 const k=r.k,layer=get(r,8,'0')==='0'?parent:get(r,8)
 if(num(r,67)||num(r,60)||num(r,210)||num(r,220)||num(r,230,1)!==1)return skip(k+' UCS/layout')
 if(k==='INSERT'&&num(r,30)!==0)return skip('INSERT 3D')
 if(k==='INSERT'||k==='DIMENSION'){
 const def=blocks.get(get(r,2))
 if(!def||depth>=10||num(r,70,1)>1&&k==='INSERT'||k==='INSERT'&&num(r,71,1)>1)return skip(k)
 const dim=k==='DIMENSION',a=dim?0:num(r,50)*rad,c=Math.cos(a),s=Math.sin(a)
 const move=dim?transform:(x,y)=>{
 const u=(x-def.base[0])*num(r,41,1),v=(y-def.base[1])*num(r,42,1)
 return transform(num(r,10)+u*c-v*s,num(r,20)+u*s+v*c)
 }
 for(const child of def.list)visit(child,move,layer,depth+1,rotation+a)
 if(dim)for(let i=items.length-1;i>=0&&items[i].root===root;i--)items[i].annotation=true
 return
 }
 const aci=num(r,62,256),rgb=num(r,420,-1)
 const color=rgb>=0?'#'+rgb.toString(16).padStart(6,'0'):colors[aci===256||!aci?Math.abs(layers.get(layer)||7):aci]||'#9dd9ee'
 const base={k,layer,color,root,off:layers.get(layer)<0}
 if(['TEXT','MTEXT','ATTRIB'].includes(k)){
 const [x,y]=transform(num(r,10),num(r,20))
 if(![x,y].every(Number.isFinite))return skip(k)
 const label=r.p.filter(a=>[1,3].includes(a[0])).map(a=>a[1]).join('').replaceAll('\\P',' ').slice(0,512)
 items.push({...base,x,y,label,rotation:rotation+num(r,50)*rad,height:num(r,40),annotation:true});return
 }
 if(k==='ARC'||k==='CIRCLE'){if(num(r,30)!==0)return skip(k+' 3D')}
 if(!['LINE','LWPOLYLINE','ARC','CIRCLE'].includes(k))return skip(k)
 try{
 const raw='0\nSECTION\n2\nENTITIES\n0\n'+k+'\n'+r.p.flat().join('\n')+'\n0\nENDSEC'
 const lines=readLines(raw,angle||5).segs.map(([x,y,u,v])=>[...transform(x,y),...transform(u,v)])
 if(!lines.length||lines.some(a=>!a.every(Number.isFinite)))return skip(k)
 const spatial=k==='LINE'&&(num(r,30)!==0||num(r,31)!==0)||num(r,38)!==0||k==='INSERT'&&num(r,30)!==0
 const curved=k==='ARC'||k==='CIRCLE'||r.p.some(([c,v])=>c===42&&+v)
 if(spatial)skip('3D → 2D')
 segments+=lines.length
 items.push({...base,lines,annotation:spatial||(!angle&&curved)})
 }catch{skip(k)}
 if(segments>150000)throw Error('150000')
 }
 function normalize(records){
 const output=[]
 for(let i=0;i<records.length;i++){
 const rec=records[i]
 if(rec.k!=='POLYLINE'){output.push(rec);continue}
 const vertices=[]
 while(records[i+1]?.k==='VERTEX')vertices.push(records[++i])
 if(records[i+1]?.k==='SEQEND')i++
 if(num(rec,70)&(8|16|64)||vertices.length<2){skip('POLYLINE 3D / mesh');continue}
 output.push({k:'LWPOLYLINE',p:[...rec.p.filter(([c])=>![10,20,42].includes(c)),...vertices.flatMap(v=>v.p.filter(([c])=>[10,20,42].includes(c)))]})
 }
 return output
 }
 for(const block of blocks.values())block.list=normalize(block.list)
 let root=0
 for(const r of normalize(roots)){root++;visit(r,(x,y)=>[x,y],'0',0,0)}
 if(!items.length)throw Error('DXF · ENTITIES')
 return {items,skipped:[...skipped],mm:({1:25.4,2:304.8,4:1,5:10,6:1000,7:1e6})[units]||0}
}
