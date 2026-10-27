import { cn } from 'cn'
import { t, type MessageKey } from '../../../../shared/i18n'
import { formatDuration } from '../../../../shared/format'
import { CrewAvatar, Typing, crewName, type Member, type Moment } from './crew'

/**
 * A subagent's thread, as Discord draws one off a message (Theo, 2026-10-27: « quand Jarvis délègue une tâche, on ne
 * voit pas le sous-agent travailler »): where Jarvis sent it, its face, its name and its task; under it, joined by an
 * angled rail in its colour, a card that lives — what it does right now while it works, its report's first words
 * once back —, and a click opens the whole thread beside the conversation.
 */

export type ThreadState = 'working' | 'done' | 'failed' | 'asks'

export function ThreadCard({
  member,
  task,
  state,
  now,
  report,
  actions,
  elapsedMs,
  moment = null,
  open = false,
  onOpen,
}: {
  member: Member
  /** what Jarvis sent it to do, in its words (the Agent call's description) */
  task: string
  state: ThreadState
  /** while it works: what it does right now (« Lit vitest.dev/guide/mocking ») */
  now?: string
  /** once back: the first words of what it handed back */
  report?: string
  actions: number
  elapsedMs: number
  moment?: Moment
  /** its thread is the one open beside the conversation */
  open?: boolean
  onOpen?: () => void
}): React.JSX.Element {
  const working = state === 'working'
  return (
    <div className="flex min-w-0 flex-col" style={{ ['--crew' as string]: member.hue }}>
      <div className="flex h-7 min-w-0 items-center gap-2 px-1">
        <CrewAvatar member={member} size={22} moment={moment} state={working ? 'working' : state === 'failed' ? 'failed' : state === 'done' ? 'done' : 'idle'} />
        <span className="shrink-0 text-body font-medium text-[var(--strong-foreground)]">{crewName(member)}</span>
        <span className="min-w-0 truncate text-body text-[var(--bureau-ink-muted)]">{task}</span>
        <span className="flex-1" />
        {elapsedMs > 0 && <span className="shrink-0 font-mono text-small text-[var(--bureau-ink-faint)] tabular-nums">{formatDuration(elapsedMs)}</span>}
      </div>
      <div className="flex min-w-0 pl-[12px]">
        <span aria-hidden className="crew-spine mb-[22px] h-[18px] w-3 shrink-0" />
        <button
          type="button"
          onClick={onOpen}
          data-open={open || undefined}
          className={cn(
            'group/thread ml-1 flex min-w-0 flex-1 flex-col gap-1 border border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-3 py-2 text-left transition-colors duration-120',
            'hover:border-[color-mix(in_oklab,var(--crew)_55%,var(--bureau-filet))] data-[open]:border-[color-mix(in_oklab,var(--crew)_70%,var(--bureau-filet))]',
            state === 'failed' && 'border-l-2 border-l-[var(--state-danger)]',
          )}
        >
          {working ? (
            <span className="flex min-w-0 items-center gap-2 font-mono text-small">
              <Typing className="shrink-0 text-[color-mix(in_oklab,var(--crew)_80%,var(--strong-foreground))]" />
              <span key={now} className="bureau-luit min-w-0 truncate">{now || t('chatView.agentStarting')}</span>
            </span>
          ) : (
            <span className={cn('line-clamp-2 text-body', state === 'failed' ? 'text-[var(--state-danger-text)]' : 'text-[var(--reading-foreground)]')}>
              {report || t(state === 'failed' ? 'crew.thread.failed' : 'crew.thread.done')}
            </span>
          )}
          <span className="flex items-center gap-1.5 font-mono text-small text-[var(--bureau-ink-faint)]">
            <span className="tabular-nums">{t('crew.thread.actions', { count: actions })}</span>
            <span aria-hidden>·</span>
            <span className="transition-colors duration-120 group-hover/thread:text-[var(--strong-foreground)]">
              {t(state === 'asks' ? 'crew.thread.asks' : 'crew.thread.open')} ›
            </span>
          </span>
        </button>
      </div>
    </div>
  )
}

/**
 * The thread open beside the conversation: its member's face and trade, its task, who sent it and when; then its work,
 * the conversation's own rows (`children`), live while it runs; at the bottom, while it works, its dots and its name.
 */
export function ThreadPane({
  member,
  task,
  state,
  sentAt,
  elapsedMs,
  moment = null,
  onClose,
  children,
}: {
  member: Member
  task: string
  state: ThreadState
  /** « 14:09 » */
  sentAt: string
  elapsedMs: number
  moment?: Moment
  onClose?: () => void
  children: React.ReactNode
}): React.JSX.Element {
  const working = state === 'working'
  return (
    <div className="flex h-full min-h-0 min-w-0 flex-col bg-[var(--bureau-fenetre)]" style={{ ['--crew' as string]: member.hue }}>
      <header className="flex shrink-0 items-start gap-3 border-b border-[var(--bureau-filet)] bg-[var(--bureau-entete)] px-4 py-3">
        <CrewAvatar member={member} size={40} moment={moment} state={working ? 'working' : state === 'failed' ? 'failed' : state === 'done' ? 'done' : 'idle'} />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="shrink-0 text-body font-medium text-[var(--strong-foreground)]">{crewName(member)}</span>
            <span className="min-w-0 truncate font-mono text-small text-[var(--bureau-ink-faint)]">{t(`crew.${member.id}.trade` as MessageKey)}</span>
          </span>
          <span className="text-body text-[var(--reading-foreground)]">{task}</span>
          <span className="font-mono text-small text-[var(--bureau-ink-faint)]">
            {t('crew.thread.sent', { at: sentAt })}
            {elapsedMs > 0 && ` · ${formatDuration(elapsedMs)}`}
          </span>
        </div>
        {onClose && (
          <button type="button" onClick={onClose} aria-label={t('crew.thread.close')} className="grid size-7 shrink-0 place-items-center text-[var(--bureau-ink-muted)] transition-colors duration-120 hover:bg-[var(--bureau-survol)] hover:text-[var(--strong-foreground)]">
            ×
          </button>
        )}
      </header>
      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-4 py-3">{children}</div>
      {working && (
        <footer className="flex h-9 shrink-0 items-center gap-2 border-t border-[var(--bureau-filet)] px-4 font-mono text-small text-[var(--bureau-ink-muted)]">
          <Typing className="text-[color-mix(in_oklab,var(--crew)_80%,var(--strong-foreground))]" />
          {t('crew.thread.working', { name: crewName(member) })}
        </footer>
      )}
    </div>
  )
}

/** Who works right now, at the conversation's head: their faces overlapped, as a server shows who's online. */
export function CrewPresence({ members }: { members: { member: Member; now: string }[] }): React.JSX.Element | null {
  if (members.length === 0) return null
  return (
    <span className="flex shrink-0 items-center gap-2">
      <span className="flex items-center">
        {members.map(({ member, now }, k) => (
          <span key={`${member.id}${k}`} className={cn(k > 0 && '-ml-1.5')} title={`${crewName(member)} · ${now}`}>
            <CrewAvatar member={member} size={20} state="working" moment="arrive" className="ring-2 ring-[var(--bureau-fenetre)]" />
          </span>
        ))}
      </span>
      <span className="font-mono text-small text-[var(--bureau-ink-muted)]">{t('crew.presence', { count: members.length })}</span>
    </span>
  )
}
