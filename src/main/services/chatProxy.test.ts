import { it, expect } from 'vitest'
import { setChatProxyResolver, withChatProxy } from './network'
it('inherits only local HTTP proxy routes and keeps overrides and exclusions', async () => {
  for (const rule of ['DIRECT; PROXY localhost:5000','PROXY example.com:8888','PROXY localhost:65536','SOCKS localhost:5000']) {
    setChatProxyResolver(async () => rule)
    expect(await withChatProxy({})).toEqual({})
  }
  setChatProxyResolver(async () => 'PROXY 127.0.0.1:7890; DIRECT')
  expect(await withChatProxy({https_proxy:'custom'})).toEqual({https_proxy:'custom'})
  expect(await withChatProxy({NO_PROXY:'school'})).toEqual({HTTPS_PROXY:'http://127.0.0.1:7890',NO_PROXY:'school,localhost,127.0.0.1,::1'})
  setChatProxyResolver(async () => { throw Error() })
  expect(await withChatProxy({})).toEqual({})
})
