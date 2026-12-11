import { describe, expect, it } from 'vitest'
import type { CrateTrack } from './libraryTypes'
import { buildSnapshot, parseSnapshot, SNAPSHOT_MAX_BYTES, SNAPSHOT_MAX_INPUT_BYTES } from './snapshot'
import type { SnapshotExportResult, SnapshotImportResult } from './snapshot'

const enc = new TextEncoder()
const bytes = (s: string): number => enc.encode(s).length

function okExport(r: SnapshotExportResult): Extract<SnapshotExportResult, { ok: true }> {
  if (!r.ok) throw new Error(`esperaba ok, obtuve ${r.error}`)
  return r
}
function okImport(r: SnapshotImportResult): Extract<SnapshotImportResult, { ok: true }> {
  if (!r.ok) throw new Error(`esperaba ok, obtuve ${r.error}`)
  return r
}

const KEYS = ['8A', '9A', '10B', '1A', '12B', '5A'] as const

function makeTracks(n: number, withComments = false): CrateTrack[] {
  const out: CrateTrack[] = []
  for (let i = 0; i < n; i++) {
    const h = ((i + 1) * 2654435761) >>> 0
    const h2 = ((i + 7) * 40503) >>> 0
    const key = KEYS[i % KEYS.length]
    out.push({
      id: `rekordbox:${h.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}`,
      title: `Track Title Number ${i} (Extended Mix)`,
      artist: `Artist Name ${i % 300}`,
      bpm: 100 + (i % 60) + 0.5,
      camelotId: key,
      rawKey: key,
      playlist: ['Peak Time Warmup', `Set ${i % 20}`],
      role: null,
      comments: withComments ? `Nota del DJ sobre la pista ${i}` : '',
    })
  }
  return out
}

function track(over: Partial<CrateTrack> = {}): CrateTrack {
  return {
    id: 'rekordbox:00000000aaaaaaaa',
    title: 'Song',
    artist: 'Band',
    bpm: 128,
    camelotId: '8A',
    rawKey: '8A',
    playlist: [],
    role: null,
    comments: '',
    ...over,
  }
}

/** Instantánea escrita a mano para pruebas hostiles. */
function raw(over: Record<string, unknown> = {}, rows: unknown[] = [['aaaa', 'T', 'A', 128, '8A', []]]): string {
  return JSON.stringify({ v: 1, fmt: 'rekordbox', ts: 1, pl: ['P'], t: rows, ...over })
}

describe('buildSnapshot / parseSnapshot · round-trip', () => {
  it('conserva role editado, rawKey distinto, comments y playlists', () => {
    const src = [
      track({ rawKey: '8a', role: 'Opener', comments: 'Intro larga', playlist: ['A', 'B'] }),
      track({ id: 'rekordbox:00000000bbbbbbbb', title: 'Dos', camelotId: null, rawKey: '', bpm: null, playlist: ['B'] }),
    ]
    const exp = okExport(buildSnapshot(src, { format: 'rekordbox', nowMs: 5_000_000 }))
    expect(exp.warnings).toEqual([])
    const imp = okImport(parseSnapshot(exp.text))
    expect(imp.format).toBe('rekordbox')
    expect(imp.updatedAt).toBe(5000)
    expect(imp.warnings).toEqual([])
    expect(imp.tracks).toEqual(src)
  })

  it('quita el prefijo del formato en la tupla y lo restaura al importar', () => {
    const exp = okExport(buildSnapshot([track()], { format: 'rekordbox' }))
    const parsed = JSON.parse(exp.text) as { t: unknown[][] }
    expect(parsed.t[0][0]).toBe('00000000aaaaaaaa')
    expect(okImport(parseSnapshot(exp.text)).tracks[0].id).toBe('rekordbox:00000000aaaaaaaa')
  })

  it('un id con otro prefijo conserva el id completo', () => {
    const t = track({ id: 'csv:0000000011111111' })
    const exp = okExport(buildSnapshot([t], { format: 'rekordbox' }))
    expect(okImport(parseSnapshot(exp.text)).tracks[0].id).toBe('csv:0000000011111111')
  })

  it('rawKey omitido en la tupla se restaura como camelotId ?? ""', () => {
    const exp = okExport(buildSnapshot([track(), track({ id: 'rekordbox:2', camelotId: null, rawKey: '' })], { format: 'rekordbox' }))
    const t = okImport(parseSnapshot(exp.text)).tracks
    expect(t[0].rawKey).toBe('8A')
    expect(t[1].rawKey).toBe('')
  })

  it('role null no se emite en la cola', () => {
    const exp = okExport(buildSnapshot([track()], { format: 'rekordbox' }))
    expect((JSON.parse(exp.text) as { t: unknown[][] }).t[0]).toHaveLength(6)
  })
})

