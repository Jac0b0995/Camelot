import { useState } from 'react'
import { formatKey } from '../../components/notation'
import { KEYS_24, KEYS_BY_ID } from '../../data/keys24'
import type { KeyId, NotationMode } from '../../types'
import {
  ACCORDION_IDS,
  BPM_MAX,
  BPM_MIN,
  DEFAULT_BPM_INPUT,
  cabinaGuideVM,
  harmonyVM,
  matrixRows,
  parseBpm,
  phrasingSeconds,
  toggleSection,
  type AccordionId,
} from './theoryViewModel'

interface Props {
  keyId: KeyId
  mode: NotationMode
  onSelectKey: (k: KeyId) => void
}

const TITLES: Record<AccordionId, string> = {
  matrix: 'Matriz de 10 movimientos',
  harmony: 'Armonía',
  cabina: 'Guía de cabina',
}

const label = (k: KeyId, mode: NotationMode) => {
  const l = formatKey(KEYS_BY_ID[k], mode)
  return l.secondary ? `${l.primary} · ${l.secondary}` : l.primary
}

export default function TheoryView({ keyId, mode, onSelectKey }: Props) {
  const [open, setOpen] = useState<AccordionId | null>('matrix')
  const [bpmText, setBpmText] = useState(DEFAULT_BPM_INPUT)
  const bpm = parseBpm(bpmText)

  return (
    <section className="flex w-full max-w-3xl flex-col gap-3" aria-label="Teoría">
      <label className="flex flex-col gap-1 text-sm text-ink-soft">
        Tonalidad de estudio
        <select
          value={keyId}
          onChange={(e) => onSelectKey(e.target.value as KeyId)}
          className="min-h-11 rounded-xl bg-raised px-3 text-base text-ink-body"
        >
          {KEYS_24.map((k) => (
            <option key={k.id} value={k.id}>
              {label(k.id, mode)}
            </option>
          ))}
        </select>
      </label>

      {ACCORDION_IDS.map((id) => {
        const expanded = open === id
        return (
          <div key={id} className="rounded-xl bg-surface">
            <button
              onClick={() => setOpen(toggleSection(open, id))}
              aria-expanded={expanded}
              aria-controls={`panel-${id}`}
              className="flex min-h-11 w-full items-center justify-between rounded-xl px-4 text-left text-sm font-bold text-ink"
            >
              {TITLES[id]}
              <span aria-hidden="true">{expanded ? '−' : '+'}</span>
            </button>
            {expanded && (
              <div id={`panel-${id}`} className="flex flex-col gap-2 px-4 pb-4">
                {id === 'matrix' && <Matrix keyId={keyId} mode={mode} />}
                {id === 'harmony' && <Harmony keyId={keyId} />}
                {id === 'cabina' && (
                  <Cabina bpmText={bpmText} setBpmText={setBpmText} bpm={bpm} />
                )}
              </div>
            )}
          </div>
        )
      })}
    </section>
  )
}

function Matrix({ keyId, mode }: { keyId: KeyId; mode: NotationMode }) {
  return (
    <ul className="flex flex-col gap-2">
      {matrixRows(keyId).map((r) => (
        <li key={r.id} className="rounded-xl bg-raised p-3 text-sm text-ink-body">
          <p className="font-semibold">
            {r.label} → {label(r.toKey, mode)}
          </p>
          <p className="text-ink-soft">
            {r.semitones} semitonos · {r.shared} notas compartidas
          </p>
          <p className="text-ink-soft">EQ: {r.eq}</p>
        </li>
      ))}
    </ul>
  )
}

