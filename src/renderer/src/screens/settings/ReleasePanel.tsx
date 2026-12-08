import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, toast } from '@renderer/design'
import { api } from '@renderer/lib/api'
import { navigate } from '@renderer/app/router'
import { validRepo, newer, manifest } from '@shared/studyRelease'

const key='studydesk.release.repo'
const check=(repo:string)=>api.invoke('app.studyRelease',{repo})
const page=(repo:string)=>'https://github.com/'+repo+'/releases'
let checkedRepo=''
let pendingVersion=''
export function ReleaseReminder(){
  const {t}=useTranslation('settings')
  const [version,setVersion]=useState('')
  useEffect(()=>{
    const repo=localStorage.getItem(key)
    if(api.remote || !validRepo(repo) || checkedRepo===repo) return
    let alive=true
    const timer=setTimeout(()=>{checkedRepo=repo;void Promise.all([check(repo),api.invoke('app.info')]).then(([v,info])=>{
      if(alive && localStorage.getItem(key)===repo && newer(v,info.version)) { pendingVersion=v;setVersion(v) }
    }).catch(()=>undefined)},2000)
    return ()=>{alive=false;clearTimeout(timer)}
  },[])
  if(!version)return null
  return <div className="flex items-center justify-between gap-2 px-5 py-2 bg-fill2 t-footnote">
    <button className="underline" onClick={()=>{setVersion('');navigate({name:'settings',section:'about'})}}>{t('release.available',{version})} · {t('release.details')}</button>
    <button onClick={()=>setVersion('')}>{t('release.later')}</button>
  </div>
}
export function ReleasePanel({current}:{current:string}){
  const {t}=useTranslation('settings')
  const [repo,setRepo]=useState('toby601/StudyDesk')
  const [saved,save]=useState(()=>validRepo(localStorage.getItem(key))?repo:'')
  const [busy,setBusy]=useState(false)
  const [result,setResult]=useState<{version:string;sha256?:string;repo?:string} | undefined>(()=>pendingVersion && repo===checkedRepo ? {version:pendingVersion,repo} : undefined)
  const [error,setError]=useState('')
  const [text,setText]=useState('')
  const [show,setShow]=useState(false)
  const file=useRef<HTMLInputElement>(null)
  const run=async(f:()=>Promise<NonNullable<typeof result>>,message:string)=>{
    setError('');setResult(undefined);setBusy(true)
    try {const r=await f();newer(r.version,current);setResult(r)} catch {setError(message)} finally {setBusy(false)}
  }
  const report='StudyDesk '+current+' · Windows x64\n'+t('release.template')+'\n'+text.trim()
  if (api.remote) return null
  return <div className="mt-4 flex flex-col gap-3" data-release-panel>
    <p className="t-footnote text-text2">{t('release.hint')}</p>
    <div className="flex flex-wrap items-center gap-2">
      <input className="rounded-lg bg-fill2 px-3 py-2 min-w-0 flex-1" aria-label={t('release.repo')} placeholder={t('release.repo')} value={repo} readOnly
        onChange={e=>{setRepo(e.target.value.trim());setResult(undefined);setError('')}}/>
      <Button variant="secondary" disabled={busy||!current||!validRepo(repo)} onClick={()=>void run(async()=>({version:await check(repo),repo}),t('release.failed'))}>{busy?t('release.busy'):t('release.check')}</Button>
      <Button variant="secondary" disabled={busy||!current} onClick={()=>file.current?.click()}>{t('release.local')}</Button>
      <input type="file" hidden ref={file} accept=".json" onChange={e=>{
        const f=e.target.files?.[0];e.target.value=''
        if(f)void run(async()=>{if(f.size>8192)throw Error();return manifest(await f.text())},t('release.invalid'))
      }}/>
    </div>
    {repo&&!validRepo(repo)&&<p className="t-footnote">{t('release.format')}</p>}
    <label className="t-footnote flex gap-2 items-center">
      <input type="checkbox" checked={!!saved} disabled={!saved&&!validRepo(repo)} onChange={e=>{
        if(e.target.checked){localStorage.setItem(key,repo);save(repo)}else{localStorage.removeItem(key);save('')}
      }}/>{t('release.auto')} {saved}
    </label>
    {error&&<p role="alert">{error}</p>}
    {result&&current&&<div role="status" className="rounded-lg bg-fill2 p-3 t-footnote break-words">
      <b>{t(newer(result.version,current)?'release.available':'release.current',{version:result.version})}</b>
      {result.sha256&&<p className="break-all">SHA-256 · {result.sha256}</p>}
      {newer(result.version,current)&&<p>{t('release.backup')}</p>}
      {result.repo&&<button className="underline" onClick={()=>void api.invoke('app.openExternal',{url:page(result.repo!)})}>{t('release.open')} · {result.repo}</button>}
    </div>}
    <div className="flex gap-3 flex-wrap">
      <Button variant="secondary" onClick={()=>void api.invoke('app.openLicenses',{which:'guide'}).catch(()=>toast.error('resources/StudyDesk-Guide.txt'))}>{t('release.guide')}</Button>
      <Button variant="secondary" onClick={()=>setShow(!show)}>{t('release.feedback')}</Button>
    </div>
    {show&&<div className="flex flex-col gap-2">
      <p className="t-footnote text-text2">{t('release.privacy')}</p>
      <textarea className="w-full bg-fill2 rounded-lg p-3" rows={4} maxLength={3000} placeholder={t('release.template')} aria-label={t('release.feedback')} value={text} onChange={e=>setText(e.target.value)}/>
      <pre className="whitespace-pre-wrap break-words t-footnote">{report}</pre>
      <div className="flex gap-3 flex-wrap">
        <Button variant="secondary" disabled={!text.trim()} onClick={()=>void navigator.clipboard.writeText(report).then(()=>toast.success(t('release.copied'))).catch(()=>toast.error(t('release.copyFailed')))}>{t('release.copy')}</Button>
        {validRepo(repo)&&<Button variant="secondary" onClick={()=>void api.invoke('app.openExternal',{url:'https://github.com/'+repo+'/issues/new'})}>{t('release.issue')} · {repo}</Button>}
      </div>
    </div>}
  </div>
}
