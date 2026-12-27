import { createContext, memo, useContext } from 'react'
export const PieceSet=createContext(0)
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

// Wide bases, open counters and bold silhouettes remain readable in blitz.
const club={
  p:<>
    <path d="M22 86v-9q14-7 15-24l-4-4v-5q-7-6-5-16a22 22 0 0 1 44 0q2 10-5 16v5l-4 4q1 17 15 24v9Z" transform="translate(6 9) scale(.88 .92)"/>
    <path className="line" d="M36 55h28M30 79h40"/>
  </>,
  r:<>
    <path d="M15 88V76l9-7 3-27-9-9V13h13v13h11V13h16v13h11V13h13v20l-9 9 3 27 9 7v12Z"/>
    <path className="line" d="M25 42h50M22 70h56M20 78h60"/>
  </>,
  n:<>
    <path d="M18 88V74q4-11 21-23l6-14-12 8-7 9-12-2-4-9 14-22 8-3 2-11 10 8q28-1 35 27l-7-3q10 16 6 35l5 4v10Z"/>
    <path className="line" d="M20 74h59M19 81h61M43 24q24 6 20 34M14 47l5-3"/>
    <circle className="detail" cx="30" cy="30" r="3.7"/>
  </>,
  b:<>
    <circle cx="50" cy="13" r="7"/>
    <path d="M14 88V78q19-3 20-16v-6Q16 43 50 18q34 25 16 38v6q1 13 20 16v10Z"/>
    <path className="line" d="M37 55h26M33 63h34M21 79h58M43 41l20-13"/>
  </>,
  q:<>
    <path d="M16 88V78l9-7 4-16-16-32 19 18-3-25 16 25 5-30 5 30 16-25-3 25 19-18-16 32 4 16 9 7v10Z"/>
    <path className="line" d="M28 56q22-7 44 0M26 65q24-7 48 0M23 73q27-7 54 0M19 80h62"/>
    {[[13,23],[29,16],[50,11],[71,16],[87,23]].map(([x,y])=><circle key={x} cx={x} cy={y} r={5}/>)}
  </>,
  k:<>
    <path d="M50 6v26M39 15h22" strokeWidth={8}/>
    <path d="M17 88v-9l10-8-2-14C-1 37 22 18 42 34l8-6 8 6c20-16 43 3 17 23l-2 14 10 8v9Z"/>
    <path className="line" d="M29 56q21-8 42 0M26 66q24-8 48 0M24 74q26-8 52 0M20 81h60M42 35l8 13 8-13"/>
  </>,
}
const lines={
  p:<><path d="M25 86v-7l13-10 3-20a17 17 0 1 1 18 0l3 20 13 10v7Z"/><path className="line" d="M38 52h24M29 77h42"/></>,
  r:<><path d="M20 86v-9l10-10V41l-10-9V15h13v12h11V15h12v12h11V15h13v17L70 41v26l10 10v9Z"/><path className="line" d="M33 42h34M31 68h38M45 51v9"/></>,
  n:<><path d="M19 86V73l25-25 3-13-22 17-11-6 1-9 19-20 1-9 12 9 15 3 15 18-7 2 9 19v27Z"/><path className="line" d="M23 73h53M50 25l11 15-2 13"/><circle className="detail" cx={33} cy={30} r={3.5}/></>,
  b:<><path d="M19 86v-9l17-10 4-11C23 47 32 34 50 16q17 19 17 27 0 9-7 13l4 11 17 10v9Z"/><path className="line" d="M40 57h20M34 69h32M44 43l16-15"/><circle cx={50} cy={12} r={5}/></>,
  q:<><path d="M18 86v-9l13-11-14-42 21 21 12-29 12 29 21-21-14 42 13 11v9Z"/><path className="line" d="M31 59h38M32 68h36M24 77h52"/>{[[17,23],[50,14],[83,23]].map(([x,y])=><circle key={x} cx={x} cy={y} r={6}/>)}</>,
  k:<><path d="M50 6v25M40 15h20" strokeWidth={7}/><path d="M19 86v-9l12-10v-9L17 39l8-11 25 8 25-8 8 11-14 19v9l12 10v9Z"/><path className="line" d="M33 58h34M32 68h36M25 77h50M50 38v11"/></>,
}
export const Piece = memo(function Piece({ type, color,variant }: { type: PieceSymbol, color: Color,variant?:number }) {
  const preferred=useContext(PieceSet)
  const set=variant??preferred
  return <svg className={'piece set-'+set+' ' + (color === 'w' ? 'white-piece' : 'black-piece')} viewBox="0 0 100 100" aria-hidden="true">
    <g stroke="var(--outline)" fill="var(--face)" strokeWidth={[5.1,5.6,4.7][set]} strokeLinejoin="round" strokeLinecap="round">
      {([shapes,club,lines][set]||shapes)[type]}
    </g>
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
