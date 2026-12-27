import { lazy, Suspense, useContext, useEffect, useState } from 'react'
import { asset, pages } from '../core/assets'
import { Offline } from './Offline'
import { windows } from '../desktop/win'
import { Skin, palettes } from '../core/themes'
import { automatic } from '../core/autoProfile'
import { Appearance, AppearanceChip } from './Appearance'
import { Archive, Palette, Bot, Check, ChevronRight, Clock3, Dices, Play, Swords, Users, X } from 'lucide-react'
import { bots, controls } from '../core/chess'
import { type GameOptions, type Match } from '../core/match'
import { configure, options, themes } from '../core/storage'
import { Avatar, Bars, IconButton, Sheet, Toggle } from '../ui/Common'
import { Piece } from '../ui/Piece'

export function Setup({ match, close, start }: { match: Match, close: () => void, start: (gametype: GameOptions) => void }) {
  const [mode, setMode] = useState(match.mode)
  const [side, setSide] = useState<'w'|'b'|'any'>(match.side)
  const [level, setLevel] = useState(match.level)
  const [clock, setClock] = useState(match.clock)
  const [confirm, setConfirm] = useState(false)
  const settings = options.use()
  function begin() {
    start({ mode, level, clock, side: side === 'any' ? Math.random() > .5 ? 'b' : 'w' : side })
  }
  if (confirm) return <Sheet title="Начать заново?" close={() => setConfirm(false)}>
    <p>Текущая партия останется без результата. Сыгранное время сохранится, но продолжить эту партию уже не получится.</p>
    <div className="button-pair"><button className="soft-btn" onClick={close}>Вернуться</button><button className="primary" onClick={begin}>Начать</button></div>
  </Sheet>
  return <Sheet title="Новая игра" className="setup" close={close}>
    <div className="segments">
      <button aria-pressed={mode === 'bot'} onClick={() => setMode('bot')}><Bot/>С ботом</button>
      <button aria-pressed={mode === 'local'} onClick={() => setMode('local')}><Users/>Вдвоём</button>
    </div>
    {mode === 'bot' ? <>
      <div className="section-title"><h3>Соперник</h3><span><Bars level={level}/> {level + 1} / 6</span></div>
      <div className="avatars">{bots.map((b, i) => <button key={b.name} aria-label={b.name + ', ' + b.level} aria-pressed={level === i}
        onClick={() => setLevel(i)}><Avatar id={i}/></button>)}</div>
      <div className="bot-bio"><b>{bots[level].name} <span>· {bots[level].level}</span></b><small>{bots[level].bio}</small></div>
    </> : <div className="bot-bio"><b>Одно устройство на двоих</b><Toggle label="Поворачивать после хода" value={settings.rotate} change={() => configure({rotate:!settings.rotate})}/></div>}
    <div className="section-title"><h3>{mode === 'bot' ? 'Ваш цвет' : 'Цвет снизу'}</h3></div>
    <div className="choices colors">{(['w','any','b'] as const).map((s,i) =>
      <button key={s} onClick={() => setSide(s)} aria-pressed={side === s}>
        {s === 'any' ? <Dices size={21}/> : <Piece type="k" color={s}/>}
        {['Белые','Случайно','Чёрные'][i]}</button>)}</div>
    <div className="section-title"><h3>Время на партию</h3><Clock3 size={17}/></div>
    <div className="choices times">{controls.map((t,i) => <button onClick={() => setClock(i)} key={t.label} aria-pressed={clock === i}>
      {i ? t.label : <span aria-label="Без часов" className="infinity">∞</span>}</button>)}</div>
    <small className="clock-note">{!clock ? 'Играйте без ограничения времени.' : controls[clock].inc ?
      controls[clock].min + ' мин каждому, +' + controls[clock].inc + ' с за ход.' : 'Каждому игроку по ' + controls[clock].min + ' мин. Без добавления.'}</small>
    <button className="primary full" onClick={() => match.turns.length && !match.result ? setConfirm(true) : begin()}><Swords/>Начать игру</button>
  </Sheet>
}

