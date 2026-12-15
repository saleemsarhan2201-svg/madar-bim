import {stockIndex} from './stockIndex.js'
import {matPlan} from './autoMat.js'
import {contours} from './clearances.js'
// All model dimensions are converted to millimetres before layout.
export const mm=n=>Math.round(n*1e6)/1000
export function inventory(rows,fixtures){
let bars=[],plates=[]
for(let p of rows){
let [k,,,,w,h,d,profile,a]=p,mark='P'+p.mark,group=p.group?'A'+p.group:''
const spec=[p.grade,p.finish].filter(Boolean).join(' / ')
function bar(section,length,id,kind){bars.push({section:spec&&kind!=='rebar'?section+' · '+spec:section,length,id,group,kind})}
const mesh=matPlan(p)
if(mesh)for(const set of mesh.sets)for(let layer=1;layer<=mesh.l;layer++)for(let j=1;j<=set.n;j++)
 bar('Ø '+mesh.d,set.length,mark+'-M'+layer+'-'+set.axis+j,'rebar')
if(k<3){
let [b,t,l]=[[w,d,h],[d,h,w],[w,h,d]][k]
bar(profile||'RECT '+mm(b)+'×'+mm(t),mm(l),mark,profile?'steel':'solid')
}
if(k===4||k===7||k===8){
let [width,height,thickness]=k===8?a.slice(10,13):a.slice(3,6)
let holes=fixtures(p).concat(p.holes||[]).slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1]||a[2]-b[2])
plates.push({windowCut:p.windowCut,id:mark,spec,group,width,height,thickness,holes})}
if(k>=8)for(let [axis,count,len] of [['X',a[8],a[3]],['Z',a[9],a[4]]]){
for(let j=1;j<=count;j++)bar('Ø '+a[7],len-2*a[6],mark+'-'+axis+j,'rebar')
}}
return {bars,plates}
}
function groups(list,key){
let result=new Map()
for(let item of list){let name=key(item);if(!result.has(name))result.set(name,[]);result.get(name).push(item)}
return result
}
const tol=1e-7
export function planBars(items,length,kerf,margin){
let stock=[],rejected=[]
for(let [section,parts] of groups(items,p=>p.section)){
let bins=[],index=stockIndex()
for(let part of parts.sort((a,b)=>b.length-a.length)){
let capacity=length-2*margin
if(part.length<=0||part.length>capacity+tol){rejected.push(part);continue}
let entry=index.take(part.length,tol)
if(!entry){
 entry={id:bins.length,bin:{section,parts:[],left:capacity,used:0,loss:0}}
 bins.push(entry.bin)
}
const best=entry.bin
let x=length-margin-best.left
best.parts.push({...part,x})
best.used+=part.length
let rest=Math.max(0,best.left-part.length),loss=Math.min(rest,kerf)
best.loss+=loss;best.left=rest-loss
if(best.left>0)index.add(entry)
}
stock.push(...bins)}
return {stock,rejected}
}
export function planSheets(items,W,H,kerf,margin,rotate){
let stock=[],rejected=[]
for(let parts of groups(items,p=>JSON.stringify([p.thickness,p.spec])).values()){
let {thickness,spec}=parts[0]
let bins=[]
for(let part of parts.sort((a,b)=>b.width*b.height-a.width*a.height)){
let choice
function tryFit(bin){
bin.free.forEach((r,i)=>{
for(let turned of rotate?[false,true]:[false]){
let w=turned?part.height:part.width,h=turned?part.width:part.height
if(w>r.w+tol||h>r.h+tol)continue
let excess=r.w*r.h-w*h,short=Math.min(r.w-w,r.h-h)
if(!choice||excess<choice.excess||excess===choice.excess&&short<choice.short)choice={bin,i,r,w,h,turned,excess,short}
}
})}
bins.forEach(tryFit)
if(!choice){
let sheet={thickness,spec,parts:[],free:[{x:margin,y:margin,w:W-2*margin,h:H-2*margin}],used:0}
tryFit(sheet)
if(!choice){rejected.push(part);continue}
bins.push(sheet)}
let {bin,i,r,w,h,turned}=choice
bin.free.splice(i,1)
let {x,y}=r
function free(x,y,w,h){if(w>tol&&h>tol)bin.free.push({x,y,w,h})}
let right=r.w-w-kerf,above=r.h-h-kerf
if(right*r.h>above*r.w){
free(x+w+kerf,y,right,r.h);free(x,y+h+kerf,w,above)
}else{free(x+w+kerf,y,right,h);free(x,y+h+kerf,r.w,above)}
let holes=part.holes.map(([u,v,d])=>[x+w/2+(turned?-v:u),y+h/2+(turned?u:v),d])
bin.used+=w*h
bin.parts.push({...part,x,y,w,h,turned,holes,windowCut:part.windowCut?contours(part.windowCut).map(vs=>vs.map(([u,v])=>[x+w/2+(turned?-v:u),y+h/2+(turned?u:v)])):null})
}
stock.push(...bins)}
return {stock,rejected}
}
export function summarize(items){
return [...groups(items,p=>p.section?JSON.stringify([p.section,p.length]):JSON.stringify([p.width,p.height,p.thickness,p.spec,p.holes,p.windowCut])).values()]
}
