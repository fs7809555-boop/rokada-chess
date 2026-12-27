import { useContext, type ReactNode } from 'react'
import { Skin } from '../core/themes'
import { Grid2X2, ChessPawn, Shield, Crown, ChessKnight, BookOpen, Target, ChessRook, Swords, Route, Eye, GraduationCap, Clock, Flag, Music, Trophy } from 'lucide-react'
import { ArrowLeft, ChevronRight, CircleCheck, Star } from 'lucide-react'
import { IconButton } from '../ui/Common'
import { pop } from './nav'

export function Badge({at,size=50}:{at:number,size?:number}) {
  const skin=useContext(Skin)
  if(skin>=4){
    const Glyph=[Grid2X2,ChessPawn,Shield,Crown,ChessKnight,BookOpen,Target,ChessRook,Swords,Route,Eye,GraduationCap,Clock,Flag,Music,Trophy][at]||BookOpen
    return <i className="badge emblem" aria-hidden style={{width:size,height:size}}><Glyph strokeWidth={1.7} size={Math.round(size*.55)}/></i>
  }
  return <i className="badge" aria-hidden style={{width:size,height:size,backgroundPosition:
    (at%4*100/3)+'% '+(Math.floor(at/4)*100/3)+'%'}}/>
}
export function Meter({value,max}:{value:number,max:number}) {
  return <div className="study-meter" role="progressbar" aria-valuenow={value} aria-valuemax={max} aria-valuemin={0}>
    <i style={{width:Math.min(100,value/Math.max(1,max)*100)+'%'}}/></div>
}
export function StudyHeader({title,back=pop,note,end}:{title:string,back?:()=>void,note?:string,end?:ReactNode}) {
  return <header className="study-head">
    <IconButton label="Назад" onClick={back}><ArrowLeft size={22}/></IconButton>
    <div className="grow">{note&&<small>{note}</small>}<h1>{title}</h1></div>
    {end}
  </header>
}
export function ListRow({title,note,art,end,action,done=false}:{title:string,note?:string,art?:ReactNode,end?:ReactNode,action:()=>void,done?:boolean}) {
  return <button className="study-row" onClick={action}>
    {art}<div className="grow"><b>{title}</b>{note && <small>{note}</small>}</div>
    {end || (done ? <CircleCheck size={21} className="ok"/> : <ChevronRight className="muted" size={18}/>)}
  </button>
}
export function Save({on,toggle}:{on:boolean,toggle:()=>void}) {
  return <IconButton className={on?'lit':''} label={on?'Убрать из избранного':'В избранное'} aria-pressed={on} onClick={toggle}>
    <Star size={20} fill={on?'currentColor':'none'}/>
  </IconButton>
}

export function DrillFrame({header,lead,board,children,explanation}:{header:ReactNode,lead?:ReactNode,board:ReactNode,children:ReactNode,explanation?:ReactNode}) {
  return <section className="drill">
    {header}
    <div className="drill-grid">
      {lead && <div className="drill-lead">{lead}</div>}
      <div className="drill-board">{board}</div>
      <div className="drill-foot">{children}</div>
    </div>
    {explanation}
  </section>
}
