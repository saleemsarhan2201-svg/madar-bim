import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {build} from 'esbuild'
import {offlineMap} from '../client/offline.js'
for(const app of ['app','app-he','app-en']){
 const map=await offlineMap(app,file=>readFile('client/'+file,'utf8'))
 const result=await build({entryPoints:['client/'+app+'.js'],write:false,bundle:true,format:'esm',metafile:true,logLevel:'silent'})
 for(const input of Object.keys(result.metafile.inputs)){
 const key=input.replace('client/','madar/')
 assert(map[key],key)
 const text=decodeURIComponent(map[key].split(',')[1])
 assert(!/(from\s*|import\s*\()(['"])\.\//.test(text),key)
 }
 console.log(app,Object.keys(map).length)
}
