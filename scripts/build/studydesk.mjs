import { createHash } from 'node:crypto'
import { join, dirname } from 'node:path'
import * as asar from '@electron/asar'
import { flipFuses, FuseVersion, FuseV1Options as F } from '@electron/fuses'
import fs from 'node:fs'
import { NtExecutable, NtExecutableResource } from 'pe-library'
import { Resource, Data } from 'resedit'
const version = fs.readFileSync('VERSION', 'utf8').trim()
const parts = /^(\d+)\.(\d+)\.(\d+)(?:-rc\.(\d+))?$/.exec(version)
if (!parts) throw Error('Invalid version')
const numeric = parts.slice(1).map(n => n === undefined ? 65535 : Number(n))
if (numeric.some(n => n > 65535)) throw Error('Version exceeds Windows resource limits')
const exe = NtExecutable.from(fs.readFileSync('node_modules/electron/dist/electron.exe'))
const r = NtExecutableResource.from(exe)
const icons = Data.IconFile.from(fs.readFileSync('build/icon.ico')).icons.map(i => i.data)
const groups = r.entries.filter(e => e.type === 14)
if (!groups.length) throw Error('No application icon')
for (const {id,lang} of groups) Resource.IconGroupEntry.replaceIconsForResource(r.entries,id,lang,icons)
const vi = Resource.VersionInfo.fromEntries(r.entries)[0]
vi.setFileVersion(...numeric,1033)
vi.setProductVersion(...numeric,1033)
for (const lang of vi.getAllLanguagesForStringValues()) vi.setStringValues(lang,{
  CompanyName:'StudyDesk contributors',ProductName:'StudyDesk',FileDescription:'StudyDesk',InternalName:'StudyDesk',
  OriginalFilename:'StudyDesk.exe',ProductVersion:version
})
vi.outputToResourceEntries(r.entries)
const lang = vi.getAllLanguagesForStringValues()[0]
const header = asar.getRawHeader(join(dirname(process.argv[2]), 'public.asar')).headerString
const value = createHash('sha256').update(header).digest('hex')
r.entries.push({type:'INTEGRITY',id:'ELECTRONASAR',...lang,
  bin:Buffer.from(JSON.stringify([{file:'resources\\app.asar',alg:'SHA256',value}]))})
r.outputResource(exe)
fs.writeFileSync(process.argv[2],Buffer.from(exe.generate()))

await flipFuses(process.argv[2], {
  version:FuseVersion.V1,
  [F.RunAsNode]:true, // packaged ingestion workers
  [F.EnableCookieEncryption]:true,
  [F.EnableNodeOptionsEnvironmentVariable]:false,
  [F.EnableNodeCliInspectArguments]:false,
  [F.EnableEmbeddedAsarIntegrityValidation]:true,
  [F.OnlyLoadAppFromAsar]:true,
  [F.GrantFileProtocolExtraPrivileges]:false
})