const Backup=lazy(()=>import('./Backup'))

export function Preferences({ close }: {close: () => void}) {
  const prefs = options.use()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(prefs.name === 'Вы' ? '' : prefs.name)
  const [portrait, setPortrait] = useState(prefs.portrait)
  const [credits, setCredits] = useState<string>()
  const [backup,setBackup]=useState(false)
  const [design,setDesign]=useState(false)
  const profile=automatic.use()
  const palette=palettes[useContext(Skin)]
  const selected=prefs.linkedBoard?palette.board:prefs.theme
  useEffect(()=>{
    function back(event:Event){
      if(backup)setBackup(false)
      else if(design)setDesign(false)
      else if(credits)setCredits(undefined)
      else if(editing)setEditing(false)
      else return
      event.preventDefault()
    }
    window.addEventListener('settings-back',back)
    return ()=>window.removeEventListener('settings-back',back)
  },[backup,design,credits,editing])
  if(design)return <Appearance close={()=>setDesign(false)}/>
  if(backup)return <Suspense fallback={<Sheet title="Резервная копия" close={close}><p>Подготовка…</p></Sheet>}>
    <Backup close={()=>setBackup(false)}/>
  </Suspense>
  if (credits) return <Sheet title="Лицензии" close={() => setCredits(undefined)}>
    <p>Исходный код и сборка</p><pre className="wrap">https://github.com/fs7809555-boop/rokada-chess</pre>
    <p>Задачи и справочник дебютов · Lichess, CC0</p>
    <pre className="wrap">https://database.lichess.org/#puzzles{'\n'}https://github.com/lichess-org/chess-openings</pre>
    <p>Движок Stockfish.js 19 Lite</p><pre className="wrap">https://github.com/nmrugg/stockfish.js/tree/v19.0.2</pre>
    <pre className="wrap">{credits}</pre>
  </Sheet>
  if (editing) return <Sheet title="Профиль" close={() => setEditing(false)}>
    <label className="field">Имя игрока<input value={name} onChange={e => setName(e.target.value)} maxLength={16} placeholder="Вы"/></label>
    <div className="avatars profile">{Array.from({ length: 8 }, (_, id) => <button key={id} aria-label={'Аватар ' + (id+1)}
      onClick={() => setPortrait(id)} aria-pressed={portrait === id}><Avatar id={id}/></button>)}</div>
    <button className="primary full" onClick={() => { configure({ name:name.trim() || 'Вы', portrait }); setEditing(false) }}><Check/>Сохранить</button>
  </Sheet>
  return <Sheet title="Настройки" close={close}>
    <button className="profile-link" onClick={() => setEditing(true)}><Avatar id={prefs.portrait}/><span className="grow">
      <b>{prefs.name}</b><small>Изменить профиль</small></span><ChevronRight size={18}/></button>
    <div className="settings-links">
      <button className="profile-link" aria-label="Оформление" onClick={()=>setDesign(true)}>
        <Palette size={20} className="gold"/><b className="grow">Оформление</b><AppearanceChip/><ChevronRight size={17}/>
      </button>
      <button className="profile-link" aria-label="Резервная копия" onClick={()=>setBackup(true)}>
        <Archive size={20} className="gold"/><b className="grow">Резервная копия</b>
        {profile.enabled&&<em className={profile.error?'file-alert':'auto-on'}>{profile.error?'Проверить':'Авто'}</em>}
        <ChevronRight size={17}/>
      </button>
    </div>
    {pages&&<Offline/>}
    <div className="section-title"><h3>Цвет доски</h3>
      <button className="match-skin" aria-pressed={prefs.linkedBoard} onClick={()=>{
        configure({linkedBoard:!prefs.linkedBoard,theme:selected})
      }}>{prefs.linkedBoard&&<Check size={14}/>}В тон теме</button>
    </div>
    <div className="palettes">{themes.map((name,i) => <button key={name}
      aria-pressed={selected === i} className={'theme-' + i} onClick={() => configure({theme:i,linkedBoard:false})}><i/>{name}</button>)}</div>
    <div className="section-title"><h3>Темп бота</h3></div>
    <div className="segments bot-pace">{['Быстро','Обычно','Не спеша'].map((name,i)=>
      <button key={i} aria-pressed={i===prefs.pace} onClick={()=>configure({pace:i})}>{name}</button>)}</div>
    <small className="pace-note">При 10 минутах на партию бот обычно отвечает за {['0,6–1,1','1,3–2,3','2–3,7'][prefs.pace]} с. В цейтноте он ускоряется.</small>
    <div className="settings-list">
      <Toggle label="Звук ходов" value={prefs.sound} change={() => configure({ sound:!prefs.sound })}/>
      {window.RokadaNative && <Toggle label="Виброотклик" value={prefs.haptic} change={() => configure({haptic:!prefs.haptic})}/>}
      <Toggle label="Показывать доступные ходы" value={prefs.targets} change={() => configure({ targets:!prefs.targets })}/>
      <Toggle label="Выделять последний ход" value={prefs.highlight} change={()=>configure({highlight:!prefs.highlight})}/>
      <Toggle label="Координаты доски" value={prefs.coords} change={() => configure({ coords:!prefs.coords })}/>
      <Toggle label="Анимация фигур" value={prefs.animate&&!prefs.quiet} note={prefs.quiet?'Движение отключено в оформлении':undefined}
        change={()=>configure({animate:prefs.quiet||!prefs.animate,quiet:false})}/>
      {(window.RokadaNative||windows)&&<Toggle label="Не гасить экран" note="Во время партии и в школе" value={prefs.awake} change={()=>configure({awake:!prefs.awake})}/>}
      <Toggle label="Автоповорот вдвоём" value={prefs.rotate} change={() => configure({ rotate:!prefs.rotate })}/>
    </div>
    <button className="licenses" onClick={() => void fetch(asset('licenses/third-party.txt')).then(r=>r.text()).then(setCredits).catch(() => setCredits('Лицензии доступны в исходном коде.'))}>
      Рокада {__VERSION__} · Stockfish 19 · Лицензии <ChevronRight size={14}/></button>
  </Sheet>
}

