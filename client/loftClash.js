import * as T from './three.module.js'
import {loft} from './loft.js'
import {sliceAt} from './loftCuts.js'
const V=T.Vector3
function tree(tris){
 const box=new T.Box3()
 for(const t of tris)box.union(t.box)
 if(tris.length<=12)return {box,tris}
 const d=box.getSize(new V()),axis=d.x>d.y&&d.x>d.z?'x':d.z>d.y?'z':'y'
 tris.sort((a,b)=>a.box.min[axis]-b.box.min[axis])
 const h=tris.length>>1
 return {box,left:tree(tris.slice(0,h)),right:tree(tris.slice(h))}
}
function search(node,bounds,test){
 if(!node.box.intersectsBox(bounds))return false
 if(node.tris)return node.tris.some(t=>t.box.intersectsBox(bounds)&&test(t))
 return search(node.left,bounds,test)||search(node.right,bounds,test)
}
export function solid({stations,n,inset}){
 const model=loft(stations,n,inset)
 const points=model.vertices.map(p=>new V(...p).multiplyScalar(.001))
 const triangles=model.faces.map(f=>{
 const v=f.map(i=>points[i])
 return {v,box:new T.Box3().setFromPoints(v)}
 })
 return {model,triangles,root:tree(triangles)}
}
function inside(s,p){
 if(!s.root.box.containsPoint(p))return false
 const {loops}=sliceAt(s.model,Math.min(s.model.vertices.at(-1)[1],Math.max(s.model.vertices[0][1],p.y*1000)))
 let yes=false
 for(const loop of loops)for(let i=0,j=loop.length-1;i<loop.length;j=i++){
 const [x,z]=loop[i],[u,w]=loop[j]
 if((z>p.z*1000)!==(w>p.z*1000)&&p.x*1000<(u-x)*(p.z*1000-z)/(w-z)+x)yes=!yes
 }
 return yes
}
export function hitsBox(s,b){
 const h=b.halfSize.clone().addScalar(2e-9)
 const local=new T.Box3(h.clone().negate(),h)
 const world=new T.Matrix4().setFromMatrix3(b.rotation).setPosition(b.center)
 const bounds=local.clone().applyMatrix4(world)
 if(!bounds.intersectsBox(s.root.box))return false
 const inv=world.invert(),tri=new T.Triangle()
 return search(s.root,bounds,({v})=>{
 tri.set(...v)
 tri.a.applyMatrix4(inv);tri.b.applyMatrix4(inv);tri.c.applyMatrix4(inv)
 return local.intersectsTriangle(tri)
 })||inside(s,b.center)
}
function meet(a,b){
 const edges=v=>v.map((p,i)=>new V().subVectors(v[(i+1)%3],p))
 const A=edges(a),B=edges(b),n=new V().crossVectors(A[0],A[1]),m=new V().crossVectors(B[0],B[1])
 function gap(axis){
 if(axis.lengthSq()<1e-30)return false
 axis.normalize()
 const u=a.map(p=>p.dot(axis)),v=b.map(p=>p.dot(axis))
 return Math.max(...u)<Math.min(...v)-1e-9||Math.max(...v)<Math.min(...u)-1e-9
 }
 if(gap(n)||gap(m))return false
 for(const e of A){
 if(gap(new V().crossVectors(n,e)))return false
 for(const f of B)if(gap(new V().crossVectors(e,f)))return false
 }
 return !B.some(e=>gap(new V().crossVectors(m,e)))
}
export function hitsSolid(s,r){
 if(!s.root.box.intersectsBox(r.root.box))return false
 if(s.triangles.length>r.triangles.length)return hitsSolid(r,s)
 return s.triangles.some(t=>search(r.root,t.box,q=>meet(t.v,q.v)))||inside(s,r.triangles[0].v[0])||inside(r,s.triangles[0].v[0])
}
export function loftPanel(panel,rows,solids,download){
 if(!rows.lofts?.length)return
 const t=(ar,en,he)=>({ar,en,he}[document.documentElement.lang]||en)
 const wrap=document.createElement('div'),run=document.createElement('button'),text=document.createElement('p'),save=document.createElement('button')
 panel.prepend(wrap);wrap.append(run,text,save)
 const label=t('فحص الأجسام متغيّرة المقطع','Check lofts','בדיקת גופים')
 run.textContent=label;save.textContent='↓ CSV';save.hidden=true
 const note=t('فحص منفصل للتلامس والتداخل المحتمل بين الأجسام ومع صناديق مكونات العناصر. لا يخصم الثقوب والقصات، ولا يشمل الأسطح والصفائح المطوية.','Separate contact and overlap screening between lofts and against component boxes. Holes and cuts ignored. Shells and folded plates excluded.','בדיקה נפרדת למגע וחפיפה בין גופים ועם תיבות רכיבים. ללא פתחים, חיתוכים, קליפות ופחים מכופפים.')
 text.textContent=note
 run.onclick=async()=>{
 run.disabled=true;save.hidden=true
 const pairs=[],shapes=[]
 let tested=0,limited=false
 try{
 for(const [i,item] of rows.lofts.entries()){
 text.textContent='L'+(i+1)+' / '+rows.lofts.length
 await new Promise(r=>setTimeout(r,0))
 if(!wrap.isConnected)return
 const s=solid(item)
 for(let j=0;j<i;j++){
 if(hitsSolid(s,shapes[j]))pairs.push(['L'+(i+1),'L'+(j+1)])
 tested++
 }
 shapes.push(s)
 for(let j=0;j<rows.length;j++){
 if(pairs.length>=5000){limited=true;break}
 if(j%400===399){await new Promise(r=>setTimeout(r,0));if(!wrap.isConnected)return}
 if(solids(rows[j]).some(c=>hitsBox(s,c.box)))pairs.push(['L'+(i+1),'P'+rows[j].mark])
 tested++
 }
 if(limited)break
 }
 text.style.whiteSpace='pre-wrap'
 text.textContent=note+'\n'+tested+' → '+pairs.length+(limited?' · PARTIAL':'')+'\n'+pairs.slice(0,30).map(p=>p.join(' × ')).join('\n')
 save.hidden=false
 save.onclick=()=>download('csv',['Loft,Other,Screening',...pairs.map(p=>p.join(',')+','+(limited?'PARTIAL':'REVIEW'))].join('\r\n'))
 }catch(e){text.textContent='⚠ '+e.message}
 finally{run.disabled=false}
 }
}
