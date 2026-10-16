import { useCallback, useEffect, useState } from 'react'
import { Check, Cpu, ListTodo, MessagesSquare, Plus, Rocket, Sparkles, SquareTerminal, X } from 'lucide-react'
import { siClaude } from 'simple-icons'
import { cn } from 'cn'
import { t } from '../../shared/i18n'
import type { ClaudeAccountView, FooterSession } from '../../shared/types'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { StateIcon } from '@/components/design/state'

type FooterData = Awaited<ReturnType<Window['atelier']['footer']>>

/**
 * The footer, along the window's bottom (Theo, 2026-10-14, after Orca): on the left the Claude plan
 * — the session's five hours, the week, a model's own week — each a small gauge, its share and the
 * time left before it resets, coloured as the server grades it; on the right the sessions at work
 * and the memory Jarvis and its sessions hold. Read every ten seconds; the plan, every minute.
 */
export default function Footer({ onOpenSession }: { onOpenSession: (s: FooterSession) => void }): React.JSX.Element | null {
  const [listOpen, setListOpen] = useState(false)
  const [d, setD] = useState<FooterData | null>(null)
  const [, tick] = useState(0)
  const read = useCallback((): void => void window.atelier.footer?.().then(setD).catch(() => undefined), [])
  useEffect(() => {
    // A Jarvis started before the footer has no `footer` yet.
    if (typeof window.atelier.footer !== 'function') return
    read()
    const timer = setInterval(read, 10_000)
    // The countdowns move between two readings.
    const clock = setInterval(() => tick((n) => n + 1), 30_000)
    return () => {
      clearInterval(timer)
      clearInterval(clock)
    }
  }, [read])
  if (!d) return <div className="h-8 shrink-0 border-t bg-surface-cadre" />
  return (
    <footer className="flex h-8 shrink-0 items-center gap-5 overflow-hidden whitespace-nowrap border-t bg-surface-cadre px-3 text-note text-muted-foreground">
      <Accounts onChanged={read} />
      {d.plan.length === 0 ? (
        <span>{t('footer.planUnavailable')}</span>
      ) : (
        d.plan.map((w) => (
          <span key={`${w.kind}:${w.label}`} className="flex shrink-0 items-center gap-2" title={t('footer.windowTitle', { name: nameOf(w), percent: w.percent, reset: resetIn(w.resetsAt) })}>
            <span className="text-foreground/80">{nameOf(w)}</span>
            <span className="relative h-1.5 w-16 overflow-hidden rounded-full bg-foreground/10">
              <span
                className={cn(
                  'absolute inset-y-0 left-0 rounded-full transition-[width] duration-700',
                  w.severity === 'critical' ? 'bg-etat-danger' : w.severity === 'warning' ? 'bg-etat-attention' : 'bg-foreground/55',
                )}
                style={{ width: `${Math.min(100, Math.max(2, w.percent))}%` }}
              />
            </span>
            <span className={cn('font-mono tabular-nums', w.severity === 'critical' ? 'text-etat-danger-texte' : w.severity === 'warning' ? 'text-etat-attention-texte' : 'text-foreground/80')}>
              {w.percent} %
            </span>
            {w.resetsAt && <span className="font-mono tabular-nums">{resetIn(w.resetsAt)}</span>}
          </span>
        ))
      )}
      <span className="flex-1" />
      {/* The sessions at work; a click lists every open one, each a way back to it. */}
      <Popover open={listOpen} onOpenChange={setListOpen}>
        <PopoverTrigger asChild>
          <button type="button" className="flex items-center gap-1.5 rounded px-1 hover:bg-accent hover:text-foreground" title={t('footer.sessionsTitle')}>
            <SquareTerminal className="size-3.5" />
            <span className="font-mono tabular-nums text-foreground/80">{d.sessions}</span>
            {t('footer.sessions', { count: d.sessions })}
          </button>
        </PopoverTrigger>
        <PopoverContent side="top" align="end" className="w-[360px] p-1">
          <div className="px-2 py-1.5 text-note font-medium text-muted-foreground">{t('footer.openSessions')}</div>
          {(d.open ?? []).length === 0 ? (
            <div className="px-2 pb-2 text-ui text-muted-foreground">{t('footer.noSession')}</div>
          ) : (
            (d.open ?? []).map((s) => (
              <button
                key={s.key}
                type="button"
                onClick={() => {
                  setListOpen(false)
                  onOpenSession(s)
                }}
                className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-ui hover:bg-accent"
              >
                {(() => {
                  const Icon = KIND_ICON[s.kind]
                  return <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-label={t(`footer.kinds.${s.kind}`)} />
                })()}
                <span className="min-w-0 flex-1 truncate">
                  {/* « Livraison du 15 octobre » already says what it is. */}
                  {s.kind !== 'release' && <span className="text-muted-foreground">{t(`footer.kinds.${s.kind}`)} · </span>}
                  {/* A Jarvis started before the kinds were shown names them in its label too. */}
                  {s.label.replace(/^(Discussion|Mise en place) · /, '')}
                </span>
                <span className="flex shrink-0 items-center gap-1.5 text-note text-muted-foreground">
                  <StateIcon state={s.busy ? 'active' : 'pending'} muted={!s.busy} size={11} />
                  {s.busy ? t('footer.working') : t('footer.idle')}
                </span>
              </button>
            ))
          )}
        </PopoverContent>
      </Popover>
      <span className="flex items-center gap-1.5" title={t('footer.memoryTitle')}>
        <Cpu className="size-3.5" />
        <span className="font-mono tabular-nums text-foreground/80">{gigabytes(d.memoryBytes)}</span>
      </span>
      <span className="h-3.5 w-px bg-border" />
      <span className="font-mono tabular-nums" title={t('footer.versionTitle')}>
        Jarvis {d.version}
        {d.commit && <span className="text-muted-foreground/70"> · {d.commit}</span>}
      </span>
    </footer>
  )
}

