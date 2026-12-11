import { describe, expect, it } from 'vitest'
import { LIBRARY_LIMITS } from './libraryTypes'
import { decodeEntities, parseXmlLite, type XmlNode } from './xmlLite'

function ok(xml: string): { root: XmlNode; codes: string[] } {
  const r = parseXmlLite(xml)
  if (!r.ok) throw new Error(`esperaba ok, obtuve ${r.error}`)
  return { root: r.root, codes: r.warnings.map((w) => w.code) }
}

describe('parseXmlLite · sintaxis', () => {
  it('Rekordbox mínimo', () => {
    const { root, codes } = ok(
      `<?xml version="1.0" encoding="UTF-8"?>
<DJ_PLAYLISTS Version="1.0.0"><COLLECTION Entries="1">
<TRACK TrackID="1" Name="Song" Artist="A" Tonality="8A" AverageBpm="124.00"/>
</COLLECTION></DJ_PLAYLISTS>`,
    )
    expect(root.name).toBe('DJ_PLAYLISTS')
    const track = root.children[0].children[0]
    expect(track.name).toBe('TRACK')
    expect(track.attrs.Tonality).toBe('8A')
    expect(codes).toEqual([])
  })

  it('Traktor y VirtualDJ con comillas simples y dobles', () => {
    const t = ok(`<NML VERSION="19"><COLLECTION><ENTRY TITLE='X' ARTIST="Y"><INFO KEY="1m"/></ENTRY></COLLECTION></NML>`)
    const entry = t.root.children[0].children[0]
    expect(entry.attrs.TITLE).toBe('X')
    expect(entry.children[0].attrs.KEY).toBe('1m')
    const v = ok(`<VirtualDJ_Database><Song FilePath="a.mp3"><Tags Author="Z"/><Scan Bpm="0.5"/></Song></VirtualDJ_Database>`)
    expect(v.root.children[0].children.map((c) => c.name)).toEqual(['Tags', 'Scan'])
  })

  it('comentarios, instrucciones y CDATA', () => {
    const { root } = ok(`<?xml version="1.0"?><!-- hola --><r><!-- <x/> --><c><![CDATA[a < b & c]]></c><t> hi &amp; bye </t></r>`)
    expect(root.children).toHaveLength(2)
    expect(root.children[0].text).toBe('a < b & c')
    expect(root.children[1].text).toBe(' hi & bye ')
  })

  it('texto solo con espacios se ignora; etiqueta de cierre errónea se tolera', () => {
    const { root } = ok(`<r>\n  <a>\n  <b/></x></a>\n</r>`)
    expect(root.text).toBe('')
    expect(root.children[0].children[0].name).toBe('b')
  })
})

describe('parseXmlLite · entidades', () => {
  it('decodifica las 5 predefinidas y numéricas', () => {
    expect(decodeEntities('&amp;&lt;&gt;&quot;&apos;')).toBe(`&<>"'`)
    expect(decodeEntities('&#65;&#x42;&#x1F3B5;')).toBe('AB🎵')
  })
  it('descarta numéricas inválidas', () => {
    expect(decodeEntities('a&#xD800;b')).toBe('ab')
    expect(decodeEntities('a&#1114112;b')).toBe('ab')
    expect(decodeEntities('a&#0;b&#7;c&#x85;d')).toBe('abcd')
  })
  it('nombradas desconocidas y malformadas quedan literales', () => {
    expect(decodeEntities('&foo;')).toBe('&foo;')
    expect(decodeEntities('&amp')).toBe('&amp')
    expect(decodeEntities('&#;&#x;&#12a;')).toBe('&#;&#x;&#12a;')
    expect(decodeEntities('sin entidades')).toBe('sin entidades')
  })
  it('no expande recursivamente (&amp;lt; → &lt;)', () => {
    expect(decodeEntities('&amp;lt;')).toBe('&lt;')
  })
  it('atributos se decodifican', () => {
    const { root } = ok(`<r a="x &amp; y &#35;"/>`)
    expect(root.attrs.a).toBe('x & y #')
  })
})

