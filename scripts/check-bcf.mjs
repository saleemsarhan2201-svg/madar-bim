import assert from 'node:assert/strict'
import {ifcGuid,uuid,compress} from '../client/guid.js'
import {bcfFiles} from '../client/bcf.js'
const g=ifcGuid('P12')
assert.equal(g.length,22);assert.match(g,/^[0-3][0-9A-Za-z_$]{21}$/);assert.equal(g,ifcGuid('P12'));assert.notEqual(g,ifcGuid('P13'))
assert.equal(compress(new Uint8Array(16)),'0'.repeat(22))
assert.equal(compress(new Uint8Array(16).fill(255)),'3'+'$'.repeat(21))
assert.match(uuid('x'),/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
const rows=[Object.assign([0,0,0,0,.3,3,.3],{mark:1}),Object.assign([1,0,2.8,0,4,.4,.2],{mark:2})]
const files=bcfFiles([[0,1]],rows,{date:'2026-12-15T00:00:00Z'})
assert.equal(files.length,4)
assert(files[2][0].endsWith('/markup.bcf')&&files[3][1].includes(ifcGuid('P1'))&&files[3][1].includes(ifcGuid('P2')))
assert(!files.some(f=>f[1].includes('NaN')))
console.log('BCF 2.1 and stable IFC GUIDs passed')
