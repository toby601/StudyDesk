import { useTranslation } from 'react-i18next'
import { Select } from '@renderer/design'
import { useSettings } from '@renderer/lib/settings'
import type { AppLanguageCode } from '@shared/settings'

export function InterfaceLanguage() {
  const {t} = useTranslation('settings')
  const value = useSettings(s => s.settings?.general.language ?? 'system')
  const update = useSettings(s => s.update)
  return <Select<AppLanguageCode> label={t('general.language')} value={value}
    onChange={language => void update({general:{language}})}
    options={[
      {value:'system',label:t('general.languageSystem')},
      {value:'zh',label:'简体中文'},
      {value:'en',label:'English'},
      {value:'es',label:'Español'}
    ]} />
}
