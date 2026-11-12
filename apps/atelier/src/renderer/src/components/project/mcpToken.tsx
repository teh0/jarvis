// The tokens a server reads, asked for once and kept in the project's secrets.
import { useEffect, useState } from 'react'
import { KeyRound, SquareArrowOutUpRight } from '@/components/ui/icons'
import { fieldOf } from '../../../../shared/mcp'
import { t } from '../../../../shared/i18n'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'

/**
 * The tokens a server reads, pasted once: each goes into the project's secrets under the name the
 * file reads, and never comes back to the screen (as in ProjectSecrets).
 */
export function TokenDialog({
  project,
  names,
  leaked,
  onDone,
}: {
  project: string
  names: string[]
  leaked: boolean
  onDone: () => void
}): React.JSX.Element {
  const [values, setValues] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  // What can be read in the repo (the Supabase project's ref) comes already filled in.
  useEffect(() => {
    for (const n of names) {
      const kind = fieldOf(n)?.detect
      // A Jarvis not restarted since the update has no detectMcp yet: the field stays empty.
      if (kind && typeof window.atelier.detectMcp === 'function')
        void window.atelier.detectMcp(project, kind).then((v) => v && setValues((x) => (x[n] ? x : { ...x, [n]: v })))
    }
  }, [names, project])
  const save = (): void => {
    const filled = names.filter((n) => (values[n] ?? '').trim() !== '')
    void Promise.all(filled.map((n) => window.atelier.secrets.set('project', project, n, values[n].trim()))).then((r) => {
      if (r.some((x) => !x.ok)) return setError(t('mcpSection.tokenFailed'))
      onDone()
    })
  }
  return (
    <Dialog open onOpenChange={(open) => !open && onDone()}>
      <DialogContent showCloseButton={false} className="w-dialog gap-0">
        <DialogTitle className="mb-1 flex items-center gap-2.5 heading-md">
          <KeyRound className="size-5 text-muted" aria-hidden />
          {t('mcpSection.tokenTitle')}
        </DialogTitle>
        <DialogDescription className="mb-4 text-sm text-muted">{t('mcpSection.tokenHelp')}</DialogDescription>
        {leaked && <p className="mb-3 text-xs text-danger-text">{t('mcpProposals.inHistory')}</p>}
        {names.map((n, i) => {
          const f = fieldOf(n)
          return (
          <label key={n} className="mb-4 flex flex-col gap-1.5">
            <span className="flex items-center gap-2 text-sm font-medium text-default">
              <span className="min-w-0 flex-1 truncate" title={n}>
                {f?.label ?? <span className="font-mono text-muted">{n}</span>}
              </span>
              {f?.link && (
                <Button
                  variant="link"
                  size="inline"
                  type="button"
                  onClick={() => window.open(f.link)}
                  className="flex items-center gap-1"
                >
                  {t('mcpSection.createIt')}
                  <SquareArrowOutUpRight className="size-3" />
                </Button>
              )}
            </span>
            <Input
              autoFocus={i === 0}
              type={f?.detect ? 'text' : 'password'}
              value={values[n] ?? ''}
              onChange={(e) => setValues((v) => ({ ...v, [n]: e.target.value }))}
              onKeyDown={(e) => e.key === 'Enter' && save()}
              className={cn(
                'h-9',
                f?.detect && 'font-mono',
              )}
            />
          </label>
          )
        })}
        {error && <p className="mt-1 text-xs text-danger-text">{error}</p>}
        <p className="mt-1 text-xs text-muted">{t('projectSecrets.never')}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={onDone}>
            {t('mcpSection.later')}
          </Button>
          <Button size="sm" onClick={save}>
            {t('projectSecrets.save')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
