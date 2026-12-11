import { describe, expect, it } from 'vitest'
import { TRAKTOR_FIXTURE } from './fixtures/traktor.fixture'
import { LIBRARY_LIMITS, type CrateTrack, type ParseResult } from './libraryTypes'
import { parseTraktor } from './traktorParser'

function ok(r: ParseResult): { tracks: CrateTrack[]; codes: string[]; r: Extract<ParseResult, { ok: true }> } {
  if (!r.ok) throw new Error(`esperaba ok, obtuve ${r.error}`)
  return { tracks: r.tracks, codes: r.warnings.map((w) => w.code), r }
}

const nml = (collection: string, playlists = ''): string =>
  `<NML><COLLECTION>${collection}</COLLECTION><PLAYLISTS>${playlists}</PLAYLISTS></NML>`
const entry = (attrs: string, inner = '', file = 'x.mp3'): string =>
  `<ENTRY ${attrs}><LOCATION DIR="/:M/:" FILE="${file}" VOLUME="C:"/>${inner}</ENTRY>`

describe('parseTraktor · fixture completo', () => {
  const { tracks, r } = ok(parseTraktor(TRAKTOR_FIXTURE))
  const by = (title: string): CrateTrack => {
    const t = tracks.find((x) => x.title === title)
    if (!t) throw new Error(`falta ${title}`)
    return t
  }

  it('lee 7 pistas con id estable, role null y sin warnings', () => {
    expect(r.format).toBe('traktor')
    expect(tracks).toHaveLength(7)
    expect(new Set(tracks.map((t) => t.id)).size).toBe(7)
    for (const t of tracks) {
      expect(t.id).toMatch(/^traktor:[0-9a-f]{16}$/)
      expect(t.role).toBeNull()
    }
    expect(r.warnings).toEqual([])
  })

  it('MUSICAL_KEY@VALUE: extremos 0, 11, 12, 21, 23', () => {
    expect(by('Sunset Drive').camelotId).toBe('8B')
    expect(by('Night Bus').camelotId).toBe('1B')
    expect(by('Low Tide').camelotId).toBe('5A')
    expect(by('Glass Garden').camelotId).toBe('8A')
    expect(by('Paper Moon').camelotId).toBe('10A')
  })

  it('rawKey: INFO@KEY si existe, si no el valor de MUSICAL_KEY', () => {
    expect(by('Sunset Drive').rawKey).toBe('0')
    expect(by('Night Bus').rawKey).toBe('1B')
  })

  it('respaldo INFO@KEY en Open Key (1m, 4d)', () => {
    expect(by('Open Bloom')).toMatchObject({ camelotId: '8A', rawKey: '1m' })
    expect(by('Ghost Track').camelotId).toBe('11B')
  })

  it('BPM, artista y comentarios', () => {
    expect(by('Sunset Drive')).toMatchObject({ bpm: 124, artist: 'Luna Vega', comments: 'warm intro' })
    expect(by('Ghost Track')).toMatchObject({ bpm: null, artist: '' })
  })

  it('sin TITLE usa LOCATION@FILE sin extensión', () => {
    expect(by('Ghost Track')).toBeDefined()
  })

  it('playlists anidadas: FOLDER/$ROOT no son playlist; pista en varias; duplicados y claves vacías ignorados', () => {
    expect(by('Sunset Drive').playlist).toEqual(['Warmup'])
    expect(by('Night Bus').playlist).toEqual(['Warmup'])
    expect(by('Low Tide').playlist).toEqual(['Warmup', 'Peak', 'Favs'])
    expect(by('Glass Garden').playlist).toEqual(['Peak'])
    expect(by('Paper Moon').playlist).toEqual(['Peak'])
    expect(by('Open Bloom').playlist).toEqual(['Favs'])
    expect(by('Ghost Track').playlist).toEqual(['Favs'])
    const all = new Set(tracks.flatMap((t) => t.playlist))
    expect([...all].sort()).toEqual(['Favs', 'Peak', 'Warmup'])
  })
})

