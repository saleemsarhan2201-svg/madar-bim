import assert from 'node:assert/strict'
import {Worker} from 'node:worker_threads'
const source=`import {parentPort} from 'node:worker_threads'
globalThis.self={postMessage:(msg,transfer)=>parentPort.postMessage(msg,transfer)}
await import('${new URL('../client/networkWorker.js',import.meta.url)}')
parentPort.on('message',data=>self.onmessage({data}))`
const w=new Worker(new URL('data:text/javascript,'+encodeURIComponent(source)))
const file=new Blob([Array.from({length:200000},(_,i)=>[i+1,i,0,0,i+1,0,0].join(',')).join('\n')])
let updates=0
try{
const r=await new Promise((resolve,reject)=>{
 w.on('error',reject)
 w.on('message',r=>{if(r.progress)updates++;else resolve(r)})
 w.postMessage(file)
})
assert.equal(r.nodes,200001);assert.equal(r.count,200000);assert.equal(r.groups,1)
assert.equal(updates,20)
assert.equal(new TextDecoder().decode(r.bytes).split('\n').length,200001)
console.log(r.count,r.nodes,updates,r.bytes.length)
}finally{await w.terminate()}
