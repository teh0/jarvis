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

  const [open, setOpen] = useState(false)
  return (
    <SettingsSection id="roots" icon={Folder} title={t('settings.folders.title')} lead={t('settings.folders.lead')}>
      <RowGroup>
        {(roots ?? []).map((r) => (
          <SettingsRow key={r} icon={Folder} label={<PathChip path={r} />} className="group/root">
            <Button variant="ghost" size="sm" className="opacity-0 group-hover/root:opacity-100 focus-visible:opacity-100" onClick={() => persist((roots ?? []).filter((x) => x !== r))}>
              {t('settings.folders.remove')}
            </Button>
          </SettingsRow>
        ))}
        {roots && roots.length === 0 && <EmptyState art="folder" small>{t('settings.folders.none')}</EmptyState>}
        {!roots && <EmptyState inline>{t('settings.reading')}</EmptyState>}
        {/* The field only when one is added: the folders are set once, the page is for reading them. */}
        {open ? (
          <form
            className="settings-open flex items-center gap-2 p-2"
            onSubmit={(e) => {
              e.preventDefault()
              if (!adding.trim()) return
              persist([...(roots ?? []), adding.trim()])
              setAdding('')
              setOpen(false)
            }}
          >
            <Input autoFocus value={adding} onChange={(e) => setAdding(e.target.value)} placeholder={t('settings.folders.placeholder')} aria-label={t('settings.folders.toAdd')} className="h-8 min-w-0 flex-1 font-mono text-xs" />
            <Button type="button" size="sm" variant="quiet" onClick={() => (setOpen(false), setAdding(''))}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" size="sm" disabled={!adding.trim()}>
              {t('settings.add')}
            </Button>
          </form>
        ) : (
          <SettingsRow icon={Plus} label={<span className="text-sm text-muted">{t('settings.folders.addFolder')}</span>}>
            <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>
              {t('settings.add')}
            </Button>
          </SettingsRow>
        )}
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

  const [editing, setEditing] = useState(false)
  return (
    <SettingsSection id="worktrees" title={t('settings.worktrees.title')}>
      <RowGroup>
        {editing ? (
          <form
            className="settings-open flex items-center gap-2 p-2"
            onSubmit={(e) => {
              e.preventDefault()
              void window.atelier.setWorktreesRoot(value).then((r) => {
                setEffective(r)
                setDirty(false)
                setEditing(false)
              })
            }}
          >
            <Input
              autoFocus
              value={value}
              onChange={(e) => {
                setValue(e.target.value)
                setDirty(true)
              }}
              placeholder={t('settings.worktrees.placeholder')}
              aria-label={t('settings.worktrees.folder')}
              className="h-8 min-w-0 flex-1 font-mono text-xs"
            />
            <Button type="button" size="sm" variant="quiet" onClick={() => setEditing(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" size="sm" disabled={!dirty}>
              {t('settings.save')}
            </Button>
          </form>
        ) : (
          <SettingsRow icon={Folder} label={t('settings.worktrees.location')} description={<span className="font-mono">{effective || '…'}{t('settings.worktrees.pathPattern')}</span>}>
            <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
              {t('settings.worktrees.edit')}
            </Button>
          </SettingsRow>
        )}
      </RowGroup>
      <WorktreeList />
    </SettingsSection>
  )
}
