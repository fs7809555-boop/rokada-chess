import { Chess, type Color } from 'chess.js'
import { colorName, initial, position, sanList, toMove } from '../core/chess'
import data from './data/openings.json' with {type:'json'}
import branches from './data/branches.json' with {type:'json'}
import { gambits, counter, gambitPractice, systems, type Guide } from './guides'
import { lineFrom, type LineTask } from './lesson'
import { localTitle, normalize } from './names'

export type Entry={id:string,title:string,variant:string,code:string,pgn:string,key:string,gambit:boolean,sequence:string}
export type BookLine={ id:string,title:string,variant:string,summary:string,moves:string[],guide?:Guide,code:string,base:number }
export const guides=[...gambits,...counter,...gambitPractice,...systems]
export const guideMap=new Map(guides.map(g=>[g.id,g]))
export const branchKey=(guide:Guide,index:number)=>guide.id+'_'+index
export const practiceKey=(id:string,side:Color)=>'o:'+id+':'+side
export const catalog:Entry[]=(data as [string,string,string,string][]).map(([code,raw,sequence,pgn],n)=>{
  const {title,subtitle,aliases}=localTitle(raw)
  const gambit=/gambit/i.test(raw)
  const key=normalize([code,title,subtitle,aliases,raw,pgn,sequence,gambit?'гамбит':''].join(' '))
  return {id:'db'+n,title,variant:subtitle,code,pgn,key,gambit,sequence}
})
export const gambitCount=catalog.filter(t=>t.gambit).length
const catalogMap=new Map(catalog.map(t=>[t.id,t]))
const variants=branches as unknown as Record<string,[string,number,number][]>
export function optionsFor(fen:string) {
  const pos=new Chess(fen)
  const key=pos.fen().split(' ').slice(0,4).join(' ')
  const edges=variants[key]||[]
  return edges.map(([lan,count,index])=>{
    const san=pos.move(toMove(lan)).san
    pos.undo()
    return {lan,san,count,entry:catalog[index]}
  })
}
export function lookup(query:string,onlyGambits:boolean,family='') {
  const parts=normalize(query).split(' ')
  return catalog.filter(t=>(!onlyGambits||t.gambit)&&(!family||t.code.startsWith(family))&&parts.every(q=>t.key.includes(q)))
}
const cache=new Map<string,BookLine>()
export function lineFor(id:string):BookLine|undefined {
  const found=cache.get(id)
  if(found)return found
  const [book,ordinal]=id.split('_')
  const guide=guideMap.get(book)
  let result:BookLine
  if(guide){
    const branch=guide.branches[Number(ordinal)]
    if(!branch)return undefined
    result={id,title:guide.name,variant:branch[0],guide,base:guide.base.split(' ').length,code:'Разбор',
      moves:lineFrom(guide.base+' '+branch[1]).moves,summary:branch[2]}
  }else{
    const entry=catalogMap.get(id)
    if(!entry)return undefined
    result={id,title:entry.title,variant:entry.variant,moves:entry.sequence.split(' '),code:entry.code,base:0,
      summary:'Это позиция из справочника дебютов. Изучите продолжения на доске и сравните планы за оба цвета.'}
  }
  cache.set(id,result)
  return result
}
export function rehearsal(line:BookLine,side:Color):LineTask {
  const intro=side==='w'?0:1
  const fen=position(line.moves.slice(0,intro)).fen()
  const plan=line.guide && (side===line.guide.color?line.guide.plan:line.guide.defense)
  return {id:practiceKey(line.id,side),mode:'move',title:line.title,fen,last:intro?line.moves[0]:undefined,
    text:'',prompt:colorName(side)+' · Воспроизведите вариант',moves:line.moves.slice(intro),
    why:line.summary,hint:plan||'Подумайте, какие фигуры можно развить с темпом. Стрелка покажет ход из этой линии.',mate:false,also:[]}
}
export function pretty(sans:string[],first=0) {
  return sans.map((san,i)=>(!(i+first&1)? (1+Math.floor((i+first)/2))+'. ':i===0? (1+Math.floor(first/2))+'… ':'')+san).join(' ')
}
export function prettyLine(moves:string[]) {
  return pretty(sanList(initial,moves))
}
