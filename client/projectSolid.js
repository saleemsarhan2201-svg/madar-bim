import {plateBoxes} from './plateVolume.js'
import {Vector3} from './three.module.js'
export function projectSolid(rows,pieces){
 const perforated=[],sources=[],boxes=[],excluded=[],reinforced=[]
 for(const p of rows){
 const id='P'+p.mark
 if(p[0]===4&&!p.angle&&!p.pitch&&!p.miter&&(p.windowCut||p.holes?.length)){
 try{
 const pieces=plateBoxes(p)
 for(const b of pieces){sources.push(id);boxes.push(b)}
 perforated.push([id,p.holes?.length||0,pieces.length])
 }catch{excluded.push(id)}
 continue
 }
 if(p[0]>4||p[7]&&(!pieces||! /^(IPE|HEA|HEB|HEM|UPN|UB|UC|RHS) |^W\d/.test(p[7]))||p.angle||p.pitch||p.miter||p.windowCut||p.holes?.length||p.role&&p.role!=='wall'){excluded.push(id);continue}
 if(p[7]){
 for(const b of pieces(p)){
 sources.push(id);boxes.push([b[0],b[2],b[1],b[3],b[5],b[4]])
 }
 continue
 }
 if(p.cage||p.matRule)reinforced.push(id)
 sources.push(id)
 boxes.push([p[1]-p[4]/2,p[3]-p[6]/2,p[2],p[1]+p[4]/2,p[3]+p[6]/2,p[2]+p[5]])
 }
 for(const [i,l] of (rows.lofts||[]).entries()){
 const [y,x,z,w,d]=l.stations[0]
 if(l.n!==4||l.stations.some(r=>r[1]!==x||r[2]!==z||r[3]!==w||r[4]!==d||r[5]))excluded.push('L'+(i+1))
 else {
 const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2,r=l.inset
 for(const [u,v,U,V] of r?[[a,c,b,c+r],[a,e-r,b,e],[a,c+r,a+r,e-r],[b-r,c+r,b,e-r]]:[[a,c,b,e]]){
 sources.push("L"+(i+1));boxes.push([u,v,y,U,V,l.stations.at(-1)[0]].map(v=>v/1000))
 }
 }
 }
 if(rows.shell)excluded.push('Shell')
 if(rows.folds?.length)excluded.push('Fold × '+rows.folds.length)
 return {sources,boxes,excluded,reinforced,perforated}
}
const perms=[[0,1],[1,2],[2,0],[1,0],[0,2],[2,1]]
export function projectMesh(item,q,h){
 if(item.excluded.length||!item.boxes.length)throw Error('Unsupported')
 const boxes=item.boxes.map(b=>b.map(v=>+v.toFixed(9)))
 const axes=[0,1,2].map(k=>[...new Set(boxes.flatMap(b=>[b[k],b[k+3]]))].sort((a,b)=>a-b))
 const steps=[q-1,q-1,h]
 const grid=axes.map((a,k)=>a.slice(1).flatMap((x,i)=>Array.from({length:steps[k]},(_,j)=>a[i]+(x-a[i])*j/steps[k])).concat(a.at(-1)))
 const maps=axes.map((a,k)=>new Map(a.map((x,i)=>[x,i*steps[k]])))
 const cells=[],top=[],blocks=new Map(),parent=[],points=[]
 function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i}
 for(const [bi,b] of boxes.entries()){
 const [a,c,e,d,f,g]=b.map((v,i)=>maps[i%3].get(v))
 if(a>=d||c>=f||e>=g)throw Error('XYZ')
 for(let y=e;y<g;y++)for(let z=c;z<f;z++)for(let x=a;x<d;x++){
 const key=[x,z,y].join()
 if(blocks.has(key))throw Error('Overlap · XYZ')
 if(blocks.size>=9500)throw Error('≤ 9500 cells')
 const ids=[]
 for(let j=0;j<8;j++){
 ids.push(parent.length);parent.push(parent.length)
 points.push([x+(j&1),z+((j>>1)&1),y+(j>>2)])
 }
 blocks.set(key,{source:item.sources[bi],loc:[x,z,y],ids})
 }
 }
 for(const {loc,ids} of blocks.values())for(let k=0;k<3;k++){
 const next=loc.slice();next[k]++
 const other=blocks.get(next.join())
 if(other)for(let i=0;i<8;i++)if(!(i&(1<<k)))parent[root(ids[i+(1<<k)])]=root(other.ids[i])
 }
 const order=[...new Set(parent.map((_,i)=>root(i)))].sort((i,j)=>points[i][2]-points[j][2]||points[i][1]-points[j][1]||points[i][0]-points[j][0])
 if(order.length>10000)throw Error('10000 nodes')
 const indexes=new Map(order.map((id,i)=>[id,i]))
 const nodes=order.map(i=>{const [x,z,y]=points[i];return new Vector3(grid[0][x],grid[2][y],grid[1][z])})
 const base=nodes.filter(v=>v.y===grid[2][0]).length
 let width=0
 for(const {loc,ids,source} of blocks.values()){
 const b=ids.map(i=>indexes.get(root(i)))
 width=Math.max(width,3*(Math.max(...b)-Math.min(...b)+1))
 for(const [i,[a,d]] of perms.entries()){
 const t=[b[0],b[1<<a],b[(1<<a)|(1<<d)],b[7]]
 if(i<3)[t[1],t[2]]=[t[2],t[1]]
 t.source=source;cells.push(t)
 }
 if(loc[2]===grid[2].length-2)top.push([b[4],b[5],b[7]],[b[4],b[7],b[6]])
 }
 if(width*width*nodes.length>450000000)throw Error('K · ↓ X/Z')
 const attached=new Set(),links=new Map()
 for(const [key,{loc}] of blocks){
 if(!loc[2])attached.add(key)
 const list=[]
 for(let i=0;i<3;i++)for(const sign of [-1,1]){const a=loc.slice();a[i]+=sign;if(blocks.has(a.join()))list.push(a.join())}
 links.set(key,list)
 }
 for(const key of attached)for(const neighbor of links.get(key))attached.add(neighbor)
 if(attached.size!==blocks.size)throw Error('Disconnected')
 return {nodes,cells,top,base,width}
}
