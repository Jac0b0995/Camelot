import { KEYS_BY_ID } from '../../data/keys24';
import { useT } from '../../i18n/langContext';
import type { KeyId, NotationMode } from '../../types';
import { formatKey, formatKeyShort, splitCenterLabel } from '../notation';
import { CENTER, R_INNER, SEGMENTS, WHEEL_SIZE } from './wheelGeometry';

interface Props {
  active: KeyId;
  onSelect: (id: KeyId) => void;
  mode: NotationMode;
}

export default function Wheel({ active, onSelect, mode }: Props) {
  const { t, lang } = useT();
  const current = KEYS_BY_ID[active];
  const center = formatKey(current, mode);
  const classic = splitCenterLabel(lang === 'en' ? current.classicEn : current.classicEs);

  return (
    <svg
      viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`}
      className="w-full max-w-md touch-manipulation select-none"
      role="group"
      aria-label={t.wheel.aria}
    >
      {SEGMENTS.map((s) => {
        const key = KEYS_BY_ID[s.id];
        const isActive = s.id === active;
        const isMajor = key.mode === 'major';
        const label = formatKeyShort(key, mode);
        return (
          <g
            key={s.id}
            role="button"
            tabIndex={0}
            aria-label={`${key.id}, ${key.openKey}, ${lang === 'en' ? key.classicEn : key.classicEs}`}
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
                  ? 'fill-accent'
                  : isMajor
                    ? 'fill-seg-major'
                    : 'fill-seg-minor'
              }
            />
            <text
              x={s.label.x}
              y={s.label.y - 3}
              textAnchor="middle"
              className={`pointer-events-none text-[14px] font-bold ${isActive ? 'fill-accent-ink' : 'fill-ink'}`}
            >
              {label.primary}
            </text>
            {label.secondary && (
              <text
                x={s.label.x}
                y={s.label.y + 11}
                textAnchor="middle"
                className={`pointer-events-none text-[11px]${isActive ? 'fill-accent-sub' : 'fill-ink-soft'}`}
              >
                {label.secondary}
              </text>
            )}
          </g>
        );
      })}
      <circle cx={CENTER} cy={CENTER} r={R_INNER - 6} className="fill-hub" />
      {mode === 'classic' ? (
        <text x={CENTER} y={CENTER} textAnchor="middle">
          <tspan x={CENTER} dy="2" className="fill-accent-text text-[30px] font-extrabold">{classic.root}</tspan>
          <tspan x={CENTER} dy="22" className="fill-ink-soft text-[14px]">{classic.quality}</tspan>
        </text>
      ) : mode === 'dual' ? (
        <text x={CENTER} y={CENTER} textAnchor="middle">
          <tspan x={CENTER} dy="-6" className="fill-accent-text text-[30px] font-extrabold">{current.id}</tspan>
          <tspan x={CENTER} dy="20" className="fill-ink-soft text-[12px]">{current.openKey}</tspan>
          <tspan x={CENTER} dy="16" className="fill-ink-soft text-[11px]">{current.classicEs}</tspan>
        </text>
      ) : (
        <text
          x={CENTER}
          y={CENTER + 12}
          textAnchor="middle"
          className="fill-accent-text text-[34px] font-extrabold"
        >
          {center.primary}
        </text>
      )}
    </svg>
  );
}
