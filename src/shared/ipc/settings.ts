import type { AppSettings, SettingsPatch } from '../settings'

declare module './contract' {
  interface RpcMethods {
    'settings.get': { args: void; result: AppSettings }
    'settings.update': { args: SettingsPatch; result: AppSettings }
    /** Los idiomas preferidos del sistema («de-DE», «en-US»…): con «Idioma de los cursos nuevos» en «auto» manda el primero que Aula escribe. */
    'settings.systemLanguages': { args: void; result: string[] }
    /** «Exportar todo»: elige dónde y guarda un .zip de la carpeta de datos (sin claves ni cookies). null = cancelado. */
    'extensions.online': { args: void; result: { id: string; version: string; command: string; description: string; permissions: string[]; events: string[]; url: string; sha256: string }[] }
    'extensions.list': { args: void; result: { id: string; command: string; rollback: string; version: string; description: string; options: { key: string; label: string; choices: string[] }[]; values: Record<string, string>; theme: string; compact: boolean; permissions: string[]; grants: string[]; events: string[]; enabled: boolean }[] }
    'extensions.manage': { args: { permission?: string; key?: string; action: 'online' | 'update' | 'rollback' | 'github' | 'catalog' | 'option' | 'theme' | 'compact' | 'grant' | 'revoke' | 'install' | 'enable' | 'disable' | 'remove'; id: string }; result: void }
    'extensions.run': { args: { id: string; event: 'command' | 'navigation'; page: string }; result: { text: string; rows: { label: string; value: string; percent?: number }[] } }
    'data.plugins': { args: void; result: { manifest: { id: string; sections: string[]; format: string }; enabled: boolean }[] }
    'data.managePlugin': { args: { action: 'install' | 'enable' | 'disable' | 'remove'; id: string }; result: void }
    'data.vault': { args: { custom: boolean; pluginId?: string }; result: { path: string; count: number } | null }
    'data.folderLibrary': { args: { create: boolean }; result: string | null }
    'data.copyLibrary': { args: void; result: string | null }
    'data.libraries': { args: void; result: { current: string; ids: string[]; locations: Record<string, string> } }
    'data.restoreLibrary': { args: void; result: string | null }
    'data.selectLibrary': { args: { id: string }; result: void }
    'data.draftImport': { args: { ack?: boolean }; result: [string, string][] | null }
    'data.exportAll': { args: void; result: { path: string } | null }
    /** «Borrar todos los datos»: Aula se reinicia y vacía su carpeta de datos antes de leer nada. */
    'data.deleteAll': { args: void; result: void }
  }
  interface RpcEvents {
    'settings.changed': AppSettings
  }
}
export {}
