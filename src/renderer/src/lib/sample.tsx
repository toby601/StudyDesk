// Los cursos de ejemplo que trae Aula se marcan como tales («Ejemplo»): quien acaba de instalarla no debe creer que el examen
// de muestra es suyo (A4-P1-1). En el modo demostración (capturas y vídeo) hacen de cursos del estudiante y no se marcan.
import { useTranslation } from 'react-i18next'
import { isSampleCourse } from '@shared/samples'
import { cx } from '@renderer/design'
import i18n from '@renderer/i18n'
import { isDemo } from './demo'

/** ¿Se marca este curso como ejemplo? */
export function showsAsSample(id: string | null | undefined): boolean {
  return isSampleCourse(id) && !isDemo()
}

const sampleLabels: Record<string, string> = {
  'Exam #2 · MATH 101': 'MATH 101 · 第二次考试',
  'Exam #2 — Trigonometry': '第二次考试 · 三角学',
  'Exam #2 · Trigonometry': '第二次考试 · 三角学',
  'The forgetting curve and spaced review': '遗忘曲线与间隔复习',
  'Retrieval practice': '主动回忆练习',
  'Reference angles and degrees-minutes': '参考角与度分表示法',
  'Exact degree–radian conversion': '角度与弧度的精确换算',
  'Arc length & sector area applications': '弧长与扇形面积的应用',
  'Exact values of the six trig functions': '六种三角函数的精确值',
  'Unit-circle coordinates and arc distance t': '单位圆坐标与弧长参数 t',
  'Finding angles with a calculator': '用计算器求角度',
  'Graphs of sine and cosine': '正弦与余弦函数图像',
  'Amplitude, period & phase shift': '振幅、周期与相移',
  'Studying in a way that works': '有效学习的方法',
  'The techniques with the most evidence, and how Aula uses them': '了解有研究依据的学习方法，以及如何在 StudyDesk 中使用它们',
  'Why you forget and how to stop it.': '为什么会遗忘，以及如何延缓遗忘。',
  'Answering without looking teaches more than rereading.': '先独立回忆答案，比反复重读更有助于记忆。',
  'Angles and their measure': '角与角的度量',
  'Reference angles, degrees and radians, arcs and sectors': '参考角、角度与弧度、弧与扇形',
  'The six functions and the unit circle': '六种三角函数与单位圆',
  'Exact values, terminal points and inverse functions': '精确值、终边上的点与反函数',
  'Key points, amplitude, period and phase shift': '关键点、振幅、周期与相移',
  'Trigonometry': '三角学',
  'Welcome to Aula': '欢迎使用 StudyDesk',
  'Learning how to learn': '学习方法入门',
}
export function sampleLabel(id: string | null | undefined, text: string): string {
  return i18n.language?.startsWith('zh') && showsAsSample(id) ? sampleLabels[text] ?? text : text
}

export function samplePlanText(id: string, text: string): string {
  if (!i18n.language?.startsWith('zh') || !showsAsSample(id)) return text
  for (const [source, translated] of Object.entries(sampleLabels)) text = text.replaceAll(source, translated)
  return text.replaceAll(' 分) and “', ' 分)和“')
}

/** La cápsula «Ejemplo», junto al título de un curso de ejemplo. */
export function SampleTag({ className }: { className?: string }) {
  const { t } = useTranslation('common')
  return (
    <span title={t('sample.hint')} className={cx('inline-flex h-[18px] shrink-0 items-center rounded-full bg-fill2 px-1.5 text-[11px] font-semibold leading-none text-text2 whitespace-nowrap', className)}>
      {t('sample.tag')}
    </span>
  )
}
