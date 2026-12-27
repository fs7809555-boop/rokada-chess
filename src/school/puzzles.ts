import { Chess } from 'chess.js'
import { localDate, toMove } from '../core/chess.ts'
import type { Study } from './progress.ts'
import type { LineTask } from './lesson.ts'
import rows from './data/puzzles.json' with {type:'json'}

export { motifs, groups } from './motifs.ts'
export type Problem = {id:string,start:string,sequence:string,rating:number,tags:string[]}
export const puzzles:Problem[]=(rows as [string,string,string,number,string][]).map(([id,start,sequence,rating,tag])=>({id,start,sequence,rating,tags:tag.split(' ')}))
export const byId=new Map(puzzles.map(p=>[p.id,p]))
export const counts:Record<string,number>={}
for (const p of puzzles) for(const t of p.tags) counts[t]=(counts[t]||0)+1
export const puzzleKey=(p:Problem)=>'p:'+p.id
export function prepare(p:Problem) {
  const [last,...moves]=p.sequence.split(' ')
  const pos=new Chess(p.start)
  pos.move(toMove(last))
  return {last,fen:pos.fen(),moves}
}

export function example(key:string, title:string, text:string, prompt:string, hint:string, why:string):LineTask {
  const problem=byId.get(key)!
  return {...prepare(problem),mode:'move',id:'l:game-'+key,title,text,prompt,hint,why,also:[],mate:problem.tags.some(t=>t.startsWith('mateIn'))}
}
export const bands=[
  {title:'По силам',min:0,max:3000}, {title:'До 1000',min:0,max:999}, {title:'1000–1399',min:1000,max:1399},
  {title:'1400–1799',min:1400,max:1799}, {title:'1800–2199',min:1800,max:2199}, {title:'2200+',min:2200,max:3000},
]
export type Filter={tag:string,band:number}
export function matches(p:Problem,f:Filter) {
  const band=bands[f.band]
  return p.rating>=band.min && p.rating<=band.max && (!f.tag||p.tags.includes(f.tag))
}
export function pickProblem(items:Problem[],s:Study,adaptive:boolean,exclude='',random=Math.random) {
  const pool=items.length>1 ? items.filter(p=>p.id!==exclude) : items
  const unseen=pool.filter(p=>!s.marks[puzzleKey(p)])
  const bank=unseen.length ? unseen : pool
  if(!bank.length) return undefined
  const likely=adaptive ? bank.filter(p=>Math.abs(p.rating-s.skill)<160) : bank
  const deck=likely.length ? likely : bank.slice().sort((a,b)=>Math.abs(a.rating-s.skill)-Math.abs(b.rating-s.skill)).slice(0,12)
  return deck[Math.floor(random()*deck.length)]
}
export function dailyPuzzle(date=new Date()) {
  const index=Math.floor(Date.parse(localDate(date)+'T00:00:00Z')/86400000)
  const daily=puzzles.filter(p=>p.rating<1500 && p.sequence.split(' ').length<=6)
  return daily[(index*37)%daily.length]
}
