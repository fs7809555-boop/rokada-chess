import { useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { Chess, type Color, type PieceSymbol, type Square } from 'chess.js'
import { coordinate, indexOf, names, toMove } from '../core/chess'
import { options } from '../core/storage'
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
type Drag = Selection & { id: number, x: number, y: number, flipped: boolean }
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
  const [sel, setSel] = useState<Selection | null>(null)
  const [promote, setPromote] = useState<Selection & { to: Square } | null>(null)
  const [drag, setDrag] = useState<{ square: Square, x: number, y: number } | null>(null)
  const pointer = useRef<Drag | null>(null)
  const legalSide = allow ?? pos.turn()
  const selected = sel?.fen === fen && !disabled ? sel.square : null
  const relevant = useMemo(() => selected && !onSquare ? pos.moves({ square: selected, verbose: true }) : [], [selected, pos, onSquare])
  const checkAt = pos.isCheck() ? pos.findPiece({ color: pos.turn(), type: 'k' })[0] : null
  const move = last && last.length >= 4 ? toMove(last) : null
  const isLive = !disabled && (onMove || onSquare)
  useEffect(() => {
    setSel(null)
    setDrag(null)
    setPromote(null)
    pointer.current = null
  }, [fen, flipped, disabled])
  function choose(square: Square | null) {
    setSel(square ? { fen, square } : null)
    onSelection?.(square)
  }
  function activate(square: Square) {
    if (!isLive || promote) return
    if (onSquare) return onSquare(square)
    if (selected === square) return choose(null)
    if (pos.get(square)?.color === legalSide) return choose(square)
    const valid = relevant.find(m => m.to === square)
    if (selected && valid) {
      if (valid.promotion) setPromote({ square: selected, to: square, fen })
      else onMove?.(valid.lan)
    } else if (selected) onInvalid?.(selected,square)
    choose(null)
  }
  function getSquare(e: PointerEvent) {
    const rect = board.current!.getBoundingClientRect()
    const col = Math.floor((e.clientX - rect.left) / rect.width * 8)
    const row = Math.floor((e.clientY - rect.top) / rect.height * 8)
    if (col < 0 || col > 7 || row < 0 || row > 7) return
    return coordinate(row * 8 + col, flipped)
  }
  function down(e: PointerEvent) {
    if (!isLive || !e.isPrimary || e.button !== 0 || promote) return
    const square = getSquare(e)
    if (!square) return
    pointer.current = { fen, id: e.pointerId, square, x: e.clientX, y: e.clientY, flipped }
    board.current?.setPointerCapture(e.pointerId)
  }
  function moving(e: PointerEvent) {
    const active = pointer.current
    if (!active || active.id !== e.pointerId || active.fen !== fen || onSquare) return
    if (Math.hypot(e.clientX - active.x, e.clientY - active.y) < 6 && !drag) return
    if (pos.get(active.square)?.color !== legalSide) return
    if (!drag) choose(active.square)
    const rect = board.current!.getBoundingClientRect()
    setDrag({ square: active.square, x: e.clientX - rect.left, y: e.clientY - rect.top })
  }
  function cancel() {
    setDrag(null)
    pointer.current = null
  }
  function up(e: PointerEvent) {
    const active = pointer.current
    if (!active || active.id !== e.pointerId) return
    const square = getSquare(e)
    cancel()
    if (!square || active.fen !== fen || active.flipped !== flipped) return
    if (drag && drag.square === square) return
    if (active.square === square || drag) activate(square)
  }
  const dragged = drag && pos.get(drag.square)
  const start = move ? point(move.from, flipped) : [0,0]
  const end = move ? point(move.to, flipped) : [0,0]
  return <div className={'board-wrap theme-' + theme}>
    <div data-fen={fen} className={'board' + (isLive ? ' interactive' : '')} ref={board}
      onPointerDown={down} onPointerMove={moving} onPointerCancel={cancel} onPointerUp={up}
      role="group" aria-label="Шахматная доска">
      {Array.from({ length: 64 }, (_, i) => {
        const sq = coordinate(i, flipped), piece = blank ? undefined : pos.get(sq), dest = relevant.find(m => m.to === sq)
        const isSelected = selected === sq
        const hasMoved = move?.to === sq
        const fromLast = move?.from === sq
        const playAnim = hasMoved && animate
        const style = playAnim ? { '--dx': (start[0] - end[0]) * 100 + '%', '--dy': (start[1] - end[1]) * 100 + '%' } as CSSProperties : undefined
        return <button type="button" className={['sq', (i % 8 + Math.floor(i / 8)) % 2 ? 'dark' : 'light',
          isSelected && 'selected', prefs.highlight && (hasMoved || fromLast) && 'recent', sq === checkAt && 'check',
          focusSquares?.includes(sq) && 'highlight'].filter(Boolean).join(' ')}
          key={sq} data-sq={sq} aria-label={squareLabel(sq, piece)} aria-pressed={isSelected}
          tabIndex={isLive ? 0 : -1} aria-disabled={!isLive} onClick={e => { if (!e.detail) activate(sq) }}>
          {coords && i % 8 === 0 && <span className="coord rank">{sq[1]}</span>}
          {coords && i >= 56 && <span className="coord file">{sq[0]}</span>}
          {piece && <span style={style} className={'man' + (playAnim ? ' travel' : '') + (drag?.square === sq ? ' lifted' : '')} key={sq + piece.type + piece.color}>
            <Piece type={piece.type} color={piece.color}/>
          </span>}
          {targets && dest && <i className={dest.captured ? 'ring' : 'dot'}/>}
        </button>
      })}
    </div>
    {drag && dragged && <div className="in-hand" style={{ left: drag.x, top: drag.y }}><Piece {...dragged} /></div>}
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
