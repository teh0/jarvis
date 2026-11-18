// The pages that choose a folder before the project exists (Theo, 2026-11-18): where a GitHub repo is cloned, where a
// new project is made. One field in the middle, prefilled; « Changer… » for the Mac's window; what the folder is, said.
import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import { folderName, type CloneFailure, type CloneProgress, type GithubListed } from '../../../../shared/githubRepos'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Kbd } from '@/components/ui/kbd'
import { Progress } from '@/components/ui/progress'
import { Avatar, githubPicture } from '@/components/ui/avatar'
import { Check, Folder, Locked, TriangleAlert } from '@/components/ui/icons'
import { PageKeys, StartPage } from '@/components/setup/startPage'
import { home } from '@/components/setup/repoCards'

type Place = 'free' | 'empty' | 'taken'
/** What every page of the paths shares, set by the installer (start.tsx). */
export type Frame = Omit<React.ComponentProps<typeof StartPage>, 'heading' | 'lead' | 'keys' | 'buttons' | 'onEnter' | 'children'>

/** Whether a folder can take the project, read again as it is typed (a beat after the last key). */
function usePlace(path: string): Place | null {
  const [place, setPlace] = useState<Place | null>(null)
  useEffect(() => {
    setPlace(null)
    if (!/^[/~]/.test(path.trim())) return
    let alive = true
    const timer = setTimeout(() => void window.atelier.tunnel.place(path).then((p) => alive && setPlace(p)), 160)
    return () => ((alive = false), clearTimeout(timer))
  }, [path])
  return place
}

/** A folder picked in the Mac's window: itself when empty, else a new folder `name` in it. */
async function pickFolder(name: string): Promise<string | null> {
  const f = await window.atelier.tunnel.pickEmpty()
  if (!f) return null
  return home(f.empty ? f.path : `${f.path}/${name}`)
}

/** The folder, in a big field with « Changer… », and under it what it is: new, empty, or taken (in red). */
function FolderField({ label, value, onChange, onPick, onEnter, place, disabled, takenText }: { label: string; value: string; onChange: (v: string) => void; onPick: () => void; onEnter: () => void; place: Place | null; disabled?: boolean; takenText: string }): React.JSX.Element {
  return (
    <div className="flex w-full flex-col gap-2">
      <span className="text-xs text-muted">{label}</span>
      <span data-invalid={place === 'taken' || undefined} className="start-field flex items-center gap-2.5 border border-subtle pr-1.5">
        <Folder className="size-4 shrink-0 text-muted" aria-hidden />
        <Input variant="bare" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), onEnter())} aria-label={label} aria-invalid={place === 'taken' || undefined} spellCheck={false} className="font-mono text-sm" />
        <Button variant="secondary" size="sm" disabled={disabled} onClick={onPick}>
          {t('tunnel.place.change')}
        </Button>
      </span>
      <span className={cn('flex min-h-5 items-center gap-1.5 text-xs', place === 'taken' ? 'text-danger-text' : 'text-muted')}>
        {place === 'taken' ? <TriangleAlert className="size-3.5" aria-hidden /> : place && <Check className="size-3.5 text-success" aria-hidden />}
        {place === 'taken' ? takenText : place && t(`tunnel.place.${place}`)}
      </span>
    </div>
  )
}

/** The phase a clone is in, said: « Je clone… 45 % ». */
const cloneWords = (p: CloneProgress | null): string => (p ? t(`tunnel.clone.${p.phase}`, { percent: p.percent }) : t('tunnel.clone.starting'))

/**
 * « Où le cloner ? »: the repo, the folder prefilled under Jarvis's roots (`~/Sites/les-ignobles/site`), « Changer… »;
 * « Cloner ici » clones it in the background — its progress said and drawn —, then the import goes on with the folder
 * as with a local repo (`onCloned`). Never into a folder that isn't empty; a failure said plainly, to try again.
 */
