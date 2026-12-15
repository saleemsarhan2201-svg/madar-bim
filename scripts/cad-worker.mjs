import {DwgReader,DwgWriter,DxfWriter,CadDocument,ACadVersion,Line,XYZ} from '@node-projects/acad-ts'
self.onmessage=({data})=>{
 try{
 if(data.lines){
 const doc=new CadDocument()
 doc.header.insUnits=4;doc.header.version=ACadVersion.AC1032
 for(const [,x,y,u,v] of data.lines){
 if(x===u&&y===v)continue
 const line=new Line()
 line.startPoint=new XYZ(x,y,0);line.endPoint=new XYZ(u,v,0)
 doc.modelSpace.entities.add(line)
 }
 const bytes=DwgWriter.writeToBuffer(doc)
 const read=DwgReader.readFromStream(bytes.slice().buffer)
 if([...read.modelSpace.entities].length!==[...doc.modelSpace.entities].length)throw Error()
 self.postMessage({bytes},[bytes.buffer]);return
 }
 const doc=DwgReader.readFromStream(data)
 const target=new Uint8Array(Math.min(64000000,Math.max(4000000,data.byteLength*16)))
 DxfWriter.writeToStream(target,doc)
 const bytes=target.slice(0,target.lastIndexOf(10)+1)
 if(!new TextDecoder().decode(bytes.slice(-40)).includes('EOF'))throw Error()
 self.postMessage({bytes},[bytes.buffer])
 }catch(e){console.error(String(e));self.postMessage(null)}
}
