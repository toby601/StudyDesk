import { expect, test } from 'vitest'
import type { SourceMeta } from '@shared/schema'
import { LectureRead } from './lectureCoverage'
import { selectLecture } from '../assistant/walkthrough'

test('cannot skip beginning, middle, tail, image or page inventory',()=>{
  const r=new LectureRead('x',3,'一二三四','v1',[2])
  r.read(2,2)
  expect(r.issue([])).toContain('offset=0')
  r.read(0,1)
  r.read(2,2)
  expect(r.issue([])).toContain('offset=1')
  r.read(1,2)
  expect(r.issue([])).toContain('offset=3')
  r.read(3,2)
  expect(r.issue([])).toContain('view_source_page')
  r.images.add(2)
  expect(r.issue(['[pp.1-4] Test'])).toContain('Invalid')
  expect(r.issue(['[p.1] Intro','[p.3] End'])).toContain('page: 2')
  expect(r.issue(['[p.1] Intro','[pp.2-3] End'])).toBeUndefined()
})
test('only inject a uniquely requested lecture',()=>{
  const docs=[8,22,220].map(n=>({kind:'pdf',title:'Physics',id:'day'+n+'-physics'} as SourceMeta))
  expect(selectLecture(docs,'从头讲解第22讲')).toBe(docs[1])
  expect(selectLecture(docs,'Teach lecture 8')).toBe(docs[0])
  expect(selectLecture(docs,'从头学习讲义')).toBeNull()
  expect(selectLecture(docs,'什么是压强')).toBeUndefined()
})