export function PauseOverlay({ onResume, onEnd, isLocal, started, newGame }: {
  onResume: () => void, onEnd: (draw:boolean) => void, isLocal: boolean, started:boolean, newGame: () => void
}) {
  const [confirm, setConfirm] = useState<'resign' | 'draw' | null>(null)
  return <div className="board-overlay">
    {confirm ? <>
      <h2>{confirm === 'resign' ? 'Сдаться?' : 'Согласны на ничью?'}</h2>
      <p>{confirm === 'resign' ? isLocal ? 'Проиграет сторона, чей сейчас ход.' : 'Победа достанется сопернику.' : 'Убедитесь, что оба игрока согласны.'}</p>
      <div className="button-pair"><button className="soft-btn" onClick={() => setConfirm(null)}>Отмена</button>
        <button className="primary" onClick={() => onEnd(confirm === 'draw')}>Да</button></div>
    </> : <>
      <h2>Пауза</h2>
      <button className="primary" onClick={onResume}><Play size={19} fill="currentColor"/>Продолжить</button>
      <button className="soft-btn" onClick={newGame}><Swords/>Новая игра</button>
      {started && <div className="pause-foot">{isLocal && <button onClick={() => setConfirm('draw')}>Ничья</button>}
        <button onClick={() => setConfirm('resign')}>Сдаться</button></div>}
    </>}
  </div>
}
export function Notice({ text, close }: { text:string, close: () => void }) {
  return <div className="notice" role="status">{text}<IconButton label="Скрыть" onClick={close}><X size={17}/></IconButton></div>
}
