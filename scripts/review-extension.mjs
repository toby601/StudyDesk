// Offline intake review. Validate syntax without running the submitted plugin.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createHash } from 'node:crypto'

const checker = fileURLToPath(new URL('./pack-extension.mjs', import.meta.url))
function inspect(file) {
  if (!file?.endsWith('.sdplugin') || file.startsWith('--')) throw Error('Expected a .sdplugin file')
  const report = JSON.parse(execFileSync(process.execPath, [checker, '--check', file], {
    encoding: 'utf8', timeout: 10000, stdio: ['ignore', 'pipe', 'pipe']
  }))
  const raw = readFileSync(file)
  if (createHash('sha256').update(raw).digest('hex') !== report.sha256) throw Error('Package changed during review')
  const m = JSON.parse(raw.toString('utf8').replace(/^\uFEFF/, ''))
  if (!m.description?.trim()) throw Error('A catalog entry needs a description')
  return { ...report, command: m.command, description: m.description }
}

try {
  const [file, digest, previous, extra] = process.argv.slice(2)
  if (extra || !/^[a-f0-9]{64}$/i.test(digest ?? '')) throw Error('Usage: node scripts/review-extension.mjs candidate.sdplugin SHA256 [previous.sdplugin]')
  const next = inspect(file)
  if (next.sha256 !== digest.toLowerCase()) throw Error('SHA-256 mismatch')
  const old = previous ? inspect(previous) : undefined
  if (old && (old.id !== next.id || old.version.localeCompare(next.version, 'en', { numeric: true }) >= 0))
    throw Error('Expected the same ID and a newer version')
  const access = entry => [...entry.permissions, ...entry.events, ...(entry.noteTransform ? ['noteTransform'] : [])]
  const before = old ? access(old) : []
  const after = access(next)
  console.log(JSON.stringify({
    status: 'manual-review-required', candidate: next, previous: old?.version,
    added: after.filter(x => !before.includes(x)), removed: before.filter(x => !after.includes(x))
  }, null, 2))
} catch (error) {
  console.error(error.stderr?.toString().trim() || error.message)
  process.exitCode = 1
}
