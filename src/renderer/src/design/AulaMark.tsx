import { useEffect, useRef, useState } from 'react'
export type MarkState = 'idle' | 'thinking' | 'working' | 'done' | 'waiting' | 'paused' | 'offline'

interface MarkProps {
  size?: number
  state?: MarkState
  className?: string
  hover?: boolean
  label?: string
  draw?: boolean
  alive?: boolean
  boil?: boolean
}

export function AulaMark({size=24,className,label}:MarkProps) {
 return <svg width={size} height={size} className={className} viewBox="0 0 24 24" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}><path fill="none" stroke="currentColor" strokeWidth="2" d="M4 3h16v18H4zM8 8h8M8 12h8M8 16h5"/></svg>
}
export function useMarkPhase(busy: boolean, { thinking = false, rest = 'idle', doneMs = 1300 }: { thinking?: boolean; rest?: MarkState; doneMs?: number } = {}): MarkState {
  const [done, setDone] = useState(false)
  const was = useRef(busy)
  useEffect(() => {
    if (was.current && !busy) {
      setDone(true)
      const id = setTimeout(() => setDone(false), doneMs)
      was.current = busy
      return () => clearTimeout(id)
    }
    was.current = busy
    if (busy) setDone(false)
    return undefined
  }, [busy, doneMs])
  if (busy) return thinking ? 'thinking' : 'working'
  return done ? 'done' : rest
}
