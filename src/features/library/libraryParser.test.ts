import { describe, expect, it } from 'vitest'
import { ENGINEDJ_FIXTURE } from './fixtures/enginedj.fixture'
import { REKORDBOX_FIXTURE } from './fixtures/rekordbox.fixture'
import { SERATO_FIXTURE } from './fixtures/serato.fixture'
import { TRAKTOR_FIXTURE } from './fixtures/traktor.fixture'
import { VIRTUALDJ_FIXTURE } from './fixtures/virtualdj.fixture'
import { detectFormat, LIBRARY_LIMITS, parseLibrary, type LibraryFormat, type ParseResult } from './libraryParser'

function ok(r: ParseResult): Extract<ParseResult, { ok: true }> {
  if (!r.ok) throw new Error(`esperaba ok, obtuve ${r.error}`)
  return r
}

describe('parseLibrary · autodetección sobre fixtures', () => {
  const cases: Array<[string, string, LibraryFormat, number]> = [
    ['rekordbox', REKORDBOX_FIXTURE, 'rekordbox', 7],
    ['traktor', TRAKTOR_FIXTURE, 'traktor', 7],
    ['virtualdj', VIRTUALDJ_FIXTURE, 'virtualdj', 6],
    ['serato', SERATO_FIXTURE, 'csv', 6],
    ['enginedj', ENGINEDJ_FIXTURE, 'csv', 6],
  ]
  it.each(cases)('%s → %s', (_n, text, format, count) => {
    expect(detectFormat(text)).toBe(format)
    const r = ok(parseLibrary(text))
    expect(r.format).toBe(format)
    expect(r.tracks).toHaveLength(count)
    for (const t of r.tracks) expect(t.role).toBeNull()
    // Los warnings solo llevan code/index/field: jamás texto del archivo.
    for (const w of r.warnings) {
      expect(Object.keys(w).every((k) => k === 'code' || k === 'index' || k === 'field')).toBe(true)
      expect(typeof w.code).toBe('string')
    }
  })
})

describe('parseLibrary · bordes y errores', () => {
  it.each([[''], ['   \n\t '], ['\uFEFF  \n']])('vacío %j → EMPTY_INPUT', (s) => {
    expect(parseLibrary(s)).toEqual({ ok: false, error: 'EMPTY_INPUT', warnings: [] })
    expect(detectFormat(s)).toBeNull()
  })

  it('texto sin delimitadores y raíz XML desconocida → FORMAT_UNKNOWN', () => {
    expect(parseLibrary('hola mundo')).toEqual({ ok: false, error: 'FORMAT_UNKNOWN', warnings: [] })
    expect(parseLibrary('<itunes><track/></itunes>')).toEqual({ ok: false, error: 'FORMAT_UNKNOWN', warnings: [] })
    expect(detectFormat('<itunes/>')).toBeNull()
  })

  it('salta <?xml?> y comentarios antes de la raíz', () => {
    const pre = '<?xml version="1.0"?>\n<!-- comentario -->\n'
    expect(detectFormat(`${pre}<DJ_PLAYLISTS Version="1"/>`)).toBe('rekordbox')
    expect(detectFormat(`${pre}<NML VERSION="19"/>`)).toBe('traktor')
    expect(detectFormat(`\uFEFF${pre}<VirtualDJ_Database Version="8"/>`)).toBe('virtualdj')
  })

  it('prólogo o comentario sin cerrar → null sin colgarse', () => {
    expect(detectFormat('<?xml version="1.0"')).toBeNull()
    expect(detectFormat('<!-- sin cerrar <NML>')).toBeNull()
    expect(parseLibrary('<!-- sin cerrar <NML>').ok).toBe(false)
  })

  it('INPUT_TOO_LARGE vía maxInputBytes', () => {
    expect(parseLibrary(SERATO_FIXTURE, { maxInputBytes: 10 })).toEqual({ ok: false, error: 'INPUT_TOO_LARGE', warnings: [] })
  })

  it('un BOM inicial no impide parsear', () => {
    expect(ok(parseLibrary(`\uFEFF${REKORDBOX_FIXTURE}`)).format).toBe('rekordbox')
    expect(ok(parseLibrary(`\uFEFF${SERATO_FIXTURE}`)).format).toBe('csv')
  })
})

