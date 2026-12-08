// Idioma de los mensajes del motor (correcciones, química, matemáticas, tr()): el mismo de la interfaz, en los dos procesos.
import { setMathLanguage, setMathTranslator } from './math/core/i18n'
import { setChemLanguage } from './chem/l10n'
import { setAILocale } from '@shared/ai/i18n'

export type EngineLanguage = 'es' | 'en'

/** «es-ES», «en_US», «system»… → 'es' o 'en' (el resto de idiomas, inglés). */
export function engineLanguage(code: string | null | undefined, fallback = 'en'): EngineLanguage {
  const c = (code && code !== 'system' ? code : fallback).toLowerCase()
  return c.startsWith('es') ? 'es' : 'en'
}

const numericFeedbackZh = new Map<string, string>([
  ["Casi: te faltó el signo menos.", "检查一下结果的符号，可能漏写了负号。"],
  ["Casi: sobra el signo menos; revisa el signo del resultado.", "检查一下结果的符号，可能多写了负号。"],
  ["Tu respuesta es el doble de la correcta: revisa si te sobra un factor 2.", "你的结果是正确值的两倍，检查是否多乘了 2。"],
  ["Tu respuesta es la mitad de la correcta: revisa si te falta un factor 2.", "你的结果是正确值的一半，检查是否漏乘了 2。"],
  ["Parece que usaste el recíproco: ¿invertiste el numerador y el denominador?", "你的结果可能取了倒数，检查分子和分母的顺序。"],
  ["Parece que te faltó sacar la raíz cuadrada.", "检查是否漏了开平方这一步。"],
  ["Parece que te faltó elevar al cuadrado.", "检查是否漏了平方这一步。"],
  ["Estás a 1 de distancia de la respuesta: revisa el último paso (¿sumaste o restaste 1 de más?).", "你的结果与正确值相差 1，检查最后一步有没有多加或少加 1。"],
  ["Estás muy cerca: parece un problema de redondeo (redondea solo al final de todos los cálculos).", "结果已经很接近了。保留中间步骤的精度，最后再四舍五入。"],
  ["Parece que cortaste los decimales en lugar de redondear; escribe el valor exacto o redondea al final.", "检查小数位，可能直接截去了末位，忘了四舍五入。"],
])

export function applyEngineLanguage(code: string | null | undefined, fallback?: string): EngineLanguage {
  const lang = engineLanguage(code, fallback)
  setMathLanguage(lang)
  const chinese = (code && code !== 'system' ? code : fallback)?.toLowerCase().startsWith('zh')
  if (chinese) setMathTranslator(key => numericFeedbackZh.get(key))
  setChemLanguage(chinese ? 'zh' : lang)
  // los textos con tr() (permisos del navegador, errores, avisos) siguen el mismo idioma en los dos procesos
  setAILocale(code && code !== 'system' ? code : fallback)
  return lang
}
