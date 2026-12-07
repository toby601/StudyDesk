import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '@renderer/lib/api'
import { Button } from '@renderer/design'
import { RichText } from '@renderer/lib/RichText'

export function WrittenTools({locked,value,append}:{locked:boolean;value:string;append:(s:string)=>void}){
  const {i18n}=useTranslation()
  const l=(zh:string,en:string,es:string)=>i18n.language.startsWith('zh')?zh:i18n.language.startsWith('es')?es:en
  const [busy,setBusy]=useState(false)
  const [draft,setDraft]=useState('')
  const [error,setError]=useState('')
  const [photo,setPhoto]=useState('')
  async function read(file:File){
    setBusy(true);setError('');setDraft('');setPhoto('')
    try{
      if(file.size>8*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type)) throw Error('PNG / JPG / WebP · 8 MB')
      const url=await new Promise<string>((ok,fail)=>{const r=new FileReader();r.onerror=()=>fail(Error('Image read failed'));r.onload=()=>ok(String(r.result));r.readAsDataURL(file)})
      setPhoto(url)
      setDraft(await api.invoke('study.readWork',{base64:url.split(',')[1],mediaType:file.type}))
    }catch(e){setError((e as Error).message);setPhoto('')}finally{setBusy(false)}
  }
  return <div className="grid gap-2 px-1 t-footnote text-text2" data-written-tools>
    <div className="flex flex-wrap gap-3 items-center">
      {!api.remote && <label className="cursor-pointer rounded-lg bg-sunken px-3 py-2 font-medium text-text">{busy?l('识别中…','Reading…','Leyendo…'):l('识别手写图片','Read handwriting','Leer manuscrito')}
        <input type="file" hidden disabled={busy||locked||!!draft} accept="image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file)void read(file);e.target.value=''}}/>
      </label>}
      <span>{l('公式示例','Formula','Fórmula')} <code>$PV=nRT$</code></span>
    </div>
    {!api.remote && <span>{l('选图后将原图发给当前 AI。请核对符号和单位，只有确认后的文字计入答案。','The selected image goes to your AI. Only confirmed text is graded.','La imagen se enviará a tu IA. Solo se evalúa el texto confirmado.')}</span>}
    {error && <p role="alert" className="text-danger">{error}</p>}
    {photo && <img src={photo} className="max-h-64 max-w-full object-contain" alt={l('待核对的手写稿','Handwriting','Manuscrito')}/>}
    {draft!=='' && <div className="grid gap-2 rounded-xl bg-sunken p-3">
      <textarea data-transcription className="min-h-32 w-full rounded-lg bg-surface p-2 text-text" value={draft} disabled={locked} onChange={e=>setDraft(e.target.value||' ')}/>
      <div className="flex gap-2"><Button variant="primary" disabled={locked||!draft.trim()||value.length+draft.length+1>20000} onClick={()=>{append(draft.trim());setDraft('');setPhoto('')}}>{l('确认并追加到答案','Append to answer','Añadir a la respuesta')}</Button>
      <Button variant="ghost" onClick={()=>{setDraft('');setPhoto('')}}>{l('取消','Cancel','Cancelar')}</Button></div>
    </div>}
    {value.includes('$') && <details><summary className="cursor-pointer">{l('预览公式','Preview math','Ver fórmulas')}</summary><RichText text={value}/></details>}
  </div>
}