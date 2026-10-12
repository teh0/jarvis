import { useEffect, useState } from 'react'
import { FolderInput, X } from 'lucide-react'
import { t } from '../../shared/i18n'
import { readyCount, type ReadyLine } from '../../shared/readiness'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Shortcut } from '@/components/design/misc'
import { submitOnCmdEnter } from '@/components/design/dialog'
import FolderStep, { type Folder } from './setup/FolderStep'

/**
 * The import's own pieces of the « Nouveau projet » screen (ticket 17): the
 * folder chosen first — the repos found on the disk and « Choisir dans le
 * Finder… », as in the old tunnel —, then « Ajouter le projet », which shows
 * exactly what would be written in the repo, and writes it only if you tick it.
 */

const drag = { WebkitAppRegion: 'drag' } as React.CSSProperties
const noDrag = { WebkitAppRegion: 'no-drag' } as React.CSSProperties

export function ImportFolderChoice({ onClose }: { onClose: () => void }): React.JSX.Element {
  const [folder, setFolder] = useState<Folder | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const ready = !!folder && folder.isRepo && !busy

  const go = (): void => {
    if (!ready || !folder) return
    setBusy(true)
    setError('')
    // The poll then finds the draft on its folder, and the screen opens on it.
    void window.atelier.importFolder(folder.path).then((r) => {
      setBusy(false)
      if (!r.ok) setError(r.reason)
    })
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !document.querySelector('[role="dialog"]')) {
        const el = e.target as HTMLElement | null
        if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && (el as HTMLInputElement).value) return
        onClose()
      } else if (e.key === 'Enter' && e.metaKey) {
        e.preventDefault()
        go()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-surface-travail text-foreground">
      <header className="flex h-11 shrink-0 items-center gap-3 border-b pl-24 pr-3" style={drag}>
        <FolderInput className="size-4 text-muted-foreground" />
        <h1 className="text-page font-semibold">{t('import.title')}</h1>
        <span className="text-note text-muted-foreground">{t('import.folder.step')}</span>
        <span className="flex-1" />
        <Button variant="ghost" size="sm" className="h-7 gap-1.5 text-ui" onClick={onClose} style={noDrag}>
          <X className="size-3.5" /> {t('creation.quit')} <Shortcut keys="Esc" />
        </Button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[760px] px-6 py-6">
          <p className="mb-4 text-ui text-muted-foreground">{t('import.folder.hint')}</p>
          <FolderStep picked={folder} onPick={setFolder} />
          {folder?.declared && <p className="mt-3 text-note text-muted-foreground">{t('import.folder.declared')}</p>}
          {error && <p className="mt-3 text-ui text-etat-danger-texte">{error}</p>}
        </div>
      </div>
      <footer className="flex h-13 shrink-0 items-center gap-2 border-t px-4">
        <span className="flex-1" />
        <Button size="sm" className="h-7 gap-1.5 text-ui" disabled={!ready} onClick={go}>
          {t('import.folder.read')} <Shortcut keys="⌘↵" />
        </Button>
      </footer>
    </div>
  )
}

/**
 * « Ajouter le projet » — the import's end: the project enters Jarvis; what
 * remains for a first ticket is said; the manifest and `.mcp.json` are shown
 * with their exact content, and written in the repo only if you tick it.
 */
export function AddProjectDialog({
  open,
  lines,
  onClose,
  onAdded,
}: {
  open: boolean
  lines: ReadyLine[]
  onClose: () => void
  onAdded: (project: string) => void
}): React.JSX.Element {
  const [writes, setWrites] = useState<{ file: string; exists: boolean; content: string }[] | null>(null)
  const [write, setWrite] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setWrites(null)
    setWrite(false)
    setError('')
    void window.atelier.importRepoWrites().then(setWrites)
  }, [open])

  const add = (): void => {
    if (busy) return
    setBusy(true)
    void window.atelier.importAddProject(write && (writes?.length ?? 0) > 0).then((r) => {
      setBusy(false)
      if (r.ok) onAdded(r.project)
      else setError(t('import.add.failed', { reason: r.reason }))
    })
  }
  const todo = lines.filter((l) => l.state === 'todo' && l.id !== 'project')
  const { done, total } = readyCount(lines)

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="gap-3 sm:max-w-[720px]" onKeyDown={submitOnCmdEnter(add, !busy)}>
        <DialogHeader>
          <DialogTitle>{t('import.add.title')}</DialogTitle>
          <DialogDescription className="text-ui">{t('import.add.detail')}</DialogDescription>
        </DialogHeader>

        <p className="text-note text-muted-foreground">
          {todo.length === 0 ? t('import.add.ready') : t('import.add.remaining', { done, total, items: todo.map((l) => l.label).join(', ') })}
        </p>

        {writes === null ? (
          <p className="text-note text-muted-foreground">{t('import.add.reading')}</p>
        ) : writes.length === 0 ? (
          <p className="text-note text-muted-foreground">{t('import.add.nothingToWrite')}</p>
        ) : (
          <div className="flex flex-col gap-2">
            <label className="flex items-center gap-2 text-ui">
              <Checkbox checked={write} onCheckedChange={(c) => setWrite(c === true)} />
              {t('import.add.writeInRepo')}
            </label>
            <p className="text-note text-muted-foreground">{write ? t('import.add.willWrite') : t('import.add.wontWrite')}</p>
            <div className="max-h-[42vh] overflow-y-auto rounded-md border">
              {writes.map((w) => (
                <div key={w.file} className="border-b last:border-b-0">
                  <div className="flex items-center gap-2 bg-muted/40 px-3 py-1">
                    <span className="font-mono text-note">{w.file}</span>
                    <span className="text-note text-muted-foreground">{w.exists ? t('import.add.changed') : t('import.add.created')}</span>
                  </div>
                  <pre className="whitespace-pre-wrap break-words px-3 py-2 font-mono text-note">{w.content}</pre>
                </div>
              ))}
            </div>
          </div>
        )}

        {error && <p className="text-note text-etat-danger-texte">{error}</p>}
        <DialogFooter>
          <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={onClose}>
            {t('creation.confirm.cancel')} <Shortcut keys="Esc" />
          </Button>
          <Button size="sm" className="h-7 gap-1.5 text-ui" disabled={busy} onClick={add}>
            {t('import.add.confirm')} <Shortcut keys="⌘↵" />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
