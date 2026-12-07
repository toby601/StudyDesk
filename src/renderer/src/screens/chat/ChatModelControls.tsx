import { useEffect, useState, type Dispatch, type SetStateAction } from 'react'
import { useTranslation } from 'react-i18next'
import type { AIProviderView } from '@shared/ai/views'
import type { AssistantThread, ChatPreference } from '@shared/assistant/types'
import { aiClient } from '@renderer/lib/aiClient'
import { api } from '@renderer/lib/api'
import { Select, toast } from '@renderer/design'

interface Props {
  thread: AssistantThread | null
  setThread: Dispatch<SetStateAction<AssistantThread | null>>
  onCreate?: (thread: AssistantThread) => void
}

export function ChatModelControls({ thread, setThread, onCreate }: Props) {
  const { t } = useTranslation('chat')
  const { t: settings } = useTranslation('settings')
  const [provider, setProvider] = useState<AIProviderView>()
  const [saving, setSaving] = useState(false)
  const [revision, setRevision] = useState(0)
  useEffect(() => api.on('ai.changed', () => setRevision(n => n + 1)), [])
  useEffect(() => {
    let current = true
    Promise.all([aiClient.status(), aiClient.choices()]).then(([status, choices]) => {
      if (current) setProvider(choices.find(p => p.id === status.resolved?.providerId))
    }).catch(() => { if (current) setProvider(undefined) })
    return () => { current = false }
  }, [revision])
  if (!provider || (!thread && !onCreate)) return null
  const pref = thread?.preference?.providerId === provider.id ? thread.preference : undefined
  const models = provider.models ?? []
  const selected = models.find(m => m.id === pref?.model)
  const efforts = selected?.reasoningOptions ?? provider.reasoningOptions
  const inherited = models.find(m => m.id === provider.model)?.label || provider.model || t('chatModel.default')
  const globalEffort = efforts.find(o => o.value === provider.reasoning)?.label ?? efforts.find(o => o.value === 'auto')?.label
  const save = async (model?: string, reasoning?: string) => {
    if (saving) return
    setSaving(true)
    try {
      const target = thread ?? await api.invoke('chat.newThread', undefined)
      const preference: ChatPreference | undefined = model || reasoning ? { providerId: provider.id, model, reasoning } : undefined
      await api.invoke('chat.setPreference', { id: target.id, preference: preference ?? null })
      if (!thread) onCreate?.({ ...target, preference })
      else setThread(prev => prev?.id === target.id ? { ...prev, preference } : prev)
    } catch (e) {
      toast.error((e as Error).message)
    } finally {
      setSaving(false)
    }
  }
  if (!models.length && !efforts.length && !thread?.preference) return null
  const global = t('chatModel.global')
  const style = 'min-w-0 [&>button]:h-7! [&>button]:rounded-full! [&>button]:border-0! [&>button]:bg-transparent! [&>button]:shadow-none! [&>button]:px-2! [&>button]:gap-1! [&>button]:text-[13px]! [&>button:hover]:bg-fill2!'
  return (
    <div data-chat-model aria-busy={saving} className="mb-1 flex items-center gap-0.5 text-text2">
      {!!models.length && <Select aria-label={settings('ai.model')} className={style + ' max-w-[53%]'}
        value={pref?.model || ''} placeholder={pref?.model}
        options={[{ value: '', label: inherited, hint: global }, ...models.map(m => ({ value: m.id, label: m.label, hint: m.id !== m.label ? m.id : undefined }))]}
        onChange={id => {
          const allowed = models.find(m => m.id === id)?.reasoningOptions ?? provider.reasoningOptions
          void save(id || undefined, allowed.some(o => o.value === pref?.reasoning) ? pref?.reasoning : undefined)
        }} />}
      {!!efforts.length && <Select aria-label={t('chatModel.effort')} className={style + ' max-w-[32%]'}
        value={pref?.reasoning || ''} placeholder={pref?.reasoning}
        options={[{ value: '', label: globalEffort || global, hint: global }, ...efforts.map(o => ({ value: String(o.value), label: o.label }))]}
        onChange={v => void save(pref?.model, v || undefined)} />}
      {thread?.preference ? <button type="button" className="ml-auto shrink-0 rounded-full px-2 py-1 t-footnote text-accent hover:bg-fill2"
        title={t('chatModel.reset')} aria-label={t('chatModel.reset')} onClick={() => void save()}>
        {pref ? t('chatModel.local') : global} ↺
      </button> : <span className="ml-auto shrink-0 pr-2 t-footnote text-text3">{global}</span>}
    </div>
  )
}
