// The import's repos, as cards to click (Theo, 2026-11-18): this Mac's or GitHub's, a big search above them.
import { useEffect, useMemo, useRef, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import type { GithubList, GithubListed } from '../../../../shared/githubRepos'
import { Input } from '@/components/ui/input'
import { Tabs } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Laptop, LogoGithub, Search } from '@/components/ui/icons'
import { CardGrid } from '@/components/setup/startPage'
import '@/components/ui/shimmer.css'
import { GithubCard, LocalCard, OtherFolderCard } from '@/components/setup/repoCards'
import { githubState, localState, matches, type LocalRepo } from '@/components/setup/sourceModel'

export type Source = 'mac' | 'github'
/** The most cards drawn at once: the search finds the others. */
const SHOWN = 60

/** GitHub's list, kept while the window lives: going back and forth reads it once (the main process keeps it too). */
let githubKept: GithubList | null = null

function useGithub(on: boolean): { list: GithubList | null; retry: () => void } {
  const [list, setList] = useState<GithubList | null>(githubKept)
  const read = (fresh: boolean): void => {
    setList(null)
    void window.atelier.tunnel.github(fresh).then((l) => {
      if (l.state === 'ok') githubKept = l
      setList(l)
    })
  }
  useEffect(() => {
    if (on && !githubKept) read(false)
  }, [on])
  return { list, retry: () => read(true) }
}

/**
 * Where the repo comes from — « Sur ton Mac » or « Sur GitHub » —, a search in the middle, the repos as cards under it:
 * one click takes one (`onLocal`, `onGithub`, with the card for it to grow from); « Un autre dossier » opens the Mac's
 * window (`onPick`). ↓ from the search goes to the cards, ↩ in it takes the first one, Échap empties it.
 */
export function SourcePicker({
  repos,
  chosen,
  source,
  onSource,
  onLocal,
  onGithub,
  onPick,
  pickLabel,
}: {
  repos: LocalRepo[] | null
  /** the folders already taken for this project */
  chosen: string[]
  source: Source
  onSource: (s: Source) => void
  onLocal: (path: string, card: HTMLElement) => void
  onGithub: (repo: GithubListed, card: HTMLElement) => void
  onPick: () => void
  pickLabel: string
}): React.JSX.Element {
  const [query, setQuery] = useState('')
  const [owner, setOwner] = useState('*')
  const field = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const github = useGithub(source === 'github')
  useEffect(() => field.current?.focus({ preventScroll: true }), [source])

  const local = useMemo(() => (repos ?? []).filter((r) => matches(query, [r.name, r.path])), [repos, query])
  const remote = useMemo(
    () => (github.list?.repos ?? []).filter((r) => (owner === '*' || r.owner === owner) && matches(query, [r.slug, r.description, r.language])),
    [github.list, query, owner],
  )
  const firstCard = (): HTMLButtonElement | null => box.current?.querySelector<HTMLButtonElement>('[data-card]:not(:disabled)') ?? null

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>): void => {
    if (e.key === 'ArrowDown') (e.preventDefault(), firstCard()?.focus())
    else if (e.key === 'Escape' && query) (e.preventDefault(), setQuery(''))
    else if (e.key === 'Enter' && query.trim()) {
      e.preventDefault()
      // The first repo found, not « Un autre dossier ».
      box.current?.querySelector<HTMLButtonElement>('[data-card][data-state]:not(:disabled)')?.click()
    }
  }

  const tabs = [
    { id: 'mac' as const, name: t('tunnel.source.mac'), icon: <Laptop /> },
    { id: 'github' as const, name: t('tunnel.source.github'), icon: <LogoGithub /> },
  ]
  const owners = github.list?.owners ?? []
  return (
    <div ref={box} className="flex min-h-0 w-full flex-1 flex-col items-center">
      <div className="flex w-full max-w-xl flex-col items-center gap-3 px-8 pt-6 pb-2">
        <Tabs role="radio" label={t('tunnel.source.where')} tabs={tabs} value={source} onChange={(s) => (setQuery(''), onSource(s))} />
        <label className="start-field flex w-full items-center gap-2.5 border border-subtle">
          <Search className="size-4 shrink-0 text-muted" aria-hidden />
          <Input
            ref={field}
            variant="bare"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={onKeyDown}
            placeholder={t(source === 'mac' ? 'tunnel.source.searchMac' : 'tunnel.source.searchGithub')}
            aria-label={t(source === 'mac' ? 'tunnel.source.searchMac' : 'tunnel.source.searchGithub')}
            className="text-md"
          />
        </label>
        {source === 'github' && owners.length > 1 && (
          <Tabs role="radio" label={t('tunnel.github.owners')} className="start-owners max-w-full" tabs={[{ id: '*', name: t('tunnel.github.all') }, ...owners.map((o) => ({ id: o, name: o }))]} value={owner} onChange={setOwner} />
        )}
      </div>
      {source === 'mac' ? (
        <CardGrid label={t('tunnel.source.mac')} onTop={() => field.current?.focus()}>
          <OtherFolderCard name={pickLabel} lead={t('tunnel.source.otherLead')} onPick={onPick} />
          {repos === null ? (
            <Note working text={t('tunnel.code.looking')} />
          ) : local.length === 0 ? (
            <Note text={t(query ? 'tunnel.source.noMatch' : 'tunnel.code.none')} />
          ) : (
            local.slice(0, SHOWN).map((r) => <LocalCard key={r.path} repo={r} state={localState(r, chosen)} onChoose={(card) => onLocal(r.path, card)} />)
          )}
        </CardGrid>
      ) : (
        <CardGrid label={t('tunnel.source.github')} onTop={() => field.current?.focus()}>
          {github.list === null ? (
            <Note working text={t('tunnel.github.looking')} />
          ) : github.list.state !== 'ok' ? (
            <Note text={t(`tunnel.github.${github.list.state}`)} action={github.list.state === 'failed' ? <Button variant="secondary" size="sm" onClick={github.retry}>{t('tunnel.github.retry')}</Button> : undefined} />
          ) : remote.length === 0 ? (
            <Note text={t('tunnel.source.noMatch')} />
          ) : (
            remote.slice(0, SHOWN).map((r) => <GithubCard key={r.slug} repo={r} state={githubState(r, chosen)} onChoose={(card) => onGithub(r, card)} />)
          )}
        </CardGrid>
      )}
    </div>
  )
}

/** A word where the cards would be: still looking, nothing found, or why GitHub can't be read. */
function Note({ text, action, working = false }: { text: string; action?: React.ReactNode; working?: boolean }): React.JSX.Element {
  return (
    <div className="col-span-3 flex flex-col items-center gap-3 py-8 text-center">
      <p className={cn('max-w-[48ch] text-sm text-muted', working && 'shimmer-text')}>{text}</p>
      {action}
    </div>
  )
}
