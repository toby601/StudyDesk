export function displayFileName(name: string): string {
  // Some ZIP tools decode legacy Chinese filenames as IBM PC code page 437.
  if (!/[\u2500-\u259f].*[\u2500-\u259f]/u.test(name)) return name
  const high = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜ¢£¥₧ƒáíóúñÑªº¿⌐¬½¼¡«»░▒▓│┤╡╢╖╕╣║╗╝╜╛┐└┴┬├─┼╞╟╚╔╩╦╠═╬╧╨╤╥╙╘╒╓╫╪┘┌█▄▌▐▀αßΓπΣσµτΦΘΩδ∞φε∩≡±≥≤⌠⌡÷≈°∙·√ⁿ²■ '
  const bytes = Array.from(name, ch => ch.charCodeAt(0) < 128 ? ch.charCodeAt(0) : high.indexOf(ch) + 128)
  if (bytes.includes(127)) return name
  try {
    const decoded = new TextDecoder('gb18030', { fatal: true }).decode(Uint8Array.from(bytes))
    if (/\p{Script=Han}{2}/u.test(decoded)) return decoded
  } catch { /* Preserve undecodable filenames. */ }
  return name
}
