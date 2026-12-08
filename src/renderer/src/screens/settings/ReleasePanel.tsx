import { useState, useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, toast } from '@renderer/design'
import { api } from '@renderer/lib/api'
import { navigate } from '@renderer/app/router'
import { validRepo, manifest } from '@shared/studyRelease'

import { repo, modes, changeMode, run, useUpdate } from './studyUpdates'
const page=(name:string)=>'https://github.com/'+name+'/releases'
export function ReleaseReminder(){
  const {t}=useTranslation('settings')
  const { mode, phase, version } = useUpdate()
  const [dismissed, dismiss] = useState('')
  useEffect(() => {
    if (api.remote || api.platform !== 'win32' || mode !== 'automatic') return
    const first = setTimeout(() => void run('auto'), 5000)
    const repeat = setInterval(() => void run('auto'), 6 * 3600 * 1000)
    return () => { clearTimeout(first); clearInterval(repeat) }
  }, [mode])
  if (phase !== 'ready' || !version || dismissed === version) return null
  return <div className="flex items-center justify-between gap-2 px-5 py-2 bg-fill2 t-footnote">
    <button className="underline" onClick={() => navigate({ name: 'settings', section: 'about' })}>{t('release.ready', { version })} · {t('release.details')}</button>
    <button onClick={() => dismiss(version)}>{t('release.later')}</button>
  </div>
}
export function ReleasePanel({current}:{current:string}){
  const {t}=useTranslation('settings')
  const { mode, phase, version } = useUpdate()
  const busy = phase === 'busy' || phase === 'downloading'
  const [local, setLocal] = useState('')
  const [text,setText]=useState('')
  const [show,setShow]=useState(false)
  const file=useRef<HTMLInputElement>(null)
  const windows = api.platform === 'win32'
  const report='StudyDesk '+current+' · '+(windows ? 'Windows x64' : api.platform === 'darwin' ? 'macOS' : api.platform)+'\n'+t('release.template')+'\n'+text.trim()
  if (api.remote) return null
  return <div className="mt-4 flex flex-col gap-3" data-release-panel>
    {windows && <fieldset className="rounded-xl border border-line p-3">
      <legend className="px-1 font-semibold">{t('release.mode')}</legend>
      {modes.map(value => <label key={value} className={'flex cursor-pointer items-start gap-3 rounded-lg p-3 ' + (mode === value ? 'bg-fill2' : '')}>
        <input type="radio" className="mt-1 accent-[var(--accent)]" name="study-update-mode" value={value}
          checked={mode === value} onChange={() => {setLocal(''); changeMode(value)}}/>
        <span><strong>{t('release.' + value)}</strong>
          <span className="block t-footnote text-text2">{t('release.' + value + 'Help')}</span></span>
      </label>)}
    </fieldset>}
    {windows && mode !== 'off' && <>
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" disabled={busy || !current} onClick={() => {setLocal('');void run('check')}}>{t('release.check')}</Button>
        <Button variant="secondary" disabled={busy || !current} onClick={() => file.current?.click()}>{t('release.local')}</Button>
        <input type="file" hidden ref={file} accept=".json" onChange={async e => {
          const f=e.target.files?.[0];e.target.value=''
          if (!f) return
          try {
            if(f.size > 8192) throw Error()
            const info=await manifest(await f.text())
            setLocal(info.version+' · SHA-256 '+info.sha256)
          } catch { setLocal(t('release.invalid')) }
        }}/>
        <button className="underline t-footnote" onClick={() => void api.invoke('app.openExternal',{url:page(repo)})}>{t('release.open')}</button>
      </div>
      {local && <p className="break-all t-footnote">{local}</p>}
      {phase !== 'idle' && <div role="status" className="rounded-lg bg-fill2 p-3 t-footnote break-words">
        <b>{t('release.' + phase, { version })}</b>
        {phase === 'available' && <Button variant="secondary" onClick={() => void run('download')}>{t('release.download')}</Button>}
        {phase === 'ready' && <><p className="my-2">{t('release.backup')}</p>
          <Button variant="secondary" onClick={() => void run('install')}>{t('release.install')}</Button></>}
      </div>}
    </>}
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
