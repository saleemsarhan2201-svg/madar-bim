import {MAX_PARTS,MAX_DETAILS} from './limits.js'
import {cleanSheets} from './drawingSet.js'
import {memberHoles,holedGeometry} from './holes3d.js'
import {bcfZip} from './bcf.js'
import {loftPanel} from './loftClash.js'
import {cleanTasks} from './reviewTasks.js'
import {contours} from './clearances.js'
import {cage,reinforce} from './factory.js'
import {cleanRecords,cleanChecks,cleanIssues,carryIssues,clashReview} from './register.js'
import * as T from './three.module.js'
import {OrbitControls} from './orbit.js'
import {light} from './light.js'
function renderer(){
 try{return new T.WebGLRenderer({canvas:c,alpha:true,antialias:true})}
 catch(e){light();throw e}
}
const r=renderer(),s=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.001,10000),o=new OrbitControls(cam,c)
s.addEventListener('redraw',()=>draw())
r.setPixelRatio(Math.min(devicePixelRatio,2))
s.add(new T.HemisphereLight(0xffffff,0xb6c6da,1.85))
let sun=new T.DirectionalLight(0xfff8ed,2.1);sun.position.set(5,10,4);s.add(sun)
let g=new T.Group(),grid=new T.GridHelper(160,160,0xbacbd7,0xd4dfe8)
s.add(g,grid)
let cats=['Slabs','Columns and beams','Glazing','Core and stairs','Mechanical'],colors=[0xb6c4d2,0x344e68,0x41b6ca,0xe3d5bc,0xf58632],levels=['Ground','First','Second','Third','Fourth','Roof'],selected,isolated=false,wire=false
function add(geo,k,l,n,col=colors[k]){
let glass=k===2&&!editing,m=new T.Mesh(geo,new T.MeshStandardMaterial({color:col,transparent:glass,opacity:glass?.55:1,side:T.DoubleSide}))
m.userData={k,l,n};g.add(m);return m}
let cube=new T.BoxGeometry(),edges=new T.EdgesGeometry(cube),line=new T.LineBasicMaterial({color:0x263e56,transparent:true,opacity:.35})
function box(k,x,y,z,a,b,d,n,col){let m=add(cube,k,L,n,col);m.scale.set(a,b,d);m.position.set(x,y,z);if(k!==2)m.add(new T.LineSegments(edges,line));return m}
let L
for(L=0;L<=5;L++){
let y=L*3
box(0,0,y,0,21,.32,12,'Concrete slab')
if(L===5){box(3,-4,y+1,0,4,2,4,'Lift room');for(let j=0;j<3;j++)box(1,2+j*2,y+.55,-2,1.6,.8,2,'Roof unit');break}
box(3,-4,y+1.5,0,4,3,4,'Lift core')
for(let j=0;j<15;j++)box(3,-1,y+j*.2,.3*j-2,1.8,.18,.32,'Stair tread')
for(let x=-10;x<=10;x+=5){
for(let z of [-5.5,0,5.5])box(1,x,y+1.5,z,.36,3,.36,'Column')
box(1,x,y+2.65,0,.24,.4,11,'Beam')}
for(let z of [-5.5,5.5]){
box(1,0,y+2.65,z,20,.4,.24,'Beam')
for(let x=-9.5;x<10;x++){
if(z>0&&x>0)continue
box(2,x,y+1.45,z,.96,2.6,.06,'Glass panel')
box(1,x+.5,y+1.45,z,.06,2.6,.09,'Mullion')}}
for(let j=0;j<11;j++){box(2,-10,y+1.5,j-5,.08,2.7,.96,'Glass');box(1,-10,y+1.5,j-4.5,.1,2.7,.06,'Post')}
box(4,0,y+2.1,3.8,20,.27,.42,'Air duct')
for(let x of [2,6,9])box(4,x,y+2.1,0,.32,.26,8,'Duct branch')
}
function matchesSelection(m){return m===selected||(m.userData.id!=null&&m.userData.id===selected?.userData.id)}
function highlight(value){for(let item of g.children)if(matchesSelection(item))item.material.emissive.set(value)}
function show(){g.children.forEach(m=>m.visible=isolated?matchesSelection(m):layers.children[m.userData.k].lastChild.checked&&(floor.value==='*'||+floor.value===m.userData.l));count.textContent=new Set(g.children.filter(m=>m.visible).map(m=>m.userData.id??m)).size+' elements';draw()}
function reset(){stopReview();if(selected)highlight(0);selected=null;isolated=false;iso.style.display='none';info.textContent='Select an element to see its name, layer and dimensions.';show()}
function list(){layers.replaceChildren();cats.forEach((n,i)=>{let a=document.createElement('label');a.innerHTML='<i></i><span></span><input checked type=checkbox>';a.firstChild.style.background='#'+colors[i].toString(16).padStart(6,'0');a.children[1].textContent=n;a.onchange=reset;layers.append(a)})
floor.replaceChildren(new Option('All levels','*'));levels.forEach((n,i)=>floor.add(new Option(n,i)));floor.onchange=reset;reset()}
var fastView
import {batches,candidates} from './accelerate.js'
var dimsUI
function draw(){dimsUI?.draw();if(fastView)fastView.draw(()=>r.render(s,cam));else r.render(s,cam)}
function detachModel(keepShell=false){if(!keepShell){refreshLofts([]);refreshFolds([]);refreshShell(null);cloud.clear()}dimsUI?.close();
fastView?.dispose();fastView=null
s.remove(g)
let keep=new Set([cube,edges,...[...cache.values()].flat()])
g.traverse(m=>{
if(m.geometry&&!keep.has(m.geometry))m.geometry.dispose()
if(m.material&&m.material!==line)m.material.dispose()
})
}
function resize(){let w=view.clientWidth,h=view.clientHeight;r.setSize(w,h,false);let f=Math.max(15,15*h/w);Object.assign(cam,{left:-f*w/h,right:f*w/h,top:f,bottom:-f});cam.updateProjectionMatrix();draw()}
let views=[...document.querySelectorAll('nav button')].slice(1)
function home(i=0){views.forEach((b,j)=>b.classList.toggle('on',i===j));let bounds=editing&&parts.length?new T.Box3().setFromObject(g):null;if(editing&&parts.lofts?.length){bounds??=new T.Box3();bounds.expandByObject(refreshLofts(parts.lofts))}if(editing&&parts.folds?.length){bounds??=new T.Box3();bounds.expandByObject(refreshFolds(parts.folds))}if(editing&&cloud.visible()){bounds??=new T.Box3();bounds.expandByObject(cloud.visible())}if(editing&&parts.shell){bounds??=new T.Box3();bounds.expandByObject(refreshShell(parts.shell))}let center=bounds?bounds.getCenter(new T.Vector3()):new T.Vector3(0,7,0);o.target.copy(center);cam.position.set(...[[32,23,48],[0,65,.001],[0,7,65]][i]);cam.position.y-=7;cam.position.normalize().multiplyScalar(bounds?Math.max(60,bounds.getSize(new T.Vector3()).length()):60).add(center);cam.zoom=bounds?Math.min(1,Math.min(cam.top,cam.right)*1.85/bounds.getSize(new T.Vector3()).length()):1;cam.updateProjectionMatrix();o.update();draw()}
views.forEach((b,i)=>b.onclick=()=>home(i));o.addEventListener('change',draw);o.addEventListener('start',()=>views.forEach(b=>b.classList.remove('on')))
new ResizeObserver(resize).observe(view)
function btn(parent,title,d,fn){let b=document.createElement('button');b.title=title;b.setAttribute('aria-label',title);b.innerHTML='<svg viewBox="0 0 24 24"><path d="'+d+'"/></svg>';b.onclick=()=>fn(b);parent.append(b)}
let bar=document.querySelector('footer')
function zoom(v){cam.zoom=Math.min(100,Math.max(.1,cam.zoom*v));cam.updateProjectionMatrix();draw()}
btn(bar,'Zoom out','M5 12h14',()=>zoom(.8))
btn(bar,'Zoom in','M5 12h14M12 5v14',()=>zoom(1.25))
btn(bar,'Reset view','M3 9V3m0 6h6M3 9a9 9 0 1 1 1 9',()=>{list();home()})
btn(bar,'Wireframe','M12 2L2 7v10l10 5 10-5V7ZM2 7l10 5 10-5M12 12v10',b=>{wire=b.classList.toggle('on');g.children.forEach(m=>m.material.wireframe=wire);draw()})
btn(bar,'Grid','M8 3v18M16 3v18M3 8h18M3 16h18',()=>{grid.visible=!grid.visible;draw()})
btn(tools,'Fullscreen','M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',()=>document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen())
var tool,ghost,drag;let start
c.onpointerdown=e=>{if(tool){toolDown(e);return}start=e.isPrimary?e:null;side.classList.remove('open')}
c.onpointerup=e=>{if(tool){toolUp(e);return}if(!start||start.pointerId!==e.pointerId||Math.hypot(e.x-start.x,e.y-start.y)>5)return
let ray=new T.Raycaster();ray.setFromCamera({x:e.offsetX/c.clientWidth*2-1,y:1-e.offsetY/c.clientHeight*2},cam)
let hit=ray.intersectObjects(g.children.filter(a=>a.visible&&pickAllowed(a)),false).find(hit=>r.clippingPlanes.every(p=>p.distanceToPoint(hit.point)>=0));if(measuring){if(hit)measurePoint(hit.point);return}let m=hit?.object;if(editing&&pickMesh(m))return;if(!m){reset();return}if(dimsUI&&!reviewing){dimsUI.pick(m);return}openTapped(m)}
function openTapped(m){reset()
if(editing){if(parts[m.userData.index][0]>=4){jointForm(m.userData.k,m.userData.index);return}editPart(m.userData.index);return}selected=m;highlight(0x995000);let {n,k,l,id}=m.userData
info.textContent=[n,cats[k],levels[l],id?'IFC #'+id:m.scale.toArray().map(v=>v.toFixed(2)).join(' × ')+' m'].join('\n')
info.textContent+='\n'+dimsUI.describe(m)
iso.style.display='flex';iso.textContent='Isolate';side.classList.add('open');draw()}
iso.onclick=()=>{isolated=!isolated;iso.textContent=isolated?'Show others':'Isolate';show()}
initReview();resize();list();home()
file.onchange=async()=>{
const cad=file.files[0]
if(cad&&/\.d(wg|xf)$/i.test(cad.name)){
 file.value=''
 if(!editing){
 let saved
 try{saved=unpack(localStorage.getItem(key))}catch{}
 if(saved&&valid(saved)){build(saved,false);home()}
 }
 window.dispatchEvent(new CustomEvent('madar-cad',{detail:cad}));return
}
stopReview();show();let f=file.files[0];if(!f)return
msg.textContent='Opening model…';file.disabled=true
let api,id
try{
const {IfcAPI}=await import('./web-ifc-api.js');api=new IfcAPI();await api.Init(undefined,true)
id=api.OpenModel(new Uint8Array(await f.arrayBuffer()),{COORDINATE_TO_ORIGIN:true})
let group=new T.Group(),types=[],palette=[]
api.StreamAllMeshes(id,m=>{
let obj=api.GetLine(id,m.expressID),type=api.GetNameFromTypeCode(obj.type),k=types.indexOf(type)
if(k<0){k=types.push(type)-1;palette.push([0x7697af,0x44b9ba,0xeba056,0x506982,0xb7bec8][k%5])}
for(let j=0;j<m.geometries.size();j++){
let p=m.geometries.get(j),h=api.GetGeometry(id,p.geometryExpressID),v=api.GetVertexArray(h.GetVertexData(),h.GetVertexDataSize()).slice(),ix=api.GetIndexArray(h.GetIndexData(),h.GetIndexDataSize()).slice()
let geo=new T.BufferGeometry(),buf=new T.InterleavedBuffer(v,6)
geo.setAttribute('position',new T.InterleavedBufferAttribute(buf,3,0));geo.setAttribute('normal',new T.InterleavedBufferAttribute(buf,3,3));geo.setIndex(new T.BufferAttribute(ix,1))
let a=new T.Mesh(geo,new T.MeshStandardMaterial({color:palette[k],side:T.DoubleSide,wireframe:wire}))
a.applyMatrix4(new T.Matrix4().fromArray(p.flatTransformation));a.userData={n:obj.Name?.value||type,k,l:0,id:m.expressID};group.add(a);h.delete()
}})
let bounds=new T.Box3().setFromObject(group),size=bounds.getSize(new T.Vector3()),scale=20/Math.max(size.x,size.y,size.z)
if(!isFinite(scale)||!group.children.length)throw Error()
group.scale.setScalar(scale);group.position.copy(bounds.getCenter(new T.Vector3())).multiplyScalar(-scale);group.position.y=-bounds.min.y*scale
leaveEditor();detachModel();g=group;s.add(g);cats=types;colors=palette;levels=[];floor.disabled=true;document.querySelector('#name').textContent=f.name;list();home();msg.textContent=''
}catch(e){console.error(e);msg.textContent='Cannot display file. Choose an IFC file containing geometry.';setTimeout(()=>msg.textContent='',6000)}
finally{file.disabled=false;file.value='';if(id>=0)api.CloseModel(id)}
}
var sectionUI,editing=false,parts=[],redoStack=[],historyStack=[],key='madar-frame-v1'
const kinds=['Column','Beam X','Beam Z','Slab','Plate','Bolt group','Weld','End plate','Footing','Rebar mat'],tones=[0x315e83,0x10a49a,0xe89535,0xb2c6d7,0x478fc8,0xe5ab3b,0xf15b36,0x7865ad,0x69809d,0xc35d25]
function frame(){
let a=[]
for(let y of [0,4,8]){
 for(let x of [-8,0,8])for(let z of [-5,0,5]){
 a.push([0,x,y,z,.4,3.4,.4])
 if(x<8)a.push([1,x+4,y+3.4,z,8,.4,.28])
 if(z<5)a.push([2,x,y+3.4,z+2.5,.28,.4,5])
 }
 a.push([3,0,y+3.8,0,16.6,.2,10.6])
}return a}
// ArcelorMittal Sections 2024-1: h,b,tw,tf (mm), kg/m, area cm²
const profiles={
'IPE 200':[200,100,5.6,8.5,22.4,28.5],'IPE 220':[220,110,5.9,9.2,26.2,33.4],'IPE 240':[240,120,6.2,9.8,30.7,39.1],
'HEA 160':[152,160,6,9,30.4,38.8],'HEA 180':[171,180,6,9.5,35.5,45.3],'HEA 200':[190,200,6.5,10,42.3,53.8],'HEA 220':[210,220,7,11,50.5,64.3],
'HEB 160':[160,160,8,13,42.6,54.3],'HEB 180':[180,180,8.5,14,51.2,65.3],'HEB 200':[200,200,9,15,61.3,78.1]}
import {validMiter,cutShape,miterEditor,miterEdges,registerSection,extend,sectionShape,sectionPreview} from './sections.js'
extend(profiles)
const axis=[5,4,6],cache=new Map()
function size(p){
if(p[0]>=4)return jointRow(p[0],p[8])
if(!p[7])return p
let [h,b]=profiles[p[7]],l=p[axis[p[0]]];h/=1000;b/=1000
return [...p.slice(0,4),...[[b,l,h],[l,h,b],[b,h,l]][p[0]],p[7]]
}
function totals(p){
if(p[0]>=4)return [0,0]
let q=profiles[p[7]],l=p[axis[p[0]]]
if(p[0]===3&&p.miter){const [b0,e0]=miterEdges(p,0);return [p[4]*p[6]*(e0-b0),0]}
return q?[l*q[5]/10000,l*q[4]]:[p[4]*p[5]*p[6],0]
}
function shapeFor(name,k){
let key=name+k
if(!cache.has(key)){
let [h,b,w,f]=profiles[name],u=w/b/2,v=.5-f/h
let points=[[-.5,-.5],[.5,-.5],[.5,-v],[u,-v],[u,v],[.5,v],[.5,.5],[-.5,.5],[-.5,v],[-u,v],[-u,-v],[-.5,-v]]
let geo=new T.ExtrudeGeometry(sectionShape(T,name,points,h,b,w,f),{depth:1,bevelEnabled:false})
geo.translate(0,0,-.5)
if(k===0)geo.rotateX(Math.PI/2)
if(k===1)geo.rotateY(Math.PI/2)
cache.set(key,[geo,new T.EdgesGeometry(geo)])
}
return cache.get(key)
}
function profileUI(p){
let select=panel.querySelector('select'),preview=panel.querySelector('output'),inputs=[...panel.querySelectorAll('input')],old=p.slice(4,7)
if(p[0]===3){select.remove();return}
{let groups={};for(let name in profiles){let f=name.match(/^(W|IPE|HEA|HEB|HEM|UPN|UB|UC|RHS HSS|CHS HSS|CHS Pipe|RHS|CHS|L(?= ?\d))/)?.[1]||'*';(groups[f]||=document.createElement('optgroup')).label=({W:'W (AISC)','RHS HSS':'HSS □ (AISC)','CHS HSS':'HSS ○ (AISC)','CHS Pipe':'Pipe (AISC)',L:'L',UB:'UB (BS)',UC:'UC (BS)'})[f]||f;groups[f].append(new Option(name,name))}for(let f of ['IPE','HEA','HEB','HEM','UPN','UB','UC','W','L','RHS','CHS','RHS HSS','CHS HSS','CHS Pipe','*'])if(groups[f])select.append(groups[f])}
select.value=p[7]||''
function update(){
let name=select.value,q=profiles[name],row=size([...p.slice(0,4),...old,name])
inputs.forEach((el,j)=>{if(j>=3&&j+1!==axis[p[0]]){el.disabled=!!q;el.value=row[j+1]}})
preview.innerHTML=''
if(!q)return
let [h,b,w,f,kg]=q
preview.innerHTML='<svg style="width:64px;height:64px;fill:#128c85;stroke:none" viewBox="0 0 '+b+' '+h+'"><rect width="'+b+'" height="'+f+'"/><rect y="'+(h-f)+'" width="'+b+'" height="'+f+'"/><rect x="'+((b-w)/2)+'" width="'+w+'" height="'+h+'"/></svg><span>Height '+h+' · Width '+b+' mm<br>Web '+w+' · Flange '+f+' mm<br>'+kg+' kg/m · '+(kg*inputs[axis[p[0]]-1].value).toFixed(2)+' kg</span>'
sectionPreview(preview.firstChild,name,h,b,w,f)
}
select.onchange=update;inputs[axis[p[0]]-1].oninput=update;update()
}
import {jointCoords,follow,addAnchorOptions,confirmDetach,installLinks} from './links.js'
import {oriented,intersectsXZ,jointSolids} from './collision.js'
import {assemblies,meta,numberParts,pickAllowed,pickMesh,stopPicking} from './assembly.js'
import {matBudget,renderMat} from "./autoMat.js"
function valid(a){return Array.isArray(a)&&matBudget(a)&&(!a.axes||validAxes(a.axes))&&a.length<=MAX_PARTS&&a.reduce((n,p)=>n+(p?.cage?(cage(p)?.n||0):0),0)<=5000&&a.filter(p=>p?.[0]>=4).length<=MAX_DETAILS&&a.every(p=>Array.isArray(p)&&(!p.cage||!!cage(p))&&validMiter(p)&&(!p.role||p[0]===3)&&Number.isFinite(p.pitch??0)&&Math.abs(p.pitch||0)<=90&&(!p.pitch||[1,3,4,5,6,7].includes(p[0]))&&(p[0]>=4?validJoint(p)&&holesOk(p)&&validWindow(p):(p.length===7||(p.length===8&&p[0]<3&&typeof p[7]==="string"&&registerSection(profiles,p[7]))))&&Number.isInteger(p[0])&&kinds[p[0]]&&p.slice(1,7).every((v,i)=>Number.isFinite(v)&&Math.abs(v)<=500&&(i<3||v>0)))}
function leaveEditor(){redoStack=[];sectionUI?.clear();sectionUI?.update(false,false);shop.hide();editing=false;editor.hidden=true;design.textContent='Design';historyStack=[]}
function build(a,save=true){
stopReview();if(!valid(a))return alert('Check dimensions and element count (up to 30000, including 10000 details).')
let resolved=a.map(p=>Object.assign(size(Object.assign(p.slice(),p)),meta(p),{angle:p.angle||0,holes:p.holes||[]}))
numberParts(resolved);resolved=follow(resolved,jointRow)
const cuts=new Map(resolved.filter(p=>p.miter).map(p=>[p.mark,p.miter]))
if(resolved.some(p=>p.host&&(cuts.get(p.host)?.[p.end===-1?0:1]||cuts.get(p.host)?.[p.end===-1?2:3])))return alert('Miter / connection conflict')
if(!valid(resolved))return alert('Invalid geometry')
if(save&&editing){historyStack.push(parts);redoStack=[]}
sectionUI?.clear()
while(historyStack.length>30||historyStack.length>1&&historyStack.reduce((n,p)=>n+p.length,0)>65000)historyStack.shift()
let settings=a.axes||parts.axes||defaultAxes(),budget=a.budget||parts.budget||{}
resolved.lofts=a.lofts??(editing?parts.lofts||[]:[]);resolved.folds=a.folds??(editing?parts.folds||[]:[]);resolved.shell=a.shell===undefined?(editing?parts.shell??null:null):a.shell;resolved.reviewTasks=a.reviewTasks??(a.length?parts.reviewTasks:[])??[];resolved.stock=a.stock??(a.length?parts.stock:[])??[];resolved.bends=a.bends??(a.length?parts.bends:[])??[];resolved.checks=a.checks??(a.length?parts.checks:[])??[];resolved.issues=a.issues??carryIssues(parts,resolved);resolved.records=a.records??(a.length?parts.records:[])??[];resolved.sheets=a.sheets??(editing?parts.sheets:null)??{};parts=resolved;parts.axes=settings;parts.budget=budget;a=parts;shop.refresh();editing=true;editor.hidden=false;design.textContent='Design tools'
document.querySelector('#name').textContent='My project · Frame'
detachModel(true);refreshLofts(parts.lofts);refreshShell(parts.shell);refreshFolds(parts.folds);g=new T.Group();s.add(g);cats=kinds.concat(roleNames);colors=tones.concat(roleColors)
let keys=[...new Set(parts.map(p=>p.level))].sort((a,b)=>a===null?1:b===null?-1:a-b)
levels=keys.map(levelName);floor.disabled=keys.every(n=>n===null)
let volume=0,mass=0,sharedDetails=new Map(),levelIndex=new Map(keys.map((v,i)=>[v,i]))
const holed=memberHoles(a)
a.forEach(([k,x,y,z,w,h,d,name],index)=>{
if(k>=4){
let p=a[index],signature=JSON.stringify([k,p[8].slice(3),p.end,p.holes,p.windowCut])
let existing=sharedDetails.get(signature)
if(!existing){renderJoint(p,index);sharedDetails.set(signature,g.children[index])}
else{
let m=existing.clone();m.material=existing.material.clone()
m.position.set(...p[8].slice(0,3));m.userData.index=index;g.add(m)
}
return
}
let [geo,outline]=name?shapeFor(name,k):[cube,edges];if(a[index].miter){geo=cutShape(geo,a[index]);outline=new T.EdgesGeometry(geo)}else if(holed.has(index)){const hg=holedGeometry(T,a[index],holed.get(index),profiles);if(hg){geo=hg;outline=new T.EdgesGeometry(hg,30)}}let m=add(geo,k,0,kinds[k]);m.userData.index=index;m.position.set(x,y+h/2,z);m.scale.set(w,h,d);m.material.wireframe=wire;m.add(new T.LineSegments(outline,line));if(a[index].cage)reinforce(m,a[index]);if(a[index].matRule)renderMat(T,m,a[index]);let [vol,kg]=totals(a[index]);volume+=vol;mass+=kg})
g.children.forEach((m,i)=>m.rotation.set(0,parts[i].angle*Math.PI/180,(parts[i].pitch||0)*Math.PI/180,"YXZ"));g.children.forEach((m,i)=>{let p=parts[i];m.userData.l=levelIndex.get(p.level);if(p.role)stylePart(m,p)})
g.updateMatrixWorld(true)
fastView=batches(g,s)
summary.textContent='Steel section mass '+mass.toFixed(2)+' kg · Frame volume excluding connections, footings and mats '+volume.toFixed(2)+' m³ before overlap deductions. Select an element to edit.'
if(parts.lofts.length)summary.textContent+=' · '+({ar:'أجسام متغيّرة المقطع',en:'Lofts',he:'גופים בחתך משתנה'})[document.documentElement.lang]+' × '+parts.lofts.length+' · Σ V ≈ '+refreshLofts(parts.lofts).children.reduce((v,m)=>v+m.userData.volume,0).toFixed(4)+' m³'
if(parts.shell){
 const {net,volume,mass:kg}=surface(parts.shell)
 summary.textContent+=' · '+({ar:'السطح المنحني · الوزن اختياري في التحليل الساكن',en:'Curved surface · optional static weight',he:'משטח מעוגל · משקל אופציונלי בניתוח סטטי'})[document.documentElement.lang]+' · '+net.toFixed(3)+' m² · '+volume.toFixed(5)+' m³'+(parts.shell.density&&volume?' · '+kg.toFixed(2)+' kg':'')
}
list();info.textContent='Dimensions in meters. Preliminary modeling only. No structural safety checks.'
sectionUI?.update(historyStack.length,redoStack.length);try{localStorage.setItem(key,pack())}catch{summary.textContent+=' Local save failed. Download your project.'}
}
design.onclick=()=>{
if(!editing){let a;try{a=unpack(localStorage.getItem(key))}catch{}build(valid(a)?a:frame(),false);home()}
side.classList.add('open');side.scrollTop=0
}
function editPart(i,k=0){
let fresh=i===undefined,p=fresh?[[0,0,0,0,.4,3.4,.4],[1,0,3.4,0,8,.4,.28],[2,0,3.4,0,.28,.4,5],[3,0,3.8,0,16,.2,10]][k]:parts[i]
panel.innerHTML='<form><h3>'+(fresh?'Add ':'Edit ')+labelOf(p,kinds)+'</h3><p>Meters · X and Z locate the base center, and Y is the bottom elevation.</p><select aria-label="Section"><option value="">Solid rectangle</option></select><output style="display:flex;gap:16px;align-items:center;line-height:1.6;color:#185365;font-size:14px"></output><div class=fields>'+['Position X','Elevation Y','Position Z','Length X','Height Y','Width Z'].map((n,j)=>'<label>'+n+'<input type=number required step=any min="'+(j<3?-500:.001)+'" max=500 value="'+p[j+1]+'"></label>').join('')+'</div><section><button class=primary>Apply</button>'+(fresh?'':'<button type=button id=removePart style="color:#bd3434">Delete</button>')+'<button type=button id=cancelEdit>Cancel</button></section></form>'
if(!fresh&&p[0]<3&&!p.cage)miterEditor(panel,p,parts,q=>{let rows=parts.slice();rows[i]=q;build(rows);home();side.classList.remove('open')})
profileUI(p);panel.querySelector('form').onsubmit=e=>{e.preventDefault();let a=parts.slice();a[fresh?a.length:i]=[p[0],...Array.from(panel.querySelectorAll('input'),v=>v.valueAsNumber)];let profile=panel.querySelector("select")?.value;if(profile)a[fresh?a.length-1:i].push(profile);if(!fresh)Object.assign(a[i],meta(p),{angle:p.angle});build(a);home();panel.close();side.classList.remove('open')}
if(!fresh)panel.querySelector('#removePart').onclick=()=>{build(parts.filter((_,j)=>i!==j));panel.close()}
panel.querySelector('#cancelEdit').onclick=()=>panel.close();panel.showModal()
}
function download(ext,data){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:({dxf:"application/dxf",pdf:"application/pdf",svg:"image/svg+xml",csv:"text/csv",json:"application/json"})[ext]}));a.download='Madar.'+ext;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}
function action(n,fn){let b=document.createElement('button');b.textContent=n;b.onclick=fn;actions.append(b)}
import {shellUI,shellLayer,usable,surface,scheduleShell} from './shell.js'
const refreshShell=shellLayer(s)
shellUI({action,get:()=>parts,download,save(shell){const a=parts.slice();a.shell=shell;build(a);side.classList.remove('open');home()}})
import {cloudUI} from './cloudLayer.js'
const cloud=cloudUI({scene:s,action,home,draw,side})
import {studio} from './studio.js'
studio({action,jointRow,profiles,get:()=>parts,pack,download,save(rows){const before=parts;build(rows);if(before===parts)return false;home();side.classList.remove('open');return true}})
import {smartUI} from './smartEnds.js'
smartUI({action,get:()=>parts,download,save(active,rule){
 const before=parts,rows=parts.slice()
 for(const {host,end,dims,i,status} of active){
  const old=status==='update'?parts[i]:null
  const a=[0,0,0,...dims,0]
  jointCoords(7,a,host,end)
  const row=Object.assign(jointRow(7,a),meta(old),{mark:old?.mark||0,group:old?.group||host.group,host:host.mark,end,stage:0,level:host.level,angle:host.angle||0,pitch:host.pitch||0,holes:[],endRule:rule.slice()})
  if(old)rows[i]=row
  else rows.push(row)
 }
 build(rows)
 if(before===parts)return false
 home();side.classList.remove('open');return true
}})
import {foldUI,foldLayer,readFolds} from './folds.js'
import {readLofts,loftLayer} from './loft.js'
const refreshLofts=loftLayer(s)
const refreshFolds=foldLayer(s)
foldUI({action,get:()=>parts.folds||[],download,save(folds){const before=parts,a=parts.slice();a.folds=folds;build(a);if(before===parts)return false;home();side.classList.remove('open');return true}})
import {pathUI} from './pathTools.js'
pathUI({action,t:(ar,en,he)=>({ar,en,he})[document.documentElement.lang],get:()=>parts,profiles,valid,download,totals,save(rows){const before=parts;build(parts.concat(rows));if(before===parts)return false;home();side.classList.remove('open');return true}})
import {mountVault} from './vault.js'
mountVault({action,get:()=>parts,valid,download,save(rows){const before=parts;build(parts.concat(rows));if(before===parts)return false;home();side.classList.remove('open');return true}})
kinds.slice(0,4).forEach((n,k)=>action('+ '+n,()=>editPart(undefined,k)))
action('Undo',()=>historyStack.length?undoProject():alert('Nothing to undo'))
action('New project',()=>{if(confirm('Clear the local design? You can undo before leaving this page.')){build(Object.assign([],{lofts:[],folds:[],shell:null,axes:defaultAxes(),budget:{},sheets:{}}));home()}})
action('Save project',()=>download('json',pack()))
action('Open project',()=>project.click())
action('Schedule CSV',()=>download('csv','\ufeffType,X m,Y m,Z m,Length m,Height m,Width m,Section,Volume m3,Steel mass kg,Plate mm,Bolts,Diameter mm,Bolt length mm,Weld length mm,Weld leg mm,Direction,Bars,Bar diameter mm,Total length m,Y deg,Pitch deg,Part,Assembly'+(parts.shell?',Shell outside m2,Shell mm,Shell mass kg':'')+'\n'+parts.map(p=>[labelOf(p,kinds),...p.slice(1,7).map(v=>+v.toFixed(6)),p[0]>=4?'':p[7]||'Solid',...(p[0]>=4?[p[0]===8?(p[4]*p[6]*p[8][5]/1000).toFixed(6):'','',...jointData(p)]:[totals(p)[0].toFixed(6),totals(p)[1].toFixed(2),'','','','','','','']),...(p[0]>=8?barData(p):['','','']),p.angle||0,p.pitch||0,'P'+p.mark,p.group?'A'+p.group:''].join(',')+(parts.shell?',,,':'')).concat(parts.shell?[scheduleShell(parts.shell)]:[]).join('\n')))
action('Sample frame',()=>{if(confirm('Replace your design with the sample frame?')){build(Object.assign(frame(),{lofts:[],folds:[],shell:null,reviewTasks:[],stock:[],bends:[],checks:[],issues:{},records:[],sheets:{}}));home()}})
project.onchange=async()=>{try{let a=unpack(await project.files[0].text());if(!valid(a))throw Error();build(a);home();side.classList.remove('open')}catch{alert('Invalid project file')}project.value=''}

