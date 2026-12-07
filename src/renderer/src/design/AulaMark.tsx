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
 return <svg width={size} height={size} className={className} viewBox="0 0 24 24" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}><path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" d="M2 5Q7 4 12 7Q17 4 22 5V19Q17 18 12 21Q7 18 2 19ZM12 7V21"/><path fill="currentColor" d="M16 5L19 4.5V12L17.5 11L16 12.5Z"/></svg>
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
