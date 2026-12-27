import { startEngine } from '../core/stockfish'
import { Chess, type Color } from 'chess.js'
import { initial, resultFor, toMove } from '../core/chess'
import { parseInfo, type Line } from '../core/engine'
import { read, write } from '../core/storage'
import { matchScore, whiteScore } from './analysis'

export type AuditSeed={moves:string[],start:string,title:string,id?:number,side?:Color}
export type Point={cp:number,best:string,depth:number,variation:string[]}
export type Snapshot={fen:string,side:Color,done:boolean,end:number,san:string,number:number}
export type Tier='best'|'good'|'inaccurate'|'mistake'|'blunder'
export const grades:Record<Tier,string>={best:'Первый выбор',good:'Хороший ход',inaccurate:'Неточность',mistake:'Ошибка',blunder:'Зевок'}
export function loss(moved:Color,pre:number,post:number){
  // Converting both scores to an expected result avoids huge centipawn
  // differences in positions which were already won or lost.
  const share=(n:number)=>1/(1+Math.exp(-n/285))
  return Math.round(Math.max(0,(share(pre)-share(post))*(moved==='w'?1:-1)*100))
}
export function rank(moved:Color,before:Point,after:Point,played:string):Tier {
  if(played===before.best)return 'best'
  const delta=loss(moved,before.cp,after.cp)
  return delta>=23?'blunder':delta>=12?'mistake':delta>=5?'inaccurate':'good'
}
export function snapshots(seed:AuditSeed):Snapshot[]{
  const b=new Chess(seed.start)
  return [...seed.moves,''].map(lan=>{
    const fen=b.fen(),side=b.turn(),done=!!resultFor(b),end=matchScore(b),number=b.moveNumber()
    const san=lan?b.move(toMove(lan)).san:''
    return {fen,side,done,end,san,number}
  })
}
type HistoryCache=Array<{id:number,data:Point[],last:string}>
export function cached(seed:AuditSeed){
  if(!seed.id)return []
  const found=read<HistoryCache>('reviews',[]).find(c=>c.id===seed.id&&c.last===seed.moves.join(' '))
  return found?.data||[]
}
export function storeReport(seed:AuditSeed,data:Point[]){
  if(!seed.id||!data.length)return
  const rest=read<HistoryCache>('reviews',[]).filter(c=>c.id!==seed.id)
  write('reviews',[{id:seed.id,last:seed.moves.join(' '),data},...rest].slice(0,8))
}

// A single, cancellable WASM worker is reused for every ply in one game.
// No position is sent off the device. Stop and resume between positions.
export function scanGame(seed:AuditSeed,states:Snapshot[],from:number,onPoint:(p:Point)=>void,failed:()=>void){
  let worker:Worker|undefined
  let idx=from, last:Line|undefined,closed=false
  let watchdog=setTimeout(fail,13000)
  function stop(){
    if(closed)return
    closed=true;clearTimeout(watchdog);worker?.terminate()
  }
  function fail(){if(!closed){stop();failed()}}
  function send(text:string){if(!closed)worker?.postMessage(text)}
  function next(){
    if(closed)return
    while(idx<states.length && states[idx].done){
      onPoint({cp:states[idx].end,best:'',depth:0,variation:[]})
      idx++
    }
    if(idx===states.length){stop();return}
    last=undefined
    clearTimeout(watchdog)
    watchdog=setTimeout(fail,7000)
    const base=seed.start===initial?'startpos':'fen '+seed.start
    send('position '+base+(idx?' moves '+seed.moves.slice(0,idx).join(' '):''))
    send('go depth 14 movetime 230')
  }
  const receive=({data}:MessageEvent)=>{
    if(closed||typeof data!=='string')return
    if(data==='uciok'){
      send('setoption name Hash value 16')
      send('setoption name Threads value 1')
      send('ucinewgame');send('isready')
    }else if(data==='readyok')next()
    else if(data.startsWith('info depth ')){
      const line=parseInfo(data)
      if(line)last=line
    }else if(data.startsWith('bestmove ')){
      const best=data.split(' ')[1]
      const b=new Chess(states[idx].fen)
      if(!last||!b.moves({verbose:true}).some(m=>m.lan===best))return fail()
      onPoint({cp:whiteScore(last,states[idx].side),depth:last.depth,best,
        variation:last.moves[0]===best?last.moves.slice(0,6):[best]})
      idx++;next()
    }
  }
  startEngine(instance=>{
    worker=instance
    worker.onerror=fail
    worker.onmessage=receive
    send('uci')
  },fail,()=>closed)
  return stop
}
