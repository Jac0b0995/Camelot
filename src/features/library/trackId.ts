// Helpers compartidos por los adaptadores de F3-01: IDs deterministas, campos saneados y nombres de archivo.
import { addWarning, type LibraryFormat, type ParseWarning } from './libraryTypes'
import { FLAG_TO_WARNING, sanitizeText } from './sanitize'

/** FNV-1a de 32 bits con la semilla indicada. */
function fnv32(s: string, seed: number): number {
  let h = seed >>> 0
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h
}

/** FNV-1a doble (dos semillas) → 16 hex; hace despreciable la colisión accidental en 50.000 pistas. */
export function fnv1a(s: string): string {
  const a = fnv32(s, 0x811c9dc5).toString(16).padStart(8, '0')
  const b = fnv32(s, 0x9747b28c).toString(16).padStart(8, '0')
  return a + b
}

/**
 * Crea el generador de IDs de un archivo: `${format}:${hash}`. Si el ID ya existe en el mismo archivo
 * añade el sufijo `-2`, `-3`… (determinista por orden) y emite `DUPLICATE_ID`.
 */
export function createIdAllocator(
  format: LibraryFormat,
  warnings: ParseWarning[],
): (fields: readonly string[], index: number) => string {
  const used = new Set<string>()
  return (fields, index) => {
    const base = `${format}:${fnv1a(fields.join('\u001f').toLowerCase())}`
    if (!used.has(base)) {
      used.add(base)
      return base
    }
    let n = 2
    while (used.has(`${base}-${n}`)) n++
    const id = `${base}-${n}`
    used.add(id)
    addWarning(warnings, { code: 'DUPLICATE_ID', index })
    return id
  }
}

/** Sanea un campo externo y registra warnings sin copiar nunca el contenido. */
export function cleanField(
  raw: unknown,
  maxLen: number,
  warnings: ParseWarning[],
  index: number,
  field: string,
): string {
  const r = sanitizeText(raw, maxLen)
  for (const f of r.flags) addWarning(warnings, { code: FLAG_TO_WARNING[f], index, field })
  return r.value
}

/** Nombre de archivo sin carpeta ni extensión; admite `/` y `\` y decodifica `%20`. */
export function fileStem(path: string | undefined): string {
  if (!path) return ''
  let name = path.slice(Math.max(path.lastIndexOf('/'), path.lastIndexOf('\\')) + 1)
  try {
    name = decodeURIComponent(name)
  } catch {
    // porcentaje mal formado: se deja tal cual
  }
  return name.replace(/\.[A-Za-z0-9]{1,5}$/, '')
}
