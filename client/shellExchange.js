import {shellDXF} from './shell.js'
// Strict subset: reject transformations, bulges, extra entities and non-mm units.
function contours(text){
 if(text.length>2e6)throw Error('SIZE')
 const a=text.trim().split(/\r?\n/).map(v=>v.trim())
 if(a.length%2||a.at(-1)!=='EOF')throw Error('EOF')
 let mm=false,inside=false,seen=false,poly=null
 const all=[]
 for(let i=0;i<a.length;i+=2){
  const code=+a[i],v=a[i+1]
  if(code===9&&v==='$INSUNITS'){if(mm||a[i+2]!=='70'||a[i+3]!=='4')throw Error('mm');mm=true}
  if(code===2&&v==='ENTITIES'){if(seen)throw Error('ENTITIES');seen=inside=true;continue}
  if(!inside)continue
  if(code===0){
   if(poly&&(!poly.closed||poly.count!==poly.xy.length||poly.xy.some(p=>p.length!==2)))throw Error('OPEN')
   if(v==='ENDSEC'){inside=false;continue}
   if(v!=='LWPOLYLINE')throw Error('LWPOLYLINE')
   poly={xy:[]};all.push(poly);continue
  }
  if(!poly)throw Error('ENTITY')
  if(code===70)poly.closed=+v===1
  else if(code===90)poly.count=+v
  else if(code===10||code===20){
   if(!v||!Number.isFinite(+v))throw Error('XY')
   if(code===10)poly.xy.push([+v]);else poly.xy.at(-1).push(+v)
  }else if(![5,8,62,100,330].includes(code)&&!([38,39,40,41,42,43].includes(code)&&+v===0))throw Error('DXF '+code)
 }
 if(!mm||inside||!seen)throw Error('mm / ENTITIES')
 return all.map(p=>p.xy)
}
export function compareDXF(s,text){
 const target=contours(shellDXF(s)),input=contours(text)
 if(input.length!==target.length)throw Error('CONTOURS')
 let delta=0
 for(const ring of target){
  let best=Infinity,which=-1
  input.forEach((path,j)=>{
   if(path.length!==ring.length)return
   const n=ring.length
   for(const step of [1,-1])for(let i=0;i<n;i++){
    let d=0
    for(let k=0;k<n;k++){
     const p=path[(i+k*step+n)%n]
     d=Math.max(d,Math.hypot(p[0]-ring[k][0],p[1]-ring[k][1]))
    }
    if(d<best){best=d;which=j}
   }
  })
  if(which<0)throw Error('VERTICES')
  input.splice(which,1);delta=Math.max(best,delta)
 }
 return delta
}

// Only writes design documents inside a new review subdirectory.
export async function exportReview(root,files){
 const folder='MADAR-REVIEW-'+crypto.randomUUID()
 const dir=await root.getDirectoryHandle(folder,{create:true})
 for(const [name,text] of files){
  if(!/^[A-Za-z0-9_-]+\.(txt|json|dxf|csv|obj)$/i.test(name))throw Error('format')
  const handle=await dir.getFileHandle(name,{create:true})
  const writable=await handle.createWritable()
  await writable.write(text)
  await writable.close()
  if(await (await handle.getFile()).text()!==text)throw Error('verification')
 }
 return folder
}
