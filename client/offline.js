// Build a closed module graph including lazy imports and cycles. Leave resource
// URLs untouched: workers and server-only features still require the live app.
export async function offlineMap(entry,read,progress=()=>{}){
 const queued=new Set([entry+'.js']),imports={}
 let pending=[...queued]
 while(pending.length){
 const batch=pending.splice(0,6)
 await Promise.all(batch.map(async filename=>{
 progress(filename)
 const raw=await read(filename)
 const code=raw.replace(/(\bfrom\s*|\bimport\s*(?:\(\s*)?)(['"])\.\/([\w.-]+\.js)\2/g,(_,prefix,q,file)=>{
 if(!queued.has(file)){queued.add(file);pending.push(file)}
 return prefix+q+'madar/'+file+q
 })
 imports['madar/'+filename]='data:text/javascript;charset=utf-8,'+encodeURIComponent(code).replaceAll("'",'%27')
 }))
 }
 return imports
}
