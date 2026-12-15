import assert from 'node:assert/strict'
import {stockPlan,cleanTasks,taskId} from '../client/reviewTasks.js'
import {inspect} from '../client/delivery.js'
const part=(mark,x,grade='S235')=>Object.assign([1,x,2.9,0,4,.2,.1,'IPE 200'],{mark,grade})
const rows=[Object.assign([0,0,0,0,.4,3,.4],{mark:1}),part(2,2),part(3,2),part(4,6.003,'S355')]
const result=await inspect(rows,{byMark:new Map(),groups:new Map()},{'IPE 200':[200,100,5.6,8.5]})
for(const k of ['duplicate','gap','free'])assert.ok(result.issues.some(r=>r[0]===k),k)
const plan=stockPlan(rows,[],12000,3,0)
assert.equal(plan.bins.length,2)
assert.equal(plan.rest,11991)
assert.equal(stockPlan(rows,[],4000,3,0).excluded.length,3)
assert.equal(stockPlan(rows,[],12000,3,1).count,0)
assert.deepEqual(cleanTasks([null,['key','ok',2,'','note'],['key','bad',4,'','']]),[['key','ok',2,'','note']])
assert.notEqual(taskId(['stale','P2','R1',{rev:1}]),taskId(['stale','P2','R1',{rev:2}]))
console.log('Review checks passed')
import {taskMap} from '../client/reviewTasks.js'
const old=['["sheet","P2","IPE 200",null,null,null]','Team',2,'','text']
assert.equal(taskMap([old]).get(taskId(['sheet','P2','IPE 220']))[1],'Team')
assert.notEqual(taskId(['end','P2','+']),taskId(['end','P2','−']))
const held=stockPlan(rows,[],12000,3,0,new Set(['P2']))
assert.equal(held.count,2)
assert.deepEqual(held.excluded,[['P2','IPE 200',4000,'Review']])
