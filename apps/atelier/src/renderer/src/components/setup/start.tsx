// The installer's pages before the project exists: the kind, the repo (this Mac's or GitHub's), its clone, the other
// repos, a prepared repo, the apps to remake, a new project's folder.
import { useEffect, useRef, useState } from 'react'
import type { Project } from '../../../../shared/types'
import type { GithubListed } from '../../../../shared/githubRepos'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { growCard } from '@/components/ui/scene'
import { copycatMessage } from '../../../../shared/storeLinks'
import { appsReady, StoreApps, type PastedApp } from '@/components/setup/storeApps'
import { KindScene } from '@/components/setup/kindScene'
import type { Kind } from '@/components/setup/kindArt'
import { PageKeys, StartPage, type PageMotion } from '@/components/setup/startPage'
import { SourcePicker, type Source } from '@/components/setup/sourcePicker'
import { ClonePage, PlacePage, type Frame } from '@/components/setup/folderPages'
import { ChosenStrip, PreparedPage } from '@/components/setup/importPages'
import { trailOf, type LocalRepo, type TrailStep } from '@/components/setup/sourceModel'

/** Where the installer stands before the project exists: the kind, then the import's or the creation's pages. */
type Start = 'type' | 'source' | 'clone' | 'others' | 'prepared' | 'apps' | 'name'
/** Each kind's first page after the kind. */
const FIRST: Record<Kind, Start> = { import: 'source', create: 'name', copycat: 'apps' }

/**
 * The installer's pages before the project exists (Theo, 2026-10-26: one step a page, as an OS's installer; 2026-11-18:
 * each on the add-project scene's ground, « c'est si décevant les pages d'après »): the kind — the scene of three cards,
 * one click launching a path —; to import, the repo — this Mac's or GitHub's, as cards, one click going on; one of
 * GitHub's not cloned here yet asks where to clone it, then clones it —, then the others it lives in (a front and an
 * API…, optional), then: a repo already set up for Jarvis (`.jarvis/`) gets its own page — add it as it is, make a pass
 * again, or go back —, any other goes on to the reading; to create, the project's name and its folder, then the
 * interview; to remake, the apps, then the folder, then the discussion. A card clicked grows into the next page; going
 * back slides in from the left. The project made, the same window goes on (`onDone` says to what).
 */
