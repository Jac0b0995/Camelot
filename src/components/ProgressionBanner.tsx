import { PROGRESSIONS_BY_ID } from '../data/progressions'
import type { ProgCtx } from '../features/progressions/progressionContext'

interface Props {
  ctx: ProgCtx
  onBack: () => void
  onClose: () => void
}

export default function ProgressionBanner({ ctx, onBack, onClose }: Props) {
  const prog = PROGRESSIONS_BY_ID[ctx.progId]
  if (!prog) return null
  return (
    <div
      role="status"
      className="flex w-full max-w-3xl items-center gap-2 rounded-xl bg-raised px-3 text-sm text-ink-body"
    >
      <span className="min-w-0 flex-1 truncate font-semibold">
        ▸ {prog.name} · paso {ctx.idx + 1}/{prog.steps.length}
      </span>
      <button
        onClick={onBack}
        aria-label="Volver a Progresiones"
        className="min-h-11 shrink-0 rounded-xl px-3 font-semibold text-accent-text"
      >
        Volver
      </button>
      <button
        onClick={onClose}
        aria-label="Cerrar contexto de progresión"
        className="min-h-11 min-w-11 shrink-0 rounded-xl font-semibold"
      >
        ✕
      </button>
    </div>
  )
}
