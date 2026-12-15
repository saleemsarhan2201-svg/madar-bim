import {execFileSync} from 'node:child_process'
// Fails when app-en.js, app-he.js, en.html or he.html were not rebuilt from the Arabic sources.
console.log(execFileSync('python3',['scripts/build-lang.py','--check'],{encoding:'utf8'}).trim())
