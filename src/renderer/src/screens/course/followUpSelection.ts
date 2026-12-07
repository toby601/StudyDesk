import type { TutorTranscript } from '@shared/ipc/courses'

function excerpt(text: string, limit: number): string {
  const chars = Array.from(text.trim())
  if (chars.length <= limit) return chars.join('')
  const start = Math.floor((limit - 1) * 0.65)
  return chars.slice(0,start).join('') + '…' + chars.slice(start + 1 - limit).join('')
}

const earlierLabel = 'Earlier excerpt:\n'
const currentLabel = '\n\nCurrent exchange:\n'

// Carry the earliest available excerpt once, including across further follow-ups.
function earlierExcerpt(previous: string): string {
  const boundary = previous.indexOf(currentLabel)
  const original = previous.startsWith(earlierLabel) && boundary >= earlierLabel.length
    ? previous.slice(earlierLabel.length, boundary) : previous
  return earlierLabel + excerpt(original, 275) + currentLabel
}

// The existing tutor selection field can carry 800 characters to the model.
export function followUpSelection(thread: TutorTranscript, index: number): string {
  const answer = thread.messages[index]
  if (!answer || answer.role !== 'assistant' || !answer.text.trim()) return ''
  const question = thread.messages.slice(0,index).reverse().find(m => m.role === 'user')
  const header = question ? 'Q: ' + excerpt(question.text, 210) + '\n' : ''
  const notes = answer.citations.map(c => c.title + (c.page ? ', p. '+c.page : '')).join('; ')
  const sources = notes ? '\n' + excerpt(notes, 130) : ''
  const earlier = question?.followUpExcerpt?.trim()
  const prefix = (earlier ? earlierExcerpt(earlier) : '') + header + 'A: '
  return prefix + excerpt(answer.text, 800 - Array.from(prefix + sources).length) + sources
}
