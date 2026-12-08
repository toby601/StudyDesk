import { it, expect } from 'vitest'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { manageExtension, runExtension } from './extensions'

it('isolates scripts, interrupts loops and persists only the enabled plugin state', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sd-js-'))
  try {
    const install = (id: string, script: string) => {
      const file = join(dir, id + '.json')
      writeFileSync(file, JSON.stringify({ api: 1, id, script, events: [], command: id }))
      manageExtension(dir, 'install', id, file)
    }
    const run = (id: string) => runExtension(dir, id, 'command', 'settings')
    install('loop', 'while(true) {}')
    install('check', 'return {text: [typeof process,typeof require,typeof fetch,sdk.page,sdk.state.n || 0].join("/"),state:{n:1}}')
    await expect(run('check')).rejects.toThrow()
    manageExtension(dir, 'enable', 'loop')
    manageExtension(dir, 'enable', 'check')
    await expect(run('loop')).rejects.toThrow()
    await expect(run('check')).resolves.toBe('undefined/undefined/undefined//0')
    await expect(run('check')).resolves.toBe('undefined/undefined/undefined//1')
    await expect(runExtension(dir, 'check', 'navigation', 'settings')).rejects.toThrow()
    manageExtension(dir, 'disable', 'check')
    await expect(run('check')).rejects.toThrow()
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
