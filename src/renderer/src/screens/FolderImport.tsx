import { displayFileName } from '@shared/displayFileName'
import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Dialog, Icon, toast } from '@renderer/design'
import { api } from '@renderer/lib/api'

export function FolderImport({ onFiles, disabled }: { onFiles: (paths: string[]) => void; disabled?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<File[]>([])
  const [selected, setSelected] = useState(new Set<File>())
  const [skipped, setSkipped] = useState(0)
  const { i18n } = useTranslation()
  const label = (zh: string, en: string, es: string) => i18n.language.startsWith('zh') ? zh : i18n.language.startsWith('es') ? es : en
  if (api.remote) return null
  const close = () => { setFiles([]); setSelected(new Set()) }
  const title = label('导入文件夹', 'Import folder', 'Importar carpeta')
  function choose(all: File[]) {
    const docs = all.filter(f => !f.webkitRelativePath.split('/').some(part => /^(?:\.|~\$|node_modules$|__MACOSX$)/i.test(part))
      && /\.(pdf|docx|pptx|xlsx|epub|md|markdown|txt|rtf|png|jpe?g|webp|gif|mp3|wav|m4a|mp4|mov)$/i.test(f.name))
    if (!docs.length) return toast.error(label('文件夹中没有支持的资料', 'No supported files in folder', 'No hay archivos compatibles'))
    setSkipped(all.length - docs.length)
    setFiles(docs)
    setSelected(new Set(docs.slice(0, 200)))
  }
  function submit() {
    try {
      const paths = files.filter(f => selected.has(f)).map(f => api.pathForFile(f))
      if (paths.some(p => !p)) throw Error()
      onFiles(paths)
      close()
    } catch { toast.error(label('无法读取路径，请重新选择文件夹', 'Choose the folder again', 'Vuelve a elegir la carpeta')) }
  }
  return <>
    <Button size="md" variant="ghost" disabled={disabled} icon={<Icon name="folder-open" size={15} />} onClick={() => input.current?.click()}>{title}</Button>
    <input hidden type="file" multiple {...{ webkitdirectory: '' }} ref={input} onChange={e => {
      const all = Array.from(e.currentTarget.files ?? [])
      e.currentTarget.value = ''
      choose(all)
    }} />
    <Dialog open={!!files.length} title={title} onClose={close}
      description={label('已选', 'Selected', 'Selección') + ' ' + selected.size + '/' + files.length + (skipped ? label(' · 已跳过 ', ' · Skipped ', ' · Omitidos ') + skipped : '') + (files.length > 200 ? label(' · 每批最多 200 份', ' · Max 200 per batch', ' · Máximo 200 por lote') : '')}
      footer={<>
        <Button variant="ghost" onClick={close}>{label('取消','Cancel','Cancelar')}</Button>
        <Button disabled={!selected.size || disabled} onClick={submit}>{label('导入','Import','Importar')}</Button>
      </>}>
      <Button variant="ghost" size="md" onClick={() => setSelected(new Set(selected.size ? [] : files.slice(0,200)))}>
        {selected.size ? label('清空选择','Clear selection','Quitar selección') : files.length > 200 ? label('选择前 200 份','Select first 200','Seleccionar 200') : label('全选','Select all','Seleccionar todo')}
      </Button>
      <div className="max-h-[45vh] overflow-y-auto">
        {files.map(f => <label key={f.webkitRelativePath} className="flex min-h-11 items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-fill1">
          <input type="checkbox" checked={selected.has(f)} disabled={!selected.has(f) && selected.size >= 200} onChange={() => {
            const next = new Set(selected)
            if (next.has(f)) next.delete(f)
            else next.add(f)
            setSelected(next)
          }} />
          <span className="t-callout break-all">{f.webkitRelativePath.split('/').map(displayFileName).join('/')}</span>
        </label>)}
      </div>
    </Dialog>
  </>
}

