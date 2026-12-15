import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from '../client/three.module.js'
import {loftLayer,readLofts,shiftLoft,loftArchive} from '../client/loft.js'
const base={stations:[[0,1000,0,400,200,0],[2000,1200,0,400,200,0]],n:4,inset:20}
const moved={...base,stations:shiftLoft(base.stations,[2000,3000,500,90])}
assert.deepEqual(moved.stations[1],[5000,3000,300,400,200,90])
const list=readLofts([base,moved])
const scene=new T.Scene(),refresh=loftLayer(scene),group=refresh(list)
assert.equal(group.children.length,2)
assert(Math.abs(group.children[0].userData.volume-group.children[1].userData.volume)<1e-8)
assert.equal(group.children[1].position.y,3)
assert.equal(new T.Box3().setFromObject(group).max.y,5)
assert.equal(refresh([]).children.length,0)
assert.throws(()=>readLofts(Array(101).fill(base)))
assert.throws(()=>readLofts([{...base,inset:150}]))
assert.throws(()=>readLofts([{...base,stations:base.stations.slice().reverse()}]))
assert((await loftArchive(list).text()).includes('L2.obj'))
for(const name of ['app','app-en','app-he']){
 const source=readFileSync('client/'+name+'.js','utf8')
 const bodies=source.slice(source.indexOf('function pack()'),source.indexOf('function exportDXF('))
 const load=Function('parts','readLofts','const meta=x=>x,usable=()=>true,readFolds=meta,cleanTasks=meta,cleanChecks=meta,cleanIssues=meta,cleanRecords=meta,cleanSheets=meta,defaultAxes=meta,cleanBudget=meta;'+bodies+';return unpack(pack())')
 assert.deepEqual(load(Object.assign([],{lofts:list}),readLofts).lofts,list)
 assert.deepEqual(load([],readLofts).lofts,[])
}