describe('presupuesto de bytes', () => {
  it('2.000 pistas < 250.000 bytes (TextEncoder)', () => {
    const exp = okExport(buildSnapshot(makeTracks(2000), { format: 'rekordbox' }))
    expect(exp.bytes).toBe(bytes(exp.text))
    expect(exp.bytes).toBeLessThan(SNAPSHOT_MAX_BYTES)
    console.log(`SNAPSHOT_2000_BYTES=${exp.bytes}`)
  })

  it('2.000 pistas con comments también caben o degradan sin error', () => {
    const r = buildSnapshot(makeTracks(2000, true), { format: 'rekordbox' })
    if (r.ok) expect(r.bytes).toBeLessThan(SNAPSHOT_MAX_BYTES)
    console.log(`SNAPSHOT_2000_COMMENTS=${r.ok ? r.bytes : 'TOO_LARGE'} warnings=${r.ok ? r.warnings.length : 0}`)
  })
})

describe('degradación escalonada', () => {
  const edited = makeTracks(50, true).map((t, i) => (i % 5 === 0 ? { ...t, role: 'Cierre', rawKey: `${t.rawKey}m` } : t))
  const full = okExport(buildSnapshot(edited, { format: 'rekordbox' })).bytes
  const noComments = okExport(
    buildSnapshot(edited.map((t) => ({ ...t, comments: '' })), { format: 'rekordbox' }),
  ).bytes
  const noRaw = okExport(
    buildSnapshot(edited.map((t) => ({ ...t, comments: '', rawKey: t.camelotId ?? '' })), { format: 'rekordbox' }),
  ).bytes

  it('los tamaños de referencia están ordenados', () => {
    expect(full).toBeGreaterThan(noComments)
    expect(noComments).toBeGreaterThan(noRaw)
  })

  it('paso 1: omite comments con warning y conserva role y rawKey', () => {
    const r = okExport(buildSnapshot(edited, { format: 'rekordbox', maxBytes: full - 1 }))
    expect(r.warnings).toEqual([{ code: 'COMMENTS_OMITTED' }])
    const t = okImport(parseSnapshot(r.text)).tracks
    expect(t.every((x) => x.comments === '')).toBe(true)
    expect(t[0].role).toBe('Cierre')
    expect(t[0].rawKey).toBe(edited[0].rawKey)
  })

  it('paso 2: omite también rawKey, conserva role y restaura rawKey = camelotId', () => {
    const r = okExport(buildSnapshot(edited, { format: 'rekordbox', maxBytes: noComments - 1 }))
    expect(r.warnings.map((w) => w.code)).toEqual(['COMMENTS_OMITTED', 'RAW_KEY_OMITTED'])
    const t = okImport(parseSnapshot(r.text)).tracks
    expect(t[0].role).toBe('Cierre')
    expect(t[0].rawKey).toBe(edited[0].camelotId)
    expect(r.bytes).toBeLessThanOrEqual(noComments - 1)
  })

  it('paso 3: SNAPSHOT_TOO_LARGE sin truncar pistas', () => {
    const r = buildSnapshot(edited, { format: 'rekordbox', maxBytes: noRaw - 1 })
    expect(r).toEqual({ ok: false, error: 'SNAPSHOT_TOO_LARGE', bytes: noRaw, maxBytes: noRaw - 1 })
  })
})

