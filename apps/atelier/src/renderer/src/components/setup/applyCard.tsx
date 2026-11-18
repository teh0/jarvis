// The end page's hero: bringing what the setup wrote into the project's main — its pull request opened, merged, main
// brought up to date on the Mac; or, a project with no remote, a new GitHub repository (or the Mac) — each step live.
import { useState } from 'react'
import { cn } from 'cn'
import { repoNameProblem } from '../../../../shared/applySteps'
import { SETUP_BRANCH } from '../../../../shared/discussion'
import type { MainSync } from '../../../../shared/mainSync'
import { t } from '../../../../shared/i18n'
import { Avatar, githubPicture } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { ChevronRight, ExternalLink, GitBranch, GitPullRequest, LogoGithub, TriangleAlert } from '@/components/ui/icons'
import { Input } from '@/components/ui/input'
import { Kbd } from '@/components/ui/kbd'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { CardLight, useCardLight } from '@/components/ui/scene'
import type { Apply } from '@/components/setup/useApply'
import { ArrivalTick, StepSpinner } from '@/components/setup/arrivalMarks'
import { ApplyStatus, ApplyTrail, trailOf, type HeroStage } from '@/components/setup/applyTrail'
import type { Updated } from '@/lib/mainSync'

/** What the hero reads besides the apply: the project's main against its remote, and « Mettre à jour main ». */
export type Landing = { sync: MainSync | null; update: { busy: boolean; last: Updated | null; run: () => Promise<Updated> } }

/** Where the card stands (`HeroStage`): the PR merged first — whatever this page did —, then what this page did, then what the project has. */
export function stageOf(a: Apply, { sync, update }: Landing): HeroStage {
  const p = a.preview
  if (!p) return 'reading'
  if (p.remote && sync?.setup?.merged) return update.last?.ok || sync.behind === 0 ? 'updated' : 'merged'
  if (a.phase === 'running' || a.phase === 'failed') return a.phase
  if (a.phase === 'done') return a.way === 'pr' ? 'opened' : 'done'
  if (p.remote && sync?.setup?.url) return 'opened'
  if (p.dirty) return 'dirty'
  return p.remote ? 'pr' : 'publish'
}

/** The hero's filled button, the gesture ↩ does anywhere on the page; none while it runs, nor when it can't. */
export function primaryOf(a: Apply, stage: HeroStage, l: Landing): (() => void) | undefined {
  const url = a.url || l.sync?.setup?.url || ''
  if (stage === 'pr') return () => a.run('pr')
  if (stage === 'failed') return () => a.run(a.way ?? 'local')
  if (stage === 'opened' && url) return () => window.open(url, '_blank')
  if (stage === 'merged' && !l.update.busy) return () => void l.update.run()
  if (stage !== 'publish') return undefined
  if (a.owners?.length === 0) return () => a.run('local')
  return a.owner && !repoNameProblem(a.name) ? () => a.run('publish') : undefined
}

/** The filled button, large; its ↩ on a cap: ↩ anywhere on the page presses it. */
function Primary({ label, icon, onClick, disabled = false }: { label: string; icon?: React.ReactNode; onClick?: () => void; disabled?: boolean }): React.JSX.Element {
  return (
    <Button size="lg" className="arrival-press h-10 shrink-0 gap-2 pr-2.5 pl-4 text-md" disabled={disabled || !onClick} onClick={onClick}>
      {label}
      {icon}
      <Kbd aria-hidden className="ml-1">↩</Kbd>
    </Button>
  )
}

/** « Détails »: what a line leaves unsaid, folded, opening under the whole foot. */
function Details({ text, children }: { text: string; children: React.ReactNode }): React.JSX.Element {
  return (
    <Collapsible className="flex flex-col">
      <div className="flex flex-wrap items-center gap-2">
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
        <p className="max-w-[64ch] pt-3 text-sm text-muted">{text}</p>
      </CollapsibleContent>
    </Collapsible>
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
        <Button key={v} variant="ghost" size="sm" aria-pressed={a.visibility === v} onClick={() => a.setVisibility(v)} className={cn('h-7 px-3', a.visibility === v ? 'bg-surface-higher text-strong' : 'text-muted')}>
          {t(`setupEnd.github.${v}`)}
        </Button>
      ))}
    </span>
  )
}

