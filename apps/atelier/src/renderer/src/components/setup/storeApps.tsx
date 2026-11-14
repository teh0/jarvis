// 'Remake an app' in the installer: the App Store links pasted, each app read from the store and shown as a row.
import { useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { storeLinks, type StoreLink } from '../../../../shared/storeLinks'
import { rowStates } from '@/components/ui/row'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Smartphone, X } from '@/components/ui/icons'
import { SectionHeader } from '@/components/ui/section-header'

/** An app pasted: its link, and what the store says of it — read, still being read (undefined), or unknown (null). */
export type PastedApp = StoreLink & { app?: { name: string; seller: string; icon: string } | null }

/** A link as one reads it: no scheme, its accents decoded. */
const readable = (url: string): string => {
  const bare = url.replace(/^https?:\/\//, '')
  try {
    return decodeURI(bare)
  } catch {
    return bare
  }
}

/** The apps are all known to the store: the remake can go on to its folder. */
export const appsReady = (apps: PastedApp[]): boolean => apps.length > 0 && apps.every((a) => a.app)

/**
 * The remake's page (Theo, 2026-11-13: a third card, 'Remake an app'): a field where the links are pasted — one or
 * several at once, each recognised one becomes a row and leaves the field —, the apps under it as the import's chosen
 * repos are, their icon, name and seller read by the main process (main/storeApp.ts); one the store doesn't know says
 * so in red and holds the page.
 */
export function StoreApps({ apps, onChange, onNext }: { apps: PastedApp[]; onChange: (f: (l: PastedApp[]) => PastedApp[]) => void; onNext: () => void }): React.JSX.Element {
  const [text, setText] = useState('')
  const [wrong, setWrong] = useState(false)

  const take = (value: string): boolean => {
    const all = storeLinks(value)
    if (all.length === 0) return false
    const fresh = all.filter((l) => !apps.some((a) => a.id === l.id))
    onChange((l) => [...l, ...fresh])
    for (const link of fresh)
      void window.atelier.tunnel.storeApp(link.id).then((app) => onChange((l) => l.map((a) => (a.id === link.id ? { ...a, app } : a))))
    setText('')
    setWrong(false)
    return true
  }
  const typed = (value: string): void => {
    setWrong(false)
    if (!take(value)) setText(value)
  }
  // ↩ in the field: a link typed by hand is taken, else said wrong; an empty field with the apps ready goes on.
  const enter = (): void => {
    if (!text.trim()) return void (appsReady(apps) && onNext())
    if (!take(text)) setWrong(true)
  }

  return (
    <div className="flex max-w-[72ch] flex-col gap-8">
      <div className="flex flex-col gap-2">
        <Input
          autoFocus
          value={text}
          onChange={(e) => typed(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), enter())}
          placeholder={t('tunnel.apps.placeholder')}
          aria-invalid={wrong || undefined}
          className="h-9 font-mono text-xs"
        />
        {wrong && <p className="text-xs text-danger-text">{t('tunnel.apps.notLink')}</p>}
      </div>
      {apps.length > 0 && (
        <section className="flex flex-col">
          <SectionHeader className="flex h-7 items-center px-0">{t('tunnel.apps.chosen')}</SectionHeader>
          {apps.map((a) => (
            <div key={a.id} className={cn(rowStates(), 'group/row -mx-2 flex h-9 min-w-0 items-center gap-3 px-2')}>
              {a.app?.icon ? (
                <img src={a.app.icon} alt="" className="size-6 shrink-0" />
              ) : (
                <span className="flex size-6 shrink-0 items-center justify-center border border-normal bg-base-low">
                  <Smartphone className="size-3.5 text-muted" aria-hidden />
                </span>
              )}
              {a.app ? (
                <>
                  <span className="shrink-0 text-sm font-medium text-default">{a.app.name}</span>
                  {a.app.seller && <span className="shrink-0 text-xs text-muted">{a.app.seller}</span>}
                </>
              ) : (
                <span className={cn('shrink-0 text-sm', a.app === null ? 'text-danger-text' : 'text-muted')}>{a.app === null ? t('tunnel.apps.unknown') : t('tunnel.apps.reading')}</span>
              )}
              <span className="min-w-0 flex-1 truncate text-right font-mono text-xs text-faint" title={a.url}>
                {readable(a.url)}
              </span>
              <Button variant="quiet" size="icon-xs" aria-label={t('tunnel.code.remove')} title={t('tunnel.code.remove')} onClick={() => onChange((l) => l.filter((x) => x.id !== a.id))}>
                <X />
              </Button>
            </div>
          ))}
        </section>
      )}
    </div>
  )
}
