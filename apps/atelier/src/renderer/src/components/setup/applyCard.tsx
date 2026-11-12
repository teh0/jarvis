// The end page's card: putting what the setup wrote where it belongs — a new GitHub repository, a pull request, or the
// Mac — and each step of it, live.
import { useState } from 'react'
import { cn } from 'cn'
import { repoNameProblem, type ApplyRow } from '../../../../shared/applySteps'
import { SETUP_BRANCH } from '../../../../shared/discussion'
import { t } from '../../../../shared/i18n'
import { Avatar, githubPicture } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { ChevronRight, ExternalLink, GitPullRequest, LogoGithub, TriangleAlert } from '@/components/ui/icons'
import { Input } from '@/components/ui/input'
import { Kbd } from '@/components/ui/kbd'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { StateDot } from '@/components/ui/state-dot'
import type { Apply } from '@/components/setup/useApply'
import { ArrivalTick, StepSpinner } from '@/components/setup/arrivalMarks'

/** The card's head: the service's mark, what the card does. */
function CardHead({ icon, title, children }: { icon: React.ReactNode; title: string; children?: React.ReactNode }): React.JSX.Element {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-5 shrink-0 items-center justify-center text-strong">{icon}</span>
      <h2 className="min-w-0 flex-1 truncate heading-md text-strong">{title}</h2>
      {children}
    </div>
  )
}

/**
 * The card's foot: « Détails » at the left — what a line leaves unsaid, folded, opening under the whole foot —, its
 * buttons at the right.
 */
function CardFoot({ details, children }: { details: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <Collapsible className="flex flex-col">
      <div className="flex items-center gap-2">
        <CollapsibleTrigger asChild>
          <Button variant="quiet" size="xs" className="group -ml-2 text-faint">
            <ChevronRight className="transition-transform duration-120 group-data-[state=open]:rotate-90" />
            {t('setupEnd.details')}
          </Button>
        </CollapsibleTrigger>
        <span className="flex-1" />
        {children}
      </div>
      <CollapsibleContent>
        <p className="max-w-[64ch] pt-3 text-sm text-muted">{details}</p>
      </CollapsibleContent>
    </Collapsible>
  )
}

/** The filled button of the card, its ↩ on a cap: ↩ anywhere on the page presses it. */
function Primary({ label, onClick, disabled = false }: { label: string; onClick: () => void; disabled?: boolean }): React.JSX.Element {
  return (
    <Button size="lg" className="arrival-press pr-2.5" disabled={disabled} onClick={onClick}>
      {label}
      <Kbd aria-hidden className="ml-1">↩</Kbd>
    </Button>
  )
}

