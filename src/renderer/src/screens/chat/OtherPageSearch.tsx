import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { DocumentPageText } from '@shared/documents'
import { compareQuote, type SnippetPart } from './compareQuote'

type PageHit = { page: number; snippets: SnippetPart[][]; hasMore: boolean }

export function OtherPageSearch({ pages, citedPage, quote, onOpen }: {
  pages: DocumentPageText[]
  citedPage: number
  quote: string
  onOpen(page: number): void
}) {
  const { t } = useTranslation('chat')
  const [started, setStarted] = useState(false)
  const [hits, setHits] = useState<PageHit[]>()

  useEffect(() => {
    if (!started) return
    const found: PageHit[] = []
    let index = 0
    let timer: ReturnType<typeof setTimeout>
    // Yield between batches so typing or closing the checker can cancel a long search.
    const nextBatch = () => {
      const start = performance.now()
      while (index < pages.length) {
        const page = pages[index++]
        if (page.number !== citedPage && page.text) {
          const match = compareQuote(page.text, quote, { continuousOnly: true })
          if ((match.status === 'exact' || match.status === 'excerpt') && match.snippet) {
            found.push({ page: page.number, snippets: [match.snippet], hasMore: false })
          } else if (match.status === 'ambiguous') {
            found.push({ page: page.number, snippets: match.snippets, hasMore: match.hasMore })
          }
        }
        if (performance.now() - start >= 12) break
      }
      if (index < pages.length) timer = setTimeout(nextBatch, 0)
      else setHits(found)
    }
    timer = setTimeout(nextBatch, 0)
    return () => clearTimeout(timer)
  }, [started, pages, citedPage, quote])

  if (!started) return <button type="button" className="mt-2 text-accent underline" onClick={() => setStarted(true)}>
    {t('quoteCheck.searchPages')}
  </button>
  if (!hits?.length) return <p role="status">{t(hits ? 'quoteCheck.noOtherPage' : 'quoteCheck.searchingPages')}</p>
  return <ul className="my-2 max-h-64 space-y-2 overflow-y-auto">
    {hits.map(hit => <li key={hit.page}>
      <button type="button" className="text-accent underline" onClick={() => onOpen(hit.page)}>
        {t('quoteCheck.openMatchedPage', { n: hit.page })}
      </button>
      {hit.snippets.map((snippet, i) => <p key={i} className="my-1 whitespace-pre-wrap break-words">
        {snippet.map((part, j) => part.matched
          ? <mark key={j} className="rounded-sm bg-accent-wash font-semibold text-text">{part.text}</mark>
          : part.text)}
      </p>)}
      {hit.hasMore && <p>{t('quoteCheck.moreMatches', { limit: hit.snippets.length })}</p>}
    </li>)}
  </ul>
}