export function ClonePage({ frame, repo, onBack, onClose, onCloned }: { frame: Frame; repo: GithubListed; onBack: () => void; onClose: () => void; onCloned: (path: string) => void }): React.JSX.Element {
  const [dest, setDest] = useState('')
  const [running, setRunning] = useState(false)
  const [progress, setProgress] = useState<CloneProgress | null>(null)
  const [failed, setFailed] = useState<{ failure: CloneFailure; detail: string } | null>(null)
  const place = usePlace(dest)
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    void window.atelier.tunnel.cloneTarget(repo.slug).then((d) => alive.current && setDest((v) => v || home(d)))
    const off = window.atelier.tunnel.onCloneProgress((p) => p.slug === repo.slug && setProgress(p))
    return () => ((alive.current = false), off())
  }, [repo.slug])

  const ready = !running && (place === 'free' || place === 'empty')
  const clone = async (): Promise<void> => {
    if (!ready) return
    setRunning(true)
    setFailed(null)
    setProgress(null)
    const r = await window.atelier.tunnel.clone(repo.slug, dest)
    if (!alive.current) return
    setRunning(false)
    if (r.ok) return onCloned(r.path)
    if (r.failure !== 'cancelled') setFailed({ failure: r.failure, detail: r.detail })
  }
  // Leaving while it runs stops it: what it made is taken away.
  const leave = (then: () => void) => (): void => {
    if (running) void window.atelier.tunnel.cancelClone()
    then()
  }

  return (
    <StartPage
      {...frame}
      onEscape={leave(onClose)}
      heading={t('tunnel.clone.title')}
      lead={t('tunnel.clone.lead', { name: repo.name })}
      onEnter={() => void clone()}
      keys={<PageKeys arrows={false} enter={t('tunnel.clone.go').toLowerCase()} />}
      buttons={
        <>
          <Button variant="quiet" size="sm" onClick={leave(onClose)}>
            {t('common.cancel')}
          </Button>
          <Button variant="quiet" size="sm" onClick={leave(onBack)}>
            {t('assistant.back')}
          </Button>
          <Button size="sm" className="min-w-24 pr-2" disabled={!ready} onClick={() => void clone()}>
            {running ? t('tunnel.clone.starting') : t('tunnel.clone.go')}
            <Kbd aria-hidden className="ml-1">↩</Kbd>
          </Button>
        </>
      }
    >
      <div className="scene-rise flex w-full max-w-xl flex-col gap-6 px-8 pt-8" style={{ '--i': 0 } as React.CSSProperties}>
        <span className="flex min-w-0 items-center gap-3 rounded-card border border-subtle bg-base-low p-3">
          <Avatar name={repo.owner} src={githubPicture(repo.owner)} size={32} />
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="flex items-center gap-1.5 truncate text-md font-medium text-strong">
              {repo.name}
              {repo.private && <Locked className="size-3.5 shrink-0 text-faint" aria-label={t('tunnel.card.private')} />}
            </span>
            <span className="truncate text-xs text-muted">{repo.description || repo.slug}</span>
          </span>
        </span>
        <FolderField label={t('tunnel.clone.field')} value={dest} onChange={setDest} onPick={() => void pickFolder(repo.name).then((p) => p && setDest(p))} onEnter={() => void clone()} place={place} disabled={running} takenText={t('tunnel.clone.taken')} />
        {running && (
          <div className="flex flex-col gap-2" role="status">
            <span className="text-sm text-default">{cloneWords(progress)}</span>
            <Progress value={progress?.percent ?? 2} />
          </div>
        )}
        {failed && (
          <div className="flex flex-col gap-1" role="alert">
            <span className="flex items-center gap-1.5 text-sm text-danger-text">
              <TriangleAlert className="size-4 shrink-0" aria-hidden />
              {t(`tunnel.clone.failed.${failed.failure}`)}
            </span>
            {failed.failure === 'other' && failed.detail && <span className="font-mono text-xs break-all text-faint">{failed.detail}</span>}
          </div>
        )}
      </div>
    </StartPage>
  )
}

/**
 * « Où créer le projet ? »: its name in the big field, the folder it makes under it (`~/Sites/<name>`) with
 * « Changer… » for any other — an empty one, or a new one made in the Mac's window —; a folder that isn't empty is
 * refused in red, pointing to « Importer ». `onCreate` makes the folder, the repo, then the project.
 */
export function PlacePage({ frame, copycat, making, error, onBack, onClose, onCreate }: { frame: Frame; copycat: boolean; making: boolean; error: string; onBack: () => void; onClose: () => void; onCreate: (path: string) => void }): React.JSX.Element {
  const [root, setRoot] = useState('')
  const [name, setName] = useState('')
  useEffect(() => void window.atelier.tunnel.newRoot().then(setRoot), [])
  const folder = folderName(name)
  const path = root && folder ? `${root}/${folder}` : ''
  const place = usePlace(path)
  const ready = !!path && (place === 'free' || place === 'empty') && !making
  const create = (): void => void (ready && onCreate(path))
  const change = async (): Promise<void> => {
    const f = await window.atelier.tunnel.pickEmpty()
    if (!f) return
    const cut = f.path.lastIndexOf('/')
    setRoot(f.path.slice(0, cut))
    setName(f.path.slice(cut + 1))
  }

  return (
    <StartPage
      {...frame}
      heading={t('tunnel.name.title')}
      lead={t(copycat ? 'tunnel.name.copycatLead' : 'tunnel.name.lead')}
      onEnter={create}
      keys={<PageKeys arrows={false} enter={t('tunnel.name.go').toLowerCase()} />}
      buttons={
        <>
          <Button variant="quiet" size="sm" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="quiet" size="sm" onClick={onBack}>
            {t('assistant.back')}
          </Button>
          <Button size="sm" className="min-w-24 pr-2" disabled={!ready} onClick={create}>
            {making ? t('assistant.making') : t('tunnel.name.go')}
            <Kbd aria-hidden className="ml-1">↩</Kbd>
          </Button>
        </>
      }
    >
      <div className="scene-rise flex w-full max-w-xl flex-col gap-6 px-8 pt-8" style={{ '--i': 0 } as React.CSSProperties}>
        <span data-invalid={place === 'taken' || undefined} className="start-field flex items-center border border-subtle">
          <Input
            autoFocus
            variant="bare"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), create())}
            placeholder={t('tunnel.name.placeholder')}
            aria-label={t('tunnel.name.field')}
            spellCheck={false}
            className="text-lg"
          />
        </span>
        <span className="flex min-w-0 flex-col gap-1.5">
          <span className="flex min-w-0 items-center gap-2 text-sm text-muted">
            <Folder className="size-4 shrink-0" aria-hidden />
            <span className="min-w-0 truncate font-mono text-xs" title={path || root}>
              {home(path || `${root}/…`)}
            </span>
            <Button variant="link" size="inline" className="shrink-0 text-xs" onClick={() => void change()}>
              {t('tunnel.place.change')}
            </Button>
          </span>
          <span className={cn('flex min-h-5 items-center gap-1.5 text-xs', place === 'taken' ? 'text-danger-text' : 'text-muted')}>
            {place === 'taken' ? <TriangleAlert className="size-3.5 shrink-0" aria-hidden /> : place && <Check className="size-3.5 text-success" aria-hidden />}
            {place === 'taken' ? t('tunnel.name.notEmpty') : place && t(`tunnel.place.${place}`)}
          </span>
          {error && <span className="text-xs text-danger-text">{error}</span>}
        </span>
      </div>
    </StartPage>
  )
}
