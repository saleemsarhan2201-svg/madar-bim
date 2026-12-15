const fmt=v=>+v.toFixed(7)
export function sliceAt({vertices:v,n,hollow},y){
 const end=v.length/(hollow?2:1)-n
 if(!Number.isFinite(y)||y<v[0][1]||y>v[end][1])throw Error('Y · mm')
 let k=0
 while(k<end-n&&v[k+n][1]<y)k+=n
 const t=(y-v[k][1])/(v[k+n][1]-v[k][1])
 const mix=(a,b)=>[0,2].map(i=>a[i]+(b[i]-a[i])*t)
 const loops=[]
 for(const offset of hollow?[0,end+n]:[0]){
 const loop=[]
 for(let i=0;i<n;i++){
 const a=k+offset+i,b=k+offset+(i+1)%n
 loop.push(mix(v[a],v[a+n]))
 // The second crossing follows the diagonal shared by the two mesh triangles.
 if(t>0&&t<1)loop.push(mix(v[b],v[a+n]))
 }
 loops.push(loop)
 }
 const [ox,oz]=loops[0][0]
 let sum=0,mx=0,mz=0,perimeter=0
 loops.forEach((loop,index)=>{
 for(let i=0;i<loop.length;i++){
 const [x,z]=loop[i],[u,w]=loop[(i+1)%loop.length]
 const cross=((x-ox)*(w-oz)-(u-ox)*(z-oz))*(index?-1:1)
 sum+=cross;mx+=(x+u-2*ox)*cross;mz+=(z+w-2*oz)*cross
 perimeter+=Math.hypot(x-u,z-w)
 }
 })
 if(!(sum>0))throw Error('A')
 return {loops,y,area:sum/2,perimeter,x:ox+mx/(3*sum),z:oz+mz/(3*sum)}
}
export function cutSVG({loops,x,z,y}){
 const xs=loops[0].map(p=>p[0]),zs=loops[0].map(p=>p[1])
 const l=Math.min(...xs),r=Math.max(...xs),b=Math.min(...zs),h=Math.max(...zs)
 const scale=Math.min(590/(r-l),285/(h-b))
 const X=a=>fmt(340+(a-(l+r)/2)*scale),Z=a=>fmt(192-(a-(b+h)/2)*scale)
 const path=loops.map(loop=>'M'+loop.map(([a,c])=>X(a)+' '+Z(c)).join('L')+'Z').join(' ')
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 680 390" style="width:100%;display:block;direction:ltr"><rect width="680" height="390" fill="#f0f6fa"/><path d="'+path+'" fill="#8bcecc" stroke="#125369" stroke-width="1.5" fill-rule="evenodd"/><circle cx="'+X(x)+'" cy="'+Z(z)+'" r="4" fill="#c14a15"/><g text-anchor="middle" font-size="16" font-family="Arial" fill="#17384a"><text x="340" y="26">Y = '+fmt(y)+' mm · X / Z · REVIEW</text><text x="340" y="371">'+fmt(r-l)+' × '+fmt(h-b)+' mm</text></g></svg>'
}
export function cutDXF({loops}){
 const lines=[0,'SECTION',2,'HEADER',9,'$ACADVER',1,'AC1009',0,'ENDSEC',0,'SECTION',2,'ENTITIES']
 loops.forEach((loop,i)=>{
 const layer=i?'VOID_MM':'OUTER_MM'
 lines.push(0,'POLYLINE',8,layer,66,1,70,1,10,0,20,0,30,0)
 for(const [x,z] of loop)lines.push(0,'VERTEX',8,layer,10,fmt(x),20,fmt(z),30,0)
 lines.push(0,'SEQEND',8,layer)
 })
 return [...lines,0,'ENDSEC',0,'EOF',''].join('\r\n')
}
export function cutFiles(model,levels){
 if(!levels.length||levels.length>50)throw Error('1–50')
 const files=[],rows=['Section,Y_mm,Net_area_mm2,Total_boundary_mm,Centroid_X_mm,Centroid_Z_mm']
 levels.forEach((y,i)=>{
 const s=sliceAt(model,y),key='S'+(i+1)
 rows.push([key,...[y,s.area,s.perimeter,s.x,s.z].map(fmt)].join(','))
 files.push([key+'.svg',cutSVG(s)],[key+'.dxf',cutDXF(s)])
 })
 return [...files,['sections.csv',rows.join('\r\n')]]
}
