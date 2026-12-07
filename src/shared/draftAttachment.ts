export const draftPrefix = 'studydesk-draft://'
export const draftMaxBytes = 200 * 1024 * 1024

export function parseDraftFile(value: unknown) {
  if (typeof value !== 'string' || !value.startsWith(draftPrefix)) return
  const parts = value.slice(draftPrefix.length).split('/')
  const [id, name] = parts
  if (parts.length !== 2 || !/^[a-f0-9]{32}$/.test(id) || !name || name.length > 255 ||
      /[\\:\x00-\x1f]/.test(name) || /[. ]$/.test(name) || /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(name)) return
  return { id, name }
}
