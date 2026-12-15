export function readLines(source,angle=0){
 if(![0,5,10].includes(angle))throw Error()
 function arc(x,y,r,start,delta,last){
 const n=Math.ceil(Math.abs(delta)*180/Math.PI/angle)
 if(!(r>0&&n>0&&n<=73)||segs.length+n>50000)throw Error()
 const pt=a=>[x+r*Math.cos(a),y+r*Math.sin(a)]
 let prev=pt(start)
 for(let i=1;i<=n;i++){
 const next=i===n&&last?last:pt(start+delta*i/n)
 segs.push([...prev,...next]);prev=next
 }
 }
 const lines=source.replace(/^\uFEFF/,'').split(/\r?\n/)
 if(source.startsWith('AC10'))throw Error('DWG')
 const segs=[]
 let record,section='',skip=0
 function emit(){
 if(!record)return
 let [type,...pairs]=record
 let get=k=>pairs.find(([n])=>k===n)?.[1]
 if(type==='SECTION'){section=get(2);return}
 if(type==='ENDSEC'){section='';return}
 if(section!=='ENTITIES')return
 if(angle&&(+get(210)||+get(220)||+(get(230)??1)!==1)){skip++;return}
 if(angle&&(type==='ARC'||type==='CIRCLE')){
 const x=+get(10),y=+get(20),r=+get(40),circle=type==='CIRCLE'
 arc(x,y,r,circle?0:+get(50)*Math.PI/180,circle?2*Math.PI:((+get(51)-get(50)+360)%360)*Math.PI/180,circle?[x+r,y]:null)
 }else if(type==='LINE')segs.push([10,20,11,21].map(k=>Number(get(k))))
 else if(type==='LWPOLYLINE'){
 if(!angle&&pairs.some(([k,v])=>k===42&&Number(v)!==0)){skip++;return}
 const pts=[]
 for(const [k,v] of pairs){
 if(k===10)pts.push([+v])
 if(k===20)pts.at(-1).push(+v)
 if(k===42)pts.at(-1).bulge=+v
 }
 if(+get(70)&1)pts.push(pts[0])
 for(let i=1;i<pts.length;i++){
 const a=pts[i-1],b=pts[i],q=a.bulge
 if(!q){segs.push([...a,...b]);continue}
 const k=(1-q*q)/(4*q),x=(a[0]+b[0])/2-(b[1]-a[1])*k,y=(a[1]+b[1])/2+(b[0]-a[0])*k
 arc(x,y,Math.hypot(a[0]-x,a[1]-y),Math.atan2(a[1]-y,a[0]-x),4*Math.atan(q),b)
 }
 }else skip++
 }
 for(let i=0;i+1<lines.length;i+=2){
 const k=Number(lines[i].trim()),v=lines[i+1].trim()
 if(k===0){emit();record=[v]}else record?.push([k,v])
 }
 emit()
 if(segs.some(s=>s.length!==4||!s.every(Number.isFinite)))throw Error()
 return {segs:segs.filter(([x,y,u,v])=>x!==u||y!==v),skip}
}
export function plateReview(text){
 let block='',bo=[],ak=[],other=new Set()
 if(!/^ST\s*$/m.test(text)||!/^EN\s*$/m.test(text))throw Error()
 for(let row of text.split(/\r?\n/)){
 row=row.trim()
 if(!row||row.startsWith('**'))continue
 if(/^[A-Z]{2}$/.test(row)){
 block=row;if(!['ST','AK','BO','EN'].includes(block))other.add(block)
 continue
 }
 if(block!=='AK'&&block!=='BO')continue
 const match=row.match(/^([vouh]?)\s*(-?\d+(?:\.\d+)?)([osu]?)\s+(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/)
 if(!match||match[1]&&match[1]!=='v'||match[3]&&match[3]!=='s'){other.add(block+' ?');continue}
 const [, ,x,,y,d]=match
 if(block==='BO')bo.push([+x,+y,+d])
 else ak.push([+x,+y,+d])
 }
 if(!ak.length&&!bo.length)throw Error()
 return {bo,ak,other:[...other]}
}

export async function convertDwg(file){
 const bytes=Array.isArray(file)?{lines:file}:await file.arrayBuffer()
 return new Promise((resolve,reject)=>{
 const w=new Worker(new URL('./dwg-convert.js',import.meta.url),{type:'module'})
 const end=result=>{clearTimeout(timeout);w.terminate();if(result)resolve(result);else reject(Error('DWG'))}
 const timeout=setTimeout(()=>end(null),30000)
 w.onerror=()=>end(null);w.onmessage=e=>end(e.data);w.postMessage(bytes,bytes.lines?[]:[bytes])
 })
}
