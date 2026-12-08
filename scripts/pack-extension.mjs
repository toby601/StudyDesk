import { readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core'
import variant from '@jitl/quickjs-singlefile-cjs-release-sync'

const [source, output] = process.argv.slice(2)
if (!source || !output?.endsWith('.sdplugin')) {
  throw Error('Usage: node scripts/pack-extension.mjs <folder or JSON> <output.sdplugin>')
}
const fromFile = source.endsWith('.json')
const read = file => readFileSync(file, 'utf8').replace(/^\uFEFF/, '')
const m = JSON.parse(read(fromFile ? source : join(source, 'manifest.json')))
if (!fromFile) m.script = read(join(source, 'main.js'))
if (m.api !== 1 || !/^[a-z][a-z0-9-]{0,47}$/.test(m.id ?? '') ||
    !/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/.test(m.version ?? '') ||
    typeof m.script !== 'string' || !m.command?.trim() || !Array.isArray(m.events)) {
  throw Error('Expected API 1, id, version, command, events and script')
}
const bytes = Buffer.from(JSON.stringify(m))
if (bytes.length > 65536) throw Error('Package exceeds 64 KiB')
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
writeFileSync(output, bytes, { flag: 'wx' })
console.log(resolve(output), bytes.length, 'bytes')
