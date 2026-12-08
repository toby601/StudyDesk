import { createHash } from 'node:crypto'

export async function downloadPackage(url: string, digest: string, request = fetch) {
  const pinned = /^https:\/\/raw\.githubusercontent\.com\/[\w-]+\/[\w.-]+\/[a-f0-9]{40}\/(?:[\w-][\w.-]*\/)*[\w-][\w.-]*\.sdplugin$/
  if (!pinned.test(url) || !/^[a-f0-9]{64}$/i.test(digest)) throw Error('Invalid GitHub URL or SHA-256')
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
  const payload = Buffer.concat(chunks)
  if (createHash('sha256').update(payload).digest('hex') !== digest.toLowerCase()) throw Error('SHA-256 mismatch')
  return payload.toString('utf8')
}
