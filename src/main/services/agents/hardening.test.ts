import { expect, it } from 'vitest'
import { buildChildEnvironment } from './locator'
import { codexArguments, codexTaskEnvironment, CODEX_OPTIONAL_FLAGS } from './codex'
import { claudeArguments, CLAUDE_OPTIONAL_FLAGS } from './claude'
import { codexMCPOverrides } from './mcp-config'
import type { AgentTask, CLIAgentConfig } from './types'
const config = { model: 'test' } as CLIAgentConfig
const task: AgentTask = { system: '', prompt: 'offline', images: [], allowWeb: false,
  mcpServers: [{ name: 'aula', command: 'helper', env: { AULA_RELAY_TOKEN: 'mock-local-credential', ELECTRON_RUN_AS_NODE: '1' } }] }
it('passes the task credential by environment name only, without process-global mutation', () => {
  const args = codexArguments(task, config, {}, [])
  expect(args.join(' ')).not.toContain('mock-local-credential')
  expect(args).toContain('mcp_servers.aula.env_vars=["AULA_RELAY_TOKEN"]')
  expect(codexTaskEnvironment(task, {}, '.').AULA_RELAY_TOKEN).toBe('mock-local-credential')
  expect(codexTaskEnvironment({ ...task, mcpServers: [] }, {}, '.').AULA_RELAY_TOKEN).toBeUndefined()
  expect(() => codexMCPOverrides([{ name: 'other', command: 'x', env: { AULA_RELAY_TOKEN: 'mock' } }])).toThrow()
})
it('limits inherited environment by provider and discards injection variables', () => {
  const base = { GITHUB_TOKEN:'x', aws_secret_access_key:'y', NODE_OPTIONS:'x', LD_PRELOAD:'z', HTTPS_PROXY:'p', OPENAI_API_KEY:'o', ANTHROPIC_API_KEY:'a', AULA_RELAY_TOKEN:'stale' }
  for (const kind of ['codex', 'claude', 'opencode', undefined] as const) {
    const e = buildChildEnvironment(base, null, {}, kind)
    for (const k of ['GITHUB_TOKEN','aws_secret_access_key','NODE_OPTIONS','LD_PRELOAD','AULA_RELAY_TOKEN']) expect(e[k]).toBeUndefined()
    expect(e.HTTPS_PROXY).toBe('p')
    expect(e.OPENAI_API_KEY).toBe(kind === 'codex' ? 'o' : undefined)
    expect(e.ANTHROPIC_API_KEY).toBe(kind === 'claude' ? 'a' : undefined)
  }
})
it('never retries without mandatory controls even if a caller requests their removal', () => {
  const c = ['--ignore-user-config','--ignore-rules','--ephemeral','--sandbox']
  const a = ['--tools','--strict-mcp-config','--setting-sources','--no-session-persistence','--disable-slash-commands']
  const ca = codexArguments(task, config, {}, [], new Set(c))
  const aa = claudeArguments(task, config, {}, undefined, undefined, new Set(a))
  for (const flag of c) { expect(CODEX_OPTIONAL_FLAGS.has(flag)).toBe(false); expect(ca).toContain(flag) }
  for (const flag of a) { expect(CLAUDE_OPTIONAL_FLAGS.has(flag)).toBe(false); expect(aa).toContain(flag) }
  expect(aa).toContain('dontAsk')
  expect(ca).toContain('read-only')
})
