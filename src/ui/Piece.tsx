import { memo } from 'react'
import type { Color, PieceSymbol } from 'chess.js'

// Original 100-unit silhouettes. The same geometry is reused at board and notation sizes.
const shapes = {
  p: <>
    <path d="M37 47a17 17 0 1 1 26 0l6 8c0 3-3 5-6 6 1 10 5 15 13 19l2 8H22l2-8c8-4 12-9 13-19-3-1-6-3-6-6z"/>
    <path className="shade" d="M50 51C66 39 61 24 48 20c20-2 23 23 12 27l6 9-11 1zm1 10 9 1q2 15 13 19H60q-7-7-9-20"/>
    <path className="line" d="M36 58h28M27 80h46"/>
  </>,
  r: <>
    <path d="M19 16h13v13h11V16h14v13h11V16h13v21L70 48l2 24 9 6 2 11H17l2-11 9-6 2-24-11-11z"/>
    <path className="shade" d="M64 40h10l-8 8 3 25 8 7H65L58 71l-1-23z"/>
    <path className="line" d="M22 37h56M31 48h38M26 73h48M21 80h58"/>
  </>,
  n: <>
    <path d="M23 76c2-13 22-18 25-35-6 8-14 3-22 13-4 6-10 5-14-1l-2-7 11-17 8-9 1-12 11 8c22 0 31 12 37 26l-6-1c8 11 8 26 8 35z"/>
    <path className="shade" d="M46 20c27 11 14 35 6 43l-6 10h31c0-23-9-32-14-38l9 3Q64 21 46 20"/>
    <path className="line" d="M44 21q18 5 21 27M48 40l2-6M15 52l5-3"/>
    <path className="detail" d="M27 32l10-6-2 7z"/>
    <path d="M24 74h54l5 8v7H17v-7z"/>
    <path className="line" d="M21 81h58"/>
  </>,
  b: <>
    <circle cx="50" cy="14" r="7"/>
    <path d="M37 57C17 43 33 32 50 19c17 13 33 24 13 38 1 11 6 16 15 20l5 7v5H17v-5l5-7c9-4 14-9 15-20z"/>
    <path className="shade" d="M51 24c12 16 10 23 4 31h6c21-15 0-23-10-31m3 36h7q-1 9 11 17H61z"/>
    <path className="line" d="M50 42l11-12M36 57h28M34 63h32M22 78h56M50 63v6"/>
  </>,
  q: <>
    <path d="M31 65 12 29l23 18-6-27 15 23 6-30 6 30 15-23-6 27 23-18-19 36 2 8 10 7v9H19v-9l10-7z"/>
    <path className="shade" d="M55 60l9-10 16-11-14 25 2 9 6 5H64z"/>
    <path className="line" d="M30 63q20-9 40 0M31 71q19-7 38 0M24 79q26-5 52 0"/>
    <circle cx="12" cy="28" r="5.6"/><circle cx="29" cy="19" r="5.6"/><circle cx="50" cy="13" r="6"/><circle cx="71" cy="19" r="5.6"/><circle cx="88" cy="28" r="5.6"/>
  </>,
  k: <>
    <path d="M50 6v24M40 14h20" strokeWidth="7.5"/>
    <path d="M30 66C-4 32 20 24 39 36q11-24 22 0C80 24 104 32 70 66l2 8 8 6v9H20v-9l8-6z"/>
    <path className="shade" d="M66 38q22-4 1 23l2 14 7 6H63l-5-21q17-15 8-22"/>
    <path className="line" d="M39 36q7 10 11 21 4-11 11-21M29 65q21-12 42 0M29 73q21-11 42 0M23 81q27-8 54 0"/>
  </>,
}

export const Piece = memo(function Piece({ type, color }: { type: PieceSymbol, color: Color }) {
  return <svg className={'piece ' + (color === 'w' ? 'white-piece' : 'black-piece')} viewBox="0 0 100 100" aria-hidden="true">
    <g stroke="var(--outline)" fill="var(--face)" strokeWidth="5.1" strokeLinejoin="round" strokeLinecap="round">{shapes[type]}</g>
  </svg>
})

export function Mark() {
  return <svg className="mark" aria-hidden viewBox="12 10 72 76">
    <path d="M66 14l2 7 7 2-7 2-2 7-2-7-7-2 7-2zM26 16l1.5 4.5L32 22l-4.5 1.5L26 28l-1.5-4.5L20 22l4.5-1.5z" fill="#fff1d2"/>
    <path d="M31 68c1-10 14-13 18-22-9 5-12 3-17 8-2 2-4 3-7 1l-5-5 16-22 4-2-2-11 13 9c16 5 24 18 21 44zM27 72h46l4 9H23z" fill="#ffca77"/>
    <path d="M50 30c14 10 5 22-4 32h19c2-13-3-25-15-32" fill="#ec8b58"/>
    <path d="M33 39l9-6-2 6z" fill="#252348"/>
  </svg>
}
