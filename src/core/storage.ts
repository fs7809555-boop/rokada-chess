import { useSyncExternalStore } from 'react'

export const storageKey = 'rokada.'
let unavailable = false
const watchers = new Set<() => void>()
function warn() {
  if (!unavailable) {
    unavailable = true
    watchers.forEach(f => f())
  }
}
export function useStorageWarning() {
  return useSyncExternalStore(fn => {
    watchers.add(fn)
    return () => { watchers.delete(fn) }
  }, () => unavailable)
}
export function read<T>(key: string, fallback: T): T {
  try {
    const json = localStorage.getItem(storageKey + key)
    return json ? JSON.parse(json) ?? fallback : fallback
  } catch {
    warn()
    return fallback
  }
}
export function write(key: string, data: unknown): boolean {
  try {
    localStorage.setItem(storageKey + key, JSON.stringify(data))
    return true
  } catch {
    warn()
    return false
  }
}
export function cell<T>(initial: T) {
  let value = initial
  const listeners = new Set<() => void>()
  const get = () => value
  const subscribe = (fn: () => void) => {
    listeners.add(fn)
    return () => { listeners.delete(fn) }
  }
  return {
    get,
    set: (next: T) => { value = next; listeners.forEach(fn => fn()) },
    use: () => useSyncExternalStore(subscribe, get),
  }
}
export const themes = ['Закат', 'Лес', 'Сумерки', 'Океан']
export const defaults = {
  pace: 1, theme: 0, sound: true, haptic: true, coords: true, targets: true, animate: true,
  name: 'Вы', portrait: 6, rotate: false,
}
export type Settings = typeof defaults
export const options = cell<Settings>({ ...defaults, ...read('options', {}) })
export function configure(patch: Partial<Settings>) {
  options.set({ ...options.get(), ...patch })
  write('options', options.get())
}
