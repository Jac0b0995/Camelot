import { describe, expect, it } from 'vitest'
import { parseCsv } from './csvParser'
import { ENGINEDJ_FIXTURE } from './fixtures/enginedj.fixture'
import { SERATO_FIXTURE } from './fixtures/serato.fixture'
import { LIBRARY_LIMITS, type CrateTrack, type ParseResult } from './libraryTypes'

function ok(r: ParseResult): { tracks: CrateTrack[]; codes: string[]; r: Extract<ParseResult, { ok: true }> } {
  if (!r.ok) throw new Error(`esperaba ok, obtuve ${r.error}`)
  return { tracks: r.tracks, codes: r.warnings.map((w) => w.code), r }
}

describe('parseCsv · Serato History', () => {
  const { tracks, r } = ok(parseCsv(SERATO_FIXTURE))
  const by = (title: string): CrateTrack => {
    const t = tracks.find((x) => x.title === title)
    if (!t) throw new Error(`falta ${title}`)
    return t
  }

  it('lee 6 pistas con id estable, role null y sin playlist/comentarios', () => {
    expect(r.format).toBe('csv')
    expect(tracks).toHaveLength(6)
    expect(new Set(tracks.map((t) => t.id)).size).toBe(6)
    for (const t of tracks) {
      expect(t.id).toMatch(/^csv:[0-9a-f]{16}$/)
      expect(t.role).toBeNull()
      expect(t.playlist).toEqual([])
      expect(t.comments).toBe('')
    }
    expect(r.warnings).toEqual([])
  })

  it('comas entrecomilladas se conservan', () => {
    expect(by('Night Bus, Part 2').artist).toBe('Kito Ray')
    expect(by('Low Tide').artist).toBe('Mara Sol, Oro Blanco')
  })

  it('variedad tonal y BPM', () => {
    expect(by('Sunset Drive')).toMatchObject({ camelotId: '8A', bpm: 124 })
    expect(by('Night Bus, Part 2').camelotId).toBe('8A')
    expect(by('Low Tide')).toMatchObject({ camelotId: '11A', bpm: 125.5 })
    expect(by('Glass Garden').camelotId).toBe('11B')
    expect(by('Paper Moon').camelotId).toBe('6B')
    expect(by('Static Bloom')).toMatchObject({ camelotId: null, bpm: null, rawKey: '' })
  })
})

describe('parseCsv · Engine DJ (;)', () => {
  const { tracks, r } = ok(parseCsv(ENGINEDJ_FIXTURE))
  const by = (title: string): CrateTrack => {
    const t = tracks.find((x) => x.title === title)
    if (!t) throw new Error(`falta ${title}`)
    return t
  }

  it('lee 6 pistas, playlist y comentarios', () => {
    expect(tracks).toHaveLength(6)
    expect(by('Sunset Drive')).toMatchObject({ playlist: ['Warmup'], comments: 'warm intro, long' })
    expect(by('Low Tide').playlist).toEqual(['Deep/Late']) // `/` no divide el nombre
    expect(by('Static Bloom')).toMatchObject({ playlist: [], comments: 'sin clave' })
    expect(r.warnings).toEqual([])
  })

  it('mezcla Camelot / Open Key / estándar y coma decimal', () => {
    expect(by('Sunset Drive').camelotId).toBe('8A')
    expect(by('Night Bus').camelotId).toBe('12A') // 5m
    expect(by('Low Tide')).toMatchObject({ camelotId: '11A', bpm: 125.5 })
    expect(by('Glass Garden').camelotId).toBe('3B')
    expect(by('Paper Moon')).toMatchObject({ camelotId: '10B', bpm: null }) // 3d, BPM vacío
    expect(by('Static Bloom').camelotId).toBeNull()
  })
})

describe('parseCsv · delimitadores, cabeceras y mínimos', () => {
  it.each([
    [',', 'Title,Artist,Key\nA,X,8A\nB,Y,5A'],
    [';', 'Title;Artist;Key\nA;X;8A\nB;Y;5A'],
    ['\t', 'Title\tArtist\tKey\nA\tX\t8A\nB\tY\t5A'],
  ])('delimitador %j', (_d, csv) => {
    const { tracks } = ok(parseCsv(csv))
    expect(tracks.map((t) => [t.title, t.artist, t.camelotId])).toEqual([
      ['A', 'X', '8A'],
      ['B', 'Y', '5A'],
    ])
  })

  it('mínimo válido: solo Title + Key', () => {
    const { tracks } = ok(parseCsv('Title,Key\nA,8A'))
    expect(tracks[0]).toMatchObject({ title: 'A', camelotId: '8A', bpm: null, artist: '', playlist: [], comments: '' })
  })

  it('mínimo válido: solo Title + BPM', () => {
    const { tracks } = ok(parseCsv('Title,BPM\nA,128'))
    expect(tracks[0]).toMatchObject({ title: 'A', bpm: 128, camelotId: null, rawKey: '' })
  })

  it('alias, acentos, espacios y mayúsculas en cabeceras; columnas extra toleradas', () => {
    const csv = 'Track Name,Artists,Initial_Key,Tempo,Notes,Crate,Rating,Álbum\nA,X,8A,120,n,C1,5,Z'
    const { tracks } = ok(parseCsv(csv))
    expect(tracks[0]).toMatchObject({
      title: 'A',
      artist: 'X',
      camelotId: '8A',
      bpm: 120,
      comments: 'n',
      playlist: ['C1'],
    })
  })

  it('BOM al inicio no rompe la cabecera', () => {
    expect(ok(parseCsv('﻿Title,Key\nA,8A')).tracks).toHaveLength(1)
  })

  it('columnas duplicadas: gana la primera coincidencia', () => {
    const { tracks } = ok(parseCsv('Title,Name,Key,Camelot\nPrimero,Segundo,8A,5A'))
    expect(tracks[0]).toMatchObject({ title: 'Primero', camelotId: '8A' })
  })

  it('clave no reconocida → KEY_UNRECOGNIZED sin contenido', () => {
    const { r } = ok(parseCsv('Title,Key\nA,Zz9'))
    expect(r.warnings).toEqual([{ code: 'KEY_UNRECOGNIZED', index: 0, field: 'key' }])
  })

  it('BPM inválido → warning con índice', () => {
    const { r } = ok(parseCsv('Title,BPM\nA,abc\nB,999'))
    expect(r.warnings).toEqual([
      { code: 'BPM_INVALID', index: 0, field: 'bpm' },
      { code: 'BPM_OUT_OF_RANGE', index: 1, field: 'bpm' },
    ])
  })
})

