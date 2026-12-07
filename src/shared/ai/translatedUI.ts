import dictionary from './backendZh.json'

const entries: Record<string,string> = dictionary
let chinese = false

export function setChineseUI(code: string | null | undefined): void {
  chinese = /^zh(?:[-_]|$)/i.test(code ?? '')
}
export function isChineseUI(): boolean { return chinese }

export function uiText(english: string): string {
  return chinese && Object.hasOwn(entries,english) ? entries[english] : english
}
export function uiTemplate(parts: TemplateStringsArray, ...args: unknown[]): string {
  const key = parts.reduce((s,part,i) => s + (i ? '{{'+(i-1)+'}}' : '') + part,'')
  return uiText(key).replace(/\{\{(\d+)\}\}/g, (_,i:string) => String(args[Number(i)]))
}
