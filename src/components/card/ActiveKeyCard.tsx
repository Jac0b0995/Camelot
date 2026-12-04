import { KEYS_BY_ID } from '../../data/keys24';
import type { KeyId, NotationMode, PathType } from '../../types';
import { formatKey } from '../notation';

interface Props {
  active: KeyId;
  onSelect: (id: KeyId) => void;
  mode: NotationMode;
}

const PATH_ORDER: { type: PathType; icon: string }[] = [
  { type: 'up', icon: '↑' },
  { type: 'continue', icon: '↔' },
  { type: 'down', icon: '↓' },
  { type: 'jump', icon: '⚡' },
];

export default function ActiveKeyCard({ active, onSelect, mode }: Props) {
  const key = KEYS_BY_ID[active];
  const head = formatKey(key, mode);

  return (
    <section
      className="w-full max-w-md rounded-2xl bg-slate-800 p-5 text-white"
      aria-label={`Tarjeta de ${key.id}`}
    >
      <header className="mb-3">
        <div className="flex items-baseline gap-3">
          <h2 className="text-4xl font-extrabold text-amber-400">{head.primary}</h2>
          <span className="text-lg text-slate-300">{head.secondary}</span>
        </div>
        {mode === 'dual' && (
          <p className="text-sm text-slate-300">
            {key.classicEs} · {key.classicEn}
          </p>
        )}
        <p className="text-xs text-slate-400">
          {key.accidentals} · {key.mood}
        </p>
      </header>

      <div className="mb-4 grid grid-cols-2 gap-2">
        {PATH_ORDER.map(({ type, icon }) => {
          const p = key.paths[type];
          return (
            <button
              key={type}
              type="button"
              onClick={() => onSelect(p.to)}
              className="touch-manipulation rounded-xl bg-slate-700 p-3 text-left hover:bg-slate-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <span className="block text-xs text-slate-300">
                {icon} {p.label}
              </span>
              <span className="block text-xl font-bold text-amber-400">{formatKey(KEYS_BY_ID[p.to], mode).primary}</span>
              <span className="block text-xs text-slate-400">{p.effect}</span>
            </button>
          );
        })}
      </div>

      <ul className="list-disc space-y-1 pl-5 text-sm text-slate-200">
        {key.tips.map((tip) => (
          <li key={tip}>{tip}</li>
        ))}
      </ul>
    </section>
  );
}
