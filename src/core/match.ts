import { Chess, type Color, type Move, type PieceSymbol } from 'chess.js'
import { asScore, bots, colorName, controls, localDate, other, position, resultFor, timeoutFor, toMove, type Outcome } from './chess'
import { cell, read, write } from './storage'

export type GameOptions = { mode: 'bot' | 'local', level: number, side: Color, clock: number }
export type Clocks = Record<Color, number>
type Ply = { lan: string, san: string, before: Clocks, spent: number }
export type Match = GameOptions & {
  id: number
  turns: Ply[]
  clocks: Clocks
  played: number
  thinking: number
  hints: number
  undos: number
  result: Outcome | null
  paused: boolean
  flipped: boolean
}
export type Completed = GameOptions & {
  id: number
  end: number
  moves: string[]
  played: number
  result: Outcome
  hints: number
  undos: number
}
export type Count = { wins: number, draws: number, losses: number }
export type Career = {
  history: Completed[]
  levels: Count[]
  local: number
  bestRun: number
  run: number
  total: number
  daily: Record<string, number>
}
type Snapshot = { match: Match, career: Career }
export const defaultGame: GameOptions = { mode: 'bot', level: 0, side: 'w', clock: 4 }
export function blankStats(): Career {
  return { history: [], levels: bots.map(() => ({ wins: 0, draws: 0, losses: 0 })), local: 0, bestRun: 0, run: 0, total: 0, daily: {} }
}
export function fresh(setup = defaultGame, id = Date.now()): Match {
  const { mode, level, side, clock } = setup
  const base = controls[clock].min * 60000
  return { mode, level, side, clock, id, flipped: side === 'b', turns: [], played: 0,
    thinking: 0, hints: 0, undos: 0, clocks: { w: base, b: base }, paused: false, result: null }
}
export function engineTurn(m: Match, turn: Color) {
  return !m.result && m.mode === 'bot' && turn !== m.side
}
export function recordGame(career: Career, match: Match, now = Date.now()): Career {
  if (!match.result || career.history.some(game => game.id === match.id)) return career
  const { mode, level, side, clock, result, id, turns, hints, undos, played } = match
  const completed = { id, mode, level, side, clock, result, end: now, moves: turns.map(m => m.lan), hints, undos, played }
  const next = { ...career, history: [completed, ...career.history].slice(0, 100) }
  if (mode === 'local') return { ...next, local: career.local + 1 }
  const which = result.winner === null ? 'draws' : result.winner === side ? 'wins' : 'losses'
  const levels = career.levels.map((o, i) => i === level ? { ...o, [which]: o[which] + 1 } : o)
  const run = which === 'wins' ? career.run + 1 : 0
  return { ...next, run, bestRun: Math.max(career.bestRun, run), levels }
}
export function sums(c: Career): Count {
  return c.levels.reduce((sum, score) => ({
    wins: sum.wins + score.wins, draws: sum.draws + score.draws, losses: sum.losses + score.losses,
  }), { wins: 0, draws: 0, losses: 0 })
}
export function pgn(game: Completed) {
  const pos = position(game.moves)
  const player = (c: Color) => game.mode === 'local' ? colorName(c) : c === game.side ? 'Player' : bots[game.level].name
  const t = controls[game.clock]
  pos.setHeader('Event', 'Рокада')
  pos.setHeader('Site', 'Offline')
  pos.setHeader('Date', localDate(new Date(game.end)).replace(/-/g, '.'))
  pos.setHeader('White', player('w'))
  pos.setHeader('Black', player('b'))
  pos.setHeader('Result', asScore(game.result))
  pos.setHeader('TimeControl', t.min ? t.min * 60 + '+' + t.inc : '-')
  return pos.pgn()
}
export function canUndo(m: Match) {
  return !m.result && m.turns.length > (m.mode === 'bot' && m.side === 'b' ? 1 : 0)
}
export function loadSnapshot(): Snapshot {
  const saved = read<Snapshot | null>('play', null)
  if (!saved) return { match: fresh(), career: blankStats() }
  try {
    const m = saved.match
    position(m.turns.map(t => t.lan))
    if (m.turns.length && !m.result) m.paused = true
    if (!m.turns.length) m.paused = false
    return saved
  } catch {
    return { match: fresh(), career: saved.career || blankStats() }
  }
}

export class MatchStore {
  readonly state
  board: Chess
  // Per-ply metadata avoids rebuilding the full verbose move history during a render.
  // Recreate it from legal moves on load so older backups need no extra fields.
  private captures: (PieceSymbol | undefined)[] = []
  private stamp: number
  private lastSave: number
  private now: () => number
  private persist: (state: Snapshot) => void

