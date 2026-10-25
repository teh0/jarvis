import { useEffect, useRef } from 'react'
import { cn } from 'cn'
import type { ChatItem } from '../../../../shared/chat'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Check } from '@/components/design/icons'
import { Dot, targetOf, verbOf } from '../../ChatThread'
import { LOGO } from './missionPicture'

/**
 * The installer's frame (langage.md, « Jarvis OS », slice 4 of the redesign; Theo kept the setup program's structure
 * — « il faut envisager plus d'étapes » — and dropped its era clothes): a header band with the title and one grey fact
 * (« étape 3 / 8 »), every step listed at the left in the project window's column — numbered in mono, the current one
 * on the lifted surface, the done ones grey with a check, the ones to come pale, an amber dot on the step that waits on
 * you —, the page at the right under its title and its lead, and a footer under a rule: what happens next in grey at
 * the left, « Précédent » and « Suivant » at the right. Nothing live behind it: the System page draws it on a sample.
 */

export type StepLook = 'done' | 'current' | 'later'
export type InstallerStep = {
  name: string
  look: StepLook
  /** a question waits on you at this step: the amber dot */
  waiting?: boolean
  /** a done step you can go back to */
  onGo?: () => void
}

export function InstallerFrame({
  title,
  steps,
  heading,
  lead,
  hint,
  children,
  aside,
  left,
  buttons,
  onEnter,
  onEscape,
  className,
}: {
  /** « Nouveau projet », « Importer un projet » */
  title: string
  steps: InstallerStep[]
  /** the step's title, in the strong ink; none on the welcome and the end */
  heading?: string
  lead?: React.ReactNode
  /** what happens next, in grey at the footer's left */
  hint?: string
  children: React.ReactNode
  /** beside the page: the conversation */
  aside?: React.ReactNode
  /** after the hint: « Parler à Jarvis » */
  left?: React.ReactNode
  buttons: React.ReactNode
  /** ↩ outside a field, ⌘↩ anywhere: « Suivant » */
  onEnter?: () => void
  onEscape?: () => void
  className?: string
}): React.JSX.Element {
  const n = steps.findIndex((s) => s.look === 'current') + 1
  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.defaultPrevented) return
    if (e.key === 'Escape' && onEscape) {
      e.preventDefault()
      return onEscape()
    }
    if (e.key !== 'Enter' || !onEnter || e.shiftKey) return
    const el = e.target as HTMLElement
    const inField = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'BUTTON' || el.isContentEditable
    if (inField && !(e.metaKey || e.ctrlKey)) return
    e.preventDefault()
    onEnter()
  }
  return (
    <div className={cn('flex h-full min-h-0 flex-1 flex-col bg-[var(--bureau-fenetre)] text-[var(--bureau-encre)]', className)} onKeyDown={onKeyDown}>
      <header className="flex h-9 shrink-0 items-center gap-3 border-b border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-4">
        <b className="min-w-0 flex-1 truncate text-ui font-medium text-[var(--texte-fort)]">{title}</b>
        {n > 0 && <span className="shrink-0 font-mono text-note text-[var(--bureau-encre-douce)] tabular-nums">{t('assistant.stepOf', { n, total: steps.length })}</span>}
      </header>
      <div className="flex min-h-0 flex-1">
        <InstallerColumn steps={steps} />
        <div className="flex min-w-0 flex-1 flex-col">
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-5">
            {(heading || lead) && (
              <div className="flex flex-col gap-1">
                {heading && <h2 className="text-titre font-medium text-[var(--texte-fort)]">{heading}</h2>}
                {lead && <p className="max-w-[64ch] text-ui text-[var(--bureau-encre-douce)]">{lead}</p>}
              </div>
            )}
            {children}
          </div>
        </div>
        {aside}
      </div>
      <footer className="flex h-11 shrink-0 items-center gap-3 border-t border-[var(--bureau-filet)] px-4">
        {hint && <span className="min-w-0 truncate text-note text-[var(--bureau-encre-douce)]">{hint}</span>}
        {left}
        <span className="flex-1" />
        <span className="flex shrink-0 items-center gap-1.5">{buttons}</span>
      </footer>
    </div>
  )
}

