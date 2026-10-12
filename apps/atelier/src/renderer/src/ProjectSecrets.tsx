import { useEffect, useState } from 'react'
import { KeyRound, Plus, Trash2 } from 'lucide-react'
import { cn } from 'cn'
import type { Project } from '../../shared/types'
import { t } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { RowGroup, EmptyRow } from '@/components/design/settings'
import { RelativeTime } from '@/components/design/misc'

type Secret = Awaited<ReturnType<typeof window.atelier.secrets.list>>[number]

/**
 * A project's secrets (« Les secrets d'un projet »): the names, never the values.
 * A value goes in (typed here, imported from a `.env`, or pasted in a session's
 * request) and never comes back to the screen. The studio's secrets show too,
 * ticked when they reach this project.
 */
export default function ProjectSecrets({ project }: { project: Project }): React.JSX.Element {
  const [list, setList] = useState<Secret[]>([])
  const [envNames, setEnvNames] = useState<{ name: string; file: string }[]>([])
  const [adding, setAdding] = useState<{ scope: 'project' | 'studio'; name: string; value: string } | null>(null)
  const [error, setError] = useState('')

  const read = (): void => {
    void window.atelier.secrets.list(project.path).then(setList)
    void window.atelier.secrets.envNames(project.path).then(setEnvNames)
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
  const toImport = envNames.filter((e) => !own.some((s) => s.name === e.name))

  return (
    <div className="flex flex-col gap-6">
      <p className="max-w-[72ch] text-ui text-muted-foreground">{t('projectSecrets.intro')}</p>

      <section className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <h3 className="text-ui font-medium">{t('projectSecrets.project')}</h3>
          <span className="flex-1" />
          <Button size="sm" variant="outline" className="h-7 gap-1.5" onClick={() => setAdding({ scope: 'project', name: '', value: '' })}>
            <Plus className="size-3.5" />
            {t('projectSecrets.add')}
          </Button>
        </div>
        <RowGroup>
          {own.length === 0 && <EmptyRow>{t('projectSecrets.none')}</EmptyRow>}
          {own.map((s) => (
            <Row key={s.name} s={s} onRemove={() => void window.atelier.secrets.remove('project', project.path, s.name).then(read)} />
          ))}
        </RowGroup>
      </section>

      {toImport.length > 0 && (
        <section className="flex flex-col gap-1.5">
          <h3 className="text-ui font-medium">{t('projectSecrets.fromEnv')}</h3>
          <RowGroup>
            {toImport.map((e) => (
              <div key={e.name} className="flex h-9 items-center gap-3 px-3">
                <span className="font-mono text-note">{e.name}</span>
                <span className="font-mono text-note text-muted-foreground">{e.file}</span>
                <span className="flex-1" />
                <Button size="sm" variant="ghost" className="h-7" onClick={() => void window.atelier.secrets.importEnv(project.path, e.name).then(read)}>
                  {t('projectSecrets.import')}
                </Button>
              </div>
            ))}
          </RowGroup>
        </section>
      )}

      <section className="flex flex-col gap-1.5">
        <div className="flex items-center gap-2">
          <h3 className="text-ui font-medium">{t('projectSecrets.studio')}</h3>
          <span className="flex-1" />
          <Button size="sm" variant="ghost" className="h-7 gap-1.5" onClick={() => setAdding({ scope: 'studio', name: '', value: '' })}>
            <Plus className="size-3.5" />
            {t('projectSecrets.addStudio')}
          </Button>
        </div>
        <RowGroup>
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
        </RowGroup>
      </section>

      {adding && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/40" onClick={() => setAdding(null)}>
          <div className="w-[420px] rounded-lg border bg-surface-elevee p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
            <p className="mb-3 text-ui font-medium">
              {adding.scope === 'studio' ? t('projectSecrets.addStudio') : t('projectSecrets.add')}
            </p>
            <input
              autoFocus
              value={adding.name}
              onChange={(e) => setAdding({ ...adding, name: e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_') })}
              placeholder="TEST_PASSWORD"
              className="mb-2 h-8 w-full rounded-md border bg-surface-panneau px-2.5 font-mono text-ui outline-none focus:border-foreground/40"
            />
            <input
              type="password"
              value={adding.value}
              onChange={(e) => setAdding({ ...adding, value: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && save()}
              placeholder={t('projectSecrets.value')}
              className="h-8 w-full rounded-md border bg-surface-panneau px-2.5 text-ui outline-none focus:border-foreground/40"
            />
            {error && <p className="mt-2 text-note text-etat-danger-texte">{error}</p>}
            <p className="mt-2 text-note text-muted-foreground">{t('projectSecrets.never')}</p>
            <div className="mt-3 flex justify-end gap-2">
              <Button size="sm" variant="ghost" className="h-7" onClick={() => setAdding(null)}>
                {t('common.cancel')}
              </Button>
              <Button size="sm" className="h-7" onClick={save}>
                {t('projectSecrets.save')}
              </Button>
            </div>
          </div>
        </div>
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
    <div className={cn('group flex h-9 items-center gap-3 px-3', linkable && !s.linked && 'opacity-60')}>
      <KeyRound className="size-3.5 text-trait" />
      <span className="font-mono text-note">{s.name}</span>
      <span className="font-mono text-note tracking-widest text-muted-foreground">••••••••</span>
      {s.leaked_at && (
        <span className="text-note text-etat-danger-texte" title={t('projectSecrets.leakedWhy')}>
          {t('projectSecrets.leaked')}
        </span>
      )}
      <span className="flex-1" />
      <RelativeTime date={s.updated_at} className="text-note text-muted-foreground" />
      {linkable && (
        <label className="flex items-center gap-1.5 text-note text-muted-foreground">
          <input type="checkbox" checked={s.linked} onChange={(e) => onLink?.(e.target.checked)} />
          {t('projectSecrets.linked')}
        </label>
      )}
      <button onClick={onRemove} className="invisible text-muted-foreground hover:text-foreground group-hover:visible" aria-label={t('projectSecrets.remove')}>
        <Trash2 className="size-3.5" />
      </button>
    </div>
  )
}
