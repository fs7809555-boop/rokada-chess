import { Chess, type Color, type Square, type PieceSymbol } from 'chess.js'
import { initial, toMove } from '../core/chess.ts'

type Task = {
  id:string
  title:string
  text:string
  prompt:string
  hint:string
  why:string
  fen:string
  last?:string
  highlight?:string[]
  flip?:boolean
}
export type Choice=Task&{mode:'pick',answers:string[],answer:number}
export type Target=Task&{mode:'square',squares:string[]}
export type LineTask=Task&{mode:'move',moves:string[],also:string[],mate:boolean}
export type Lesson=Choice | Target | LineTask
export type Chapter = {title:string,subtitle:string,badge:number,level:string,steps:Lesson[],theme?:string}

export function diagram(white:string,black:string,side:Color='w',flags='-',ep='-'){
  const pos=new Chess()
  pos.clear()
  const place=(str:string,color:Color)=>{
    for (const man of str.split(' ')) {
      if(!/^[KQRBNP][a-h][1-8]$/.test(man)) throw Error('Bad diagram part '+man)
      const square=man.slice(1) as Square
      if(pos.get(square) || !pos.put({type:man[0].toLowerCase() as PieceSymbol,color}, square)) throw Error('Duplicate '+man)
    }
  }
  place(white,'w')
  place(black,'b')
  return pos.fen().split(' ')[0]+' '+side+' '+flags+' '+ep+' 0 1'
}
export function lineFrom(sans:string, fen=initial) {
  const pos=new Chess(fen)
  const moves = sans.trim() ? sans.trim().split(/\s+/).map(san=>pos.move(san).lan) : []
  return {moves,fen:pos.fen(),last:moves[moves.length-1]}
}
export function scenario(value:string) {
  return value.includes('/') ? {fen:value,last:undefined} : lineFrom(value)
}
function base(id:string, title:string, setup:string, text:string, prompt:string, hint:string, why:string) {
  const {fen,last}=scenario(setup)
  return {id:'l:'+id,title,fen,last,text,prompt,hint,why}
}
export function pick(id:string, title:string, setup:string, text:string, prompt:string, choices:string[], correct:number, hint:string, why:string, highlight?:string[], flip=false):Choice {
  return {...base(id,title,setup,text,prompt,hint,why),mode:'pick',answer:correct,answers:choices,highlight,flip}
}
export function find(id:string, title:string, setup:string, text:string, prompt:string, squares:string, hint:string, why:string, flip=false):Target {
  return {...base(id,title,setup,text,prompt,hint,why),mode:'square',squares:squares.split(' '),flip}
}
export function play(id:string, title:string, setup:string, text:string, prompt:string, answer:string, hint:string, why:string, alternatives=''):LineTask {
  const task=base(id,title,setup,text,prompt,hint,why)
  const {moves,fen}=lineFrom(answer,task.fen)
  const also=alternatives ? alternatives.split(' ').map(m=>new Chess(task.fen).move(m).lan) : []
  return {...task,mode:'move',moves,also,mate:new Chess(fen).isCheckmate()}
}
export function accepts(task:LineTask,step:number,lan:string,fen:string) {
  return task.moves[step]===lan || (step===0 && task.also.includes(lan)) ||
    (task.mate && new Chess(new Chess(fen).move(toMove(lan)).after).isCheckmate())
}
