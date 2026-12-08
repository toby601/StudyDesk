import { hasUpdate, type PluginListing } from '@shared/pluginListing'
import { validatePlugin } from './plugin-api.mjs'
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
  const version = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/
  const text = (value: unknown, max: number) => typeof value === 'string' && value.trim() &&
    value.length <= max && !/[\u202a-\u202e\u2066-\u2069]/.test(value)
  return entries.map((item: PluginListing) => {
    if (!item || seen.has(item.id) || typeof item.description !== 'string' ||
        typeof item.url !== 'string' || !/^https:\/\/raw\.githubusercontent\.com\/toby601\/StudyDesk\/[a-f0-9]{40}\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.sdplugin$/.test(item.url) ||
        typeof item.sha256 !== 'string' || !/^[a-f0-9]{64}$/.test(item.sha256) ||
        !Array.isArray(item.permissions) || (item.author !== undefined && !text(item.author, 80)))
      throw Error('Invalid catalog entry')
    const { id, command, description, permissions, events } = item
    validatePlugin({ api: 1, id, command, description, version: item.version, permissions, events, script: '/* metadata */' })
    if (item.history !== undefined) {
      const history = item.history
      if (!Array.isArray(history) || history.length < 1 || history.length > 12 ||
          history.some((row, i) => !row || typeof row.version !== 'string' || !version.test(row.version) ||
            !text(row.notes, 500) || (i === 0 ? row.version !== item.version : !hasUpdate(history[i - 1].version, row.version))))
        throw Error('Invalid plugin history')
    }
    seen.add(id)
    return item
  })
}
