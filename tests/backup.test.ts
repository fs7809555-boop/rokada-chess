import assert from 'node:assert/strict'
import { test } from 'node:test'
import { exportText, parseBackup, restore } from '../src/core/backup'
import { emptyStudy, grade } from '../src/school/progress'
import { initial } from '../src/core/chess'
import { puzzles } from '../src/school/puzzles'

test('A portable file contains validated games and progress, excludes conversations and engine cache',async()=>{
  const text=exportText()
  assert.ok(!text.includes('coach')&&!text.includes('reviews'))
  const sample=JSON.parse(text)
  sample.school=grade(grade(emptyStudy(),'l:e4','passed'),'o:king_0:b','passed')
  sample.school.saved.push(puzzles[0].id)
  sample.spar={start:initial,side:'w',moves:['e2e4'],resumed:{level:2,base:0}}
  const parsed=await parseBackup(JSON.stringify(sample))
  assert.equal(parsed.school.marks['l:e4'].clean,1)
  assert.equal(parsed.spar!.moves[0],'e2e4')
  sample.spar.moves=['e2e5']
  await assert.rejects(parseBackup(JSON.stringify(sample)))
  sample.spar=null
  sample.school.books=['missing']
  await assert.rejects(parseBackup(JSON.stringify(sample)))
  sample.school.books=[]
  sample.play.match.level=6
  await assert.rejects(parseBackup(JSON.stringify(sample)))
  await assert.rejects(parseBackup('[]'))
})
test('Import rolls back earlier writes if storage runs out, leaves unrelated data untouched',async()=>{
  const sample=await parseBackup(exportText())
  const files=new Map([['rokada.options','previous'],['other','untouched'],['rokada.coach','private']])
  const old=new Map(files)
  let i=0
  const disk={
    getItem:(k:string)=>files.get(k)??null,
    setItem:(k:string,d:string)=>{if(++i===3)throw Error('Quota');files.set(k,d)},
    removeItem:(k:string)=>{files.delete(k)},
  }
  assert.throws(()=>restore(sample,disk))
  assert.deepEqual(files,old)
  restore(sample,disk)
  assert.deepEqual(JSON.parse(files.get('rokada.school')!),sample.school)
  assert.equal(files.get('rokada.coach'),'private')
  assert.equal(files.get('other'),'untouched')
})
