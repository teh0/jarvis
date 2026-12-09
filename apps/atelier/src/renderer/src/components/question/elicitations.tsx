import { useMemo, useState, useSyncExternalStore } from 'react'
import { cn } from 'cn'
import { t } from '../../../../shared/i18n'
import type { ChatItem } from '../../../../shared/chat'
import { contentOf, partsOf, sqlEffects, type ElicitAction, type ElicitCall, type SqlEffect, type ElicitField, type ElicitValues, type Elicitation } from '../../../../shared/elicitation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Pressable } from '@/components/ui/pressable'
import { Switch } from '@/components/ui/switch'
import { CodeBlock } from '@/components/content/code'
import { QuestionFrame, Mark } from '@/components/question/frame'
import { ServerMark } from '@/components/project/serviceMark'
import { useSecretSessions } from '@/components/question/secretRequests'
import { Check, ChevronRight, ExternalLink, Minus } from '@/components/ui/icons'

/**
 * The MCP servers' requests the sessions wait on (shared/elicitation.ts), read once for every conversation that shows
 * them and again whenever main says they changed.
 */
const waiting = { list: [] as Elicitation[], hearers: new Set<() => void>(), off: null as (() => void) | null }
const read = (): void =>
  void window.atelier.chat.elicitations().then((list) => {
    waiting.list = list
    waiting.hearers.forEach((f) => f())
  })
function hear(f: () => void): () => void {
  waiting.hearers.add(f)
  if (!waiting.off && typeof window.atelier?.chat?.elicitations === 'function') {
    read()
    waiting.off = window.atelier.chat.onElicitations(read)
  }
  return () => {
    waiting.hearers.delete(f)
    if (waiting.hearers.size === 0) waiting.off?.(), (waiting.off = null)
  }
}
const useElicitations = (): Elicitation[] => useSyncExternalStore(hear, () => waiting.list)

/** The sessions waiting on the person for a secret or an MCP server's request: their tab waits on you (shell.tsx). */
export function useAskingSessions(): Set<string> {
  const secrets = useSecretSessions()
  const list = useElicitations()
  return useMemo(() => new Set([...secrets, ...list.map((e) => e.session)]), [secrets, list])
}

/**
 * The requests a conversation's session waits on, at the end of its stream (thread.tsx), as its secrets are: a card
 * each, answered here. `chatKey`: the conversation's own.
 */
export function ElicitationBlocks({ chatKey, className }: { chatKey: string; className?: string }): React.JSX.Element | null {
  const mine = useElicitations().filter((e) => e.key === chatKey)
  if (mine.length === 0) return null
  return (
    <div className={cn('flex flex-col gap-3', className)}>
      {mine.map((e) => (
        <ElicitationCard key={e.id} ask={e} onAnswer={(action, values) => window.atelier.chat.answerElicitation(e.id, action, values)} />
      ))}
    </div>
  )
}

/** What the server says: its words as they are, its code (a statement it asks to run) in mono. */
function ServerWords({ message }: { message: string }): React.JSX.Element {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {partsOf(message).map((p, i) =>
        p.kind === 'code' ? (
          <CodeBlock key={i} code={p.text} lang={p.lang} />
        ) : (
          <p key={i} className="text-sm leading-relaxed whitespace-pre-wrap text-default [overflow-wrap:anywhere]">
            {p.text}
          </p>
        ),
      )}
    </div>
  )
}

/** An effect said in words: what goes, from where, which rows. */
function effectLine(e: SqlEffect): string {
  switch (e.kind) {
    case 'dropTable':
    case 'truncate':
      return t(`elicitation.${e.kind}`, { target: e.target })
    case 'dropOther':
      return t('elicitation.dropOther', { what: t(`elicitation.objects.${e.what}`), target: e.target })
    case 'dropColumn':
      return t('elicitation.dropColumn', { column: e.column, target: e.target })
    case 'delete':
    case 'update':
      return e.where ? t(`elicitation.${e.kind}Where`, { target: e.target, where: e.where }) : t(`elicitation.${e.kind}All`, { target: e.target })
  }
}

/**
 * The statement a request asks to run (Theo, 2026-12-09: « je ne sais pas ce que ça va faire »): first what it deletes
 * or changes, in words — the table, which rows —, then the statement itself, to read.
 */
