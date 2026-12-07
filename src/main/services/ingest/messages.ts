// Textos para el usuario (avisos, errores, progreso). La clave es el texto en español con los mismos marcadores que el
// catálogo de la app Swift («%@», «%lld»), así que las traducciones se comparten. El español es el idioma base.
import { EN_MESSAGES } from './messages.en'
import { EN_EXTRA_MESSAGES } from './messages.en.extra'

export type MessageArg = string | number

/** Una traducción: texto, o variantes de plural (`one`/`other`) según el primer número de los argumentos. */
export type Translation = string | { one: string; other: string }

const pdfMessagesZh: Record<string, string> = {
  'Abriendo el PDF…': '正在打开 PDF……',
  'Leyendo página %@ de %@…': '正在读取第 %@ 页，共 %@ 页……',
  'El PDF no contiene texto.': 'PDF 没有可提取的文字。',
  'El PDF tiene %lld páginas; solo se leyeron las primeras %lld.': 'PDF 共 %lld 页，已读取前 %lld 页。',
  'Una página escaneada se leyó con poca confianza: revisa su texto.': '有一页扫描内容的文字识别可信度较低，请对照原页核实。',
  '%lld páginas escaneadas se leyeron con poca confianza: revisa su texto.': '有 %lld 页扫描内容的文字识别可信度较低，请对照原页核实。',
  'No se pudo reconocer texto en el PDF (¿páginas en blanco o imágenes sin texto?).': '未能从 PDF 中识别出文字，请检查页面是否为空白或只含图片。',
  'no se pudo abrir el PDF (¿está dañado o incompleto?)': '无法打开 PDF，请检查文件是否完整。'
}

let language = 'es'

/** Idioma de los textos que genera la lectura (el de la interfaz). Por defecto, español. */
export function setIngestLanguage(code: string): void {
  language = (code || 'es').trim() || 'es'
}

export function ingestLanguage(): string {
  return language
}

/** Texto localizado: `L('Leyendo página %@ de %@…', 3, 10)`. */
export function L(key: string, ...args: MessageArg[]): string {
  let template: string = key
  if (language.startsWith('zh') && Object.hasOwn(pdfMessagesZh, key)) return format(pdfMessagesZh[key], args)
  if (/^(en|zh)/i.test(language)) {
    const t = EN_MESSAGES[key] ?? EN_EXTRA_MESSAGES[key]
    if (typeof t === 'string') template = t
    else if (t) {
      const n = args.find((a) => typeof a === 'number')
      template = n === 1 ? t.one : t.other
    }
  }
  return format(template, args)
}

/** Sustituye `%@`, `%lld`, `%d` y las formas posicionales `%1$@`, `%2$lld`; `%%` es un «%». */
export function format(template: string, args: MessageArg[]): string {
  let next = 0
  return template.replace(/%(?:(\d+)\$)?(@|lld|ld|d|%)/g, (_m, pos: string | undefined, spec: string) => {
    if (spec === '%') return '%'
    const index = pos ? Number(pos) - 1 : next++
    const v = args[index]
    return v === undefined ? '' : String(v)
  })
}
