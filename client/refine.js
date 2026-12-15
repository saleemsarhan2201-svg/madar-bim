// Subdivision preserves original point connections. Share edge nodes only within a slab.
export function refine(nodes,source,n,bars=[]){
 if(![1,2,4,8].includes(n))throw Error('Q4 n')
 if(n===1)return bars.length?{nodes,panels:source,bars}:{nodes,panels:source}
 const pair=(a,b)=>Math.min(a,b)+'/'+Math.max(a,b)
 const matches=new Map()
 for(const bar of bars){
  const key=pair(bar.i,bar.j)
  if(matches.has(key))matches.set(key,null)
  else matches.set(key,bar)
 }
 const splits=new Map()
 const all=nodes.slice(),panels=[],edges=new Map()
 for(const cell of source){
  if(cell.wall){panels.push(cell);continue}
  if(!cell.bend||Math.abs(cell.a[1])+Math.abs(cell.b[1])>1e-10)throw Error('Q4 horizontal bending only')
  const [A,B,C,D]=cell.ids
  const grid=[]
  function make(i,j){
   const x=i/n,y=j/n
   const v=nodes[A].clone().multiplyScalar((1-x)*(1-y))
   v.addScaledVector(nodes[B],x*(1-y)).addScaledVector(nodes[C],x*y).addScaledVector(nodes[D],(1-x)*y)
   if(all.length>=4000)throw Error('Q4 > 4000')
   return all.push(v)-1
  }
  function edge(a,b,k,i,j){
   if(k===0)return a
   if(k===n)return b
   const id=pair(a,b),bar=matches.get(id)
   if(bar===null)throw Error('Duplicate beam '+id)
   const key=[bar?'beam':cell.mark,id,a<b?k:n-k].join('/')
   if(!edges.has(key))edges.set(key,make(i,j))
   if(bar){
    if(!splits.has(bar))splits.set(bar,[bar.i,...Array(n-1),bar.j])
    splits.get(bar)[bar.i===a?k:n-k]=edges.get(key)
   }
   return edges.get(key)
  }
  for(let j=0;j<=n;j++){
   const row=[]
   for(let i=0;i<=n;i++)row.push(j===0?edge(A,B,i,i,j):j===n?edge(D,C,i,i,j):i===0?edge(A,D,j,i,j):i===n?edge(B,C,j,i,j):make(i,j))
   grid.push(row)
  }
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   panels.push({...cell,w:cell.w/n,h:cell.h/n,ids:[grid[j][i],grid[j][i+1],grid[j+1][i+1],grid[j+1][i]]})
  }
 }
 const segments=bars.flatMap((bar,parent)=>{
  const path=splits.get(bar)
  if(!path)return [{...bar,parent}]
  if(path.includes(undefined))throw Error('Incomplete beam')
  return path.slice(1).map((j,k)=>({...bar,parent,i:path[k],j,L:bar.L/n,segment:k+1}))
 })
 if(segments.length>10000)throw Error('Q4 > 10000')
 return bars.length?{nodes:all,panels,bars:segments}:{nodes:all,panels}
}
export function settlement(panels,u){
 const groups=new Map()
 for(const p of panels)if(!p.wall){
  for(const id of p.ids){
   const mm=-1000*u[6*id+1]
   if(!groups.has(p.mark)||Math.abs(mm)>Math.abs(groups.get(p.mark).mm))groups.set(p.mark,{mm,node:id+1})
  }
 }
 return groups
}

// Keep the original physical member ends for end-only reports.
export function physicalEnds(bars,forces){
 const ends=[]
 bars.forEach((bar,i)=>{
  const key=bar.parent??i
  if(!ends[key])ends[key]=forces[i].slice()
  else for(let j=6;j<12;j++)ends[key][j]=forces[i][j]
 })
 return ends
}
