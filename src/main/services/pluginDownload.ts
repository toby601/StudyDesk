import { createHash } from 'node:crypto'

export async function downloadPackage(url: string, digest: string, request = fetch) {
  const pinned = /^https:\/\/raw\.githubusercontent\.com\/[\w-]+\/[\w.-]+\/[a-f0-9]{40}\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.sdplugin$/
  if (typeof url !== 'string' || typeof digest !== 'string' || url.split('/').includes('..') || url.split('/').includes('.') || !pinned.test(url) || !/^[a-f0-9]{64}$/i.test(digest)) throw Error('Invalid GitHub URL or SHA-256')
  const payload = await fetchBytes(url, request)
  if (createHash('sha256').update(payload).digest('hex') !== digest.toLowerCase()) throw Error('SHA-256 mismatch')
  return payload.toString('utf8')
}

async function fetchBytes(url: string, request: typeof fetch) {
  const response = await request(url, { redirect: 'error', credentials: 'omit', signal: AbortSignal.timeout(15000) })
  if (!response.ok || !response.body) throw Error('GitHub HTTP ' + response.status)
  const reader = response.body.getReader()
  const chunks: Buffer[] = []
  let bytes = 0
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > 65536) throw Error('Plugin limit exceeded')
      chunks.push(Buffer.from(value))
    }
  } finally { await reader.cancel() }
  return Buffer.concat(chunks)
}

import type { RpcResult } from '@shared/ipc'
export async function onlineCatalog(request = fetch): Promise<RpcResult<'extensions.online'>> {
  const body = await fetchBytes('https://raw.githubusercontent.com/toby601/StudyDesk/plugins/catalog.json', request)
  const entries = JSON.parse(body.toString('utf8'))
  if (!Array.isArray(entries) || entries.length > 100) throw Error('Invalid catalog')
  const seen = new Set<string>()
  for (const item of entries) {
    if (!item || !['id','version','command','description','url','sha256'].every(k => typeof item[k] === 'string') ||
        !/^[a-z][a-z0-9-]{0,47}$/.test(item.id) || seen.has(item.id) ||
        !/^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(item.version) ||
        !item.url.startsWith('https://raw.githubusercontent.com/toby601/StudyDesk/') ||
        !/^[a-f0-9]{64}$/.test(item.sha256) || item.command.length > 80 || item.description.length > 500 ||
        !Array.isArray(item.permissions) || !item.permissions.every((v: string) => ['topics','objectives','glossary','notes','attempts','reviews'].includes(v)) ||
        !Array.isArray(item.events) || !item.events.every((v: string) => v === 'navigation')) throw Error('Invalid catalog entry')
    seen.add(item.id)
  }
  return entries
}
