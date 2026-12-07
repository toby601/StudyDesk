import { createHash } from 'node:crypto'
import { createReadStream, lstatSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { IDs } from '@engine/base/ids'
import type { Pack, SourceMeta } from '@shared/schema'
import { SafePath } from './safePath'

export interface AnnotationTransfer {
  files: string[]
  unmatched: boolean
}

function original(root: string, source: SourceMeta | undefined): string | undefined {
  if (!source?.filename || !SafePath.isComponent(source.id) || !SafePath.isComponent(source.filename)) return
  const file = join(root, 'sources', source.id, source.filename)
  if (SafePath.isInside(file, root) && lstatSync(file, { throwIfNoEntry: false })?.isFile()) return file
}

async function digest(file: string): Promise<string> {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(file)) hash.update(chunk)
  return hash.digest('hex')
}

// A page number and its highlight rectangles are valid only for the same original document.
export async function planAnnotations(oldDir: string, oldPack: Pack, newDir: string, newPack: Pack): Promise<AnnotationTransfer> {
  const plan: AnnotationTransfer = { files: [], unmatched: false }
  const folder = join(oldDir, 'annotations')
  if (!lstatSync(folder, { throwIfNoEntry: false })?.isDirectory()) return plan
  for (const entry of readdirSync(folder, { withFileTypes: true })) {
    if (!entry.isFile() || entry.name.startsWith('.') || !entry.name.endsWith('.json')) continue
    const matchesName = (s: SourceMeta) => IDs.slug(s.id, 80) + '.json' === entry.name
    const before = oldPack.sources.filter(matchesName)
    const after = newPack.sources.filter(matchesName)
    if (before.length === 1 && after.length === 1 && before[0].id === after[0].id) {
      const a = original(oldDir, before[0])
      const b = original(newDir, after[0])
      if (a && b && lstatSync(a).size === lstatSync(b).size && await digest(a) === await digest(b)) {
        plan.files.push(entry.name)
        continue
      }
    }
    plan.unmatched = true
  }
  return plan
}