function CallShown({ call }: { call: ElicitCall }): React.JSX.Element {
  const effects = sqlEffects(call.code)
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="text-xs font-medium text-muted">{t('elicitation.effects')}</span>
        {effects.length > 0 ? (
          <ul className="flex min-w-0 list-disc flex-col gap-1 pl-5 marker:text-muted">
            {effects.map((e, i) => (
              <li key={i} className="text-sm text-default [overflow-wrap:anywhere]">
                {effectLine(e)}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-subtle">{t('elicitation.noEffect')}</p>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-1.5">
        <span className="text-xs font-medium text-muted">{t('elicitation.statement')}</span>
        <div className="max-h-72 min-w-0 overflow-auto">
          <CodeBlock code={call.code} lang={call.lang} />
        </div>
      </div>
    </div>
  )
}

/** A form's values as they start: each field's default, a switch off. */
const startOf = (fields: ElicitField[]): ElicitValues =>
  Object.fromEntries(fields.map((f) => [f.name, f.kind === 'boolean' ? f.default === true : f.default === undefined ? '' : String(f.default)]))

/** One field of a request's form: a line to type in, a switch, choices. */
function ElicitFieldRow({ field: f, value, invalid, onChange }: { field: ElicitField; value: ElicitValues[string]; invalid: boolean; onChange: (v: string | boolean) => void }): React.JSX.Element {
  const id = `elicit-${f.name}`
  const label = (
    <span className="flex min-w-0 items-baseline gap-2">
      <label htmlFor={id} className="text-xs font-medium text-default">
        {f.label}
      </label>
      {f.required && <span className="text-xs text-muted">{t('elicitation.required')}</span>}
    </span>
  )
  const about = f.description && <span className="text-xs leading-snug text-subtle">{f.description}</span>
  if (f.kind === 'boolean')
    return (
      <div className="flex min-w-0 items-center gap-3">
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          {label}
          {about}
        </span>
        <Switch id={id} aria-label={f.label} checked={value === true} onCheckedChange={(on) => onChange(on)} />
      </div>
    )
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      {label}
      {about}
      {f.kind === 'choice' ? (
        <div role="radiogroup" aria-labelledby={id} className="flex flex-wrap gap-1.5">
          {(f.choices ?? []).map((c) => (
            <Pressable
              key={c.value}
              role="radio"
              aria-checked={value === c.value}
              onClick={() => onChange(c.value)}
              className={cn(
                'flex h-8 items-center gap-2 rounded-control border px-2.5 text-sm text-default transition-colors duration-120 hover:bg-hover',
                value === c.value ? 'border-strong' : invalid ? 'border-danger' : 'border-subtle',
              )}
            >
              <Mark on={value === c.value} />
              {c.label}
            </Pressable>
          ))}
        </div>
      ) : (
        <Input
          id={id}
          aria-invalid={invalid || undefined}
          inputMode={f.kind === 'text' ? undefined : 'decimal'}
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
          className={cn('h-9', f.kind !== 'text' && 'font-mono')}
        />
      )}
    </div>
  )
}

/**
 * One request (Theo, 2026-11-23, Supabase's « Migration was declined » that nobody saw): who asks, with its mark — its
 * logo, else its site's icon —, what it is about, what it says, its SQL readable; « Refuser » and « Confirmer ». A form
 * has its fields; a page to open has « Ouvrir » (the person's browser) then « C'est fait »; a form too complex to draw
 * here is said, and only refused. The session gets the answer; the card leaves, and folds in the thread
 * (`AnsweredElicitation`).
 */
export function ElicitationCard({
  ask: a,
  onAnswer,
}: {
  ask: Elicitation
  /** what was answered; false when main refused it (a field missing, or the request gone) */
  onAnswer: (action: ElicitAction, values: ElicitValues) => Promise<boolean> | void
}): React.JSX.Element {
  const fields = a.fields
  const [values, setValues] = useState<ElicitValues>(() => startOf(fields ?? []))
  const [missing, setMissing] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const answer = (action: ElicitAction): void => {
    const out = action === 'accept' && fields?.length ? contentOf(fields, values) : null
    if (out && 'missing' in out) return setMissing(out.missing)
    setMissing([])
    setBusy(true)
    void Promise.resolve(onAnswer(action, action === 'accept' ? values : {})).then((ok) => {
      setBusy(false)
      if (ok === false && fields?.length) setMissing(fields.filter((f) => f.required).map((f) => f.name))
    })
  }
  return (
    <QuestionFrame waiting>
      <div className="flex min-w-0 items-start gap-3">
        <ServerMark server={a.server} site={a.site} />
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="heading-md text-default">{t('elicitation.head', { server: a.label })}</span>
          {a.title && <span className="text-sm font-medium text-default">{a.title}</span>}
          {a.description && <span className="text-sm text-subtle">{a.description}</span>}
        </div>
      </div>
      {a.message && <ServerWords message={a.message} />}
      {a.call && <CallShown call={a.call} />}
      {a.mode === 'url' && a.url && (
        <div className="flex min-w-0 flex-col gap-1.5">
          <span className="truncate font-mono text-xs text-default" title={a.url}>
            {a.url}
          </span>
          <span className="text-xs text-subtle">{t('elicitation.link')}</span>
        </div>
      )}
      {fields && fields.length > 0 && (
        <div className="flex min-w-0 flex-col gap-3">
          {fields.map((f) => (
            <ElicitFieldRow key={f.name} field={f} value={values[f.name]} invalid={missing.includes(f.name)} onChange={(v) => setValues((was) => ({ ...was, [f.name]: v }))} />
          ))}
        </div>
      )}
      {fields === null && <p className="text-sm text-subtle">{t('elicitation.tooComplex')}</p>}
      {missing.length > 0 && <p className="text-xs text-danger-text">{t('elicitation.missing')}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-xs text-muted">{t('elicitation.waits')}</span>
        <Button variant="ghost" size="sm" className="text-subtle" disabled={busy} onClick={() => answer('decline')}>
          {t('elicitation.refuse')}
        </Button>
        {a.mode === 'url' ? (
          <>
            <Button variant="secondary" size="sm" disabled={busy || !a.url} onClick={() => window.open(a.url, '_blank')}>
              <ExternalLink />
              {t('elicitation.open')}
            </Button>
            <Button size="sm" disabled={busy} onClick={() => answer('accept')}>
              {t('elicitation.done')}
            </Button>
          </>
        ) : (
          fields !== null && (
            <Button size="sm" className="min-w-24" disabled={busy} onClick={() => answer('accept')}>
              {t('elicitation.confirm')}
            </Button>
          )
        )}
      </div>
    </QuestionFrame>
  )
}

/** A value sent, said: a switch in words. */
const sayValue = (v: unknown): string => (v === true ? t('elicitation.yes') : v === false ? t('elicitation.no') : String(v))

/**
 * A request once answered, in the thread after the call that made it, as a question answered folds (answered.tsx): a
 * check or a dash, what you answered to whom, about what, the values sent; a click unfolds what the server said.
 */
export function AnsweredElicitation({ item }: { item: Extract<ChatItem, { kind: 'elicited' }> }): React.JSX.Element {
  const [open, setOpen] = useState(false)
  const yes = item.action === 'accept'
  // No title given: what the server said, its first words.
  const about = item.title || (partsOf(item.message).find((p) => p.kind === 'text')?.text.split('\n')[0] ?? '')
  return (
    <section data-elicited className="flex w-full max-w-thread min-w-0 flex-col gap-1.5">
      <Pressable onClick={() => setOpen((o) => !o)} className="group/asked -mx-2 flex min-w-0 items-start gap-2.5 rounded-control px-2 py-1.5 text-left transition-colors duration-120 hover:bg-hover">
        <span className={cn('mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full', yes ? 'bg-success/18 text-success-text' : 'bg-hover text-muted')}>
          {yes ? <Check className="size-3" /> : <Minus className="size-3" />}
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="shrink-0 text-sm text-default">{t(yes ? 'elicitation.accepted' : 'elicitation.declined', { server: item.label })}</span>
            {about && <span className="min-w-0 truncate text-xs text-muted">{about}</span>}
          </span>
          {item.answers.map((x, i) => (
            <span key={i} className="flex min-w-0 items-baseline gap-2">
              <span className="shrink-0 text-xs text-muted">{x.label}</span>
              <span className="min-w-0 truncate text-sm text-default">{sayValue(x.value)}</span>
            </span>
          ))}
        </span>
        <ChevronRight className={cn('mt-1 size-3.5 shrink-0 text-faint opacity-0 transition duration-120 group-hover/asked:opacity-100', open && 'rotate-90 opacity-100')} />
      </Pressable>
      {open && item.message && (
        <div className="flex min-w-0 flex-col gap-3 rounded-control bg-input/60 px-3 py-3">
          <ServerWords message={item.message} />
        </div>
      )}
    </section>
  )
}
