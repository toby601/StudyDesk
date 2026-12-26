import { createHash } from 'node:crypto'
import { loadSourcePages } from '../ingest/sourceStore'
import type { SourceMeta } from '@shared/schema'

export function lectureText(directory: string, source: SourceMeta) {
  const stored = loadSourcePages(directory, source.id)
  if (!stored?.pages.length) return
  const pages = [...stored.pages].sort((a,b)=>a.number-b.number)
  const missing: number[] = []
  const uncertain: number[] = []
  const byNumber = new Map(pages.map(p=>[p.number,p]))
  const count = Math.max(source.pages, pages.length, pages.at(-1)?.number ?? 0)
  if (count > 100000) throw Error('讲义页数异常，请检查原件。')
  for(let i=1;i<=count;i++){
    const page=byNumber.get(i)
    if(!page?.text.trim()) missing.push(i)
    else if(page.lowConfidence || page.text.trim().length<15) uncertain.push(i)
  }
  const text=pages.map(p=>'[p.'+p.number+'] '+p.text).join('\n')
  const fingerprint=createHash('sha256').update('coverage-v1:'+count+':'+text).digest('hex')
  return {text,count,missing,uncertain,fingerprint}
}

export class LectureRead {
  private cursor=0
  readonly images=new Set<number>()
  readonly chars: string[]
  constructor(readonly id:string, readonly count:number, text:string, readonly fingerprint:string, readonly requiredImages:number[]=[] ) {
    this.chars=Array.from(text)
  }
  read(offset:number, limit:number) {
    const end=Math.min(this.chars.length,offset+limit)
    if(offset<=this.cursor) this.cursor=Math.max(this.cursor,end)
    return {text:this.chars.slice(offset,end).join(''),total_chars:this.chars.length,truncated:end<this.chars.length,
      ...(end<this.chars.length?{next_offset:end}:{}),verified_through:this.cursor}
  }
  issue(topics:string[]):string|undefined {
    if(this.cursor<this.chars.length) return 'Read the remaining lecture text with read_source, source_id='+this.id+', offset='+this.cursor+', max_chars=12000, no page or chunk filters. Follow next_offset.'
    const unviewed=this.requiredImages.filter(p=>!this.images.has(p))
    if(unviewed.length) return 'Use view_source_page for these pages without readable text first: '+unviewed.join(', ')
    const covered=new Set<number>()
    for(const topic of topics){
      const m=/^\[p(?:p)?\.\s*(\d+)(?:\s*[-–—]\s*(\d+))?\]\s*\S/i.exec(topic)
      if(!m) return 'Each topic must start with [p.1] or [pp.2-5] and include its substantive title.'
      const lo=Number(m[1]),hi=Number(m[2]??m[1])
      if(lo<1||hi<lo||hi>this.count||hi-lo>=12) return 'Invalid page range. Use at most 12 consecutive pages per topic, within pages 1-'+this.count+'.'
      for(let i=lo;i<=hi;i++) covered.add(i)
    }
    for(let i=1;i<=this.count;i++) if(!covered.has(i)) return 'Incomplete topic inventory. First unaccounted page: '+i+'. Include every page, including covers and appendices.'
  }
}
