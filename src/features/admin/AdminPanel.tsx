import { useCallback, useEffect, useMemo, useState } from 'react';
import { authService } from '../../services/authService';
import type { Profile } from '../../types';
import { ETIQUETA, FILTROS, categoria, filtrarYOrdenar, formatoFecha, textoDias, type Categoria, type Filtro } from './adminList';

const COLOR: Record<Categoria, string> = {
  admin: 'bg-accent text-accent-ink',
  free: 'bg-raised text-ink-body',
  paid: 'bg-emerald-600 text-white',
  expired: 'bg-red-600 text-white',
  pending: 'bg-amber-600 text-white',
  suspended: 'bg-slate-600 text-white',
};

function Fila({ p, nowMs }: { p: Profile; nowMs: number }) {
  const cat = categoria(p, nowMs);
  const dias = textoDias(p, nowMs);
  const conFecha = cat === 'paid' || cat === 'expired';
  return (
    <li className="flex flex-col gap-1 rounded-xl bg-surface p-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <p className="truncate font-semibold text-ink">{p.email}</p>
        <p className="text-xs text-ink-mute">
          {p.device_id ? `📱 Dispositivo vinculado${p.device_label ? `: ${p.device_label}` : ''}` : 'Sin dispositivo vinculado'}
        </p>
      </div>
      <div className="flex flex-col gap-1 sm:items-end sm:text-right">
        <span className={`w-fit rounded-full px-2 py-0.5 text-xs font-semibold ${COLOR[cat]}`}>
          {ETIQUETA[cat]}
          {cat === 'admin' ? ' · solo lectura' : ''}
        </span>
        {dias && <span className="text-sm text-ink-body">{dias}</span>}
        {conFecha && <span className="text-xs text-ink-mute">Última acreditación: {formatoFecha(p.last_renewed_at)}</span>}
      </div>
    </li>
  );
}

export default function AdminPanel({ nowMs }: { nowMs: number }) {
  const [lista, setLista] = useState<Profile[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [busqueda, setBusqueda] = useState('');

  const cargar = useCallback(async () => {
    setCargando(true);
    const r = await authService.listProfiles();
    setLista(r.profiles);
    setError(r.error);
    setCargando(false);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void cargar();
  }, [cargar]);

  const visibles = useMemo(() => filtrarYOrdenar(lista, filtro, busqueda, nowMs), [lista, filtro, busqueda, nowMs]);

  return (
    <section className="flex w-full max-w-3xl flex-col gap-3">
      <div className="flex gap-2">
        <input
          type="search"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Buscar por correo…"
          className="min-w-0 flex-1 rounded-xl bg-surface px-3 py-2 text-ink placeholder:text-ink-mute"
        />
        <button onClick={() => void cargar()} className="rounded-xl bg-raised px-3 py-2 text-ink-body" aria-label="Recargar lista">
          ↻
        </button>
      </div>
      <div className="flex flex-wrap gap-2">
        {FILTROS.map((f) => (
          <button
            key={f.id}
            onClick={() => setFiltro(f.id)}
            aria-pressed={filtro === f.id}
            className={`rounded-full px-3 py-1 text-sm font-medium ${filtro === f.id ? 'bg-accent text-accent-ink' : 'bg-raised text-ink-body'}`}
          >
            {f.label}
          </button>
        ))}
      </div>
      {cargando && <p className="text-ink-mute">Cargando cuentas…</p>}
      {error && <p className="text-red-500">No se pudo cargar la lista: {error}</p>}
      {!cargando && !error && (
        <>
          <p className="text-xs text-ink-mute">{visibles.length} de {lista.length} cuentas</p>
          {visibles.length === 0 ? (
            <p className="text-ink-mute">No hay cuentas para mostrar.</p>
          ) : (
            <ul className="flex flex-col gap-2">
              {visibles.map((p) => (
                <Fila key={p.id} p={p} nowMs={nowMs} />
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
