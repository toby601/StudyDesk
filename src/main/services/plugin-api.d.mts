export const fields: readonly ['topics', 'objectives', 'glossary', 'notes', 'attempts', 'reviews']
export const maxPackageBytes: number
export function validatePlugin(manifest: unknown, requireVersion?: boolean): void
export function executePlugin(
  item: { script: string; state: unknown; compact?: boolean; values?: Record<string, string> },
  event: string, page: string, courses: unknown[], modules: { core: string; variant: string }, note?: string
): Promise<string>
export function parsePluginResult(raw: string): {
  text: string
  rows: { label: string; value: string; percent?: number }[]
  state: unknown
}
