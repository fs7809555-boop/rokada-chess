import { localDate } from '../core/chess'
import { cell, read, write } from '../core/storage'

export type Round = 'sprint' | 'coords' | 'vision'
export type Mark = {
  seen: number
  passed: number
  clean: number
  stage: number
  due: number
  at: number
  pending: boolean
}
export type Correction={fen:string,best:string,played:string,caption:string,continuation:string[]}
export type ExamRecord={rounds:number,best:number,at:number,last:boolean[]}
export type Study = {
  exams:Record<number,ExamRecord>
  version: 1
  marks: Record<string, Mark>
  corrections: Record<string,Correction>
  books: string[]
  saved: string[]
  recent: string[]
  resume: string
  recentPuzzle: string
  history: string[]
  daily: Record<string, number>
  minutes: number
  total: number
  skill: number
  streak: number
  best: number
  records: Record<Round,number>
  rounds: Record<Round,number>
  sessions: number
  drills: Record<number, number>
}
export const emptyStudy = (): Study => ({
  version:1, exams:{}, marks:{}, corrections:{}, books:[], saved:[], recent:[], resume:'', recentPuzzle:'', history:[], daily:{}, minutes:10,
  total:0, skill:900, streak:0, best:0, records:{sprint:0,coords:0,vision:0},
  rounds:{sprint:0,coords:0,vision:0}, sessions:0, drills:{},
})
const initialStudy = emptyStudy()
export const study = cell<Study>({ ...initialStudy, ...read('school', {}) })
export const progress = (patch: Partial<Study>) => {
  const next = { ...study.get(), ...patch }
  study.set(next)
  write('school', next)
}
export function favorite(key: 'books' | 'saved', id: string) {
  const group = study.get()[key]
  progress({[key]:group.includes(id) ? group.filter(x => x !== id) : [id,...group]})
}
export function visit(id:string) {
  progress({recent:[id,...study.get().recent.filter(k=>k!==id)].slice(0,20)})
}
export function logRound(mode:Round,score:number) {
  const {records, rounds}=study.get()
  progress({ records:{...records,[mode]:Math.max(score,records[mode])}, rounds:{...rounds,[mode]:rounds[mode]+1} })
}
export function addStudyTime(ms:number) {
  const s = study.get()
  if (ms<=0 || !Number.isFinite(ms)) return
  const day = localDate()
  const daily = { ...s.daily, [day]: (s.daily[day] || 0) + ms }
  progress({total:s.total + ms, daily})
}
export function dayRun(s: Study, now = new Date()) {
  const cursor = new Date(now)
  cursor.setHours(12,0,0,0)
  if ((s.daily[localDate(cursor)] || 0) < 60000) cursor.setDate(cursor.getDate()-1)
  let days = 0
  while ((s.daily[localDate(cursor)] || 0) >= 60000) {
    days++
    cursor.setDate(cursor.getDate()-1)
  }
  return days
}
const intervals = [0,1,3,7,14,30,60]
export function dueTime(now:number, stage:number) {
  if (!stage) return now
  const date = new Date(now)
  date.setDate(date.getDate()+intervals[stage])
  return date.setHours(0,0,0,0)
}
export function due(s:Study, now=Date.now()) {
  return Object.keys(s.marks).filter(id=>s.marks[id].due<=now)
    .sort((a,b)=>s.marks[a].due-s.marks[b].due)
}
export function totalPassed(s:Study,prefix:string) {
  return Object.keys(s.marks).filter(id=>id.startsWith(prefix) && s.marks[id].passed>0).length
}
export function successRate(s:Study,prefix:string) {
  let total=0, solved=0
  for (const [key,mark] of Object.entries(s.marks)) {
    if (!key.startsWith(prefix)) continue
    total+=mark.seen
    solved+=mark.clean
  }
  return total ? Math.round(100*solved/total)+'%' : '—'
}
// An error is persisted immediately, even when the learner exits mid-line.
// Finishing that same line is one attempted exercise, not a second try.
export function grade(s:Study, id:string, state:'wrong'|'help'|'passed', rating?:number, now=Date.now()):Study {
  const old:Mark=s.marks[id] || {seen:0,passed:0,clean:0,stage:0,due:0,at:0,pending:false}
  if (old.pending && state!=='passed') return s
  const clean = state==='passed' && !old.pending
  const pending = state!=='passed'
  const stage = clean ? Math.min(intervals.length-1,old.stage+Number(old.due<=now)) : 0
  const mark:Mark = {
    seen:old.seen + Number(!old.pending),
    passed:old.passed + Number(!pending),
    clean:old.clean + Number(clean), stage, pending,
    due:clean && old.due>now ? old.due : dueTime(now,stage), at:now,
  }
  const puzzle = id.startsWith('p:')
  const rated = puzzle && !old.seen && !!rating
  const expected = rated ? 1 / (1 + 10 ** ((rating!-s.skill)/400)) : 0
  const change = rated ? Math.round(32 * (Number(clean)-expected)) : 0
  const skill = Math.max(400, Math.min(2700, s.skill+change))
  const streak = puzzle && !old.seen ? (clean ? s.streak+1 : 0) : s.streak
  const history = [id,...s.history.filter(k=>k!==id)].slice(0,60)
  return {...s, marks:{...s.marks,[id]:mark}, streak, best:Math.max(s.best,streak), skill, history}
}
export function attempt(id:string, state:'wrong'|'help'|'passed', rating?:number) {
  const s=study.get()
  const next=grade(s,id,state,rating)
  if(next!==s) progress(next)
}
// When starting a fresh attempt after leaving an unfinished exercise, retain the miss.
export function begin(id:string) {
  const {marks}=study.get()
  if(marks[id]?.pending) progress({marks:{...marks,[id]:{...marks[id],pending:false}}})
}
