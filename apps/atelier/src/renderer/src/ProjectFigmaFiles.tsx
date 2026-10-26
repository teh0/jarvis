import { useEffect, useState } from 'react'
import { LogoFigma, Plus, SquareArrowOutUpRight, X } from '@/components/design/icons'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { RelativeTime } from '@/components/design/misc'
import { RowGroup, SettingsRow, EmptyRow } from '@/components/design/settings'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  accountOfLink, guessAccount, isFigmaLink, nameFromLink, targetsFrame, type FigmaAccount, type FigmaFile,
} from '../../shared/figma'
import { loadFigmaFiles, isFigmaAvailable, useFigmaAccounts } from './lib/figma'
import { t } from '../../shared/i18n'

/**
 * A project's Figma files (Réglages › Projet › Figma): one name and one link
 * per row, and the Figma account it depends on — its tab opens in that
 * account's connection, its sessions read it through that account's
 * Framelink. A ticket's Figma tab opens on the first one when the ticket has
 * no screen of its own, and the agent reads them along with the ticket.
 */
export default function ProjectFigmaFiles({
  project,
  onCount,
}: {
  project: string
  onCount?: (n: number) => void
}): React.JSX.Element {
  const [files, setFiles] = useState<FigmaFile[] | null>(null)
  const [name, setName] = useState('')
  const [link, setLink] = useState('')
  const [error, setError] = useState('')
  const accounts = useFigmaAccounts()
  // The account of the link being added: guessed when there's only one, chosen otherwise.
  const [account, setAccount] = useState<number | null>(null)
  const chosen = account ?? guessAccount(accounts)

  useEffect(() => {
    let alive = true
    void loadFigmaFiles(project).then((l) => {
      if (!alive) return
      setFiles(l)
      onCount?.(l.length)
    })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project])

  const showFiles = (l: FigmaFile[]): void => {
    setFiles(l)
    onCount?.(l.length)
  }

  const linkValid = isFigmaLink(link)
  const accountMissing = accounts.length > 1 && chosen === null
  const add = (): void => {
    if (!linkValid || accountMissing) return
    setError('')
    void window.atelier
      .addFigmaFile(project, name.trim() || nameFromLink(link), link.trim(), chosen)
      .then((l) => {
        showFiles(l)
        setName('')
        setLink('')
      })
      .catch((e: Error) => setError(e.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '')))
  }

  if (!isFigmaAvailable())
    return (
      <RowGroup>
        <EmptyRow>{t('projectFigmaFiles.restart')}</EmptyRow>
      </RowGroup>
    )

  return (
    <RowGroup>
      {(files ?? []).map((f) => (
        <SettingsRow
          key={f.id}
          icon={LogoFigma}
          label={f.name}
          description={
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate font-mono" title={f.link}>
                {f.link.replace(/^https:\/\/(www\.)?/, '')}
              </span>
              <span className="shrink-0">{targetsFrame(f.link) ? t('projectFigmaFiles.oneScreen') : t('projectFigmaFiles.wholeFile')}</span>
              <span className="shrink-0">
                {t('projectFigmaFiles.added')} <RelativeTime date={f.added_at} className="inline" />
              </span>
            </span>
          }
        >
          {accounts.length > 0 && (
            <AccountPicker
              accounts={accounts}
              value={accountOfLink(f.account, accounts)}
              label={t('projectFigmaFiles.accountOf', { name: f.name })}
              onPick={(a) =>
                void window.atelier
                  .setFigmaFileAccount(f.id, a)
                  .then(() => showFiles((files ?? []).map((x) => (x.id === f.id ? { ...x, account: a } : x))))
              }
            />
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-[var(--bureau-ink-muted)]"
            title={t('projectFigmaFiles.open')}
            aria-label={t('projectFigmaFiles.openNamed', { name: f.name })}
            onClick={() => window.open(f.link, '_blank')}
          >
            <SquareArrowOutUpRight />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-[var(--bureau-ink-muted)]"
            title={t('projectFigmaFiles.remove')}
            aria-label={t('projectFigmaFiles.removeNamed', { name: f.name })}
            onClick={() =>
              void window.atelier.removeFigmaFile(f.id).then(() => showFiles((files ?? []).filter((x) => x.id !== f.id)))
            }
          >
            <X />
          </Button>
        </SettingsRow>
      ))}
      {files && files.length === 0 && <EmptyRow>{t('projectFigmaFiles.none')}</EmptyRow>}
      {!files && <EmptyRow>{t('settings.reading')}</EmptyRow>}
      {/* The form, after the rows: 36 px fields, the link in mono, « Ajouter » the one filled button. */}
      <form
        className="mt-4 flex items-center gap-3 px-3"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={linkValid ? nameFromLink(link) : t('projectFigmaFiles.name')}
          aria-label={t('projectFigmaFiles.nameLabel')}
          className="h-9 w-48"
        />
        <Input
          value={link}
          onChange={(e) => {
            setLink(e.target.value)
            setError('')
          }}
          placeholder="https://www.figma.com/design/…"
          aria-label={t('projectFigmaFiles.link')}
          aria-invalid={(link.trim() !== '' && !linkValid) || undefined}
          className="h-9 min-w-0 flex-1 font-mono text-small"
        />
        {accounts.length > 0 && (
          <AccountPicker accounts={accounts} value={chosen} label={t('projectFigmaFiles.account')} onPick={setAccount} />
        )}
        <Button type="submit" disabled={!linkValid || accountMissing}>
          <Plus />
          {t('settings.add')}
        </Button>
      </form>
      {(error || (link.trim() !== '' && !linkValid)) && (
        <p className="mt-2 px-3 text-small text-state-danger-text">
          {error || t('projectFigmaFiles.badLink')}
        </p>
      )}
    </RowGroup>
  )
}

/** The Figma account of a link: a compact choice among the accounts. */
function AccountPicker({
  accounts,
  value,
  label,
  onPick,
}: {
  accounts: FigmaAccount[]
  value: number | null
  label: string
  onPick: (account: number) => void
}): React.JSX.Element {
  return (
    <Select value={value === null ? '' : String(value)} onValueChange={(v) => onPick(Number(v))}>
      <SelectTrigger
        size="sm"
        className="h-8 w-40 gap-1.5 px-2.5 py-0 text-body shadow-none data-[size=sm]:h-8 [&_svg]:size-3.5"
        aria-label={label}
        title={label}
      >
        <SelectValue placeholder={t('projectFigmaFiles.pickAccount')} />
      </SelectTrigger>
      <SelectContent>
        {accounts.map((a) => (
          <SelectItem key={a.id} value={String(a.id)} className="text-small">
            {a.name}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
