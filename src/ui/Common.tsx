import { useEffect, useRef, type ReactNode, type ButtonHTMLAttributes } from 'react'
import { ArrowLeft, ChevronRight, X } from 'lucide-react'
import { bots } from '../core/chess'

export function Avatar({ id, size = 44 }: { id: number, size?: number }) {
  return <span aria-hidden className="avatar" style={{ width:size, height:size,
    backgroundPosition: ((id % 4) * 100 / 3) + '% ' + (id < 4 ? 0 : 100) + '%' }} />
}
export function IconButton({ label, className = '', children, ...rest }: { label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button aria-label={label} title={label} className={'icon-btn ' + className} {...rest}>{children}</button>
}
export function Sheet({ title, children, close, className = '' }: {title: string, children: ReactNode, close: () => void, className?: string}) {
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null
    panel.current?.focus({ preventScroll:true })
    return () => prev?.focus?.({preventScroll:true})
  }, [])
  return <div className="scrim" onClick={e => { if(e.target === e.currentTarget) close() }}>
    <div className={'sheet ' + className} role="dialog" aria-modal aria-label={title} ref={panel} tabIndex={-1}
      onKeyDown={e => {
        if (e.key !== 'Tab') return
        const els = panel.current!.querySelectorAll<HTMLElement>('button:not(:disabled), input, textarea, a[href]')
        if (!els.length) return
        if (e.shiftKey && (document.activeElement === els[0] || document.activeElement === panel.current)) {
          e.preventDefault(); els[els.length - 1].focus()
        } else if (!e.shiftKey && document.activeElement === els[els.length - 1]) {
          e.preventDefault(); els[0].focus()
        }
      }}>
      <div className="sheet-head"><h2>{title}</h2><IconButton label="Закрыть" onClick={close}><X size={21}/></IconButton></div>
      {children}
    </div>
  </div>
}
export function Toggle({ label, value, change, note }: {label: string, value: boolean, change: () => void, note?: string}) {
  return <button type="button" className="setting" role="switch" aria-checked={value} onClick={change}>
    <span>{label}{note && <small>{note}</small>}</span><span className="toggle"><i/></span></button>
}
export function Bars({ level }: {level: number}) {
  return <span className="bars" aria-label={'Уровень ' + (level + 1) + ' из ' + bots.length}>
    {bots.map((b,i) => <i key={b.name} style={{height: 5 + i * 1.4}} className={i<=level?'on':''}/>)}
  </span>
}
export function PageHeader({ title, back, end }: { title: string, back?: () => void, end?: ReactNode }) {
  return <header className="page-title">{back && <IconButton label="Назад" onClick={back}><ArrowLeft/></IconButton>}
    <h1>{title}</h1>{end}</header>
}
export function Row({ icon, title, note, onClick, right }: { icon?: ReactNode, title: string, note?: string, onClick: () => void, right?: ReactNode }) {
  return <button className="row" onClick={onClick}>{icon}
    <span className="grow"><b>{title}</b>{note && <small>{note}</small>}</span>
    {right ?? <ChevronRight className="muted" size={18}/>}</button>
}
