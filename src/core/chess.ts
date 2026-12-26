import { Chess, DEFAULT_POSITION, type Color, type Move, type PieceSymbol, type Square } from 'chess.js'

export const bots = [
  { name: 'Рыжик', level: 'Новичок', bio: 'Любит атаки и часто зевает фигуры.', depth: 2, skill: 0, think: 160, slip: .62 },
  { name: 'Филин', level: 'Ученик', bio: 'Бережёт фигуры, но упускает комбинации.', depth: 4, skill: 0, think: 200, slip: .31 },
  { name: 'Бруно', level: 'Любитель', bio: 'Забирает материал и видит простые ловушки.', depth: 6, skill: 2, think: 320, slip: .10 },
  { name: 'Норд', level: 'Стратег', bio: 'Считает варианты и наказывает за зевки.', depth: 9, skill: 6, think: 440, slip: .02 },
  { name: 'Ворон', level: 'Эксперт', bio: 'Опасен в тактике и точен в защите.', depth: 13, skill: 12, think: 770, slip: 0 },
  { name: 'Драко', level: 'Мастер', bio: 'Играет в полную силу в пределах времени.', depth: 20, skill: 20, think: 1450, slip: 0 },
] as const
export const controls = [
  { min: 0, inc: 0, label: 'Без часов' }, { min: 1, inc: 0, label: '1 мин' },
  { min: 3, inc: 2, label: '3 + 2' }, { min: 5, inc: 0, label: '5 мин' },
  { min: 10, inc: 0, label: '10 мин' }, { min: 15, inc: 10, label: '15 + 10' },
  { min: 30, inc: 0, label: '30 мин' }, { min: 60, inc: 0, label: '60 мин' },
] as const

export const names: Record<PieceSymbol, string> = {
  p: 'Пешка', n: 'Конь', b: 'Слон', r: 'Ладья', q: 'Ферзь', k: 'Король',
}
export const price: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }
export const colorName = (side: Color) => side === 'w' ? 'Белые' : 'Чёрные'
export const other = (side: Color): Color => side === 'w' ? 'b' : 'w'
export const initial = DEFAULT_POSITION
export const pad2 = (n: number) => String(n).padStart(2, '0')
export const minutes = (n: number) => pad2(Math.floor(n / 60)) + ':' + pad2(n % 60)
export function duration(ms: number, exact = false) {
  const sec = Math.floor(ms / 1000)
  if (sec < 60) return sec + ' с'
  if (sec < 3600 && exact) return minutes(sec)
  return (sec >= 3600 ? Math.floor(sec / 3600) + ' ч ' : '') + Math.floor(sec / 60) % 60 + ' мин'
}
export function localDate(date = new Date()) {
  return [date.getFullYear(), pad2(date.getMonth() + 1), pad2(date.getDate())].join('-')
}
export function formatDate(ts: number) {
  const date = new Date(ts)
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) + ' · ' + pad2(date.getHours()) + ':' + pad2(date.getMinutes())
}
export function toMove(lan: string) {
  return { from: lan.slice(0, 2) as Square, to: lan.slice(2, 4) as Square, promotion: lan[4] }
}
export function position(moves: string[], start = initial) {
  const chess = new Chess(start)
  for (const lan of moves) chess.move(toMove(lan))
  return chess
}
export function sanList(fen: string, moves: string[]) {
  const chess = new Chess(fen)
  const sans: string[] = []
  for (const uci of moves) {
    try { sans.push(chess.move(toMove(uci)).san) } catch { break }
  }
  return sans
}
export function moveTitle(move: Move) {
  if (move.isKingsideCastle()) return 'Короткая рокировка'
  if (move.isQueensideCastle()) return 'Длинная рокировка'
  return names[move.piece] + ' ' + move.from + (move.captured ? ' × ' : ' → ') + move.to + (move.promotion ? ' = ' + names[move.promotion] : '')
}
export function material(chess: Chess, side: Color) {
  return chess.board().flat().reduce((n, p) => n + (p && p.color === side ? price[p.type] : 0), 0)
}
export type Outcome = {
  winner: Color | null
  why: 'Мат' | 'Пат' | 'Сдача' | 'Время вышло' | 'Нет материала для мата' | 'Троекратное повторение' | 'Правило 50 ходов' | 'По соглашению'
}
export function resultFor(chess: Chess): Outcome | null {
  if (chess.isCheckmate()) return { winner: other(chess.turn()), why: 'Мат' }
  if (chess.isStalemate()) return { winner: null, why: 'Пат' }
  if (chess.isInsufficientMaterial()) return { winner: null, why: 'Нет материала для мата' }
  if (chess.isThreefoldRepetition()) return { winner: null, why: 'Троекратное повторение' }
  if (chess.isDrawByFiftyMoves()) return { winner: null, why: 'Правило 50 ходов' }
  return null
}
// A flag fall is a draw when no legal series of moves can give mate.
export function timeoutFor(chess: Chess): Outcome {
  const winner = other(chess.turn())
  const pieces = chess.board().flat().filter(p => p?.color === winner && p.type !== 'k')
  const noMate = !pieces.length || chess.isInsufficientMaterial() ||
    (pieces.length === 1 && pieces[0]?.type === 'n' && chess.board().flat().every(p =>
      !p || p.color === winner || p.type === 'k' || p.type === 'q'))
  return noMate ? { winner: null, why: 'Нет материала для мата' } : { winner, why: 'Время вышло' }
}

export function asScore(result: Outcome) {
  return result.winner === null ? '1/2-1/2' : result.winner === 'w' ? '1-0' : '0-1'
}
export const scoreText = (r: Outcome) => r.winner === null ? '½ : ½' : r.winner === 'w' ? '1 : 0' : '0 : 1'
export const coordinate = (i: number, flip: boolean) => {
  const index = flip ? 63 - i : i
  return (String.fromCharCode(97 + index % 8) + (8 - Math.floor(index / 8))) as Square
}
export function indexOf(sq: string, flip: boolean) {
  const index = (8 - Number(sq[1])) * 8 + sq.charCodeAt(0) - 97
  return flip ? 63 - index : index
}
