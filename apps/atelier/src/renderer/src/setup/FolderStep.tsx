import { useEffect, useMemo, useState } from 'react'
import { Check, FolderOpen, GitBranch } from 'lucide-react'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RowGroup, EmptyRow } from '@/components/design/settings'
import type { Candidate, PickedFolder } from '../../../shared/types'
import { t } from '../../../shared/i18n'

/** The folder the project will be: a repo found on the disk, or one picked in the Finder. */
export type Folder = PickedFolder & { branch?: string }

const home = (path: string): string => path.replace(/^\/Users\/[^/]+/, '~')

/**
 * « Le dossier »: the git repos found under the watched folders, searchable,
 * and « Choisir dans le Finder… » for anything else on the disk. A folder
 * without git says so in one line and offers to initialize it.
 */
export default function FolderStep({
  picked,
  onPick,
}: {
  picked: Folder | null
  onPick: (f: Folder) => void
}): React.JSX.Element {
  const [candidates, setCandidates] = useState<Candidate[] | null>(null)
  // The folder picked in the Finder, shown first: it is rarely in the list.
  const [fromFinder, setFromFinder] = useState<Folder | null>(picked && !picked.branch ? picked : null)
  const [q, setQ] = useState('')
  const [initializing, setInitializing] = useState(false)

  useEffect(() => {
    void window.atelier.candidates().then(setCandidates)
  }, [])

  const shown = useMemo(
    () => (candidates ?? []).filter((c) => `${c.slug} ${c.path}`.toLowerCase().includes(q.trim().toLowerCase())),
    [candidates, q],
  )

  const pickInFinder = async (): Promise<void> => {
    const f = await window.atelier.setup.pickFolder()
    if (!f) return
    const known = candidates?.find((c) => c.path === f.path)
    const folder: Folder = known ? { ...f, branch: known.branch } : f
    setFromFinder(known ? null : folder)
    onPick(folder)
  }

  const initGit = async (f: Folder): Promise<void> => {
    setInitializing(true)
    try {
      const done = await window.atelier.setup.initGit(f.path)
      setFromFinder(done)
      onPick(done)
    } finally {
      setInitializing(false)
    }
  }

  const row = (f: Folder, title: string): React.JSX.Element => (
    <button
      key={f.path}
      type="button"
      onClick={() => onPick(f)}
      className={cn('flex h-11 w-full items-center gap-3 px-3 text-left', picked?.path === f.path ? 'bg-accent' : 'hover:bg-accent/50')}
    >
      <Check className={cn('size-3.5', picked?.path === f.path ? 'opacity-100' : 'opacity-0')} />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-mono text-note text-foreground">{title}</span>
        <span className="block truncate font-mono text-note text-muted-foreground">{home(f.path)}</span>
      </span>
      {f.branch && (
        <span className="flex items-center gap-1 font-mono text-note text-muted-foreground">
          <GitBranch className="size-3" />
          <span className="max-w-[220px] truncate">{f.branch}</span>
        </span>
      )}
    </button>
  )

  return (
    <>
      <div className="mb-3 flex items-center gap-2">
        <Input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={candidates ? t('setup.folder.search', { total: candidates.length }) : t('setup.folder.readingDisk')}
          className="h-8 flex-1 text-ui"
        />
        <Button variant="outline" size="sm" className="h-8 gap-1.5 text-ui" onClick={() => void pickInFinder()}>
          <FolderOpen className="size-3.5" />
          {t('setup.folder.pickInFinder')}
        </Button>
      </div>

      {fromFinder && (
        <RowGroup className="mb-3">
          {row(fromFinder, fromFinder.name)}
          {!fromFinder.isRepo && (
            <EmptyRow
              action={
                <Button
                  variant="outline"
                  size="sm"
                  className="h-7 text-ui"
                  disabled={initializing}
                  onClick={() => void initGit(fromFinder)}
                >
                  {t('setup.folder.initGit')}
                </Button>
              }
            >
              {t('setup.folder.notGit')}
            </EmptyRow>
          )}
          {fromFinder.declared && <EmptyRow>{t('setup.folder.declared')}</EmptyRow>}
        </RowGroup>
      )}

      <RowGroup>
        {candidates === null && <EmptyRow>{t('setup.folder.readingDisk')}</EmptyRow>}
        {candidates !== null && shown.length === 0 && <EmptyRow>{t('setup.folder.noMatch')}</EmptyRow>}
        {shown.map((c) => row({ path: c.path, name: c.name, isRepo: true, declared: false, branch: c.branch }, c.slug))}
      </RowGroup>
    </>
  )
}
