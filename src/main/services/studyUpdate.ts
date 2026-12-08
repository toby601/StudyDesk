import { app, shell } from 'electron'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { mkdir, open, rm, rename } from 'node:fs/promises'
import { join } from 'node:path'
import { manifest, newer } from '@shared/studyRelease'

const base = 'https://github.com/toby601/StudyDesk/releases/download/v'
let active: AbortController | undefined
let ready: { version: string; file: string; hash: string } | undefined

async function digest(file: string) {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

async function asset(url: string, signal: AbortSignal, limit: number) {
  const res = await fetch(url, { signal, credentials: 'omit' })
  if (!res.ok || !res.body || (res.url && !res.url.startsWith('https://')) || Number(res.headers.get('content-length')) > limit)
    throw Error('Invalid release asset: ' + res.status)
  return res.body.getReader()
}

export async function stage(version: string, dir: string, signal: AbortSignal) {
  if (!newer(version, '0.0.0')) throw Error('Invalid version')
  const prefix = base + version + '/'
  const reader = await asset(prefix + 'StudyDesk-release.json', signal, 8192)
  let raw = Buffer.alloc(0)
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (raw.length + value.length > 8192) throw Error('Oversize manifest')
    raw = Buffer.concat([raw, value])
  }
  const signed = await manifest(raw.toString())
  if (signed.version !== version) throw Error('Version mismatch')
  const name = 'StudyDesk-Setup-x64-' + version + '.exe'
  const file = join(dir, name)
  const hash = signed.sha256.toLowerCase()
  await mkdir(dir, { recursive: true })
  if (await digest(file).catch(() => '') === hash) return { file, hash, version }
  const part = file + '.part'
  await rm(part, { force: true })
  const limit = 512 * 1024 * 1024
  const body = await asset(prefix + name, signal, limit)
  try {
    const out = await open(part, 'wx', 0o600)
    try {
      let total = 0
      for (;;) {
        const { done, value } = await body.read()
        if (done) break
        total += value.length
        if (total > limit) throw Error('Oversize installer')
        await out.writeFile(value)
      }
    } finally { await out.close() }
    if (await digest(part) !== hash) throw Error('Installer mismatch')
    signal.throwIfAborted()
    await rename(part, file)
    return { file, hash, version }
  } finally { await rm(part, { force: true }) }
}

export async function studyUpdate({ action, version }: {action: string; version: string}, current: string) {
  if (action === 'cancel') {
    active?.abort()
    ready = undefined
    return true
  }
  if (process.platform !== 'win32' || typeof version !== 'string' || !newer(version, current) ||
      (!current.includes('-rc.') && version.includes('-')) || active) throw Error('Unavailable update')
  const job = new AbortController()
  active = job
  try {
    if (action === 'download') {
      const result = await stage(version, join(app.getPath('temp'), 'StudyDesk-updates'),
        AbortSignal.any([job.signal, AbortSignal.timeout(900000)]))
      job.signal.throwIfAborted()
      ready = result
      return true
    }
    const candidate = ready
    if (action !== 'install' || !candidate || candidate.version !== version ||
        await digest(candidate.file) !== candidate.hash) throw Error('Unverified installer')
    job.signal.throwIfAborted()
    if (await shell.openPath(candidate.file)) throw Error('Installer failed')
    return true
  } finally {
    job.abort()
    active = undefined
  }
}
