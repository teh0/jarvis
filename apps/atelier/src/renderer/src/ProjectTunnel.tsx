import { useEffect, useMemo, useState } from 'react'
import { Folder, Plus, Search, X } from '@/components/design/icons'
import { cn } from 'cn'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Shortcut, RelativeTime } from '@/components/design/misc'
import { EmptyRow } from '@/components/design/settings'
import StackLogo from './StackLogo'
import { Input } from '@/components/ui/input'
import Shade, { TERRAIN, useMotif } from './Shade'

type Repo = { path: string; name: string; touchedAt: number; inJarvis: string | null }
type Chosen = { path: string; name: string; stacks: string[] }

const home = (p: string): string => p.replace(/^\/Users\/[^/]+/, '~')

/**
 * The one way to bring a project into Jarvis (Theo, 2026-10-15): no more « add » and « create ».
 * Screen by screen, a step each, the question at the head of a centred column, on the black of
 * the setup. Step 1, the code: its repositories on this Mac — local first, never a remote one —,
 * the first chosen being the primary (where the foundation lives) and the others its secondaries.
 * Then the project is made and the interview goes on (SetupView).
 */
export default function ProjectTunnel({ onClose, onDone }: { onClose: () => void; onDone: (p: Project) => void }): React.JSX.Element {
  const [repos, setRepos] = useState<Repo[] | null>(null)
  const [chosen, setChosen] = useState<Chosen[]>([])
  const [query, setQuery] = useState('')
  const [naming, setNaming] = useState(false)
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [making, setMaking] = useState(false)
  const motif = useMotif()

  const load = (): void => void window.atelier.tunnel.repos().then(setRepos)
  useEffect(load, [])

  const choose = (path: string): void => {
    if (chosen.some((c) => c.path === path)) return
    const entry = { path, name: path.split('/').pop() ?? path, stacks: [] as string[] }
    setChosen((l) => [...l, entry])
    void window.atelier.tunnel.stacks(path).then((stacks) => setChosen((l) => l.map((c) => (c.path === path ? { ...c, stacks } : c))))
  }

  const pick = async (): Promise<void> => {
    const f = await window.atelier.tunnel.pick()
    if (!f) return
    if (f.isRepo) return choose(f.path)
    if (f.inside.length > 0) return f.inside.forEach(choose)
    await window.atelier.tunnel.makeRepo(f.path)
    choose(f.path)
  }

  const createFolder = async (): Promise<void> => {
    const r = await window.atelier.tunnel.newFolder(name)
    if (!r.ok) return setError(r.reason)
    setError('')
    setNaming(false)
    setName('')
    choose(r.path)
    load()
  }

  const go = async (): Promise<void> => {
    if (chosen.length === 0 || making) return
    setMaking(true)
    const p = await window.atelier.tunnel.create(chosen[0].path, chosen.slice(1).map((c) => c.path))
    setMaking(false)
    if (p) onDone(p)
    else setError(t('tunnel.failed'))
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void go()
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (repos ?? []).filter((r) => !chosen.some((c) => c.path === r.path) && (!q || r.path.toLowerCase().includes(q)))
  }, [repos, chosen, query])

  return (
    <div className="dark absolute inset-0 z-30 bg-[#050505] text-foreground">
      {/* The living shape from the start of the tunnel (Theo: « on n'a pas cet effet de pattern cellule »):
          the same as the discussion's, stirring at each folder chosen. */}
      {TERRAIN && <Shade activity={chosen.length} busy={making} waiting={false} motif={motif} />}
      <div className="relative h-full overflow-y-auto">
        <Button variant="ghost" size="icon" className="absolute top-3 left-3 z-10 size-7 text-muted-foreground" onClick={onClose} aria-label={t('common.close')}>
          <X className="size-4" />
        </Button>

        <main className="mx-auto flex min-h-full w-full max-w-[640px] flex-col justify-center gap-5 px-6 py-20">
          <div className="mb-3 flex flex-col gap-2">
            <h1 className="text-[28px] leading-[34px] font-semibold">{t('tunnel.code.title')}</h1>
            <p className="text-lecture text-muted-foreground">{t('tunnel.code.lead')}</p>
          </div>

          {chosen.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="flex flex-col gap-2.5">
                {chosen.map((c, i) => (
                  <div key={c.path} className="group/row anim-arrive flex flex-col gap-2 rounded-lg border px-5 py-4">
                    <div className="flex items-center gap-2.5">
                      <Folder className="size-4 shrink-0 text-muted-foreground" />
                      <span className="min-w-0 truncate text-page font-semibold">{c.name}</span>
                      {i === 0 && <Badge>{t('tunnel.code.primary')}</Badge>}
                      <span className="flex-1" />
                      {i > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 text-note text-muted-foreground opacity-0 group-hover/row:opacity-100"
                          onClick={() => setChosen((l) => [c, ...l.filter((x) => x.path !== c.path)])}
                        >
                          {t('tunnel.code.makePrimary')}
                        </Button>
                      )}
                      <Button variant="ghost" size="icon" className="size-7 shrink-0 text-muted-foreground" onClick={() => setChosen((l) => l.filter((x) => x.path !== c.path))} aria-label={t('tunnel.code.remove')}>
                        <X className="size-3.5" />
                      </Button>
                    </div>
                    <span className="truncate pl-[26px] font-mono text-note text-muted-foreground">{home(c.path)}</span>
                    {/* Its stacks, named: a logo alone says little to whoever doesn't know it. */}
                    {c.stacks.length > 0 && (
                      <span className="flex flex-wrap items-center gap-x-4 gap-y-1 pl-[26px] text-note text-muted-foreground">
                        {c.stacks.map((st) => (
                          <span key={st} className="flex items-center gap-1.5">
                            <StackLogo stack={st} size={14} />
                            {st}
                          </span>
                        ))}
                      </span>
                    )}
                  </div>
                ))}
              </div>
              {chosen.length > 1 && <p className="px-1 text-note text-muted-foreground">{t('tunnel.code.roles')}</p>}
            </div>
          )}

          <div className="flex flex-col rounded-lg border">
            <div className="flex h-11 items-center gap-2 border-b px-4">
              <Search className="size-3.5 text-muted-foreground" />
              <Input
                variant="bare"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('tunnel.code.search')}
                className="min-w-0 flex-1 text-ui"
              />
            </div>
            <div className="flex max-h-[280px] flex-col overflow-y-auto py-1">
              {repos === null ? (
                <EmptyRow>{t('tunnel.code.looking')}</EmptyRow>
              ) : shown.length === 0 ? (
                <EmptyRow>{t('tunnel.code.none')}</EmptyRow>
              ) : (
                shown.slice(0, 40).map((r) => (
                  <button
                    key={r.path}
                    type="button"
                    disabled={r.inJarvis !== null}
                    onClick={() => choose(r.path)}
                    title={r.inJarvis ? t('tunnel.code.inJarvis', { name: r.inJarvis }) : home(r.path)}
                    className={cn('group flex h-9 shrink-0 items-center gap-2.5 px-4 text-left text-ui', r.inJarvis ? 'opacity-45' : 'hover:bg-accent/50')}
                  >
                    <Folder className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="shrink-0">{r.name}</span>
                    <span className="min-w-0 flex-1 truncate font-mono text-note text-muted-foreground">
                      {r.inJarvis ? t('tunnel.code.inJarvis', { name: r.inJarvis }) : home(r.path.slice(0, r.path.lastIndexOf('/') + 1))}
                    </span>
                    {r.touchedAt > 0 && <RelativeTime date={new Date(r.touchedAt).toISOString()} />}
                    {!r.inJarvis && <Plus className="size-3.5 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100" />}
                  </button>
                ))
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1">
            <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui text-muted-foreground" onClick={() => void pick()}>
              <Folder className="size-3.5" />
              {t('tunnel.code.other')}
            </Button>
            {naming ? (
              <span className="flex items-center gap-2">
                <Input
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && name.trim()) void createFolder()
                    if (e.key === 'Escape') setNaming(false)
                  }}
                  placeholder={t('tunnel.code.newName')}
                  className="h-7 w-[220px] px-2 text-ui"
                />
                <Button size="sm" variant="outline" className="h-7 text-ui" disabled={!name.trim()} onClick={() => void createFolder()}>
                  {t('tunnel.code.create')}
                </Button>
              </span>
            ) : (
              <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui text-muted-foreground" onClick={() => setNaming(true)}>
                <Plus className="size-3.5" />
                {t('tunnel.code.new')}
              </Button>
            )}
          </div>
          {error && <p className="text-ui text-etat-danger-texte">{error}</p>}

          <div className="flex justify-end">
            <Button size="sm" className="h-8 gap-1 text-ui" disabled={chosen.length === 0 || making} onClick={() => void go()}>
              {t('tunnel.next')} <Shortcut keys="⌘↵" />
            </Button>
          </div>
        </main>
      </div>
    </div>
  )
}
