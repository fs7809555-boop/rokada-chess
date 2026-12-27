import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Chess } from 'chess.js'
import { initial, localDate, position, toMove } from '../src/core/chess'
import { advice, program } from '../src/core/coach'
import { chapters, lessons, lessonIndex, chapterOf } from '../src/school/curriculum'
import { accepts } from '../src/school/lesson'
import { scenarios } from '../src/school/scenarios'
import { bands, counts, dailyPuzzle, groups, matches, motifs, pickProblem, prepare, puzzles } from '../src/school/puzzles'
import { branchKey, catalog, guides, lineFor, lookup, optionsFor, rehearsal } from '../src/school/books'
import { exerciseDeck, forcedMate, randomSquare, clockLeft } from '../src/school/speed'
import { dayRun, due, dueTime, emptyStudy, grade, successRate, totalPassed } from '../src/school/progress'
import { asPGN, imported, legalRoot, matchScore, whiteScore } from '../src/school/analysis'
import { loss, rank, snapshots } from '../src/school/audit'
import { checkpoints, summary, weakThemes } from '../src/school/exams'
import { linkTarget } from '../src/school/coachTopics'

test('All course diagrams and accepted solutions are playable, all chapters are accessible',()=>{
  assert.equal(lessons.length,lessonIndex.size)
  assert.ok(lessons.length>=128 && chapters.length>=14)
  for(const [i,t] of lessons.entries()){
    assert.equal(lessonIndex.get(t.id),i)
    assert.ok(chapters[chapterOf(i)].steps.includes(t))
    const b=legalRoot(t.fen)
    assert.ok(t.title&&t.hint&&t.text&&t.why,t.id)
    if(t.mode==='pick'){
      assert.ok(t.answers[t.answer])
      assert.equal(new Set(t.answers).size,t.answers.length)
    }else if(t.mode==='square'){
      assert.ok(t.squares.length)
      for(const sq of t.squares)assert.match(sq,/^[a-h][1-8]$/)
    }else{
      assert.equal(t.moves.length%2,1,t.id)
      for(const lan of t.also){
        assert.ok(accepts(t,0,lan,t.fen))
        position([lan,...t.moves.slice(1)],t.fen)
      }
      for(const [k,lan] of t.moves.entries()){
        assert.ok(!b.isGameOver(),t.id)
        assert.ok(accepts(t,k,lan,b.fen()))
        assert.equal(b.move(toMove(lan)).lan,lan)
      }
      if(t.mate)assert.ok(b.isCheckmate(),t.id)
    }
  }
  assert.ok(scenarios.length>=16)
  for(const s of scenarios)assert.ok(!legalRoot(s.fen).isGameOver(),s.title)
})

test('All curated lines can be rehearsed as either side, with the correct first board',()=>{
  assert.equal(new Set(guides.map(g=>g.id)).size,guides.length)
  let count=0
  for(const book of guides){
    assert.ok(book.branches.length>1)
    for(const [i] of book.branches.entries()){
      const line=lineFor(branchKey(book,i))!
      assert.ok(line.moves.length>line.base)
      const final=position(line.moves).fen()
      for(const side of ['w','b'] as const){
        const t=rehearsal(line,side)
        assert.equal(new Chess(t.fen).turn(),side)
        assert.equal(position(t.moves,t.fen).fen(),final)
      }
      count++
    }
  }
  assert.ok(count>=116)
})

test('Every opening and every book continuation is legal, including transpositions',()=>{
  assert.ok(catalog.length>=3865)
  const checked=new Map<string,Set<string>>()
  for(const item of catalog){
    const b=new Chess()
    for(const lan of item.sequence.split(' ')){
      const key=b.fen().split(' ').slice(0,4).join(' ')
      if(!checked.has(key)){
        const options=optionsFor(b.fen())
        assert.ok(options.every(t=>t.entry&&t.count>0))
        checked.set(key,new Set(options.map(t=>t.lan)))
      }
      assert.ok(checked.get(key)?.has(lan),item.pgn)
      assert.equal(b.move(toMove(lan)).lan,lan)
    }
  }
  assert.ok(checked.size>=5500)
  for(const q of ['Сицилианская защита','Защита двух коней','Каро Канн','C33','Najdorf','Лондон'])assert.ok(lookup(q,false).length,q)
  for(const q of ['Королевский гамбит','Гамбит Морра','Волжский гамбит','Evans','Стаффорда'])assert.ok(lookup(q,true).length,q)
  assert.equal(lookup('C33',false,'A').length,0)
})

