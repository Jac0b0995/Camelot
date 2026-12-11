import { RESCATE_3S } from '../data/cabina'
import { TIPS } from '../data/keys24'
import { MIX_MOVES, type MoveId } from '../data/moves'
import type { KeyId, NotationMode } from '../types'

// Diccionario base (ES). `en.ts` debe cumplir el mismo tipo `Dict`.
// Textos de moves/rescate/mood se derivan de los datos puros: una sola fuente en español.
export const es = {
  common: { loading: 'Cargando…', version: 'Camelot v{v}' },
  lang: { toggle: 'Cambiar idioma a inglés', current: 'ES' },
  nav: {
    aria: 'Vistas',
    wheel: { short: 'Rueda', long: 'Rueda de tonalidades' },
    progressions: { short: 'Progres.', long: 'Progresiones' },
    theory: { short: 'Teoría', long: 'Teoría y estudio' },
    profile: { short: 'Perfil', long: 'Perfil' },
    admin: { short: 'Admin', long: 'Panel de administración' },
  },
  notation: {
    aria: 'Nomenclatura',
    dual: { label: 'Doble', hint: 'Camelot + Open Key' },
    camelot: { label: 'Camelot', hint: 'Rekordbox / Serato / VDJ' },
    openkey: { label: 'Open Key', hint: 'Traktor' },
    classic: { label: 'Clásica', hint: 'Teoría musical' },
  } satisfies Record<NotationMode | 'aria', unknown>,
  theme: { toLight: 'Cambiar a modo claro', toDark: 'Cambiar a modo oscuro' },
  wheel: { aria: 'Rueda armónica de 24 tonalidades' },
  card: {
    aria: 'Tarjeta de {key}',
    enharmonic: 'Enarmónica: {value}',
    rescue: '🆘 Rescate 3 s',
    eq: 'EQ: ',
    goTo: 'Ir a {key}',
    movesAria: 'Movimientos {title}',
  },
  mode: {
    aria: 'Modo de trabajo',
    cabina: { label: 'Cabina', hint: 'Club · móvil' },
    estudio: { label: 'Estudio', hint: 'Casa · escritorio' },
  },
  cabina: {
    anchorAria: 'Tonalidad ancla {key}. Toca para mostrar u ocultar la rueda y los movimientos',
    next: 'Siguiente movimiento',
    more: 'Más',
    less: 'Menos',
    moreAria: 'Mostrar rueda y demás movimientos',
    lessAria: 'Ocultar rueda y demás movimientos',
  },
  wakeLock: {
    active: '● Pantalla siempre encendida',
    inactive: '○ Pantalla sin bloqueo',
    unsupported: '– Pantalla encendida: no disponible',
    error: '⚠ No se pudo mantener la pantalla encendida',
  },
  iosInstall: {
    regionAria: 'Recomendación de instalación en iPhone y iPad',
    title: 'Instala Camelot para no perder tu librería',
    body: 'Safari borra los datos de sitios que no abres en 7 días. Toca Compartir → Añadir a pantalla de inicio y tu librería quedará a salvo.',
    dismiss: 'Descartar',
    dismissAria: 'Descartar aviso de instalación',
  },
  risk: { safe: 'Seguro', medium: 'Medio', high: 'Arriesgado' },
  rescue: RESCATE_3S.map(({ titulo, accion }) => ({ titulo, accion })),
  moves: Object.fromEntries(
    MIX_MOVES.map((m) => [m.id, { label: m.label, emotion: m.emotion, eq: m.eqTechnique }]),
  ) as Record<MoveId, { label: string; emotion: string; eq: string }>,
  mood: {
    '1A': 'Descendente y profundo · textura densa',
    '2A': 'Tensión sostenida · textura hipnótica',
    '3A': 'Descendente y sobrio · textura opaca',
    '4A': 'Tensión creciente · textura densa',
    '5A': 'Firme y grave · peso central',
    '6A': 'Descendente y cálido · textura envolvente',
    '7A': 'Retrospectivo · textura cálida y cercana',
    '8A': 'Centro de gravedad · pivote neutro',
    '9A': 'Flotante · textura melódica y abierta',
    '10A': 'Contenido · tensión baja y sostenida',
    '11A': 'Ascendente y oscuro · textura envolvente',
    '12A': 'Ascendente y frío · textura metálica',
    '1B': 'Ascendente y brillante · textura abierta',
    '2B': 'Expansivo · textura luminosa',
    '3B': 'Descendente y suave · textura cálida',
    '4B': 'Ascenso gradual · textura soul',
    '5B': 'Estable y amplio · textura redonda',
    '6B': 'Avance fluido · textura ligera',
    '7B': 'Abierto y ligero · pulso suave',
    '8B': 'Centro de gravedad · textura limpia',
    '9B': 'Ascendente · textura brillante y rítmica',
    '10B': 'Ascenso marcado · textura amplia',
    '11B': 'Pico de energía · textura intensa',
    '12B': 'Ascendente y brillante · tensión alta',
  } satisfies Record<KeyId, string>,
  tips: { major: TIPS.major, minor: TIPS.minor },
}

export type Dict = typeof es
