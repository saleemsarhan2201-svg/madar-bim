import {contours,pointGap} from "./clearances.js"
import * as T from './three.module.js'
import {OBB} from './obb.js'
import {miterEdges} from './sections.js'

export function oriented(b,p){
let mid=new T.Vector3(p[1],p[2]+p[5]/2,p[3]),center=new T.Vector3(...b.slice(0,3)).lerp(new T.Vector3(...b.slice(3)),.5)
let rot=new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(0,(p.angle||0)*Math.PI/180,(p.pitch||0)*Math.PI/180,'YXZ')))
center.sub(mid).applyMatrix3(rot).add(mid)
let half=new T.Vector3((b[3]-b[0])/2,(b[4]-b[1])/2,(b[5]-b[2])/2),m=rot.elements
let e=Math.abs(m[0])*half.x+Math.abs(m[3])*half.y+Math.abs(m[6])*half.z
return {source:b,part:p,min:center.x-e,max:center.x+e,box:new OBB(center,half.addScalar(-1e-9),rot)}
}
// Each profile strip has four longitudinal edges and two planar ends.
// Keep the original sweep bounds, constructing cut corners only for close pairs.
function hull(item){
 if(item.hull)return item.hull
 if(item.shape)return item.hull=prismHull(item)
 const {source:b,part:p,box}=item
 const mid=new T.Vector3(p[1],p[2]+p[5]/2,p[3])
 const k=p[0]===3?0:p[0],axis=[1,0,2][k],depth=k===0?2:1,width=k===1?2:0
 const vertices=[]
 for(let mask=0;mask<8;mask++){
  const v=new T.Vector3(...[0,1,2].map(i=>b[i+((mask>>i)&1)*3])).sub(mid)
  if(p.miter){
   const t=v.getComponent(depth)/p[4+depth]+.5
   const [a,b1,c,d]=miterEdges(p,v.getComponent(width)/p[4+width])
   v.setComponent(axis,((mask>>axis)&1?c+(b1-c)*t:d+(a-d)*t)-p[4+axis]/2)
  }
  vertices.push(v.applyMatrix3(box.rotation).add(mid))
 }
 const edges=[],normals=[]
 for(const i of [1,2,4]){
  const j=i===4?1:i*2,k=7-i-j
  for(const m of [0,i]){
   const u=vertices[m+j].clone().sub(vertices[m]).normalize()
   const v=vertices[m+k].clone().sub(vertices[m]).normalize()
   normals.push(u.cross(v).normalize())
  }
  for(const m of [0,j,k,j+k])edges.push(vertices[m+i].clone().sub(vertices[m]).normalize())
 }
 return item.hull={vertices,edges,normals}
}
export function intersectsXZ(a,b){
 if(!a.box.intersectsOBB(b.box))return false
 if(throughOpening(a,b)||throughOpening(b,a))return false
 if(!a.shape&&!b.shape&&!a.part.miter&&!b.part.miter)return true
 const A=hull(a),B=hull(b)
 function separated(n){
  let lo=Infinity,hi=-Infinity,min=Infinity,max=-Infinity
  for(const v of A.vertices){const d=v.dot(n);lo=Math.min(lo,d);hi=Math.max(hi,d)}
  for(const v of B.vertices){const d=v.dot(n);min=Math.min(min,d);max=Math.max(max,d)}
  return hi<=min+1e-8||max<=lo+1e-8
 }
 if(A.normals.some(separated)||B.normals.some(separated))return false
 const cross=new T.Vector3()
 for(const u of A.edges)for(const v of B.edges){
  cross.crossVectors(u,v)
  if(cross.lengthSq()>1e-20&&separated(cross.normalize()))return false
 }
 return true
}

