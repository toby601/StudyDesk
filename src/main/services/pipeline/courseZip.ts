import { createWriteStream, statSync } from 'node:fs'
import { mkdir, mkdtemp, open, rm, statfs } from 'node:fs/promises'
import { join } from 'node:path'
import { pipeline } from 'node:stream/promises'
import { createInflateRaw, crc32 } from 'node:zlib'
import { createHash } from 'node:crypto'
import { zipDirectory } from '../ingest/core/zipArchive'
import { tr } from '@shared/ai/i18n'
import { AulaError } from '../errors'

const GB = 1024 ** 3
function invalid() {
  return new AulaError('invalid_args', tr('Comprueba el ZIP y los archivos seleccionados.', 'Check the ZIP and selected files.'))
}

function directory(path: string) {
  const stat = statSync(path)
  if (!/\.zip$/i.test(path) || !stat.isFile() || stat.size > 10 * GB) throw invalid()
  const entries = zipDirectory(path, 20000)
  if (!entries) throw invalid()
  const files = entries.filter(e => {
    const parts = e.name.split(/[\\/]/)
    if (e.isDirectory || e.name.length > 1024 || parts.some(p => !p || p.startsWith('.') || p === '__MACOSX')) return false
    if (e.flags & 1 || ![0, 8].includes(e.method) || /[:\x00-\x1f]/.test(e.name)) return false
    return /\.(pdf|docx|pptx|xlsx|epub|md|markdown|txt|rtf|png|jpe?g|webp|gif|mp3|wav|m4a|mp4|mov)$/i.test(e.name)
  })
  if (!files.length) throw invalid()
  const version = createHash('sha256').update(JSON.stringify([stat.size, stat.mtimeMs, files])).digest('hex')
  return { files, version, size: stat.size }
}

export function previewZip(path: string) {
  const { files, version } = directory(path)
  return { version, files: files.map(e => ({ name: e.name, bytes: e.uncompressedSize })) }
}

export async function extractZip(path: string, root: string, version: string, indices: number[], signal: AbortSignal, progress: (bytes: number) => void) {
  const archive = directory(path)
  if (version !== archive.version || !Array.isArray(indices) || !indices.length || indices.length > 2000 || new Set(indices).size !== indices.length) throw invalid()
  const entries = indices.map(i => {
    if (!Number.isInteger(i) || !archive.files[i]) throw invalid()
    return archive.files[i]
  })
  const total = entries.reduce((n, e) => n + e.uncompressedSize, 0)
  const disk = await statfs(root)
  if (total > 30 * GB || total > disk.bavail * disk.bsize) throw invalid()
  const dir = await mkdtemp(join(root, 'zip-'))
  const paths: string[] = []
  try {
    const handle = await open(path, 'r')
    try {
      let done = 0
      let last = 0
      for (const entry of entries) {
        signal.throwIfAborted()
        const header = Buffer.alloc(30)
        const pos = entry.localHeaderOffset
        if ((await handle.read(header, 0, 30, pos)).bytesRead !== 30 || header.readUInt32LE() !== 0x04034b50 || header.readUInt16LE(8) !== entry.method || header.readUInt16LE(6) & 1) throw invalid()
        const start = pos + 30 + header.readUInt16LE(26) + header.readUInt16LE(28)
        const end = start + entry.compressedSize - 1
        if (end >= archive.size || end < start) throw invalid()
        const folder = join(dir, String(paths.length))
        await mkdir(folder)
        const name = entry.name.split(/[\\/]/).pop()!.replace(/[<>"|?*]/g, '_').replace(/^(con|prn|aux|nul|com\d|lpt\d)\./i, '_$&')
        const file = join(folder, name)
        const input = handle.createReadStream({ start, end, autoClose: false })
        let count = 0
        let crc = 0
        async function* verify(chunks: AsyncIterable<Buffer>) {
          for await (const chunk of chunks) {
            count += chunk.length
            if (count > entry.uncompressedSize) throw invalid()
            crc = crc32(chunk, crc)
            done += chunk.length
            if (Date.now() - last >= 100) {
              progress(done)
              last = Date.now()
            }
            yield chunk
          }
        }
        const output = createWriteStream(file, { flags: 'wx' })
        if (entry.method === 8) await pipeline(input, createInflateRaw(), verify, output, { signal })
        else await pipeline(input, verify, output, { signal })
        if (count !== entry.uncompressedSize || crc !== entry.crc32) throw invalid()
        paths.push(file)
      }
      progress(done)
    } finally { await handle.close() }
    signal.throwIfAborted()
    return { dir, paths }
  } catch (error) {
    await rm(dir, { recursive: true, force: true, maxRetries: 3 })
    throw error
  }
}
