import { useSyncExternalStore } from 'react'
import { api } from '@renderer/lib/api'
import { newer } from '@shared/studyRelease'

export const repo = 'toby601/StudyDesk'
export const modes = ['automatic', 'manual', 'off'] as const
type Mode = typeof modes[number]
type State = { mode: Mode; phase: 'idle' | 'busy' | 'downloading' | 'ready' | 'available' | 'failed' | 'current' | 'opened'; version?: string }
const key = 'studydesk.update.mode'
const saved = localStorage.getItem(key)
let state: State = { mode: saved === 'automatic' || saved === 'off' ? saved : 'manual', phase: 'idle' }
const listeners = new Set<() => void>()
function subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn) } }
export function useUpdate() { return useSyncExternalStore(subscribe, () => state) }
function publish(next: State) { state = next; listeners.forEach(fn => fn()) }
let generation = 0
export function changeMode(mode: Mode) {
  if (api.remote) return
  generation++
  localStorage.setItem(key, mode)
  localStorage.removeItem('studydesk.release.repo')
  void api.invoke('app.studyUpdate', { action: 'cancel', version: '' }).catch(() => {})
  publish({ mode, phase: 'idle' })
}
export async function run(action: 'check' | 'download' | 'install' | 'auto') {
  if (api.remote) return
  const { mode, phase, version: previous } = state
  if (mode === 'off' || phase === 'busy' || phase === 'downloading') return
  if (action === 'auto' && (mode !== 'automatic' || phase === 'ready' || phase === 'opened')) return
  const id = ++generation
  publish({ mode, phase: action === 'download' ? 'downloading' : 'busy' })
  try {
    const current = (await api.invoke('app.info')).version
    if (id !== generation) return
    const version = action === 'auto' || action === 'check'
      ? await api.invoke('app.studyRelease', { repo }) : previous
    if (id !== generation || !version) return
    if (!newer(version, current)) return publish({ mode, version, phase: 'current' })
    if (action === 'check' && mode === 'manual') return publish({ mode, version, phase: 'available' })
    const install = action === 'install'
    publish({ mode, version, phase: install ? 'busy' : 'downloading' })
    await api.invoke('app.studyUpdate', { action: install ? 'install' : 'download', version })
    if (id === generation) publish({ mode, version, phase: install ? 'opened' : 'ready' })
  } catch {
    if (id === generation) publish({ mode, phase: 'failed' })
  }
}
