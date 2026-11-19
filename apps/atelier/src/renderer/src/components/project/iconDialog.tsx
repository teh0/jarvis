import { useEffect, useRef, useState } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import type { IconSettings, ProjectIcon } from '../../../../shared/projectIcon'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { FolderOpen, ImageIcon } from '@/components/ui/icons'
import { IconImage, ProjectSquare } from '@/components/project/projectSquare'
import { forgetProjectIcon } from '@/components/project/projectIcon'

/** A long path as the owner reads it: its first folder, …, the file and its folder (`ios/…/AppIcon.appiconset/Icon-1024.png`). */
export function shortPath(path: string): string {
  const parts = path.split('/')
  return path.length <= 44 || parts.length <= 3 ? path : `${parts[0]}/…/${parts.slice(-2).join('/')}`
}

/** Where an icon comes from, in a few words: « Image choisie », « Chemin : … », « Trouvée dans le dépôt : … ». */
export function iconOrigin(icon: ProjectIcon | null): string {
  if (!icon) return t('projectIcon.origin.none')
  if (icon.source === 'image') return t('projectIcon.origin.image')
  if (icon.source === 'path') return t('projectIcon.origin.path', { path: shortPath(icon.path) })
  if (icon.source === 'design') return t('projectIcon.origin.design', { path: shortPath(icon.path) })
  return t('projectIcon.origin.repo', { path: shortPath(icon.path) })
}

/** A small square holding an icon, as the project's own: for a preview. */
function Preview({ icon, size }: { icon: ProjectIcon | null; size: 'sm' | 'lg' }): React.JSX.Element {
  return (
    <span className={cn('project-square relative grid shrink-0 place-items-center overflow-hidden', size === 'lg' ? 'size-12' : 'size-8', !icon && 'border-dashed')} aria-hidden>
      {icon && <IconImage icon={icon} />}
    </span>
  )
}

type Checked = { ok: true; icon: ProjectIcon } | { ok: false; reason: string } | null

/**
 * A project's icon (langage.md, « Le projet »): the one shown and where it comes from; the image chosen in Jarvis (the
 * person's own); the path of the repo named in its jarvis.yaml (the team's), picked in the repo or typed, previewed as
 * it is typed; and what Jarvis finds by itself, which « Revenir à la recherche automatique » gives back.
 */