describe('parseLibrary · payloads maliciosos (OWASP ASVS 5.0 V1/V5)', () => {
  const xxe = '<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]>'

  it('XXE con raíz conocida y desconocida → XML_DOCTYPE_FORBIDDEN', () => {
    expect(parseLibrary(`<?xml version="1.0"?>${xxe}<DJ_PLAYLISTS>&xxe;</DJ_PLAYLISTS>`)).toEqual({
      ok: false,
      error: 'XML_DOCTYPE_FORBIDDEN',
      warnings: [],
    })
    expect(parseLibrary(`${xxe}<foo>&xxe;</foo>`)).toEqual({ ok: false, error: 'XML_DOCTYPE_FORBIDDEN', warnings: [] })
  })

  it('DOCTYPE en minúsculas y Billion Laughs → XML_DOCTYPE_FORBIDDEN', () => {
    expect(parseLibrary('<!doctype x><NML/>')).toMatchObject({ ok: false, error: 'XML_DOCTYPE_FORBIDDEN' })
    const bomb =
      '<?xml version="1.0"?><!DOCTYPE lolz [<!ENTITY lol "lol"><!ENTITY lol2 "&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;&lol;"><!ENTITY lol3 "&lol2;&lol2;&lol2;&lol2;&lol2;&lol2;">]><NML><COLLECTION><ENTRY TITLE="&lol3;"/></COLLECTION></NML>'
    expect(parseLibrary(bomb)).toMatchObject({ ok: false, error: 'XML_DOCTYPE_FORBIDDEN' })
  })

  it('prototype pollution en atributos XML no contamina Object.prototype', () => {
    const xml = `<DJ_PLAYLISTS><COLLECTION><TRACK TrackID="1" Name="A" AverageBpm="124" Tonality="8A" __proto__="x" constructor="y" prototype="z" polluted="yes"/></COLLECTION></DJ_PLAYLISTS>`
    const r = ok(parseLibrary(xml))
    expect(r.tracks).toHaveLength(1)
    expect(Object.getPrototypeOf({})).toBe(Object.prototype)
    expect(Object.keys(Object.prototype)).toEqual([])
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect(typeof ({} as Record<string, unknown>).constructor).toBe('function')
  })

  it('profundidad XML > 64 → XML_MALFORMED', () => {
    const deep = `<DJ_PLAYLISTS>${'<a>'.repeat(70)}${'</a>'.repeat(70)}</DJ_PLAYLISTS>`
    expect(parseLibrary(deep)).toMatchObject({ ok: false, error: 'XML_MALFORMED' })
  })

  it('XML truncado a mitad de etiqueta conserva pistas válidas + XML_TRUNCATED', () => {
    const cut = REKORDBOX_FIXTURE.indexOf('TrackID="3"') + 12
    const r = ok(parseLibrary(REKORDBOX_FIXTURE.slice(0, cut)))
    expect(r.tracks.length).toBe(2)
    expect(r.warnings.map((w) => w.code)).toContain('XML_TRUNCATED')
  })

  it('CSV con comilla sin cerrar al EOF termina limpio', () => {
    const r = parseLibrary('Title,Key\nA,8A\n"B,9A\nC,10A')
    expect(typeof r.ok).toBe('boolean')
    if (r.ok) expect(r.tracks[0].title).toBe('A')
  })

  it('CSV Formula Injection se neutraliza con comilla simple + FORMULA_NEUTRALIZED', () => {
    const payloads = ['=HYPERLINK(http://x.test)', '"\t=CMD()"', '+1', '-cmd', '@SUM(1)']
    const csv = `Title,Key,Comments\n${payloads.map((p, i) => `T${i},8A,${p}`).join('\n')}\n`
    const r = ok(parseLibrary(csv))
    expect(r.tracks).toHaveLength(payloads.length)
    for (const t of r.tracks) {
      expect(t.comments.startsWith("'")).toBe(true)
      expect(t.comments).not.toMatch(/^[=+\-@\t\r]/)
    }
    expect(r.warnings.filter((w) => w.code === 'FORMULA_NEUTRALIZED').length).toBeGreaterThanOrEqual(payloads.length)
  })

  it('campo de 10 MB se trunca a LIBRARY_LIMITS con FIELD_TRUNCATED', () => {
    const big = 'x'.repeat(10 * 1024 * 1024)
    const xml = `<DJ_PLAYLISTS><COLLECTION><TRACK TrackID="1" Name="A" AverageBpm="124" Tonality="8A" Comments="${big}"/></COLLECTION></DJ_PLAYLISTS>`
    const r = ok(parseLibrary(xml))
    expect(r.tracks[0].comments.length).toBeLessThanOrEqual(LIBRARY_LIMITS.maxComments)
    expect(r.warnings.map((w) => w.code)).toContain('FIELD_TRUNCATED')
  })
})

