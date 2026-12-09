import { useState } from 'react';
import { KEYS_BY_ID } from '../../data/keys24';
import { useT } from '../../i18n/langContext';
import { fmt } from '../../i18n/i18n';
import type { MoveId, RiskLevel } from '../../data/moves';
import { enharmonicLabel, groupMovesByRisk, rescueSteps, toggleExpanded } from '../../features/cabina/cabinaViewModel';
import type { KeyId, NotationMode } from '../../types';
import { formatKey } from '../notation';

interface Props {
  active: KeyId;
  onSelect: (id: KeyId) => void;
  mode: NotationMode;
  /** En Cabina el rescate vive en la vista principal. */
  hideRescue?: boolean;
}

const RISK_BORDER: Record<RiskLevel, string> = {
  safe: 'border-emerald-500',
  medium: 'border-amber-500',
  high: 'border-red-500',
};

interface UiState {
  keyId: KeyId;
  chip: MoveId | null;
  rescue: boolean;
}

export default function ActiveKeyCard({ active, onSelect, mode, hideRescue = false }: Props) {
  const { t } = useT();
  const key = KEYS_BY_ID[active];
  const head = formatKey(key, mode);
  const enh = enharmonicLabel(key.id);
  const groups = groupMovesByRisk(key.id);

  // El estado se reinicia solo al cambiar de tonalidad (chip abierto → null).
  const [ui, setUi] = useState<UiState>({ keyId: active, chip: null, rescue: false });
  const current: UiState = ui.keyId === key.id ? ui : { keyId: key.id, chip: null, rescue: false };
  const patch = (p: Partial<UiState>) => setUi({ ...current, ...p });

  return (
    <section
      className="w-full max-w-md rounded-2xl bg-surface p-5 text-ink"
      aria-label={fmt(t.card.aria, { key: key.id })}
    >
      <header className="mb-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-baseline gap-3">
              <h2 className="text-4xl font-extrabold text-accent-text">{head.primary}</h2>
              <span className="text-lg text-ink-soft">{head.secondary}</span>
            </div>
            {mode === 'dual' && (
              <p className="text-sm text-ink-soft">
                {key.classicEs} · {key.classicEn}
              </p>
            )}
            {enh && <p className="text-sm text-ink-soft">{fmt(t.card.enharmonic, { value: enh })}</p>}
          </div>
          {!hideRescue && (
          <button
            type="button"
            onClick={() => patch({ rescue: !current.rescue })}
            aria-expanded={current.rescue}
            className="min-h-11 shrink-0 touch-manipulation rounded-xl bg-red-600 px-3 text-sm font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            {t.card.rescue}
          </button>
          )}
        </div>
        <p className="text-sm text-ink-soft">
          {key.accidentals} · {t.mood[key.id]}
        </p>
      </header>

      {current.rescue && !hideRescue && (
        <ol className="mb-4 space-y-2 rounded-xl bg-raised p-3 text-sm text-ink-body">
          {rescueSteps().map((p) => (
            <li key={p.paso}>
              <span className="font-bold text-ink">
                {p.paso}. {t.rescue[p.paso - 1].titulo}
              </span>
              <span className="block">{t.rescue[p.paso - 1].accion}</span>
            </li>
          ))}
        </ol>
      )}

      <div className="mb-4 space-y-3">
        {groups.map((g) => (
          <div key={g.risk} role="group" aria-label={fmt(t.card.movesAria, { title: t.risk[g.risk] })}>
            <h3 className="mb-1 text-sm font-semibold text-ink-soft">
              <span aria-hidden="true">{g.icon} </span>
              {t.risk[g.risk]} · {g.range}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {g.chips.map((c) => {
                const open = current.chip === c.moveId;
                return (
                  <div
                    key={c.moveId}
                    className={`rounded-xl border-l-4 bg-raised ${RISK_BORDER[g.risk]} ${open ? 'col-span-2' : ''}`}
                  >
                    <button
                      type="button"
                      onClick={() => patch({ chip: toggleExpanded(current.chip, c.moveId) })}
                      aria-expanded={open}
                      className="flex min-h-11 w-full touch-manipulation items-center justify-between gap-2 rounded-xl px-3 py-1 text-left hover:bg-raised-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      <span className="min-w-0">
                        <span className="block line-clamp-2 text-xs leading-snug text-ink-soft">{t.moves[c.moveId].label}</span>
                        <span className="block text-lg font-bold leading-tight text-accent-text">
                          {formatKey(KEYS_BY_ID[c.toKey], mode).primary}
                        </span>
                      </span>
                      <span className="text-sm font-semibold text-ink-body">{c.shared}</span>
                    </button>
                    {open && (
                      <div className="space-y-2 px-3 pb-3 text-sm text-ink-body">
                        <p>{t.moves[c.moveId].emotion}</p>
                        <p>
                          <span className="font-semibold text-ink">{t.card.eq}</span>
                          {t.moves[c.moveId].eq}
                        </p>
                        <button
                          type="button"
                          onClick={() => onSelect(c.toKey)}
                          className="min-h-11 w-full touch-manipulation rounded-xl bg-accent px-3 text-sm font-bold text-accent-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                        >
                          {fmt(t.card.goTo, { key: formatKey(KEYS_BY_ID[c.toKey], mode).primary })}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <ul className="list-disc space-y-1 pl-5 text-sm text-ink-body">
        {t.tips[key.mode].map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>
    </section>
  );
}
