// Real bolt holes in I and H members: the web and both flanges are rebuilt as plates
// with circular holes, in the same unit space as the app's profile geometry
// (section in XY normalised to ±0.5, length along Z normalised to ±0.5).
import {holesIn,frame,local} from './drawingSet.js'
const DETAIL=[5,7]
export function memberHoles(rows){
 const bolts=rows.filter(q=>DETAIL.includes(q[0]))
 const out=new Map()
 if(!bolts.length)return out
 const near=(p,q)=>[1,2,3].every(i=>Math.abs((i===2?p[2]+p[5]/2:p[i])-(i===2?q[2]+q[5]/2:q[i]))<=(p[i+3]+q[i+3])/2+.2)
 rows.forEach((p,i)=>{
  if(p[0]>2||!p[7]||/^L\s?\d/.test(p[7])||p.miter||p.cage||p.angle||p.pitch)return
  const h=holesIn(p,bolts.filter(q=>near(p,q)))
  if(h.length)out.set(i,h)
 })
 return out
}
export function holedGeometry(T,p,holes,profiles){
 if(/^CHS/.test(p[7]))return tubeGeometry(T,p,holes,profiles)
 const [H,B,tw,tf]=profiles[p[7]],f=frame(p),L=f.length,k=p[0],flip=k===1?-1:1,tube=/^RHS/.test(p[7]),channel=/^UPN/.test(p[7])
 const web=new T.Shape([[-L/2,-H/2+tf],[L/2,-H/2+tf],[L/2,H/2-tf],[-L/2,H/2-tf]].map(([x,y])=>new T.Vector2(x,y)))
 const top=new T.Shape([[-B/2,-L/2],[B/2,-L/2],[B/2,L/2],[-B/2,L/2]].map(([x,y])=>new T.Vector2(x,y)))
 const bottom=top.clone()
 let used=0
 for(const h of holes){
  // rotateX(π/2) for columns sends local +z to world −Y, so the length coordinate flips there.
  const [a,u,c]=local(f,h.pt),z=(k===0?-1:1)*(a-L/2),r=h.d/2
  const ring=(cx,cy)=>{const q=new T.Path();q.absarc(cx,cy,r,0,Math.PI*2,true);return q}
  // Tubes: a bolt crosses both walls. Channels: web on one side only.
  if(h.n===f.c&&Math.abs(u)<H/2-tf-r){web.holes.push(ring(z,u));used++}
  else if(h.n===f.u&&Math.abs(c)<B/2-(tube?tw:0)-r){const x=flip*c;if(tube){top.holes.push(ring(x,z));bottom.holes.push(ring(x,z))}else(h.pt[f.u]>f.b.c[f.u]?top:bottom).holes.push(ring(x,z));used++}
 }
 if(!used)return null
 const ex=(s,depth)=>new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:10})
 // Web: shape (z, y) extruded through x.
 // Proper rotations only, so faces keep their outward winding.
 const webAt=x0=>{const w=ex(web,tw);w.translate(0,0,-tw/2);w.rotateY(-Math.PI/2);w.translate(x0,0,0);return w}
 const webs=tube?[webAt(-B/2+tw/2),webAt(B/2-tw/2)]:[webAt(channel?-B/2+tw/2:0)]
 // Flanges: shape (x, z) extruded downward through y from y0.
 const fl=(s,y0)=>{const g=ex(s,tf);g.rotateX(Math.PI/2);g.translate(0,y0,0);return g}
 const parts=[...webs,fl(top,H/2),fl(bottom,-H/2+tf)].map(g=>{g.deleteAttribute('uv');return g.index?g.toNonIndexed():g})
 const geo=mergeAll(T,parts)
 geo.scale(1/B,1/H,1/L)
 if(k===0)geo.rotateX(Math.PI/2)
 if(k===1)geo.rotateY(Math.PI/2)
 geo.computeVertexNormals()
 return geo
}
function mergeAll(T,list){
 let n=0;for(const g of list)n+=g.attributes.position.count
 const pos=new Float32Array(n*3);let o=0
 for(const g of list){pos.set(g.attributes.position.array,o);o+=g.attributes.position.array.length}
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));return geo
}

// Round tubes: outer and inner surfaces as quads; quads whose centre lies inside a bolt hole are left out.
function tubeGeometry(T,p,holes,profiles){
 const [D,,t]=profiles[p[7]],R=D/2,Ri=R-t,f=frame(p),L=f.length,k=p[0],flip=k===1?-1:1
 const bores=[]
 for(const h of holes){
  const [a,u,c]=local(f,h.pt),z=(k===0?-1:1)*(a-L/2)
  // Bolt axis in local section coordinates: across → x, up → y.
  const dir=h.n===f.c?[1,0]:h.n===f.u?[0,1]:null
  if(!dir)continue
  bores.push({z,x:flip*c,y:u,dir,r:h.d/2})
 }
 if(!bores.length)return null
 const inside=(x,y,z)=>bores.some(b=>{const dx=x-b.x,dy=y-b.y,along=dx*b.dir[0]+dy*b.dir[1],px=dx-along*b.dir[0],py=dy-along*b.dir[1];return px*px+py*py+(z-b.z)**2<b.r*b.r})
 const N=64,zs=new Set([-L/2,L/2])
 for(let i=1;i<40;i++)zs.add(-L/2+L*i/40)
 for(const b of bores)for(let i=-12;i<=12;i++){const z=b.z+i*b.r/8;if(z>-L/2&&z<L/2)zs.add(z)}
 const Z=[...zs].sort((a,b)=>a-b),pos=[]
 const quad=(a,b,c,d)=>pos.push(...a,...b,...c,...a,...c,...d)
 for(const [r,out] of [[R,1],[Ri,-1]])for(let i=0;i<N;i++){
  const a0=i/N*2*Math.PI,a1=(i+1)/N*2*Math.PI,am=(a0+a1)/2
  for(let j=0;j<Z.length-1;j++){
   const z0=Z[j],z1=Z[j+1]
   if(inside(r*Math.cos(am),r*Math.sin(am),(z0+z1)/2))continue
   const P=(a,z)=>[r*Math.cos(a),r*Math.sin(a),z]
   if(out>0)quad(P(a0,z0),P(a1,z0),P(a1,z1),P(a0,z1));else quad(P(a0,z0),P(a0,z1),P(a1,z1),P(a1,z0))
  }
 }
 for(const [z,s] of [[-L/2,-1],[L/2,1]])for(let i=0;i<N;i++){
  const a0=i/N*2*Math.PI,a1=(i+1)/N*2*Math.PI,O=(a,r)=>[r*Math.cos(a),r*Math.sin(a),z]
  if(s>0)quad(O(a0,Ri),O(a1,Ri),O(a1,R),O(a0,R));else quad(O(a0,Ri),O(a0,R),O(a1,R),O(a1,Ri))
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.scale(1/D,1/D,1/L)
 if(k===0)geo.rotateX(Math.PI/2)
 if(k===1)geo.rotateY(Math.PI/2)
 geo.computeVertexNormals()
 return geo
}
