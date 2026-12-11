import { fmt } from '../../i18n/i18n'
import type { useT } from '../../i18n/langContext'
import type { PlaylistInfo } from './crateEngine'
import { canToggleScope, decodePlaylist, effectivePlaylistValue, type ScopeState } from './crateFilterState'

type Dict = ReturnType<typeof useT>['t']

const FOCUS = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400'

interface Props {
  t: Dict
  scope: ScopeState
  playlists: readonly PlaylistInfo[]
  onToggle: () => void
}

/** Botón Playlist ↔ Colección: la etiqueta describe exactamente la acción de `toggleScope`. */
export default function CrateScopeToggle({ t, scope, playlists, onToggle }: Props) {
  const can = canToggleScope(scope, playlists)
  const inNamed = decodePlaylist(effectivePlaylistValue(scope.current, playlists)).kind === 'name'
  const last = scope.lastNamed === null ? null : decodePlaylist(scope.lastNamed)
  const back = !inNamed && can && last?.kind === 'name'
  const text = back && last?.kind === 'name' ? fmt(t.crate.scope.backTo, { name: last.name }) : t.crate.scope.toCollection
  return (
    <button
      type="button"
      disabled={!can}
      aria-pressed={can && !inNamed}
      aria-label={can ? text : `${text}. ${t.crate.scope.unavailable}`}
      title={can ? t.crate.scope.aria : t.crate.scope.unavailable}
      onClick={onToggle}
      className={`min-h-11 touch-manipulation rounded-xl px-3 text-sm font-semibold disabled:opacity-50 ${FOCUS} ${can && !inNamed ? 'bg-accent text-accent-ink' : 'bg-raised text-ink'}`}
    >
      {text}
    </button>
  )
}
