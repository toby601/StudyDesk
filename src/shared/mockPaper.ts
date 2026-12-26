export const paperKinds = ['any','choice','numeric','expression','equation','short','truefalse','cloze','multi','matching','ordering','set','interval','point','label','chem','open'] as const
export type PaperPart = { generated?: import('./simulation').Question[]; title: string; kind: string; count: number; level: number; points: number; skills: string[]; ids?: string[] }
export type Paper = { reviewNotes?:string; simulation?: boolean; minutes: number; parts: PaperPart[] }
const numberIn = (v: number, max: number, min = 1) => Number.isInteger(v) && v >= min && v <= max
const ids = (v: unknown) => Array.isArray(v) && v.length <= 1000 && v.every(x => typeof x === 'string' && x.length <= 200)
export function validPaper(p: Paper): boolean {
  return !!p && numberIn(p.minutes, 600) && Array.isArray(p.parts) && p.parts.length > 0 && p.parts.length <= 30 &&
    p.parts.every(x => x && typeof x.title === 'string' && !!x.title.trim() && x.title.length <= 100 &&
      paperKinds.some(k => k === x.kind) && numberIn(x.count, 100) && numberIn(x.level, 3, 0) && numberIn(x.points, 1000) &&
      ids(x.skills) && (!x.ids || ids(x.ids))) && p.parts.reduce((n,x) => n+x.count,0) <= 200
}
// Written bank answers require an explicit written section (and AI at submission).
export function paperKindMatches(requested:string, actual:string) {
  return actual === 'open' ? requested === 'short' || requested === 'open' : requested === 'any' || requested === actual
}
export function matchPaper<T extends {id:string;skillID:string;level:number}>(paper: Paper, refs: T[], kind: (r:T)=>string) {
  if (!validPaper(paper)) throw Error('请检查时长、分区标题、题量和分值。最多 30 个分区、200 道题。')
  const groups = paper.parts.map(p => refs.filter(r => (!p.skills.length || p.skills.includes(r.skillID)) &&
    (!p.ids?.length || p.ids.includes(r.id)) && (!p.level || r.level === p.level) && paperKindMatches(p.kind,kind(r))))
  const slots = paper.parts.flatMap((p, i) => Array<number>(p.count).fill(i))
  const used = new Map<string, number>()
  const chosen: T[] = []
  function take(slot:number, visited:Set<string>):boolean {
    for (const r of groups[slots[slot]]) {
      if (visited.has(r.id)) continue
      visited.add(r.id)
      const previous = used.get(r.id)
      if (previous === undefined || take(previous, visited)) {
        used.set(r.id,slot)
        chosen[slot]=r
        return true
      }
    }
    return false
  }
  for (let i=0;i<slots.length;i++) if (!take(i,new Set())) {
    const s = slots[i]
    throw Error('「'+paper.parts[s].title+'」可匹配 '+groups[s].length+' 题，无法无重复组卷。请调整题量、范围、题型或难度。')
  }
  return groups.map((_,i)=>chosen.filter((_r,k)=>slots[k]===i))
}