/** Each kind of session with the icon of its page in the sidebar; the setup with its « Réviser la fondation » one. */
const KIND_ICON: Record<FooterSession['kind'], typeof Cpu> = { discussion: MessagesSquare, ticket: ListTodo, release: Rocket, setup: Sparkles }

/** A window's name, as people say it: « Session », « Semaine », or the model it counts (« Fable »). */
function nameOf(w: FooterData['plan'][number]): string {
  if (w.kind === 'session') return t('footer.session')
  if (w.kind === 'weekly_all') return t('footer.week')
  return w.label
}

/** « 16 min », « 2 j 3 h »: what's left before a window resets. */
function resetIn(iso: string | null): string {
  if (!iso) return ''
  const min = Math.max(0, Math.round((Date.parse(iso) - Date.now()) / 60_000))
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  if (h < 24) return `${h} h ${String(min % 60).padStart(2, '0')}`
  return `${Math.floor(h / 24)} j ${h % 24} h`
}

const gigabytes = (bytes: number): string =>
  bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Go` : `${Math.round(bytes / 1024 ** 2)} Mo`

/**
 * « Claude », and a click lists the accounts (main/claudeAccounts.ts): each with its plan and its
 * windows; one click moves the sessions started from then on onto it. « Ajouter un compte » logs one
 * in through the browser.
 */
function Accounts({ onChanged }: { onChanged: () => void }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const [list, setList] = useState<ClaudeAccountView[]>([])
  const [login, setLogin] = useState<{
    link: string
    ended: boolean | null
  } | null>(null)
  const [adding, setAdding] = useState(false)
  const [code, setCode] = useState('')
  const load = useCallback((): void => {
    if (!window.atelier.claude) return
    void window.atelier.claude.accounts().then((r) => {
      setList(r.accounts)
      setLogin(r.login)
    })
  }, [])
  useEffect(() => {
    if (!open && !adding) return
    load()
    // While a login waits on the browser, it is watched.
    const timer = setInterval(load, adding ? 1500 : 30_000)
    return () => clearInterval(timer)
  }, [open, adding, load])
  useEffect(() => {
    if (adding && login?.ended !== null && login?.ended !== undefined) {
      setAdding(false)
      setCode('')
      onChanged()
    }
  }, [adding, login, onChanged])
  const active = list.find((a) => a.active)
  const several = list.length > 1

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="flex min-w-0 items-center gap-1.5 rounded px-1 text-foreground/80 hover:bg-accent hover:text-foreground"
          title={t('footer.planTitle')}
        >
          <svg viewBox="0 0 24 24" className="size-3.5" role="img" aria-label="Claude">
            <path d={siClaude.path} fill={`#${siClaude.hex}`} />
          </svg>
          <span className="font-medium">Claude</span>
          {several && active?.email && <span className="max-w-32 truncate text-muted-foreground">· {active.email.split('@')[0]}</span>}
        </button>
      </PopoverTrigger>
      <PopoverContent side="top" align="start" className="w-[380px] p-1">
        <div className="px-2 py-1.5 text-note font-medium text-muted-foreground">{t('footer.accounts.title')}</div>
        {list.map((a) => (
          <div key={a.slug} className="group flex items-center gap-1 rounded hover:bg-accent">
            <button
              type="button"
              disabled={!a.loggedIn}
              onClick={() => {
                void window.atelier.claude.use(a.slug).then(() => {
                  load()
                  onChanged()
                })
              }}
              className="flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-ui disabled:opacity-50"
            >
              <Check className={cn('size-3.5 shrink-0', a.active ? 'text-foreground' : 'invisible')} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1.5">
                  <span className="truncate">{a.email || t('footer.accounts.unknown')}</span>
                  {a.plan && <span className="shrink-0 rounded bg-foreground/10 px-1 text-note capitalize text-muted-foreground">{a.plan}</span>}
                  {!a.loggedIn && <span className="shrink-0 text-note text-etat-attention-texte">{t('footer.accounts.loggedOut')}</span>}
                </span>
                {a.windows.length > 0 && (
                  <span className="mt-1 flex gap-3">
                    {a.windows.slice(0, 2).map((w) => (
                      <span key={w.kind} className="flex items-center gap-1.5 text-note text-muted-foreground">
                        {nameOf(w)}
                        <span className="relative h-1 w-10 overflow-hidden rounded-full bg-foreground/10">
                          <span
                            className={cn(
                              'absolute inset-y-0 left-0 rounded-full',
                              w.severity === 'critical' ? 'bg-etat-danger' : w.severity === 'warning' ? 'bg-etat-attention' : 'bg-foreground/55',
                            )}
                            style={{
                              width: `${Math.min(100, Math.max(2, w.percent))}%`,
                            }}
                          />
                        </span>
                        <span className="font-mono tabular-nums">{w.percent} %</span>
                      </span>
                    ))}
                  </span>
                )}
              </span>
            </button>
            {a.slug && (
              <button
                type="button"
                title={t('footer.accounts.remove')}
                onClick={() => void window.atelier.claude.remove(a.slug).then(() => (load(), onChanged()))}
                className="mr-1 rounded p-1 text-muted-foreground opacity-0 hover:bg-background hover:text-foreground group-hover:opacity-100"
              >
                <X className="size-3.5" />
              </button>
            )}
          </div>
        ))}
        <div className="my-1 h-px bg-border" />
        {adding ? (
          <div className="flex flex-col gap-2 px-2 py-1.5 text-ui">
            <span>{t('footer.accounts.waiting')}</span>
            {login?.link && (
              <a href={login.link} target="_blank" rel="noreferrer" className="text-note text-muted-foreground underline">
                {t('footer.accounts.openLink')}
              </a>
            )}
            <div className="flex gap-1.5">
              <input
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder={t('footer.accounts.codePlaceholder')}
                className="h-7 min-w-0 flex-1 rounded border bg-background px-2 text-note outline-none focus:border-foreground/40"
              />
              <button
                type="button"
                disabled={!code.trim()}
                onClick={() => void window.atelier.claude.code(code)}
                className="rounded border px-2 text-note hover:bg-accent disabled:opacity-50"
              >
                {t('footer.accounts.send')}
              </button>
              <button
                type="button"
                onClick={() => {
                  void window.atelier.claude.cancel()
                  setAdding(false)
                }}
                className="rounded px-2 text-note text-muted-foreground hover:bg-accent"
              >
                {t('footer.accounts.cancel')}
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => {
              setAdding(true)
              void window.atelier.claude.add()
            }}
            className="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left text-ui text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <Plus className="size-3.5" />
            {t('footer.accounts.add')}
          </button>
        )}
        {login?.ended === false && !adding && <div className="px-2 pb-1.5 text-note text-etat-danger-texte">{t('footer.accounts.failed')}</div>}
        <div className="px-2 pb-1.5 pt-1 text-note text-muted-foreground/80">{t('footer.accounts.note')}</div>
      </PopoverContent>
    </Popover>
  )
}
