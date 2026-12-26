import { Chess, type Move } from 'chess.js'
import { bots, initial, price } from './chess'

export type Line = { moves: string[], cp: number, mate?: number, depth: number }
export type Search = {
  fen: string
  // Replaying the whole game lets Stockfish foresee repetitions.
  history?: string[]
  bot?: number
  time?: number
  depth?: number
  variations?: number
  signal?: AbortSignal
}
export type Analysis = { best: string, lines: Line[], engine: 'Stockfish' | 'Резерв' }

export function simpleChoice(fen: string, skill = 0, rand = Math.random) {
  const pos = new Chess(fen)
  const moves = pos.moves({ verbose: true })
  const value = (m: Move) => {
    const p = new Chess(m.after)
    const capture = m.captured ? price[m.captured] : 0
    const promote = m.promotion ? price[m.promotion] : 0
    const attacked = p.isAttacked(m.to, p.turn())
    const risk = attacked ? price[m.piece] * (skill > 0 ? .9 : .17) : 0
    const center = /[c-f][3-6]/.test(m.to) ? .65 : 0
    const safety = m.isKingsideCastle() || m.isQueensideCastle() ? 1.5 : 0
    const develop = /[nb]/.test(m.piece) && /[18]/.test(m.from) ? .5 : 0
    const check = m.san.includes('#') ? 100 : p.isCheck() ? .5 : 0
    return capture + promote + center + safety + develop + check - risk + rand() * (skill === 0 ? 6 : skill === 1 ? 3 : .85)
  }
  return moves.map(m => ({ lan: m.lan, score: value(m) })).sort((a,b) => b.score - a.score)[0]?.lan || ''
}

export function parseInfo(msg: string): Line | null {
  const depth = msg.match(/\bdepth (\d+)/)
  const moves = msg.match(/\bpv ((?:[a-h][1-8][a-h][1-8][qrbn]?\s*)+)/)
  const score = msg.match(/\bscore (cp|mate) (-?\d+)/)
  if (!depth || !moves || !score) return null
  const n = Number(score[2])
  const mate = score[1] === 'mate' ? n : undefined
  return {
    moves: moves[1].trim().split(/\s+/), depth: Number(depth[1]),
    cp: mate === undefined ? n : Math.sign(mate) * (100000 - Math.abs(mate)),
    mate,
  }
}

function fallback(fen: string, level: number): Analysis {
  return { best: simpleChoice(fen, level), lines: [], engine: 'Резерв' }
}

// Keep one worker per request. A cancelled search cannot supply a move to a new board.
export function search({ fen, history, bot, time, depth, variations = 1, signal }: Search): Promise<Analysis> {
  const opponent = bots[bot ?? 5]
  const ms = time ?? (bot === undefined ? 850 : opponent.think)
  const maxDepth = depth ?? (bot === undefined ? 16 : opponent.depth)
  return new Promise((resolve, reject) => {
    let worker: Worker | undefined
    let done = false
    const lines: Line[] = []
    const timeout = setTimeout(fail, ms + 4800)
    function dispose() {
      done = true
      clearTimeout(timeout)
      signal?.removeEventListener('abort', abort)
      worker?.terminate()
    }
    function abort() {
      if (done) return
      dispose()
      reject(new DOMException('Поиск отменён', 'AbortError'))
    }
    function fail() {
      if (done) return
      dispose()
      resolve(fallback(fen, bot ?? 5))
    }
    if (signal?.aborted) return abort()
    signal?.addEventListener('abort', abort)
    try { worker = new Worker('/engine/stockfish-19-lite-single.js') }
    catch { return fail() }
    const send = (text: string) => worker?.postMessage(text)
    worker.onerror = fail
    worker.onmessage = event => {
      if (done || typeof event.data !== 'string') return
      const msg = event.data as string
      if (msg === 'uciok') {
        send('setoption name Hash value 12')
        send('setoption name Skill Level value ' + opponent.skill)
        send('setoption name MultiPV value ' + variations)
        send('ucinewgame')
        send('isready')
      } else if (msg === 'readyok') {
        send(history && history.length
          ? 'position startpos moves ' + history.join(' ')
          : fen === initial ? 'position startpos' : 'position fen ' + fen)
        send('go depth ' + maxDepth + ' movetime ' + ms)
      } else if (msg.startsWith('info depth ')) {
        const pv = parseInfo(msg)
        if (pv) lines[Number(msg.match(/multipv (\d+)/)?.[1] || 1) - 1] = pv
      } else if (msg.startsWith('bestmove ')) {
        const best = msg.split(' ')[1]
        if (!new Chess(fen).moves({ verbose: true }).some(m => m.lan === best)) return fail()
        dispose()
        resolve({ best, lines: lines.filter(Boolean), engine: 'Stockfish' })
      }
    }
    send('uci')
  })
}

export async function chooseBotMove(fen: string, history: string[], bot: number, signal: AbortSignal) {
  const opponent = bots[bot]
  // Weaker opponents sometimes use a one-ply heuristic with deliberate noise.
  if (Math.random() < opponent.slip) return simpleChoice(fen, bot)
  return (await search({ fen, history, bot, signal })).best
}
