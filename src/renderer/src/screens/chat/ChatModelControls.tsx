import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { useTranslation } from 'react-i18next'
import type { AIProviderView } from '@shared/ai/views'
import type { AssistantThread, ChatPreference } from '@shared/assistant/types'
import { navigate } from '@renderer/app/router'
import { aiClient } from '@renderer/lib/aiClient'
import { api } from '@renderer/lib/api'
import { Select, toast } from '@renderer/design'

interface Props {
  thread: AssistantThread | null
  setThread: Dispatch<SetStateAction<AssistantThread | null>>
  pending?: ChatPreference
  onPending?: (value?: ChatPreference) => void
}

export function ChatModelControls({ thread, setThread, pending, onPending }: Props) {
  const { t } = useTranslation('chat')
  const { t: settings } = useTranslation('settings')
  const [provider, setProvider] = useState<AIProviderView>()
  const [loaded, setLoaded] = useState(false)
  const [saving, setSaving] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => api.on('ai.changed', () => setRevision(n => n + 1)), [])
  useEffect(() => {
    let current = true
    aiClient.status().then(async status => {
      const choices = await aiClient.choices()
      if (current) setProvider(choices.find(p => p.id === status.resolved?.providerId))
    }).catch(() => { if (current) setProvider(undefined) }).finally(() => { if (current) setLoaded(true) })
    return () => { current = false }
  }, [revision])
  if (!thread && !onPending) return null
  const setup = <div className="mb-2 flex flex-wrap items-center gap-3 t-footnote text-text2">
    <button type="button" className="text-accent" onClick={() => navigate({ name: 'settings', section: 'ai' })}>
      {settings('ai.model')} · {t('chatModel.effort')} ↗︎
    </button>
    {loaded && <button type="button" onClick={() => setRevision(n => n + 1)}>{t('retry')}</button>}
  </div>
  if (!provider) return setup
  const preference = thread ? thread.preference : pending
  const pref = preference?.providerId === provider.id ? preference : undefined
  const models = provider.models ?? []
  const selected = models.find(m => m.id === pref?.model)
  const efforts = selected?.reasoningOptions ?? provider.reasoningOptions
  const inherited = models.find(m => m.id === provider.model)?.label || provider.model || t('chatModel.default')
  const globalEffort = efforts.find(o => o.value === provider.reasoning)?.label ?? efforts.find(o => o.value === 'auto')?.label
  const save = async (model?: string, reasoning?: string) => {
    if (saving) return
    setSaving(true)
    try {
      const preference: ChatPreference | undefined = model || reasoning ? { providerId: provider.id, model, reasoning } : undefined
      if (!thread) { onPending?.(preference); return }
      await api.invoke('chat.setPreference', { id: thread.id, preference: preference ?? null })
      setThread(prev => prev?.id === thread.id ? { ...prev, preference } : prev)
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setSaving(false)
    }
  }
  if (!models.length && !efforts.length && !preference) return setup
  const global = t('chatModel.global')
  const style = 'min-w-0 [&>button]:h-7! [&>button]:rounded-full! [&>button]:border-0! [&>button]:bg-transparent! [&>button]:shadow-none! [&>button]:px-2! [&>button]:gap-1! [&>button]:text-[13px]! [&>button:hover]:bg-fill2!'
  return (
    <div data-chat-model aria-busy={saving} className="mb-2 flex flex-wrap items-center gap-1 text-text2">
      {!!models.length && <div className="flex min-w-0 max-w-full items-center gap-1"><span className="t-footnote text-text3">{settings('ai.model')}</span><Select aria-label={settings('ai.model')} className={style + ' max-w-[180px]'}
        value={pref?.model || ''} placeholder={pref?.model}
        options={[{ value: '', label: inherited, hint: global }, ...models.map(m => ({ value: m.id, label: m.label, hint: m.id !== m.label ? m.id : undefined }))]}
        onChange={id => {
          const allowed = models.find(m => m.id === id)?.reasoningOptions ?? provider.reasoningOptions
          void save(id || undefined, allowed.some(o => o.value === pref?.reasoning) ? pref?.reasoning : undefined)
        }} /></div>}
      {!!efforts.length && <div className="flex min-w-0 max-w-full items-center gap-1"><span className="t-footnote text-text3">{t('chatModel.effort')}</span><Select aria-label={t('chatModel.effort')} className={style + ' max-w-[180px]'}
        value={pref?.reasoning || ''} placeholder={pref?.reasoning}
        options={[{ value: '', label: globalEffort || global, hint: global }, ...efforts.map(o => ({ value: String(o.value), label: o.label }))]}
        onChange={v => void save(pref?.model, v || undefined)} /></div>}
      {preference ? <button type="button" className="ml-auto shrink-0 rounded-full px-2 py-1 t-footnote text-accent hover:bg-fill2"
        title={t('chatModel.reset')} aria-label={t('chatModel.reset')} onClick={() => void save()}>
        {pref ? t('chatModel.local') : global} ↺
      </button> : <span className="ml-auto shrink-0 pr-2 t-footnote text-text3">{global}</span>}
    </div>
  )
}
