import type { TutorTranscript } from '@shared/ipc/courses'

const normalized = (value: string) => value.normalize('NFKC').replace(/\s+/gu, ' ').trim()
type Hit = { before: string; match: string; after: string }

export function searchTranscripts(threads: TutorTranscript[], query: string) {
  const term = normalized(query)
  const results: { thread: TutorTranscript; hit?: Hit }[] = []
  const pattern = new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu')
  for (const thread of threads) {
    if (!term || pattern.test(normalized(thread.title))) {
      results.push({thread})
      continue
    }
    for (const message of thread.messages) {
      const fields = [message.text, message.followUpExcerpt, ...message.citations.map(c =>
        c.title + (c.page ? ' · p. ' + c.page : ''))]
      let hit: Hit | undefined
      for (const field of fields) {
        if (!field) continue
        const text = normalized(field)
        const found = pattern.exec(text)
        if (!found) continue
        const left = Array.from(text.slice(0, found.index))
        const right = Array.from(text.slice(found.index + found[0].length))
        hit = {
          before: (left.length > 32 ? '…' : '') + left.slice(-32).join(''),
          match: found[0],
          after: right.slice(0, 55).join('') + (right.length > 55 ? '…' : '')
        }
        break
      }
      if (hit) {
        results.push({thread, hit})
        break
      }
    }
  }
  return results
}
