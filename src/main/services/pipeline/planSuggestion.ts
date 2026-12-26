import { AulaError } from '../errors'

export function parseSuggestion(text:string, ids:string[]) {
  const invalid=()=>new AulaError('invalid_args','AI 未返回有效的章节计划，请重试。 / Invalid AI plan. Please retry.')
  let raw:unknown
  try { raw=JSON.parse(text.trim().replace(/^\x60{3}(?:json)?\s*/i,'').replace(/\x60{3}$/,'')) } catch { throw invalid() }
  if(!raw || typeof raw!=='object') throw invalid()
  const x=raw as Record<string,unknown>
  if(typeof x.title!=='string'||!x.title.trim()||typeof x.reason!=='string'||!x.reason.trim()||
    !Array.isArray(x.order)||!Array.isArray(x.gaps)||x.gaps.some(g=>typeof g!=='string')||
    x.order.some(n=>!Number.isInteger(n)||n<1||n>ids.length)||new Set(x.order).size!==x.order.length) throw invalid()
  const gaps=x.gaps.map(g=>String(g).trim().slice(0,180)).filter(Boolean)
  if(!x.order.length&&!gaps.length) throw invalid()
  return {title:x.title.trim().slice(0,80),skills:x.order.map(n=>ids[n-1]),reason:x.reason.trim().slice(0,650),gaps}
}
