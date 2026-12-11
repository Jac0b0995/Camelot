// Lector XML ligero de una sola pasada, O(n), sin DOM ni red (F3-01 · Ola 2, OWASP ASVS 5.0 V1/V5).
// Sin regex globales, sin recursión, sin expansión de entidades personalizadas (bloquea XXE/Billion Laughs).
import { addWarning, LIBRARY_LIMITS, type ParseWarning } from './libraryTypes'

export interface XmlNode {
  name: string
  /** Objeto sin prototipo: `__proto__`/`constructor` son claves normales y no contaminan. */
  attrs: Record<string, string>
  children: XmlNode[]
  text: string
}

export type XmlLiteError = 'INPUT_TOO_LARGE' | 'XML_DOCTYPE_FORBIDDEN' | 'XML_MALFORMED'

export type XmlLiteResult =
  | { ok: true; root: XmlNode; warnings: ParseWarning[] }
  | { ok: false; error: XmlLiteError; warnings: ParseWarning[] }

export interface XmlLiteOptions {
  maxInputBytes?: number
}

const GT = 0x3e
const SLASH = 0x2f
const BANG = 0x21
const QMARK = 0x3f
const EQ = 0x3d
const DQ = 0x22
const SQ = 0x27

function isWs(c: number): boolean {
  return c === 0x20 || c === 0x09 || c === 0x0a || c === 0x0d
}

/** Compara `word` (minúsculas) con s[at..] sin distinguir mayúsculas, sin crear subcadenas. */
function matchCI(s: string, at: number, word: string): boolean {
  for (let k = 0; k < word.length; k++) {
    if ((s.charCodeAt(at + k) | 0x20) !== word.charCodeAt(k)) return false
  }
  return true
}

export function hasForbiddenDecl(s: string): boolean {
  let p = s.indexOf('<!')
  while (p !== -1) {
    if (matchCI(s, p + 2, 'doctype') || matchCI(s, p + 2, 'entity')) return true
    p = s.indexOf('<!', p + 2)
  }
  return false
}

function startsAt(s: string, at: number, token: string): boolean {
  for (let k = 0; k < token.length; k++) {
    if (s.charCodeAt(at + k) !== token.charCodeAt(k)) return false
  }
  return true
}

function isValidCodePoint(cp: number): boolean {
  if (!Number.isFinite(cp) || cp <= 0 || cp > 0x10ffff) return false
  if (cp >= 0xd800 && cp <= 0xdfff) return false
  if (cp === 0xfffe || cp === 0xffff) return false
  if (cp < 0x20 && cp !== 0x09 && cp !== 0x0a && cp !== 0x0d) return false
  if (cp >= 0x7f && cp <= 0x9f) return false
  return true
}

/** Devuelve el texto de reemplazo, '' si es una referencia numérica inválida, o null si no se reconoce. */
function resolveEntity(body: string): string | null {
  switch (body) {
    case 'amp':
      return '&'
    case 'lt':
      return '<'
    case 'gt':
      return '>'
    case 'quot':
      return '"'
    case 'apos':
      return "'"
  }
  if (body.charCodeAt(0) !== 0x23 /* # */) return null
  const hex = body.charCodeAt(1) === 0x78 /* x */
  const start = hex ? 2 : 1
  if (body.length <= start) return null
  let cp = 0
  for (let k = start; k < body.length; k++) {
    const c = body.charCodeAt(k)
    let d: number
    if (c >= 0x30 && c <= 0x39) d = c - 0x30
    else if (hex && c >= 0x61 && c <= 0x66) d = c - 0x61 + 10
    else if (hex && c >= 0x41 && c <= 0x46) d = c - 0x41 + 10
    else return null
    cp = cp * (hex ? 16 : 10) + d
  }
  return isValidCodePoint(cp) ? String.fromCodePoint(cp) : ''
}

/** Solo 5 entidades predefinidas + numéricas válidas. Cualquier otra queda literal. */
export function decodeEntities(s: string): string {
  let amp = s.indexOf('&')
  if (amp === -1) return s
  let out = ''
  let last = 0
  while (amp !== -1) {
    // Búsqueda acotada del ';' (máx. 10 caracteres) para evitar coste cuadrático.
    const limit = Math.min(s.length, amp + 11)
    let semi = -1
    for (let k = amp + 1; k < limit; k++) {
      if (s.charCodeAt(k) === 0x3b) {
        semi = k
        break
      }
    }
    const r = semi === -1 ? null : resolveEntity(s.slice(amp + 1, semi))
    if (r === null) {
      amp = s.indexOf('&', amp + 1)
      continue
    }
    out += s.slice(last, amp) + r
    last = semi + 1
    amp = s.indexOf('&', last)
  }
  return out + s.slice(last)
}

function newNode(name: string, attrs: Record<string, string>): XmlNode {
  return { name, attrs, children: [], text: '' }
}