describe('parseSnapshot · entradas hostiles', () => {
  it('rechaza > 1 MiB antes de parsear', () => {
    const r = parseSnapshot('x'.repeat(SNAPSHOT_MAX_INPUT_BYTES + 1))
    expect(r).toEqual({ ok: false, error: 'INPUT_TOO_LARGE', warnings: [] })
  })
  it('cuenta bytes UTF-8, no unidades UTF-16', () => {
    const r = parseSnapshot('€'.repeat(Math.ceil(SNAPSHOT_MAX_INPUT_BYTES / 3) + 10))
    expect(r.ok === false && r.error).toBe('INPUT_TOO_LARGE')
  })
  it('JSON corrupto / no cadena', () => {
    expect(parseSnapshot('{"v":1,').ok).toBe(false)
    expect((parseSnapshot('{"v":1,') as { error: string }).error).toBe('SNAPSHOT_MALFORMED')
    expect((parseSnapshot(42 as unknown as string) as { error: string }).error).toBe('SNAPSHOT_MALFORMED')
  })
  it('versión 2 no soportada', () => {
    expect((parseSnapshot(raw({ v: 2 })) as { error: string }).error).toBe('SNAPSHOT_VERSION_UNSUPPORTED')
  })
  it('raíz que no es objeto, o sin v/fmt/pl/t válidos', () => {
    for (const s of ['[]', 'null', '7', raw({ v: '1' }), raw({ fmt: 'itunes' }), raw({ pl: {} }), raw({ t: 'x' })]) {
      expect((parseSnapshot(s) as { error: string }).error).toBe('SNAPSHOT_INVALID')
    }
  })
  it('profundidad excesiva', () => {
    let deep: unknown = 1
    for (let i = 0; i < 40; i++) deep = [deep]
    expect((parseSnapshot(raw({ extra: deep })) as { error: string }).error).toBe('SNAPSHOT_INVALID')
  })
  it.each(['__proto__', 'constructor', 'prototype'])('rechaza la clave %s en raíz y anidada', (k) => {
    const inRoot = `{"v":1,"fmt":"rekordbox","pl":[],"t":[],"${k}":{"x":1}}`
    expect((parseSnapshot(inRoot) as { error: string }).error).toBe('SNAPSHOT_INVALID')
    const nested = `{"v":1,"fmt":"rekordbox","pl":[],"t":[],"a":[{"b":{"${k}":1}}]}`
    expect((parseSnapshot(nested) as { error: string }).error).toBe('SNAPSHOT_INVALID')
  })
  it('no contamina Object.prototype', () => {
    parseSnapshot('{"v":1,"fmt":"rekordbox","pl":[],"t":[],"__proto__":{"polluted":true}}')
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
  })
  it('sin pistas / demasiadas pistas', () => {
    expect((parseSnapshot(raw({}, [])) as { error: string }).error).toBe('NO_TRACKS')
  })
  it('filas con tipos erróneos se omiten con ROW_SKIPPED', () => {
    const rows = [
      ['ok1', 'T', 'A', 128, '8A', []],
      [1, 'T', 'A', 128, '8A', []],
      ['ok2', 7, 'A', 128, '8A', []],
      ['ok3', 'T', 'A', 128, 5, []],
      ['ok4', 'T', 'A', 128, '8A', 'x'],
      ['ok5', 'T', 'A', 128, '8A', [], 1],
      'fila',
      ['corta'],
    ]
    const r = okImport(parseSnapshot(raw({}, rows)))
    expect(r.tracks.map((t) => t.id)).toEqual(['rekordbox:ok1'])
    expect(r.warnings.filter((w) => w.code === 'ROW_SKIPPED')).toHaveLength(7)
  })
  it('índice de playlist fuera de rango, negativo o no entero omite la fila', () => {
    const rows = [
      ['a1', 'T', 'A', 128, '8A', [0]],
      ['a2', 'T', 'A', 128, '8A', [1]],
      ['a3', 'T', 'A', 128, '8A', [-1]],
      ['a4', 'T', 'A', 128, '8A', [0.5]],
      ['a5', 'T', 'A', 128, '8A', ['0']],
    ]
    const r = okImport(parseSnapshot(raw({}, rows)))
    expect(r.tracks.map((t) => t.id)).toEqual(['rekordbox:a1'])
    expect(r.tracks[0].playlist).toEqual(['P'])
    expect(r.warnings).toHaveLength(4)
  })
  it('BPM 0 y null → null sin warning; inválidos con su warning', () => {
    const rows = [
      ['b1', 'T', 'A', 0, '8A', []],
      ['b2', 'T', 'A', null, '8A', []],
      ['b3', 'T', 'A', 999, '8A', []],
      ['b4', 'T', 'A', '128', '8A', []],
      ['b5', 'T', 'A', 128.256, '8A', []],
    ]
    const r = okImport(parseSnapshot(raw({}, rows)))
    expect(r.tracks.map((t) => t.bpm)).toEqual([null, null, null, null, 128.26])
    expect(r.warnings).toEqual([
      { code: 'BPM_OUT_OF_RANGE', index: 2, field: 'bpm' },
      { code: 'BPM_INVALID', index: 3, field: 'bpm' },
    ])
  })
  it('ids duplicados, inválidos o con prefijo ajeno', () => {
    const rows = [
      ['d1', 'T', 'A', 128, '', []],
      ['d1', 'T', 'A', 128, '', []],
      ['BAD ID', 'T', 'A', 128, '', []],
      ['x'.repeat(65), 'T', 'A', 128, '', []],
      ['rekordbox:d1', 'T', 'A', 128, '', []],
    ]
    const r = okImport(parseSnapshot(raw({}, rows)))
    expect(r.tracks).toHaveLength(1)
    expect(r.warnings.map((w) => w.code)).toEqual(['DUPLICATE_ID', 'ROW_SKIPPED', 'ROW_SKIPPED', 'DUPLICATE_ID'])
  })
  it('sanea textos (fórmulas, control, longitud) y role ≤ 40', () => {
    const rows = [['s1', '=HYPERLINK("x")', 'A\u0000B<>', 128, 'zzz', [], 'k'.repeat(100), 'r'.repeat(90), 'c'.repeat(5000)]]
    const t = okImport(parseSnapshot(raw({}, rows))).tracks[0]
    expect(t.title.startsWith("'=")).toBe(true)
    expect(t.artist).toBe('AB')
    expect(t.camelotId).toBeNull()
    expect(t.rawKey.length).toBeLessThanOrEqual(40)
    expect(t.role?.length).toBe(40)
    expect(t.comments.length).toBe(1000)
  })
  it('cero PII: ningún warning contiene texto del archivo', () => {
    const secret = 'SECRETO-DJ-Ñandú'
    const rows = [
      [`${secret}`, 'T', 'A', 128, '8A', []],
      ['p1', `=${secret}`, `${secret}\u0000`, 'x', secret, [9], secret, secret, secret],
      ['p2', `=${secret}`, secret, 500, secret, [0], secret, secret, secret],
    ]
    const r = parseSnapshot(raw({ pl: [`=${secret}`] }, rows))
    const json = JSON.stringify(r.warnings)
    expect(json).not.toContain('SECRETO')
    expect(json).not.toContain('Ñandú')
    for (const w of r.warnings) expect(Object.keys(w).sort().every((k) => ['code', 'index', 'field'].includes(k))).toBe(true)
  })
})
