import { describe, expect, it } from 'vitest'
import { VIRTUALDJ_FIXTURE } from './fixtures/virtualdj.fixture'
import { LIBRARY_LIMITS, type CrateTrack, type ParseResult } from './libraryTypes'
import { parseVirtualDj, scanBpmToBpm } from './virtualdjParser'

function ok(r: ParseResult): { tracks: CrateTrack[]; codes: string[]; r: Extract<ParseResult, { ok: true }> } {
  if (!r.ok) throw new Error(`esperaba ok, obtuve ${r.error}`)
  return { tracks: r.tracks, codes: r.warnings.map((w) => w.code), r }
}

const db = (songs: string): string => `<VirtualDJ_Database>${songs}</VirtualDJ_Database>`
const song = (inner: string, path = 'C:\\Music\\x.mp3'): string => `<Song FilePath="${path}">${inner}</Song>`

describe('parseVirtualDj · fixture completo', () => {
  const { tracks, r } = ok(parseVirtualDj(VIRTUALDJ_FIXTURE))
  const by = (title: string): CrateTrack => {
    const t = tracks.find((x) => x.title === title)
    if (!t) throw new Error(`falta ${title}`)
    return t
  }

  it('lee 6 pistas con id estable, role null y playlist vacía', () => {
    expect(r.format).toBe('virtualdj')
    expect(tracks).toHaveLength(6)
    expect(new Set(tracks.map((t) => t.id)).size).toBe(6)
    for (const t of tracks) {
      expect(t.id).toMatch(/^virtualdj:[0-9a-f]{16}$/)
      expect(t.role).toBeNull()
      expect(t.playlist).toEqual([])
    }
  })

  it('convierte Scan@Bpm (segundos/beat) a BPM', () => {
    expect(by('Sunset Drive').bpm).toBe(124)
    expect(by('Night Bus').bpm).toBe(128)
    expect(by('Low Tide').bpm).toBe(125)
    expect(by('Glass Garden').bpm).toBe(126)
    expect(by('Paper Moon').bpm).toBe(130)
    expect(by('Static Bloom').bpm).toBeNull()
  })

  it('tonalidad: Camelot, clásica, enarmónico, desconocida y ausente', () => {
    expect(by('Sunset Drive').camelotId).toBe('8A')
    expect(by('Night Bus').camelotId).toBe('8A')
    expect(by('Low Tide').camelotId).toBe('11A')
    expect(by('Glass Garden').camelotId).toBe('3B')
    expect(by('Static Bloom')).toMatchObject({ camelotId: null, rawKey: 'Zz9' })
    expect(by('Paper Moon')).toMatchObject({ camelotId: null, rawKey: '' })
    expect(r.warnings).toEqual([{ code: 'KEY_UNRECOGNIZED', index: 4, field: 'key' }])
  })

  it('comentarios: Tags@Comment manda; <Comment> hijo es respaldo', () => {
    expect(by('Sunset Drive').comments).toBe('warm intro')
    expect(by('Night Bus').comments).toBe('nota en hijo')
    expect(by('Paper Moon').comments).toBe('desde tags')
  })

  it('sin Tags@Title usa FilePath POSIX sin extensión', () => {
    expect(by('Low Tide')).toMatchObject({ artist: 'Mara Sol' })
  })
})

describe('scanBpmToBpm · ADR-002', () => {
  it('60 / Scan.Bpm exacto', () => {
    expect(scanBpmToBpm('0.46875')).toEqual({ bpm: 128 })
    expect(scanBpmToBpm('0.48')).toEqual({ bpm: 125 })
  })

  it('vacío o ausente → null sin warning', () => {
    expect(scanBpmToBpm('')).toEqual({ bpm: null })
    expect(scanBpmToBpm('  ')).toEqual({ bpm: null })
    expect(scanBpmToBpm(undefined)).toEqual({ bpm: null })
  })

  it('0, negativos, texto e Infinity → BPM_INVALID sin dividir', () => {
    for (const v of ['0', '0.0', '-0.5', 'abc', 'Infinity', 'NaN', '1e-9']) {
      expect(scanBpmToBpm(v)).toEqual({ bpm: null, warning: 'BPM_INVALID' })
    }
  })

  it('fuera de 40–250 → BPM_OUT_OF_RANGE', () => {
    expect(scanBpmToBpm('2.0')).toEqual({ bpm: null, warning: 'BPM_OUT_OF_RANGE' }) // 30 BPM
    expect(scanBpmToBpm('0.2')).toEqual({ bpm: null, warning: 'BPM_OUT_OF_RANGE' }) // 300 BPM
  })

  it('el parser emite el warning con índice y campo, sin contenido', () => {
    const xml = db(song('<Tags Title="A"/><Scan Bpm="-0.5"/>') + song('<Tags Title="B"/><Scan Bpm="2.0"/>'))
    const { tracks, r } = ok(parseVirtualDj(xml))
    expect(tracks.map((t) => t.bpm)).toEqual([null, null])
    expect(r.warnings).toEqual([
      { code: 'BPM_INVALID', index: 0, field: 'bpm' },
      { code: 'BPM_OUT_OF_RANGE', index: 1, field: 'bpm' },
    ])
  })
})

