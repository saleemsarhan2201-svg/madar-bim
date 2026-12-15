export function ring(sectors=100,width=5,height=8){
 const rows=[]
 const point=(s,j)=>[(15+2*j)*Math.cos(s*2*Math.PI/sectors),(15+2*j)*Math.sin(s*2*Math.PI/sectors)]
 function beam(a,b,y){
  const dx=b[0]-a[0],dz=b[1]-a[1]
  rows.push(Object.assign([1,(a[0]+b[0])/2,y-.15,(a[1]+b[1])/2,Math.hypot(dx,dz),.3,.2],{angle:-Math.atan2(dz,dx)*180/Math.PI}))
 }
 for(let s=0;s<sectors;s++)for(let j=0;j<width;j++)for(let k=0;k<height;k++){
  const p=point(s,j)
  if(k)rows.push(Object.assign([0,p[0],3*(k-1),p[1],.4,3,.3],{angle:-360*s/sectors}))
  beam(p,point(s+1,j),3*k)
  if(j&&k>0&&!(j===1&&k<=3&&height===8))beam(p,point(s,j-1),3*k)
 }
 return rows
}
