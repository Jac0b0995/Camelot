import { KEYS_BY_ID } from '../../data/keys24';
import type { KeyId } from '../../types';
import { CENTER, R_INNER, SEGMENTS, WHEEL_SIZE } from './wheelGeometry';

interface Props {
  active: KeyId;
  onSelect: (id: KeyId) => void;
}

export default function Wheel({ active, onSelect }: Props) {
  const current = KEYS_BY_ID[active];

  return (
    <svg
      viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`}
      className="w-full max-w-md touch-manipulation select-none"
      role="group"
      aria-label="Rueda armónica de 24 tonalidades"
    >
      {SEGMENTS.map((s) => {
        const key = KEYS_BY_ID[s.id];
        const isActive = s.id === active;
        const isMajor = key.mode === 'major';
        return (
          <g
            key={s.id}
            role="button"
            tabIndex={0}
            aria-label={`${key.id}, ${key.openKey}, ${key.classicEs}`}
            aria-pressed={isActive}
            onClick={() => onSelect(s.id)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') onSelect(s.id);
            }}
            className="cursor-pointer outline-none"
          >
            <path
              d={s.path}
              className={
                isActive
                  ? 'fill-amber-400'
                  : isMajor
                    ? 'fill-slate-600'
                    : 'fill-slate-700'
              }
            />
            <text
              x={s.label.x}
              y={s.label.y - 3}
              textAnchor="middle"
              className={`pointer-events-none text-[13px] font-bold ${isActive ? 'fill-slate-900' : 'fill-white'}`}
            >
              {key.id}
            </text>
            <text
              x={s.label.x}
              y={s.label.y + 11}
              textAnchor="middle"
              className={`pointer-events-none text-[10px] ${isActive ? 'fill-slate-800' : 'fill-slate-300'}`}
            >
              {key.openKey}
            </text>
          </g>
        );
      })}
      <circle cx={CENTER} cy={CENTER} r={R_INNER - 6} className="fill-slate-900" />
      <text
        x={CENTER}
        y={CENTER + 6}
        textAnchor="middle"
        className="fill-amber-400 text-[34px] font-extrabold"
      >
        {current.id}
      </text>
      <text x={CENTER} y={CENTER + 24} textAnchor="middle" className="fill-slate-300 text-[12px]">
        {current.openKey} · {current.classicEs}
      </text>
    </svg>
  );
}
