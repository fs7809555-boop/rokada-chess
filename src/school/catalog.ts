import data from './data/openings.json' with {type:'json'}
import { localTitle, normalize } from './names.ts'

export type Entry={id:string,title:string,variant:string,code:string,pgn:string,key:string,gambit:boolean,sequence:string}
export const catalog:Entry[]=(data as [string,string,string,string][]).map(([code,raw,sequence,pgn],n)=>{
  const {title,subtitle,aliases}=localTitle(raw)
  const gambit=/gambit/i.test(raw)
  const key=normalize([code,title,subtitle,aliases,raw,pgn,sequence,gambit?'гамбит':''].join(' '))
  return {id:'db'+n,title,variant:subtitle,code,pgn,key,gambit,sequence}
})
