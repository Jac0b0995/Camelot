import { describe, expect, it } from 'vitest'
import { REKORDBOX_FIXTURE } from './fixtures/rekordbox.fixture'
import { LIBRARY_LIMITS, type CrateTrack, type ParseResult } from './libraryTypes'
import { parseRekordbox } from './rekordboxParser'

function ok(r: ParseResult): { tracks: CrateTrack[]; codes: string[]; r: Extract<ParseResult, { ok: true }> } {
  if (!r.ok) throw new Error(`esperaba ok, obtuve ${r.error}`)
  return { tracks: r.tracks, codes: r.warnings.map((w) => w.code), r }
}

const wrap = (collection: string, playlists = ''): string =>
  `<DJ_PLAYLISTS><COLLECTION>${collection}</COLLECTION><PLAYLISTS>${playlists}</PLAYLISTS></DJ_PLAYLISTS>`

describe('parseRekordbox · fixture completo', () => {
  const { tracks, r } = ok(parseRekordbox(REKORDBOX_FIXTURE))
  const by = (title: string): CrateTrack => {
    const t = tracks.find((x) => x.title === title)
    if (!t) throw new Error(`falta ${title}`)
    return t
  }

  it('lee 7 pistas con id estable y role null', () => {
    expect(r.format).toBe('rekordbox')
    expect(tracks).toHaveLength(7)
    expect(new Set(tracks.map((t) => t.id)).size).toBe(7)
    for (const t of tracks) {
      expect(t.id).toMatch(/^rekordbox:[0-9a-f]{16}$/)
      expect(t.role).toBeNull()
    }
    expect(ok(parseRekordbox(REKORDBOX_FIXTURE)).tracks.map((t) => t.id)).toEqual(tracks.map((t) => t.id))
  })

  it('metadatos, BPM y tonalidad (Camelot, clásica, enarmónicos)', () => {
    expect(by('Sunset Drive')).toMatchObject({ artist: 'Luna Vega', bpm: 124, camelotId: '8A', rawKey: '8A', comments: 'warm intro' })
    expect(by('Night Bus')).toMatchObject({ bpm: 128, camelotId: '8A', rawKey: 'Am' })
    expect(by('Low Tide')).toMatchObject({ bpm: 122.5, camelotId: '11A' })
    expect(by('Glass Garden').camelotId).toBe('3B')
    expect(by('Paper Moon').camelotId).toBe('3B')
  })

  it('clave desconocida → KEY_UNRECOGNIZED; vacía → sin warning', () => {
    expect(by('Static Bloom')).toMatchObject({ camelotId: null, rawKey: 'Zz9' })
    expect(r.warnings).toEqual([{ code: 'KEY_UNRECOGNIZED', index: 5, field: 'key' }])
    expect(by('Untitled Sketch')).toMatchObject({ camelotId: null, bpm: null, rawKey: '', artist: '' })
  })

  it('título vacío usa el nombre de archivo de Location', () => {
    expect(by('Untitled Sketch').title).toBe('Untitled Sketch')
  })

  it('carpetas Type=0 no son playlists; KeyType 0, 1 y por defecto; multi-playlist', () => {
    expect(by('Sunset Drive').playlist).toEqual(['Warmup', 'Favoritos']) // 0 + por defecto
    expect(by('Night Bus').playlist).toEqual(['Peak Hour', 'Favoritos']) // 1 (Location) + defecto
    expect(by('Paper Moon').playlist).toEqual(['Peak Hour'])
    expect(by('Low Tide').playlist).toEqual(['Warmup'])
    expect(by('Untitled Sketch').playlist).toEqual([])
    const all = tracks.flatMap((t) => t.playlist)
    for (const folder of ['ROOT', 'Sets', 'Club']) expect(all).not.toContain(folder)
  })
})

describe('parseRekordbox · errores', () => {
  it('entrada vacía o solo espacios → EMPTY_INPUT', () => {
    expect(parseRekordbox('')).toEqual({ ok: false, error: 'EMPTY_INPUT', warnings: [] })
    expect(parseRekordbox('  \n\t ')).toMatchObject({ ok: false, error: 'EMPTY_INPUT' })
  })

  it('raíz distinta → FORMAT_UNKNOWN', () => {
    expect(parseRekordbox('<VirtualDJ_Database/>')).toMatchObject({ ok: false, error: 'FORMAT_UNKNOWN' })
  })

  it('colección vacía → NO_TRACKS; sin COLLECTION también', () => {
    expect(parseRekordbox(wrap(''))).toMatchObject({ ok: false, error: 'NO_TRACKS' })
    expect(parseRekordbox('<DJ_PLAYLISTS/>')).toMatchObject({ ok: false, error: 'NO_TRACKS' })
  })

  it('propaga errores del lector XML', () => {
    expect(parseRekordbox('<!DOCTYPE x><DJ_PLAYLISTS/>')).toMatchObject({ ok: false, error: 'XML_DOCTYPE_FORBIDDEN' })
    expect(parseRekordbox('solo texto')).toMatchObject({ ok: false, error: 'XML_MALFORMED' })
  })

  it('más de maxTracks → TOO_MANY_TRACKS', () => {
    const rows = '<TRACK TrackID="1" Name="t"/>'.repeat(LIBRARY_LIMITS.maxTracks + 1)
    expect(parseRekordbox(wrap(rows))).toMatchObject({ ok: false, error: 'TOO_MANY_TRACKS' })
  })

  it('XML truncado conserva las pistas válidas + XML_TRUNCATED', () => {
    const cut = `<DJ_PLAYLISTS><COLLECTION><TRACK TrackID="1" Name="A"/><TRACK TrackID="2" Name="B"/><TRACK TrackID="3" Na`
    const { tracks, codes } = ok(parseRekordbox(cut))
    expect(tracks.map((t) => t.title)).toEqual(['A', 'B'])
    expect(codes).toContain('XML_TRUNCATED')
  })
})

