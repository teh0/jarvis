import { useState } from 'react'
import type { Decision } from '../../shared/creation'
import { t, type MessageKey } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { submitOnCmdEnter } from '@/components/design/dialog'
import { Shortcut } from '@/components/design/misc'
import { Prose } from '@/components/design/prose'

/**
 * A long text the session wrote (a part of the manifest), read as prose; a
 * click on the text corrects it. The point around it carries its name and
 * « Valider ».
 */
export function TextDecisionRow({ proposal }: { proposal: Decision | null }): React.JSX.Element {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')

  const save = (): void => {
    if (!proposal) return
    const v = draft.trim()
    if (!v || v === proposal.value) {
      setEditing(false)
      return
    }
    void window.atelier.creationEdit(proposal.key, v).then((r) => {
      if (r.ok) {
        setEditing(false)
        setError('')
      } else setError(t(`creation.invalid.${r.reason}` as MessageKey))
    })
  }

  return (
    <div id={proposal ? `decision-${proposal.key}` : undefined} className="transition-colors">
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
            <button
              type="button"
              title={t('creation.detail.edit')}
              onClick={() => {
                setDraft(proposal.value)
                setError('')
                setEditing(true)
              }}
              className="-mx-1 block w-full rounded-[4px] px-1 text-left text-lecture hover:bg-accent/60"
            >
              <Prose text={proposal.value} />
            </button>
          </div>
        ))}
      {error && <div className="mt-0.5 text-note text-etat-danger-texte">{error}</div>}
      {proposal && editing && (
        <div className="mt-1.5 flex items-center gap-2">
          <Button variant="ghost" size="sm" className="h-7 text-ui" onClick={() => setEditing(false)}>
            {t('creation.confirm.cancel')}
          </Button>
          <Button size="sm" className="h-7 gap-1.5 text-ui" onClick={save}>
            {t('creation.detail.acceptCorrected')} <Shortcut keys="⌘↵" />
          </Button>
        </div>
      )}
    </div>
  )
}
