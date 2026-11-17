// The app's gallery on the canvas: where Jarvis is with it (building, installing, opening, capturing), and its actions.
import { useEffect, useRef, useState } from 'react'
import type { GalleryStatus } from '../../../../shared/designGallery'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { ImageIcon, Loader2, RotateCw, Smartphone, TriangleAlert, X } from '@/components/ui/icons'

/** How long a run's happy end stays said before it goes. */
const SETTLED_MS = 5000
const WORKING = new Set<GalleryStatus['phase']>(['device', 'building', 'installing', 'listing', 'launching', 'capturing'])
/** A run's end: what the app listed or captured may have changed, the canvas reads again. */
export const SETTLED = new Set<GalleryStatus['phase']>(['ready', 'listed', 'captured', 'failed'])

/** Where the project's gallery is, told by main as it goes; a happy end fades, a failure stays until closed. */
export function useGalleryStatus(project: string): { status: GalleryStatus | null; dismiss: () => void } {
  const [status, setStatus] = useState<GalleryStatus | null>(null)
  useEffect(() => {
    let live = true
    void window.atelier.designGallery.status(project).then((s) => live && s && WORKING.has(s.phase) && setStatus(s))
    const off = window.atelier.designGallery.onStatus((s) => s.project === project && setStatus(s))
    return () => {
      live = false
      off()
    }
  }, [project])
  useEffect(() => {
    if (status?.phase !== 'ready' && status?.phase !== 'captured' && status?.phase !== 'listed') return
    const timer = setTimeout(() => setStatus((s) => (s === status ? null : s)), SETTLED_MS)
    return () => clearTimeout(timer)
  }, [status])
  return { status, dismiss: () => setStatus(null) }
}

/** An entry as the person reads it: its state after its name (`screens/1-0-aujourdhui/vide` → « 1-0-aujourdhui · vide »). */
const entryName = (entry?: string): string => (!entry || entry === '/' ? t('canvas.gallery.whole') : entry.split('/').slice(1).join(' · '))

/** Seconds since `since`, ticking while the run goes. */
function Elapsed({ since }: { since: number }): React.JSX.Element {
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const s = Math.max(0, Math.round((now - since) / 1000))
  return <span className="font-mono text-xs text-faint tabular-nums">{`${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`}</span>
}

/** What the status says, in Jarvis's words. */
function said(s: GalleryStatus): string {
  const entry = entryName(s.entry)
  const platform = (s.platform ?? '').replace(/^./, (c) => c.toUpperCase())
  if (s.phase === 'failed') return t(`canvas.gallery.failed.${s.error ?? 'build'}`, { entry, platform })
  if (s.phase === 'capturing') return s.entry ? t('canvas.gallery.capturingOne', { entry }) : t('canvas.gallery.capturing')
  if (s.phase === 'ready' && (!s.entry || s.entry === '/')) return t('canvas.gallery.readyAll')
  if (s.phase === 'listed') return t('canvas.gallery.listed', { count: s.count ?? 0 })
  return t(`canvas.gallery.${s.phase}`, { entry })
}

/**
 * The status, as the canvas's other notices float over it: a spinner and what Jarvis is doing, the build's last line
 * under it; a failure with the log's last lines and the full log a click away.
 */
export function GalleryNotice({ status: s, onLog, onDismiss }: { status: GalleryStatus; onLog: (path: string) => void; onDismiss: () => void }): React.JSX.Element {
  const failed = s.phase === 'failed'
  const working = WORKING.has(s.phase)
  const lines = failed ? (s.tail ?? []) : (s.tail ?? []).slice(-1)
  // A failure's last line is the one that says why: shown first, the lines before it a scroll up.
  const log = useRef<HTMLPreElement | null>(null)
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight
  }, [s.tail])
  return (
    <div role="status" className="flex w-full max-w-xl flex-col gap-2 rounded-control border border-subtle bg-surface-high px-3 py-2 text-sm text-default shadow-float">
      <div className="flex items-start gap-2">
        {failed ? <TriangleAlert className="mt-0.5 size-4 shrink-0 text-danger-text" /> : working ? <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-muted" /> : <Smartphone className="mt-0.5 size-4 shrink-0 text-muted" />}
        <span className="min-w-0 flex-1">{said(s)}</span>
        {working && <Elapsed since={s.since} />}
        {!working && (
          <Button variant="quiet" size="icon-xs" title={t('canvas.gallery.dismiss')} aria-label={t('canvas.gallery.dismiss')} onClick={onDismiss}>
            <X />
          </Button>
        )}
      </div>
      {s.why && <p className="font-mono text-xs break-words text-muted">{s.why}</p>}
      {lines.length > 0 && (
        <pre ref={log} className={failed ? 'max-h-48 overflow-auto rounded-xs bg-input px-2 py-1.5 font-mono text-xs break-all whitespace-pre-wrap text-muted' : 'truncate font-mono text-xs text-faint'}>
          {lines.join('\n')}
        </pre>
      )}
      {failed && s.log && (
        <Button variant="link" size="inline" className="self-start text-xs" onClick={() => onLog(s.log!)}>
          {t('canvas.gallery.log')}
        </Button>
      )}
    </div>
  )
}

/**
 * The gallery's own actions, beside the canvas's tools: build it again (its entries listed anew), open it whole, capture
 * every entry again — the last two once a build listed them.
 */
export function GalleryActions({ busy, listed, onBuild, onOpenAll, onCaptureAll }: { busy: boolean; listed: boolean; onBuild: () => void; onOpenAll: () => void; onCaptureAll: () => void }): React.JSX.Element {
  return (
    <div className="flex shrink-0 items-center gap-0.5 rounded-control border border-subtle bg-surface-high p-1 shadow-float">
      <Button variant="quiet" size="sm" disabled={busy} onClick={onBuild}>
        <RotateCw />
        {t('canvas.gallery.build')}
      </Button>
      {listed && (
        <>
          <Button variant="quiet" size="sm" onClick={onOpenAll}>
            <Smartphone />
            {t('canvas.gallery.openAll')}
          </Button>
          <Button variant="quiet" size="sm" disabled={busy} onClick={onCaptureAll}>
            <ImageIcon />
            {t('canvas.gallery.captureAll')}
          </Button>
        </>
      )}
    </div>
  )
}