action('Steel list',()=>{
let rows=new Map()
for(let p of parts.filter(p=>p[7])){
let a=rows.get(p[7])||[0,0,0];a[0]++;a[1]+=p[axis[p[0]]];a[2]+=totals(p)[1];rows.set(p[7],a)}
panel.innerHTML='<h3>Steel schedule</h3>'+(rows.size?'<table style="width:100%;text-align:center;line-height:2"><tr><th>Section</th><th>Count</th><th>Meters</th><th>kg</th></tr>'+Array.from(rows,([n,[c,l,m]])=>'<tr><td dir=ltr>'+n+'</td><td>'+c+'</td><td>'+l.toFixed(2)+'</td><td>'+m.toFixed(2)+'</td></tr>').join('')+'</table>':'<p>Select a column or beam and choose a steel profile instead of a solid section.</p>')+'<p>Nominal mass from ArcelorMittal, excluding waste and connections. Profile corners are simplified.</p><button class=primary>Close</button>'
panel.querySelector('button').onclick=()=>panel.close();panel.showModal()
})
var measuring,marks,ruler,banner,points,reviewing
function initReview(){
marks=new T.Group();s.add(marks)
banner=document.createElement('div')
banner.style.cssText='position:absolute;bottom:91px;left:50%;transform:translateX(-50%);width:max-content;max-width:94%;padding:10px 14px;border-radius:12px;background:#142e43;color:white;line-height:1.6;text-align:center;font-size:14px'
view.append(banner)
btn(bar,'Measure distance','M3 15L15 3l6 6L9 21zM6 12l3 3m0-6 2 2m1-5 3 3',()=>{
if(measuring){stopReview();draw();return}
stopReview();show();measuring=true;ruler.classList.add('on');banner.hidden=false;banner.textContent='Pick a start point on a surface'
})
ruler=bar.lastChild;ruler.append('Measure');ruler.style.padding='9px 5px';ruler.style.gap='3px';bar.style.maxWidth='98%';bar.style.boxSizing='border-box';for(let b of bar.children)b.style.minWidth='0'
}
function clearMarks(){
for(let m of marks.children){m.geometry.dispose();m.material.dispose()}
marks.clear();points=[]
}
function stopReview(){
dimsUI?.close()
stopPicking()
document.getElementById('closeLinkView')?.remove()
if(typeof endTool==='function')endTool()
if(reviewing){reviewing.forEach(m=>m.material.emissive.set(0));reviewing=null}
measuring=false;ruler.classList.remove('on');clearMarks();banner.hidden=true
}
function measurePoint(point){
if(points.length===2)clearMarks()
points.push(point)
let geo=new T.BufferGeometry().setFromPoints(points)
let dots=new T.Points(geo,new T.PointsMaterial({color:0xf64b19,size:11*r.getPixelRatio(),depthTest:false,transparent:true}))
dots.renderOrder=1001;marks.add(dots)
if(points.length===1)banner.textContent='Pick the end point'
else{
let line=new T.Line(geo.clone(),new T.LineBasicMaterial({color:0xe44010,depthTest:false,transparent:true}))
line.renderOrder=1000;marks.add(line)
let delta=point.clone().sub(points[0]).divideScalar(g.scale.x)
banner.innerHTML='Approximate distance '+delta.length().toFixed(3)+' m<br><bdi dir=ltr>'+delta.toArray().map((n,i)=>'XYZ'[i]+' '+Math.abs(n).toFixed(3)).join(' · ')+'</bdi><br>Pick another point or tap the ruler to exit'
}
draw()
}
function pieces([k,x,y,z,w,h,d,name]){
let b=[x-w/2,y,z-d/2,x+w/2,y+h,z+d/2]
if(!name)return [b]
let [, ,tw,tf]=profiles[name],i=k===0?2:1,j=k===1?2:0
let top=b.slice(),bottom=b.slice(),web=b.slice()
top[i]=b[i+3]-tf/1000;bottom[i+3]=b[i]+tf/1000
web[i]=bottom[i+3];web[i+3]=top[i]
web[j]=(b[j]+b[j+3])/2-tw/2000;web[j+3]=web[j]+tw/1000
if(name.startsWith('CHS'))return [b]
if(/^L\s?\d/.test(name)){web[j]=b[j];web[j+3]=web[j]+tw/1000;web[i+3]=b[i+3];if(k===1){web[j+3]=b[j+3];web[j]=b[j+3]-tw/1000}return [bottom,web]}
if(/^(UPN|RHS)/.test(name)){
 web[j]=b[j];web[j+3]=web[j]+tw/1000
 if(name.startsWith('UPN')&&k===1){web[j+3]=b[j+3];web[j]=b[j+3]-tw/1000}
 if(name.startsWith('RHS')){let other=web.slice();other[j+3]=b[j+3];other[j]=b[j+3]-tw/1000;return [top,bottom,web,other]}
}
return [top,bottom,web]
}
function overlaps(a,b){
for(let i=0;i<3;i++)if(Math.min(a[i+3],b[i+3])-Math.max(a[i],b[i])<=1e-8)return false
return true
}
function solids(p){return p[0]>=5&&p[0]<=7?jointSolids(p):pieces(p).map(b=>oriented(b,p))}
function clashes(rows,start=0){
if(start)return candidates(rows.map((p,i)=>solids(p).map(b=>Object.assign(b,{i}))), (a,b)=>{
if(a.i<start&&b.i<start)return false
if(a.i>=start&&rows[a.i].host===rows[b.i].mark||b.i>=start&&rows[b.i].host===rows[a.i].mark)return false
return intersectsXZ(a,b)
})
return candidates(rows.map(solids),intersectsXZ)
}
function partName(i){return labelOf(parts[i],kinds)+' P'+parts[i].mark+' '+(parts[i][7]||'')}
function checkModel(){
stopReview();show()
let pairs=clashes(parts),limited=pairs.length>5000
if(limited)pairs.pop()
let page=0
const review=clashReview({pairs,limited,saveCheck:checks=>{const a=parts.slice();a.checks=checks;build(a)},model:()=>parts,partName,download,button,save:issues=>{const a=parts.slice();a.issues=issues;build(a)},redraw:()=>{page=0;render()}})
function button(parent,label,fn){let b=document.createElement('button');b.textContent=label;b.onclick=fn;parent.append(b);return b}
function render(){

panel.innerHTML='<h3>Clash check · '+pairs.length+(limited?' or more':'')+'</h3><p>Includes hidden elements and accounts for openings in standalone plates. Connection parts are checked separately while footings and mats use approximate boxes. Touching faces are excluded. Some intersections may be intentional.'+(limited?' Showing and exporting the first 5000 pairs only.':'')+'</p><div id=results></div><section></section>'
let results=panel.querySelector('#results'),controls=panel.querySelector('section')
loftPanel(panel,parts,solids,download);review.controls(results);const shown=review.visible();controls.style.flexWrap='wrap'
if(pairs.length)button(controls,'BCF 2.1',()=>download('bcf',bcfZip(pairs,parts,{label:partName,project:document.querySelector('#name')?.textContent||'Madar'})))
if(!pairs.length)results.textContent='No overlaps between standard parts. Check lofts separately.'
if(!shown.length&&pairs.length)results.textContent='0 / '+pairs.length
shown.slice(page*6,page*6+6).forEach(([i,j],offset)=>{
let pos=page*6+offset,pair=shown[pos]
const hitTitle=pair.map((idx,n)=>[partName(idx),review.component(pair,n)].filter(Boolean).join(" · ")).join(" × ")
let wrap=document.createElement('section');wrap.style='gap:5px;margin:4px 0';results.append(wrap)
let b=button(wrap,hitTitle,()=>{
panel.close();stopReview();side.classList.remove('open')
reviewing=[g.children[i],g.children[j]]
g.children.forEach(m=>m.visible=reviewing.includes(m))
reviewing[0].material.emissive.set(0xa12b00);reviewing[1].material.emissive.set(0x005699)
let bounds=new T.Box3().setFromObject(reviewing[0]).expandByObject(reviewing[1])
home();let center=bounds.getCenter(new T.Vector3());cam.position.add(center.clone().sub(o.target));o.target.copy(center)
let span=bounds.getSize(new T.Vector3()).length()
cam.zoom=Math.min(cam.top,cam.right)*1.55/span;cam.updateProjectionMatrix();o.update();draw()
count.textContent='Two elements';banner.hidden=false;banner.textContent=hitTitle
let row=document.createElement('section');row.style.color="#102338";row.style.gap="8px";banner.append(row)
row.style.flexWrap='wrap'
function jump(n){reset();page=Math.floor(n/6);render();panel.querySelectorAll('#results section button:first-child')[n%6].click()}
if(pos)button(row,'‹',()=>jump(pos-1))
if(pos+1<shown.length)button(row,'›',()=>jump(pos+1))
button(row,'Results',()=>{reset();home();render();panel.showModal()})
button(row,'Show all',()=>{list();home()})
})
const note=button(wrap,'✎ '+review.label(pair),()=>review.edit(pair))
note.style='background:#d9f4ee;color:#085d56;min-width:32%;overflow-wrap:anywhere'
b.style.cssText='background:#edf4f7;width:100%;margin:5px 0;color:#145e69'
})
if(page)button(controls,'Previous',()=>{page--;render()})
if((page+1)*6<shown.length)button(controls,'Next',()=>{page++;render()})
if(shown.length)button(controls,'Export CSV',()=>review.csv('\ufeffFirst element,Second element\n')).className='primary'
button(controls,'Close',()=>panel.close())
}
render();panel.showModal()
}
action('Clash check',checkModel)
import {mergeGeometries} from './merge.js'
const jointLabels=['Center X (m)','Center Y (m)','Center Z (m)','Width','Height','Thickness','Columns','Rows','Horizontal pitch','Vertical pitch','Bolt diameter','Bolt length','Weld length','Weld leg']
const jFields={4:[3,4,5],5:[6,7,8,9,10,11],6:[12,13],7:[3,4,5,6,7,8,9,10,11,12,13]}
function validJoint(p){
if(p[0]>=8)return validBase(p)
let a=p[8],k=p[0]
if(p.length!==9||p[7]!==null||!Array.isArray(a)||a.length!==15||!a.every((v,i)=>Number.isFinite(v)&&(i<3?Math.abs(v)<=500:i===14?[0,1,2].includes(v):v>=1&&v<=5000)))return false
let [,,,w,h,t,c,r,u,v,d,l,b,f]=a
if(![c,r].every(n=>Number.isInteger(n)&&n<=6))return false
if(k===4||k===6)return true
if(l<d*1.2||(c>1&&u<2*d)||(r>1&&v<2*d))return false
return k===5||(w>=(c-1)*u+2*d&&h>=(r-1)*v+2*d&&l>=t+1.2*d&&b<=h&&c===2&&u>2*(d+f))
}
function jointRow(k,a){
if(k>=8)return baseRow(k,a)
let [x,y,z,w,h,t,c,r,u,v,d,l,b,f,axis]=a
let dims=k===4?[w,h,t]:k===6?[f,b,f]:[Math.max(k===7?w:0,(c-1)*u+2*d),Math.max(k===7?h:0,(r-1)*v+2*d),k===7?2*Math.max(l-t/2,t/2+f,t/2+.65*d):l+1.3*d]
if(axis===1)dims.reverse()
if(axis===2)[dims[1],dims[2]]=[dims[2],dims[1]]
let [W,H,D]=dims.map(n=>n/1000)
return [k,x,y-H/2,z,W,H,D,null,a]
}
function jointData(p){
if(p[0]>=8)return [p[0]===8?p[8].slice(10,13).join("×"):"","","","","","","Y"]
let [,,,w,h,t,c,r,,,d,l,b,f,axis]=p[8],k=p[0],bolts=k===5||k===7,weld=k>=6
return [k===4||k===7?[w,h,t].join('×'):'',bolts?r*c:'',bolts?d:'',bolts?l:'',weld?b:'',weld?f:'',['Z','X','Y'][axis]]
}
function renderJoint(p,index){
if(p[0]>=8)return renderBase(p,index)
let k=p[0],[x,y,z,w,h,t,c,r,u,v,d,l,b,f,axis]=p[8],geos=[]
function push(geo,color,X,Y,Z){
geo=geo.index?geo.toNonIndexed():geo;geo.deleteAttribute('uv');geo.translate(X,Y,Z)
let rgb=new T.Color(color),colors=new Float32Array(geo.attributes.position.count*3)
for(let i=0;i<colors.length;i+=3)rgb.toArray(colors,i)
geo.setAttribute('color',new T.BufferAttribute(colors,3));geos.push(geo)
}
let plate=new T.Shape()
plate.moveTo(-w/2,-h/2);plate.lineTo(-w/2,h/2);plate.lineTo(w/2,h/2);plate.lineTo(w/2,-h/2);plate.closePath()
for(const loop of contours(p.windowCut))plate.holes.push(new T.Path(loop.map(([x,y])=>new T.Vector2(x,y))))
for(let [cx,cy,diam] of p.holes||[]){let hole=new T.Path();hole.absarc(cx,cy,diam/2,0,Math.PI*2,false);plate.holes.push(hole)}
if(k===5||k===7){
// Column base plate: anchor rods point down into the footing, nut on top.
let front=k===7?t/2:l/2,s=k===7&&axis===2&&p.end===-1?-1:1
for(let i=0;i<c;i++)for(let j=0;j<r;j++){
let X=(i-(c-1)/2)*u,Y=(j-(r-1)/2)*v
let hole=new T.Path();hole.absarc(X,Y,d*.54,0,Math.PI*2,false);plate.holes.push(hole)
function cyl(radius,height,n,depth,color){push(new T.CylinderGeometry(radius,radius,height,n).rotateX(Math.PI/2),color,X,Y,depth)}
cyl(d/2,l,16,s*(front-l/2),0x485666)
cyl(d*.91,d*.65,6,s*(front+d*.325),0xf9ae32)
cyl(d*.89,d*.75,6,s*(k===7?-t/2-d*.375:front-l+d*.55),0xbe791d)
}}
if(k===4||k===7)push(new T.ExtrudeGeometry(plate,{depth:t,bevelEnabled:false,curveSegments:8}),k===4?tones[4]:tones[7],0,0,-t/2)
if(k>=6){
let path=new T.Shape([new T.Vector2(0,0),new T.Vector2(f,0),new T.Vector2(0,f)])
push(new T.ExtrudeGeometry(path,{depth:b,bevelEnabled:false}).rotateX(Math.PI/2),tones[6],k===7?0:-f/2,b/2,k===7?t/2:-f/2)
}
let geo=mergeGeometries(geos)
geo.scale(.001,.001,.001)
if(p.end===-1)geo.rotateY(Math.PI)
if(axis===1)geo.rotateY(Math.PI/2)
if(axis===2)geo.rotateX(-Math.PI/2)
let m=add(geo,k,0,kinds[k],0xffffff);m.material.vertexColors=true;m.material.wireframe=wire;m.position.set(x,y,z);m.userData.index=index
m.add(new T.LineSegments(new T.EdgesGeometry(geo,28),line))
}
function focusJoint(i){
let m=g.children[i],box=new T.Box3().setFromObject(m),center=box.getCenter(new T.Vector3())
home();g.children.forEach(a=>a.visible=a===m);count.textContent='One detail'
banner.hidden=false;banner.textContent=partName(i)
let row=document.createElement('section');row.style.color="#102338";row.style.gap="8px";banner.append(row)
for(let n of ['Edit','Show frame']){
let b=document.createElement('button');b.textContent=n;b.onclick=()=>{if(n==='Edit')jointForm(parts[i][0],i);else{list();home()}};row.append(b)}
cam.position.copy(center).add(new T.Vector3(...[[24,17,58],[58,17,24],[16,58,24]][parts[i][0]>=8?2:parts[i][8][14]]));o.target.copy(center)
cam.zoom=Math.min(cam.top,cam.right)*1.35/box.getSize(new T.Vector3()).length()
cam.updateProjectionMatrix();o.update();draw();side.classList.remove('open')
}
function jointForm(k,index){
if(k>=8)return baseForm(k,index)
let fresh=index===undefined,a=fresh?[0,1,0,400,450,16,2,2,300,320,20,70,200,8,0]:parts[index][8].slice()
panel.innerHTML='<form><h3>'+kinds[k]+'</h3><p>Position in meters. Other dimensions in millimeters. Illustrative values only.</p><select id="anchor"><option value="">Manual or element end</option></select><p>Linked details follow their host. Editing coordinates unlinks them.</p><select aria-label="Face direction" id="normal"><option>Front Z</option><option>Side X</option><option>Horizontal Y</option></select><div class=fields></div><p role=alert style="color:#b33"></p><section><button class=primary>Apply</button><button type=button id=cancelJ>Cancel</button></section></form>'
let form=panel.querySelector('form'),anchor=form.querySelector('#anchor'),normal=form.querySelector('#normal')
parts.forEach((p,i)=>{if(p[0]<3)anchor.add(new Option((p[0]===0?'Top of ':'Positive end · ')+partName(i),i))})
let endSelect=addAnchorOptions(form,anchor,parts,parts[index])
if(parts[index]?.endRule){const warning=document.createElement('p');warning.textContent='Saving manually turns off automatic sizing.';form.prepend(warning)}
let fields=[0,1,2,...jFields[k]]
for(let i of fields){
let label=document.createElement('label');label.textContent=jointLabels[i]
let input=document.createElement('input');input.type='number';input.required=true;input.min=i<3?-500:1;input.max=i<3?500:i===6||i===7?6:5000;input.step=i===6||i===7?1:'any'
if(k===7&&i===6)input.readOnly=true
input.name='v'+i;label.append(input);form.querySelector('.fields').append(label)
}
function sync(){normal.selectedIndex=a[14];for(let i of fields)form.elements['v'+i].value=a[i]}
function read(){for(let i of fields)a[i]=form.elements['v'+i].valueAsNumber;a[14]=normal.selectedIndex}
function place(){
if(anchor.value==='')return
jointCoords(k,a,parts[+anchor.value],+endSelect.value)
}
anchor.onchange=endSelect.onchange=()=>{read();place();sync()}
function detach(){anchor.value='';endSelect.hidden=true}
normal.onchange=detach
form.querySelector('.fields').oninput=e=>{if(['v0','v1','v2'].includes(e.target.name))detach()}
sync()
form.onsubmit=e=>{
e.preventDefault();read();place()
let row=jointRow(k,a),rows=parts.slice(),i=fresh?rows.length:index;row.angle=anchor.value!==""?parts[+anchor.value].angle:(fresh?0:parts[i].angle);Object.assign(row,meta(parts[i]));row.holes=parts[i]?.holes||[]
delete row.endRule
row.host=anchor.value===''?0:parts[+anchor.value].mark
if(row.host)row.end=+endSelect.value
if(!row.host&&normal.selectedIndex!==parts[i]?.[8]?.[14]){row.end=1;row.pitch=0}
rows[i]=row
if(!valid(rows)){form.querySelector('[role=alert]').textContent='Check plate bounds, bolt spacing, bolt length and weld length. Limit 10000 details and 30000 elements.';return}
panel.close();build(rows);focusJoint(i)}
if(k===4&&!fresh)cutDialog(panel,parts[index],q=>{let rows=parts.slice();rows[index]=q;build(rows);home();side.classList.remove("open")})
form.querySelector("#cancelJ").onclick=()=>panel.close()
if(!fresh){
let del=document.createElement('button');del.type='button';del.textContent='Delete';del.style.color='#b33';del.onclick=()=>{panel.close();build(parts.filter((_,i)=>i!==index));home()};form.querySelector('section').append(del)
}
panel.showModal();panel.scrollTop=0
}
for(let k=4;k<=7;k++)action('+ '+kinds[k],()=>jointForm(k))
action('Details',()=>{
let ids=parts.map((p,i)=>p[0]>=4?i:-1).filter(i=>i>=0)
panel.innerHTML='<h3>Details · '+ids.length+'</h3><p>Bolts '+ids.reduce((n,i)=>n+Number(jointData(parts[i])[1]),0)+' · Weld length '+ids.reduce((n,i)=>n+Number(jointData(parts[i])[4]),0)+' mm</p><div></div><button class=primary>Close</button>'
panel.querySelector('button').onclick=()=>panel.close()
for(let i of ids){
let row=document.createElement('section');row.textContent=partName(i)
for(let title of ['View','Edit']){
let b=document.createElement('button');b.textContent=title;b.onclick=()=>{panel.close();if(title==='View'){list();focusJoint(i)}else jointForm(parts[i][0],i)};row.append(b)}
panel.querySelector('div').append(row)}
panel.showModal()
})
action('Show frame',()=>{list();home();side.classList.remove('open')})
function validBase(p){
let a=p[8]
if(p.length!==9||p[7]!==null||!Array.isArray(a)||a.length!==13||!a.every((v,i)=>Number.isFinite(v)&&(i<3?Math.abs(v)<=500:v>=1&&v<=10000)))return false
let [,,,w,d,h,cover,diam,n,m,pw,pd]=a
return [n,m].every(v=>Number.isInteger(v)&&v>=2&&v<=50)&&w>=2*cover+diam*m&&d>=2*cover+diam*n&&(p[0]===9||(h>=2*cover+2*diam&&pw<=w&&pd<=d))
}
function baseRow(k,a){
let [x,y,z,w,d,h,c,t,n,m,pw,pd,th]=a
return [k,x,y,z,w/1000,(k===8?h+th:2*t)/1000,d/1000,null,a]
}
function barData(p){
let [,,,w,d,,c,t,n,m]=p[8]
return [n+m,t,((n*(w-2*c)+m*(d-2*c))/1000).toFixed(3)]
}
function renderBase(p,i){
let [k,x,y,z]=p,[,,,w,d,h,c,t,n,m,pw,pd,th]=p[8],geos=[]
function piece(geo,color,X,Y,Z){
geo=geo.toNonIndexed();geo.translate(X,Y,Z)
let col=new T.Color(color),a=new Float32Array(geo.attributes.position.count*3)
for(let j=0;j<a.length;j+=3)col.toArray(a,j)
geo.setAttribute('color',new T.BufferAttribute(a,3));geos.push(geo)
}
let low=k===8?c:0
for(let j=0;j<n;j++)piece(new T.CylinderGeometry(t/2,t/2,w-2*c,10).rotateZ(Math.PI/2),0xe77531,0,low+t/2,(j/(n-1)-.5)*(d-2*c-t))
for(let j=0;j<m;j++)piece(new T.CylinderGeometry(t/2,t/2,d-2*c,10).rotateX(Math.PI/2),0x008d87,(j/(m-1)-.5)*(w-2*c-t),low+1.5*t,0)
if(k===8)piece(new T.BoxGeometry(pw,th,pd),0x40619b,0,h+th/2,0)
let mesh=add(mergeGeometries(geos).scale(.001,.001,.001),k,0,kinds[k],0xffffff)
mesh.material.vertexColors=true;mesh.material.wireframe=wire;mesh.userData.index=i;mesh.position.set(x,y,z)
if(k===8){
let solid=new T.Mesh(cube,new T.MeshStandardMaterial({color:0x9baec5,transparent:true,opacity:.19,depthWrite:false}));solid.scale.set(w/1000,h/1000,d/1000);solid.position.y=h/2000;solid.add(new T.LineSegments(edges,line));mesh.add(solid)
}}
function baseForm(k,i){
let a=i===undefined?[0,0,0,1400,1200,450,50,16,8,9,550,550,24]:parts[i][8].slice()
panel.innerHTML='<form><h3>'+kinds[k]+'</h3><p>Position at bottom center in meters. Dimensions in mm. Sample values for drawing only.</p><select><option value="">Manual or below a column (linked)</option></select><div class=fields></div><p role=alert style="color:#a22"></p><section><button class=primary>Apply</button><button type=button>Cancel</button></section></form>'
let form=panel.querySelector('form'),sel=form.querySelector('select')
parts.forEach((p,j)=>{if(p[0]===0&&k===8)sel.add(new Option('Below '+partName(j),j))})
sel.hidden=k===9
if(parts[i]?.host)sel.value=String(parts.findIndex(p=>p.mark===parts[i].host))
let fields=['Center X','Elevation Y','Center Z','Size X','Size Z','Concrete height',k===8?'Cover':'Edge margin','Bar diameter','Count along X','Count along Z','Plate width','Plate depth','Plate thickness']
fields.forEach((label,j)=>{
if(k===9&&(j===5||j>=10))return
form.querySelector('.fields').insertAdjacentHTML('beforeend','<label>'+label+'<input type=number name=b'+j+' required step="'+([8,9].includes(j)?1:'any')+'" value="'+a[j]+'"></label>')})
function place(){
if(!sel.value)return
let [,x,y,z]=parts[+sel.value]
;[x,y-(+form.b5.value + +form.b12.value)/1000,z].forEach((v,j)=>form.elements['b'+j].value=+v.toFixed(7))
}
sel.onchange=place
form.oninput=e=>{if(['b0','b1','b2'].includes(e.target.name))sel.value='';if(['b5','b12'].includes(e.target.name))place()}
form.querySelector('button[type=button]').onclick=()=>panel.close()
if(i!==undefined){let del=document.createElement('button');del.type='button';del.textContent='Delete';del.onclick=()=>{panel.close();build(parts.filter((_,j)=>i!==j));home()};form.querySelector('section').append(del)}
form.onsubmit=e=>{
e.preventDefault();place()
form.querySelectorAll('input').forEach(el=>a[+el.name.slice(1)]=el.valueAsNumber)
let rows=parts.slice(),index=i??rows.length;rows[index]=baseRow(k,a);Object.assign(rows[index],meta(parts[index]));rows[index].angle=parts[index]?.angle||0;rows[index].host=sel.value!==""?parts[+sel.value].mark:0
if(!valid(rows)){form.querySelector('[role=alert]').textContent='Check plate dimensions, cover, spacing and bar count (2–50 per direction).';return}
panel.close();build(rows);focusJoint(index)}
panel.showModal();panel.scrollTop=0
}
action('+ Footing',()=>baseForm(8))
action('+ Rebar mat',()=>baseForm(9))
action('Rebar list',()=>{
let rows=[]
parts.forEach((p,i)=>{
if(p[0]<8)return
let [,,,w,d,,c,t,n,m]=p[8]
for(let [axis,count,len] of [['X',n,w-2*c],['Z',m,d-2*c]])rows.push([i+1,axis,count,t,len,(count*len/1000).toFixed(3)])})
let headers=['ID','Axis','Count','Diameter mm','Length mm','Total m']
panel.innerHTML='<h3>Straight bar schedule</h3><table style="width:100%;text-align:center;font-size:13px;line-height:2">'+[headers,...rows].map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</table><p>Total '+rows.reduce((v,r)=>v+Number(r[5]),0).toFixed(3)+' m, excluding waste and laps.</p><section><button class=primary>Download CSV</button><button>Close</button></section>'
panel.querySelector('.primary').onclick=()=>download('csv','\ufeff'+[headers,...rows].map(r=>r.join(',')).join('\n'))
panel.querySelector('button:last-child').onclick=()=>panel.close();panel.showModal()
})
const sheet=document.createElement('dialog')
sheet.id='sheet'
document.body.append(sheet)
let paperStyle=document.createElement('style')
paperStyle.textContent='#sheet{width:min(1080px,96vw);padding:14px;background:#edf2f6}#sheet section{gap:8px;flex-wrap:wrap;margin:0 0 10px}#sheet select{width:auto;max-width:100%;background:white;flex:1}#sheet svg{display:block;width:100%;height:auto;stroke:none;background:white}#sheet .paper{overflow:auto}#sheet button{flex:auto}#sheet .zoomed svg{min-width:960px}#actions .drawing{grid-column:1/-1;background:#153c56;color:white;order:-1}'
document.head.append(paperStyle)
function drawings(){
if(!parts.length){alert('Add an element first.');return}
sheet.innerHTML='<section><select aria-label="Projection"><option>Plan</option><option>Front elevation</option><option>Side elevation</option></select><select aria-label="Scope"><option value="all">Whole project</option><option value="visible">Visible elements</option></select><button>Zoom in</button><button>Close</button></section><div class=paper></div><section><button class=primary>Download PDF</button><button>Download SVG</button><button>Download DXF</button></section><div role=status></div>'
let [viewType,scope]=sheet.querySelectorAll('select'),[zoomBtn,closeBtn,pdfBtn,svgBtn,dxfBtn]=sheet.querySelectorAll('button'),paper=sheet.querySelector('.paper'),status=sheet.querySelector('[role=status]')
parts.forEach((p,i)=>scope.add(new Option(partName(i),i)))
for(let n of new Set(parts.map(p=>p.group).filter(Boolean)))scope.add(new Option('A'+n,'a'+n))
for(let n of new Set(parts.map(p=>p.level).filter(x=>x!==null)))scope.add(new Option(levelName(n),'l'+n))
for(let n of new Set(parts.map(p=>p.host).filter(Boolean)))scope.add(new Option('P'+n+' + '+parts.filter(p=>p.host===n).map(p=>'P'+p.mark).join(', ').slice(0,42),'h'+n))
let source='',cad
function refresh(){
let mode=viewType.selectedIndex,items=g.children.filter((m,i)=>scope.value==='all'||(scope.value==='visible'?m.visible:scope.value==='h'+parts[i].host||scope.value==='h'+parts[i].mark||scope.value==='a'+parts[i].group||scope.value==='l'+parts[i].level||String(i)===scope.value))
status.textContent='Overall dimensions in mm. Hidden lines are shown. For review only.'
if(!items.length){paper.textContent='No visible elements. Select another scope.';pdfBtn.disabled=svgBtn.disabled=dxfBtn.disabled=true;return}
pdfBtn.disabled=svgBtn.disabled=dxfBtn.disabled=false
let ax=mode===2?'z':'x',ay=mode===0?'z':'y',sign=mode===0?1:-1
let bounds=new T.Box3()
for(let m of items)bounds.expandByObject(m,true)
let width=bounds.max[ax]-bounds.min[ax],height=bounds.max[ay]-bounds.min[ay],scale=Math.min(842/width,480/height)
let center=bounds.getCenter(new T.Vector3()),X=v=>550+(v-center[ax])*scale,Y=v=>406+sign*(v-center[ay])*scale
let x0=X(bounds.min[ax]),x1=X(bounds.max[ax]),y0=406-height*scale/2,y1=406+height*scale/2
let mm=v=>String(+(v*1000).toFixed(2)),txt=(x,y,t,size=17,anchor='middle',color='#152f46')=>'<text x="'+x+'" y="'+y+'" font-size="'+size+'" fill="'+color+'" text-anchor="'+anchor+'">'+t+'</text>'
let title=viewType.value,caption=scope.selectedOptions[0].textContent
let drawing='<svg direction="ltr" xmlns="http://www.w3.org/2000/svg" width="1120" height="792" viewBox="0 0 1120 792" font-family="Arial,sans-serif"><rect width="1120" height="792" fill="white"/><rect x="20" y="20" width="1080" height="752" fill="none" stroke="#14354e" stroke-width="2"/><path d="M20 86H1100 M20 708H1100" stroke="#14354e"/>'+txt(45,62,'MADAR   /   BIM',23,'start')+txt(1070,62,title+'   ·   '+caption,23,'end')
cad=new Map();let seen=new Set(),paths=new Map(),v=new T.Vector3()
if(mode===0&&(scope.value==='all'||scope.value.startsWith('l'))&&parts.axes.show){
let line=(u,v,x,y,l)=>'<path d="M'+u+' '+v+'L'+x+' '+y+'" stroke="#13857b" stroke-width="1.3" stroke-dasharray="9 4 2 4"/><circle cx="'+x+'" cy="'+y+'" r="11" fill="white" stroke="#13857b"/>'+txt(x,y+5,l,13)
parts.axes.x.forEach((value,i)=>{let x=X(value);if(x>=x0&&x<=x1){drawing+=line(x,y0-4,x,y1+18,String.fromCharCode(65+i));cad.set('X'+i,[10,value*1000,-bounds.min.z*1000,value*1000,-bounds.max.z*1000])}})
parts.axes.z.forEach((value,i)=>{let y=Y(value);if(y>=y0&&y<=y1){drawing+=line(x0-4,y,x1+18,y,i+1);cad.set('Z'+i,[10,bounds.min.x*1000,-value*1000,bounds.max.x*1000,-value*1000])}})
}
for(let mesh of items){
let k=mesh.userData.k,col='#'+colors[k].toString(16).padStart(6,'0')
mesh.traverse(m=>{
if(!m.isMesh)return
let stored=m.children.find(n=>n.isLineSegments)?.geometry
let geo=stored||new T.EdgesGeometry(m.geometry,32),pos=geo.attributes.position
let previous;function point(j){v.fromBufferAttribute(pos,j).applyMatrix4(m.matrixWorld)
let q=[+(v[ax]*1000).toFixed(5),+(-sign*v[ay]*1000).toFixed(5)]
if(j%2===0)previous=q
else if(String(q)!==String(previous)){
let tag=k+':'+[String(previous),String(q)].sort().join(':')
cad.set(tag,[k>=10?k+1:k,...previous,...q])}
return X(v[ax]).toFixed(2)+' '+Y(v[ay]).toFixed(2)}
let path=paths.get(col)||''
for(let j=0;j<pos.count;j+=2){
let a=point(j),b=point(j+1)
if(a===b)continue
let key=col+(a<b?a+' '+b:b+' '+a)
if(seen.has(key))continue
seen.add(key);path+='M'+a+'L'+b
}
paths.set(col,path);if(!stored)geo.dispose()
})}
for(let [col,path] of paths)drawing+='<path stroke="'+col+'" fill="none" stroke-width="1.7" d="'+path+'"/>'
let top=y0-35,left=x0-35
drawing+='<g stroke="#21465c" stroke-width="1.2" fill="none"><path d="M'+x0+' '+(y0-5)+'V'+(top-8)+' M'+x1+' '+(y0-5)+'V'+(top-8)+' M'+x0+' '+top+'H'+x1+' M'+(x0-5)+' '+y0+'H'+(left-8)+' M'+(x0-5)+' '+y1+'H'+(left-8)+' M'+left+' '+y0+'V'+y1+'"/>'
for(let [x,y] of [[x0,top],[x1,top],[left,y0],[left,y1]])drawing+='<path d="M'+(x-5)+' '+(y+5)+'l10 -10" stroke-width="2.5"/>'
drawing+='</g>'+txt(550,top-10,mm(width),19)+'<g transform="translate('+(left-10)+' 406) rotate(-90)">'+txt(0,0,mm(height),19)+'</g>'
let detail=items.length===1?parts[items[0].userData.index]:null
let note=detail?.[0]>=8?'Bars '+barData(detail)[0]+'   ·   Diameter '+barData(detail)[1]+' mm   ·   Total length '+barData(detail)[2]+' m':items.length+' elements'
drawing+=txt(48,684,ax.toUpperCase()+' / '+ay.toUpperCase()+'     ·     mm',16,'start')+txt(1070,684,note,17,'end')+txt(48,748,'A4   /   '+new Date().toISOString().slice(0,10),17,'start')+txt(1070,748,'Dimensions in mm   ·   Hidden lines are shown   ·   For review only. Do not scale from paper',17,'end')+'</svg>'
paper.innerHTML=source=drawing
}
viewType.onchange=scope.onchange=refresh
zoomBtn.onclick=()=>zoomBtn.textContent=paper.classList.toggle('zoomed')?'Zoom out':'Zoom in'
closeBtn.onclick=()=>sheet.close()
svgBtn.onclick=()=>download('svg',source)
dxfBtn.onclick=()=>exportDXF(cad)
pdfBtn.onclick=async()=>{
pdfBtn.disabled=true
try{
let img=new Image(),url=URL.createObjectURL(new Blob([source],{type:'image/svg+xml;charset=utf-8'}))
try{img.src=url;await img.decode()}finally{URL.revokeObjectURL(url)}
let cv=document.createElement('canvas');cv.width=3360;cv.height=2376;cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height)
let jpg=await new Promise(resolve=>cv.toBlob(resolve,'image/jpeg',.97))
download('pdf',makePDF(jpg))
}catch{status.textContent='Could not create PDF. Try downloading SVG.'}finally{pdfBtn.disabled=false}
}
batch({sheet,scope,viewType,refresh,source:()=>source,download,status});refresh();sheet.showModal()
}
import {batch,pdf,sectionTools,dimensionTool} from './sheets.js'
function makePDF(jpg){return pdf([jpg])}
action('2D drawings · PDF / DXF',drawings)
actions.lastChild.className='drawing'
function pack(){return JSON.stringify({version:2,sheets:parts.sheets,parts,lofts:parts.lofts,folds:parts.folds,shell:parts.shell,reviewTasks:parts.reviewTasks||[],stock:parts.stock,bends:parts.bends,checks:parts.checks,issues:parts.issues,records:parts.records||[],metadata:parts.map(meta),axes:parts.axes,holes:parts.map(p=>p.holes||[]),budget:parts.budget,angles:parts.map(p=>p.angle||0)})}
function unpack(raw){
let obj=JSON.parse(raw)
if(Array.isArray(obj)){obj.lofts=[];obj.folds=[];obj.shell=null;obj.reviewTasks=[];obj.budget={};obj.stock=[];obj.bends=[];obj.checks=[];obj.issues={};obj.records=[];return obj}
if(obj?.version!==2||!Array.isArray(obj.parts)||!Array.isArray(obj.angles)||obj.parts.length!==obj.angles.length||!obj.angles.every(Number.isFinite))throw Error()
let a=obj.parts.map((p,i)=>Object.assign(p,meta(obj.metadata?.[i]),{angle:obj.angles[i]%360,holes:obj.holes?.[i]??[]}))
if(!usable(obj.shell))throw Error();a.lofts=readLofts(obj.lofts);a.folds=readFolds(obj.folds);a.shell=obj.shell??null;a.reviewTasks=cleanTasks(obj.reviewTasks);a.stock=Array.isArray(obj.stock)?obj.stock.slice(0,10000).filter(r=>Array.isArray(r)&&r.length===2&&typeof r[0]==="string"&&r[0].length<160&&Number.isFinite(r[1])&&r[1]>=0):[];a.bends=Array.isArray(obj.bends)?obj.bends.slice(0,2000).filter(b=>Array.isArray(b)&&b.length===11&&/^M[0-9]+$/.test(b[0])&&/^[LUZ] · [12 ×]*90°$/.test(b[1])&&b.slice(2).every(Number.isFinite)):[];a.checks=cleanChecks(obj.checks);a.issues=cleanIssues(obj.issues);a.records=cleanRecords(obj.records);a.sheets=cleanSheets(obj.sheets);a.axes=obj.axes??defaultAxes();a.budget=cleanBudget(obj.budget);return a
}
function exportDXF(lines,circles=[],asText=false){
let names=['COLUMNS','BEAMS_X','BEAMS_Z','SLABS','PLATES','BOLTS','WELDS','JOINTS','FOOTINGS','REBAR','GRID','WALLS','WINDOWS','DOORS']
let out=['0','SECTION',2,'HEADER',9,'$ACADVER',1,'AC1015',9,'$INSUNITS',70,4,9,'$MEASUREMENT',70,1,0,'ENDSEC',0,'SECTION',2,'TABLES',0,'TABLE',2,'LAYER',5,'2',330,'0',100,'AcDbSymbolTable',70,15]
for(let [j,name] of ['0',...names].entries())out.push(0,'LAYER',5,(32+j).toString(16).toUpperCase(),330,'2',100,'AcDbSymbolTableRecord',100,'AcDbLayerTableRecord',2,name,70,0,62,[7,5,4,30,8,151,40,1,6,9,3,4,8,4,30][j],6,'CONTINUOUS')
out.push(0,'ENDTAB',0,'ENDSEC',0,'SECTION',2,'ENTITIES')
let id=256
for(let [k,x,y,u,v] of lines.values())out.push(0,'LINE',5,(id++).toString(16).toUpperCase(),100,'AcDbEntity',8,names[k],100,'AcDbLine',10,x,20,y,30,0,11,u,21,v,31,0)
for(let [x,y,d] of circles)out.push(0,'CIRCLE',5,(id++).toString(16).toUpperCase(),100,'AcDbEntity',8,'PLATES',100,'AcDbCircle',10,x,20,y,30,0,40,d/2)
out.push(0,'ENDSEC',0,'EOF','')
if(asText)return out.join('\r\n')
download('dxf',out.join('\r\n'))
}
const palette=document.createElement('div')
palette.id='sketch';palette.innerHTML='<h3>Draw and edit</h3><div class=fields><label>Elevation Y (m)<input type=number step=any value=0></label><label>Snap (m)<input type=number step=any value=0.1></label></div><div class=fields></div>'
editor.querySelector('h3').after(palette)
let [elev,snap]=palette.querySelectorAll('input')
for(let [i,n] of ['Draw column','Draw beam','Draw slab','Move','Copy','Rotate'].entries()){
let b=document.createElement('button');b.textContent=n;b.onclick=()=>beginTool(i);palette.lastChild.append(b)}
palette.style.marginBottom='10px'
function endTool(){
if(!tool)return
shop.clearMarker()
if(drag?.original)drag.original.visible=true
if(ghost){s.remove(ghost);ghost=null}
tool=null;drag=null;o.enabled=true;start=null;banner.hidden=true;c.style.cursor='';draw()
}
function beginTool(i){sectionUI?.clear();
if(!Number.isFinite(elev.valueAsNumber)||Math.abs(+elev.value)>500||!(+snap.value>=.001&&+snap.value<=50))return alert('Check elevation and snap interval')
if(i>=3&&!parts.length)return alert('Add an element first')
reset();home(1);side.classList.remove('open');tool={i,y:+elev.value,step:+snap.value};o.enabled=false;c.style.cursor='crosshair'
banner.hidden=false;banner.innerHTML='<span></span><section style="color:#162e44;gap:6px;margin-top:4px"><button>−</button><button>+</button><button>Cancel</button></section>'
banner.firstChild.textContent=['Click to place a column','Drag between beam ends','Drag between corners','Drag an element to move it','Drag an element to copy it','Select an element to rotate'][i]
let buttons=banner.querySelectorAll('button')
buttons[0].onclick=()=>zoom(.8);buttons[1].onclick=()=>zoom(1.25);buttons[2].onclick=()=>{endTool();home()}
if(i>=3){
let sel=document.createElement('select');sel.style.width='105px';sel.add(new Option('Select element',''))
parts.forEach((p,j)=>sel.add(new Option(partName(j),j)))
sel.onchange=()=>{if(sel.value!=='')transformForm(+sel.value,i)}
banner.lastChild.prepend(sel)}
}
function cursor(e){
let r=new T.Raycaster(),rect=c.getBoundingClientRect()
r.setFromCamera({x:(e.clientX-rect.left)/rect.width*2-1,y:1-(e.clientY-rect.top)/rect.height*2},cam)
let v=r.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-tool.y),new T.Vector3())
let round=n=>+(Math.round(n/tool.step)*tool.step).toFixed(6)
return {...shop.snap(v.x,v.z,round,drag?.index),ray:r}
}
function toolDown(e){
if(drag||e.button!==0)return
let a=cursor(e),i=tool.i
if(i>=3){
let hit=a.ray.intersectObjects(g.children.filter(m=>m.visible),false)[0]
if(!hit){banner.firstChild.textContent='Pick on the model or from the list';return}
a.original=hit.object;a.index=hit.object.userData.index
if(i===5){transformForm(a.index,i);return}
}
drag={...a,id:e.pointerId};c.setPointerCapture(e.pointerId);previewTool(e)
}
function moved(p,dx,dy,dz,angle=0){
let q=Object.assign(p.slice(),meta(p));if(q.level!==null)q.level=+(q.level+dy).toFixed(6);q.holes=p.holes;q[1]+=dx;q[2]+=dy;q[3]+=dz;q.angle=((p.angle||0)+angle)%360
if(q[0]>=4){q[8]=q[8].slice();q[8][0]+=dx;q[8][1]+=dy;q[8][2]+=dz}
return q
}
function previewTool(e){
if(tool&&!drag&&tool.i<3){cursor(e);return}
if(!tool||!drag||drag.id!==e.pointerId)return
let {x,z,label}=cursor(e),dx=x-drag.x,dz=z-drag.z,i=tool.i,len=Math.hypot(dx,dz)
if(ghost)s.remove(ghost)
if(i<3){
let p=i===0?[0,x,tool.y,z,.4,3.4,.4]:[i===1?1:3,x-dx/2,tool.y,z-dz/2,i===1?len:Math.abs(dx),i===1?.4:.2,i===1?.28:Math.abs(dz)]
p.angle=i===1?-Math.atan2(dz,dx)*180/Math.PI:0;drag.row=p
ghost=new T.Mesh(cube,previewMat);ghost.position.set(p[1],p[2]+p[5]/2,p[3]);ghost.scale.set(p[4],p[5],p[6]);ghost.rotation.y=p.angle*Math.PI/180
}else{
let m=drag.original;drag.row=moved(parts[drag.index],dx,0,dz)
ghost=m.clone();ghost.visible=true;ghost.position.x+=dx;ghost.position.z+=dz;ghost.material=previewMat
if(i===3)m.visible=false
}
s.add(ghost);draw();banner.firstChild.textContent=(label||'')+' X '+x+' · Z '+z+' · '+len.toFixed(2)+' m'
}
const previewMat=new T.MeshBasicMaterial({color:0x00aa99,transparent:true,opacity:.75,side:T.DoubleSide})
c.addEventListener('pointermove',previewTool)
c.addEventListener('pointercancel',()=>{if(tool)endTool()})
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&tool)endTool()})
function toolUp(e){
if(!drag||drag.id!==e.pointerId)return
previewTool(e)
let {row,index,x,z}=drag,i=tool.i,b=cursor(e)
if(i>=3&&x===b.x&&z===b.z){transformForm(index,i);return}
if(row.host&&i===3&&!confirmDetach(row)){endTool();return}
row.host=0;if(i===4)row.stage=0;let a=parts.slice();a[i===3?index:a.length]=row
if(!valid(a)){endTool();alert('Check dimensions and drawing points');return}
build(a);draw()
}
function transformForm(j,i){
endTool()
let rotate=i===5
panel.innerHTML='<form><h3>'+partName(j)+'</h3><p>'+(rotate?'Additional rotation around the vertical axis in degrees':'Offset in meters')+'</p><div class=fields>'+(rotate?['Y °']:['X','Y','Z']).map((n,k)=>'<label>'+n+'<input type=number step=any required min=-3600 max=3600 value="'+(rotate?90:i===4&&k===0?1:0)+'"></label>').join('')+'</div><section><button class=primary>Apply</button><button type=button>Cancel</button></section></form>'
panel.querySelector('button[type=button]').onclick=()=>panel.close()
panel.querySelector('form').onsubmit=e=>{
e.preventDefault();let values=Array.from(panel.querySelectorAll('input'),v=>v.valueAsNumber),a=parts.slice()
a[i===4?a.length:j]=rotate?moved(parts[j],0,0,0,values[0]):moved(parts[j],...values)
if(i!==4&&!confirmDetach(parts[j]))return
a[i===4?a.length:j].host=0;if(i===4)a.at(-1).stage=0
if(!valid(a))return alert('Check dimensions and drawing points')
panel.close();build(a);home(1)}
panel.showModal()
}
import {cutDialog,validWindow,fabrication,validAxes,defaultAxes,holesOk} from './fabrication.js'
const shop=fabrication({s,cam,c,draw,build,get:()=>parts,home,download,exportDXF,partName,focusJoint,axis,profiles,totals,makePDF,stopReview})
assemblies({shapeFor,axis,size,follow,jointRow,clashes,labelOf,kinds,levelName,cam,renderer:r,get:()=>parts,build,home,valid,partName,moved,stopReview,download,group:()=>g,draw,profiles})
import {architecture,roleNames,roleColors,stylePart,levelName,labelOf,cleanBudget} from './architecture.js'
architecture({get:()=>parts,build,valid,home,stopReview,download,totals,partName,drawings,editPart,sceneGroup:()=>g})
function resizeItem(p,sizes){
 const i=parts.indexOf(p)
 if(i<0)return false
 const q=moved(p,0,0,0);q.stage=0
 sizes.forEach((s,j)=>q[j+4]=s)
 if(q[0]===4){
 const [x,y,z]=q[8].slice(0,3)
 const local=[sizes.slice(),[sizes[2],sizes[1],sizes[0]],[sizes[0],sizes[2],sizes[1]]][q[8][14]]
 q[8].splice(3,3,...local.map(v=>v*1000))
 Object.assign(q,jointRow(4,q[8]))
 }else if(q[0]===1||q[0]===2)q[2]+=(p[5]-q[5])/2
 const a=parts.slice();a[i]=q
 if(!valid(a))return false
 const linked=follow(a.map(v=>Object.assign(v.slice(),v)),jointRow)
 if(!valid(linked))return false
 build(a);return parts[i]!==p
}
import {copySeries} from './direct.js'
function commitDirect(p,q,copy,positions,include){
 const index=parts.indexOf(p)
 if(index<0||!editing)return false
 const a=parts.slice(),target=copy?a.length:index
 if(copy){
  const additions=copySeries(parts,p,positions,include,moved)
  if(!additions)return false
  a.push(...additions)
 }else a[target]=q
 if(!copy)for(let i=0;i<a.length;i++)if(a[i].host===p.mark)a[i]=Object.assign(a[i].slice(),a[i],{stage:0})
 if(!valid(a))return false
 const linked=follow(a.map(v=>Object.assign(v.slice(),v)),jointRow)
 if(!valid(linked))return false
 const previous=parts
 build(a)
 if(previous===parts)return false
 dimsUI.pick(g.children[target])
 return true
}
dimsUI=dimensionTool({scene:s,commit:commitDirect,redraw:draw,resizeItem,view,tools,cam,orbit:o,openTapped,model:()=>g,rows:()=>editing?parts:null,name:partName,stop:()=>{reset();side.classList.remove('open')},download})
import {setupLang} from './lang.js';setupLang(()=>editing,pack,unpack,valid,build,home)
import {mount} from './workspace.js'
mount({get:()=>({parts,g,editing}),pack,unpack,build,valid,home,download,drawings,beginTool,checkModel})

