import { describe, expect, it } from 'vitest'
import {
  CHANGE_WINDOW_MS,
  classifyDevice,
  coarseLabel,
  decideSlotOutcome,
  isSlotBlock,
  isValidDeviceId,
  parseSlotResponse,
  remainingChanges,
  slotsFromRows,
  type SlotClaimStatus,
} from './deviceSlotPolicy'

const UA = {
  win: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15',
  linux: 'Mozilla/5.0 (X11; Linux x86_64) Gecko/20100101 Firefox/130.0',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148',
  android: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 Chrome/130 Mobile Safari/537.36',
  androidTablet: 'Mozilla/5.0 (Linux; Android 15; SM-X900) AppleWebKit/537.36 Chrome/130 Safari/537.36',
}

describe('classifyDevice', () => {
  it('escritorio por UA', () => {
    expect(classifyDevice({ userAgent: UA.win, platform: 'Win32', maxTouchPoints: 0 })).toBe('desktop')
    expect(classifyDevice({ userAgent: UA.mac, platform: 'MacIntel', maxTouchPoints: 0 })).toBe('desktop')
    expect(classifyDevice({ userAgent: UA.linux, platform: 'Linux x86_64' })).toBe('desktop')
  })
  it('portátil Windows táctil sigue siendo PC', () => {
    expect(classifyDevice({ userAgent: UA.win, platform: 'Win32', maxTouchPoints: 10 })).toBe('desktop')
  })
  it('móvil por UA (iPhone, Android, tablet Android)', () => {
    expect(classifyDevice({ userAgent: UA.iphone, platform: 'iPhone', maxTouchPoints: 5 })).toBe('mobile')
    expect(classifyDevice({ userAgent: UA.android, platform: 'Linux armv81', maxTouchPoints: 5 })).toBe('mobile')
    expect(classifyDevice({ userAgent: UA.androidTablet, platform: 'Linux armv81', maxTouchPoints: 5 })).toBe('mobile')
  })
  it('iPadOS (UA de Mac con pantalla táctil) es móvil; un Mac real no', () => {
    expect(classifyDevice({ userAgent: UA.mac, platform: 'MacIntel', maxTouchPoints: 5 })).toBe('mobile')
    expect(classifyDevice({ userAgent: UA.mac, platform: 'MacIntel', maxTouchPoints: 0 })).toBe('desktop')
  })
  it('sin pistas: puntero grueso → móvil; vacío → desktop; es determinista', () => {
    expect(classifyDevice({ coarsePointer: true })).toBe('mobile')
    expect(classifyDevice({})).toBe('desktop')
    expect(classifyDevice({ userAgent: 'vitest-agent' })).toBe('desktop')
    const env = { userAgent: UA.android, maxTouchPoints: 5 }
    expect(classifyDevice(env)).toBe(classifyDevice({ ...env }))
  })
  it('maxTouchPoints inválido se ignora', () => {
    expect(classifyDevice({ userAgent: UA.mac, platform: 'MacIntel', maxTouchPoints: Number.NaN })).toBe('desktop')
  })
})

describe('coarseLabel', () => {
  it('familia gruesa por sistema', () => {
    expect(coarseLabel({ userAgent: UA.win, platform: 'Win32' })).toBe('windows')
    expect(coarseLabel({ userAgent: UA.mac, platform: 'MacIntel', maxTouchPoints: 0 })).toBe('macos')
    expect(coarseLabel({ userAgent: UA.linux, platform: 'Linux x86_64' })).toBe('linux')
    expect(coarseLabel({ userAgent: UA.iphone })).toBe('ios')
    expect(coarseLabel({ userAgent: UA.mac, platform: 'MacIntel', maxTouchPoints: 5 })).toBe('ios')
    expect(coarseLabel({ userAgent: UA.android })).toBe('android') // Android también dice «Linux»
    expect(coarseLabel({})).toBe('other')
  })
  it('nunca devuelve el User-Agent (solo valores del CHECK de la BD)', () => {
    const permitidos = ['windows', 'macos', 'linux', 'ios', 'android', 'other']
    for (const ua of Object.values(UA)) expect(permitidos).toContain(coarseLabel({ userAgent: ua }))
  })
})

describe('isValidDeviceId', () => {
  it('acepta UUID y el fallback d-…; rechaza corto, espacios y no-texto', () => {
    expect(isValidDeviceId('3f2b8c1e-5a6d-4e7f-9a0b-1c2d3e4f5a6b')).toBe(true)
    expect(isValidDeviceId('d-mj3k2l-abcdefghij')).toBe(true)
    expect(isValidDeviceId('corto')).toBe(false)
    expect(isValidDeviceId('con espacios 123')).toBe(false)
    expect(isValidDeviceId('a'.repeat(65))).toBe(false)
    expect(isValidDeviceId(null)).toBe(false)
    expect(isValidDeviceId(12345678)).toBe(false)
  })
})

