import { parseDraftFile } from '@shared/draftAttachment'
import type { Draft } from './data'

export type SavedDraft = Draft & { reattach?: string[] }
const prefix = 'studydesk.composer.v1:'
export const blankChat = '@new'
export const fileName = (path: string) => path.split(/[\\/]/).pop() || path

// Store only editor data. File grants and absolute paths never cross a restart.
export function createDraftStore(storage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>) {
  const memory = new Map<string, SavedDraft>()
  const listeners = new Set<() => void>()
  const get = (id: string): SavedDraft | undefined => {
    if (memory.has(id)) return memory.get(id)
    try {
      const raw = storage().getItem(prefix + id)
      if (!raw) return
      const v = JSON.parse(raw)
      if (typeof v?.text !== 'string' || !Array.isArray(v.mentions) || !Array.isArray(v.reattach)) return
      const draft: SavedDraft = {
        text: v.text, files: Array.isArray(v.snapshots) ? v.snapshots.filter((token: unknown) => !!parseDraftFile(token)).slice(0, 10) : [],
        mentions: v.mentions.filter((r: any) => typeof r?.title === 'string' && ['course','lesson','exercise','material','event'].includes(r.kind)),
        reattach: v.reattach.filter((n: unknown) => typeof n === 'string').slice(0, 10).map(fileName)
      }
      memory.set(id, draft)
      return draft
    } catch { return }
  }
  const write = (id: string, value?: SavedDraft) => {
    const previous = memory.has(id)
    const present = !!value && !!(value.text || value.files.length || value.mentions.length || value.reattach?.length)
    if (present && value) memory.set(id, value)
    else memory.delete(id)
    if (present !== previous) listeners.forEach(fn => fn())
    try {
      if (present && value) storage().setItem(prefix + id, JSON.stringify({
        text: value.text, mentions: value.mentions,
        snapshots: value.files.filter(path => !!parseDraftFile(path)),
        reattach: [...(value.reattach ?? []), ...value.files.filter(path => !parseDraftFile(path)).map(fileName)]
      }))
      else storage().removeItem(prefix + id)
      return true
    } catch { return false }
  }
  return {
    get, set: write, has: (id: string) => !!get(id), delete: (id: string) => write(id),
    move(from: string, to: string) {
      const draft = get(from)
      if (draft && !get(to) && write(to, draft)) write(from)
    },
    subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn) } }
  }
}
export const drafts = createDraftStore(() => window.localStorage)
