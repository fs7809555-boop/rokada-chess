import { Chess, type Color, type Square } from 'chess.js'
import { initial, other, position } from '../core/chess'
import type { Line } from '../core/engine'
import type { LabSeed } from './nav'

export function legalRoot(value:string) {
  const pos=new Chess(value)
  const [grid,turn,rights,ep,half,full]=value.split(/\s+/)
  if(!/^[wb]$/.test(turn)||!/^(-|K?Q?k?q?)$/.test(rights)||!/^\d{1,5}$/.test(half)||!/^\d{1,5}$/.test(full)) throw Error('Некорректная запись FEN.')
  const enemy=other(pos.turn())
  if(pos.isAttacked(pos.findPiece({type:'k',color:enemy})[0],pos.turn()))throw Error('В этой позиции король сходившей стороны под шахом.')
  for(const color of ['w','b'] as const){
    const men=pos.board().flat().filter(p=>p?.color===color)
    const pawns=men.filter(p=>p!.type==='p').length
    const surplus=['n','r','q','b'].reduce((n,t)=>n+Math.max(0,men.filter(p=>p!.type===t).length-(t==='q'?1:2)),0)
    if(pawns>8||men.length>16||surplus>8-pawns)throw Error('Проверьте число фигур в позиции.')
    const rank=color==='w'?1:8
    for(const [key,file] of [['k','h'],['q','a']]){
      if(!rights.includes(color==='w'?key.toUpperCase():key))continue
      const rook=pos.get((file+rank) as Square)
      const king=pos.get(('e'+rank) as Square)
      if(rook?.type!=='r'||rook.color!==color||king?.type!=='k'||king.color!==color)throw Error('Права на рокировку не соответствуют расстановке.')
    }
  }
  if(ep!=='-'){
    const pawn=pos.get((ep[0]+(turn==='w'?'5':'4')) as Square)
    if(!pawn||pawn.color!==enemy||pawn.type!=='p'||pos.get(ep as Square))throw Error('Проверьте поле для взятия на проходе.')
  }
  if(grid.split('/').length!==8)throw Error('Проверьте расстановку.')
  return pos
}
export function imported(value:string):LabSeed {
  const input=value.trim()
  if(!input || input.length>80000)throw Error('Вставьте одну позицию или партию до 80 000 символов.')
  if (/^[rnbqkpRNBQKP1-8/]+\s+[wb]\s/.test(input)){
    const parts=input.split(/\s+/)
    const fen=parts.length===4?parts.join(' ')+' 0 1':parts.join(' ')
    const root=legalRoot(fen)
    return {start:root.fen(),side:root.turn(),title:'Позиция FEN'}
  }
  const pos=new Chess()
  if(input.split(/\s+/).length>6000)throw Error('Слишком длинная запись партии.')
  // Parse main line only. Read the actual starting position instead of assuming
  // a normal game when PGN has a SetUp / FEN header.
  const explicit=input.match(/\[FEN\s+"([^"]+)"\]/i)?.[1]
  if(explicit)legalRoot(explicit)
  pos.loadPgn(input)
  const history=pos.history({verbose:true})
  if(!history.length || history.length>650)throw Error('Нужна запись одной партии до 650 полуходов.')
  const start=history[0].before
  legalRoot(start)
  const moves=history.map(m=>m.lan)
  const replay=position(moves,start)
  if(replay.fen()!==pos.fen())throw Error('Не удалось воспроизвести партию.')
  return {start,moves,index:0,title:'Партия PGN'}
}

export function asPGN(start:string,moves:string[]){
  const pos=position(moves,start)
  if(start!==initial){pos.setHeader('SetUp','1');pos.setHeader('FEN',start)}
  pos.setHeader('Event','Рокада · Анализ')
  return pos.pgn()
}
export function whiteScore(line:Pick<Line,'cp'>,side:Color) {
  return line.cp*(side==='w'?1:-1)
}
export function scoreLabel(cp:number){
  const n=Math.abs(cp)
  const mate=n>90000
  return (cp>0?'+':cp<0?'−':'')+(mate?'M'+Math.max(0,100000-n):(n/100).toFixed(2).replace('.',','))
}
export function ratio(cp:number){return Math.max(2,Math.min(98,100/(1+Math.exp(-cp/215))))}
export function matchScore(board:Chess){
  return board.isCheckmate()?(board.turn()==='w'?-100000:100000):0
}
