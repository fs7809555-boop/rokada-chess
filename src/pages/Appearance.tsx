import { useContext, useState } from 'react'
import { Check, Eclipse, RotateCcw, Sun, Moon } from 'lucide-react'
import { configure, options } from '../core/storage'
import { colors, families, palettes, pieceNames, Skin } from '../core/themes'
import { Sheet, Toggle } from '../ui/Common'
import { Mark, Piece } from '../ui/Piece'
import { Scene } from '../ui/Scene'

function Preview({id,chosen}:{id:number,chosen:boolean}){
  const skin=palettes[id]
  const Day=skin.light?Sun:Moon
  return <button aria-pressed={chosen} aria-label={skin.name} className="preview-choice"
    onClick={()=>configure({skin:id,systemPalette:false})}>
    <span className={'skin-preview sample-'+Math.floor(id/4)} style={colors(id)}>
      <span className="preview-banner">
        {id===0&&<i className="preview-night"/>}
        <Scene variant={id}/>
        <span className="mini-brand"><Mark/>Рокада</span>
      </span>
      <span className={'mini-board theme-'+skin.board}>
        {(['n','p','k','r','r','p','p','b'] as const).map((type,i)=><i key={i}>
           {i!==2&&i!==5&&<Piece color={i<4?'b':'w'} type={type}/>}
        </i>)}
      </span>
      {chosen&&<i className="chosen-mark"><Check strokeWidth={3} size={16}/></i>}
    </span>
    <span className="preview-name"><Day size={15}/>{skin.name}</span>
  </button>
}
export function Appearance({close}:{close:()=>void}){
  const actual=useContext(Skin)
  const prefs=options.use()
  const [family,show]=useState(Math.floor(actual/4))
  const p=palettes[actual],other=palettes[p.pair]
  const [day,night]=p.light?[p,other]:[other,p]
  function reset(){
    configure({skin:0,systemPalette:false,theme:0,linkedBoard:true,pieces:0,quiet:false,largePrint:false,portraits:true})
    show(0)
  }
  return <Sheet title="Оформление" close={close} className="appearance">
    <div className="segments families">{families.map((name,i)=><button aria-pressed={i===family} key={name}
      onClick={()=>show(i)}>{name}</button>)}</div>
    <div className="preview-grid">
      {[0,1,2,3].map(i=>{
        const id=family*4+i
        return <Preview key={id} id={id} chosen={actual===id}/>
      })}
    </div>
    <Toggle label="Как на телефоне" note={'Светлая · '+day.name+' / Тёмная · '+night.name} value={prefs.systemPalette}
      change={()=>configure({systemPalette:!prefs.systemPalette,skin:actual})}/>
    <div className="section-title"><h3>Фигуры</h3></div>
    <div className="piece-set-options">{pieceNames.map((name,n)=><button key={name} aria-label={name}
      aria-pressed={prefs.pieces===n} onClick={()=>configure({pieces:n})}>
      <span className={'theme-'+(prefs.linkedBoard?p.board:prefs.theme)}>
        <Piece type="n" color="w" variant={n}/><Piece type="k" color="b" variant={n}/></span>{name}
    </button>)}</div>
    <div className="settings-list">
      <Toggle label="Аватары за доской" value={prefs.portraits} change={()=>configure({portraits:!prefs.portraits})}/>
      <Toggle label="Крупный текст" note="Уроки и ответы тренера" value={prefs.largePrint} change={()=>configure({largePrint:!prefs.largePrint})}/>
      <Toggle label="Меньше движения" note="Без переходов и анимации ходов" value={prefs.quiet} change={()=>configure({quiet:!prefs.quiet})}/>
    </div>
    <div className="button-pair"><button className="soft-btn" onClick={reset}><RotateCcw/>Сбросить вид</button>
      <button className="primary" onClick={close}><Check/>Готово</button></div>
  </Sheet>
}
export function AppearanceChip(){
  const p=palettes[useContext(Skin)]
  return <span className="appearance-chip"><Eclipse size={15}/>{p.name}</span>
}
