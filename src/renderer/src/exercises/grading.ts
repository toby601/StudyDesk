// Corregir un ejercicio en la interfaz con el corrector del motor (src/engine/grading, puro e isomorfo): instantáneo y
// local. Solo las respuestas abiertas con IA pasan por el proceso principal (`study.gradeOpen`).
import type { Exercise } from '@shared/schema/exercises'
import { numericFormLenient } from '@engine/math/check/specs'
import { AnswerChecker } from '@engine/grading/math-bridge'
import { numericSpecOf } from '@engine/grading/grader'
import { correctAnswerMarkdown, grade, type GradeLang } from '@engine/grading'
import { makeResult, type AnswerInput, type GradeResult } from './types'

/** Idioma de los mensajes del corrector: el de la interfaz (es o en). */
export function gradeLang(lang: string | undefined): GradeLang {
  return (lang ?? '').toLowerCase().startsWith('es') ? 'es' : 'en'
}

/** Corrige lo escrito. Nunca lanza: si algo falla, «no se pudo leer». `exactText`: la corrección del curso (idiomas: exacta). */
export function gradeExercise(ex: Exercise, input: AnswerInput, lang?: string, exactText?: boolean): GradeResult {
  try {
    const result = grade(ex, input, { lang: gradeLang(lang), exactText })
    const answer = ex.answer
    if (result.status !== 'correct' || answer.kind !== 'numeric' || input.kind !== 'text' || numericFormLenient(answer.form) !== 'any') return result

    // Older generated courses can specify the form only in the question itself.
    const last = ex.prompt.at(-1)
    if (last?.type !== 'text' || !/(?:^|[，,。；;？！?!：:\s])(?:请)?(?:用|以)小数(?:表示|作答|回答)[。.!！]?\s*$/u.test(last.md)) return result

    const hasPercent = /[%％]/u.test(input.text)
    if (hasPercent || AnswerChecker.checkNumeric(input.text, { ...numericSpecOf(answer), form: 'decimal' }).status === 'wrongForm') {
      result.feedback.push({ kind: 'hint', markdown: /^\s*[+−-]?\d+(?:[.,]\d+)?\s*[%％]\s*$/u.test(input.text)
        ? '数值正确。本题要求用小数表示，请把百分号前的数除以 100。'
        : '数值正确。本题要求用小数表示，请把计算结果写成小数。' })
    }
    return result
  } catch (e) {
    console.warn('[aula] corrector:', e)
    return makeResult('invalid', 0)
  }
}

/** La respuesta correcta en Markdown (con fórmulas). */
export function correctAnswer(ex: Exercise, lang?: string, englishAnswer = false): string {
  try {
    return correctAnswerMarkdown(ex, gradeLang(lang), englishAnswer)
  } catch {
    return ''
  }
}
