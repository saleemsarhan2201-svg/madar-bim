import {Vector3} from './three.module.js'
import {ifcGuid} from './guid.js'
export function writeIFC(group,rows){
let records=[],id=0
function record(code){records.push('#'+(++id)+'='+code+';');return '#'+id}
function guid(){let chars='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$',bytes=crypto.getRandomValues(new Uint8Array(22));bytes[0]&=3;return "'"+Array.from(bytes,x=>chars[x&63]).join('')+"'"}
let origin=record('IFCCARTESIANPOINT((0.,0.,0.))'),axis=record('IFCAXIS2PLACEMENT3D('+origin+',$,$)'),context=record("IFCGEOMETRICREPRESENTATIONCONTEXT($,'Model',3,1.E-6,"+axis+",$)"),length=record('IFCSIUNIT(*,.LENGTHUNIT.,$,.METRE.)'),units=record('IFCUNITASSIGNMENT(('+length+'))')
let project=record("IFCPROJECT("+guid()+",$,'Madar',$,$,$,$,("+context+"),"+units+")")
let building=record("IFCBUILDING("+guid()+",$,'Madar',$,$,$,$,$,.ELEMENT.,$,$,$)")
function link(a,b){record('IFCRELAGGREGATES('+guid()+',$,$,$,'+a+',('+b+'))')}
link(project,building)
group.updateMatrixWorld(true)
let products=[],types=['IFCCOLUMN','IFCBEAM','IFCBEAM','IFCSLAB','IFCPLATE','IFCBUILDINGELEMENTPROXY','IFCBUILDINGELEMENTPROXY','IFCBUILDINGELEMENTPROXY','IFCFOOTING','IFCBUILDINGELEMENTPROXY']
for(let [i,root] of group.children.entries()){
let faces=[],row=rows[i],type=row.role?'IFC'+row.role.toUpperCase():types[row[0]]
root.traverse(m=>{
if(!m.isMesh)return
let pos=m.geometry.attributes.position,ix=m.geometry.index,v=new Vector3(),pts=[],indices=[],map=new Map()
for(let j=0;j<(ix?.count??pos.count);j++){
v.fromBufferAttribute(pos,ix?ix.getX(j):j).applyMatrix4(m.matrixWorld)
let key=[v.x,-v.z,v.y].map(x=>x.toFixed(7)).join(',')
if(!map.has(key)){pts.push('('+key+')');map.set(key,pts.length)}
indices.push(map.get(key))
}
let triangles=[]
for(let j=0;j<indices.length;j+=3){let a=indices.slice(j,j+3);if(new Set(a).size===3)triangles.push('('+a.join(',')+')')}
let list=record('IFCCARTESIANPOINTLIST3D(('+pts.join(',')+'))')
faces.push(record('IFCTRIANGULATEDFACESET('+list+',$,$,('+triangles.join(',')+'),$)'))
})
let rep=record("IFCSHAPEREPRESENTATION("+context+",'Body','Tessellation',("+faces.join(',')+"))"),body=record('IFCPRODUCTDEFINITIONSHAPE($,$,('+rep+'))')
let placement=record('IFCLOCALPLACEMENT($,'+axis+')')
let name=(row.role||['Column','Beam X','Beam Z','Slab','Plate','Bolts','Weld','Connection','Footing','Rebar'][row[0]])+' P'+row.mark+(row.group?' A'+row.group:'')+' '+(row[7]||'')
let tail=['window','door'].includes(row.role)?",$,"+row[5].toFixed(7)+","+row[4].toFixed(7)+",.NOTDEFINED.,.NOTDEFINED.,$)":",$,.NOTDEFINED.)"
products.push(record(type+"('"+ifcGuid('P'+row.mark)+"',$,'"+name+"',$,$,"+placement+','+body+tail))
}
const materials=new Map()
rows.forEach((p,i)=>{
 if(p.grade&&p[0]!==7){
 if(!materials.has(p.grade))materials.set(p.grade,record("IFCMATERIAL('"+p.grade+"',$,$)"))
 record('IFCRELASSOCIATESMATERIAL('+guid()+",$,$,$,("+products[i]+'),'+materials.get(p.grade)+')')
 }
 const props=[]
 for(const [k,v] of [['Grade',p.grade],['Finish',p.finish]])if(v)props.push(record("IFCPROPERTYSINGLEVALUE('"+(p[0]===7?'Plate':'')+k+"',$,IFCLABEL('"+v+"'),$)"))
 if(props.length){
 const set=record("IFCPROPERTYSET("+guid()+",$,'Madar_Fabrication',$,("+props.join(',')+"))")
 record('IFCRELDEFINESBYPROPERTIES('+guid()+",$,$,$,("+products[i]+'),'+set+')')
 }
})
let productIDs=new Map(rows.map((row,i)=>[row.mark,products[i]]))
rows.forEach((row,i)=>{
if(row.host&&productIDs.has(row.host))record('IFCRELCONNECTSELEMENTS('+guid()+",$,'"+(row.end<0?'Start':'End')+"',$,$,"+productIDs.get(row.host)+','+products[i]+')')
})
let floors=new Map()
rows.forEach((p,i)=>{
let level=p.level??null
if(!floors.has(level))floors.set(level,new Map())
let groups=floors.get(level)
if(!groups.has(p.group))groups.set(p.group,[])
groups.get(p.group).push(products[i])
})
let levels=[]
for(let [level,groups] of floors){
let floor=record("IFCBUILDINGSTOREY("+guid()+",$,'"+(level===null?'Model':'Level '+level)+"',$,$,$,$,$,.ELEMENT.,"+(level||0).toFixed(6)+")")
levels.push(floor)
let top=[]
for(let [id,children] of groups){
if(!id){top.push(...children);continue}
let parent=record("IFCELEMENTASSEMBLY("+guid()+",$,'A"+id+"',$,$,$,$,$,.NOTDEFINED.,.NOTDEFINED.)")
record('IFCRELAGGREGATES('+guid()+',$,$,$,'+parent+',('+children.join(',')+'))')
top.push(parent)
}
record('IFCRELCONTAINEDINSPATIALSTRUCTURE('+guid()+',$,$,$,('+top.join(',')+'),'+floor+')')
}
record('IFCRELAGGREGATES('+guid()+',$,$,$,'+building+',('+levels.join(',')+'))')
return "ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('ViewDefinition [ReferenceView_V1.2]'),'2;1');\nFILE_NAME('Madar.ifc','"+new Date().toISOString().slice(0,19)+"',('Madar'),('Madar'),'Madar BIM','Madar BIM','');\nFILE_SCHEMA(('IFC4'));\nENDSEC;\nDATA;\n"+records.join('\n')+"\nENDSEC;\nEND-ISO-10303-21;\n"
}