/** A project with no remote: its new repository's owner, name and visibility, then « Créer le dépôt et pousser ». */
function PublishForm({ a, primary }: { a: Apply; primary: (() => void) | undefined }): React.JSX.Element {
  const [touched, setTouched] = useState(false)
  const problem = repoNameProblem(a.name)
  if (a.owners && a.owners.length === 0)
    return (
      <div className="flex flex-col gap-4">
        <p className="text-sm text-muted">{t('setupEnd.github.noAccount')}</p>
        <span className="flex justify-end">
          <Primary label={t('setupEnd.github.local')} onClick={primary} />
        </span>
      </div>
    )
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-center gap-2">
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
            className="h-9 min-w-40 flex-1 font-mono"
          />
          <VisibilityToggle a={a} />
        </div>
        {touched && problem && <span className="text-xs text-danger-text">{t(`setupEnd.github.problem.${problem}`)}</span>}
      </div>
      <Details text={t('setupEnd.github.details', { base: a.preview?.base || 'main' })}>
        <Button variant="quiet" size="lg" className="arrival-press" onClick={() => a.run('local')}>
          {t('setupEnd.github.local')}
        </Button>
        <Primary label={t('setupEnd.github.create')} onClick={primary} />
      </Details>
    </div>
  )
}

/** Which words the head says: the stage's, the PR's while it is under way, a new repository's otherwise. */
function headOf(stage: HeroStage, way: 'pr' | 'publish', taken: Apply['way']): 'dirty' | 'pr' | 'opened' | 'merged' | 'updated' | 'publish' | 'done.publish' | 'done.local' {
  if (stage === 'dirty') return 'dirty'
  if (way === 'pr') return stage === 'opened' || stage === 'merged' || stage === 'updated' ? stage : 'pr'
  if (stage === 'done') return taken === 'local' ? 'done.local' : 'done.publish'
  return 'publish'
}

/** The head's mark in its tile: the PR, GitHub, the warning, or a tick once main has it. */
function Tile({ stage, way }: { stage: HeroStage; way: 'pr' | 'publish' }): React.JSX.Element {
  const icon =
    stage === 'updated' || stage === 'done' ? <ArrivalTick delay={200} className="size-5 text-default" /> : stage === 'dirty' ? <TriangleAlert className="size-5 text-warning-text" /> : way === 'pr' ? <GitPullRequest className="size-5" /> : <LogoGithub className="size-5" />
  return <span className="flex size-10 shrink-0 items-center justify-center rounded-control border border-subtle bg-base-low text-strong">{icon}</span>
}

/**
 * The hero (Theo, 2026-11-18: « mettre plus en avant le fait d'ouvrir la PR pour préparer le jarvis setup dans main »):
 * a card the width of the page, its light under the pointer; its mark, what it does in plain words and why it matters
 * — the foundation lives on `jarvis/setup` and must be in main for every session to start from it —, the branch → main
 * quietly; the whole way in one line, live (branch ready, sent, PR opened, merged, main up to date); then one large
 * filled button, the next gesture: open the PR, read it on GitHub, bring main up to date — or try again. A project
 * with no remote: its new repository's form in the same card.
 */
