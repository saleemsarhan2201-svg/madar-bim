import {readAxes,network} from './network.js'
self.onmessage=async({data:file})=>{
 try{
 const raw=await file.text()
 function* rows(){
 let n=0
 for(const row of readAxes(raw)){
 if(++n%10000===0)self.postMessage({progress:n})
 yield row
 }
 }
 const result=network(rows())
 const {count,nodes,groups,tips,problems}=result
 const bytes=new TextEncoder().encode(result.csv())
 self.postMessage({count,nodes,groups,tips,issues:problems.length,problems:problems.slice(0,15),bytes},[bytes.buffer])
 }catch{self.postMessage({error:true})}
}
