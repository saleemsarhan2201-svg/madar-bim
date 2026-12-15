import * as T from './three.module.js'
// Rendering proxies only. The source meshes remain available for picking, IFC and drawings.
export function batches(group,scene){
 if(group.children.length<150)return null
 const sets=new Map(),batches=[],tmp=new T.Vector3(),unitBox=new T.BoxGeometry(1,1,1)
 for(const m of group.children){
 if(m.children.length!==1||!m.children[0].isLineSegments||m.material.transparent)continue
 const key=m.geometry.uuid+'-'+m.material.color.getHexString()
 if(!sets.has(key))sets.set(key,[])
 sets.get(key).push(m)
 }
 let transforms=0
 for(const list of sets.values()){
 if(list.length<6)continue
 const source=list[0],pos=source.children[0].geometry.attributes.position
 if(pos.count*list.length+transforms>2200000)continue
 transforms+=pos.count*list.length
 const mesh=new T.InstancedMesh(source.geometry,source.material.clone(),list.length)
 const buf=new T.BufferGeometry(),attr=new T.BufferAttribute(new Float32Array(pos.count*list.length*3),3)
 buf.setAttribute('position',attr)
 const edge=new T.LineSegments(buf,source.children[0].material)
 mesh.frustumCulled=edge.frustumCulled=false
 mesh.visible=edge.visible=false
 // A plain box stands in for the section shape while a very large model is dragged.
 const box=new T.InstancedMesh(unitBox,mesh.material,list.length);box.instanceMatrix=mesh.instanceMatrix;box.frustumCulled=false;box.visible=false
 scene.add(mesh,edge,box)
 batches.push({mesh,edge,box,list,pos,attr,bits:new Uint8Array(list.length),dirty:true})
 }
 if(!batches.length)return null
 // While the view is being dragged on a very large model, draw faces only (edges come back on release).
 const huge=group.children.length>4000
 let moving=false
 if(huge){addEventListener('pointerdown',e=>{if(e.target?.tagName==='CANVAS')moving=true});addEventListener('pointerup',e=>{if(moving){moving=false;scene.dispatchEvent?.({type:'redraw'})}})}
 return {
 draw(render){
 const hidden=[]
 try{
 for(let b of batches){
 const {mesh,edge,list,pos,attr,bits}=b
 for(let i=0;i<list.length;i++){
 const m=list[i],on=m.visible&&!m.material.emissive.getHex()?1:0
 if(on!==bits[i]){bits[i]=on;b.dirty=true}
 if(on){hidden.push(m);m.visible=false}
 }
 if(b.dirty){
 let used=0,n=0
 for(let i=0;i<list.length;i++)if(bits[i]){
 const mat=list[i].matrixWorld
 mesh.setMatrixAt(used++,mat)
 for(let j=0;j<pos.count;j++)tmp.fromBufferAttribute(pos,j).applyMatrix4(mat).toArray(attr.array,n++*3)
 }
 mesh.count=used;edge.geometry.setDrawRange(0,n)
 mesh.instanceMatrix.needsUpdate=attr.needsUpdate=true;b.dirty=false
 }
 mesh.material.wireframe=list[0].material.wireframe
 mesh.visible=mesh.count>0&&!moving;b.box.count=mesh.count;b.box.visible=mesh.count>0&&moving;edge.visible=mesh.count>0&&!moving
 }
 render()
 }finally{
 for(let m of hidden)m.visible=true
 for(let b of batches)b.mesh.visible=b.edge.visible=b.box.visible=false
 }
 },
 dispose(){
 for(let {mesh,edge,box} of batches){scene.remove(mesh,edge,box);mesh.dispose();box.dispose();mesh.material.dispose();edge.geometry.dispose()}
 unitBox.dispose()
 }
 }
}
// Sweep along the axis with the smallest projected overlap workload.
export function candidates(boxes,test,limit=5001){
 const bounds=boxes.map((parts,i)=>{
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
 for(const {box} of parts){
 const m=box.rotation.elements,h=box.halfSize
 for(let j=0;j<3;j++){
 const r=Math.abs(m[j])*h.x+Math.abs(m[3+j])*h.y+Math.abs(m[6+j])*h.z+1e-8
 const c=box.center.getComponent(j)
 lo[j]=Math.min(lo[j],c-r);hi[j]=Math.max(hi[j],c+r)
 }}
 return {i,lo,hi}
 })
 let best=Infinity,order=[],axis=0
 for(let d=0;d<3;d++){
 const sorted=bounds.slice().sort((a,b)=>a.lo[d]-b.lo[d])
 const ends=bounds.map(b=>b.hi[d]).sort((a,b)=>a-b)
 let score=0,off=0
 for(let i=0;i<sorted.length;i++){while(off<i&&ends[off]<sorted[i].lo[d])off++;score+=i-off}
 if(score<best){best=score;order=sorted;axis=d}
 }
 const pairs=[],y=(axis+1)%3,z=(axis+2)%3
 for(let i=0;i<order.length;i++){
 const a=order[i]
 for(let j=i+1;j<order.length&&order[j].lo[axis]<=a.hi[axis];j++){
 const b=order[j]
 if(b.lo[y]>a.hi[y]||a.lo[y]>b.hi[y]||b.lo[z]>a.hi[z]||a.lo[z]>b.hi[z])continue
 for(const x of boxes[a.i]){
 const hit=boxes[b.i].find(v=>test(x,v))
 if(!hit)continue
 const pair=[a.i,b.i]
 if(x.component||hit.component)pair.components=[x.component||'',hit.component||'']
 pairs.push(pair)
 break
 }
 if(pairs.length>=limit)return pairs
 }}
 return pairs
}