// Clip the other solid to the thickness of a standalone plate before projection.
// This retains angled penetrations without counting the portion outside the plate.
function throughOpening(plate,other){
 const p=plate.part
 if(p[0]!==4||(!p.holes?.length&&!p.windowCut))return false
 const half=p[8][5]/2,axis=p[8][14],sign=p.end===-1?-1:1
 const inverse=plate.box.rotation.clone().transpose()
 const solid=hull(other)
 const points=solid.vertices.map(v=>{
  const {x,y,z}=v.clone().sub(plate.box.center).applyMatrix3(inverse).multiplyScalar(1000)
  return axis===1?[-sign*z,y,x]:axis===2?[sign*x,-z,y]:[sign*x,y,z]
 })
 const projected=[]
 points.forEach(([x,y,z],i)=>{
  if(Math.abs(z)<=half)projected.push(new T.Vector2(x,y))
 })
 const links=solid.links||points.flatMap((_,i)=>[1,2,4].filter(bit=>!(i&bit)).map(bit=>[i,i+bit]))
 for(const [i,j] of links){
   const [x,y,z]=points[i], [a,b,c]=points[j]
   for(const plane of [-half,half]){
    if((z-plane)*(c-plane)>=0)continue
    const t=(plane-z)/(c-z)
    projected.push(new T.Vector2(x+t*(a-x),y+t*(b-y)))
   }
  }
 if(projected.length<3)return false
 const eps=1e-7
 if(p.holes?.some(([a,b,d])=>projected.every(({x,y})=>Math.hypot(x-a,y-b)<=d/2+eps)))return true
 if(!p.windowCut)return false
 projected.sort((a,b)=>a.x-b.x||a.y-b.y)
 function chain(list){
  const out=[]
  for(const v of list){
   while(out.length>1&&T.ShapeUtils.area([out.at(-2),out.at(-1),v])<=0)out.pop()
   out.push(v)
  }
  out.pop()
  return out
 }
 const outline=chain(projected).concat(chain(projected.reverse()))
 if(outline.length<3)return false
 // A reentrant notch can cut the footprint even if all corners are inside.
 const sides=outline.map((v,i)=>[v,outline[(i+1)%outline.length].clone().sub(v).normalize()])
 function crosses([x,y],[u,v]){
  let low=0,high=1
  for(const [a,n] of sides){
   const start=n.x*(y-a.y)-n.y*(x-a.x)-eps
   const step=n.x*(v-y)-n.y*(u-x)
   if(step>0)low=Math.max(low,-start/step)
   else if(step<0)high=Math.min(high,-start/step)
   else if(start<=0)return false
   if(low>=high)return false
  }
  return true
 }
 return contours(p.windowCut).some(loop=>outline.every(v=>pointGap(v.toArray(),loop)<=eps)
  &&!loop.some((v,i)=>crosses(v,loop[(i+1)%loop.length])))
}

// Match renderJoint's local millimetre coordinates, including the 16-sided shank.
export function jointSolids(p){
 const [x,y,z,w,h,t,c,r,u,v,d,l,b,f,axis]=p[8],k=p[0],out=[]
 const rot=new T.Matrix4().makeRotationFromEuler(new T.Euler(0,(p.angle||0)*Math.PI/180,(p.pitch||0)*Math.PI/180,'YXZ'))
 if(axis===1)rot.multiply(new T.Matrix4().makeRotationY(Math.PI/2))
 if(axis===2)rot.multiply(new T.Matrix4().makeRotationX(-Math.PI/2))
 if(p.end===-1)rot.multiply(new T.Matrix4().makeRotationY(Math.PI))
 const R=new T.Matrix3().setFromMatrix4(rot)
 function add(center,size,component,shape,part=p){
  const mid=new T.Vector3(...center).multiplyScalar(.001).applyMatrix3(R).add(new T.Vector3(x,y,z))
  const half=new T.Vector3(...size).multiplyScalar(.0005)
  const source=[...mid.clone().sub(half).toArray(),...mid.clone().add(half).toArray()]
  out.push({box:new OBB(mid,half.addScalar(-1e-9),R),component,part,source,shape})
 }
 const holes=[...(p.holes||[])]
 if(k!==6){
  const front=k===7?t/2:l/2,s=k===7&&axis===2&&p.end===-1?-1:1
  for(let i=0;i<c;i++)for(let j=0;j<r;j++){
   const X=(i-(c-1)/2)*u,Y=(j-(r-1)/2)*v,id=1+i*r+j
   holes.push([X,Y,d*1.08])
   function cylinder(label,radius,height,n,depth){
    add([X,Y,depth],[2*radius,2*radius,height],label+id,()=>prism(n,radius,height))
   }
   cylinder('B',d/2,l,16,s*(front-l/2))
   cylinder('H',d*.91,d*.65,6,s*(front+d*.325))
   cylinder('N',d*.89,d*.75,6,s*(k===7?-t/2-d*.375:front-l+d*.55))
  }
 }
 if(k===7)add([0,0,0],[w,h,t],'PL',null,Object.assign([4,x,y-h/2000,z,w/1000,h/1000,t/1000,null,[x,y,z,w,h,t]],{holes,windowCut:p.windowCut}))
 if(k!==5)add(k===7?[f/2,0,t/2+f/2]:[0,0,0],[f,b,f],'W',()=>prism(3,f/2,b))
 return out
}
function prism(n,radius,height){
 const ring=n===3?[[-radius,-radius],[radius,-radius],[-radius,radius]]:
 Array.from({length:n},(_,i)=>[radius*Math.sin(i*2*Math.PI/n),-radius*Math.cos(i*2*Math.PI/n)])
 return [-height/2,height/2].flatMap(z=>ring.map(([x,y])=>new T.Vector3(x,n===3?z:y,n===3?y:z)))
}
function prismHull(item){
 const vertices=item.shape().map(v=>v.multiplyScalar(.001).applyMatrix3(item.box.rotation).add(item.box.center))
 const n=vertices.length/2,axis=vertices[n].clone().sub(vertices[0]).normalize()
 const edges=[axis],normals=[axis],links=[]
 for(let i=0;i<n;i++){
  const j=(i+1)%n
  links.push([i,j],[n+i,n+j],[i,n+i])
  if(n===3||i<n/2){
   const edge=vertices[j].clone().sub(vertices[i]).normalize()
   edges.push(edge);normals.push(edge.clone().cross(axis).normalize())
  }
 }
 return {vertices,edges,normals,links}
}
