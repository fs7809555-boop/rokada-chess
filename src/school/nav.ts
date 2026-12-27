import { createContext, useContext, useEffect, useRef } from 'react'
import type { Color } from 'chess.js'
import { cell } from '../core/storage'
import type { AuditSeed } from './audit'
import type { Filter } from './puzzles'
import { addStudyTime } from './progress'

export type Collection = 'course'|'openings'|'practice'
export type PlayMode = 'sprint'|'coords'|'vision'
export type LabSeed = {
  title?:string
  start:string
  moves?:string[]
  index?:number
  side?:Color
  spar?:boolean
  scenario?:number
  resumed?:{base:number,level:number}
}
export type Screen =
  | { kind:'home', section:Collection }
  | { kind:'chapter', num:number }
  | { kind:'topic', id:string }
  | { kind:'lesson', num:number, review?:boolean }
  | { kind:'puzzle', id:string, filter?:Filter, review?:boolean, daily?:boolean }
  | { kind:'review' }
  | { kind:'filter', tag?:string }
  | { kind:'speed', mode:PlayMode }
  | { kind:'guide', id:string }
  | { kind:'line', id:string, side?:Color, review?:boolean }
  | { kind:'catalog', query?:string }
  | { kind:'explore', moves:string[] }
  | { kind:'lab', seed:LabSeed }
  | { kind:'arena' }
  | { kind:'audit',game:AuditSeed }
  | { kind:'correction',id:string }
  | { kind:'progress' }
  | { kind:'tests' }
  | { kind:'exam',num:number,question?:number }
  | { kind:'examResult',num:number }
type Frame = {id:number,screen:Screen}
let id=0
const wrap=(screen:Screen):Frame=>({id:++id,screen})
export const stack=cell([wrap({kind:'home',section:'course'})])
export const freshScreen=(screen:Screen)=>stack.set([...stack.get(),wrap(screen)])
export const replace=(screen:Screen)=>stack.set([...stack.get().slice(0,-1),wrap(screen)])
export function showHome(section:Collection){
  onReturn=undefined
  stack.set([wrap({kind:'home',section})])
}
let onReturn:(()=>void)|undefined
export function openFromTab(screen:Screen,back:()=>void) {
  onReturn=back
  stack.set([wrap({kind:'home',section:'practice'}),wrap(screen)])
}
export const pop=()=>{
  if (stack.get().length<=1)return
  stack.set(stack.get().slice(0,-1))
  if(stack.get().length===1&&onReturn){
    const returnToTab=onReturn
    onReturn=undefined
    returnToTab()
  }
}
export const openLab=(seed:LabSeed)=>freshScreen({kind:'lab',seed})
export const Active=createContext(true)
export function useBack(handler: (()=>void) | undefined) {
  const active=useContext(Active)
  useEffect(()=>{
    if (!active||!handler) return
    const handle=(e:Event)=>{
      if(e.defaultPrevented)return
      e.preventDefault()
      handler()
    }
    window.addEventListener('school-back',handle,true)
    return ()=>window.removeEventListener('school-back',handle,true)
  },[active,handler])
}
export const studying=cell(true)
// A paused clock or training board is not active study, even with the screen on.
let suspended=false
export function usePausedStudyTime(paused:boolean){
  const active=useContext(Active)
  useEffect(()=>{
    if(!paused||!active)return
    window.dispatchEvent(new Event('school-clock-boundary'))
    suspended=true
    return ()=>{
      window.dispatchEvent(new Event('school-clock-boundary'))
      suspended=false
    }
  },[active,paused])
}
export function useSchoolTime() {
  const lastInteraction=useRef(0)
  useEffect(()=>{
    let baseline=performance.now()
    const settle=()=>{
      const now=performance.now()
      const elapsed=Math.min(now,lastInteraction.current+90000)-baseline
      baseline=now
      if(studying.get() && !suspended && elapsed>0) addStudyTime(Math.min(12000,elapsed))
    }
    function interact(){
      const now=performance.now()
      if(!studying.get() || now-lastInteraction.current>90000) baseline=now
      lastInteraction.current=now
      if(!studying.get() && !document.hidden) studying.set(true)
    }
    const hide=()=>{ settle();studying.set(false) }
    const visible=()=>document.hidden ? hide() : interact()
    visible()
    const timer=setInterval(settle,10000)
    window.addEventListener('school-clock-boundary',settle)
    window.addEventListener('rokada-suspend',hide)
    window.addEventListener('pointerdown',interact,{passive:true})
    window.addEventListener('keydown',interact)
    document.addEventListener('scroll',interact,true)
    document.addEventListener('visibilitychange',visible)
    return ()=>{
      settle()
      clearInterval(timer)
      window.removeEventListener('school-clock-boundary',settle)
      window.removeEventListener('rokada-suspend',hide)
      window.removeEventListener('pointerdown',interact)
      window.removeEventListener('keydown',interact)
      document.removeEventListener('scroll',interact,true)
      document.removeEventListener('visibilitychange',visible)
    }
  },[])
}
