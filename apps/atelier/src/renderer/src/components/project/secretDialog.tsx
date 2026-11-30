import { useState } from 'react'
import { CopySecret } from '@/components/ui/copy-secret'
import { Eye, EyeOff, KeyRound, Trash2 } from '@/components/ui/icons'
import { t } from '../../../../shared/i18n'
import { Button } from '@/components/ui/button'
import { RelativeTime } from '@/components/ui/misc'
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { SettingsRow } from '@/components/settings/section'

type Secret = Awaited<ReturnType<typeof window.atelier.secrets.list>>[number]
type Saved = { ok: boolean; reason: string }

/**
 * Adding a secret to Jarvis's vault, or replacing one's value: its name (fixed when it is a replacement), its value in
 * a masked field, where it goes said under them. The value goes to the main process, encrypted there; it never comes
 * back to the screen. The same window from a project's Secrets tab and from the Coffre of the settings.
 */
export function SecretDialog({
  title,
  name: fixed,
  where,
  onSave,
  onClose,
}: {
  title: string
  /** the secret replaced: its name is not typed again */
  name?: string
  /** where the value goes, one grey line (« Coffre de Jarvis · tous tes projets ») */
  where: string
  onSave: (name: string, value: string) => Promise<Saved>
  onClose: () => void
}): React.JSX.Element {
  const [name, setName] = useState(fixed ?? '')
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [shown, setShown] = useState(false)
  const save = (): void =>
    void onSave(name.trim().toUpperCase(), value).then((r) => (r.ok ? onClose() : setError(t(`projectSecrets.error.${r.reason as 'name'}`))))
  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent showCloseButton={false} className="w-dialog gap-0" aria-describedby={undefined}>
        <DialogTitle className="mb-4 flex items-center gap-2.5 heading-md">
          <KeyRound className="size-5 text-muted" aria-hidden />
          {title}
        </DialogTitle>
        {fixed === undefined && (
          <label className="mb-4 flex flex-col gap-1.5">
            <span className="text-sm font-medium text-default">{t('projectSecrets.nameLabel')}</span>
            <Input
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value.toUpperCase().replace(/[^A-Z0-9_]/g, '_'))}
              placeholder={t('projectSecrets.namePlaceholder')}
              className="h-9 font-mono"
            />
          </label>
        )}
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-default">{t('projectSecrets.value')}</span>
          <span className="relative flex">
            <Input
              autoFocus={fixed !== undefined}
              type={shown ? 'text' : 'password'}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && save()}
              className="h-9 pr-9"
            />
            <Button type="button" variant="quiet" size="icon-xs" className="absolute top-1.5 right-1.5 text-muted" title={t(shown ? 'secretRequest.hide' : 'secretRequest.show')} aria-label={t(shown ? 'secretRequest.hide' : 'secretRequest.show')} aria-pressed={shown} onClick={() => setShown((v) => !v)}>
              {shown ? <EyeOff /> : <Eye />}
            </Button>
          </span>
        </label>
        {error && <p className="mt-3 text-xs text-danger-text">{error}</p>}
        <p className="mt-3 text-xs text-muted">
          {where} · {t('projectSecrets.never')}
        </p>
        <div className="mt-5 flex justify-end gap-2">
          <Button size="sm" variant="ghost" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button size="sm" disabled={!value || !name.trim()} onClick={save}>
            {t('projectSecrets.save')}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/**
 * One secret of the vault, as a settings row (section.tsx): its name in mono, the mask, « à changer » when its value
 * was seen in a session; when it changed in grey under it. `controls` sits at the right: copy, replace, remove where
 * it is managed, a switch where it is only received.
 */
export function SecretRow({ s, dim, controls }: { s: Secret; dim?: boolean; controls: React.ReactNode }): React.JSX.Element {
  return (
    <SettingsRow
      icon={KeyRound}
      className={dim ? 'opacity-60' : undefined}
      label={
        <span className="flex min-w-0 items-center gap-2">
          <span className="truncate font-mono text-sm text-default">{s.name}</span>
          <span className="font-mono text-xs tracking-widest text-muted">••••••••</span>
          {s.leaked_at && (
            <span className="truncate text-xs font-normal text-danger-text" title={t('projectSecrets.leakedWhy')}>
              {t('projectSecrets.leaked')}
            </span>
          )}
        </span>
      }
      description={<RelativeTime date={s.updated_at} />}
    >
      {controls}
    </SettingsRow>
  )
}

/** Copy, replace, remove: what a secret's row offers where the secret is managed (its project, or the Coffre). */
export function SecretControls({ copy, onReplace, onRemove }: { copy: () => Promise<boolean>; onReplace: () => void; onRemove: () => void }): React.JSX.Element {
  const [confirming, setConfirming] = useState(false)
  if (confirming)
    return (
      <>
        <Button variant="ghost" size="sm" onClick={() => setConfirming(false)}>
          {t('common.cancel')}
        </Button>
        <Button variant="secondary" size="sm" className="text-danger-text" onClick={onRemove}>
          {t('projectSecrets.remove')}
        </Button>
      </>
    )
  return (
    <>
      <CopySecret copy={copy} />
      <Button variant="ghost" size="sm" onClick={onReplace}>
        {t('projectSecrets.replace')}
      </Button>
      <Button variant="quiet" size="icon-sm" onClick={() => setConfirming(true)} aria-label={t('projectSecrets.remove')} title={t('projectSecrets.remove')}>
        <Trash2 />
      </Button>
    </>
  )
}
