// Helpers de navegador para exportar/importar `.camelot.json` (F3-02 · Ola 4).
// 100 % APIs locales (Blob, URL.createObjectURL, File.text()): sin red (INV-1, INV-3).
import { LIBRARY_LIMITS, SNAPSHOT_MAX_INPUT_BYTES } from '../features/library/libraryParser'

export type FileReadErrorCode = 'NO_FILE' | 'FILE_TOO_LARGE' | 'FILE_EMPTY' | 'READ_ERROR'
export type FileReadResult = { ok: true; text: string } | { ok: false; error: FileReadErrorCode }

type ReadableFile = Pick<File, 'size' | 'text'>

const pad2 = (n: number): string => String(n).padStart(2, '0')

/** `camelot-YYYYMMDD.camelot.json` con fecha local. Fecha inválida → hoy. */
export function buildSnapshotFilename(date: Date = new Date()): string {
  const d = Number.isNaN(date.getTime()) ? new Date() : date
  return `camelot-${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}.camelot.json`
}

/** Lee un archivo local como texto, validando tamaño ANTES de cargarlo en RAM. Nunca lanza. */
export async function readLocalFileText(
  file: ReadableFile | null | undefined,
  maxBytes: number = LIBRARY_LIMITS.maxInputBytes,
): Promise<FileReadResult> {
  try {
    if (!file) return { ok: false, error: 'NO_FILE' }
    if (!Number.isFinite(file.size) || file.size < 0) return { ok: false, error: 'READ_ERROR' }
    if (file.size === 0) return { ok: false, error: 'FILE_EMPTY' }
    if (file.size > maxBytes) return { ok: false, error: 'FILE_TOO_LARGE' }

    let text: string
    try {
      text = await file.text()
    } catch {
      return { ok: false, error: 'READ_ERROR' }
    }
    if (typeof text !== 'string') return { ok: false, error: 'READ_ERROR' }
    if (text.length === 0) return { ok: false, error: 'FILE_EMPTY' }
    if (new TextEncoder().encode(text).byteLength > maxBytes) return { ok: false, error: 'FILE_TOO_LARGE' }
    return { ok: true, text }
  } catch {
    return { ok: false, error: 'READ_ERROR' }
  }
}

/** Atajo para `.camelot.json` (tope 1 MiB). */
export function readSnapshotFileText(file: ReadableFile | null | undefined): Promise<FileReadResult> {
  return readLocalFileText(file, SNAPSHOT_MAX_INPUT_BYTES)
}

/** Dispara la descarga local del snapshot. `true` si se disparó; `false` ante cualquier fallo. */
export function downloadSnapshot(jsonText: string, filename?: string): boolean {
  if (
    typeof document === 'undefined' ||
    typeof Blob === 'undefined' ||
    typeof URL?.createObjectURL !== 'function'
  ) {
    return false
  }
  let url: string | null = null
  let anchor: HTMLAnchorElement | null = null
  try {
    if (!document.body) return false
    const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' })
    url = URL.createObjectURL(blob)
    anchor = document.createElement('a')
    anchor.href = url
    anchor.download = filename ?? buildSnapshotFilename()
    anchor.rel = 'noopener'
    document.body.appendChild(anchor)
    anchor.click()
    return true
  } catch {
    return false
  } finally {
    anchor?.remove()
    if (url !== null) {
      const toRevoke = url
      // Diferido: Safari iOS puede cancelar la descarga si se libera antes de leer el Blob.
      setTimeout(() => URL.revokeObjectURL(toRevoke), 1000)
    }
  }
}
