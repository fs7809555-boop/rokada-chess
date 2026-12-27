import { startEngine } from './stockfish'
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
  maxWait?: number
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
export function search({ fen, history, bot, time, depth, variations = 1, maxWait, signal }: Search): Promise<Analysis> {
  const opponent = bots[bot ?? 5]
  const ms = time ?? (bot === undefined ? 850 : opponent.think)
  const maxDepth = depth ?? (bot === undefined ? 16 : opponent.depth)
  return new Promise((resolve, reject) => {
    let worker: Worker | undefined
    let done = false
    const lines: Line[] = []
    const timeout = setTimeout(fail, Math.min(ms + 4800, maxWait ?? Infinity))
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
    const send = (text: string) => worker?.postMessage(text)
    const receive = (event:MessageEvent) => {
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
    startEngine(instance=>{
      worker=instance
      worker.onerror=fail
      worker.onmessage=receive
      send('uci')
    },fail,()=>done)
  })
}

export type BotClock = { minutes:number, left:number, spent?:number, pace:number }
export function replyTime(clock:BotClock, bot:number, ply:number, replies:number, check:boolean, rand=Math.random) {
  const mins=clock.minutes
  const factor=!mins?1:mins<=1 ? .37:mins<=3 ? .63:mins<=5 ? .8:mins<=10?1:1.13
  const pace=[.48,1,1.58][clock.pace] || 1
  const base=(1290+bot*38+rand()*890)
  const position=replies===1 ? .64:check?1.13:ply===0 ? .85:ply<5 ? .96:replies>38?1.12:1
  // The target includes engine work and time already used before a pause.
  const goal=Math.max(180,base*pace*factor*position-(clock.spent||0))
  const emergency=mins ? Math.max(0,clock.left*.08) : Infinity
  return Math.round(Math.min(goal,emergency))
}
export function delayReply(ms:number,signal:AbortSignal){
  return new Promise<void>((resolve,reject)=>{
    const cancel=()=>{
      clearTimeout(timer)
      reject(new DOMException('Партия приостановлена','AbortError'))
    }
    const timer=setTimeout(()=>{signal.removeEventListener('abort',cancel); resolve()},ms)
    if(signal.aborted)cancel()
    else signal.addEventListener('abort',cancel,{once:true})
  })
}
export async function chooseBotMove(fen:string,history:string[],bot:number,signal:AbortSignal,
  clock:BotClock={minutes:0,left:0,pace:1}) {
  if(signal.aborted)throw new DOMException('Партия приостановлена','AbortError')
  const board=new Chess(fen)
  const legal=board.moves({verbose:true})
  if(!legal.length)return ''
  const wait=replyTime(clock,bot,history.length || board.moveNumber()*2-2,legal.length,board.isCheck())
  const delay=delayReply(wait,signal)
  const opponent=bots[bot]
  const maxWait=clock.minutes?Math.max(0,Math.floor(clock.left*.16)):undefined
  const ms=Math.min(opponent.think,maxWait===undefined ? Infinity : Math.max(20,Math.floor(maxWait*.55)),
    clock.minutes===1?490:clock.minutes===3?890:Infinity)
  const calculate=async()=>{
    if(legal.length===1)return legal[0].lan
    if(clock.minutes && clock.left<350)return legal[0].lan
    if((clock.minutes && clock.left<1700)|| Math.random()<opponent.slip)return simpleChoice(fen,bot)
    return (await search({ fen, history, bot, signal, time:ms, maxWait })).best
  }
  const [best]=await Promise.all([calculate(),delay])
  return best
}
