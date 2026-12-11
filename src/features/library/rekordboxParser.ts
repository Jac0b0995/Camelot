// Adaptador Rekordbox (DJ_PLAYLISTS XML) → CrateTrack[]. Puro, sin DOM ni red (F3-01 · Ola 3).
import { addWarning, LIBRARY_LIMITS, type CrateTrack, type ParseResult, type ParseWarning } from './libraryTypes'
import { normalizeKey } from './keyNormalizer'
import { parseBpm } from './sanitize'
import { cleanField, createIdAllocator, fileStem } from './trackId'
import { parseXmlLite, type XmlNode } from './xmlLite'

const child = (node: XmlNode, name: string): XmlNode | undefined => node.children.find((c) => c.name === name)

export function parseRekordbox(input: string): ParseResult {
  if (input.trim() === '') return { ok: false, error: 'EMPTY_INPUT', warnings: [] }
  const xml = parseXmlLite(input)
  if (!xml.ok) return { ok: false, error: xml.error, warnings: xml.warnings }
  const warnings: ParseWarning[] = [...xml.warnings]
  if (xml.root.name !== 'DJ_PLAYLISTS') return { ok: false, error: 'FORMAT_UNKNOWN', warnings }

  const rows = (child(xml.root, 'COLLECTION')?.children ?? []).filter((n) => n.name === 'TRACK')
  if (rows.length > LIBRARY_LIMITS.maxTracks) return { ok: false, error: 'TOO_MANY_TRACKS', warnings }

  const allocId = createIdAllocator('rekordbox', warnings)
  const tracks: CrateTrack[] = []
  const byTrackId = new Map<string, CrateTrack>()
  const byLocation = new Map<string, CrateTrack>()

  rows.forEach((row, index) => {
    const a = row.attrs
    let title = cleanField(a.Name, LIBRARY_LIMITS.maxTitle, warnings, index, 'title')
    if (title === '') title = cleanField(fileStem(a.Location), LIBRARY_LIMITS.maxTitle, warnings, index, 'title')
    if (title === '') {
      addWarning(warnings, { code: 'ROW_SKIPPED', index })
      return
    }
    const artist = cleanField(a.Artist, LIBRARY_LIMITS.maxArtist, warnings, index, 'artist')
    const bpmRaw = a.AverageBpm ?? ''
    const { bpm, warning } = parseBpm(bpmRaw)
    if (warning) addWarning(warnings, { code: warning, index, field: 'bpm' })
    const keyRaw = a.Tonality ?? ''
    const camelotId = normalizeKey(keyRaw)
    if (camelotId === null && keyRaw.trim() !== '') addWarning(warnings, { code: 'KEY_UNRECOGNIZED', index, field: 'key' })
    const rawKey = cleanField(keyRaw, LIBRARY_LIMITS.maxRawKey, warnings, index, 'key')
    const comments = cleanField(a.Comments, LIBRARY_LIMITS.maxComments, warnings, index, 'comments')

    const track: CrateTrack = {
      id: allocId([title, artist, bpmRaw.trim(), rawKey], index),
      title,
      artist,
      bpm,
      camelotId,
      rawKey,
      playlist: [],
      role: null,
      comments,
    }
    tracks.push(track)
    if (a.TrackID) byTrackId.set(a.TrackID, track)
    if (a.Location) byLocation.set(a.Location, track)
  })

  if (tracks.length === 0) return { ok: false, error: 'NO_TRACKS', warnings }

  // Playlists: recorrido iterativo; Type="0" carpeta (se recorre), Type="1" playlist.
  const root = child(xml.root, 'PLAYLISTS')
  const stack: XmlNode[] = root ? [...root.children].reverse() : []
  let plIndex = 0
  while (stack.length > 0) {
    const node = stack.pop() as XmlNode
    if (node.name !== 'NODE') continue
    if (node.attrs.Type === '1') {
      const name = cleanField(node.attrs.Name, LIBRARY_LIMITS.maxPlaylistName, warnings, plIndex++, 'playlist')
      if (name === '') continue
      for (const ref of node.children) {
        if (ref.name !== 'TRACK') continue
        const key = ref.attrs.Key ?? ''
        // KeyType suele ir en el NODE; si el TRACK lo trae, manda el del TRACK. Por defecto 0 (TrackID).
        const keyType = ref.attrs.KeyType ?? node.attrs.KeyType
        const target = keyType === '1' ? byLocation.get(key) : byTrackId.get(key)
        if (target && target.playlist.length < LIBRARY_LIMITS.maxPlaylistsPerTrack && !target.playlist.includes(name)) {
          target.playlist.push(name)
        }
      }
    } else {
      for (let k = node.children.length - 1; k >= 0; k--) stack.push(node.children[k])
    }
  }

  return { ok: true, format: 'rekordbox', tracks, warnings }
}