export function ApplyCard({ a, name, stage, landing, primary }: { a: Apply; name: string; stage: HeroStage; landing: Landing; primary: (() => void) | undefined }): React.JSX.Element {
  const light = useCardLight<HTMLElement>()
  const p = a.preview
  const way = a.way === 'pr' || (!a.way && p?.remote) ? 'pr' : 'publish'
  const base = p?.base || landing.sync?.base || 'main'
  const url = a.url || landing.sync?.setup?.url || ''
  const vars = { base, branch: SETUP_BRANCH, name }
  const head = headOf(stage, way, a.way)
  const showTrail = stage !== 'reading' && stage !== 'dirty' && stage !== 'publish'
  const updateSaid = landing.update.last && !landing.update.last.ok ? landing.update.last : null

  let foot: React.ReactNode = null
  if (stage === 'pr') foot = <Details text={t('setupEnd.pr.details', vars)}><Primary label={t('setupEnd.hero.open')} onClick={primary} /></Details>
  else if (stage === 'failed')
    foot = (
      <span className="flex flex-wrap items-center justify-end gap-2">
        {a.way === 'publish' && (
          <Button variant="quiet" size="lg" onClick={a.edit}>
            {t('setupEnd.edit')}
          </Button>
        )}
        <Primary label={t('setupEnd.retry')} onClick={primary} />
      </span>
    )
  else if (stage === 'opened') foot = <span className="flex justify-end"><Primary label={t('setupEnd.hero.review')} icon={<ExternalLink />} onClick={primary} /></span>
  else if (stage === 'merged')
    foot = <span className="flex justify-end"><Primary label={landing.update.busy ? t('mainSync.updating', { base }) : t('mainSync.update', { base })} onClick={primary} /></span>
  else if (stage === 'dirty')
    foot = (
      <span className="flex justify-end">
        <Button variant="secondary" size="lg" className="arrival-press" onClick={a.read}>
          {t('setupEnd.dirty.check')}
        </Button>
      </span>
    )
  else if (stage === 'done' && a.url)
    foot = (
      <span className="flex justify-end">
        <Button variant="secondary" size="lg" className="arrival-press" onClick={() => window.open(a.url, '_blank')}>
          {t('setupEnd.github.open')}
          <ExternalLink />
        </Button>
      </span>
    )

  return (
    <article ref={light.face} onPointerMove={light.onPointerMove} onPointerLeave={light.onPointerLeave} data-flat className="scene-card flex w-full flex-col gap-5 bg-surface-high p-6" aria-label={t(`setupEnd.hero.${head}.title`, vars)}>
      <CardLight />
      {stage === 'reading' ? (
        <span className="flex h-10 items-center gap-3 text-sm text-muted" role="status">
          <StepSpinner />
          {t('setupEnd.reading')}
        </span>
      ) : (
        <div className="flex items-start gap-4">
          <Tile stage={stage} way={way} />
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <h2 className="heading-lg text-strong">{t(`setupEnd.hero.${head}.title`, vars)}</h2>
            <p className="max-w-[72ch] text-md text-balance text-muted">{t(`setupEnd.hero.${head}.lead`, vars)}</p>
            {/* What goes, quietly: the commits and the folders they touch, then the PR's address once it is opened. */}
            {stage === 'pr' && p && (
              <p className="flex flex-wrap items-baseline gap-x-2 pt-1 text-sm text-default">
                {t('setupEnd.pr.what', { count: p.commits, base })}
                {p.folders.length > 0 && <span className="font-mono text-xs text-muted">{p.folders.join('  ')}</span>}
              </p>
            )}
            {stage === 'opened' && url && <span className="truncate pt-1 font-mono text-xs text-muted">{url.replace(/^https:\/\//, '')}</span>}
          </div>
          {way === 'pr' && (
            <span className="hidden shrink-0 items-center gap-1.5 pt-1 font-mono text-xs text-faint @min-3xl:flex">
              <GitBranch className="size-3.5" />
              {SETUP_BRANCH} → {base}
            </span>
          )}
        </div>
      )}
      {stage === 'publish' && <PublishForm a={a} primary={primary} />}
      {showTrail && (
        <div className="flex flex-col gap-3 border-t border-subtle pt-4">
          <ApplyTrail nodes={trailOf(a, stage, landing.update.busy)} />
          <ApplyStatus a={a} />
          {updateSaid && (
            <div className="flex min-w-0 flex-col gap-1" role="status">
              <span className="text-sm text-warning-text">{updateSaid.said}</span>
              {updateSaid.reason && <span className="font-mono text-xs break-words whitespace-pre-wrap text-muted">{updateSaid.reason}</span>}
            </div>
          )}
        </div>
      )}
      {foot}
    </article>
  )
}
