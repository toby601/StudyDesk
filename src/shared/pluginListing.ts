export interface PluginListing {
  id: string
  version: string
  command: string
  description: string
  permissions: string[]
  events: string[]
  url: string
  sha256: string
  author?: string
  history?: { version: string; notes: string }[]
}

export function hasUpdate(candidate: string, current: string) {
  if (!current) return true // Legacy JSON packages have no version.
  const before = current.split('.').map(Number)
  const after = candidate.split('.').map(Number)
  const i = after.findIndex((v, index) => v !== before[index])
  return i >= 0 && after[i] > before[i]
}

type Access = Pick<PluginListing, 'permissions' | 'events'>
export function accessChanges(next: Access, previous?: Access) {
  const requested = [...next.permissions, ...next.events]
  const old = previous ? [...previous.permissions, ...previous.events] : []
  return { requested, added: requested.filter(k => !old.includes(k)), removed: old.filter(k => !requested.includes(k)) }
}
