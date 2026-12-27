// Run against the exact release EXE. Interact via the Windows accessibility
// tree and real mouse and keyboard events. No debug listener in the app.
import {spawnSync} from 'node:child_process'
import {mkdir,readdir,readFile,stat} from 'node:fs/promises'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const directory=resolve('build/windows')
const file=(await readdir(directory)).find(f=>f.endsWith('.exe'))
const exe=resolve(directory,file)
const evidence=resolve('build/windows-check')
await mkdir(evidence,{recursive:true})
console.log('Testing Windows build',file,(await stat(exe)).size,'bytes')
const result=spawnSync('powershell.exe',['-NoProfile','-File','windows/release-test.ps1',exe,evidence],
  {stdio:'inherit',timeout:285000})
if (process.env.ROKADA_PROOFS==='1'){
  for(const name of (await readdir(evidence)).filter(f=>f.endsWith('.jpg'))){
    const data=await readFile(resolve(evidence,name))
    for (const row of data.toString('base64').match(/.{1,4096}/g))
      console.log('WINDOW_'+name.slice(0,-4)+' '+row)
  }
}
if(result.error)throw result.error
assert.equal(result.status,0,'Native Windows app tests failed')
