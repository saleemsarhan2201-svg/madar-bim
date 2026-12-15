// Three-way merge of saved models (the JSON that pack() writes), part by part using marks.
// base: the version both sides started from; mine: local model; theirs: newest saved version.
// Parts changed only on one side take that side. Parts changed on both sides keep theirs unless
// the part is in `keep` (marks locked by me). New parts from both sides are kept; if both sides
// created the same mark, mine is renumbered. Global data (axes, sheets, folds …) follows the
// same rule as a whole.
const PER=['parts','metadata','holes','angles']
function index(model){
 const out=new Map()
 const n=Array.isArray(model?.parts)?model.parts.length:0
 for(let i=0;i<n;i++){
  const mark=model.metadata?.[i]?.mark
  const rec={}
  for(const k of PER)rec[k]=model[k]?.[i]
  out.set(Number.isInteger(mark)?mark:'new'+i,rec)
 }
 return out
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
export function merge(base,mine,theirs,keep=new Set()){
 const B=index(base),M=index(mine),T=index(theirs),out=new Map(),conflicts=[],renumbered=[]
 const marks=new Set([...B.keys(),...M.keys(),...T.keys()])
 for(const k of marks){
  const b=B.get(k),m=M.get(k),t=T.get(k)
  if(!b){
   // Created after base.
   if(m&&t&&!same(m,t)){out.set(k,t);renumbered.push(m)}
   else out.set(k,t||m)
   continue
  }
  const mc=!same(b,m),tc=!same(b,t)
  if(!m&&!t)continue
  if(!m){if(tc){out.set(k,t);conflicts.push(k)}continue}          // I deleted, they edited: keep theirs
  if(!t){if(mc){out.set(k,m);conflicts.push(k)}continue}          // they deleted, I edited: keep mine
  if(mc&&tc&&!same(m,t)){conflicts.push(k);out.set(k,keep.has(k)?m:t);continue}
  out.set(k,mc?m:t)
 }
 // Renumber my new parts that collided with theirs.
 let next=Math.max(0,...[...out.keys()].filter(Number.isInteger))+1
 for(const r of renumbered){
  const meta={...(r.metadata||{}),mark:next}
  out.set(next++,{...r,metadata:meta})
 }
 const merged={}
 for(const key of new Set([...Object.keys(theirs||{}),...Object.keys(mine||{})])){
  if(PER.includes(key))continue
  const b=base?.[key],m=mine?.[key],t=theirs?.[key]
  merged[key]=!same(b,m)&&same(b,t)?m:t===undefined?m:t
 }
 for(const k of PER)merged[k]=[]
 for(const rec of out.values())for(const k of PER)merged[k].push(rec[k]??(k==='holes'?[]:k==='angles'?0:k==='metadata'?{}:rec[k]))
 return {model:merged,conflicts,renumbered:renumbered.length}
}