  constructor(snapshot: Snapshot, persist: (state: Snapshot) => void, now = () => performance.now()) {
    this.state = cell(snapshot)
    this.board = new Chess()
    for (const turn of snapshot.match.turns) this.captures.push(this.board.move(toMove(turn.lan)).captured)
    this.now = now
    this.stamp = this.lastSave = now()
    this.persist = persist
  }
  get game() { return this.state.get().match }
  piecesTaken(through = this.captures.length) {
    const taken: Record<Color, PieceSymbol[]> = { w:[], b:[] }
    for (let i=0; i<Math.min(this.captures.length, through); i++) {
      const piece = this.captures[i]
      if (piece) taken[i%2 === 0 ? 'w':'b'].push(piece)
    }
    return taken
  }
  get running() { return this.game.turns.length > 0 && !this.game.paused && !this.game.result }
  private save(m: Match, career = this.state.get().career) {
    const next = { match: m, career: m.result ? recordGame(career, m) : career }
    this.stamp = this.lastSave = this.now()
    this.persist(next)
    this.state.set(next)
  }
  private elapsed() { return this.running ? Math.max(this.now() - this.stamp, 0) : 0 }
  clocks(): Clocks {
    const m = this.game
    const c = this.board.turn()
    if (!controls[m.clock].min) return m.clocks
    return { ...m.clocks, [c]: Math.max(0, m.clocks[c] - this.elapsed()) }
  }
  // Fold monotonic time only at event boundaries. A paused or killed app owes no time.
  private settle(): Snapshot {
    const { match: m, career } = this.state.get()
    const delta = this.elapsed()
    if (!delta) return { match: m, career }
    const clocks = this.clocks()
    const today = localDate()
    const daily = { ...career.daily, [today]: (career.daily[today] || 0) + delta }
    const timeout = controls[m.clock].min > 0 && clocks[this.board.turn()] <= 0
    const actual = timeout ? Math.min(delta, m.clocks[this.board.turn()]) : delta
    daily[today] -= delta - actual
    return {
      match: { ...m, played: m.played + actual, thinking: m.thinking + actual, clocks,
        result: timeout ? timeoutFor(this.board) : m.result },
      career: { ...career, total: career.total + actual, daily },
    }
  }
  tick() {
    if (!this.running) return
    if (this.now() - this.lastSave >= 5000 || (controls[this.game.clock].min && !this.clocks()[this.board.turn()])) {
      const { match, career } = this.settle()
      this.save(match, career)
    }
  }
  set(patch: Partial<Pick<Match, 'paused' | 'flipped' | 'hints'>>) {
    const { match, career } = this.settle()
    this.save({ ...match, ...patch }, career)
  }
  start(setup: GameOptions) {
    const { match, career } = this.settle()
    this.board = new Chess()
    this.captures = []
    this.save(fresh(setup, Math.max(match.id + 1, Date.now())), recordGame(career, match))
  }
  pause() { if (!this.game.result && !this.game.paused) this.set({ paused: true }) }
  resume() { if (!this.game.result && this.game.paused) this.set({ paused: false }) }
  finish(draw = false) {
    if (this.game.result) return
    const { match: m, career } = this.settle()
    const loser = m.mode === 'bot' ? m.side : this.board.turn()
    const result: Outcome = m.result || (draw && m.mode === 'local'
      ? { winner: null, why: 'По соглашению' }
      : { winner: other(loser), why: 'Сдача' })
    this.save({ ...m, paused: false, result }, career)
  }
  play(lan: string, bot = false, autoFlip = false): Move | null {
    if (this.game.paused || this.game.result || engineTurn(this.game, this.board.turn()) !== bot) return null
    const { match: m, career } = this.settle()
    if (m.result) { this.save(m, career); return null }
    let move: Move
    try { move = this.board.move(toMove(lan)) } catch { return null }
    this.captures.push(move.captured)
    const ply: Ply = { lan: move.lan, san: move.san, before: m.clocks, spent: m.thinking }
    const clocks = { ...m.clocks, [move.color]: m.clocks[move.color] + 1000 * controls[m.clock].inc }
    this.save({ ...m, turns: [...m.turns, ply], clocks, thinking: 0, result: resultFor(this.board),
      flipped: m.mode === 'local' && autoFlip ? this.board.turn() === 'b' : m.flipped }, career)
    return move
  }
  undo(autoFlip = false) {
    if (!canUndo(this.game)) return
    const { match: m, career } = this.settle()
    if (m.result) { this.save(m, career); return }
    const count = m.mode === 'bot' && this.board.turn() === m.side ? 2 : 1
    const before = m.turns[m.turns.length - count].before
    for (let i = 0; i < count; i++) this.board.undo()
    this.captures.length -= count
    this.save({ ...m, turns: m.turns.slice(0, -count), clocks: before, undos: m.undos + 1, thinking: 0,
      flipped: m.mode === 'local' && autoFlip ? this.board.turn() === 'b' : m.flipped }, career)
  }
}
export const session = new MatchStore(loadSnapshot(), s => { write('play', s) })
