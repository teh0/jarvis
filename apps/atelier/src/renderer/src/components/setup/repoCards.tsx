// The repos as cards, on the import's pages (Theo, 2026-11-18): a repo of this Mac, one of GitHub, « Un autre dossier ».
import { useEffect, useRef, useState } from 'react'
import { t } from '../../../../shared/i18n'
import type { GithubListed } from '../../../../shared/githubRepos'
import { LiveCard } from '@/components/ui/scene'
import { Pill } from '@/components/ui/pill'
import { Avatar, githubPicture } from '@/components/ui/avatar'
import { RelativeTime } from '@/components/ui/misc'
import { ArrowRight, Check, FolderOpen, Locked } from '@/components/ui/icons'
import { ProjectSquare } from '@/components/project/projectSquare'
import StackLogo from '@/components/project/stackLogo'
import type { CardState, LocalRepo } from '@/components/setup/sourceModel'

export const home = (p: string): string => p.replace(/^\/Users\/[^/]+/, '~')
const parentOf = (p: string): string => home(p.slice(0, p.lastIndexOf('/') + 1))

/** Stacks already read, by folder: a card read once, whatever the pages. */
const stacksRead = new Map<string, Promise<string[]>>()

/** A folder's stacks (`tunnel.stacks`, the project page's detection), read once the card shows — not for a card unseen. */
function useStacks(path: string, card: React.RefObject<HTMLElement | null>): string[] {
  const [stacks, setStacks] = useState<string[]>([])
  useEffect(() => {
    const el = card.current
    let alive = true
    const read = (): void => {
      let p = stacksRead.get(path)
      if (!p) stacksRead.set(path, (p = window.atelier.tunnel.stacks(path).catch(() => [])))
      void p.then((s) => alive && setStacks(s))
    }
    if (!el || typeof IntersectionObserver === 'undefined') return read()
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (io.disconnect(), read()))
    io.observe(el)
    return () => ((alive = false), io.disconnect())
  }, [path, card])
  return stacks
}

/** What sits at a card's right: the arrow a click follows, the check of one taken, nothing for one that can't be. */
function CardMark({ state }: { state: CardState }): React.JSX.Element | null {
  if (state === 'chosen') return <Check className="size-4 shrink-0 text-success" aria-label={t('tunnel.card.chosen')} />
  if (state === 'inJarvis') return null
  return <ArrowRight className="scene-go size-4 shrink-0 text-default" aria-hidden />
}

/** A card's foot: its stacks or language at the left, the time and its state at the right. */
function Foot({ left, date, state, inJarvis }: { left: React.ReactNode; date: string; state: CardState; inJarvis: string | null }): React.JSX.Element {
  return (
    <span className="mt-auto flex min-h-6 items-center gap-2 pt-1 text-xs text-muted">
      <span className="flex min-w-0 flex-1 items-center gap-2.5 overflow-hidden">{left}</span>
      {state === 'inJarvis' ? (
        <Pill size="sm" title={inJarvis ? t('tunnel.card.inJarvisTitle', { name: inJarvis }) : undefined}>
          {t('tunnel.card.inJarvis')}
        </Pill>
      ) : state === 'onMac' ? (
        <Pill size="sm">{t('tunnel.card.onMac')}</Pill>
      ) : (
        date && <RelativeTime date={date} className="text-faint" />
      )}
    </span>
  )
}

/** One of a card's stacks: its logo and its name. */
const Stack = ({ name }: { name: string }): React.JSX.Element => (
  <span className="flex shrink-0 items-center gap-1.5 text-default">
    <StackLogo stack={name} size={13} />
    {name}
  </span>
)

/**
 * A repo of this Mac: its logo when it has one (the project's icon, found in the repo), its name, its folder small, its
 * stacks, when it was last worked in. One already in Jarvis is greyed with « Déjà dans Jarvis » and can't be taken.
 */
export function LocalCard({ repo, state, onChoose }: { repo: LocalRepo; state: CardState; onChoose: (card: HTMLElement) => void }): React.JSX.Element {
  const face = useRef<HTMLSpanElement>(null)
  const stacks = useStacks(repo.path, face)
  return (
    <LiveCard
      data-card
      data-state={state}
      disabled={state === 'inJarvis'}
      aria-pressed={state === 'chosen' || undefined}
      title={home(repo.path)}
      onClick={(e) => onChoose(e.currentTarget)}
      className="start-card flex min-h-30 min-w-0 flex-col gap-2 p-4"
    >
      <span ref={face} className="flex min-w-0 items-center gap-3">
        <ProjectSquare project={repo.path} name={repo.name} size={36} />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-md font-medium text-strong">{repo.name}</span>
          <span className="start-path font-mono text-xs text-faint">
            <bdi>{parentOf(repo.path)}</bdi>
          </span>
        </span>
        <CardMark state={state} />
      </span>
      <Foot left={stacks.slice(0, 3).map((s) => <Stack key={s} name={s} />)} date={repo.touchedAt > 0 ? new Date(repo.touchedAt).toISOString() : ''} state={state} inJarvis={repo.inJarvis} />
    </LiveCard>
  )
}

/**
 * A repo on GitHub: its project's logo when it is cloned here, else its owner's picture; its name, its owner, its
 * description, its language and its last push; a lock when it is private; « Déjà sur ton Mac » when it is cloned here.
 */
export function GithubCard({ repo, state, onChoose }: { repo: GithubListed; state: CardState; onChoose: (card: HTMLElement) => void }): React.JSX.Element {
  return (
    <LiveCard
      data-card
      data-state={state}
      disabled={state === 'inJarvis'}
      aria-pressed={state === 'chosen' || undefined}
      title={repo.local ? home(repo.local) : repo.slug}
      onClick={(e) => onChoose(e.currentTarget)}
      className="start-card flex min-h-30 min-w-0 flex-col gap-2 p-4"
    >
      <span className="flex min-w-0 items-center gap-3">
        {repo.local ? <ProjectSquare project={repo.local} name={repo.name} size={36} /> : <Avatar name={repo.owner} src={githubPicture(repo.owner)} size={36} />}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="truncate text-md font-medium text-strong">{repo.name}</span>
            {repo.private && <Locked className="size-3.5 shrink-0 text-faint" aria-label={t('tunnel.card.private')} />}
          </span>
          <span className="truncate text-xs text-faint">{repo.owner}</span>
        </span>
        <CardMark state={state} />
      </span>
      {repo.description && <span className="line-clamp-2 text-sm text-muted">{repo.description}</span>}
      <Foot left={repo.language && <Stack name={repo.language} />} date={repo.pushedAt} state={state} inJarvis={repo.inJarvis} />
    </LiveCard>
  )
}

/** « Un autre dossier »: the Mac's window to pick any folder, as one more card, dashed. */
export function OtherFolderCard({ name, lead, onPick }: { name: string; lead: string; onPick: () => void }): React.JSX.Element {
  return (
    <LiveCard data-card onClick={onPick} className="start-card flex min-h-30 min-w-0 flex-col justify-center gap-2 border-dashed p-4">
      <span className="flex min-w-0 items-center gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-control border border-dashed border-strong text-muted">
          <FolderOpen className="size-4" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate text-md font-medium text-strong">{name}</span>
          <span className="truncate text-xs text-muted">{lead}</span>
        </span>
        <ArrowRight className="scene-go size-4 shrink-0 text-default" aria-hidden />
      </span>
    </LiveCard>
  )
}
