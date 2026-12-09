import type { NotationMode } from '../../types';
import { useT } from '../../i18n/langContext';
import { NOTATION_MODES } from '../notation';

interface Props {
  mode: NotationMode;
  onChange: (mode: NotationMode) => void;
}

export default function NotationSelector({ mode, onChange }: Props) {
  const { t } = useT();
  return (
    <header className="w-full">
      <div
        role="radiogroup"
        aria-label={t.notation.aria}
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {NOTATION_MODES.map((m) => {
          const o = { mode: m, ...t.notation[m] };
          const selected = m === mode;
          return (
            <button
              key={o.mode}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(o.mode)}
              className={`touch-manipulation rounded-xl px-3 py-3 text-center focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                selected
                  ? 'bg-amber-400 text-accent-ink'
                  : 'bg-surface text-ink hover:bg-raised'
              }`}
            >
              <span className="block text-sm font-bold">{o.label}</span>
              <span className={`block truncate text-[11px] ${selected ? 'text-accent-sub' : 'text-ink-mute'}`}>
                {o.hint}
              </span>
            </button>
          );
        })}
      </div>
    </header>
  );
}
