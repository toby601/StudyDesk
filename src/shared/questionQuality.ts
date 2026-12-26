// Preserve signs, case and units. "Pa" vs "pA" or +2 vs -2 can be different answers.
export function optionKey(text: string): string {
  return text.normalize('NFKC').trim().replace(/^(?:\([A-Ha-h]\)|[A-Ha-h][.、:)]\s+)\s*/u, '')
    .replace(/−/gu,'-').replace(/\s+/gu,' ').replace(/[。；;]$/u,'').trim()
}

export function weakOptions(options: string[]): boolean {
  const keys = options.map(optionKey)
  return new Set(keys).size !== keys.length || keys.some(k => !k ||
    /^(?:(?:以上|上述)(?:选项|说法|答案)?(?:全|均|都)?(?:正确|错误|不对|不正确|对|错)|(?:all|none) of the above|(?:todas|ninguna) las anteriores)[.!。]?$/iu.test(k))
}

// Compare sufficiently long stems only. Never use this to evaluate a student's answer.
export function stemShape(text: string): string {
  const s = text.slice(0,3000).normalize('NFKC').toLowerCase()
    .replace(/^(?:第\s*)?\d+\s*(?:[.、)]|题[：:]?)\s*/u,'')
    .replace(/\d+(?:\.\d+)?/gu,'#').replace(/[\s，,。？?;；:：、]/gu,'')
  return s.replace(/[^\p{L}]/gu,'').length >= 22 ? s : ''
}
