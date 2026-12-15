// BCF 2.1 export of clashes, readable by Solibri, Navisworks, BIMcollab, Tekla and Revit plug-ins.
// Components point at the same stable IFC GUIDs that writeIFC gives each part.
import {zip} from './packet.js'
import {ifcGuid,uuid} from './guid.js'
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'})[c])
// Model (x, y up, z) in metres to IFC (x, -z, y), the same mapping as writeIFC.
const ifc=([x,y,z])=>[x,-z,y]
function centre(p){return [p[1],p[2]+p[5]/2,p[3]]}
export function bcfFiles(pairs,rows,{author='madar@local',project='Madar',date=new Date().toISOString(),label=i=>'P'+rows[i].mark}={}){
 const files=[['bcf.version','<?xml version="1.0" encoding="UTF-8"?>\n<Version VersionId="2.1"><DetailedVersion>2.1</DetailedVersion></Version>'],
  ['project.bcfp','<?xml version="1.0" encoding="UTF-8"?>\n<ProjectExtension><Project ProjectId="'+uuid('project:'+project)+'"><Name>'+esc(project)+'</Name></Project><ExtensionSchema></ExtensionSchema></ProjectExtension>']]
 for(const [i,j] of pairs){
  const a=rows[i],b=rows[j],id=uuid('clash:'+[a.mark,b.mark].sort((x,y)=>x-y).join(':')),view=uuid('view:'+id)
  const c=centre(a).map((v,k)=>(v+centre(b)[k])/2),span=Math.max(1,...[4,5,6].map(k=>Math.max(a[k],b[k])))
  const eye=[c[0]+span*1.6,c[1]+span*1.2,c[2]+span*1.6],dir=c.map((v,k)=>v-eye[k]),len=Math.hypot(...dir)
  const P=ifc(eye),D=ifc(dir.map(v=>v/len)),U=ifc([0,1,0])
  const pt=(tag,[x,y,z])=>'<'+tag+'><X>'+x.toFixed(6)+'</X><Y>'+y.toFixed(6)+'</Y><Z>'+z.toFixed(6)+'</Z></'+tag+'>'
  const title=label(i)+' × '+label(j)
  files.push([id+'/markup.bcf','<?xml version="1.0" encoding="UTF-8"?>\n<Markup><Topic Guid="'+id+'" TopicType="Clash" TopicStatus="Open"><Title>'+esc(title)+'</Title><Priority>Normal</Priority><CreationDate>'+date+'</CreationDate><CreationAuthor>'+esc(author)+'</CreationAuthor><Description>'+esc('Madar clash: '+title)+'</Description></Topic><Viewpoints Guid="'+view+'"><Viewpoint>viewpoint.bcfv</Viewpoint></Viewpoints></Markup>'])
  files.push([id+'/viewpoint.bcfv','<?xml version="1.0" encoding="UTF-8"?>\n<VisualizationInfo Guid="'+view+'"><Components><Selection>'+[a,b].map(p=>'<Component IfcGuid="'+ifcGuid('P'+p.mark)+'" AuthoringToolId="P'+p.mark+'"/>').join('')+'</Selection><Visibility DefaultVisibility="true"/></Components><PerspectiveCamera>'+pt('CameraViewPoint',P)+pt('CameraDirection',D)+pt('CameraUpVector',U)+'<FieldOfView>60</FieldOfView></PerspectiveCamera></VisualizationInfo>'])
 }
 return files
}
export const bcfZip=(pairs,rows,o)=>zip(bcfFiles(pairs,rows,o))
