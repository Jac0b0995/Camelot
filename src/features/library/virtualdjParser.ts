// Adaptador VirtualDJ (VirtualDJ_Database XML) → CrateTrack[]. Puro, sin DOM ni red (F3-01 · Ola 3).
import { addWarning, LIBRARY_LIMITS, type CrateTrack, type ParseResult, type ParseWarning } from './libraryTypes'
import { normalizeKey } from './keyNormalizer'
import { parseBpm, type BpmResult } from './sanitize'
import { cleanField, createIdAllocator, fileStem } from './trackId'
import { parseXmlLite, type XmlNode } from './xmlLite'

const child = (node: XmlNode, name: string): XmlNode | undefined => node.children.find((c) => c.name === name)

/** ADR-002: Scan@Bpm son segundos por beat → bpm = 60 / valor. Guardas estrictas antes de dividir. */
export function scanBpmToBpm(raw: string | undefined): BpmResult {
  const t = (raw ?? '').trim()
  if (t === '') return { bpm: null }
  const n = /^[+-]?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN
  if (!Number.isFinite(n) || n <= 0) return { bpm: null, warning: 'BPM_INVALID' }
  return parseBpm(Math.round((60 / n) * 100) / 100)
}

export function parseVirtualDj(input: string): ParseResult {
  if (input.trim() === '') return { ok: false, error: 'EMPTY_INPUT', warnings: [] }
  const xml = parseXmlLite(input)
  if (!xml.ok) return { ok: false, error: xml.error, warnings: xml.warnings }
  const warnings: ParseWarning[] = [...xml.warnings]
  if (xml.root.name !== 'VirtualDJ_Database') return { ok: false, error: 'FORMAT_UNKNOWN', warnings }

  const rows = xml.root.children.filter((n) => n.name === 'Song')
  if (rows.length > LIBRARY_LIMITS.maxTracks) return { ok: false, error: 'TOO_MANY_TRACKS', warnings }

  const allocId = createIdAllocator('virtualdj', warnings)
  const tracks: CrateTrack[] = []

  rows.forEach((song, index) => {
    const tags = child(song, 'Tags')?.attrs
    const scan = child(song, 'Scan')?.attrs

    let title = cleanField(tags?.Title, LIBRARY_LIMITS.maxTitle, warnings, index, 'title')
    if (title === '') title = cleanField(fileStem(song.attrs.FilePath), LIBRARY_LIMITS.maxTitle, warnings, index, 'title')
    if (title === '') {
      addWarning(warnings, { code: 'ROW_SKIPPED', index })
      return
    }
    const artist = cleanField(tags?.Author, LIBRARY_LIMITS.maxArtist, warnings, index, 'artist')

    let commentRaw: string = tags?.Comment ?? ''
    if (commentRaw.trim() === '') commentRaw = child(song, 'Comment')?.text ?? ''
    const comments = cleanField(commentRaw, LIBRARY_LIMITS.maxComments, warnings, index, 'comments')

    const { bpm, warning } = scanBpmToBpm(scan?.Bpm)
    if (warning) addWarning(warnings, { code: warning, index, field: 'bpm' })

    const keyRaw = scan?.Key ?? ''
    const camelotId = normalizeKey(keyRaw)
    if (camelotId === null && keyRaw.trim() !== '') addWarning(warnings, { code: 'KEY_UNRECOGNIZED', index, field: 'key' })
    const rawKey = cleanField(keyRaw, LIBRARY_LIMITS.maxRawKey, warnings, index, 'key')

    tracks.push({
      id: allocId([title, artist, (scan?.Bpm ?? '').trim(), rawKey], index),
      title,
      artist,
      bpm,
      camelotId,
      rawKey,
      playlist: [],
      role: null,
      comments,
    })
  })

  if (tracks.length === 0) return { ok: false, error: 'NO_TRACKS', warnings }
  return { ok: true, format: 'virtualdj', tracks, warnings }
}
