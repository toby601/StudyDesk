import { randomBytes } from 'node:crypto'
import { basename, dirname, join } from 'node:path'
import { constants, copyFileSync, lstatSync, mkdirSync, rmdirSync, unlinkSync } from 'node:fs'
import { draftMaxBytes, draftPrefix, parseDraftFile } from '@shared/draftAttachment'
import { dataRoot } from './paths'
import { userFiles } from './userFiles'
import { AulaError } from './errors'
import { tr } from '@shared/ai/i18n'

const unavailable = () => new AulaError('file_not_allowed', tr('Adjunto no disponible. Vuelve a adjuntarlo.', 'Draft attachment unavailable. Please attach it again.'))
const root = () => join(dataRoot(), 'DraftAttachments')
function checkDir(path: string) {
  const stat = lstatSync(path)
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw unavailable()
}
function checkedFile(path: string) {
  const st = lstatSync(path)
  if (!st.isFile() || st.isSymbolicLink() || st.size > draftMaxBytes) throw unavailable()
  return st
}

// Called only by the trusted desktop File picker/drop bridge.
export function snapshotDraftFile(source: string): string {
  userFiles.check([source])
  const original = checkedFile(source)
  const id = randomBytes(16).toString('hex')
  const name = basename(source)
  const token = draftPrefix + id + '/' + name
  if (!parseDraftFile(token)) throw unavailable()
  const base = root()
  mkdirSync(base, { recursive: true, mode: 0o700 })
  checkDir(base)
  const dir = join(base, id)
  mkdirSync(dir, { mode: 0o700 })
  const target = join(dir, name)
  try {
    copyFileSync(source, target, constants.COPYFILE_EXCL)
    if (checkedFile(target).size !== original.size) throw unavailable()
    return token
  } catch (e) {
    try { unlinkSync(target) } catch { /* copy failed */ }
    try { rmdirSync(dir) } catch { /* non-empty */ }
    throw e
  }
}

export function draftPath(token: string): string {
  try {
    const info = parseDraftFile(token)
    if (!info) throw unavailable()
    const base = root()
    const dir = join(base, info.id)
    checkDir(base)
    checkDir(dir)
    const file = join(dir, info.name)
    if (checkedFile(file).nlink !== 1) throw unavailable()
    return file
  } catch { throw unavailable() }
}

export function releaseDraftFile(token: string) {
  try {
    const file = draftPath(token)
    unlinkSync(file)
    rmdirSync(dirname(file))
  } catch { /* missing or unsafe: never follow links or remove recursively */ }
}

export function releaseProcessedDraft(path?: string) {
  if (!path || !/^[a-f0-9]{32}$/.test(basename(dirname(path)))) return
  if (dirname(dirname(path)) === root()) releaseDraftFile(draftPrefix + basename(dirname(path)) + '/' + basename(path))
}
