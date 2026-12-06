import type { Progression } from '../../types'

const W = 300
const H = 90
const PAD_X = 12
const PAD_Y = 12

export default function EnergyCurve({ progression }: { progression: Progression }) {
  const { steps, name } = progression
  const n = steps.length
  const pts = steps.map((s, i) => ({
    x: n <= 1 ? W / 2 : PAD_X + (i * (W - 2 * PAD_X)) / (n - 1),
    y: PAD_Y + ((10 - s.energy) / 9) * (H - 2 * PAD_Y),
  }))
  const line = pts.map((p) => `${p.x},${p.y}`).join(' ')
  const area = pts.length
    ? `${pts[0].x},${H - PAD_Y} ${line} ${pts[n - 1].x},${H - PAD_Y}`
    : ''
  const label = `Curva de energía de ${name}: de ${steps[0]?.energy} a ${steps[n - 1]?.energy} sobre 10`

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={label}>
      {[PAD_Y, H / 2, H - PAD_Y].map((y) => (
        <line key={y} x1={PAD_X} x2={W - PAD_X} y1={y} y2={y} className="stroke-ink-mute" strokeOpacity={0.3} strokeWidth={1} />
      ))}
      <polygon points={area} className="fill-raised" />
      <polyline points={line} fill="none" className="stroke-accent-text" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
      {pts.map((p, i) => (
        <circle key={i} cx={p.x} cy={p.y} r={3} className="fill-accent-text" />
      ))}
    </svg>
  )
}
