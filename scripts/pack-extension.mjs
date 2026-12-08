import { readFileSync, writeFileSync, mkdirSync, copyFileSync, constants, lstatSync } from 'node:fs'
import { join, resolve, basename } from 'node:path'
import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core'
import variant from '@jitl/quickjs-singlefile-cjs-release-sync'

import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { executePlugin, maxPackageBytes, parsePluginResult, validatePlugin } from '../src/main/services/plugin-api.mjs'

const require = createRequire(import.meta.url)
const usage = `node scripts/pack-extension.mjs --init <folder>
node scripts/pack-extension.mjs --check <folder|json|sdplugin>
node scripts/pack-extension.mjs --preview <folder|json|sdplugin> [grants,...]
node scripts/pack-extension.mjs <folder|json> <output.sdplugin>`
const template = new URL('../examples/vault/practice-summary/', import.meta.url)

function init(folder) {
  const id = basename(resolve(folder))
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', template), 'utf8'))
  manifest.id = id
  validatePlugin({ ...manifest, script: 'return {}' })
  mkdirSync(folder)
  writeFileSync(join(folder, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', { flag: 'wx' })
  for (const file of ['main.js', 'sdk.d.ts']) copyFileSync(new URL(file, template), join(folder, file), constants.COPYFILE_EXCL)
  console.log('Created', resolve(folder))
}

function load(source) {
  const read = file => {
    const stat = lstatSync(file)
    if (!stat.isFile() || stat.size > maxPackageBytes) throw Error('Expected a regular file up to 64 KiB: ' + file)
    return readFileSync(file)
  }
  const directory = lstatSync(source).isDirectory()
  const original = read(directory ? join(source, 'manifest.json') : source)
  const decode = bytes => bytes.toString('utf8').replace(/^\uFEFF/, '')
  const m = JSON.parse(decode(original))
  if (directory) m.script = decode(read(join(source, 'main.js')))
  validatePlugin(m)
  return { m, original: !directory && /\.sdplugin$/i.test(source) ? original : undefined }
}

async function compile(m) {
  const mod = await newQuickJSWASMModuleFromVariant(variant.default ?? variant)
  const vm = mod.newContext()
  try {
    const compiled = vm.evalCode('(function(sdk){"use strict";\n' + m.script + '\n})', 'main.js', { compileOnly: true })
    if (compiled.error) {
      const reason = vm.dump(compiled.error)
      compiled.error.dispose()
      throw Error(reason.message)
    }
    compiled.value.dispose()
  } finally { vm.dispose() }
}

const sample = {
  topics: [{ title: 'Ideal gas law', summary: 'PV = nRT' }],
  objectives: ['Compare two gas states'],
  glossary: [{ term: 'Pressure', definition: 'Force per unit area' }],
  notes: { gas: 'Use absolute temperature.' },
  attempts: [1, 0.5].map((credit, i) => ({ exerciseID: 'gas-' + i, date: '2026-01-01T12:00:00Z', credit, hints: 0 })),
  reviews: [{ id: 'gas-1', due: '2026-01-02T12:00:00Z' }]
}

async function preview(m, grants) {
  const permissions = m.permissions ?? []
  const selected = grants === undefined ? permissions : grants.split(',')
  if (selected.some(field => !permissions.includes(field))) throw Error('Preview grants must be requested in permissions')
  const modules = { core: require.resolve('quickjs-emscripten-core'), variant: require.resolve('@jitl/quickjs-singlefile-cjs-release-sync') }
  const values = Object.fromEntries((m.options ?? []).map(o => [o.key, o.choices[0]]))
  const item = { script: m.script, state: {}, values }
  const page = m.events.includes('navigation') ? 'study' : ''
  async function run(event, courses) {
    const result = parsePluginResult(await executePlugin(item, event, page, courses, modules))
    if (result.state !== undefined) item.state = result.state
    return { text: result.text, rows: result.rows }
  }
  if (page) await run('navigation', [])
  const restricted = await run('command', [])
  const course = Object.fromEntries(selected.map(field => [field, sample[field]]))
  if (selected.includes('topics')) course.title = 'Lecture 22 · Ideal Gas Law'
  const granted = selected.length ? await run('command', [course]) : undefined
  let notePreview
  if (m.noteTransform) {
    const before = '# Ideal Gas Law\n\nPV = nRT'
    const raw = await executePlugin({ ...item, state: {} }, 'note', '', [], modules, before)
    if (raw.length > 32768) throw Error('Note output too large')
    const { note } = JSON.parse(raw)
    if (typeof note !== 'string' || !note.trim() || note.includes('\0') || Buffer.byteLength(note) > 65536)
      throw Error('Invalid note proposal')
    notePreview = { before, after: note }
  }
  console.log(JSON.stringify({ id: m.id, grants: selected, restricted, granted, notePreview }, null, 2))
}

async function main(args) {
  const [first, second, third] = args
  if (first === '--help') return console.log(usage)
  if (!second || args.length > (first === '--preview' ? 3 : 2)) throw Error(usage)
  if (first === '--init') return init(second)
  const inspect = first === '--check' || first === '--preview'
  if (!inspect && (first.startsWith('--') || !second.endsWith('.sdplugin'))) throw Error(usage)
  const { m, original } = load(inspect ? second : first)
  const bytes = original ?? Buffer.from(JSON.stringify(m))
  if (bytes.length > maxPackageBytes) throw Error('Package exceeds 64 KiB')
  await compile(m)
  if (first === '--preview') return preview(m, third)
  if (!inspect) writeFileSync(second, bytes, { flag: 'wx' })
  console.log(JSON.stringify({ id: m.id, version: m.version, permissions: m.permissions ?? [], events: m.events, noteTransform: m.noteTransform,
    bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), output: inspect ? undefined : resolve(second) }))
}

main(process.argv.slice(2)).catch(error => {
  console.error(error.message)
  process.exitCode = 1
})
