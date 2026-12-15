import {ShapeUtils,Vector2} from './three.module.js'
// Intersect triangles of the material region with the background grid.
// Each clipped triangle uses a degree-two quadrature rule.
function clip(poly,k,edge,sign){
 const out=[]
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length]
  const inside=(a[k]-edge)*sign>=0
  if(inside)out.push(a)
  if(inside!==((b[k]-edge)*sign>=0)){
   const f=(edge-a[k])/(b[k]-a[k])
   out.push([a[0]+f*(b[0]-a[0]),a[1]+f*(b[1]-a[1])])
  }
 }
 return out
}
export function materialRule(cut,n){
 const contour=[[0,0],[1,0],[1,1],[0,1]],all=contour.concat(cut)
 const vectors=points=>points.map(([x,y])=>new Vector2(x,y))
 const faces=ShapeUtils.triangulateShape(vectors(contour),[vectors(cut)])
 return (i,j)=>{
  const points=[]
  for(const tri of faces){
   let poly=tri.map(k=>[2*(all[k][0]*n-i)-1,2*(all[k][1]*n-j)-1])
   for(const axis of [0,1])for(const edge of [-1,1])poly=clip(poly,axis,edge,-edge)
   for(let k=2;k<poly.length;k++){
    const [a,b,c]=[poly[0],poly[k-1],poly[k]]
    const area=Math.abs((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]))/2
    if(area<1e-14)continue
    for(const p of [a,b,c])points.push([(a[0]+b[0]+c[0]+3*p[0])/6,(a[1]+b[1]+c[1]+3*p[1])/6,area/12])
   }
  }
  return points
 }
}