test('Every puzzle includes the setup move, playable solution, rating and Russian theme',()=>{
  assert.ok(puzzles.length>=8760)
  assert.equal(new Set(puzzles.map(p=>p.id)).size,puzzles.length)
  const themes=Object.keys(motifs)
  assert.deepEqual(groups.flatMap(([,a,b])=>themes.slice(a,b)),themes)
  assert.ok(themes.every(t=>counts[t]>0))
  const covered=new Set<number>()
  for(const p of puzzles){
    const {fen,moves}=prepare(p)
    assert.equal(moves.length%2,1,p.id)
    const b=position(moves,fen)
    assert.ok(p.tags.length&&p.tags.every(t=>motifs[t]),p.id)
    if(p.tags.some(t=>t.startsWith('mateIn')))assert.ok(b.isCheckmate(),p.id)
    for(const band of bands.keys())if(matches(p,{tag:'',band}))covered.add(band)
  }
  assert.equal(covered.size,bands.length)
  const s=emptyStudy()
  const first=pickProblem(puzzles,s,true,'',()=>0)!
  assert.ok(Math.abs(first.rating-s.skill)<160)
  assert.notEqual(pickProblem(puzzles,s,true,first.id,()=>0)?.id,first.id)
  const day=new Date(2026,1,1,0,1)
  assert.equal(dailyPuzzle(day).id,dailyPuzzle(new Date(2026,1,1,23,59)).id)
  assert.notEqual(dailyPuzzle(day).id,dailyPuzzle(new Date(2026,1,2)).id)
})

test('Speed and calculation exercises can be solved from the unchanged board',()=>{
  assert.equal(exerciseDeck(false,1100).length,150)
  const deck=exerciseDeck(true,1350)
  assert.equal(deck.length,5)
  for(const p of deck){
    const {fen,moves}=prepare(p)
    assert.ok(forcedMate(fen,moves))
    assert.ok(!forcedMate(fen,moves.slice(1)))
    assert.ok(!forcedMate(fen,[moves[0],moves[0],moves[2]]))
  }
  const bank=Array.from({length:64},(_,i)=>randomSquare('',()=>i/64))
  assert.equal(new Set(bank).size,64)
  for(const prev of bank){
    const possible=new Set(Array.from({length:63},(_,i)=>randomSquare(prev,()=>i/63)))
    assert.ok(!possible.has(prev))
    assert.equal(possible.size,63)
  }
  assert.equal(clockLeft(30000,200,30201),0)
})

test('A missed or assisted exercise is due now. Solving it later does not farm rating',()=>{
  const key='p:123'
  const t=new Date(2026,9,20,13).valueOf()
  const missed=grade(emptyStudy(),key,'wrong',900,t)
  assert.equal(missed.skill,884)
  assert.deepEqual(due(missed,t),[key])
  assert.equal(grade(missed,key,'help',900,t+1),missed)
  const assisted=grade(missed,key,'passed',900,t+2)
  assert.equal(assisted.marks[key].seen,1)
  assert.equal(assisted.marks[key].passed,1)
  assert.equal(successRate(assisted,'p:'),'0%')
  const good=grade(assisted,key,'passed',900,t+3)
  assert.equal(totalPassed(good,'p:'),1)
  assert.equal(successRate(good,'p:'),'50%')
  assert.equal(good.skill,884)
  assert.equal(good.marks[key].stage,1)
  assert.deepEqual(due(good,t+3),[])
  const tomorrow=dueTime(t,1)
  const good2=grade(good,key,'passed',900,tomorrow)
  assert.equal(good2.marks[key].stage,2)
  const early=grade(good2,key,'passed',900,tomorrow+86400000)
  assert.equal(early.marks[key].due,good2.marks[key].due)
  assert.equal(early.marks[key].stage,2)
  assert.equal(grade(emptyStudy(),key,'passed',900,t).skill,916)
  const run=emptyStudy()
  run.daily[localDate(new Date(2026,11,30))]=90000
  run.daily[localDate(new Date(2026,11,31))]=120000
  assert.equal(dayRun(run,new Date(2027,0,1)),2)
  assert.equal(dayRun(run,new Date(2027,0,2)),0)
})

