import { useEffect, useState } from 'react'
import { Monitor, RectangleHorizontal, RectangleVertical } from 'lucide-react'
import { changeMode, layout, modes, windows } from './win'
import './desktop.css'

const choices=[
  {label:'Авто',icon:Monitor,tip:'Подбирать вид по размеру окна'},
  {label:'Горизонтально',icon:RectangleHorizontal,tip:'Доска слева, управление справа'},
  {label:'Вертикально',icon:RectangleVertical,tip:'Узкое окно, управление под доской'},
]
const media='(min-width: 720px) and (min-aspect-ratio: 11/10)'
export function useDesktopLayout(){
  const mode=layout.use()
  const [wide,setWide]=useState(()=>windows&&window.matchMedia(media).matches)
  useEffect(()=>{
    if(!windows)return
    const query=window.matchMedia(media)
    const update=()=>setWide(query.matches)
    query.addEventListener('change',update)
    update()
    return ()=>query.removeEventListener('change',update)
  },[])
  return windows?(mode==='auto'?(wide?'wide':'tall'):mode):undefined
}

export function DesktopBar(){
  const mode=layout.use()
  useEffect(()=>{
    const keys=(event:KeyboardEvent)=>{
      if(!event.ctrlKey||event.altKey||event.shiftKey||event.metaKey||event.repeat)return
      const index=['Digit1','Digit2','Digit3'].indexOf(event.code)
      if(index===-1)return
      event.preventDefault()
      changeMode(modes[index])
    }
    window.addEventListener('keydown',keys)
    return ()=>window.removeEventListener('keydown',keys)
  },[])
  return <div className="desktop-bar">
    <div role="group" aria-label="Расположение доски">
      {choices.map(({label,icon:Icon,tip},i)=><button type="button" key={modes[i]}
        title={tip+' · Ctrl+'+(i+1)} aria-label={label} aria-pressed={mode===modes[i]}
        aria-keyshortcuts={'Control+'+(i+1)} onClick={()=>changeMode(modes[i])}>
        <Icon size={16} aria-hidden/><span>{label}</span>
      </button>)}
    </div>
  </div>
}
