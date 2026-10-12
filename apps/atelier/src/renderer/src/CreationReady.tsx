import { useState } from 'react'
import { cn } from 'cn'
import type { CreationMode, Decision } from '../../shared/creation'
import { t, type MessageKey } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { StateLabel } from '@/components/design/state'
import { submitOnCmdEnter } from '@/components/design/dialog'
import { Shortcut } from '@/components/design/misc'
import { Prose } from '@/components/design/prose'

/**
 * A part of the sheet the session proposes, with what the project's sheet
 * says today when it differs. Bare, in a review block: the block carries its
 * name and « Vu »; a click on the text corrects it.
 */
export function SheetPartRow({
  name,
  current,
  proposal,
  mode,
  lit,
  bare = false,
}: {
  bare?: boolean
  name: string
  current: string
  proposal: Decision | null
  mode: CreationMode
  lit: boolean
}): React.JSX.Element {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const pending = proposal?.state === 'proposed'

  const save = (): void => {
    if (!proposal) return
    const v = draft.trim()
    if (!v || v === proposal.value) {
      setEditing(false)
      return
    }
    void window.atelier.creationEdit(proposal.key, v, mode).then((r) => {
      if (r.ok) {
        setEditing(false)
        setError('')
      } else setError(t(`creation.invalid.${r.reason}` as MessageKey))
    })
  }

  return (
    <div id={proposal ? `decision-${proposal.key}` : undefined} className={cn(!bare && 'px-3 py-2', 'transition-colors', lit && 'bg-accent/40')}>
      {!bare && <div className="flex items-center gap-2">
        <span className="text-ui font-medium">{name}</span>
        <span className="flex-1" />
        {proposal && (
          <StateLabel
            state={pending ? 'pending' : 'done'}
            label={pending ? t('import.sheet.proposed') : t('import.sheet.accepted')}
            muted
          />
        )}
      </div>}
      {current && (!proposal || pending) && (
        <div className="mt-1">
          <div className="text-micro text-muted-foreground">{t('import.sheet.current')}</div>
          <div className="whitespace-pre-wrap text-note text-muted-foreground">{current}</div>
        </div>
      )}
      {!proposal && !current && <div className="mt-0.5 text-note text-muted-foreground">{t('import.sheet.none')}</div>}
      {proposal &&
        (editing ? (
          <Textarea
            autoFocus
            rows={4}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              submitOnCmdEnter(save)(e)
              if (e.key === 'Escape') {
                e.stopPropagation()
                setEditing(false)
              }
            }}
            className="mt-1 text-ui"
          />
        ) : (
          <div className="mt-1">
            {current && pending && <div className="text-micro text-muted-foreground">{t('import.sheet.proposal')}</div>}
            <button
              type="button"
              title={t('creation.detail.edit')}
              onClick={() => {
                setDraft(proposal.value)
                setError('')
                setEditing(true)
              }}
              className={cn('-mx-1 block w-full rounded-[4px] px-1 text-left hover:bg-accent/60', bare ? 'text-lecture' : 'whitespace-pre-wrap text-ui')}
            >
              {bare ? <Prose text={proposal.value} /> : proposal.value}
            </button>
          </div>
        ))}
      {error && <div className="mt-0.5 text-note text-etat-danger-texte">{error}</div>}
      {proposal && !bare && (proposal.why || proposal.by === 'you') && (
        <div className="mt-0.5 text-note text-muted-foreground">{proposal.by === 'you' ? t('creation.detail.byYou') : proposal.why}</div>
      )}
      {proposal && (bare ? editing : pending || editing) && (
        <div className="mt-1.5 flex items-center gap-2">
          {editing ? (
            <>
              <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => setEditing(false)}>
                {t('creation.confirm.cancel')}
              </Button>
              <Button size="sm" className="h-7 gap-1.5 text-ui" onClick={save}>
                {t('import.sheet.acceptCorrected')} <Shortcut keys="⌘↵" />
              </Button>
            </>
          ) : (
            <>
              <Button
                variant="ghost"
                size="sm"
                className="h-7 text-ui"
                onClick={() => {
                  setDraft(proposal.value)
                  setEditing(true)
                }}
              >
                {t('import.sheet.correct')}
              </Button>
              <Button size="sm" variant="outline" className="h-7 text-ui" onClick={() => void window.atelier.creationAccept(proposal.key, mode)}>
                {t('import.sheet.accept')}
              </Button>
            </>
          )}
        </div>
      )}
    </div>
  )
}
