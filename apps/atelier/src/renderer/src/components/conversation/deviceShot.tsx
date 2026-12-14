import { useEffect, useState } from 'react'
import type { ShotDevice } from '../../../../shared/deviceShot'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Loader2, Smartphone } from '@/components/ui/icons'
import type { Pasted } from './composer'

// The pictures the box is offered from outside: a device's screen asked for, a capture of the Mac just taken.

/**
 * A device's screen, put in the message being written (Theo, 2026-12-10: « un bouton pour screen un device pour
 * l'insérer directement dans le message », his real iPhone first): beside the '+', a phone; its menu lists what is
 * plugged in or on — the iPhone, the simulators, the Android devices —, read as it opens. One picked, its screen joins
 * the message where the caret is, as a pasted image. The menu stays while it is taken — a few seconds for the iPhone,
 * over its cable — and says why when it can't.
 */
export function DeviceShot({ onShot }: { onShot: (img: Pasted) => void }): React.JSX.Element | null {
  const [devices, setDevices] = useState<ShotDevice[] | null>(null)
  const [taking, setTaking] = useState('')
  const [failed, setFailed] = useState('')
  const [open, setOpen] = useState(false)
  if (typeof window.atelier?.deviceShot?.list !== 'function') return null
  const show = (o: boolean): void => {
    if (taking) return
    setOpen(o)
    if (!o) return
    setFailed('')
    setDevices(null)
    void window.atelier.deviceShot
      .list()
      .then(setDevices)
      .catch(() => setDevices([]))
  }
  const take = (d: ShotDevice): void => {
    setTaking(d.id)
    setFailed('')
    void window.atelier.deviceShot.take(d).then((r) => {
      setTaking('')
      if ('error' in r) return setFailed(r.error === 'no-device' ? t('conversation.deviceShot.noUsb') : t('conversation.deviceShot.failed', { reason: r.error }))
      onShot({ mediaType: r.mediaType, data: r.data, url: `data:${r.mediaType};base64,${r.data}` })
      setOpen(false)
    })
  }
  return (
    <DropdownMenu open={open} onOpenChange={show}>
      <DropdownMenuTrigger asChild>
        <Button variant="quiet" size="icon-sm" type="button" title={t('conversation.deviceShot.button')} aria-label={t('conversation.deviceShot.button')}>
          {taking ? <Loader2 className="animate-spin" /> : <Smartphone />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-menu">
        <DropdownMenuLabel>{t('conversation.deviceShot.title')}</DropdownMenuLabel>
        {devices === null && <p className="px-2 py-1.5 text-sm text-muted">{t('conversation.deviceShot.looking')}</p>}
        {devices?.length === 0 && <p className="px-2 py-1.5 text-sm text-muted">{t('conversation.deviceShot.none')}</p>}
        {devices?.map((d) => (
          <DropdownMenuItem
            key={d.id}
            disabled={!!taking}
            onSelect={(e) => {
              e.preventDefault()
              take(d)
            }}
            className="h-auto py-1.5"
          >
            {taking === d.id ? <Loader2 className="animate-spin" /> : <Smartphone />}
            <span className="flex min-w-0 flex-col">
              <span className="truncate">{d.name}</span>
              <span className="truncate text-xs font-normal text-muted">{taking === d.id && d.kind === 'iphone' ? t('conversation.deviceShot.starting') : t(`conversation.deviceShot.kind.${d.kind}`)}</span>
            </span>
          </DropdownMenuItem>
        ))}
        {failed && <p className="max-w-72 px-2 py-1.5 text-xs leading-snug text-danger-text">{failed}</p>}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Every box offering a capture: told when one of them takes it or puts it away. */
const settled = new Set<(data: string) => void>()

/**
 * A capture of the Mac just taken, offered above the box (Theo, 2026-10-14): one click attaches it, or it goes away by
 * itself after a minute; taken or put away in one conversation, it leaves the others' boxes too (2026-11-30).
 */
export function useScreenshotOffer(): { offer: (Pasted & { copied?: boolean }) | null; settle: () => void } {
  const [offer, setOffer] = useState<(Pasted & { copied?: boolean }) | null>(null)
  useEffect(
    () =>
      window.atelier.onScreenshot?.((s) =>
        setOffer({ mediaType: s.mediaType, data: s.data, url: `data:${s.mediaType};base64,${s.data}`, copied: s.copied }),
      ),
    [],
  )
  useEffect(() => {
    const drop = (data: string): void => setOffer((o) => (o?.data === data ? null : o))
    settled.add(drop)
    return () => void settled.delete(drop)
  }, [])
  useEffect(() => {
    if (!offer) return
    const timer = setTimeout(() => setOffer(null), 60_000)
    return () => clearTimeout(timer)
  }, [offer])
  return { offer, settle: () => offer && settled.forEach((drop) => drop(offer.data)) }
}