/** The owner, picked in the kit's select: each account's picture and name, the person's own first. */
function OwnerPicker({ a }: { a: Apply }): React.JSX.Element {
  const owners = a.owners ?? []
  return (
    <Select value={a.owner} onValueChange={a.setOwner} disabled={owners.length === 0}>
      <SelectTrigger aria-label={t('setupEnd.github.owner')} className="h-9 max-w-56 shrink-0 gap-2 pl-1.5">
        <SelectValue placeholder={t('setupEnd.github.owner')} />
      </SelectTrigger>
      <SelectContent position="popper" align="start" className="max-h-80">
        {owners.map((o) => (
          <SelectItem key={o} value={o} className="h-9">
            <Avatar name={o} src={githubPicture(o)} size={20} />
            <span className="truncate">{o}</span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

/** Private or public, as two halves of one control. */
function VisibilityToggle({ a }: { a: Apply }): React.JSX.Element {
  return (
    <span role="group" aria-label={t('setupEnd.github.visibility')} className="flex h-9 shrink-0 items-center gap-0.5 rounded-control border border-subtle bg-input p-0.5">
      {(['private', 'public'] as const).map((v) => (
        <Button
          key={v}
          variant="ghost"
          size="sm"
          aria-pressed={a.visibility === v}
          onClick={() => a.setVisibility(v)}
          className={cn('h-7 px-3', a.visibility === v ? 'bg-surface-higher text-strong' : 'text-muted')}
        >
          {t(`setupEnd.github.${v}`)}
        </Button>
      ))}
    </span>
  )
}

/** A step's words: at work, done, failed — and, to come, what it will be once done, paler. */
const wordsOf = (a: Apply, row: ApplyRow): string => {
  const key = a.way === 'pr' && row.id === 'push' ? 'pushBranch' : row.id
  const state = row.state === 'todo' ? 'done' : row.state
  return t(`setupEnd.step.${key}.${state}`, { base: a.preview?.base || 'main', repo: `${a.owner}/${a.name}`, branch: SETUP_BRANCH })
}

/** The steps under way, each as it stands: drawn tick, turning ring, the failure and why on the one that failed. */
function StepRows({ a }: { a: Apply }): React.JSX.Element {
  return (
    <ol className="flex flex-col" aria-live="polite">
      {a.rows.map((row) => (
        <li key={row.id} className="flex flex-col py-1.5">
          <span className="flex items-center gap-3 text-sm">
            <span className="flex size-4 shrink-0 items-center justify-center">
              {row.state === 'done' ? <ArrivalTick /> : row.state === 'running' ? <StepSpinner /> : row.state === 'failed' ? <TriangleAlert className="size-3.5 text-danger-text" /> : <StateDot state="todo" />}
            </span>
            <span className={cn('min-w-0 flex-1', row.state === 'todo' ? 'text-faint' : row.state === 'failed' ? 'text-danger-text' : row.state === 'running' ? 'text-strong' : 'text-default')}>{wordsOf(a, row)}</span>
          </span>
          {row.state === 'failed' && row.reason && <span className="ml-7 pt-1 font-mono text-xs break-words whitespace-pre-wrap text-muted">{row.reason}</span>}
        </li>
      ))}
    </ol>
  )
}

/** Once every step is done: where it is now, and the way to it. */
function DoneLine({ a }: { a: Apply }): React.JSX.Element {
  const way = a.way ?? 'local'
  return (
    <div className="flex min-h-9 items-center gap-3 border-t border-subtle pt-3 text-sm">
      <ArrivalTick delay={120} className="size-4" />
      <span className="flex min-w-0 flex-1 items-baseline gap-2">
        <span className="shrink-0 font-medium text-strong">{t(`setupEnd.done.${way}`)}</span>
        {a.url && <span className="min-w-0 truncate font-mono text-xs text-muted">{a.url.replace(/^https:\/\//, '')}</span>}
      </span>
      {a.url && (
        <Button variant="secondary" size="sm" className="arrival-press" onClick={() => window.open(a.url, '_blank')}>
          {way === 'pr' ? t('setupEnd.pr.open') : t('setupEnd.github.open')}
          <ExternalLink />
        </Button>
      )}
    </div>
  )
}

/** Under the steps: what to do from where it stands — try again after a failure, or the result once done. */
function ApplyProgress({ a }: { a: Apply }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-3">
      <StepRows a={a} />
      {a.phase === 'failed' && (
        <div className="flex items-center gap-2">
          {a.failure && <span className="min-w-0 flex-1 text-sm text-danger-text">{a.failure}</span>}
          <span className="flex-1" />
          {a.way === 'publish' && (
            <Button variant="quiet" size="sm" onClick={a.edit}>
              {t('setupEnd.edit')}
            </Button>
          )}
          <Primary label={t('setupEnd.retry')} onClick={() => a.run(a.way ?? 'local')} />
        </div>
      )}
      {a.phase === 'done' && <DoneLine a={a} />}
    </div>
  )
}

/** A project with no remote: its new repository's owner, name and visibility, then « Créer le dépôt et pousser ». */
function PublishForm({ a }: { a: Apply }): React.JSX.Element {
  const [touched, setTouched] = useState(false)
  const problem = repoNameProblem(a.name)
  if (a.owners && a.owners.length === 0)
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">{t('setupEnd.github.noAccount')}</p>
        <span className="flex justify-end">
          <Primary label={t('setupEnd.github.local')} onClick={() => a.run('local')} />
        </span>
      </div>
    )
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <OwnerPicker a={a} />
          <span className="text-md text-faint" aria-hidden>
            /
          </span>
          <Input
            aria-label={t('setupEnd.github.name')}
            aria-invalid={touched && problem !== '' ? true : undefined}
            value={a.name}
            spellCheck={false}
            onChange={(e) => {
              setTouched(true)
              a.setName(e.target.value.trim())
            }}
            onKeyDown={(e) => e.key === 'Enter' && !e.nativeEvent.isComposing && (e.preventDefault(), a.run('publish'))}
            className="h-9 min-w-0 flex-1 font-mono"
          />
          <VisibilityToggle a={a} />
        </div>
        {touched && problem && <span className="text-xs text-danger-text">{t(`setupEnd.github.problem.${problem}`)}</span>}
      </div>
      <CardFoot details={t('setupEnd.github.details', { base: a.preview?.base || 'main' })}>
        <Button variant="quiet" size="lg" className="arrival-press" onClick={() => a.run('local')}>
          {t('setupEnd.github.local')}
        </Button>
        <Primary label={t('setupEnd.github.create')} disabled={!a.owner || problem !== ''} onClick={() => a.run('publish')} />
      </CardFoot>
    </div>
  )
}

/**
 * The card, by what the project has: no remote — « Mettre … sur GitHub », its form, then each step live; a remote —
 * « Ouvrir la PR », the commits and folders that go, then its steps; work left uncommitted — said, and read again on a
 * click. Its primary button answers ↩ anywhere on the page (`primaryOf`).
 */
export function ApplyCard({ a, name }: { a: Apply; name: string }): React.JSX.Element {
  const p = a.preview
  let head: React.ReactNode
  let body: React.ReactNode
  if (!p) {
    head = null
    body = (
      <span className="flex h-9 items-center gap-3 text-sm text-muted" role="status">
        <StepSpinner />
        {t('setupEnd.reading')}
      </span>
    )
  } else if (p.dirty && !a.way) {
    head = <CardHead icon={<TriangleAlert className="size-4 text-warning-text" />} title={t('setupEnd.dirty.title')} />
    body = (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">{t('setupEnd.dirty.text')}</p>
        <span className="flex justify-end">
          <Button variant="secondary" size="lg" className="arrival-press" onClick={a.read}>
            {t('setupEnd.dirty.check')}
          </Button>
        </span>
      </div>
    )
  } else if (!p.remote) {
    head = <CardHead icon={<LogoGithub className="size-5" />} title={t('setupEnd.github.title', { name })} />
    body = a.way ? <ApplyProgress a={a} /> : <PublishForm a={a} />
  } else {
    head = (
      <CardHead icon={<GitPullRequest className="size-5" />} title={t('setupEnd.pr.title')}>
        <span className="shrink-0 font-mono text-xs text-muted">{SETUP_BRANCH} → {p.base}</span>
      </CardHead>
    )
    body = a.way ? (
      <ApplyProgress a={a} />
    ) : (
      <div className="flex flex-col gap-4">
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-sm text-default">
          {t('setupEnd.pr.what', { count: p.commits, base: p.base })}
          {p.folders.length > 0 && <span className="font-mono text-xs text-muted">{p.folders.join('  ')}</span>}
        </p>
        <CardFoot details={t('setupEnd.pr.details', { branch: SETUP_BRANCH, base: p.base })}>
          <Primary label={t('setupEnd.pr.create')} onClick={() => a.run('pr')} />
        </CardFoot>
      </div>
    )
  }
  return (
    <Card className="flex w-full flex-col gap-4 px-5 py-4">
      {head}
      {body}
    </Card>
  )
}

/** What ↩ does on the page while the card waits: its primary button's gesture — « Réessayer » after a failure —; nothing while it runs, nor when it can't. */
export function primaryOf(a: Apply): (() => void) | undefined {
  const p = a.preview
  const way = a.way
  if (a.phase === 'failed' && way) return () => a.run(way)
  if (!p || a.way || p.dirty) return undefined
  if (p.remote) return () => a.run('pr')
  if (a.owners?.length === 0) return () => a.run('local')
  return a.owner && !repoNameProblem(a.name) ? () => a.run('publish') : undefined
}

