// Adaptador Traktor (NML) → CrateTrack[]. Puro, sin DOM ni red (F3-01 · Ola 4).
import { addWarning, LIBRARY_LIMITS, type CrateTrack, type ParseResult, type ParseWarning } from './libraryTypes'
import { normalizeKey, traktorKeyToId } from './keyNormalizer'
import { parseBpm } from './sanitize'
import { cleanField, createIdAllocator, fileStem } from './trackId'
import { parseXmlLite, type XmlNode } from './xmlLite'

const child = (node: XmlNode, name: string): XmlNode | undefined => node.children.find((c) => c.name === name)

export function parseTraktor(input: string): ParseResult {
  if (input.trim() === '') return { ok: false, error: 'EMPTY_INPUT', warnings: [] }
  const xml = parseXmlLite(input)
  if (!xml.ok) return { ok: false, error: xml.error, warnings: xml.warnings }
  const warnings: ParseWarning[] = [...xml.warnings]
  if (xml.root.name !== 'NML') return { ok: false, error: 'FORMAT_UNKNOWN', warnings }

  const rows = (child(xml.root, 'COLLECTION')?.children ?? []).filter((n) => n.name === 'ENTRY')
  if (rows.length > LIBRARY_LIMITS.maxTracks) return { ok: false, error: 'TOO_MANY_TRACKS', warnings }

  const allocId = createIdAllocator('traktor', warnings)
  const tracks: CrateTrack[] = []
  const byLocation = new Map<string, CrateTrack>()

  rows.forEach((row, index) => {
    const loc = child(row, 'LOCATION')?.attrs
    const file = loc?.FILE ?? ''
    let title = cleanField(row.attrs.TITLE, LIBRARY_LIMITS.maxTitle, warnings, index, 'title')
    if (title === '') title = cleanField(fileStem(file), LIBRARY_LIMITS.maxTitle, warnings, index, 'title')
    if (title === '') {
      addWarning(warnings, { code: 'ROW_SKIPPED', index })
      return
    }
    const artist = cleanField(row.attrs.ARTIST, LIBRARY_LIMITS.maxArtist, warnings, index, 'artist')

    const bpmRaw = child(row, 'TEMPO')?.attrs.BPM ?? ''
    const { bpm, warning } = parseBpm(bpmRaw)
    if (warning) addWarning(warnings, { code: warning, index, field: 'bpm' })

    // ADR-002: MUSICAL_KEY (entero 0–23) manda; INFO@KEY es respaldo.
    const info = child(row, 'INFO')?.attrs
    const musical = child(row, 'MUSICAL_KEY')?.attrs.VALUE ?? ''
    const infoKey = info?.KEY ?? ''
    const camelotId = traktorKeyToId(musical.trim()) ?? normalizeKey(infoKey)
    if (camelotId === null && (musical.trim() !== '' || infoKey.trim() !== '')) {
      addWarning(warnings, { code: 'KEY_UNRECOGNIZED', index, field: 'key' })
    }
    const rawKey = cleanField(infoKey.trim() !== '' ? infoKey : musical, LIBRARY_LIMITS.maxRawKey, warnings, index, 'key')
    const comments = cleanField(info?.COMMENT, LIBRARY_LIMITS.maxComments, warnings, index, 'comments')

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
    // Solo se indexa con FILE no vacío (evita falsos enlaces si falta <LOCATION>).
    if (file !== '') {
      const key = `${loc?.VOLUME ?? ''}${loc?.DIR ?? ''}${file}`
      if (!byLocation.has(key)) byLocation.set(key, track)
    }
  })

  if (tracks.length === 0) return { ok: false, error: 'NO_TRACKS', warnings }

  // Playlists: recorrido iterativo en orden de documento. NODE/SUBNODES se recorren;
  // NODE TYPE="PLAYLIST" se lee; los FOLDER no se añaden como playlist.
  const root = child(xml.root, 'PLAYLISTS')
  const stack: XmlNode[] = root ? [...root.children].reverse() : []
  let plIndex = 0
  while (stack.length > 0) {
    const node = stack.pop() as XmlNode
    if (node.name !== 'NODE' && node.name !== 'SUBNODES') continue
    if (node.name === 'NODE' && node.attrs.TYPE === 'PLAYLIST') {
      const name = cleanField(node.attrs.NAME, LIBRARY_LIMITS.maxPlaylistName, warnings, plIndex++, 'playlist')
      if (name === '') continue
      for (const entry of child(node, 'PLAYLIST')?.children ?? []) {
        if (entry.name !== 'ENTRY') continue
        const pk = child(entry, 'PRIMARYKEY')
        if (!pk || pk.attrs.TYPE !== 'TRACK') continue
        const key = pk.attrs.KEY ?? ''
        if (key === '') continue
        const target = byLocation.get(key)
        if (target && target.playlist.length < LIBRARY_LIMITS.maxPlaylistsPerTrack && !target.playlist.includes(name)) {
          target.playlist.push(name)
        }
      }
    } else {
      for (let k = node.children.length - 1; k >= 0; k--) stack.push(node.children[k])
    }
  }

  return { ok: true, format: 'traktor', tracks, warnings }
}