export function parseXmlLite(input: string, options?: XmlLiteOptions): XmlLiteResult {
  const warnings: ParseWarning[] = []
  const maxInput = options?.maxInputBytes ?? LIBRARY_LIMITS.maxInputBytes
  if (input.length > maxInput) return { ok: false, error: 'INPUT_TOO_LARGE', warnings }
  if (hasForbiddenDecl(input)) return { ok: false, error: 'XML_DOCTYPE_FORBIDDEN', warnings }

  const n = input.length
  const stack: XmlNode[] = []
  let root: XmlNode | null = null
  let truncated = false
  let i = 0

  const addText = (from: number, to: number): void => {
    if (stack.length === 0) return
    let allWs = true
    for (let k = from; k < to; k++) {
      if (!isWs(input.charCodeAt(k))) {
        allWs = false
        break
      }
    }
    if (allWs) return
    stack[stack.length - 1].text += decodeEntities(input.slice(from, to))
  }

  while (i < n) {
    const lt = input.indexOf('<', i)
    if (lt === -1) {
      addText(i, n)
      break
    }
    if (lt > i) addText(i, lt)
    i = lt
    if (i + 1 >= n) {
      truncated = true
      break
    }
    const c1 = input.charCodeAt(i + 1)

    if (c1 === QMARK) {
      const end = input.indexOf('?>', i + 2)
      if (end === -1) {
        truncated = true
        break
      }
      i = end + 2
      continue
    }

    if (c1 === BANG) {
      if (startsAt(input, i, '<!--')) {
        const end = input.indexOf('-->', i + 4)
        if (end === -1) {
          truncated = true
          break
        }
        i = end + 3
      } else if (startsAt(input, i, '<![CDATA[')) {
        const end = input.indexOf(']]>', i + 9)
        if (end === -1) {
          truncated = true
          break
        }
        if (stack.length > 0) stack[stack.length - 1].text += input.slice(i + 9, end)
        i = end + 3
      } else {
        const end = input.indexOf('>', i + 2)
        if (end === -1) {
          truncated = true
          break
        }
        i = end + 1
      }
      continue
    }

    if (c1 === SLASH) {
      const gt = input.indexOf('>', i + 2)
      if (gt === -1) {
        truncated = true
        break
      }
      const name = input.slice(i + 2, gt).trim()
      for (let k = stack.length - 1; k >= 0; k--) {
        if (stack[k].name === name) {
          stack.length = k
          break
        }
      }
      i = gt + 1
      continue
    }

    // Etiqueta de apertura
    let j = i + 1
    while (j < n) {
      const c = input.charCodeAt(j)
      if (isWs(c) || c === SLASH || c === GT) break
      j++
    }
    if (j === i + 1) {
      // '<' suelto sin nombre: se ignora ese carácter
      i++
      continue
    }
    const name = input.slice(i + 1, j)
    const attrs = Object.create(null) as Record<string, string>
    let selfClose = false
    let closed = false
    while (j < n) {
      while (j < n && isWs(input.charCodeAt(j))) j++
      if (j >= n) break
      const c = input.charCodeAt(j)
      if (c === GT) {
        j++
        closed = true
        break
      }
      if (c === SLASH) {
        if (input.charCodeAt(j + 1) === GT) {
          selfClose = true
          closed = true
          j += 2
          break
        }
        j++
        continue
      }
      let k = j
      while (k < n) {
        const d = input.charCodeAt(k)
        if (isWs(d) || d === EQ || d === GT || d === SLASH) break
        k++
      }
      const aname = input.slice(j, k)
      while (k < n && isWs(input.charCodeAt(k))) k++
      let value = ''
      if (input.charCodeAt(k) === EQ) {
        k++
        while (k < n && isWs(input.charCodeAt(k))) k++
        const q = input.charCodeAt(k)
        if (q === DQ || q === SQ) {
          const e = input.indexOf(q === DQ ? '"' : "'", k + 1)
          if (e === -1) {
            j = n
            break
          }
          value = decodeEntities(input.slice(k + 1, e))
          k = e + 1
        } else {
          const vs = k
          while (k < n) {
            const d = input.charCodeAt(k)
            if (isWs(d) || d === GT) break
            k++
          }
          value = decodeEntities(input.slice(vs, k))
        }
      }
      if (aname !== '') attrs[aname] = value
      j = k > j ? k : j + 1
    }
    if (!closed) {
      truncated = true
      break
    }
    if (stack.length + 1 > LIBRARY_LIMITS.maxXmlDepth) {
      return { ok: false, error: 'XML_MALFORMED', warnings }
    }
    const node = newNode(name, attrs)
    if (stack.length > 0) stack[stack.length - 1].children.push(node)
    else if (root === null) root = node
    if (!selfClose) stack.push(node)
    i = j
  }

  if (stack.length > 0) truncated = true
  if (root === null) return { ok: false, error: 'XML_MALFORMED', warnings }
  if (truncated) addWarning(warnings, { code: 'XML_TRUNCATED' })
  return { ok: true, root, warnings }
}
