import { useState } from 'react'
import { cn } from 'cn'
import { SHEET_FIELDS, type ProjectSheet } from '../../shared/demo'
import type { CreationMode, Decision } from '../../shared/creation'
import { readyCount, type ReadyLine, type ReadyState } from '../../shared/readiness'
import { t, type MessageKey } from '../../shared/i18n'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { StateIcon, StateLabel, type StateName } from '@/components/design/state'
import { submitOnCmdEnter } from '@/components/design/dialog'
import { Shortcut } from '@/components/design/misc'

/**
 * Two sections of the « Nouveau projet » screen shared by both departures
 * (ticket 17): « Prêt pour un premier ticket », the screen's last section, and
 * the sheet's detail, where each part the session proposes is accepted or
 * corrected.
 */

const READY_STATE: Record<ReadyState, StateName> = { done: 'done', todo: 'todo', optional: 'stopped' }

/** The entry under the tree: its count, and it opens the section. */
export function ReadyEntry({ lines, selected, onSelect }: { lines: ReadyLine[]; selected: boolean; onSelect: () => void }): React.JSX.Element {
  const { done, total } = readyCount(lines)
  return (
    <button
      type="button"
      onClick={onSelect}
      className={cn('mt-3 flex min-h-8 w-full items-center gap-1.5 rounded-md border-t px-2 pt-1 text-left', selected ? 'bg-accent' : 'hover:bg-accent/50')}
    >
      <StateIcon state={done === total ? 'done' : 'todo'} muted size={13} />
      <span className="min-w-0 flex-1 truncate text-note font-medium">{t('ready.title')}</span>
      <span className="font-mono text-micro text-muted-foreground">{t('ready.count', { done, total })}</span>
    </button>
  )
}

/** One line per prerequisite, its state and what remains. */
export function ReadyDetail({ lines }: { lines: ReadyLine[] }): React.JSX.Element {
  return (
    <section>
      <h2 className="mb-1 text-ui font-semibold">{t('ready.title')}</h2>
      <p className="mb-3 text-note text-muted-foreground">{t('ready.hint')}</p>
      <div className="divide-y overflow-hidden rounded-md border bg-card">
        {lines.map((l) => (
          <div key={l.id} className="flex min-h-8 items-start gap-3 px-3 py-1.5">
            <span className="flex shrink-0 pt-1">
              <StateIcon state={READY_STATE[l.state]} muted={l.state !== 'done'} size={13} />
            </span>
            <span className="w-40 shrink-0 pt-0.5 text-ui">{l.label}</span>
            <span className={cn('min-w-0 flex-1 pt-0.5 text-note text-muted-foreground', /^mcp|^github/.test(l.id) && 'font-mono')}>{l.detail}</span>
            <span className="shrink-0 pt-0.5">
              <StateLabel state={READY_STATE[l.state]} label={t(`ready.state.${l.state}`)} muted />
            </span>
          </div>
        ))}
      </div>
    </section>
  )
}

/**
 * The sheet: each part as the project's sheet says it (an imported project
 * may have one), and the session's proposal, to accept or correct. Accepted,
 * it enters the real sheet with its history; nothing changes without you.
 */
export function SheetDetail({
  decisions,
  sheet,
  mode,
  flash,
}: {
  decisions: Decision[]
  sheet: ProjectSheet | null
  mode: CreationMode
  flash: Set<string>
}): React.JSX.Element {
  return (
    <section>
      <h2 className="mb-1 text-ui font-semibold">{t('import.sheet.title')}</h2>
      <p className="mb-3 text-note text-muted-foreground">{mode === 'import' ? t('import.sheet.hintImport') : t('import.sheet.hintCreate')}</p>
      <div className="divide-y overflow-hidden rounded-md border bg-card">
        {SHEET_FIELDS.map((f) => (
          <SheetPartRow
            key={f.id}
            name={f.name}
            current={sheet?.[f.id]?.trim() ?? ''}
            proposal={decisions.find((x) => x.key === `sheet.${f.id}`) ?? null}
            mode={mode}
            lit={flash.has(`sheet.${f.id}`)}
          />
        ))}
      </div>
    </section>
  )
}

function SheetPartRow({
  name,
  current,
  proposal,
  mode,
  lit,
}: {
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
    <div id={proposal ? `decision-${proposal.key}` : undefined} className={cn('px-3 py-2 transition-colors', lit && 'bg-accent/40')}>
      <div className="flex items-center gap-2">
        <span className="text-ui font-medium">{name}</span>
        <span className="flex-1" />
        {proposal && (
          <StateLabel
            state={pending ? 'pending' : 'done'}
            label={pending ? t('import.sheet.proposed') : t('import.sheet.accepted')}
            muted
          />
        )}
      </div>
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
              className="-mx-1 block w-full whitespace-pre-wrap rounded-[4px] px-1 text-left text-ui hover:bg-accent/60"
            >
              {proposal.value}
            </button>
          </div>
        ))}
      {error && <div className="mt-0.5 text-note text-etat-danger-texte">{error}</div>}
      {proposal && (proposal.why || proposal.by === 'you') && (
        <div className="mt-0.5 text-note text-muted-foreground">{proposal.by === 'you' ? t('creation.detail.byYou') : proposal.why}</div>
      )}
      {proposal && (pending || editing) && (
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
