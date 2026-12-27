// Run against the exact release EXE. Interact via the Windows accessibility
// tree and real mouse and keyboard events. No debug listener in the app.
import {spawnSync} from 'node:child_process'
import {mkdir,mkdtemp,readdir,readFile,rm,stat} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const directory=resolve('build/windows')
const file=(await readdir(directory)).find(f=>f.endsWith('.exe'))
const exe=resolve(directory,file)
const evidence=resolve('build/windows-check')
await mkdir(evidence,{recursive:true})
console.log('Testing Windows build',file,(await stat(exe)).size,'bytes')
const scratch=await mkdtemp(resolve(tmpdir(),'rokada-'))
try {
const result=spawnSync('powershell.exe',['-NoProfile','-File','windows/release-test.ps1',exe,evidence,scratch],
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
const {gunzipSync}=await import('node:zlib')
const path=resolve(scratch,'test-profile.json')
const envelope=JSON.parse(await readFile(path,'utf8'))
assert.equal(envelope.format,2)
assert.equal(envelope.codec,'gzip+base64')
const profile=JSON.parse(gunzipSync(Buffer.from(envelope.data,'base64')).toString('utf8'))
assert.equal(profile.app,'Rokada')
assert.equal(profile.play.match.turns.length,2)
assert.equal(profile.play.match.paused,true)
assert.equal(profile.school.marks['l:e4'].clean,1)
assert.equal('coach' in profile,false)
console.log('Native compressed profile includes the paused game and solved lesson. No chat exported.')
} finally {
  await rm(scratch,{recursive:true,force:true,maxRetries:5,retryDelay:500}).catch(e=>console.warn(e.code))
}