describe('parseVirtualDj · títulos y respaldo', () => {
  it('FilePath Windows con backslash', () => {
    const { tracks } = ok(parseVirtualDj(db(song('<Tags Author="X"/>', 'D:\\Sets\\Sub\\Mi Tema.mp3'))))
    expect(tracks[0].title).toBe('Mi Tema')
  })

  it('FilePath POSIX con slash y punto en el nombre', () => {
    const { tracks } = ok(parseVirtualDj(db(song('', '/home/dj/Mi.Tema.v2.wav'))))
    expect(tracks[0].title).toBe('Mi.Tema.v2')
  })

  it('sin título ni FilePath → ROW_SKIPPED', () => {
    const { tracks, r } = ok(parseVirtualDj(db('<Song><Tags Author="X"/></Song><Song FilePath="a.mp3"/>')))
    expect(tracks.map((t) => t.title)).toEqual(['a'])
    expect(r.warnings).toContainEqual({ code: 'ROW_SKIPPED', index: 0 })
  })

  it('<Comment> hijo se usa si Tags@Comment está vacío', () => {
    const { tracks } = ok(parseVirtualDj(db(song('<Tags Title="A" Comment=""/><Comment>hijo</Comment>'))))
    expect(tracks[0].comments).toBe('hijo')
  })

  it('IDs duplicados → sufijo + DUPLICATE_ID', () => {
    const s = song('<Tags Title="Igual" Author="X"/><Scan Bpm="0.5" Key="8A"/>')
    const { tracks, codes } = ok(parseVirtualDj(db(s + s)))
    expect(tracks[1].id).toBe(`${tracks[0].id}-2`)
    expect(codes).toContain('DUPLICATE_ID')
  })
})

describe('parseVirtualDj · errores', () => {
  it('vacío → EMPTY_INPUT', () => {
    expect(parseVirtualDj('')).toEqual({ ok: false, error: 'EMPTY_INPUT', warnings: [] })
    expect(parseVirtualDj('   ')).toMatchObject({ ok: false, error: 'EMPTY_INPUT' })
  })

  it('raíz distinta → FORMAT_UNKNOWN', () => {
    expect(parseVirtualDj('<DJ_PLAYLISTS/>')).toMatchObject({ ok: false, error: 'FORMAT_UNKNOWN' })
  })

  it('sin canciones → NO_TRACKS', () => {
    expect(parseVirtualDj(db(''))).toMatchObject({ ok: false, error: 'NO_TRACKS' })
  })

  it('propaga XML_DOCTYPE_FORBIDDEN', () => {
    expect(parseVirtualDj('<!DOCTYPE x><VirtualDJ_Database/>')).toMatchObject({ ok: false, error: 'XML_DOCTYPE_FORBIDDEN' })
  })

  it('más de maxTracks → TOO_MANY_TRACKS', () => {
    const rows = '<Song FilePath="a.mp3"/>'.repeat(LIBRARY_LIMITS.maxTracks + 1)
    expect(parseVirtualDj(db(rows))).toMatchObject({ ok: false, error: 'TOO_MANY_TRACKS' })
  })

  it('XML truncado conserva pistas válidas + XML_TRUNCATED', () => {
    const cut = `<VirtualDJ_Database>${song('<Tags Title="A"/>')}${song('<Tags Title="B"/>')}<Song FilePath="c.mp`
    const { tracks, codes } = ok(parseVirtualDj(cut))
    expect(tracks.map((t) => t.title)).toEqual(['A', 'B'])
    expect(codes).toContain('XML_TRUNCATED')
  })
})

describe('parseVirtualDj · sanitización', () => {
  it('neutraliza fórmulas, quita HTML e invisibles sin filtrar contenido', () => {
    const xml = db(
      song(
        '<Tags Title="=CMD(&quot;SECRETO&quot;)" Author="&lt;i&gt;Z&lt;/i&gt;" Comment="a&#x200B;b"/><Scan Key="-1x"/>',
      ),
    )
    const { tracks, r } = ok(parseVirtualDj(xml))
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
