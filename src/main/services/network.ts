// Por dónde salen las peticiones del proceso principal. Con un proxy del sistema (redes de centros y empresas),
// src/main/electron/proxy.ts cambia `globalThis.fetch` por la red de Chromium y lo apunta aquí: entonces es el proxy quien
// resuelve los nombres y no se puede conectar directamente. Sin proxy, Node conecta por su cuenta.
let viaSystemProxy = false

/** Lo llama proxy.ts al poner la red de Chromium (y las pruebas). */
export function setSystemProxyActive(active: boolean): void {
  viaSystemProxy = active
}

/** ¿Las peticiones van por el proxy del sistema? */
export function systemProxyActive(): boolean {
  return viaSystemProxy
}

let resolveChatProxy: (() => Promise<string>) | undefined

export function setChatProxyResolver(resolve: () => Promise<string>): void {
  resolveChatProxy = resolve
}

// Only inherit a local HTTP proxy chosen by the OS. Never forward credentials or a remote PAC target.
export async function withChatProxy(env: Record<string, string>): Promise<Record<string, string>> {
  if (!resolveChatProxy || Object.keys(env).some(k => /^(https|all)_proxy$/i.test(k))) return env
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    const rule = await Promise.race([resolveChatProxy(), new Promise<string>(done => { timer = setTimeout(() => done(''), 1500) })])
    const match = /^PROXY\s+(127\.0\.0\.1|localhost|\[::1\]):(\d{1,5})$/i.exec(rule.split(';')[0].trim())
    if (match && +match[2] > 0 && +match[2] <= 65535) {
      env.HTTPS_PROXY = 'http://' + match[1] + ':' + match[2]
      const key = Object.keys(env).find(k => /^no_proxy$/i.test(k)) ?? 'NO_PROXY'
      env[key] = [env[key], 'localhost', '127.0.0.1', '::1'].filter(Boolean).join(',')
    }
  } catch { /* Fall back to the original environment. */ }
  finally { clearTimeout(timer) }
  return env
}

