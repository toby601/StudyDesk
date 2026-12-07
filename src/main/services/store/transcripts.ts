import { lstatSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { extractCitations } from '@engine/assistant/citations'
import { isJSONObject } from '@engine/base/json'
import type { TutorTranscript } from '@shared/ipc/courses'
import { readJSONFile } from './jsonFile'

export const TRANSCRIPT_FILE = 'tutor-transcripts.json'

// Keep restored transcripts readable without carrying runtime chat metadata.
function transcript(raw: unknown): TutorTranscript {
  if (!isJSONObject(raw) || typeof raw.id !== 'string' || typeof raw.title !== 'string' || !Array.isArray(raw.messages)) {
    throw new Error('Invalid tutor transcript')
  }
  const messages: TutorTranscript['messages'] = []
  for (const m of raw.messages) {
    if (!isJSONObject(m) || typeof m.text !== 'string') {
      throw new Error('Invalid tutor message')
    }
    const role = m.role === 'student' ? 'user' : m.role === 'tutor' ? 'assistant' : m.role
    if (role !== 'user' && role !== 'assistant') throw new Error('Invalid tutor role')
    const citations: TutorTranscript['messages'][number]['citations'] = extractCitations(m.text)
    for (const c of Array.isArray(m.citations) ? m.citations : []) {
      if (!isJSONObject(c) || typeof c.title !== 'string' || (c.page !== undefined && (typeof c.page !== 'number' || !Number.isInteger(c.page) || c.page < 1))) continue
      const existing = citations.find(x => x.title === c.title && x.page === c.page)
      const reference = existing ?? { title: c.title, ...(typeof c.page === 'number' ? {page:c.page} : {}) }
      if (typeof c.sourceID === 'string' && (!c.courseID || c.courseID === raw.courseID)) reference.sourceID = c.sourceID
      if (!existing) citations.push(reference)
    }
    for (const title of Array.isArray(m.sources) ? m.sources : []) {
      if (typeof title === 'string' && !citations.some(c => c.title === title)) citations.push({title})
    }
    const selection = isJSONObject(m.context) && m.context.screen === 'transcript'
      ? m.context.selection : m.followUpExcerpt
    const followUpExcerpt = role === 'user' && typeof selection === 'string'
      ? Array.from(selection).slice(0, 800).join('') : ''
    messages.push({role, text:m.text, citations, ...(followUpExcerpt && {followUpExcerpt})})
  }
  return {id:raw.id, title:raw.title, messages}
}

export function archivedTranscripts(directory: string): TutorTranscript[] {
  const file = join(directory, TRANSCRIPT_FILE)
  const stat = lstatSync(file, { throwIfNoEntry: false })
  if (!stat) return []
  if (!stat.isFile()) throw new Error('Invalid tutor transcript archive')
  const raw = readJSONFile(file)
  if (!isJSONObject(raw) || raw.version !== 1 || !Array.isArray(raw.threads)) throw new Error('Invalid tutor transcript archive')
  return raw.threads.map(transcript)
}

export function courseTranscripts(directory: string): TutorTranscript[] {
  const threads = new Map(archivedTranscripts(directory).map(t => [t.id, t]))
  const chats = join(directory, 'chats')
  if (lstatSync(chats, {throwIfNoEntry:false})?.isDirectory()) {
    for (const f of readdirSync(chats, {withFileTypes:true})) {
      if (!f.isFile() || f.name.startsWith('.') || !f.name.endsWith('.json')) continue
      const t = transcript(readJSONFile(join(chats, f.name)))
      threads.set(t.id, t)
    }
  }
  return [...threads.values()]
}
