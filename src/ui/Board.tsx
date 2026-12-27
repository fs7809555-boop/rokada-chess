import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type KeyboardEvent } from 'react'
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'
import { coordinate, indexOf, names, toMove } from '../core/chess'
import { options } from '../core/storage'
import { windows } from '../desktop/win'
import { Skin, palettes } from '../core/themes'
import { Piece } from './Piece'
import './board.css'

type BoardProps = {
  fen: string
  last?: string
  flipped?: boolean
  disabled?: boolean
  onMove?: (lan: string) => void
  arrow?: string
  focusSquares?: string[]
  onSquare?: (sq: Square) => void
  allow?: Color
  coordinates?: boolean
  hints?: boolean
  blank?: boolean
  onInvalid?: (from: Square, to: Square) => void
  onSelection?: (selected: Square | null) => void
}
type Selection = { fen: string, square: Square }
type Drag = Selection & { id: number, x: number, y: number, flipped: boolean,
  left: number, top: number, moving: boolean, frame?: number }
function point(s: string, flip: boolean) {
  const idx = indexOf(s, flip)
  return [idx % 8 + .5, Math.floor(idx / 8) + .5]
}
function Arrow({ lan, flip }: { lan: string, flip: boolean }) {
  const [x1, y1] = point(lan.slice(0, 2), flip)
  const [x2, y2] = point(lan.slice(2, 4), flip)
  const angle = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI
  const d = Math.hypot(y2 - y1, x2 - x1)
  return <svg aria-hidden className="move-arrow" viewBox="0 0 8 8">
    <g transform={'translate(' + x1 + ' ' + y1 + ') rotate(' + angle + ')'}>
      <path d={'M0 -.08 H' + (d - .38) + ' v-.17 L' + d + ' 0 l-.38 .25 v-.17 H0a.08.08 0 010-.16'} />
    </g>
  </svg>
}
function squareLabel(square: Square, piece?: { type: PieceSymbol, color: Color }) {
  return square + (piece ? ', ' + names[piece.type] + (piece.color === 'w' ? ', белые' : ', чёрные') : '')
}

