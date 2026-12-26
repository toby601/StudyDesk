// Corrección con IA de una respuesta abierta según su rúbrica (port de StudyEngine/Grading/OpenAnswerGrader.swift): una sola
// corrección con la IA que el estudiante eligió (sin herramientas), con la nota acotada a la rúbrica real. Si no hay ninguna
// IA lista, error con código 'needs_ai' (la interfaz ofrece la autoevaluación con la respuesta modelo y la rúbrica).
import type { Exercise } from '@shared/schema'
import {
  feedbackLine, makeGrade, openGraderPrompt, openGraderSystem, openPartOf, openRubric, parseOpenReview, reviewCredit,
  type FeedbackLine, type GradeLang, type GradeResult, type OpenAnswerReview
} from '@engine/grading'
import { AIError, resolveActiveModel, runToolLoop, withAIUse, type ChatModel } from '../ai'
import { AulaError } from '../errors'

type ModelResolver = () => Promise<ChatModel>
let resolver: ModelResolver = () => resolveActiveModel()

/** Cambia de dónde sale el modelo (pruebas). */
export function setOpenGraderModel(fn: ModelResolver | null): void {
  resolver = fn ?? (() => resolveActiveModel())
}

const NEEDS_AI_CODES = new Set(['ai_no_provider', 'ai_missing_key', 'ai_no_model', 'ai_unsupported', 'ai_not_installed', 'ai_not_logged_in'])

async function model(): Promise<ChatModel> {
  try {
    return await resolver()
  } catch (err) {
    if (err instanceof AIError && (NEEDS_AI_CODES.has(err.code) || err.kind === 'missingKey' || err.kind === 'notInstalled' || err.kind === 'notLoggedIn')) {
      throw new AulaError('needs_ai', err.message, { cause: err.code })
    }
    if (err instanceof AulaError) throw err
    throw new AulaError('needs_ai', err instanceof Error ? err.message : String(err))
  }
}

/** La corrección de la IA como resultado de cualquier ejercicio. */
export function reviewToGrade(review: OpenAnswerReview): GradeResult {
  const credit = reviewCredit(review)
  const lines: FeedbackLine[] = []
  if (review.feedback) lines.push(feedbackLine(credit >= 0.999 ? 'praise' : 'explanation', review.feedback))
  for (const m of review.missing) lines.push(feedbackLine('hint', m))
  for (const c of review.criteria) if (c.comment) lines.push(feedbackLine('info', `**${c.text}** (${c.points}/${c.max}): ${c.comment}`))
  return makeGrade(credit >= 0.999 ? 'correct' : credit > 0 ? 'partial' : 'incorrect', credit, { feedback: lines })
}

export interface OpenGrade { review: OpenAnswerReview; grade: GradeResult; provider: string }

/** Corrige con la IA. Lanza `needs_ai` sin IA, `invalid_args` si no es abierta o está vacía, `ai_bad_response` si no responde bien. */
export async function gradeOpenAnswer(exercise: Exercise, answer: string, opts: { language: string; courseID?: string; lang?: GradeLang; signal?: AbortSignal; timeoutSec?: number }): Promise<OpenGrade> {
  let open
  try { open = openPartOf(exercise, answer, opts.lang) } catch (err) {
    throw new AulaError('invalid_args', err instanceof Error ? err.message : String(err))
  }
  const rubric = openRubric(open)
  if (open.modelAnswer.trim() && answer.trim() === open.modelAnswer.trim()) {
    const review: OpenAnswerReview = {
      criteria: rubric.map(item => ({ text: item.text, points: item.points, max: item.points, comment: '' })),
      feedback: '', missing: []
    }
    return { review, grade: reviewToGrade(review), provider: 'StudyDesk' }
  }

  const budget = Math.max(1, Math.min(45_000, (opts.timeoutSec ?? 45) * 1000))
  const deadline = Date.now() + budget
  const controller = new AbortController()
  const timeout = () => new AIError('timeout', 'Grading timed out')
  const cancelled = () => controller.abort(new AulaError('cancelled', 'Cancelled'))
  const timer = setTimeout(() => controller.abort(timeout()), budget)
  const interrupted = new Promise<never>((_, reject) => {
    controller.signal.addEventListener('abort', () => reject(controller.signal.reason), { once: true })
  })
  opts.signal?.addEventListener('abort', cancelled, { once: true })
  if (opts.signal?.aborted) cancelled()
  try {
    const m = await Promise.race([interrupted, model()])
    const system = openGraderSystem(opts.language) + '\nScore every criterion exactly once using its 1-based index. Keep comments short. Omit comments on full-credit items.'
    const prompt = openGraderPrompt(exercise, open, answer)
    let malformed = false
    for (let attempt = 0; attempt < 2; attempt++) {
      const remaining = deadline - Date.now()
      if (remaining <= 0 || controller.signal.aborted) throw controller.signal.reason ?? timeout()
      try {
        const r = await Promise.race([interrupted, withAIUse({ purpose: 'grading', ...(opts.courseID ? { courseID: opts.courseID } : {}) }, () =>
          runToolLoop({ model: m, system: malformed ? system + '\nReturn JSON only. Include all ' + rubric.length + ' criteria and numeric points.' : system,
            prompt, tools: [], maxSteps: 2, maxRateLimitRetries: 0, timeoutSec: remaining / 1000, temperature: 0.2,
            reasoningEffort: m.providerId === 'codex-cli' ? 'low' : undefined, signal: controller.signal }))])
        if (r.stopReason === 'cancelled') throw new AulaError('cancelled', 'Cancelled')
        if (r.stopReason === 'timeout') throw timeout()
        const review = parseOpenReview(r.text, rubric)
        if (review) return { review, grade: reviewToGrade(review), provider: [m.providerName, m.model].filter(Boolean).join(' · ') }
        malformed = true
      } catch (err) {
        if (attempt || controller.signal.aborted || !(err instanceof AIError) ||
          !(err.kind === 'network' || (err.kind === 'http' && [502,503,504].includes(err.status ?? 0))) ||
          err.retryAfter || deadline - Date.now() < 8000) throw err
      }
      if (!attempt && deadline - Date.now() >= 8000) await Promise.race([interrupted, new Promise(resolve => setTimeout(resolve, 400))])
      else break
    }
    throw new AulaError('ai_bad_response', 'Incomplete grade')
  } finally {
    clearTimeout(timer)
    opts.signal?.removeEventListener('abort', cancelled)
  }
}
