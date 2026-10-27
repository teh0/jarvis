import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import type { ToolCall } from '../../../../shared/chat'
import { Commit, Globe, GitPullRequest, Ticket } from '@/components/design/icons'
import { Pressable } from '@/components/ui/pressable'

/**
 * Result cards (GLOSSARY.md, « Carte de résultat »), as Discord's embeds: what a turn produced, set apart from the
 * words — a quiet rounded card, its kind in a tinted tile, a title, a small line of facts. Only
 * what the calls say for sure: a commit's own line printed by git, a PR's link printed by gh or linked to a ticket, a
 * mission's ticket written on its map, a page opened in the preview. Nothing guessed from prose.
 */

export type Result =
  | { kind: 'commit'; id: string; sha: string; branch: string; subject: string; stat: string }
  | { kind: 'pr'; id: string; url: string; repo: string; number: string; title: string }
  | { kind: 'ticket'; id: string; position: number; title: string; type: string }
  | { kind: 'preview'; id: string; url: string; title: string }

const s = (v: unknown): string => (typeof v === 'string' ? v : '')
const PR = /https:\/\/github\.com\/([^/\s]+\/[^/\s]+)\/pull\/(\d+)/

/** The results of finished calls, in order. `seen`: the mission tickets already carded (a ticket is carded once, when first written). */
export function resultsOf(calls: ToolCall[], seen: Set<number>): Result[] {
  const out: Result[] = []
  for (const c of calls) {
    if (c.status !== 'done') continue
    const name = c.name.split('__').pop() ?? c.name
    if (c.name === 'Bash') {
      const command = s(c.input.command)
      // « [main 79cc0a3] Le nombre d'articles » then « 2 files changed, 12 insertions(+) »: git's own words.
      if (/\bgit\b[^|;]*\bcommit\b/.test(command)) {
        const m = /^\[([^\]\s]+)(?: \([^)]*\))? ([0-9a-f]{7,40})\] (.+)$/m.exec(c.result)
        // A quiet commit (`-q`) followed by `git log --oneline -1`: its sha and subject, no branch.
        const quiet = !m && /\bgit\b[^|;]*\blog\b[^|;]*--oneline/.test(command) ? /^([0-9a-f]{7,12}) (.+)$/m.exec(c.result) : null
        const stat = /^\s*(\d+ files? changed.*)$/m.exec(c.result)?.[1]?.trim() ?? ''
        if (m) out.push({ kind: 'commit', id: c.id, branch: m[1], sha: m[2], subject: m[3].trim(), stat })
        else if (quiet) out.push({ kind: 'commit', id: c.id, branch: '', sha: quiet[1], subject: quiet[2].trim(), stat })
      }
      if (/\bgh\s+pr\s+create\b/.test(command)) {
        const m = PR.exec(c.result)
        const title = /--title[ =](?:"((?:[^"\\]|\\.)*)"|'([^']*)')/.exec(command)
        if (m) out.push({ kind: 'pr', id: c.id, url: m[0], repo: m[1], number: m[2], title: (title?.[1] ?? title?.[2] ?? '').replace(/\\"/g, '"') })
      }
      continue
    }
    if (!c.name.startsWith('mcp__atelier__')) continue
    if (name === 'ticket_pr') {
      const m = PR.exec(s(c.input.url))
      if (m) out.push({ kind: 'pr', id: c.id, url: m[0], repo: m[1], number: m[2], title: s(c.input.ticket) })
    }
    if (name === 'mission_ticket') {
      const position = Number(c.input.position)
      if (s(c.input.title) && Number.isFinite(position) && !seen.has(position)) {
        seen.add(position)
        out.push({ kind: 'ticket', id: c.id, position, title: s(c.input.title), type: s(c.input.type) })
      }
    }
    if (name === 'preview' && s(c.input.url)) out.push({ kind: 'preview', id: c.id, url: s(c.input.url), title: s(c.input.title) })
  }
  return out
}

/**
 * The card's frame: a rounded surface a visible step lighter than the page (Theo, 2026-10-27: « attention aux contrastes
 * faibles »), no rule around it (« une lourdeur pesante »), no rail at its side (Theo, 2026-10-27: « ce
 * genre de border gauche, toutes les IA l'utilisent ») — what kind it is said by a small rounded tile at the start of
 * its head, tinted with its colour, the icon in that colour; then its title and a muted line of facts, what it holds
 * under them.
 */
export function Embed({
  color,
  icon: Icon,
  title,
  meta,
  onClick,
  href,
  children,
  className,
}: {
  color: string
  icon: React.ComponentType<{ className?: string }>
  title: React.ReactNode
  meta?: React.ReactNode
  onClick?: () => void
  href?: string
  children?: React.ReactNode
  className?: string
}): React.JSX.Element {
  const head = (
    <span className="flex min-w-0 items-center gap-3">
      <span className="grid size-7 shrink-0 place-items-center rounded-[8px]" style={{ background: `color-mix(in oklab, ${color} 14%, transparent)`, color }}>
        <Icon className="size-4" />
      </span>
      <span className="flex min-w-0 flex-col">
        <span className={cn('min-w-0 truncate text-row font-medium text-default', (onClick || href) && 'group-hover/embed:underline')}>{title}</span>
        {meta && <span className="min-w-0 truncate text-small text-subtle">{meta}</span>}
      </span>
    </span>
  )
  const frame = cn(
    'group/embed flex w-fit max-w-[min(520px,100%)] min-w-[260px] flex-col gap-2 rounded-card bg-surface-highest p-3 text-left',
    (onClick || href) && 'transition-colors duration-120 hover:bg-[color-mix(in_oklab,var(--bg-surface-highest),var(--text-strong)_4%)]',
    className,
  )
  if (href)
    return (
      <a href={href} className={cn(frame, 'no-underline')}>
        {head}
        {children}
      </a>
    )
  if (onClick)
    return (
      <Pressable onClick={onClick} className={frame}>
        {head}
        {children}
      </Pressable>
    )
  return (
    <div className={frame}>
      {head}
      {children}
    </div>
  )
}

/** One result as its card. `openInside`: a page in Jarvis's browser. */
export function ResultCard({ result: r, openInside }: { result: Result; openInside?: (url: string) => void }): React.JSX.Element {
  switch (r.kind) {
    case 'commit':
      return (
        <Embed color="var(--chart-3)" icon={Commit} title={r.subject} meta={<span className="font-mono">{r.branch ? t('conversation.card.commitMeta', { branch: r.branch, sha: r.sha }) : r.sha}{r.stat && ` · ${r.stat}`}</span>} />
      )
    case 'pr':
      return <Embed color="var(--chart-7)" icon={GitPullRequest} href={r.url} title={r.title || t('conversation.card.pr', { number: r.number })} meta={<span className="font-mono">{t('conversation.card.prMeta', { repo: r.repo, number: r.number })}</span>} />
    case 'ticket':
      return <Embed color="var(--chart-1)" icon={Ticket} title={t('conversation.card.ticket', { position: r.position, title: r.title })} meta={t('conversation.card.ticketMeta')} />
    case 'preview':
      return <Embed color="var(--chart-2)" icon={Globe} onClick={openInside ? () => openInside(r.url) : undefined} href={openInside ? undefined : r.url} title={r.title || t('conversation.card.preview')} meta={<span className="font-mono">{r.url}</span>} />
  }
}
