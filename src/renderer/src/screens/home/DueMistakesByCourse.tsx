import { useTranslation } from 'react-i18next'
import type { HomeCourse } from '@shared/ipc/home'
import { navigate } from '@renderer/app/router'
import { Icon } from '@renderer/design'
import { showsAsSample } from '@renderer/lib/sample'
import { useRpc } from '@renderer/lib/useRpc'

export function DueMistakesByCourse({courses, exclude}: {courses: HomeCourse[]; exclude?: string}) {
  const { t } = useTranslation('home')
  const due = courses.filter(c => c.id !== exclude && !showsAsSample(c.id) && c.mistakes > 0)
    .sort((a,b) => b.mistakes - a.mistakes || a.title.localeCompare(b.title))
  if (!due.length) return null
  const label = t(exclude ? 'continueMistakes' : 'dueMistakesByCourse')
  return <section aria-label={label} className="mt-4 border-t border-rule pt-4">
    <h2 className="t-title2 text-text">{label}</h2>
    <ul className="mt-2 divide-y divide-line">
      {due.map(c => <li key={c.id}>
        <button type="button" className="flex w-full items-center gap-3 rounded-lg px-2 py-3 text-left hover:bg-fill1"
          onClick={() => navigate({name:'study', id:c.id, mode:'mistakes'})}>
          <span className="min-w-0 flex-1 t-callout">{c.title}</span>
          <span className="t-footnote text-text2">{t('mistakes',{count:c.mistakes})}</span>
          <Icon name="chevron-right" size={14} />
        </button>
      </li>)}
    </ul>
  </section>
}

export function OtherDueMistakes({courseId}: {courseId:string}) {
  const {data} = useRpc('home.summary',undefined,{events:['progress.changed','courses.changed']})
  return <DueMistakesByCourse courses={data?.courses ?? []} exclude={courseId} />
}