describe('parseXmlLite · seguridad', () => {
  it.each(['<!DOCTYPE r>', '<!doctype r>', '<!DocType r [<!ENTITY x "y">]>', '<!eNtItY x "y">'])(
    'rechaza %s',
    (decl) => {
      const r = parseXmlLite(`<?xml version="1.0"?>${decl}<r/>`)
      expect(r).toMatchObject({ ok: false, error: 'XML_DOCTYPE_FORBIDDEN' })
    },
  )

  it('Billion Laughs es rechazado antes de tokenizar', () => {
    const lol = `<?xml version="1.0"?><!DOCTYPE lolz [<!ENTITY lol "lol"><!ENTITY lol2 "&lol;&lol;&lol;">]><lolz>&lol2;</lolz>`
    expect(parseXmlLite(lol)).toMatchObject({ ok: false, error: 'XML_DOCTYPE_FORBIDDEN' })
  })

  it('INPUT_TOO_LARGE con límite configurable', () => {
    expect(parseXmlLite('<r/>', { maxInputBytes: 3 })).toMatchObject({ ok: false, error: 'INPUT_TOO_LARGE' })
    expect(parseXmlLite('<r/>', { maxInputBytes: 4 }).ok).toBe(true)
  })

  it('profundidad: 64 pasa, 65 falla', () => {
    const d = LIBRARY_LIMITS.maxXmlDepth
    const mk = (k: number): string => '<a>'.repeat(k) + '</a>'.repeat(k)
    expect(parseXmlLite(mk(d)).ok).toBe(true)
    expect(parseXmlLite(mk(d + 1))).toMatchObject({ ok: false, error: 'XML_MALFORMED' })
  })

  it('100 000 niveles no desbordan la pila', () => {
    const r = parseXmlLite('<a>'.repeat(100_000))
    expect(r).toMatchObject({ ok: false, error: 'XML_MALFORMED' })
  })

  it('prototype pollution: __proto__/constructor son claves normales', () => {
    const { root } = ok(`<r __proto__="x" constructor="y" prototype="z"/>`)
    expect(Object.getPrototypeOf(root.attrs)).toBeNull()
    expect(root.attrs['__proto__']).toBe('x')
    expect(root.attrs.constructor).toBe('y')
    expect(({} as Record<string, unknown>).polluted).toBeUndefined()
    expect(Object.prototype.hasOwnProperty.call(Object.prototype, 'x')).toBe(false)
  })

  it('muchos "&" sin ";" se procesa en tiempo lineal', () => {
    const t0 = Date.now()
    const r = parseXmlLite(`<r a="${'&'.repeat(200_000)}"/>`)
    expect(r.ok).toBe(true)
    expect(Date.now() - t0).toBeLessThan(2000)
  })
})

describe('parseXmlLite · truncado', () => {
  const cases: Record<string, string> = {
    'a mitad de etiqueta': '<r><a x="1"/><b',
    'a mitad de atributo': '<r><a x="1"/><b y="abc',
    'en comentario': '<r><a x="1"/><!-- sin cerrar',
    'en CDATA': '<r><a x="1"/><![CDATA[sin cerrar',
    'con etiquetas sin cerrar': '<r><a x="1"/><c>',
    'en instrucción': '<r><a x="1"/><?pi sin cerrar',
  }
  it.each(Object.keys(cases))('%s conserva nodos válidos y avisa', (k) => {
    const { root, codes } = ok(cases[k])
    expect(root.name).toBe('r')
    expect(root.children[0].name).toBe('a')
    expect(codes).toEqual(['XML_TRUNCATED'])
  })

  it('sin elemento raíz → XML_MALFORMED', () => {
    for (const x of ['', 'texto', '<?xml version="1.0"?>', '<!-- x -->', '<r']) {
      expect(parseXmlLite(x)).toMatchObject({ ok: false, error: 'XML_MALFORMED' })
    }
  })

  it('los warnings no contienen texto del archivo', () => {
    const r = parseXmlLite('<r><secreto')
    expect(JSON.stringify(r.warnings)).not.toContain('secreto')
  })
})