function undoProject(){
if(!editing||!historyStack.length)return
redoStack.push(parts);build(historyStack.pop(),false);home()
}
function redoProject(){
if(!editing||!redoStack.length)return
historyStack.push(parts);build(redoStack.pop(),false);home()
}
sectionUI=sectionTools({renderer:r,get:()=>g,draw,stopReview,undo:undoProject,redo:redoProject,isEditor:()=>editing})
sectionUI.update(historyStack.length,redoStack.length)
window.addEventListener('keydown',e=>{
if(!editing||!(e.ctrlKey||e.metaKey)||document.querySelector('dialog[open]')||e.target.closest('input,select,textarea'))return
if(e.code==='KeyZ'||e.code==='KeyY'){e.preventDefault();if(e.shiftKey||e.code==='KeyY')redoProject();else undoProject()}
})

installLinks({get:()=>parts,build,valid,home,draw,cam,controls:o,sceneGroup:()=>g,stopReview,partName,jointForm,download,reset,drawings})
import {workshop} from './workshop.js'
function focusStock(ids,label,back){
 list();home()
 const bounds=new T.Box3()
 g.children.forEach((m,i)=>{
 m.visible=ids.has(parts[i].mark)
 if(m.visible)bounds.expandByObject(m)
 })
 if(bounds.isEmpty()){list();home();back();return}
 const center=bounds.getCenter(new T.Vector3())
 cam.position.sub(o.target).add(center);o.target.copy(center)
 cam.zoom=Math.min(100,Math.min(cam.top,cam.right)*1.65/bounds.getSize(new T.Vector3()).length())
 cam.updateProjectionMatrix();o.update();draw()
 side.classList.remove('open')
 count.textContent=ids.size+' · 3D'
 banner.hidden=false;banner.replaceChildren()
 const b=document.createElement('button');b.textContent=label
 b.onclick=()=>{list();home();back()}
 banner.append(b)
}
workshop({get:()=>parts,download,exportDXF,stopReview,focusStock})

import {production} from './production.js'
production({pieces,clashes,unpack,renderer:r,exportDXF,get:()=>parts,build,valid,home,download,profiles,kinds,totals,stopReview,jointRow,scene:()=>g,focusStock,checkModel,pack,partName})