describe('parseRekordbox · títulos y duplicados', () => {
  it('sin Name ni Location → ROW_SKIPPED, sin romper las demás', () => {
    const { tracks, r } = ok(parseRekordbox(wrap('<TRACK TrackID="1"/><TRACK TrackID="2" Name="Ok"/>')))
    expect(tracks.map((t) => t.title)).toEqual(['Ok'])
    expect(r.warnings).toContainEqual({ code: 'ROW_SKIPPED', index: 0 })
  })

  it('Location con ruta Windows y extensión también sirve de respaldo', () => {
    const { tracks } = ok(parseRekordbox(wrap('<TRACK TrackID="1" Location="C:\\Music\\Mi%20Tema.mp3"/>')))
    expect(tracks[0].title).toBe('Mi Tema')
  })

  it('IDs duplicados → sufijo determinista + DUPLICATE_ID', () => {
    const row = '<TRACK TrackID="%" Name="Igual" Artist="X" AverageBpm="120" Tonality="8A"/>'
    const { tracks, r } = ok(parseRekordbox(wrap(row.replace('%', '1') + row.replace('%', '2') + row.replace('%', '3'))))
    expect(tracks[1].id).toBe(`${tracks[0].id}-2`)
    expect(tracks[2].id).toBe(`${tracks[0].id}-3`)
    expect(r.warnings.filter((w) => w.code === 'DUPLICATE_ID')).toEqual([
      { code: 'DUPLICATE_ID', index: 1 },
      { code: 'DUPLICATE_ID', index: 2 },
    ])
  })
})

describe('parseRekordbox · sanitización', () => {
  it('neutraliza fórmulas, quita HTML y caracteres invisibles sin filtrar contenido a warnings', () => {
    const xml = wrap(
      '<TRACK TrackID="1" Name="=HYPERLINK(&quot;SECRETO&quot;)" Artist="&lt;b&gt;Hi&lt;/b&gt;" Comments="a&#x200B;b" AverageBpm="=1+1"/>',
    )
    const { tracks, r } = ok(parseRekordbox(xml))
    expect(tracks[0].title.startsWith("'=")).toBe(true)
    expect(tracks[0].artist).toBe('bHi/b')
    expect(tracks[0].comments).toBe('ab')
    expect(tracks[0].bpm).toBeNull()
    const codes = r.warnings.map((w) => w.code)
    expect(codes).toEqual(expect.arrayContaining(['FORMULA_NEUTRALIZED', 'CONTROL_CHARS_STRIPPED', 'BPM_INVALID']))
    expect(JSON.stringify(r.warnings)).not.toMatch(/SECRETO|HYPERLINK/)
  })

  it('trunca campos largos con FIELD_TRUNCATED', () => {
    const { tracks, codes } = ok(parseRekordbox(wrap(`<TRACK TrackID="1" Name="${'x'.repeat(500)}"/>`)))
    expect(tracks[0].title).toHaveLength(LIBRARY_LIMITS.maxTitle)
    expect(codes).toContain('FIELD_TRUNCATED')
  })

  it('BPM fuera de rango → null + BPM_OUT_OF_RANGE', () => {
    const { tracks, codes } = ok(parseRekordbox(wrap('<TRACK TrackID="1" Name="A" AverageBpm="400"/>')))
    expect(tracks[0].bpm).toBeNull()
    expect(codes).toContain('BPM_OUT_OF_RANGE')
  })

  it('limita playlists por pista y las deduplica', () => {
    const nodes =
      Array.from({ length: 60 }, (_, i) => `<NODE Type="1" Name="P${i}"><TRACK Key="1"/></NODE>`).join('') +
      '<NODE Type="1" Name="P0"><TRACK Key="1"/></NODE>'
    const { tracks } = ok(parseRekordbox(wrap('<TRACK TrackID="1" Name="A"/>', nodes)))
    expect(tracks[0].playlist).toHaveLength(LIBRARY_LIMITS.maxPlaylistsPerTrack)
    expect(new Set(tracks[0].playlist).size).toBe(tracks[0].playlist.length)
  })

  it('referencias a pistas inexistentes se ignoran', () => {
    const { tracks } = ok(parseRekordbox(wrap('<TRACK TrackID="1" Name="A"/>', '<NODE Type="1" Name="P"><TRACK Key="99"/></NODE>')))
    expect(tracks[0].playlist).toEqual([])
  })
})
