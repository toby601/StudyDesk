export function validRepo(x: unknown): x is string {
  return typeof x === 'string' && x.toLowerCase() === 'toby601/studydesk'
}
function parts(v: string): number[] {
  const m = /^v?(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})(?:-rc\.(0|[1-9]\d{0,5}))?$/.exec(v)
  if (!m) throw Error('version')
  return [Number(m[1]),Number(m[2]),Number(m[3]),m[4] ? Number(m[4]) : Infinity]
}
export function newer(candidate: string, current: string): boolean {
  const a=parts(candidate), b=parts(current)
  for(let i=0;i<a.length;i++) if(a[i]!==b[i]) return a[i]>b[i]
  return false
}
export async function manifest(raw: string) {
  const m = JSON.parse(raw)
  if(m?.product!=='StudyDesk' || m.platform!=='win32-x64' || typeof m.version!=='string' ||
     typeof m.sha256!=='string' || !/^[a-f0-9]{64}$/i.test(m.sha256)) throw Error('manifest')
  parts(m.version)
  if (typeof m.signature !== 'string' || !/^[A-Za-z0-9+/]{86}==$/.test(m.signature)) throw Error('signature')
  const bytes=(s:string)=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
  const key=await crypto.subtle.importKey('spki',bytes('MCowBQYDK2VwAyEA8fZO+vXP5ryICPKCtHSDmkbVJ3hzN0Eav5jltYPH1/E='),'Ed25519',false,['verify'])
  const data=new TextEncoder().encode(JSON.stringify([m.product,m.platform,m.version,m.sha256]))
  if(!await crypto.subtle.verify('Ed25519',key,bytes(m.signature),data)) throw Error('signature')

  return {version:m.version,sha256:m.sha256}
}
export function latestRelease(data: unknown, previews = true): string {
  if (!Array.isArray(data)) throw Error('response')
  let best=''
  for(const item of data) {
    if(item?.draft || typeof item?.tag_name!=='string') continue
    const v=item.tag_name.replace(/^v/,'')
    if (!previews && (item.prerelease || v.includes('-'))) continue
    if(!item.assets?.some((a:{name?:string})=>a.name==='StudyDesk-Setup-x64-'+v+'.exe')) continue
    try { if(newer(v,best || '0.0.0-rc.0')) best=v } catch { continue }
  }
  if(!best) throw Error('no matching releases')
  return best
}

export function atomVersion(xml: string): string {
  let best = ''
  for (const [, version] of xml.matchAll(/<id>tag:github\.com,2008:Repository\/\d+\/v([^<]+)<\/id>/g)) {
    try { if (newer(version, best || '0.0.0')) best = version } catch { continue }
  }
  if (!best) throw Error('No supported releases')
  return best
}