describe('parseSlotResponse', () => {
  it('lee status y remaining_changes', () => {
    expect(parseSlotResponse({ status: 'conflict', remaining_changes: 2 })).toEqual({ status: 'conflict', remainingChanges: 2 })
    expect(parseSlotResponse({ status: 'ok' })).toEqual({ status: 'ok', remainingChanges: null })
  })
  it('forma o estado desconocido → null', () => {
    for (const raw of [null, undefined, 'conflict', 42, [], {}, { status: 'otra-cosa' }, { status: 7 }]) {
      expect(parseSlotResponse(raw)).toBeNull()
    }
  })
})

describe('decideSlotOutcome (fail-open, INV-3)', () => {
  it('null (red, 401, 5xx, timeout, RPC inexistente) → allow con conexión', () => {
    expect(decideSlotOutcome(null, true)).toBe('allow')
  })
  it('offline → allow siempre, incluso con un conflicto en la mano', () => {
    expect(decideSlotOutcome(null, false)).toBe('allow')
    expect(decideSlotOutcome({ status: 'conflict', remainingChanges: 2 }, false)).toBe('allow')
    expect(decideSlotOutcome({ status: 'limit_reached', remainingChanges: 0 }, false)).toBe('allow')
  })
  it('solo conflict y limit_reached explícitos bloquean', () => {
    expect(decideSlotOutcome({ status: 'conflict', remainingChanges: 1 }, true)).toBe('conflict')
    expect(decideSlotOutcome({ status: 'limit_reached', remainingChanges: 0 }, true)).toBe('limit')
  })
  it.each<SlotClaimStatus>([
    'ok',
    'registered',
    'replaced',
    'admin_exempt',
    'not_approved',
    'invalid_device_type',
    'invalid_type',
    'invalid_device_id',
    'invalid_label',
    'unauthenticated',
  ])('estado %s → allow', (status) => {
    expect(decideSlotOutcome({ status, remainingChanges: null }, true)).toBe('allow')
  })
})

describe('isSlotBlock', () => {
  it('reconoce solo los motivos de slot', () => {
    expect(isSlotBlock('slot_conflict')).toBe(true)
    expect(isSlotBlock('slot_limit')).toBe(true)
    for (const r of ['no_pass', 'offline_expired', 'clock_back', '']) expect(isSlotBlock(r)).toBe(false)
  })
})

describe('slotsFromRows', () => {
  it('ordena PC primero y normaliza campos', () => {
    const rows = slotsFromRows([
      { device_type: 'mobile', device_id: 'devmobile0001', device_label: 'ios', last_seen_at: '2026-12-01T00:00:00Z', change_log: [] },
      { device_type: 'desktop', device_id: 'devdesktop001', device_label: 'beos', last_seen_at: null, change_log: ['2026-12-01T00:00:00Z', 5] },
    ])
    expect(rows.map((r) => r.device_type)).toEqual(['desktop', 'mobile'])
    expect(rows[0].device_label).toBeNull()
    expect(rows[0].change_log).toEqual(['2026-12-01T00:00:00Z'])
  })
  it('descarta filas inválidas y entradas que no son lista', () => {
    expect(slotsFromRows(null)).toEqual([])
    expect(slotsFromRows([null, 1, { device_type: 'tablet', device_id: 'devtablet0001' }, { device_type: 'mobile', device_id: 'x' }])).toEqual([])
  })
})

describe('remainingChanges', () => {
  const now = Date.parse('2026-12-11T12:00:00Z')
  const hace = (dias: number) => new Date(now - dias * 24 * 3_600_000).toISOString()
  it('sin cambios → 2', () => {
    expect(remainingChanges([{ change_log: [] }, { change_log: [] }], now)).toBe(2)
  })
  it('suma ambos slots y no baja de 0', () => {
    expect(remainingChanges([{ change_log: [hace(1)] }, { change_log: [hace(3)] }], now)).toBe(0)
    expect(remainingChanges([{ change_log: [hace(1), hace(2), hace(3)] }], now)).toBe(0)
  })
  it('cambios de más de 30 días no cuentan', () => {
    expect(remainingChanges([{ change_log: [hace(31), hace(40)] }], now)).toBe(2)
    expect(remainingChanges([{ change_log: [hace(31), hace(5)] }], now)).toBe(1)
  })
  it('el borde de 30 días exactos ya no cuenta; fechas inválidas se ignoran', () => {
    expect(remainingChanges([{ change_log: [new Date(now - CHANGE_WINDOW_MS).toISOString(), 'no-es-fecha'] }], now)).toBe(2)
  })
})