test('PGN and FEN preserve nonstandard roots and reject illegal diagrams',()=>{
  const start='7k/P7/8/8/8/8/8/4K3 w - - 0 1'
  const seed=imported(asPGN(start,['a7a8r','h8h7']))
  assert.equal(seed.start,start)
  assert.deepEqual(seed.moves,['a7a8r','h8h7'])
  assert.equal(imported(start.split(' ').slice(0,4).join(' ')).start,start)
  assert.deepEqual(imported('1. e4 e5 2. Nf3 Nc6').moves,['e2e4','e7e5','g1f3','b8c6'])
  for(const input of ['','1. e5','8/8/8/8/8/8/8/8 w - - 0 1','7k/P7/8/8/8/8/8/4K3 w K - 0 1',
    '7k/8/8/8/8/8/8/4K2R w - - 0 1','7k/8/8/8/8/8/8/4K3 w - f6 0 1'])assert.throws(()=>imported(input))
})

test('Review is from the perspective of the player who made the move',()=>{
  const states=snapshots({start:initial,moves:['f2f3','e7e5','g2g4','d8h4'],title:'Мат'})
  assert.equal(states.length,5)
  assert.equal(states[3].san,'Qh4#')
  assert.equal(states[4].end,-100000)
  assert.equal(matchScore(new Chess(states[4].fen)),states[4].end)
  assert.equal(whiteScore({cp:45},'b'),-45)
  assert.equal(loss('w',0,-400),loss('b',0,400))
  const pre={best:'e2e4',cp:0,depth:13,variation:[]}
  const bad={...pre,cp:-99999}
  assert.equal(rank('w',pre,bad,'g2g4'),'blunder')
  assert.equal(rank('b',pre,bad,'e7e5'),'good')
  assert.equal(rank('w',pre,pre,'e2e4'),'best')
})

test('Offline coach creates known OpenUI destinations for all guides, rules and practice',()=>{
  for(const book of guides){
    const note=advice('Расскажи про '+book.name,initial)!
    assert.equal(note.title,book.name,book.name)
    assert.ok(note.study)
    assert.deepEqual(linkTarget(note.study[0]),{kind:'guide',id:book.id})
    assert.match(program(note),/OpenLesson\(/)
  }
  for(const q of ['Как ходит конь?', 'Как сделать рокировку?', 'Что такое оппозиция?', 'Взятие на проходе', 'Позиция Лусены', 'Хочу с нуля']){
    const note=advice(q,initial)!
    const dest=linkTarget(note.study![0])
    assert.ok(dest?.kind==='topic'&&lessonIndex.has(dest.id),q)
  }
  assert.deepEqual(linkTarget(advice('Что такое вилка?',initial)!.study![0]),{kind:'filter',tag:'fork'})
  assert.equal(linkTarget('guide:nothing'),undefined)
  assert.equal(linkTarget('filter:__proto__'),undefined)
})

test('Four exams use valid independent tasks and map each miss to an existing chapter',()=>{
  const keys=new Set<string>()
  assert.equal(checkpoints.length,4)
  for(const [num,group] of checkpoints.entries()){
    assert.equal(group.questions.length,8)
    for(const [i,[chapter,t]] of group.questions.entries()){
      assert.ok(chapters[chapter])
      assert.ok(!lessonIndex.has(t.id)&&!keys.has(t.id),t.id)
      keys.add(t.id)
      const board=legalRoot(t.fen)
      if(t.mode==='move'){
        assert.equal(t.moves.length%2,1)
        for(const m of t.moves)board.move(toMove(m))
        if(t.mate)assert.ok(board.isCheckmate())
      }else if(t.mode==='pick')assert.ok(t.answers[t.answer])
      else assert.ok(t.squares.length)
      const record=emptyStudy()
      record.exams[num]={last:group.questions.map((_,n)=>n!==i),best:7,rounds:1,at:0}
      assert.deepEqual(summary(record).topics,[[chapter,1]])
    }
  }
  const s=emptyStudy()
  assert.equal(weakThemes(s).length,0)
  for(const problem of puzzles.filter(p=>p.tags.includes('fork')).slice(0,3))
    s.marks['p:'+problem.id]={pending:true,seen:1,clean:0,at:0,stage:0,due:0,passed:0}
  assert.ok(weakThemes(s).some(([t])=>t==='fork'))
})
