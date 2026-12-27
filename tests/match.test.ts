import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Chess } from 'chess.js'
import { blankStats, defaultGame, fresh, MatchStore, pgn, sums } from '../src/core/match'
import { initial, position, resultFor, timeoutFor, toMove, coordinate, indexOf } from '../src/core/chess'
import { parseInfo, simpleChoice } from '../src/core/engine'
import { advice, engineNote, program } from '../src/core/coach'

function make(opt:Partial<typeof defaultGame> = {}) {
  let ms = 100
  const store = new MatchStore({ match:fresh({...defaultGame,...opt}), career:blankStats() }, () => {}, () => ms)
  return { store, pass: (delta:number) => { ms+=delta; store.tick() } }
}

test('Both orientations map all squares',() => {
  for (const flip of [true,false]) for (let i=0; i<64; i++) assert.equal(indexOf(coordinate(i,flip),flip),i)
})
test('Illegal moves and playing for a bot are rejected',() => {
  const {store}=make()
  assert.equal(store.play('e2e5'),null)
  assert.equal(store.play('g1f3',true),null)
  assert.ok(store.play('g1f3'))
  assert.equal(store.play('e7e5'),null)
  assert.ok(store.play('e7e5',true))
  store.undo()
  assert.equal(store.board.fen(),initial)
})
test('First move, increment, undo, pause and background time',() => {
  const {store,pass} = make({clock:2,mode:'local'})
  pass(90000)
  assert.equal(store.clocks().w,180000)
  store.play('e2e4')
  pass(5500)
  assert.deepEqual(store.clocks(),{w:182000,b:174500})
  store.pause()
  pass(10800000)
  assert.equal(store.game.played,5500)
  assert.equal(store.play('d7d5'),null)
  store.resume()
  pass(1500)
  store.play('d7d5')
  assert.equal(store.clocks().b,175000)
  store.undo()
  assert.equal(store.clocks().b,173000)
  assert.equal(store.state.get().career.total,7000)
})
test('A timeout stops play and is recorded once',() => {
  const {store,pass}=make({clock:1})
  store.play('e2e4')
  pass(65000)
  assert.deepEqual(store.game.result,{winner:'w',why:'Время вышло'})
  assert.equal(store.game.played,60000)
  store.finish()
  store.set({flipped:true})
  store.start(defaultGame)
  assert.equal(sums(store.state.get().career).wins,1)
  assert.equal(store.state.get().career.history.length,1)
  assert.equal(timeoutFor(new Chess('7k/8/8/8/8/8/1Q6/2K5 w - - 0 1')).winner,null)
})
test('Black can undo back to their first decision',() => {
  const {store}=make({side:'b'})
  store.play('e2e4',true)
  store.undo()
  assert.equal(store.game.turns.length,1)
  store.play('e7e5')
  store.play('g1f3',true)
  store.undo()
  assert.equal(store.game.turns.length,1)
  assert.equal(store.board.turn(),'b')
})
test('Mate and PGN replay including result',() => {
  const {store}=make({mode:'local'})
  for (const m of ['f2f3','e7e5','g2g4','d8h4']) assert.ok(store.play(m))
  assert.equal(store.game.result?.why,'Мат')
  assert.equal(store.state.get().career.local,1)
  assert.equal(store.game.result?.winner,'b')
  const restored=new Chess()
  restored.loadPgn(pgn(store.state.get().career.history[0]))
  assert.equal(restored.fen(),store.board.fen())
  assert.equal(restored.getHeaders().Result,'0-1')
})
test('Castling, promotion including underpromotion and en passant',() => {
  const castle=position(['e2e4','e7e5','g1f3','b8c6','f1c4','f8c5','e1g1'])
  assert.equal(castle.get('f1')?.type,'r')
  for (const p of 'qrbn') {
    const game = new Chess('8/P5k1/8/8/8/8/1K6/8 w - - 0 1')
    game.move(toMove('a7a8'+p))
    assert.equal(game.get('a8')?.type,p)
  }
  assert.equal(position(['e2e4','a7a6','e4e5','d7d5','e5d6']).get('d5'),undefined)
})
test('Threefold repetition, fifty moves, stalemate and bare kings',() => {
  const rep = ['g1f3','g8f6','f3g1','f6g8']
  assert.equal(resultFor(position(rep.concat(rep)))?.why,'Троекратное повторение')
  assert.equal(resultFor(new Chess('7k/8/8/8/8/8/R7/2K5 w - - 100 61'))?.why,'Правило 50 ходов')
  assert.equal(resultFor(new Chess('7k/5Q2/6K1/8/8/8/8/8 b - - 0 1'))?.why,'Пат')
  assert.equal(resultFor(new Chess('7k/8/8/8/8/8/8/2K5 w - - 0 1'))?.why,'Нет материала для мата')
})
test('Local analysis and OpenUI content',() => {
  const line = parseInfo('info depth 11 seldepth 15 multipv 1 score cp 28 nodes 11023 pv e2e4 c7c5 g1f3')
  assert.deepEqual(line?.moves,['e2e4','c7c5','g1f3'])
  const reply=program(engineNote(initial,{best:'e2e4',engine:'Stockfish',lines:[line!]}))
  assert.match(reply,/ShowMove\("e2e4"/)
  assert.match(reply,/e4   c5   Nf3/)
  assert.match(advice('Что такое рокировка?',initial)!.text,/ладь/)
  assert.equal(advice('Какой ход лучше?',initial),undefined)
  const pos=new Chess()
  for(let i=0;i<45&&!pos.isGameOver();i++) pos.move(toMove(simpleChoice(pos.fen(), i%6, () => .5)))
})

test('Captured pieces follow en passant, both colors, replay, restart and undo',()=>{
  const {store}=make({mode:'local'})
  for(const ply of ['e2e4','a7a5','e4e5','d7d5','e5d6','c7d6','d2d4','e7e5','d4e5']){
    assert.ok(store.play(ply),ply)
  }
  assert.deepEqual(store.piecesTaken(4),{w:[],b:[]})
  assert.deepEqual(store.piecesTaken(5),{w:['p'],b:[]})
  assert.deepEqual(store.piecesTaken(),{w:['p','p'],b:['p']})
  const copy=new MatchStore(store.state.get(),()=>{})
  assert.deepEqual(copy.piecesTaken(),store.piecesTaken())
  copy.undo()
  assert.deepEqual(copy.piecesTaken(),{w:['p'],b:['p']})
  copy.start(defaultGame)
  assert.deepEqual(copy.piecesTaken(),{w:[],b:[]})
})