/**
 * The steps, as the project window's column: a number in mono, a plain word; the current one on the lifted surface in
 * the strong ink, a done one grey with its check, one to come pale; the amber dot on the one that waits on you. A done
 * step you can revisit is a button.
 */
export function InstallerColumn({ steps }: { steps: InstallerStep[] }): React.JSX.Element {
  const nav = useRef<HTMLElement>(null)
  const onKeyDown = (e: React.KeyboardEvent): void => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    e.preventDefault()
    const items = Array.from(nav.current?.querySelectorAll<HTMLButtonElement>('button') ?? [])
    const i = items.indexOf(document.activeElement as HTMLButtonElement)
    items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
  }
  return (
    <nav ref={nav} onKeyDown={onKeyDown} aria-label={t('assistant.steps')} className="flex w-[220px] shrink-0 flex-col gap-px overflow-y-auto border-r border-[var(--bureau-filet)] bg-[var(--bureau-panneau)] p-2">
      <ol className="contents">
        {steps.map((s, k) => {
          const inner = (
            <>
              <span className="w-5 shrink-0 font-mono text-note text-[var(--bureau-encre-pale)] tabular-nums">{String(k + 1).padStart(2, '0')}</span>
              <span className={cn('min-w-0 flex-1 truncate text-ui', s.look === 'current' ? 'text-[var(--texte-fort)]' : s.look === 'done' ? 'text-[var(--bureau-encre-douce)]' : 'text-[var(--bureau-encre-pale)]')}>{s.name}</span>
              {s.waiting ? <Dot state="attention" /> : s.look === 'done' ? <Check className="size-3 shrink-0 text-[var(--bureau-encre-pale)]" aria-label={t('assistant.done')} /> : null}
            </>
          )
          const row = 'flex h-7 w-full items-center gap-2 rounded-[var(--bureau-r-controle)] px-2 text-left'
          return (
            <li key={`${k}:${s.name}`} className="contents" aria-current={s.look === 'current' ? 'step' : undefined}>
              {s.onGo ? (
                <button type="button" onClick={s.onGo} className={cn('bureau-rang outline-none focus-visible:bg-[var(--bureau-survol)]', row)}>
                  {inner}
                </button>
              ) : (
                <span className={cn('bureau-rang', row)} data-on={s.look === 'current' ? '' : undefined}>
                  {inner}
                </span>
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

/** « Précédent » (ghost) and « Suivant » (the one filled button, ↩ as its hint); « Fermer » before them when asked. */
export function InstallerButtons({
  onBack,
  onNext,
  nextLabel = t('assistant.next'),
  nextDisabled = false,
  nextTitle,
  onClose,
  closeLabel = t('common.cancel'),
  closeTitle,
}: {
  onBack?: () => void
  onNext?: () => void
  nextLabel?: string
  nextDisabled?: boolean
  nextTitle?: string
  onClose?: () => void
  closeLabel?: string
  closeTitle?: string
}): React.JSX.Element {
  return (
    <>
      {onClose && (
        <Button variant="ghost" size="xs" className="h-7 px-2.5 text-ui text-[var(--bureau-encre-douce)]" onClick={onClose} title={closeTitle}>
          {closeLabel}
        </Button>
      )}
      <Button variant="ghost" size="xs" className="h-7 px-2.5 text-ui text-[var(--bureau-encre-douce)]" disabled={!onBack} onClick={onBack}>
        {t('assistant.back')}
      </Button>
      <Button size="xs" className="h-7 min-w-[88px] px-3 text-ui" disabled={nextDisabled || !onNext} onClick={onNext} title={nextTitle}>
        {nextLabel}
        <span aria-hidden className="font-mono text-note opacity-70">↩</span>
      </Button>
    </>
  )
}

/** A section's title on a page: mono, grey, as the panes' titles. */
export function PageTitle({ children, count }: { children: React.ReactNode; count?: React.ReactNode }): React.JSX.Element {
  return (
    <span className="flex h-6 shrink-0 items-center gap-2 font-mono text-note text-[var(--bureau-encre-douce)]">
      <span>{children}</span>
      {count !== undefined && <span className="text-[var(--bureau-encre-pale)] tabular-nums">{count}</span>}
    </span>
  )
}

/** What Jarvis read, as facts: a mono row per fact — its label pale, its value in the reading ink. Empty values are skipped. */
export function FactRows({ rows, className }: { rows: [string, string | null | undefined | false][]; className?: string }): React.JSX.Element | null {
  const kept = rows.filter((r): r is [string, string] => typeof r[1] === 'string' && r[1] !== '')
  if (kept.length === 0) return null
  return (
    <dl className={cn('flex flex-col', className)}>
      {kept.map(([label, value]) => (
        <div key={label} className="flex h-6 min-w-0 items-center gap-3 font-mono text-note">
          <dt className="w-[108px] shrink-0 truncate text-[var(--bureau-encre-pale)]">{label}</dt>
          <dd className="min-w-0 flex-1 truncate text-[var(--texte-lecture)]" title={value}>
            {value}
          </dd>
        </div>
      ))}
    </dl>
  )
}

/** The log of what Jarvis reads and writes: a mono row per tool call, its dot grey once done, blue while it runs. */
export function ToolRows({ items, cwd, max = 40, className }: { items: ChatItem[]; cwd: string; max?: number; className?: string }): React.JSX.Element {
  const lines = items
    .flatMap((i) => (i.kind === 'tools' ? i.calls : []))
    .filter((c) => !c.name.startsWith('mcp__') && !['Skill', 'ToolSearch', 'TodoWrite', 'TaskCreate', 'TaskUpdate'].includes(c.name))
    .slice(-max)
  const box = useRef<HTMLDivElement>(null)
  // The newest at the bottom, kept in sight.
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight
  }, [lines.length])
  if (lines.length === 0) return <span className={cn('text-note text-[var(--bureau-encre-pale)]', className)}>{t('assistant.logEmpty')}</span>
  return (
    <div ref={box} className={cn('flex max-h-[220px] flex-col overflow-y-auto', className)}>
      {lines.map((c) => (
        <span key={c.id} className="flex h-[22px] min-w-0 shrink-0 items-center gap-2 font-mono text-note text-[var(--bureau-encre-douce)]">
          <Dot state={c.status === 'running' ? 'active' : c.status === 'error' ? 'danger' : 'neutral'} />
          <span className="shrink-0">{verbOf(c.name)}</span>
          <span className={cn('min-w-0 truncate', c.status === 'running' && 'text-[var(--texte-lecture)]')}>{targetOf(c, cwd)}</span>
        </span>
      ))}
    </div>
  )
}

/** Jarvis's mark at a size: the glider on its 3 × 3 grid, in the logo's square. */
export function LogoSquare({ size = 48 }: { size?: number }): React.JSX.Element {
  const cell = Math.round(size / 5)
  return (
    <span className="bureau-carre grid shrink-0 place-items-center" data-logo="" style={{ width: size, height: size }} aria-hidden>
      <span className="grid grid-cols-3" style={{ gap: Math.max(1, Math.round(cell / 4)) }}>
        {Array.from({ length: 9 }, (_, i) => (
          <i key={i} style={{ width: cell, height: cell }} className={LOGO.some(([r, c]) => r * 3 + c === i) ? 'bg-[image:var(--bureau-logo)]' : 'bg-transparent'} />
        ))}
      </span>
    </span>
  )
}
