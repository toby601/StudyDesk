import { messageParts } from '@engine/assistant/parser'
import type { TutorTranscript } from '@shared/ipc/courses'

export function resolveTranscriptFigures(thread: TutorTranscript, sources: {id:string; title:string}[]): TutorTranscript {
  return {...thread, messages:thread.messages.map(message => {
    if (message.role !== 'assistant' || !message.text.includes('```')) return message
    const citations = [...message.citations]
    for (const part of messageParts(message.text)) {
      if (part.kind !== 'block' || part.block.type !== 'image') continue
      const ref = part.block.source
      if (!ref?.page || !Number.isInteger(ref.page) || ref.page < 1) continue
      const source = sources.find(source => source.id === ref.source)
      if (source && !citations.some(c => c.page === ref.page && (c.sourceID ? c.sourceID === source.id : c.title === source.title))) {
        citations.push({title:source.title, sourceID:source.id, page:ref.page})
      }
    }
    return {...message, citations}
  })}
}

