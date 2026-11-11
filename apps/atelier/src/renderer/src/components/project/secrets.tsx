import { useEffect, useState } from 'react'
import { CopySecret } from '@/components/ui/copy-secret'
import { KeyRound, Plus, Trash2 } from '@/components/ui/icons'
import { Row } from '@/components/ui/row'
import { cn } from 'cn'
import type { Project } from '../../../../shared/types'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { RelativeTime } from '@/components/ui/misc'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'
import { EmptyState } from '@/components/ui/empty-state'

type Secret = Awaited<ReturnType<typeof window.atelier.secrets.list>>[number]

/**
 * A project's secrets ('A project's secrets'): what Jarvis needs to work on
 * it (a tool's token, the test account's password), names only. A value goes in
 * (typed here, or pasted in a session's request) and never comes back to the
 * screen. The app's own variables stay in its `.env` files. The studio's secrets show too,
 * ticked when they reach this project.
 */
export default function ProjectSecrets({ project }: { project: Project }): React.JSX.Element {
  const [list, setList] = useState<Secret[]>([])
  const [adding, setAdding] = useState<{ scope: 'project' | 'studio'; name: string; value: string } | null>(null)
  const [error, setError] = useState('')

  const read = (): void => {
    void window.atelier.secrets.list(project.path).then(setList)
  }
  useEffect(read, [project.path])

  const save = (): void => {
    if (!adding) return
    void window.atelier.secrets.set(adding.scope, project.path, adding.name.trim().toUpperCase(), adding.value).then((r) => {
      if (!r.ok) return setError(t(`projectSecrets.error.${r.reason as 'name'}`))
      setAdding(null)
      setError('')
      read()
    })
  }
  const own = list.filter((s) => s.scope === 'project')
  const studio = list.filter((s) => s.scope === 'studio')

  return (
    <div className="flex flex-col gap-7">
      <section className="flex flex-col gap-2">
        <div className="flex min-h-8 items-center gap-2">
          <h3 className="heading-md text-strong">{t('projectSecrets.project')}</h3>
          <span className="flex-1" />
          <Button size="sm" onClick={() => setAdding({ scope: 'project', name: '', value: '' })}>
            <Plus />
            {t('projectSecrets.add')}
          </Button>
        </div>
        <div className="flex flex-col">
          {own.length === 0 && <EmptyState inline>{t('projectSecrets.none')}</EmptyState>}
          {own.map((s) => (
            <SecretRow key={s.name} s={s} onCopy={() => window.atelier.secrets.copy('project', project.path, s.name)} onRemove={() => void window.atelier.secrets.remove('project', project.path, s.name).then(read)} />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <div className="flex min-h-8 items-center gap-2">
          <h3 className="heading-md text-strong">{t('projectSecrets.studio')}</h3>
          <span className="flex-1" />
          <Button size="sm" variant="secondary" onClick={() => setAdding({ scope: 'studio', name: '', value: '' })}>
            <Plus />
            {t('projectSecrets.addStudio')}
          </Button>
        </div>
        <div className="flex flex-col">
          {studio.length === 0 && <EmptyState inline>{t('projectSecrets.noneStudio')}</EmptyState>}
          {studio.map((s) => (
            <SecretRow
              key={s.name}
              s={s}
              linkable
              onLink={(on) => void window.atelier.secrets.link(project.path, s.name, on).then(read)}
              onCopy={() => window.atelier.secrets.copy('studio', '', s.name)}
              onRemove={() => void window.atelier.secrets.remove('studio', '', s.name).then(read)}
            />
          ))}
        </div>
      </section>

      {adding && (
        <Dialog open onOpenChange={(open) => !open && setAdding(null)}>
          <DialogContent showCloseButton={false} className="w-dialog gap-0" aria-describedby={undefined}>
            <DialogTitle className="mb-4 flex items-center gap-2.5 heading-md">
              <KeyRound className="size-5 text-muted" aria-hidden />
              {adding.scope === 'studio' ? t('projectSecrets.addStudio') : t('projectSecrets.add')}
            </DialogTitle>
            <label className="mb-4 flex flex-col gap-1.5">
              <span className="text-sm font-medium text-default">{t('projectSecrets.nameLabel')}</span>
              <Input
                autoFocus
                value={adding.name}
                onChange={(e) => setAdding({ ...adding, name: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_') })}
                placeholder={t('projectSecrets.namePlaceholder')}
                className="h-9 font-mono"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-default">{t('projectSecrets.value')}</span>
              <Input
                type="password"
                value={adding.value}
                onChange={(e) => setAdding({ ...adding, value: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && save()}
                className="h-9"
              />
            </label>
            {error && <p className="mt-3 text-xs text-danger-text">{error}</p>}
            <p className="mt-3 text-xs text-muted">{t('projectSecrets.never')}</p>
            <div className="mt-5 flex justify-end gap-2">
              <Button size="sm" variant="ghost" onClick={() => setAdding(null)}>
                {t('common.cancel')}
              </Button>
              <Button size="sm" onClick={save}>
                {t('projectSecrets.save')}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  )
}

function SecretRow({
  s,
  linkable,
  onLink,
  onCopy,
  onRemove,
}: {
  s: Secret
  linkable?: boolean
  onLink?: (on: boolean) => void
  /** its value onto the clipboard, by the main process */
  onCopy: () => Promise<boolean>
  onRemove: () => void
}): React.JSX.Element {
  return (
    <Row variant="pane" as="div" icon={KeyRound} className={cn('group', linkable && !s.linked && 'opacity-60')}>
      <span className="font-mono text-sm text-default">{s.name}</span>
      <span className="font-mono text-xs tracking-widest text-muted">••••••••</span>
      {s.leaked_at && (
        <span className="text-xs text-danger-text" title={t('projectSecrets.leakedWhy')}>
          {t('projectSecrets.leaked')}
        </span>
      )}
      <span className="flex-1" />
      <RelativeTime date={s.updated_at} className="text-xs text-muted" />
      {linkable && s.everywhere && <span className="text-xs text-muted">{t('projectSecrets.everywhere')}</span>}
      {linkable && !s.everywhere && (
        <label className="flex items-center gap-1.5 text-xs text-muted">
          <Checkbox checked={s.linked} onCheckedChange={(v) => onLink?.(v === true)} />
          {t('projectSecrets.linked')}
        </label>
      )}
      <span className="invisible group-hover:visible">
        <CopySecret copy={onCopy} />
      </span>
      <Button variant="quiet" size="icon-md" onClick={onRemove} className="invisible group-hover:visible" aria-label={t('projectSecrets.remove')}>
        <Trash2 />
      </Button>
    </Row>
  )
}
