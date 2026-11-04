// The settings' section 'Folders': the folders Jarvis looks in, and the worktrees.
import { useEffect, useState } from 'react'
import { Folder, Plus } from '@/components/ui/icons'
import { t } from '../../../../shared/i18n'
import PathChip from '@/components/settings/pathChip'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RowGroup, SettingsRow, SettingsSection } from '@/components/settings/section'
import { EmptyState } from '@/components/ui/empty-state'
import { WorktreeList } from '@/components/settings/worktreeList'

export function FoldersSection({ reloadProjects }: { reloadProjects: () => void }): React.JSX.Element {
  const [roots, setRoots] = useState<string[] | null>(null)
  const [adding, setAdding] = useState('')
  useEffect(() => {
    window.atelier.roots().then(setRoots)
  }, [])

  const persist = (l: string[]): void => {
    window.atelier.setRoots(l).then((r) => {
      setRoots(r)
      reloadProjects()
    })
  }

  return (
    <SettingsSection id="roots" icon={Folder} title={t('settings.folders.title')} lead={t('settings.folders.lead')}>
      <RowGroup>
        {(roots ?? []).map((r) => (
          <SettingsRow key={r} icon={Folder} label={<PathChip path={r} />}>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => persist((roots ?? []).filter((x) => x !== r))}
            >
              {t('settings.folders.remove')}
            </Button>
          </SettingsRow>
        ))}
        {roots && roots.length === 0 && <EmptyState inline>{t('settings.folders.none')}</EmptyState>}
        {!roots && <EmptyState inline>{t('settings.reading')}</EmptyState>}
        <form
          className="mt-3 flex items-center gap-3 px-3"
          onSubmit={(e) => {
            e.preventDefault()
            if (!adding.trim()) return
            persist([...(roots ?? []), adding.trim()])
            setAdding('')
          }}
        >
          <Input
            value={adding}
            onChange={(e) => setAdding(e.target.value)}
            placeholder={t('settings.folders.placeholder')}
            aria-label={t('settings.folders.toAdd')}
            className="h-9 min-w-0 flex-1 font-mono text-xs"
          />
          <Button type="submit" size="sm" disabled={!adding.trim()}>
            <Plus />
            {t('settings.add')}
          </Button>
        </form>
      </RowGroup>
    </SettingsSection>
  )
}

/**
 * Where worktrees go, and what a fresh worktree carries over. It's a machine
 * matter, not a product one: everyone keeps their code where they like.
 * `git worktree add` only lays down tracked files; `.env*` files are always
 * carried over, the rest is added here.
 */
export function WorktreesSection(): React.JSX.Element {
  const [value, setValue] = useState('')
  const [effective, setEffective] = useState('')
  const [dirty, setDirty] = useState(false)

  useEffect(() => {
    void window.atelier.worktreesRoot().then((r) => {
      setValue(r.value)
      setEffective(r.effective)
    })
  }, [])

  return (
    <SettingsSection id="worktrees" title={t('settings.worktrees.title')}>
      <RowGroup>
        <SettingsRow
          label={t('settings.worktrees.folder')}
          description={
            <>
              {t('settings.worktrees.used')} <span className="font-mono">{effective || '…'}{t('settings.worktrees.pathPattern')}</span>
            </>
          }
        />
        <form
          className="mt-3 flex items-center gap-3 px-3"
          onSubmit={(e) => {
            e.preventDefault()
            void window.atelier.setWorktreesRoot(value).then((r) => {
              setEffective(r)
              setDirty(false)
            })
          }}
        >
          <Input
            value={value}
            onChange={(e) => {
              setValue(e.target.value)
              setDirty(true)
            }}
            placeholder={t('settings.worktrees.placeholder')}
            aria-label={t('settings.worktrees.folder')}
            className="h-9 min-w-0 flex-1 font-mono text-xs"
          />
          <Button type="submit" size="sm" variant="secondary" disabled={!dirty}>
            {t('settings.save')}
          </Button>
        </form>
      </RowGroup>
      <WorktreeList />
    </SettingsSection>
  )
}
