import { useEffect, useLayoutEffect, useMemo, useState, type ReactNode } from 'react'
import { options } from '../core/storage'
import { colors, effectiveSkin, palettes, Skin } from '../core/themes'
import { session } from '../core/match'
import { studying } from '../school/nav'
import { PieceSet } from './Piece'
import './appearance.css'

function Awake({tab,enabled}:{tab:string,enabled:boolean}){
  const game=session.state.use().match
  const learning=studying.use()
  const keep=enabled&&(tab==='game'?game.turns.length>0&&!game.paused&&!game.result:tab==='school'&&learning)
  useEffect(()=>{
    if(!window.RokadaNative)return
    window.RokadaNative.keepAwake(keep)
    return ()=>window.RokadaNative?.keepAwake(false)
  },[keep])
  return null
}

const isNight=()=>window.RokadaNative?.night()??window.matchMedia('(prefers-color-scheme: dark)').matches
export function Presentation({tab,children}:{tab:string,children:ReactNode}){
  const prefs=options.use()
  const [night,setNight]=useState(isNight)
  const skin=effectiveSkin(prefs.skin,prefs.systemPalette,night)
  const palette=palettes[skin]
  const style=useMemo(()=>colors(skin),[skin])
  useEffect(()=>{
    const query=window.matchMedia('(prefers-color-scheme: dark)')
    const update=()=>setNight(isNight())
    query.addEventListener('change',update)
    window.addEventListener('rokada-system-theme',update)
    return ()=>{
      query.removeEventListener('change',update)
      window.removeEventListener('rokada-system-theme',update)
    }
  },[])
  useLayoutEffect(()=>{
    document.body.style.backgroundColor=palette.bg
    document.documentElement.style.colorScheme=palette.light?'light':'dark'
    document.querySelector('meta[name=theme-color]')?.setAttribute('content',palette.bg)
    window.RokadaNative?.bars(palette.bg,palette.light)
  },[palette])
  return <Skin.Provider value={skin}><PieceSet.Provider value={prefs.pieces}>
    <div className={'app'+(skin?' recolor':'')+(prefs.largePrint?' large-print':'')+(prefs.quiet?' no-motion':'')+
      (prefs.portraits?'':' no-portraits')} style={style} data-skin={skin}
      data-family={['landscape','classic','minimal'][Math.floor(skin/4)]} data-mode={palette.light?'light':'dark'}>
      <Awake tab={tab} enabled={prefs.awake}/>
      {children}
    </div>
  </PieceSet.Provider></Skin.Provider>
}
