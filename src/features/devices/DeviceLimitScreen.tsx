import { useState } from 'react'
import { fmt } from '../../i18n/i18n'
import { useT } from '../../i18n/langContext'
import { authService } from '../../services/authService'
import { urlWhatsapp, whatsappUtilizable } from '../../services/whatsapp'
import { readDeviceEnv } from './deviceEnv'
import { classifyDevice, type SlotBlockReason } from './deviceSlotPolicy'

interface Props {
  reason: SlotBlockReason
  adminWhatsapp: string
  email: string | null
  /** Reemplaza el equipo registrado de este tipo por este (solo con conexión). */
  onReplace: () => Promise<void>
  onRetry: () => void
}

const FOCO = 'focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400'
const BTN = `flex min-h-11 w-full touch-manipulation items-center justify-center rounded-xl px-4 font-semibold ${FOCO}`

/**
 * F4-01: veredicto explícito del servidor sobre 1 PC + 1 Móvil. Solo aparece con conexión y tras una carga
 * completa; nunca por pérdida de red, caducidad de JWT o actualización de la PWA (INV-3).
 */
export default function DeviceLimitScreen({ reason, adminWhatsapp, email, onReplace, onRetry }: Props) {
  const { t } = useT()
  const [busy, setBusy] = useState(false)
  const [offline, setOffline] = useState(false)
  const tipo = t.devices.type[classifyDevice(readDeviceEnv())]
  const limite = reason === 'slot_limit'
  const wa = whatsappUtilizable(adminWhatsapp)
    ? urlWhatsapp(adminWhatsapp, fmt(t.devices.limit.contactMsg, { email: email ?? '' }))
    : null

  const reemplazar = async () => {
    if (!navigator.onLine) {
      setOffline(true)
      return
    }
    setOffline(false)
    setBusy(true)
    try {
      await onReplace()
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-app p-4">
      <div className="flex w-full max-w-sm flex-col gap-3 rounded-2xl bg-surface p-6 text-center">
        <h1 className="text-xl font-bold text-ink">{t.devices.limit.title}</h1>
        <p className="text-sm text-ink-body">
          {limite ? t.devices.limit.limitBody : fmt(t.devices.limit.conflictBody, { type: tipo })}
        </p>
        <p className="text-xs text-ink-mute">{t.devices.limit.note}</p>
        {email && <p className="break-all text-sm text-ink-mute">{email}</p>}
        <p role="status" aria-live="polite" className="min-h-5 text-sm text-ink-body">
          {busy ? t.devices.limit.replacing : offline ? t.devices.limit.needOnline : ''}
        </p>
        {!limite && (
          <button
            type="button"
            onClick={() => void reemplazar()}
            disabled={busy}
            className={`${BTN} bg-accent text-accent-ink disabled:opacity-50`}
          >
            {busy ? t.devices.limit.replacing : fmt(t.devices.limit.replace, { type: tipo })}
          </button>
        )}
        {limite && wa && (
          <a href={wa} target="_blank" rel="noreferrer" className={`${BTN} bg-accent text-accent-ink`}>
            {t.devices.limit.contactAdmin}
          </a>
        )}
        <button type="button" onClick={onRetry} disabled={busy} className={`${BTN} bg-raised text-ink-body disabled:opacity-50`}>
          {t.devices.limit.retry}
        </button>
        <button type="button" onClick={() => void authService.signOut()} className={`${BTN} bg-raised text-ink-body`}>
          {t.devices.limit.signOut}
        </button>
      </div>
    </main>
  )
}
