import { UntrustedFence } from '@engine/base/untrustedFence'
import type { SourceMeta } from '@shared/schema'
import { lectureText } from '../tools/lectureCoverage'

export function selectLecture(sources: SourceMeta[], question: string) {
  if (!/(讲解|带我|学习|从头|完整|逐页|讲讲|teach|walk me through|explain)/i.test(question) ||
      !/(讲义|课件|第\s*\d+\s*讲|逐页|lecture|slides|ppt|pdf)/i.test(question)) return
  const docs = sources.filter(s => /^(pdf|pptx)$/i.test(s.kind))
  const num = /(?:第\s*(\d+)\s*讲|lecture\s*#?\s*(\d+))/i.exec(question)
  const named = num ? docs.filter(s =>
    new RegExp('(?:第|lecture|lec|day|讲义)[ _-]*0*'+Number(num[1] ?? num[2])+'(?!\\d)','i').test(s.title+' '+s.id+' '+(s.filename ?? ''))
  ) : docs.filter(s => s.title && question.toLowerCase().includes(s.title.toLowerCase()))
  if (named.length===1) return named[0]
  if (!num && docs.length===1) return docs[0]
  return null
}

export function walkthrough(directory:string, sources:SourceMeta[], question:string, compact=false) {
  const source = selectLecture(sources, question)
  if (source===undefined) return ''
  if (!source) return '\nConfirm the exact lecture with the student before teaching if ambiguous. Never guess from the course summary.'
  const data = source.status==='ready' && lectureText(directory,source)
  if (!data) return '\nLecture text unavailable. Tell the student and request the original before claiming coverage.'
  const full = data.text.length <= (compact ? 6000 : 32000)
  return '\nLecture pages 1-'+data.count+'. '+(full?'Extracted text follows.':'Text NOT included. Read the original sequentially with read_course_material before teaching each section.')+
    ' Missing text pages: '+(data.missing.join(',')||'none')+'. Check images/uncertain pages: '+(data.uncertain.join(',')||'none')+
    '. For whole lectures give a page-indexed outline first, then explain in order. Track taught vs pending pages, flag unreadable content, never infer full coverage. For a narrow question answer only that part.\n'+
    UntrustedFence.wrap(full?data.text:source.title,'material',[['source_id',source.id]])
}