export function IconDialog({ project, name, onClose }: { project: string; name: string; onClose: () => void }): React.JSX.Element {
  const [s, setS] = useState<IconSettings | null>(null)
  const [draft, setDraft] = useState('')
  const [preview, setPreview] = useState<Checked>(null)
  const [error, setError] = useState('')
  const file = useRef<HTMLInputElement>(null)

  const changed = (next: IconSettings): void => {
    setS(next)
    setDraft(next.named)
    forgetProjectIcon(project)
  }
  useEffect(() => {
    void window.atelier.iconSettings(project).then((next) => (setS(next), setDraft(next.named)))
  }, [project])

  // The live preview: what the typed path would show, or why it can't.
  useEffect(() => {
    const path = draft.trim()
    if (!path) return setPreview(null)
    const timer = setTimeout(() => void window.atelier.previewIconPath(project, path).then(setPreview), 150)
    return () => clearTimeout(timer)
  }, [project, draft])

  const reload = (): void => void window.atelier.iconSettings(project).then(changed)
  const save = (): void =>
    void window.atelier.setIconPath(project, draft).then((r) => (changed(r.settings), setError(r.ok ? '' : r.reason)))
  const automatic = (): void =>
    void window.atelier.removeIconPath(project).then((r) => (changed(r.settings), setError(r.ok ? '' : r.reason)))
  const browse = (): void =>
    void window.atelier.pickIconFile(project).then((r) => r && (r.ok ? (setDraft(r.path), setError('')) : setError(r.reason)))
  const upload = async (f: File): Promise<void> => {
    const r = await window.atelier.setProjectIcon(project, new Uint8Array(await f.arrayBuffer()), f.type)
    setError(r.ok ? '' : r.reason)
    reload()
  }

  const draftIsNew = draft.trim() !== '' && draft.trim() !== s?.named
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="w-dialog gap-0" aria-describedby={undefined}>
        <DialogTitle className="mb-4 flex items-center gap-2.5 heading-md">
          <ImageIcon className="size-5 text-muted" aria-hidden />
          {t('projectIcon.title')}
        </DialogTitle>
        <div className="flex min-w-0 flex-col">
          {/* The icon shown everywhere, and where it comes from. */}
          <div className="flex items-center gap-3">
            <ProjectSquare project={project} name={name} size={48} />
            <div className="flex min-w-0 flex-col gap-1">
              <span className="truncate text-sm font-medium text-strong" title={s?.icon?.path || undefined}>
                {s ? iconOrigin(s.icon) : ' '}
              </span>
              <span className="text-xs text-muted">{t('projectIcon.order')}</span>
            </div>
          </div>

          <section className="mt-6 flex flex-col gap-2">
            <span className="text-sm font-medium text-default">{t('projectIcon.imageLabel')}</span>
            <span className="text-xs text-muted">{t('projectIcon.imageLead')}</span>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={() => file.current?.click()}>
                {t('projectIcon.chooseImage')}
              </Button>
              {s?.image && (
                <Button size="sm" variant="ghost" onClick={() => void window.atelier.removeProjectIcon(project).then(reload)}>
                  {t('projectIcon.removeImage')}
                </Button>
              )}
            </div>
            <input
              ref={file}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml,image/x-icon"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) void upload(f)
              }}
            />
          </section>

          <section className="mt-6 flex flex-col gap-2">
            <span className="text-sm font-medium text-default">{t('projectIcon.pathLabel')}</span>
            <span className="text-xs text-muted">{s && !s.writable ? t('projectIcon.noFoundation') : t('projectIcon.pathLead')}</span>
            <div className="flex items-center gap-2">
              <Preview icon={preview?.ok ? preview.icon : null} size="sm" />
              <Input
                value={draft}
                disabled={!s?.writable}
                onChange={(e) => (setDraft(e.target.value), setError(''))}
                onKeyDown={(e) => e.key === 'Enter' && preview?.ok && draftIsNew && save()}
                placeholder={t('projectIcon.pathPlaceholder')}
                aria-label={t('projectIcon.pathLabel')}
                className="h-9 flex-1 font-mono text-xs"
              />
              <Button size="sm" variant="secondary" disabled={!s?.writable} onClick={browse}>
                <FolderOpen />
                {t('projectIcon.browse')}
              </Button>
            </div>
            {(error || (preview && !preview.ok) || s?.namedError) && (
              <p className="text-xs text-danger-text">{error || (preview && !preview.ok ? preview.reason : s?.namedError)}</p>
            )}
            <div className="flex justify-end gap-2">
              {s?.named && (
                <Button size="sm" variant="ghost" onClick={automatic}>
                  {t('projectIcon.automatic')}
                </Button>
              )}
              <Button size="sm" disabled={!s?.writable || !preview?.ok || !draftIsNew} onClick={save}>
                {t('projectIcon.savePath')}
              </Button>
            </div>
          </section>

          <section className="mt-4 flex items-center gap-3 border-t border-subtle pt-4">
            <Preview icon={s?.found ?? null} size="sm" />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="text-xs font-medium text-default">{t('projectIcon.foundLabel')}</span>
              <span className="truncate font-mono text-xs text-muted" title={s?.found?.path}>
                {s?.found ? shortPath(s.found.path) : t('projectIcon.foundNone')}
              </span>
            </div>
          </section>

          <div className="mt-5 flex justify-end">
            <Button size="sm" variant="ghost" onClick={onClose}>
              {t('common.close')}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
