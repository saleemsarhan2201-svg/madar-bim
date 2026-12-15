import {cadPlan} from './cadPlan.js'
self.onmessage=({data})=>{
 try{self.postMessage(cadPlan(new TextDecoder().decode(data.bytes),data.angle))}
 catch(e){self.postMessage({error:e.message})}
}