function Harmony({ keyId }: { keyId: KeyId }) {
  const vm = harmonyVM(keyId)
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="rounded-xl bg-raised p-3 text-ink-body">
        <p className="font-semibold">Tríadas y función armónica</p>
        <p className="text-ink-soft">
          {vm.triads.map((t) => `${t.roman} ${t.chord} (${t.function})`).join(' · ')}
        </p>
        <ul className="mt-2 text-ink-soft">
          {Object.values(vm.functions).map((f) => (
            <li key={f.id}>
              <b className="text-ink-body">
                {f.id} · {f.name}:
              </b>{' '}
              {f.feeling}
            </li>
          ))}
          <li>
            <b className="text-ink-body">{vm.destinoAlterno.grados}:</b> {vm.destinoAlterno.explicacion}
          </li>
        </ul>
      </div>
      {vm.minors.map((m) => (
        <div key={m.id} className="rounded-xl bg-raised p-3 text-ink-body">
          <p className="font-semibold">{m.name}</p>
          <p className="text-ink-soft">{m.notes.join(' ')}</p>
          <p className="text-ink-soft">{m.change}</p>
        </div>
      ))}
      <div className="rounded-xl bg-raised p-3 text-ink-body">
        <p className="font-semibold">Cadencias</p>
        <ul className="text-ink-soft">
          {vm.cadences.map((c) => (
            <li key={c.id}>
              {c.name} ({c.formula}
              {c.abrsm ? ` · ${c.abrsm}` : ''}): {c.chords[0]} → {c.chords[1]}
            </li>
          ))}
        </ul>
        <p className="mt-2 text-ink-soft">{vm.cadenceRule}</p>
      </div>
      <div className="rounded-xl bg-raised p-3 text-ink-body">
        <p className="font-semibold">Modos</p>
        <ul className="text-ink-soft">
          {vm.modes.map((m) => (
            <li key={m.id}>
              {m.name} en {m.tonic}: nota característica {m.characteristic.note} ({m.characteristic.label})
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-xl bg-raised p-3 text-ink-body">
        <p className="font-semibold">{vm.interchange.name}</p>
        <p className="text-ink-soft">{vm.interchange.description}</p>
        <p className="text-ink-soft">{vm.interchange.effect}</p>
      </div>
    </div>
  )
}

function Cabina({
  bpmText,
  setBpmText,
  bpm,
}: {
  bpmText: string
  setBpmText: (s: string) => void
  bpm: number | null
}) {
  const vm = cabinaGuideVM()
  return (
    <div className="flex flex-col gap-3 text-sm">
      <div className="rounded-xl bg-raised p-3 text-ink-body">
        <p className="font-semibold">Reglas del Break</p>
        <ul className="text-ink-soft">
          {vm.rules.map((r) => (
            <li key={r.id}>
              <b className="text-ink-body">{r.titulo}:</b> {r.razon}
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-xl bg-raised p-3 text-ink-body">
        <p className="font-semibold">{vm.dropRule.titulo}</p>
        <p className="text-ink-soft">{vm.dropRule.teoria}</p>
        <p className="text-ink-soft">{vm.dropRule.frustra}</p>
        <p className="text-ink-soft">{vm.dropRule.contraste}</p>
      </div>
      <div className="rounded-xl bg-raised p-3 text-ink-body">
        <p className="font-semibold">6 señales de pista (Crowdreading)</p>
        <ul className="flex flex-col gap-2 text-ink-soft">
          {vm.signals.map((s) => (
            <li key={s.id}>
              <b className="text-ink-body">{s.senal}</b>
              <br />
              Diagnóstico: {s.diagnostico}.
              <br />
              Acción: {s.accion}
            </li>
          ))}
        </ul>
      </div>
      <div className="rounded-xl bg-raised p-3 text-ink-body">
        <p className="font-semibold">Mezcla de tonalidades lejanas</p>
        <ol className="text-ink-soft">
          {vm.farMix.map((p) => (
            <li key={p.paso}>
              {p.paso}. <b className="text-ink-body">{p.titulo}:</b> {p.accion}
            </li>
          ))}
        </ol>
      </div>
      <div className="rounded-xl bg-raised p-3 text-ink-body">
        <p className="font-semibold">Key Lock ({vm.keyLock.pct} por semitono)</p>
        <p className="text-ink-soft">{vm.keyLock.text}</p>
        <p className="text-ink-soft">{vm.keyLock.warning}</p>
      </div>
      <div className="rounded-xl bg-raised p-3 text-ink-body">
        <label className="flex flex-col gap-1 font-semibold">
          Fraseo (BPM)
          <input
            value={bpmText}
            onChange={(e) => setBpmText(e.target.value)}
            inputMode="numeric"
            aria-invalid={bpm === null}
            className="min-h-11 rounded-xl bg-surface px-3 text-base text-ink"
          />
        </label>
        {bpm === null ? (
          <p role="alert" className="text-ink-soft">
            BPM entre {BPM_MIN} y {BPM_MAX}.
          </p>
        ) : (
          <ul className="text-ink-soft">
            {phrasingSeconds(bpm).map((p) => (
              <li key={p.bars}>
                {p.bars} compases: {p.text}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
