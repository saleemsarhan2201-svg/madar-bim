// Runs every scripts/check-*.mjs and prints a summary. Exit code 1 if any fails.
import {readdirSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
const files=readdirSync('scripts').filter(f=>/^check-.*\.mjs$/.test(f)).sort()
const failed=[]
for(const f of files){
 const r=spawnSync('node',['scripts/'+f],{encoding:'utf8',timeout:180000})
 process.stdout.write((r.status===0?'✓ ':'✗ ')+f+'\n')
 if(r.status!==0){failed.push(f);process.stdout.write((r.stderr||r.stdout||'').split('\n').filter(l=>l&&!/Reparsing|MODULE_TYPELESS|type": "module|trace-warnings/.test(l)).slice(0,8).join('\n')+'\n')}
}
console.log(files.length-failed.length+' / '+files.length+' passed')
process.exit(failed.length?1:0)
