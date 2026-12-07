import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import { api } from '@renderer/lib/api'
import { ClaimCheck } from './ClaimCheck'
import type { DeviceRole } from '@renderer/lib/device'

afterEach(() => vi.restoreAllMocks())

it.each<[DeviceRole, boolean]>([
  ['window', true], ['owner', true], ['macDevice', false], ['serverDevice', false]
])('renders explanation input only when %s may submit it', (role, allowed) => {
  vi.spyOn(api, 'role', 'get').mockReturnValue(role)
  const html = renderToStaticMarkup(<ClaimCheck courseID="22" text="Cooling a hot ingot" />)
  expect(html.includes('<textarea')).toBe(allowed)
  expect(html.includes('<button')).toBe(allowed)
})