describe('parseLibrary · rendimiento REQ-04 (2.000 pistas, mediana de 3 pasadas < 500 ms)', () => {
  const N = 2000
  const keys = ['8A', '9A', '5m', 'F#m', 'Db', '3d']
  const range = Array.from({ length: N }, (_v, i) => i)

  const generators: Array<[string, LibraryFormat, string]> = [
    [
      'rekordbox',
      'rekordbox',
      `<?xml version="1.0"?><DJ_PLAYLISTS><COLLECTION Entries="${N}">${range
        .map((i) => `<TRACK TrackID="${i}" Name="Song ${i}" Artist="Artist ${i % 50}" AverageBpm="${100 + (i % 60)}.00" Tonality="${keys[i % 6]}" Comments="c ${i}"/>`)
        .join('')}</COLLECTION><PLAYLISTS><NODE Type="0" Name="ROOT"><NODE Type="1" Name="P" KeyType="0" Entries="${N}">${range
        .map((i) => `<TRACK Key="${i}"/>`)
        .join('')}</NODE></NODE></PLAYLISTS></DJ_PLAYLISTS>`,
    ],
    [
      'traktor',
      'traktor',
      `<?xml version="1.0"?><NML VERSION="19"><COLLECTION ENTRIES="${N}">${range
        .map(
          (i) =>
            `<ENTRY TITLE="Song ${i}" ARTIST="Artist ${i % 50}"><LOCATION DIR="/:Music/:" FILE="s${i}.mp3" VOLUME="C:"/><INFO COMMENT="c ${i}"/><TEMPO BPM="${100 + (i % 60)}.000000"/><MUSICAL_KEY VALUE="${i % 24}"/></ENTRY>`,
        )
        .join('')}</COLLECTION></NML>`,
    ],
    [
      'virtualdj',
      'virtualdj',
      `<?xml version="1.0"?><VirtualDJ_Database Version="8.5">${range
        .map(
          (i) =>
            `<Song FilePath="C:\\Music\\s${i}.mp3"><Tags Author="Artist ${i % 50}" Title="Song ${i}" Comment="c ${i}"/><Scan Bpm="${(60 / (100 + (i % 60))).toFixed(6)}" Key="${keys[i % 6]}"/></Song>`,
        )
        .join('')}</VirtualDJ_Database>`,
    ],
    [
      'csv',
      'csv',
      `Title,Artist,BPM,Key,Comments,Playlist\n${range
        .map((i) => `Song ${i},Artist ${i % 50},${100 + (i % 60)},${keys[i % 6]},c ${i},P${i % 5}`)
        .join('\n')}\n`,
    ],
  ]

  it.each(generators)('%s', (_name, format, text) => {
    const times: number[] = []
    for (let pass = 0; pass < 3; pass++) {
      const t0 = performance.now()
      const r = parseLibrary(text)
      times.push(performance.now() - t0)
      const res = ok(r)
      expect(res.format).toBe(format)
      expect(res.tracks).toHaveLength(N)
    }
    times.sort((a, b) => a - b)
    const median = times[1]
    console.info(`[REQ-04] ${format}: mediana ${median.toFixed(1)} ms (${N} pistas)`)
    expect(median).toBeLessThan(500)
  })
})
