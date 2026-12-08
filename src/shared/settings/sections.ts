// Nombres de las secciones de Ajustes, en una sola fuente: los mismos textos que `settings.json → <sección>.title` (es/en).
// Los usan los mensajes del proceso principal, los prompts y las pruebas de los textos, para que «Ajustes → …» lleve
// siempre a una sección que existe. Si cambias un título en settings.json, cámbialo aquí (lo comprueba una prueba).
import { aiLocale, type AILocale } from '../ai/i18n'

export type SettingsSection = 'ai' | 'platforms' | 'memory' | 'plugins' | 'data' | 'about' | 'appearance' | 'general' | 'persistent' | 'devices'

export const SETTINGS_TITLE: Record<AILocale, string> = { es: 'Ajustes', en: 'Settings' }

export const SETTINGS_SECTION_NAMES: Record<SettingsSection, Record<AILocale, string>> = {
  ai: { es: 'Tu IA', en: 'Your AI' },
  platforms: { es: 'Tus plataformas', en: 'Your platforms' },
  plugins: { es: 'Complementos', en: 'Plugins' },
  memory: { es: 'Lo que StudyDesk recuerda', en: 'What StudyDesk remembers' },
  data: { es: 'Privacidad y datos', en: 'Privacy and data' },
  about: { es: 'Acerca de StudyDesk', en: 'About StudyDesk' },
  appearance: { es: 'Apariencia', en: 'Appearance' },
  general: { es: 'Idioma y avisos', en: 'Language and reminders' },
  persistent: { es: 'StudyDesk siempre activa', en: 'StudyDesk always on' },
  devices: { es: 'StudyDesk en tus dispositivos', en: 'StudyDesk on your devices' }
}

/** «Ajustes → Tu IA» / «Settings → Your AI» (en el idioma de la interfaz si no se indica otro). */
export function settingsPath(section: SettingsSection, lang: AILocale = aiLocale()): string {
  return `${SETTINGS_TITLE[lang]} → ${SETTINGS_SECTION_NAMES[section][lang]}`
}

/** Las dos versiones de la ruta, para escribir mensajes con `tr(…)`. */
export function settingsPaths(section: SettingsSection): { es: string; en: string } {
  return { es: settingsPath(section, 'es'), en: settingsPath(section, 'en') }
}
