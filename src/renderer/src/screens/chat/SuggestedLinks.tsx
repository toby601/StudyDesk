import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, toast } from '@renderer/design'
import { api } from '@renderer/lib/api'
import { noteLink } from '@shared/knowledge'

export function SuggestedLinks({ text }: { text: string }) {
  if (api.remote) return null
  const pairs = new Map<string, string[]>()
  for (const line of text.split('\n')) {
    const links = line.match(/\[\[[^\[\]\n]{1,300}::[^\[\]\n]{1,80}\]\]/g)
    if (links?.length === 2 && links[0] !== links[1]) pairs.set(links.join(' → '), links)
    if (pairs.size === 3) break
  }
  return <>{Array.from(pairs, ([label, links]) => <Suggestion key={label} links={links} />)}</>
}

function Suggestion({ links }: { links: string[] }) {
  const { t } = useTranslation('settings')
  const [busy, setBusy] = useState(false)
  const [preview, setPreview] = useState<{ id: string; title: string; before: string; after: string; applied: boolean }>()
  async function act() {
    setBusy(true)
    try {
      const index = await api.invoke('notes.knowledge', { query: '' })
      const [source, target] = links.map(link => index.nodes.findIndex(n => noteLink('', n) === link))
      const a = index.nodes[source], b = index.nodes[target]
      if (!a || !b || a.id === b.id) throw Error(t('plugins.badPair'))
      if (!preview?.applied && index.edges.some(([from, to]) => from === source && to === target))
        throw Error(t('plugins.linkExists'))
      const { id, title } = a
      if (!preview) {
        const { text } = await api.invoke('notes.view', { id, title })
        setPreview({ id, title, before: text, after: text + (text ? '\n\n' : '') + noteLink(id, b), applied: false })
      } else {
        const undo = preview.applied
        await api.invoke('notes.change', { id, title, action: 'apply', expected: undo ? preview.after : preview.before,
          text: undo ? preview.before : preview.after })
        setPreview(undo ? undefined : { ...preview, applied: true })
        toast.success(t(undo ? 'plugins.undone' : 'plugins.savedNote'))
      }
    } catch (e) {
      setPreview(undefined)
      toast.error((e as Error).message)
    } finally { setBusy(false) }
  }
  return <section data-suggestion className="my-2 space-y-2 rounded-xl border border-line p-3 t-footnote">
    <p className="break-all">{links.join(' → ')}</p>
    {preview && !preview.applied && <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all">{preview.after}</pre>}
    <Button size="sm" disabled={busy} onClick={() => void act()}>
      {t(preview?.applied ? 'plugins.undoNote' : preview ? 'plugins.acceptLink' : 'plugins.previewNote')}
    </Button>
    {preview && !preview.applied && <Button variant="ghost" size="sm" disabled={busy} onClick={() => setPreview(undefined)}>
      {t('plugins.cancelNote')}
    </Button>}
  </section>
}
