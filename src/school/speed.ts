import { Chess } from 'chess.js'
import { coordinate, position, toMove } from '../core/chess'
import { prepare, puzzles, type Problem } from './puzzles'

const mates=puzzles.filter(p=>p.tags.includes('mateIn1')&&p.sequence.split(' ').length===2)
const vision=puzzles.filter(p=>p.tags.includes('mateIn2')&&p.sequence.split(' ').length===4&&p.sequence.split(' ').slice(1).every(m=>m.length===4))
export function randomSquare(previous:string,r=Math.random){
  const n=Math.floor(r()*(previous?63:64))
  return coordinate(n===63||coordinate(n,false)!==previous?n:63,false)
}
export function forced(p:Problem) {
  const {fen,moves}=prepare(p)
  return position([moves[0]],fen).moves().length===1
}
export function exerciseDeck(lookAhead:boolean,level:number,random=Math.random) {
  const filtered=lookAhead?vision:mates
  const pack=filtered.map(p=>({p,order:Math.abs(p.rating-level)+random()*750}))
    .sort((a,b)=>a.order-b.order)
  const collection:Problem[]=[]
  for(const entry of pack){
    if(lookAhead&&!forced(entry.p))continue
    collection.push(entry.p)
    if(collection.length>=(lookAhead?5:150))break
  }
  return collection
}
export function forcedMate(fen:string,moves:string[]){
  if(moves.length!==3)return false
  try{
    const b=new Chess(fen)
    b.move(toMove(moves[0]))
    if (b.moves().length!==1)return false
    b.move(toMove(moves[1]))
    b.move(toMove(moves[2]))
    return b.isCheckmate()
  }catch{return false}
}
export const clockLeft=(limit:number,started:number,now:number)=>Math.max(0,limit-Math.max(0,now-started))
