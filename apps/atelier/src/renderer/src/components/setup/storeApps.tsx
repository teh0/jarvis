// 'Remake an app' in the installer: the App Store links pasted, each app read from the store and shown as a card.
import { useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { storeLinks, type StoreLink } from '../../../../shared/storeLinks'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Link, Smartphone, X } from '@/components/ui/icons'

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
 * The remake's page (Theo, 2026-11-13: a third card, 'Remake an app'; 2026-11-18, the scene's model): one big field in
 * the middle where the links are pasted — one or several at once, each recognised one becomes a card and leaves the
 * field —, the apps under it as cards, their icon, name and seller read by the main process (main/storeApp.ts); one
 * the store doesn't know says so in red and holds the page.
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
    <div className="flex min-h-0 w-full flex-1 flex-col items-center">
      <div className="scene-rise flex w-full max-w-xl flex-col gap-2 px-8 pt-8 pb-2" style={{ '--i': 0 } as React.CSSProperties}>
        <span data-invalid={wrong || undefined} className="start-field flex items-center gap-2.5 border border-subtle">
          <Link className="size-4 shrink-0 text-muted" aria-hidden />
          <Input
            autoFocus
            variant="bare"
            value={text}
            onChange={(e) => typed(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), enter())}
            placeholder={t('tunnel.apps.placeholder')}
            aria-label={t('tunnel.apps.title')}
            aria-invalid={wrong || undefined}
            spellCheck={false}
            className="font-mono text-sm"
          />
        </span>
        <p className={cn('min-h-5 text-xs', wrong ? 'text-danger-text' : 'text-faint')}>{wrong ? t('tunnel.apps.notLink') : apps.length === 0 && t('tunnel.apps.hint')}</p>
      </div>
      {apps.length > 0 && (
        <div className="start-scroll min-h-0 w-full flex-1 overflow-y-auto">
          <ul aria-label={t('tunnel.apps.chosen')} className="mx-auto grid w-full max-w-5xl grid-cols-3 gap-3 px-8 pt-3 pb-10">
            {apps.map((a) => (
              <li key={a.id} className="scene-arrive flex min-w-0 items-center gap-3 rounded-card border border-subtle bg-base-low p-4">
                {a.app?.icon ? (
                  <img src={a.app.icon} alt="" className="size-11 shrink-0 rounded-lg" />
                ) : (
                  <span className="grid size-11 shrink-0 place-items-center rounded-lg border border-normal bg-base-lower">
                    <Smartphone className="size-4 text-muted" aria-hidden />
                  </span>
                )}
                <span className="flex min-w-0 flex-1 flex-col">
                  {a.app ? (
                    <>
                      <span className="truncate text-md font-medium text-strong">{a.app.name}</span>
                      <span className="truncate text-xs text-muted">{a.app.seller || readable(a.url)}</span>
                    </>
                  ) : (
                    <>
                      <span className={cn('truncate text-sm', a.app === null ? 'text-danger-text' : 'text-muted')}>{a.app === null ? t('tunnel.apps.unknown') : t('tunnel.apps.reading')}</span>
                      <span className="truncate font-mono text-xs text-faint" title={a.url}>
                        {readable(a.url)}
                      </span>
                    </>
                  )}
                </span>
                <Button variant="quiet" size="icon-xs" aria-label={t('tunnel.code.remove')} title={t('tunnel.code.remove')} onClick={() => onChange((l) => l.filter((x) => x.id !== a.id))}>
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}
