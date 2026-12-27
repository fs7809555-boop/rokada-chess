import type { Study } from './progress'
import { byId } from './puzzles'
import { checkpoints } from './checkpoints'
export { checkpoints }
export type { Checkpoint } from './checkpoints'

export function summary(s:Study){
  const played=Object.values(s.exams)
  const perfect=played.filter(x=>x.best===8).length
  const topics=new Map<number,number>()
  for(const [key,record] of Object.entries(s.exams)){
    const group=checkpoints[Number(key)]
    if(!group)continue
    for(const [i,ok] of record.last.entries()){
      if(ok)continue
      const chapter=group.questions[i][0]
      topics.set(chapter,(topics.get(chapter)||0)+1)
    }
  }
  return {played:played.length,perfect,topics:Array.from(topics).sort((a,b)=>b[1]-a[1])}
}
export function weakThemes(s:Study){
  const report:Record<string,{seen:number,clean:number}>={}
  for(const [key,mark] of Object.entries(s.marks)){
    if(!key.startsWith('p:'))continue
    const puzzle=byId.get(key.slice(2))
    if(!puzzle)continue
    for(const tag of puzzle.tags){
      if(['crushing','advantage','equality'].includes(tag))continue
      const entry=report[tag]??={seen:0,clean:0}
      entry.seen+=mark.seen
      entry.clean+=mark.clean
    }
  }
  return Object.entries(report).filter(([,t])=>t.seen>=3 && t.clean<t.seen)
    .sort((a,b)=>a[1].clean/a[1].seen-b[1].clean/b[1].seen||b[1].seen-a[1].seen).slice(0,4)
}
