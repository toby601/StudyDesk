import {it,expect} from 'vitest'
import {newer,manifest,validRepo,latestRelease,atomVersion} from './studyRelease'
it('orders RC numerically and puts stable last',()=>{
  expect(newer('0.3.0-rc.10','0.3.0-rc.9')).toBe(true)
  expect(newer('0.3.0','0.3.0-rc.10')).toBe(true)
  expect(newer('0.3.0-rc.6','0.3.0')).toBe(false)
  expect(newer('0.3.0','0.3.0')).toBe(false)
  expect(()=>newer('0.3.0-beta','0.3.0')).toThrow()
})
it('restricts release lookup to repository names',()=>{
  expect(validRepo('toby601/StudyDesk')).toBe(true)
  for(const x of ['LuumLabs/Aula','study-team/desktop','../test','a/b?x','https://example.com','a/b/c']) expect(validRepo(x)).toBe(false)
})
it('only accepts product and architecture matching manifests',async()=>{
  const m={product:'StudyDesk',platform:'win32-x64',version:'0.3.0',sha256:'0'.repeat(64)}
  await expect(manifest(JSON.stringify(m))).rejects.toThrow()
  for(const patch of [{product:'Other'},{platform:'android'},{sha256:'bad'},{version:'test'}]) await expect(manifest(JSON.stringify({...m,...patch}))).rejects.toThrow()
})
it('requires the matching Windows installer and excludes drafts',()=>{
  const release=(v:string)=>({tag_name:'v'+v,assets:[{name:'StudyDesk-Setup-x64-'+v+'.exe'}]})
  expect(latestRelease([{...release('5.0.0'),draft:true},release('0.3.0-rc.7'),release('0.3.0-rc.10'),{tag_name:'9.0.0'}])).toBe('0.3.0-rc.10')
  expect(()=>latestRelease([])).toThrow()
})

it('keeps previews out of stable updates even if a tag is mislabeled', () => {
  const release = (v: string, prerelease = false) => ({ tag_name:'v'+v, prerelease, assets:[{name:'StudyDesk-Setup-x64-'+v+'.exe'}] })
  expect(latestRelease([release('1.0.0'),release('2.0.0-rc.1'),release('3.0.0',true)],false)).toBe('1.0.0')
})
it('reads only GitHub release ids and compares RC numbers on fallback', () => {
  const id = (v: string) => '<id>tag:github.com,2008:Repository/1487255252/v'+v+'</id>'
  expect(atomVersion(id('0.3.0-rc.9') + id('0.3.0-rc.10') + id('../oops'))).toBe('0.3.0-rc.10')
  expect(() => atomVersion('<title>v9.0.0</title>')).toThrow()
})
