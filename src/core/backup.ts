import { z } from 'zod/v4'
import { Chess } from 'chess.js'
import { bots, controls, position, resultFor, toMove } from './chess'
import { storageKey, themes } from './storage'
import { palettes, pieceNames } from './themes'
import { decodeCopy } from './portable'
export { exportText, maxBytes } from './portable'
import { lessonIndex } from '../school/curriculum'
import { byId } from '../school/puzzles'
import { lineFor } from '../school/books'
import { scenarios } from '../school/scenarios'
import { legalRoot } from '../school/analysis'

const uint=z.int().nonnegative()
const milliseconds=z.number().min(0).max(8640000000000000)
const side=z.enum(['w','b'])
const lan=z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/)
const moves=z.array(lan).max(3000)
const level=uint.max(bots.length-1)
const clocks=z.object({w:milliseconds,b:milliseconds})
const dates=z.record(z.string().regex(/^\d{4}-\d{2}-\d{2}$/),milliseconds)
const result=z.object({winner:side.nullable(),why:z.enum(['Мат','Пат','Сдача','Время вышло','Нет материала для мата',
  'Троекратное повторение','Правило 50 ходов','По соглашению'])})
const game={
  id:uint,side,clock:uint.max(controls.length-1),mode:z.enum(['local','bot']),level,
  hints:uint,undos:uint,played:milliseconds,
}
const match=z.object({...game,result:result.nullable(),flipped:z.boolean(),paused:z.boolean(),clocks,thinking:milliseconds,
  turns:z.array(z.object({lan,san:z.string().max(12),before:clocks,spent:milliseconds})).max(3000)})
const career=z.object({
  history:z.array(z.object({...game,end:milliseconds,moves,result})).max(100),
  levels:z.array(z.object({wins:uint,draws:uint,losses:uint})).length(bots.length),
  local:uint,bestRun:uint,run:uint,total:milliseconds,daily:dates,
})
const optionsSchema=z.object({
  skin:uint.max(palettes.length-1).default(0),systemPalette:z.boolean().default(false),
  linkedBoard:z.boolean().default(false),pieces:uint.max(pieceNames.length-1).default(0),
  largePrint:z.boolean().default(false),quiet:z.boolean().default(false),
  awake:z.boolean().default(false),highlight:z.boolean().default(true),portraits:z.boolean().default(true),
  pace:uint.max(2),theme:uint.max(themes.length-1),sound:z.boolean(),haptic:z.boolean(),coords:z.boolean(),
  targets:z.boolean(),animate:z.boolean(),name:z.string().min(1).max(16),portrait:uint.max(7),rotate:z.boolean(),
})
const mark=z.object({seen:uint,passed:uint,clean:uint,stage:uint.max(6),due:milliseconds,at:milliseconds,pending:z.boolean()})
const fen=z.string().max(125)
const correction=z.object({fen,best:lan,played:z.string().max(12),caption:z.string().max(100),continuation:z.array(lan).max(16)})
const round=z.object({sprint:uint,vision:uint,coords:uint})
const id=z.string().max(60).regex(/^[a-zA-Z0-9][a-zA-Z0-9_:-]*$/)
const schoolSchema=z.object({
  exams:z.record(z.string().regex(/^[0-3]$/),z.object({rounds:uint,best:uint.max(8),at:milliseconds,last:z.array(z.boolean()).length(8)})).default({}),
  version:z.literal(1),marks:z.record(id,mark),corrections:z.record(z.string().regex(/^m:\d+-\d+$/),correction),
  books:z.array(id),saved:z.array(id),recent:z.array(id).max(20),resume:z.union([id,z.literal('')]),
  recentPuzzle:z.union([id,z.literal('')]),history:z.array(id).max(60),daily:dates,minutes:z.union([z.literal(5),z.literal(10),z.literal(15),z.literal(30)]),
  total:milliseconds,skill:uint.min(400).max(2700),streak:uint,best:uint,records:round,rounds:round,sessions:uint,
  drills:z.record(z.string().regex(/^\d+$/),uint.max(bots.length)),
})
const spar=z.object({
  start:fen,side,scenario:uint.max(scenarios.length-1).optional(),moves,title:z.string().max(300).optional(),resumed:z.object({base:uint,level}),
}).nullable()
const schema=z.object({
  app:z.literal('Rokada'),format:z.literal(1),created:milliseconds,
  play:z.object({match,career}),options:optionsSchema,school:schoolSchema,spar,
})
export type Backup=z.infer<typeof schema>
function check(valid:unknown):asserts valid{
  if(!valid)throw Error('Повреждённая копия')
}
function hasExercise(key:string,s:Backup['school']){
  if(key.startsWith('l:'))return lessonIndex.has(key)
  if(key.startsWith('p:'))return byId.has(key.slice(2))
  if(key.startsWith('m:'))return !!s.corrections[key]
  if(key.startsWith('o:')){
    const parts=key.split(':')
    if(parts.length!==3||!['w','b'].includes(parts[2]))return false
    const l=lineFor(parts[1])
    return !!l && (l.moves.length>1||parts[2]==='w')
  }
  return false
}

export async function parseBackup(text:string):Promise<Backup>{
  const data=schema.parse(await decodeCopy(text))
  const {match,career}=data.play
  const b=new Chess()
  for(const t of match.turns)check(b.move(toMove(t.lan)).san===t.san)
  const done=resultFor(b)
  if(done)check(match.result?.why===done.why && match.result.winner===done.winner)
  let last=performance.now()
  const yieldToUi=async()=>{
    if(performance.now()-last<60)return
    await new Promise(resolve=>setTimeout(resolve,0))
    last=performance.now()
  }
  for(const g of career.history){position(g.moves);await yieldToUi()}
  const s=data.school
  check(!s.resume||lessonIndex.has(s.resume))
  check(!s.recentPuzzle||byId.has(s.recentPuzzle))
  check(s.saved.every(k=>byId.has(k)))
  for(const k of [...s.books,...s.recent])check(lineFor(k))
  for(const [key,t] of Object.entries(s.marks)){
    check(t.clean<=t.passed && t.passed<=t.seen)
    check(hasExercise(key,s))
    await yieldToUi()
  }
  for(const k of s.history)check(hasExercise(k,s))
  for(const c of Object.values(s.corrections)){
    check(legalRoot(c.fen).move(toMove(c.best)))
    position(c.continuation,c.fen)
    await yieldToUi()
  }
  const d=data.spar
  if(d){
    legalRoot(d.start)
    check(d.resumed.base<=d.moves.length)
    position(d.moves,d.start)
  }
  return data
}

type Disk=Pick<Storage,'getItem'|'setItem'|'removeItem'>
export function restore(data:Backup,disk:Disk=localStorage){
  const keys=['options','play','school','spar'] as const
  const items=keys.map(k=>({key:storageKey+k,old:disk.getItem(storageKey+k),next:JSON.stringify(data[k])}))
  // Shrink first. If a quota error occurs, undo completed writes in reverse.
  items.sort((a,b)=>a.next.length-(a.old?.length||0)-b.next.length+(b.old?.length||0))
  const written:typeof items=[]
  try{
    for(const entry of items){
      disk.setItem(entry.key,entry.next)
      written.push(entry)
    }
    disk.removeItem(storageKey+'reviews')
  }catch(e){
    for(const {key,old} of written.reverse()){
      if(old===null)disk.removeItem(key)
      else disk.setItem(key,old)
    }
    throw e
  }
}