export function SetupStart({
  onClose,
  onDone,
}: {
  onClose: () => void
  /** the project made, and what comes next; a remake's discussion, with its first message (`@copycat` and the links) */
  onDone: (p: Project, then: 'setup' | 'revise' | 'project' | 'discussion', first?: string) => void
}): React.JSX.Element {
  const [page, setPage] = useState<Start>('type')
  const [motion, setMotion] = useState<PageMotion>('grow')
  // The scene's entrance plays once; coming back to it, it is simply there.
  const [launched, setLaunched] = useState(false)
  const [kind, setKind] = useState<Kind | null>(null)
  const [repos, setRepos] = useState<LocalRepo[] | null>(null)
  const [chosen, setChosen] = useState<string[]>([])
  const [source, setSource] = useState<Source>('mac')
  const [cloning, setCloning] = useState<{ repo: GithubListed; from: 'source' | 'others' } | null>(null)
  const [prepared, setPrepared] = useState<string[]>([])
  const [apps, setApps] = useState<PastedApp[]>([])
  const [error, setError] = useState('')
  const [making, setMaking] = useState(false)
  const stage = useRef<HTMLDivElement>(null)
  const moving = useRef(false)

  const load = (): void => void window.atelier.tunnel.repos().then(setRepos)
  useEffect(load, [])

  /** To another page: grown out of `card` when one was clicked, else coming forward or back. */
  const go = (next: Start, how: PageMotion, card?: HTMLElement): void => {
    if (moving.current) return
    setError('')
    if (how !== 'grow' || !card) return void (setMotion(how === 'grow' ? 'forward' : how), setPage(next))
    moving.current = true
    void growCard(card, stage.current).then(() => {
      moving.current = false
      setMotion('grow')
      setPage(next)
    })
  }

  // The repo: the primary on the first page (its others kept), one more on the second — or one less, clicked again.
  const take = (path: string, card?: HTMLElement): void => {
    if (page === 'others') {
      if (path === chosen[0]) return
      return setChosen((l) => (l.includes(path) ? l.filter((p) => p !== path) : [...l, path]))
    }
    setChosen((l) => [path, ...l.filter((p) => p !== path)])
    go('others', 'grow', card)
  }
  const takeGithub = (repo: GithubListed, card: HTMLElement): void => {
    if (repo.local) return take(repo.local, card)
    setCloning({ repo, from: page === 'others' ? 'others' : 'source' })
    go('clone', 'grow', card)
  }
  const pick = async (): Promise<void> => {
    const f = await window.atelier.tunnel.pick()
    if (!f) return
    let found = f.isRepo ? [f.path] : f.inside
    if (found.length === 0) {
      await window.atelier.tunnel.makeRepo(f.path)
      found = [f.path]
    }
    if (page === 'others') return setChosen((l) => [...l, ...found.filter((p) => !l.includes(p))])
    setChosen((l) => [...found, ...l.filter((p) => !found.includes(p))])
    go('others', 'forward')
  }

  const make = async (then: 'setup' | 'revise' | 'project'): Promise<void> => {
    if (chosen.length === 0 || making) return
    setMaking(true)
    const p = await window.atelier.tunnel.create(chosen[0], chosen.slice(1))
    setMaking(false)
    if (p) onDone(p, then)
    else setError(t('tunnel.failed'))
  }
  // After the other repos: a repo already set up gets its page; any other is made and goes on to the reading.
  const afterOthers = async (): Promise<void> => {
    if (chosen.length === 0 || making) return
    setMaking(true)
    const r = await window.atelier.tunnel.prepared(chosen[0])
    setMaking(false)
    if (!r.prepared) return void make('setup')
    setPrepared(r.pieces)
    go('prepared', 'forward')
  }
  // 'Create a project': its folder made (or an empty one taken), made a repo, then the project.
  const createHere = async (path: string): Promise<void> => {
    if (making) return
    setMaking(true)
    await window.atelier.tunnel.makeRepo(path)
    const p = await window.atelier.tunnel.create(path, [])
    setMaking(false)
    // A remake goes on in a discussion, its workflow started by its first message; a creation, in the setup.
    if (p && kind === 'copycat') onDone(p, 'discussion', copycatMessage(apps))
    else if (p) onDone(p, 'setup')
    else setError(t('tunnel.failed'))
  }

  if (page === 'type' || !kind)
    return (
      <KindScene
        entrance={!launched}
        onClose={onClose}
        onLaunch={(k) => {
          setKind(k)
          setLaunched(true)
          setMotion('grow')
          setPage(FIRST[k])
        }}
      />
    )

  // What every page shares: its name, its trail (a done dot goes back), how it comes, the stage a card grows in.
  const label = kind === 'create' ? t('assistant.title.new') : kind === 'import' ? t('assistant.title.import') : t('desktop.addProject')
  const at: TrailStep = page === 'clone' && cloning?.from === 'others' ? 'others' : page
  const toSource = (): void => (setCloning(null), go('source', 'back'))
  const back: Partial<Record<TrailStep, () => void>> = { source: toSource, others: () => go('others', 'back'), apps: () => go('apps', 'back') }
  const frame: Frame = { label, trail: { steps: trailOf(kind, { cloning: cloning?.from === 'source', prepared: page === 'prepared' }), at, onGo: back }, motion, stage, onEscape: onClose }
  const cancel = (
    <Button variant="quiet" size="sm" onClick={onClose}>
      {t('common.cancel')}
    </Button>
  )
  const toKinds = (): void => setPage('type')

  if (page === 'apps') {
    const next = (): void => void (appsReady(apps) && go('name', 'forward'))
    return (
      <StartPage key={page} {...frame} heading={t('tunnel.apps.title')} lead={t('tunnel.apps.lead')} onEnter={next} keys={<PageKeys arrows={false} enter={t('tunnel.keys.next')} />} buttons={<>{cancel}<Button variant="quiet" size="sm" onClick={toKinds}>{t('assistant.back')}</Button><NextButton label={t('tunnel.keys.nextLabel')} disabled={!appsReady(apps)} onClick={next} /></>}>
        <StoreApps apps={apps} onChange={setApps} onNext={next} />
      </StartPage>
    )
  }

  if (page === 'name')
    return <PlacePage key={page} frame={frame} copycat={kind === 'copycat'} making={making} error={error} onClose={onClose} onBack={() => (kind === 'copycat' ? go('apps', 'back') : toKinds())} onCreate={(p) => void createHere(p)} />

  if (page === 'clone' && cloning)
    return (
      <ClonePage
        key={page}
        frame={frame}
        repo={cloning.repo}
        onClose={onClose}
        onBack={() => (cloning.from === 'source' ? toSource() : go('others', 'back'))}
        onCloned={(path) => {
          load()
          if (cloning.from === 'others') setChosen((l) => [...l, path])
          else setChosen((l) => [path, ...l.filter((p) => p !== path)])
          go('others', 'forward')
        }}
      />
    )

  if (page === 'prepared')
    return <PreparedPage key={page} frame={frame} folder={chosen[0] ?? ''} pieces={prepared} making={making} error={error} onAsIs={() => void make('project')} onAgain={() => void make('revise')} onBack={toSource} onClose={onClose} />

  // The repo (one, the primary) and the others (optional): the same cards, this Mac's or GitHub's.
  const primary = page === 'source'
  const next = (): void => void afterOthers()
  return (
    <StartPage
      key={page}
      {...frame}
      heading={t(primary ? 'tunnel.source.title' : 'tunnel.others.title')}
      lead={t(primary ? 'tunnel.source.lead' : 'tunnel.others.lead')}
      onEnter={primary ? undefined : next}
      keys={<PageKeys enter={t(primary ? 'tunnel.keys.take' : 'tunnel.keys.add')} />}
      buttons={
        <>
          {cancel}
          <Button variant="quiet" size="sm" onClick={primary ? toKinds : toSource}>
            {t('assistant.back')}
          </Button>
          {!primary && <NextButton label={making ? t('tunnel.others.checking') : chosen.length > 1 ? t('tunnel.keys.nextLabel') : t('tunnel.others.skip')} disabled={making} onClick={next} />}
        </>
      }
    >
      {!primary && <ChosenStrip paths={chosen} onPrimary={(p) => setChosen((l) => [p, ...l.filter((x) => x !== p)])} onRemove={(p) => setChosen((l) => l.filter((x) => x !== p))} />}
      <SourcePicker repos={repos} chosen={chosen} source={source} onSource={setSource} onLocal={take} onGithub={takeGithub} onPick={() => void pick()} pickLabel={t(primary ? 'tunnel.source.other' : 'tunnel.others.add')} />
      {error && <p className="pb-4 text-xs text-danger-text">{error}</p>}
    </StartPage>
  )
}

/** The page's one filled button, its ↩ on a cap. */
function NextButton({ label, disabled, onClick }: { label: string; disabled: boolean; onClick: () => void }): React.JSX.Element {
  return (
    <Button size="sm" className="min-w-24 pr-2" disabled={disabled} onClick={onClick}>
      {label}
      <Kbd aria-hidden className="ml-1">↩</Kbd>
    </Button>
  )
}
