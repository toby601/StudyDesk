import { api } from './lib/api'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'
import './i18n'
import { App } from './app/App'
import { ErrorBoundary } from './app/ErrorBoundary'
import { setIconResolver } from './design/pixel/resolve'
import { CourseIconCatalog } from '@shared/schema/courseIcons'
import { installPowerPolicy } from './lib/power'
import { installAIConsent } from './lib/aiConsent'

// Iconos de cursos antiguos o inventados por la IA → el pixel-art del catálogo (por asignatura y título)
document.documentElement.dataset.palette = localStorage.getItem('studydesk.palette') ?? 'auto'
setIconResolver((icon, hint) => CourseIconCatalog.resolve(icon, hint))
// lo ambiental se queda quieto cuando la ventana no se ve o nadie la usa (J4-1)
installPowerPolicy()
// en un dispositivo, nada va a la IA sin el aviso de la IA de terceros (antes de pintar ninguna pantalla)
installAIConsent()

async function hydrateLibrary() {
  if (api.remote) return
  const entries = await api.invoke('data.draftImport', {})
  if (!entries) return
  for (const [key, value] of entries) localStorage.setItem(key, value)
  await api.invoke('data.draftImport', { ack: true })
}
void hydrateLibrary().catch(() => window.alert('草稿恢复失败，备份仍保留。请检查本机存储后重启。')).finally(() => createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary root>
      <App />
    </ErrorBoundary>
  </StrictMode>
))
