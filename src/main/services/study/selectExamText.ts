/** Restrict the reference before any AI call. Never silently widen an invalid selection. */
export function selectExamText(text:string, range=''):string {
  if(!range.trim()) return text
  const match=/^\s*(\d{1,3})(?:\s*[-–—至]\s*(\d{1,3}))?\s*$/.exec(range)
  if(!match) throw Error('请填写连续题号，例如 10-12。')
  const first=Number(match[1]),last=Number(match[2]??match[1])
  if(!first || last<first || last-first>=20) throw Error('请选择 1 至 20 道连续题目。')
  const marks=[...text.matchAll(/^[ \t]*(?:Q(?:uestion)?\s*|第\s*)?(\d{1,3})[ \t]*(?:[.．、:：)）](?!\d)|题)/gim)]
  const selected:string[]=[]
  for(let n=first;n<=last;n++){
    const found=marks.filter(m=>Number(m[1])===n)
    if(found.length!==1) throw Error('无法唯一识别第 '+n+' 题，请检查原卷编号或导入所选题目的文字。')
    const pos=marks.indexOf(found[0])
    const next=marks[pos+1]
    if(next && Number(next[1])!==n+1 || !next && n<last) throw Error('题号不连续，请核对原卷。')
    selected.push(text.slice(found[0].index,next?.index).trim())
  }
  return selected.join('\n\n')
}