describe('parseTraktor · claves y guardas', () => {
  it('MUSICAL_KEY fuera de rango sin respaldo → KEY_UNRECOGNIZED sin contenido', () => {
    const { tracks, r } = ok(parseTraktor(nml(entry('TITLE="A"', '<MUSICAL_KEY VALUE="99"/>'))))
    expect(tracks[0]).toMatchObject({ camelotId: null, rawKey: '99' })
    expect(r.warnings).toEqual([{ code: 'KEY_UNRECOGNIZED', index: 0, field: 'key' }])
  })

  it('sin dato tonal no emite warning', () => {
    const { tracks, codes } = ok(parseTraktor(nml(entry('TITLE="A"'))))
    expect(tracks[0]).toMatchObject({ camelotId: null, rawKey: '' })
    expect(codes).toEqual([])
  })

  it('MUSICAL_KEY inválido cae al respaldo INFO@KEY', () => {
    const { tracks } = ok(parseTraktor(nml(entry('TITLE="A"', '<MUSICAL_KEY VALUE="x"/><INFO KEY="8A"/>'))))
    expect(tracks[0].camelotId).toBe('8A')
  })

  it('BPM fuera de rango → warning con índice', () => {
    const { r } = ok(parseTraktor(nml(entry('TITLE="A"', '<TEMPO BPM="900"/>'))))
    expect(r.warnings).toEqual([{ code: 'BPM_OUT_OF_RANGE', index: 0, field: 'bpm' }])
  })

  it('FILE vacío no se indexa y PRIMARYKEY vacío no enlaza', () => {
    const xml = nml(
      '<ENTRY TITLE="A"><LOCATION VOLUME="" DIR="" FILE=""/></ENTRY><ENTRY TITLE="B"/>',
      '<NODE TYPE="PLAYLIST" NAME="P"><PLAYLIST><ENTRY><PRIMARYKEY TYPE="TRACK" KEY=""/></ENTRY></PLAYLIST></NODE>',
    )
    const { tracks } = ok(parseTraktor(xml))
    expect(tracks.map((t) => t.playlist)).toEqual([[], []])
  })

  it('PRIMARYKEY con TYPE distinto de TRACK se ignora', () => {
    const xml = nml(
      entry('TITLE="A"'),
      '<NODE TYPE="PLAYLIST" NAME="P"><PLAYLIST><ENTRY><PRIMARYKEY TYPE="STEM" KEY="C:/:M/:x.mp3"/></ENTRY></PLAYLIST></NODE>',
    )
    expect(ok(parseTraktor(xml)).tracks[0].playlist).toEqual([])
  })

  it('respeta maxPlaylistsPerTrack', () => {
    const n = LIBRARY_LIMITS.maxPlaylistsPerTrack + 5
    let pls = ''
    for (let i = 0; i < n; i++) {
      pls += `<NODE TYPE="PLAYLIST" NAME="P${i}"><PLAYLIST><ENTRY><PRIMARYKEY TYPE="TRACK" KEY="C:/:M/:x.mp3"/></ENTRY></PLAYLIST></NODE>`
    }
    const { tracks } = ok(parseTraktor(nml(entry('TITLE="A"'), pls)))
    expect(tracks[0].playlist).toHaveLength(LIBRARY_LIMITS.maxPlaylistsPerTrack)
  })

  it('IDs duplicados → sufijo + DUPLICATE_ID', () => {
    const e = entry('TITLE="Igual" ARTIST="X"', '<MUSICAL_KEY VALUE="0"/>')
    const { tracks, codes } = ok(parseTraktor(nml(e + e)))
    expect(tracks[1].id).toBe(`${tracks[0].id}-2`)
    expect(codes).toContain('DUPLICATE_ID')
  })

  it('sin título ni FILE → ROW_SKIPPED', () => {
    const xml = nml('<ENTRY ARTIST="X"/>' + entry('TITLE="B"'))
    const { tracks, r } = ok(parseTraktor(xml))
    expect(tracks.map((t) => t.title)).toEqual(['B'])
    expect(r.warnings).toContainEqual({ code: 'ROW_SKIPPED', index: 0 })
  })
})

describe('parseTraktor · errores', () => {
  it('vacío → EMPTY_INPUT', () => {
    expect(parseTraktor('')).toEqual({ ok: false, error: 'EMPTY_INPUT', warnings: [] })
    expect(parseTraktor('  \n ')).toMatchObject({ ok: false, error: 'EMPTY_INPUT' })
  })

  it('raíz distinta → FORMAT_UNKNOWN', () => {
    expect(parseTraktor('<DJ_PLAYLISTS/>')).toMatchObject({ ok: false, error: 'FORMAT_UNKNOWN' })
  })

  it('colección vacía → NO_TRACKS', () => {
    expect(parseTraktor(nml(''))).toMatchObject({ ok: false, error: 'NO_TRACKS' })
    expect(parseTraktor('<NML/>')).toMatchObject({ ok: false, error: 'NO_TRACKS' })
  })

  it('propaga XML_DOCTYPE_FORBIDDEN', () => {
    expect(parseTraktor('<!DOCTYPE x><NML/>')).toMatchObject({ ok: false, error: 'XML_DOCTYPE_FORBIDDEN' })
  })

  it('más de maxTracks → TOO_MANY_TRACKS', () => {
    const rows = '<ENTRY TITLE="a"/>'.repeat(LIBRARY_LIMITS.maxTracks + 1)
    expect(parseTraktor(nml(rows))).toMatchObject({ ok: false, error: 'TOO_MANY_TRACKS' })
  })

  it('XML truncado conserva pistas válidas + XML_TRUNCATED', () => {
    const cut = `<NML><COLLECTION>${entry('TITLE="A"')}${entry('TITLE="B"')}<ENTRY TITLE="C`
    const { tracks, codes } = ok(parseTraktor(cut))
    expect(tracks.map((t) => t.title)).toEqual(['A', 'B'])
    expect(codes).toContain('XML_TRUNCATED')
  })
})

describe('parseTraktor · sanitización', () => {
  it('neutraliza fórmulas, quita HTML e invisibles sin filtrar contenido', () => {
    const xml = nml(
      entry(
        'TITLE="=CMD(&quot;SECRETO&quot;)" ARTIST="&lt;i&gt;Z&lt;/i&gt;"',
        '<INFO KEY="-1x" COMMENT="a&#x200B;b"/>',
      ),
    )
    const { tracks, r } = ok(parseTraktor(xml))
    expect(tracks[0].title.startsWith("'=")).toBe(true)
    expect(tracks[0].artist).toBe('iZ/i')
    expect(tracks[0].comments).toBe('ab')
    expect(tracks[0].rawKey).toBe("'-1x")
    expect(r.warnings.map((w) => w.code)).toEqual(
      expect.arrayContaining(['FORMULA_NEUTRALIZED', 'CONTROL_CHARS_STRIPPED', 'KEY_UNRECOGNIZED']),
    )
    expect(JSON.stringify(r.warnings)).not.toMatch(/SECRETO|CMD/)
  })
})
