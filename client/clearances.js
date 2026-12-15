// Local coordinates from the lower left of the unrotated plate.
export function clearances(width,height,holes,edgeLimit,gapLimit,cut=null){
 const test=(value,limit)=>value < -1e-7?'OVERLAP':value<=1e-7?'TOUCH':value+1e-7<limit?'LOW':''
 return holes.map(([x,y,d],i)=>{
 const edges=[x,width-x,y,height-y],edge=Math.min(...edges)-d/2
 let gap=Infinity,nearest=null
 holes.forEach(([u,v,r],j)=>{
 if(j===i)return
 const dist=Math.hypot(u-x,v-y)-(r+d)/2
 if(dist<gap){nearest='H'+(j+1);gap=dist}
 })
 contours(cut).forEach((v,j)=>{
 const dist=pointGap([x-width/2,y-height/2],v)-d/2
 if(dist<gap){nearest='C'+(j+1);gap=dist}
 })
 return {side:['X−','X+','Y−','Y+'][edges.indexOf(Math.min(...edges))],edge,gap,nearest,a:test(edge,edgeLimit),b:test(gap,gapLimit)}
 })
}

// Legacy projects store the vertices of a single opening directly.
export function contours(v){
 return !v?[]:Array.isArray(v[0]?.[0])?v:[v]
}
export function pointGap([x,y],loop){
 let gap=Infinity,inside=false
 for(let i=0;i<loop.length;i++){
 const [a,b]=loop[i],[c,d]=loop[(i+1)%loop.length],dx=c-a,dy=d-b
 const u=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1)))
 gap=Math.min(gap,Math.hypot(a+u*dx-x,b+u*dy-y))
 if((b>y)!==(d>y)&&x<a+dx*(y-b)/dy)inside=!inside
 }
 return inside?-gap:gap
}
export function loopGap(a,b){
 const side=([x,y],[u,v],[p,q])=>(u-x)*(q-y)-(v-y)*(p-x)
 let min=Infinity
 for(const p of a)min=Math.min(min,pointGap(p,b))
 for(const p of b)min=Math.min(min,pointGap(p,a))
 if(min<=0)return min
 for(let i=0;i<a.length;i++){
 const p=a[i],q=a[(i+1)%a.length]
 for(let j=0;j<b.length;j++){
 const u=b[j],v=b[(j+1)%b.length]
 if(side(p,q,u)*side(p,q,v)<0&&side(u,v,p)*side(u,v,q)<0)return 0
 }}
 return min
}
export function polygonChecks(w,h,holes,cuts,edge,gap){
 const issues=[]
 const check=(i,j,value,limit)=>{
 if(value<=1e-7||value+1e-7<limit)issues.push({i,j,actual:+value.toFixed(4),limit})
 }
 cuts.forEach((loop,n)=>{
 const id='C'+(n+1)
 check(id,null,Math.min(...loop.map(([x,y])=>Math.min(w/2-Math.abs(x),h/2-Math.abs(y)))),edge)
 holes.forEach(([x,y,d],i)=>check(i,id,pointGap([x-w/2,y-h/2],loop)-d/2,gap))
 for(let j=0;j<n;j++)check(id,'C'+(j+1),loopGap(loop,cuts[j]),gap)
 })
 return issues
}
