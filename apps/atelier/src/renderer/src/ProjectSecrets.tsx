import { useEffect, useState } from 'react'
import { KeyRound, Plus, Trash2 } from '@/components/design/icons'
import { PANE_ROW, RowIcon } from '@/components/bureau/pane'
import { cn } from 'cn'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { EmptyRow } from '@/components/design/settings'
import { RelativeTime } from '@/components/design/misc'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/checkbox'

type Secret = Awaited<ReturnType<typeof window.atelier.secrets.list>>[number]

/**
 * A project's secrets (« Les secrets d'un projet »): what Jarvis needs to work on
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
          <h3 className="text-heading font-semibold text-[var(--bureau-ink-strong)]">{t('projectSecrets.project')}</h3>
          <span className="flex-1" />
          <Button size="sm" onClick={() => setAdding({ scope: 'project', name: '', value: '' })}>
            <Plus />
            {t('projectSecrets.add')}
          </Button>
        </div>
        <div className="flex flex-col">
          {own.length === 0 && <EmptyRow>{t('projectSecrets.none')}</EmptyRow>}
          {own.map((s) => (
            <Row key={s.name} s={s} onRemove={() => void window.atelier.secrets.remove('project', project.path, s.name).then(read)} />
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-2">
        <div className="flex min-h-8 items-center gap-2">
          <h3 className="text-heading font-semibold text-[var(--bureau-ink-strong)]">{t('projectSecrets.studio')}</h3>
          <span className="flex-1" />
          <Button size="sm" variant="outline" onClick={() => setAdding({ scope: 'studio', name: '', value: '' })}>
            <Plus />
            {t('projectSecrets.addStudio')}
          </Button>
        </div>
        <div className="flex flex-col">
          {studio.length === 0 && <EmptyRow>{t('projectSecrets.noneStudio')}</EmptyRow>}
          {studio.map((s) => (
            <Row
              key={s.name}
              s={s}
              linkable
              onLink={(on) => void window.atelier.secrets.link(project.path, s.name, on).then(read)}
              onRemove={() => void window.atelier.secrets.remove('studio', '', s.name).then(read)}
            />
          ))}
        </div>
      </section>

      {adding && (
        <Dialog open onOpenChange={(open) => !open && setAdding(null)}>
          <DialogContent showCloseButton={false} className="w-[440px] gap-0" aria-describedby={undefined}>
            <DialogTitle className="mb-4 flex items-center gap-2.5 text-heading font-semibold">
              <KeyRound className="size-5 text-[var(--bureau-ink-muted)]" aria-hidden />
              {adding.scope === 'studio' ? t('projectSecrets.addStudio') : t('projectSecrets.add')}
            </DialogTitle>
            <label className="mb-4 flex flex-col gap-1.5">
              <span className="text-body font-medium text-[var(--strong-foreground)]">{t('projectSecrets.nameLabel')}</span>
              <Input
                autoFocus
                value={adding.name}
                onChange={(e) => setAdding({ ...adding, name: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_') })}
                placeholder="TEST_PASSWORD"
                className="h-9 font-mono"
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="text-body font-medium text-[var(--strong-foreground)]">{t('projectSecrets.value')}</span>
              <Input
                type="password"
                value={adding.value}
                onChange={(e) => setAdding({ ...adding, value: e.target.value })}
                onKeyDown={(e) => e.key === 'Enter' && save()}
                className="h-9"
              />
            </label>
            {error && <p className="mt-3 text-small text-state-danger-text">{error}</p>}
            <p className="mt-3 text-small text-muted-foreground">{t('projectSecrets.never')}</p>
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

function Row({
  s,
  linkable,
  onLink,
  onRemove,
}: {
  s: Secret
  linkable?: boolean
  onLink?: (on: boolean) => void
  onRemove: () => void
}): React.JSX.Element {
  return (
    <div className={cn(PANE_ROW, 'group', linkable && !s.linked && 'opacity-60')}>
      <RowIcon icon={KeyRound} />
      <span className="font-mono text-body text-[var(--strong-foreground)]">{s.name}</span>
      <span className="font-mono text-small tracking-widest text-muted-foreground">••••••••</span>
      {s.leaked_at && (
        <span className="text-small text-state-danger-text" title={t('projectSecrets.leakedWhy')}>
          {t('projectSecrets.leaked')}
        </span>
      )}
      <span className="flex-1" />
      <RelativeTime date={s.updated_at} className="text-small text-muted-foreground" />
      {linkable && (
        <label className="flex items-center gap-1.5 text-small text-muted-foreground">
          <Checkbox checked={s.linked} onCheckedChange={(v) => onLink?.(v === true)} />
          {t('projectSecrets.linked')}
        </label>
      )}
      <Button variant="ghost" size="icon-md" onClick={onRemove} className="invisible text-muted-foreground group-hover:visible" aria-label={t('projectSecrets.remove')}>
        <Trash2 />
      </Button>
    </div>
  )
}