describe('parseCsv · errores', () => {
  it('sin columna Title → CSV_MISSING_COLUMNS', () => {
    expect(parseCsv('Artist,Key\nX,8A')).toMatchObject({ ok: false, error: 'CSV_MISSING_COLUMNS' })
  })

  it('Title sin Key ni BPM → CSV_MISSING_COLUMNS', () => {
    expect(parseCsv('Title,Artist\nA,B')).toMatchObject({ ok: false, error: 'CSV_MISSING_COLUMNS' })
  })

  it('cabecera válida y 0 filas de datos → NO_TRACKS', () => {
    expect(parseCsv('Title,Key')).toMatchObject({ ok: false, error: 'NO_TRACKS' })
    expect(parseCsv('Title,Key\n')).toMatchObject({ ok: false, error: 'NO_TRACKS' })
    expect(parseCsv('Title,Key\n\n\n')).toMatchObject({ ok: false, error: 'NO_TRACKS' })
  })

  it('vacío → EMPTY_INPUT', () => {
    expect(parseCsv('')).toEqual({ ok: false, error: 'EMPTY_INPUT', warnings: [] })
    expect(parseCsv('  \n ')).toMatchObject({ ok: false, error: 'EMPTY_INPUT' })
  })

  it('más de maxTracks filas → TOO_MANY_TRACKS', () => {
    const csv = 'Title,Key\n' + 'a,8A\n'.repeat(LIBRARY_LIMITS.maxTracks + 1)
    expect(parseCsv(csv)).toMatchObject({ ok: false, error: 'TOO_MANY_TRACKS' })
  })

  it('filas sin título → ROW_SKIPPED; si no queda ninguna → NO_TRACKS', () => {
    const { tracks, r } = ok(parseCsv('Title,Key\n,8A\nB,5A'))
    expect(tracks.map((t) => t.title)).toEqual(['B'])
    expect(r.warnings).toContainEqual({ code: 'ROW_SKIPPED', index: 0 })
    const none = parseCsv('Title,Key\n,8A\n  ,5A')
    expect(none).toMatchObject({ ok: false, error: 'NO_TRACKS' })
    expect(none.warnings.map((w) => w.code)).toEqual(['ROW_SKIPPED', 'ROW_SKIPPED'])
  })

  it('IDs duplicados → sufijo + DUPLICATE_ID', () => {
    const { tracks, codes } = ok(parseCsv('Title,Key\nIgual,8A\nIgual,8A'))
    expect(tracks[1].id).toBe(`${tracks[0].id}-2`)
    expect(codes).toContain('DUPLICATE_ID')
  })
})

describe('parseCsv · sanitización y CSV Formula Injection', () => {
  it('neutraliza =, +, -, @ y \\t= al inicio sin filtrar contenido', () => {
    const csv = [
      'Title,Artist,Key,Comments,Playlist',
      '"=HYPERLINK(""http://x.test"")",+1,8A,-cmd,@SUM(A1)',
      '"\t=CMD()",Z,5A,,',
    ].join('\n')
    const { tracks, r } = ok(parseCsv(csv))
    expect(tracks[0].title.startsWith("'=HYPERLINK")).toBe(true)
    expect(tracks[0].artist).toBe("'+1")
    expect(tracks[0].comments).toBe("'-cmd")
    expect(tracks[0].playlist).toEqual(["'@SUM(A1)"])
    expect(tracks[1].title).toBe("'=CMD()")
    expect(r.warnings.map((w) => w.code)).toContain('FORMULA_NEUTRALIZED')
    expect(JSON.stringify(r.warnings)).not.toMatch(/HYPERLINK|CMD|SUM/)
  })

  it('la clave se interpreta antes de neutralizar y rawKey queda saneada', () => {
    const { tracks } = ok(parseCsv('Title,Key\nA,-1x\nB,8A'))
    expect(tracks[0]).toMatchObject({ camelotId: null, rawKey: "'-1x" })
    expect(tracks[1]).toMatchObject({ camelotId: '8A', rawKey: '8A' })
  })

  it('campos con saltos de línea y comillas escapadas', () => {
    const csv = 'Title,Key,Comments\n"Linea1\nLinea2",8A,"Dijo ""hola""\r\ny adiós"\nB,5A,'
    const { tracks } = ok(parseCsv(csv))
    expect(tracks).toHaveLength(2)
    expect(tracks[0].title).toBe('Linea1 Linea2')
    expect(tracks[0].comments).toBe('Dijo "hola" y adiós')
  })

  it('quita HTML e invisibles', () => {
    const { tracks } = ok(parseCsv('Title,Key\n<b>A</b>​,8A'))
    expect(tracks[0].title).toBe('bA/b')
  })
})
