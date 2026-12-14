import { useRef, useState } from 'react'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Bookmark, BookmarkFilled, Pencil, Trash2 } from '@/components/ui/icons'
import { Input } from '@/components/ui/input'
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuTrigger } from '@/components/ui/context-menu'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { setFavorite, useFavorites } from '@/lib/favorites'

type Risk = { folder: string; uncommitted: number; localCommits: number }

/**
 * A mission's or a discussion's right click, on its row in the column (Theo, 2026-11-02: « clic droit sur une mission ne
 * propose rien… il faudrait pouvoir supprimer une mission avec le worktree »): « Supprimer… », confirmed in a dialog
 * that says what goes — a mission's folder, its tickets not shipped, the conversation out of the list — and what stays:
 * its branch and commits, its transcript. Changes never committed in the folder are said, and lost only once ticked.
 * A discussion also « Renommer… » (2026-11-12, « plusieurs conversations portent le même nom »): the name it shows.
 * Either « Ajouter aux favoris » (2026-12-09), kept in the sidebar's « Favoris », or « Retirer des favoris ».
 */
export function ChannelMenu({ project, session, kind, name, onDeleted, children }: { project: string; session: string; kind: 'mission' | 'discussion'; name: string; onDeleted: () => void; children: React.ReactNode }): React.JSX.Element {
  const [asking, setAsking] = useState(false)
  const [risk, setRisk] = useState<Risk | null>(null)
  const [lose, setLose] = useState(false)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState('')
  const [renaming, setRenaming] = useState(false)
  const favorite = useFavorites().includes(session)
  const ask = (): void => {
    setAsking(true)
    setLose(false)
    setFailed('')
    setRisk(null)
    if (kind === 'mission') void window.atelier.channel.risk(project, session).then(setRisk)
  }
  const unsaved = (risk?.uncommitted ?? 0) > 0
  const remove = (): void => {
    setBusy(true)
    void window.atelier.channel.delete(project, session, lose).then((r) => {
      setBusy(false)
      if (!r.ok) return setFailed(r.reason)
      setAsking(false)
      onDeleted()
    })
  }
  const words =
    kind === 'mission'
      ? { delete: t('channelMenu.mission.delete'), title: t('channelMenu.mission.title', { name }), body: t('channelMenu.mission.body'), confirm: t('channelMenu.mission.confirm') }
      : { delete: t('channelMenu.discussion.delete'), title: t('channelMenu.discussion.title', { name }), body: t('channelMenu.discussion.body'), confirm: t('channelMenu.discussion.confirm') }
  return (
    <>
      <ContextMenu>
        {/* A block of its own around the row: the row's component keeps its own props, the right click lands here. */}
        <ContextMenuTrigger asChild>
          <div>{children}</div>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onSelect={() => setFavorite(session, !favorite)}>
            {favorite ? <BookmarkFilled /> : <Bookmark />}
            {t(favorite ? 'channelMenu.unfavorite' : 'channelMenu.favorite')}
          </ContextMenuItem>
          {kind === 'discussion' && (
            <ContextMenuItem onSelect={() => setRenaming(true)}>
              <Pencil />
              {t('channelMenu.rename.action')}
            </ContextMenuItem>
          )}
          <ContextMenuItem variant="destructive" onSelect={ask}>
            <Trash2 />
            {words.delete}
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>
      {renaming && <RenameDialog project={project} session={session} name={name} onClose={() => setRenaming(false)} />}
      <Dialog open={asking} onOpenChange={(o) => !busy && setAsking(o)}>
        <DialogContent heading={words.delete} className="w-dialog" bodyClassName="gap-3">
          <div className="flex min-w-0 flex-col gap-1.5">
            <DialogTitle className="text-sm font-medium text-default">{words.title}</DialogTitle>
            <DialogDescription className="text-xs leading-snug text-muted">{words.body}</DialogDescription>
          </div>
          {kind === 'mission' && risk?.folder && (
            <p className="text-xs leading-snug text-muted">
              {t('channelMenu.mission.folder')} <code className="font-mono text-default">{risk.folder.replace(/^\/Users\/[^/]+/, '~')}</code>
              {risk.localCommits > 0 && <> · {t('channelMenu.mission.localCommits', { count: risk.localCommits })}</>}
            </p>
          )}
          {unsaved && (
            <label className="flex items-start gap-2 rounded-control bg-danger/10 px-3 py-2 text-xs leading-snug text-danger-text">
              <input type="checkbox" className="mt-0.5 accent-danger" checked={lose} onChange={(e) => setLose(e.target.checked)} />
              {t('channelMenu.mission.unsaved', { count: risk?.uncommitted ?? 0 })}
            </label>
          )}
          {failed && <p className="text-xs text-danger-text">{t('channelMenu.failed', { reason: failed })}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button variant="secondary" size="xs" autoFocus disabled={busy} onClick={() => setAsking(false)}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" size="xs" disabled={busy || (kind === 'mission' && risk === null) || (unsaved && !lose)} onClick={remove}>
              {words.confirm}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}

/** A discussion's new name, typed where its old one stood, checked by Jarvis as its session's own (main: channel:rename). */
export function RenameDialog({ project, session, name, onClose }: { project: string; session: string; name: string; onClose: () => void }): React.JSX.Element {
  const [value, setValue] = useState(name)
  const field = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState('')
  const save = (e: React.FormEvent): void => {
    e.preventDefault()
    if (value.trim() === name) return onClose()
    setBusy(true)
    void window.atelier.channel.rename(project, session, value).then((r) => {
      setBusy(false)
      if (!r.ok) return setFailed(r.reason)
      onClose()
    })
  }
  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent
        heading={t('channelMenu.rename.heading')}
        className="w-dialog"
        bodyClassName="gap-3"
        // The name selected, ready to be typed over.
        onOpenAutoFocus={(e) => (e.preventDefault(), field.current?.select())}
      >
        <form onSubmit={save} className="flex flex-col gap-3">
          <DialogTitle className="text-sm font-medium text-default">{t('channelMenu.rename.label')}</DialogTitle>
          <DialogDescription className="sr-only">{name}</DialogDescription>
          <Input
            ref={field}
            value={value}
            maxLength={60}
            aria-invalid={!!failed}
            onChange={(e) => {
              setValue(e.target.value)
              setFailed('')
            }}
          />
          {failed && <p className="text-xs text-danger-text">{failed}</p>}
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" size="xs" disabled={busy} onClick={onClose}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" size="xs" disabled={busy || !value.trim()}>
              {t('channelMenu.rename.confirm')}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