export function Board({ fen, last, flipped = false, onMove, arrow, disabled, focusSquares, onSquare, allow, onSelection, coordinates, hints, blank, onInvalid }: BoardProps) {
  const prefs = options.use()
  const skin=useContext(Skin)
  const theme=prefs.linkedBoard?palettes[skin].board:prefs.theme
  const animate=prefs.animate&&!prefs.quiet
  const targets = hints ?? prefs.targets, coords = coordinates ?? prefs.coords
  const board = useRef<HTMLDivElement>(null)
  const pos = useMemo(() => new Chess(fen), [fen])
  // A single tab stop on desktop. Arrow keys move in screen coordinates even
  // if the board is viewed from Black's side. A button already accepts Space/Enter.
  const [cursor,setCursor]=useState<Square>(()=>flipped?'e7':'e2')
  const [sel, setSel] = useState<Selection | null>(null)
  const [promote, setPromote] = useState<Selection & { to: Square } | null>(null)
  const [drag, setDrag] = useState<Square | null>(null)
  const hand = useRef<HTMLDivElement>(null)
  const pointer = useRef<Drag | null>(null)
  const [dropped,setDropped] = useState('')
  const legalSide = allow ?? pos.turn()
  const selected = sel?.fen === fen && !disabled ? sel.square : null
  const relevant = useMemo(() => selected && !onSquare ? pos.moves({ square: selected, verbose: true }) : [], [selected, pos, onSquare])
  const checkAt = pos.isCheck() ? pos.findPiece({ color: pos.turn(), type: 'k' })[0] : null
  const move = last && last.length >= 4 ? toMove(last) : null
  const isLive = !disabled && (onMove || onSquare)
  function navigate(event:KeyboardEvent<HTMLDivElement>){
    if (!isLive || event.ctrlKey || event.altKey || event.metaKey || event.shiftKey) return
    if (event.key==='Escape' && (promote || selected)) {
      event.preventDefault()
      event.stopPropagation()
      setPromote(null)
      choose(null)
      return
    }
    const from=(event.target as HTMLElement).closest<HTMLElement>('[data-sq]')?.dataset.sq
    if(!from || promote)return
    const index=indexOf(from,flipped)
    let target=index
    switch(event.key){
      case 'ArrowLeft': if(index%8>0)target--;break
      case 'ArrowRight': if(index%8<7)target++;break
      case 'ArrowUp': if(index>=8)target-=8;break
      case 'ArrowDown': if(index<56)target+=8;break
      case 'Home': target=index-index%8;break
      case 'End': target=index-index%8+7;break
      default:return
    }
    event.preventDefault()
    if(target!==index)board.current?.querySelector<HTMLButtonElement>('[data-sq="'+coordinate(target,flipped)+'"]')?.focus()
  }
  function releasePointer(){
    const active=pointer.current
    if(active?.frame!==undefined)cancelAnimationFrame(active.frame)
    pointer.current=null
  }
  useEffect(() => {
    setSel(null)
    setDrag(null)
    setPromote(null)
    if(dropped && dropped!==fen)setDropped('')
    return releasePointer
  }, [fen, flipped, disabled])
  function drawHand(){
    const active=pointer.current
    if(!active)return
    active.frame=undefined
    if(!hand.current)return
    hand.current.style.transform='translate3d('+(active.x-active.left)+'px,'+(active.y-active.top)+'px,0) translate(-50%,-68%)'
  }
  useLayoutEffect(()=>{if(drag)drawHand()},[drag])
  function choose(square: Square | null) {
    setSel(square ? { fen, square } : null)
    onSelection?.(square)
  }
  function activate(square: Square, source?: Square) {
    if (!isLive || promote) return
    if (onSquare) return onSquare(square)
    const from = source ?? selected
    if (from === square) return choose(null)
    if (pos.get(square)?.color === legalSide) return choose(square)
    // A very fast drag may end before React commits the selection.
    const moves = source && source!==selected ? pos.moves({square:source,verbose:true}) : relevant
    const valid = moves.find(m => m.to === square)
    if (from && valid) {
      if (valid.promotion) setPromote({ square: from, to: square, fen })
      else {
        if(source)setDropped(valid.after)
        onMove?.(valid.lan)
      }
    } else if (from) onInvalid?.(from,square)
    choose(null)
  }
  function getSquare(e: PointerEvent,rect = board.current!.getBoundingClientRect()) {
    const col = Math.floor((e.clientX - rect.left) / rect.width * 8)
    const row = Math.floor((e.clientY - rect.top) / rect.height * 8)
    if (col < 0 || col > 7 || row < 0 || row > 7) return
    return coordinate(row * 8 + col, flipped)
  }
  function down(e: PointerEvent) {
    if (!isLive || !e.isPrimary || e.button !== 0 || promote) return
    const rect = board.current!.getBoundingClientRect()
    const square = getSquare(e,rect)
    if (!square) return
    pointer.current = { fen, id: e.pointerId, square, x: e.clientX, y: e.clientY, flipped,
      left:rect.left, top:rect.top, moving:false }
    board.current?.setPointerCapture(e.pointerId)
  }
  function moving(e: PointerEvent) {
    const active = pointer.current
    if (!active || active.id !== e.pointerId || active.fen !== fen || onSquare) return
    if (!active.moving) {
      if (Math.hypot(e.clientX - active.x, e.clientY - active.y) < 6) return
      if (pos.get(active.square)?.color !== legalSide) return
      active.moving=true
      active.x=e.clientX
      active.y=e.clientY
      choose(active.square)
      setDrag(active.square)
      return
    }
    // Move one composited layer per frame instead of repainting all 64 buttons.
    active.x=e.clientX
    active.y=e.clientY
    if (active.frame===undefined)active.frame=requestAnimationFrame(drawHand)
  }
  function cancel() {
    setDrag(null)
    releasePointer()
  }
  function up(e: PointerEvent) {
    const active = pointer.current
    if (!active || active.id !== e.pointerId) return
    const square = getSquare(e)
    cancel()
    if (!square || active.fen !== fen || active.flipped !== flipped) return
    if (active.moving && active.square === square) return
    if (active.moving) activate(square,active.square)
    else if (active.square===square) activate(square)
  }
  const dragged = drag && pos.get(drag)
  const start = move ? point(move.from, flipped) : [0,0]
  const end = move ? point(move.to, flipped) : [0,0]
  return <div className={'board-wrap theme-' + theme}>
    <div data-fen={fen} className={'board' + (isLive ? ' interactive' : '')} ref={board}
      onPointerDown={down} onPointerMove={moving} onPointerCancel={cancel} onPointerUp={up}
      role="group" aria-label="Шахматная доска" onKeyDown={windows?navigate:undefined}>
      {Array.from({ length: 64 }, (_, i) => {
        const sq = coordinate(i, flipped), piece = blank ? undefined : pos.get(sq), dest = relevant.find(m => m.to === sq)
        const isSelected = selected === sq
        const hasMoved = move?.to === sq
        const fromLast = move?.from === sq
        const playAnim = hasMoved && animate && dropped !== fen
        const style = playAnim ? { '--dx': (start[0] - end[0]) * 100 + '%', '--dy': (start[1] - end[1]) * 100 + '%' } as CSSProperties : undefined
        return <button type="button" className={['sq', (i % 8 + Math.floor(i / 8)) % 2 ? 'dark' : 'light',
          isSelected && 'selected', prefs.highlight && (hasMoved || fromLast) && 'recent', sq === checkAt && 'check',
          focusSquares?.includes(sq) && 'highlight'].filter(Boolean).join(' ')}
          key={sq} data-sq={sq} aria-label={squareLabel(sq, piece)} aria-pressed={isSelected}
          tabIndex={isLive && (!windows || sq===cursor) ? 0 : -1} onFocus={windows?()=>setCursor(sq):undefined}
          aria-disabled={!isLive} onClick={e => { if (!e.detail) activate(sq) }}>
          {coords && i % 8 === 0 && <span className="coord rank">{sq[1]}</span>}
          {coords && i >= 56 && <span className="coord file">{sq[0]}</span>}
          {piece && <span style={style} className={'man' + (playAnim ? ' travel' : '') + (drag === sq ? ' lifted' : '')} key={sq + piece.type + piece.color}>
            <Piece type={piece.type} color={piece.color}/>
          </span>}
          {targets && dest && <i className={dest.captured ? 'ring' : 'dot'}/>}
        </button>
      })}
    </div>
    {drag && dragged && <div className="in-hand" ref={hand}><Piece {...dragged} /></div>}
    {arrow && /^[a-h][1-8][a-h][1-8]/.test(arrow) && <Arrow lan={arrow} flip={flipped}/>}
    {promote && promote.fen === fen && !disabled &&
      <div className="promote" role="dialog" aria-label="Превращение пешки">
        <b>Выберите фигуру</b>
        <div>{(['q', 'r', 'b', 'n'] as const).map(type => <button key={type} aria-label={names[type]}
          onClick={() => { setPromote(null); onMove?.(promote.square + promote.to + type) }}>
          <Piece type={type} color={pos.turn()}/></button>)}</div>
        <button className="soft-btn" onClick={() => setPromote(null)}>Отмена</button>
      </div>}
  </div>
}
