import assert from 'node:assert/strict'
import {merge} from '../client/liveMerge.js'
const model=list=>({version:2,axes:{x:[0,6]},parts:list.map(p=>p[1]),metadata:list.map(p=>({mark:p[0]})),holes:list.map(()=>[]),angles:list.map(()=>0)})
const base=model([[1,[0,0,0,0,.3,3,.3]],[2,[1,3,3,0,6,.4,.2]],[3,[0,6,0,0,.3,3,.3]]])
// I change P1, they change P3: both kept
let mine=model([[1,[0,0,0,0,.3,3.5,.3]],[2,[1,3,3,0,6,.4,.2]],[3,[0,6,0,0,.3,3,.3]]])
let theirs=model([[1,[0,0,0,0,.3,3,.3]],[2,[1,3,3,0,6,.4,.2]],[3,[0,6,0,0,.3,4,.3]]])
let r=merge(base,mine,theirs)
const byMark=m=>new Map(m.metadata.map((x,i)=>[x.mark,m.parts[i]]))
assert.equal(byMark(r.model).get(1)[5],3.5);assert.equal(byMark(r.model).get(3)[5],4);assert.equal(r.conflicts.length,0)
// Both change P2: theirs wins unless I hold the lock
mine=model([[1,[0,0,0,0,.3,3,.3]],[2,[1,3,3,0,6,.5,.2]],[3,[0,6,0,0,.3,3,.3]]])
theirs=model([[1,[0,0,0,0,.3,3,.3]],[2,[1,3,3,0,6,.45,.2]],[3,[0,6,0,0,.3,3,.3]]])
assert.equal(byMark(merge(base,mine,theirs).model).get(2)[5],.45)
assert.equal(byMark(merge(base,mine,theirs,new Set([2])).model).get(2)[5],.5)
// I delete P3 while they add P4 with the same mark I also added: both kept, mine renumbered
mine=model([[1,[0,0,0,0,.3,3,.3]],[2,[1,3,3,0,6,.4,.2]],[4,[0,12,0,0,.3,3,.3]]])
theirs=model([[1,[0,0,0,0,.3,3,.3]],[2,[1,3,3,0,6,.4,.2]],[3,[0,6,0,0,.3,3,.3]],[4,[0,9,0,0,.3,3,.3]]])
r=merge(base,mine,theirs)
const m=byMark(r.model)
assert(!m.has(3),'my delete applied');assert.equal(m.get(4)[1],9);assert.equal(m.get(5)[1],12);assert.equal(r.renumbered,1)
// Global data: mine changed axes, theirs unchanged → mine
mine=model([[1,[0,0,0,0,.3,3,.3]]]);mine.axes={x:[0,8]}
r=merge(base,mine,base);assert.deepEqual(r.model.axes,{x:[0,8]})
assert.equal(r.model.parts.length,r.model.metadata.length)
console.log('Live merge: parallel edits, locks, deletes, new parts and global data passed')
