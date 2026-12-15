import {loft} from './loft.js'
import * as T from './three.module.js'
export function massCenter({stations,n,inset}){
 const {vertices,faces,volume}=loft(stations,n,inset)
 const origin=new T.Vector3(...vertices[0]),points=vertices.map(p=>new T.Vector3(...p).sub(origin))
 const sum=new T.Vector3(),cross=new T.Vector3()
 for(const [i,j,k] of faces){
 const a=points[i],b=points[j],c=points[k],v=a.dot(cross.crossVectors(b,c))
 sum.addScaledVector(a,v).addScaledVector(b,v).addScaledVector(c,v)
 }
 return {center:sum.multiplyScalar(1/(24*volume)).add(origin).multiplyScalar(.001),volume:volume/1e9,base:stations[0][0]/1000}
}
export function loadShares({center,volume,base},density,nodes,ids,id){
 if(!Number.isFinite(density)||density<=0||density>100000||![1,3].includes(ids.length)||new Set(ids).size!==ids.length||ids.some(i=>!Number.isInteger(i)||!nodes[i-1]||Math.abs(nodes[i-1].y-base)>1e-6))throw Error(id+' · ρ / Y / Node')
 const [a,b,c]=ids.map(i=>nodes[i-1]),x=center.x-a.x,z=center.z-a.z
 let shares=[1]
 if(ids.length===1){
 if(Math.hypot(x,z)>1e-6)throw Error(id+' · X/Z')
 }else{
 const u=b.x-a.x,v=b.z-a.z,r=c.x-a.x,s=c.z-a.z,D=u*s-v*r
 if(Math.abs(D)<1e-10*Math.max(1,Math.hypot(u,v)*Math.hypot(r,s)))throw Error(id+' · Δ')
 const f=(x*s-z*r)/D,g=(z*u-x*v)/D
 shares=[1-f-g,f,g]
 if(shares.some(w=>!Number.isFinite(w)||w< -1e-10||w>1+1e-10))throw Error(id+' · X/Z ∉ Δ')
 }
 return ids.map((i,k)=>[id,i,shares[k],-density*volume*.00980665*shares[k]])
}
export function loftForm({rows,form,t,el,field,nodes}){
 if(!rows.lofts?.length)return ()=>[]
 const area=el('details',form)
 el('summary',area,t('الوزن الذاتي للأجسام متغيّرة المقطع','Loft self-weight','משקל עצמי של גופים')+' × '+rows.lofts.length)
 el('p',area,t('الكثافة صفر للاستبعاد. للحمل الساكن G فقط، اختر عقدة تحت مركز الكتلة أو ثلاث عقد تحيط بإسقاطه على منسوب القاعدة. أدخل أرقامها بفواصل. تحقق من المساند ولا تكرر الوزن. لا صلابة أو كتلة ديناميكية.','Zero density excludes. Static G only. Enter one node below centroid or three enclosing its projection at base elevation, separated by commas. Verify supports and avoid duplicate weight. No stiffness or dynamic mass.','צפיפות אפס להחרגה. לעומס G סטטי בלבד. צומת מתחת למרכז המסה או שלושה המקיפים את ההיטל בגובה הבסיס, מופרדים בפסיקים. בדקו תמיכות ומנעו כפילות. ללא קשיחות או מסה דינמית.'))
 const fields=rows.lofts.map((item,i)=>{
 const data=massCenter(item),id='L'+(i+1)
 el('p',area,id+' · X/Z '+[data.center.x,data.center.z].map(x=>x.toFixed(4)).join(' / ')+' m · Y₀ '+data.base+' m')
 const grid=el('div',area,'','fields'),rho=field(grid,'ρ kg/m³',0,0,100000),input=el('input',grid)
 input.placeholder='Node · 1 / 1,2,3';input.dir='ltr'
 return ()=>+rho.value?loadShares(data,+rho.value,nodes,input.value.trim().split(/[,،\s]+/).map(Number),id):[]
 })
 return ()=>fields.flatMap(fn=>fn())
}
