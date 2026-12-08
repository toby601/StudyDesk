// API 1. Optional fields depend on library grants. No Node.js or browser globals.
interface StudyDeskCourse {
  title?: string
  topics?: { title: string; summary: string }[]
  objectives?: string[]
  glossary?: { term: string; definition: string }[]
  notes?: Record<string, string>
  attempts?: { exerciseID: string; date: string; credit: number; hints: number }[]
  reviews?: { id: string; due: string }[]
}
interface StudyDeskResult {
  text: string
  state?: unknown
  rows?: { label: string; value: string; percent?: number }[]
}
declare const sdk: {
  event: 'command' | 'navigation' | 'note'
  note?: string
  page: string
  state: unknown
  courses: StudyDeskCourse[]
  settings: { compact: boolean; options: Record<string, string> }
}
