// Only a common ancestor selected or sent by this tab may drive a merge.
export function ancestor(memory,revision){
 if(!revision||typeof revision!=='string')return null
 return memory.sent.get(revision)??(memory.base?.id===revision?memory.base.raw:null)
}
export function sessionState(memory,raw,pending){
 const dirty=memory.clean!==undefined&&raw!==memory.clean
 if(pending)return dirty?'conflict':'incoming'
 return dirty?'local':'connected'
}
export function rememberSend(memory,id,raw){
 memory.sent.set(id,raw)
 while(memory.sent.size>8)memory.sent.delete(memory.sent.keys().next().value)
 memory.clean=raw
 memory.previous=id
}
export function currentMerge(preview,now,slot,event,stopped){
 return !stopped&&preview===now&&slot===event
}
